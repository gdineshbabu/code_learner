import type { Lesson } from "@/types/content";

const filteringSortingAndFieldSelection: Lesson = {
  slug: "filtering-sorting-and-field-selection",
  title: "Filtering, Sorting, Search and Sparse Fieldsets",
  level: "intermediate",
  minutes: 40,
  summary: "Design query-parameter conventions for filtering, operators, sorting, full-text search and field selection, validated against allowlists and translated safely into parameterised SQL.",
  objectives: [
    "Design consistent query-parameter conventions for equality filters, range operators, sorting and search",
    "Validate every parameter against an allowlist and return 400 for unknown or malformed ones",
    "Translate a parsed query into parameterised SQL without any injection risk",
    "Implement sparse fieldsets (`fields=`) and explain their effect on payload size and caching",
  ],
  keyConcepts: ["Query parameters", "Filter operators", "Allowlist", "Sort expression", "Sparse fieldsets", "Full-text search", "Parameterised query", "SQL injection", "400 Bad Request"],

  what: `Collection endpoints rarely return "everything in creation order". Clients need to narrow and order results, and the REST convention is to express this in the **query string** of the collection URL, since it describes *which view of the collection* you want, not a different resource:

\`\`\`text
GET /products?category=shoes&price[gte]=50&price[lt]=100&sort=-rating,name&fields=id,name,price&q=running
\`\`\`

- **Filtering**: \`category=shoes\` (equality) and operator filters such as \`price[gte]=50\`.
- **Sorting**: \`sort=-rating,name\` (descending rating, then ascending name).
- **Search**: \`q=running\` for free-text matching.
- **Sparse fieldsets**: \`fields=id,name,price\` returns only those properties.

The query string is **user input**. Each parameter must be parsed, validated against an **allowlist** and mapped to safe database operations.`,

  why: `Without server-side filtering, clients download whole collections and filter locally: slow on mobile networks, expensive for the server and impossible once pagination is in place (you cannot filter what you have not downloaded).

Doing it badly creates real problems:

- **SQL injection** when parameter names or values are concatenated into SQL (\`ORDER BY \${req.query.sort}\`).
- **Accidental data exposure and denial of service** when clients can filter or sort on any column, including unindexed or sensitive ones (\`sort=password_hash\`, filter on a 200-million-row unindexed text column).
- **Silent wrong answers** when unknown parameters are ignored: a typo such as \`?catgory=shoes\` returns *all* products and the client never notices.

A small, consistent, validated convention makes the API predictable, safe and fast.`,

  how: `A robust pipeline has four stages:

1. **Parse** the raw query string into structured data (\`URLSearchParams\`, or your framework's parser). Express 5 uses the simple \`node:querystring\` parser by default, so bracket syntax like \`price[gte]\` arrives as a literal key unless you enable the \`extended\` (qs) parser.
2. **Validate** against a schema: which fields can be filtered, which operators each field supports, which fields are sortable, which fields are selectable, value types and limits. Anything unknown or malformed → **400 Bad Request** with a problem-details body naming the parameter.
3. **Translate** to a query using an internal **column map** (API name → SQL identifier you wrote yourself) and **bind values as parameters** (\`$1\`, \`$2\`). Identifiers never come from the request; values never get concatenated.
4. **Shape** the response: apply sparse fieldsets, pagination and links that echo the same filters.`,

  subtopics: [
    {
      title: "Filter conventions and operators",
      body: `Pick one convention and use it everywhere. Common choices:

| Style | Example | Notes |
|---|---|---|
| Equality | \`?status=paid&category=shoes\` | Simplest; multiple values with commas \`?status=paid,refunded\` or repeated keys \`?status=paid&status=refunded\`. |
| Bracket operators | \`?price[gte]=50&price[lt]=100\` | Popular (Stripe uses \`created[gte]\`); clear and extensible. |
| Suffix operators | \`?price_gte=50\` | Easy to parse; pollutes the parameter namespace. |
| Filter expression | \`?filter=price ge 50 and status eq 'paid'\` | OData/RSQL style; powerful but needs a real parser and is harder to secure. |

Define the operator set explicitly (\`eq\`, \`ne\`, \`gt\`, \`gte\`, \`lt\`, \`lte\`, \`in\`) and which fields support which operators. Dates should use ISO 8601 / RFC 3339 (\`created[gte]=2026-01-01T00:00:00Z\`).`,
    },
    {
      title: "Sorting",
      body: `The most common convention (JSON:API, many public APIs) is a comma-separated list where a leading \`-\` means descending:

\`\`\`text
GET /products?sort=-rating,name      ORDER BY rating DESC, name ASC, id ASC
\`\`\`

Rules:

- Allow only **indexed, non-sensitive** fields; reject the rest with 400.
- Always append the primary key as a final tiebreaker so pagination stays deterministic (see the pagination lesson).
- With cursor pagination, the sort determines what the cursor must contain; a cursor created with one sort is invalid for another.`,
    },
    {
      title: "Search",
      body: `Free-text search usually uses a single \`q\` parameter. Implementation options grow with scale:

- \`ILIKE '%' || $1 || '%'\`: fine for small tables; cannot use a B-tree index (a \`pg_trgm\` GIN index can help).
- PostgreSQL full-text search: \`to_tsvector('english', name || ' ' || description) @@ websearch_to_tsquery('english', $1)\` with a GIN index on a generated \`tsvector\` column; supports ranking with \`ts_rank\`.
- A dedicated search engine (OpenSearch, Elasticsearch, Meilisearch, Typesense) when you need typo tolerance, facets and relevance tuning; expose it through the same \`q\` parameter.

Always bind the search term as a parameter. Escape \`%\` and \`_\` if you do not want users to inject \`LIKE\` wildcards.`,
    },
    {
      title: "Sparse fieldsets (field selection)",
      body: `\`fields=id,name,price\` lets clients request only the properties they need, shrinking payloads for mobile clients and list views. JSON:API scopes it per type: \`fields[products]=name,price\`.

Implementation details:

- Validate the requested fields against the set of **public** properties; never let \`fields\` reveal internal columns.
- Always include \`id\` so the client can identify items.
- Select only the needed columns in SQL when it matters, otherwise project after loading.
- Different \`fields\` values are different URLs, so caches store them separately; that is correct but fragments the cache. Keep the number of common combinations small.

For deeper customisation (nested relations, computed fields) many teams adopt \`include=\` (JSON:API) or move those use cases to GraphQL.`,
    },
    {
      title: "Validation and error responses",
      body: `Treat the query string as a typed contract:

- **Unknown parameter** → 400 (this catches client typos). If you must stay lenient for forward compatibility, at least log unknown parameters.
- **Unknown field, operator or sort key** → 400 naming the offending parameter.
- **Wrong type** (\`price[gte]=cheap\`) → 400.
- Return all problems at once in a problem-details body:

\`\`\`json
{
  "type": "https://api.example.com/problems/invalid-query",
  "title": "Invalid query parameters",
  "status": 400,
  "errors": [
    { "parameter": "sort", "detail": "Cannot sort by 'password'" },
    { "parameter": "price[gte]", "detail": "Must be a number" }
  ]
}
\`\`\`

In NestJS this is a DTO with \`class-validator\` decorators and a global \`ValidationPipe\` with \`forbidNonWhitelisted: true\`; in Express a Zod schema with \`.strict()\`.`,
    },
  ],

  syntax: {
    body: "A complete, documented query for a product collection, and the response shape it produces.",
    code: {
      language: "text",
      code: `GET /v1/products?category=shoes&price[gte]=50&price[lt]=100&q=trail&sort=-rating,name&fields=id,name,price&limit=20

200 OK
{
  "data": [
    { "id": 812, "name": "Trail Runner 3", "price": 89 },
    { "id": 455, "name": "Mountain Trail", "price": 74 }
  ],
  "has_more": false
}`,
    },
  },

  examples: [
    {
      id: "parse-filters",
      title: "Parsing bracket operators with an allowlist",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const FILTERS = {
  category: ["eq"],
  price: ["eq", "gte", "gt", "lte", "lt"],
  status: ["eq", "in"],
};

function parseFilters(queryString) {
  const filters = [];
  const errors = [];
  for (const [key, value] of new URLSearchParams(queryString)) {
    const m = /^([a-z_]+)(?:\\[([a-z]+)\\])?$/.exec(key);
    if (!m) { errors.push("malformed parameter " + key); continue; }
    const [, field, op = "eq"] = m;
    if (!FILTERS[field]) { errors.push("unknown filter " + field); continue; }
    if (!FILTERS[field].includes(op)) { errors.push("operator " + op + " not allowed on " + field); continue; }
    filters.push({ field, op, value: op === "in" ? value.split(",") : value });
  }
  return errors.length ? { errors } : { filters };
}

console.log(parseFilters("category=shoes&price[gte]=50&price[lt]=100"));
console.log(parseFilters("status[in]=paid,refunded"));
console.log(parseFilters("catgory=shoes&status[gt]=x"));`,
      expectedOutput: `{ filters: [ { field: 'category', op: 'eq', value: 'shoes' }, { field: 'price', op: 'gte', value: '50' }, { field: 'price', op: 'lt', value: '100' } ] }
{ filters: [ { field: 'status', op: 'in', value: [ 'paid', 'refunded' ] } ] }
{ errors: [ 'unknown filter catgory', 'operator gt not allowed on status' ] }`,
      explanation: "`URLSearchParams` decodes the query string (including `%5B` → `[`). A regular expression splits `field[op]`, and an allowlist decides which fields and operators exist. The typo `catgory` is reported instead of silently returning every product.",
    },
    {
      id: "parse-sort",
      title: "Parsing and applying `sort=-rating,name`",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const SORTABLE = new Set(["rating", "name", "price", "createdAt"]);

function parseSort(raw = "") {
  const keys = [];
  for (const part of raw.split(",").filter(Boolean)) {
    const direction = part.startsWith("-") ? "desc" : "asc";
    const field = part.replace(/^[-+]/, "");
    if (!SORTABLE.has(field)) throw new Error("Cannot sort by '" + field + "'");
    keys.push({ field, direction });
  }
  keys.push({ field: "id", direction: "asc" }); // tiebreaker
  return keys;
}

function compareBy(keys) {
  return (a, b) => {
    for (const { field, direction } of keys) {
      if (a[field] < b[field]) return direction === "asc" ? -1 : 1;
      if (a[field] > b[field]) return direction === "asc" ? 1 : -1;
    }
    return 0;
  };
}

const products = [
  { id: 1, name: "Boot", rating: 4 },
  { id: 2, name: "Sandal", rating: 5 },
  { id: 3, name: "Clog", rating: 4 },
  { id: 4, name: "Boot", rating: 4 },
];

const keys = parseSort("-rating,name");
console.log(keys.map((k) => k.field + " " + k.direction).join(", "));
console.log(products.sort(compareBy(keys)).map((p) => p.id));

try {
  parseSort("-password");
} catch (e) {
  console.log("400:", e.message);
}`,
      expectedOutput: `rating desc, name asc, id asc
[ 2, 1, 4, 3 ]
400: Cannot sort by 'password'`,
      explanation: "The leading `-` selects descending order. The allowlist rejects sensitive or unindexed fields, and the appended `id` tiebreaker orders the two identical `Boot / 4` products deterministically.",
    },
    {
      id: "build-sql",
      title: "Translating the parsed query into parameterised SQL",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// API field name -> trusted SQL identifier (never taken from the request)
const COLUMNS = { category: "p.category", price: "p.price_cents", status: "p.status", rating: "p.rating", name: "p.name" };
const OPS = { eq: "=", gt: ">", gte: ">=", lt: "<", lte: "<=" };

function buildQuery({ filters = [], sort = [], q, limit = 20 }) {
  const where = [];
  const params = [];
  const bind = (v) => { params.push(v); return "$" + params.length; };

  for (const f of filters) {
    const col = COLUMNS[f.field];
    if (f.op === "in") where.push(col + " = ANY(" + bind(f.value) + ")");
    else where.push(col + " " + OPS[f.op] + " " + bind(f.value));
  }
  if (q) where.push("p.search @@ websearch_to_tsquery('english', " + bind(q) + ")");

  const orderBy = [...sort, { field: "id", direction: "asc" }]
    .map((s) => (s.field === "id" ? "p.id" : COLUMNS[s.field]) + " " + s.direction.toUpperCase());

  const sql =
    "SELECT p.id, p.name, p.price_cents FROM products p" +
    (where.length ? " WHERE " + where.join(" AND ") : "") +
    " ORDER BY " + orderBy.join(", ") +
    " LIMIT " + bind(limit);
  return { sql, params };
}

const { sql, params } = buildQuery({
  filters: [
    { field: "category", op: "eq", value: "shoes" },
    { field: "price", op: "gte", value: 5000 },
    { field: "status", op: "in", value: ["active", "preorder"] },
  ],
  sort: [{ field: "rating", direction: "desc" }],
  q: "trail'; DROP TABLE products; --",
  limit: 20,
});
console.log(sql);
console.log(params);`,
      expectedOutput: `SELECT p.id, p.name, p.price_cents FROM products p WHERE p.category = $1 AND p.price_cents >= $2 AND p.status = ANY($3) AND p.search @@ websearch_to_tsquery('english', $4) ORDER BY p.rating DESC, p.id ASC LIMIT $5
[ 'shoes', 5000, [ 'active', 'preorder' ], "trail'; DROP TABLE products; --", 20 ]`,
      explanation: "Identifiers (column names, operators, sort directions) come only from server-side maps, after validation. Every value, including the malicious search string, is sent separately as a bound parameter, so the database treats it as data and injection is impossible. Note that `ORDER BY` cannot use bind parameters for column names, which is exactly why an allowlist map is required there.",
    },
    {
      id: "sparse-fieldsets",
      title: "Sparse fieldsets with validation",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const PUBLIC_FIELDS = ["id", "name", "price", "rating", "category"];

function selectFields(items, raw) {
  if (!raw) return { data: items.map((i) => pick(i, PUBLIC_FIELDS)) };
  const requested = raw.split(",").map((f) => f.trim()).filter(Boolean);
  const unknown = requested.filter((f) => !PUBLIC_FIELDS.includes(f));
  if (unknown.length) return { status: 400, detail: "Unknown fields: " + unknown.join(", ") };
  const fields = ["id", ...requested.filter((f) => f !== "id")];
  return { data: items.map((i) => pick(i, fields)) };
}

function pick(obj, fields) {
  return Object.fromEntries(fields.filter((f) => f in obj).map((f) => [f, obj[f]]));
}

const rows = [{ id: 7, name: "Trail Runner", price: 89, rating: 4.6, category: "shoes", costPrice: 31 }];
console.log(selectFields(rows, "name,price"));
console.log(selectFields(rows, "name,costPrice"));
console.log(Object.keys(selectFields(rows).data[0]));`,
      expectedOutput: `{ data: [ { id: 7, name: 'Trail Runner', price: 89 } ] }
{ status: 400, detail: 'Unknown fields: costPrice' }
[ 'id', 'name', 'price', 'rating', 'category' ]`,
      explanation: "Requested fields are checked against the public field list, so internal data such as `costPrice` can never be selected, even though it exists on the row. `id` is always included. Without `fields`, the default representation still uses the public allowlist rather than dumping the database row.",
    },
    {
      id: "nest-query-dto",
      title: "Real world: a validated query DTO in NestJS 11",
      level: "real-world",
      language: "typescript",
      filename: "list-products.query.ts",
      code: `import { Type } from "class-transformer";
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, Min } from "class-validator";

export class ListProductsQuery {
  @IsOptional() @IsIn(["shoes", "bags", "hats"])
  category?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  minPrice?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  maxPrice?: number;

  @IsOptional() @IsString()
  q?: string;

  // -rating,name : only allowlisted fields, optional leading '-'
  @IsOptional() @Matches(/^-?(rating|name|price)(,-?(rating|name|price))*$/)
  sort?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit: number = 20;
}

// main.ts
app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));

// products.controller.ts
@Get()
list(@Query() query: ListProductsQuery) {
  return this.products.list(query); // builds a parameterised query via the ORM
}`,
      explanation: "The DTO is the allowlist. `forbidNonWhitelisted` turns unknown parameters (such as the typo `catgory`) into a 400, `@Type(() => Number)` converts query strings to numbers, and `@Max(100)` enforces the page-size limit. Flat names (`minPrice`) are used here because they map cleanly onto DTO properties; bracket operators work too with a custom parser.",
    },
  ],

  internals: `Query strings are just text after \`?\`. Percent-encoding means \`price[gte]=50\` usually travels as \`price%5Bgte%5D=50\`; parsers decode it. Express 5 changed the default \`query parser\` setting from \`"extended"\` (the \`qs\` library, which builds nested objects from brackets) to \`"simple"\` (\`node:querystring\`), partly because nested parsing enabled prototype-pollution-style surprises and huge objects. With the simple parser \`req.query["price[gte]"]\` is a string key; enable \`app.set("query parser", "extended")\` if you want \`req.query.price.gte\`. Also note that repeated keys (\`?status=a&status=b\`) produce arrays, so always check types.

In the database, bound parameters are sent separately from the SQL text (PostgreSQL extended query protocol: Parse/Bind/Execute), so a value can never change the statement's structure. Identifiers cannot be bound, which is why sort fields and column names need a hard-coded map. Allowing arbitrary filter fields also lets clients create queries that cannot use any index: each allowed filter/sort combination should be backed by an index or be on a small table. Some teams publish the list of filterable and sortable fields in OpenAPI (\`enum\` on the \`sort\` parameter) so the documentation and validation share one source.`,

  mistakes: [
    {
      title: "Interpolating sort or filter input into SQL",
      explanation: "Values can be parameterised, but developers often forget that `ORDER BY` identifiers cannot, and concatenate them directly. That is a SQL injection hole.",
      wrong: { language: "javascript", code: `const sql = \`SELECT * FROM products ORDER BY \${req.query.sort}\`;` },
      right: { language: "javascript", code: `const SORT = { name: "name", price: "price_cents" };
const col = SORT[req.query.sort];
if (!col) return badRequest("Cannot sort by " + req.query.sort);
const sql = "SELECT * FROM products ORDER BY " + col + ", id";` },
    },
    {
      title: "Silently ignoring unknown parameters",
      explanation: "A typo such as `?catgory=shoes` returns the unfiltered collection, which looks like a valid answer. Reject unknown parameters with 400 (or at least log and surface them).",
    },
    {
      title: "Letting clients filter or sort on any column",
      explanation: "A generic `?anyColumn=value` filter exposes internal and sensitive fields (`password_hash`, `cost_price`) through filtering side channels and allows queries no index supports. Allowlist fields and operators explicitly.",
    },
    {
      title: "Assuming req.query values are strings",
      explanation: "Repeated keys produce arrays, and with the extended parser brackets produce objects. Calling `.split` on an array throws and returns a 500.",
      wrong: { language: "javascript", code: `const statuses = req.query.status.split(",");` },
      right: { language: "javascript", code: `const raw = req.query.status;
if (raw !== undefined && typeof raw !== "string") return badRequest("status must be given once");
const statuses = raw ? raw.split(",") : [];` },
    },
  ],

  bestPractices: [
    "Choose one filtering, sorting and field-selection convention and apply it to every collection endpoint.",
    "Validate the query string against a schema (DTO, Zod) and return 400 problem details for unknown or malformed parameters.",
    "Map API field names to SQL identifiers through a server-side table; bind every value as a parameter.",
    "Only allow filtering and sorting on indexed, non-sensitive fields, and always append a unique tiebreaker to the sort.",
    "Use ISO 8601 for dates, consistent operator names, and document allowed values in OpenAPI.",
    "Echo active filters in pagination links so `next` returns the same view of the collection.",
  ],

  interview: [
    {
      question: "How do you prevent SQL injection in a dynamic `sort` parameter?",
      answer: "Bound parameters only work for values, not identifiers. Parse `sort` into field names and directions, look each field up in a server-side allowlist map of API name → SQL column, reject unknown ones with 400, and build `ORDER BY` only from the mapped identifiers and the fixed keywords `ASC`/`DESC`.",
      level: "intermediate",
    },
    {
      question: "Should unknown query parameters be ignored or rejected?",
      answer: "Rejecting with 400 catches client bugs (typos silently returning unfiltered data) and keeps the contract explicit. Ignoring is more lenient for forward compatibility but hides errors. Most teams reject on their own API and document it; if lenient, log unknown parameters to spot misuse.",
      level: "intermediate",
    },
    {
      question: "What are sparse fieldsets and what trade-off do they introduce?",
      answer: "A `fields` parameter that lets clients request only certain properties, reducing payload size and sometimes database work. The trade-off is cache fragmentation (each combination is a separate URL) and more code paths; validate against public fields and always include the id.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      id: "parse-sort-exercise",
      kind: "code",
      language: "javascript",
      title: "Parse a sort expression",
      difficulty: "easy",
      prompt: `Implement \`parseSort(raw, allowed)\`.

- \`raw\` is a string like \`"-createdAt,name"\` (or \`undefined\`).
- \`allowed\` is an array of sortable field names.
- Return an array of \`[field, "asc" | "desc"]\` pairs, in order, ending with \`["id", "asc"]\` as tiebreaker (unless \`id\` was already requested).
- If any field is not allowed, return \`{ error: "Cannot sort by <field>" }\`.
- Empty or missing \`raw\` returns \`[["id", "asc"]]\`.`,
      requirements: ["Leading '-' means desc", "Reject fields not in allowed", "Append id tiebreaker unless already present"],
      starter: `function parseSort(raw, allowed) {
  return raw.split(",").map((f) => [f, "asc"]);
}`,
      solution: `function parseSort(raw, allowed) {
  const keys = [];
  for (const part of (raw || "").split(",").map((p) => p.trim()).filter(Boolean)) {
    const desc = part.startsWith("-");
    const field = desc ? part.slice(1) : part;
    if (field !== "id" && !allowed.includes(field)) return { error: "Cannot sort by " + field };
    keys.push([field, desc ? "desc" : "asc"]);
  }
  if (!keys.some(([f]) => f === "id")) keys.push(["id", "asc"]);
  return keys;
}`,
      tests: [
        { description: "mixed directions", call: `parseSort("-createdAt,name", ["createdAt", "name"])`, expected: [["createdAt", "desc"], ["name", "asc"], ["id", "asc"]] },
        { description: "missing sort", call: `parseSort(undefined, ["name"])`, expected: [["id", "asc"]] },
        { description: "rejects unknown", call: `parseSort("-password", ["name"])`, expected: { error: "Cannot sort by password" } },
        { description: "id already present", call: `parseSort("-id", ["name"])`, expected: [["id", "desc"]], hidden: true },
      ],
      hints: [
        "Split on commas and ignore empty parts so `raw` of `\"\"` works.",
        "Strip the leading `-` to get the field name, check it against `allowed`, then append the tiebreaker only if no key is `id`.",
      ],
      explanation: "The allowlist check turns a free-form string into a closed set of identifiers, which is what makes building `ORDER BY` safe. The tiebreaker guarantees a deterministic order for pagination.",
    },
    {
      id: "build-where-exercise",
      kind: "code",
      language: "javascript",
      title: "Build a parameterised WHERE clause",
      difficulty: "medium",
      prompt: `Implement \`buildWhere(query)\` where \`query\` is a plain object of raw query parameters, for example \`{ "category": "shoes", "price[gte]": "50" }\`.

Allowed filters (API name → column, allowed operators):
- \`category\` → \`category\`, operators \`eq\`
- \`price\` → \`price_cents\`, operators \`eq\`, \`gte\`, \`lte\`; value must be a whole number (digits only), bound as a **number**

Operators map to SQL: \`eq\` → \`=\`, \`gte\` → \`>=\`, \`lte\` → \`<=\`. A key without brackets uses \`eq\`.

Return \`{ where, params }\` where \`where\` is the conditions joined by \`" AND "\` using \`$1\`, \`$2\`… in the order the keys appear (empty string if none). On any unknown field, unknown operator or invalid number return \`{ error: "<key>" }\` naming the first bad key.`,
      requirements: [
        "Never put a value into the SQL text",
        "Reject unknown fields and operators",
        "Validate and convert price to a number",
      ],
      starter: `function buildWhere(query) {
  const where = Object.entries(query).map(([k, v]) => k + " = '" + v + "'");
  return { where: where.join(" AND "), params: [] };
}`,
      solution: `const FIELDS = {
  category: { column: "category", ops: ["eq"], number: false },
  price: { column: "price_cents", ops: ["eq", "gte", "lte"], number: true },
};
const SQL_OPS = { eq: "=", gte: ">=", lte: "<=" };

function buildWhere(query) {
  const conditions = [];
  const params = [];
  for (const [key, raw] of Object.entries(query)) {
    const m = /^([a-z]+)(?:\\[([a-z]+)\\])?$/.exec(key);
    if (!m) return { error: key };
    const field = FIELDS[m[1]];
    const op = m[2] || "eq";
    if (!field || !field.ops.includes(op)) return { error: key };
    let value = raw;
    if (field.number) {
      if (!/^\\d+$/.test(raw)) return { error: key };
      value = Number(raw);
    }
    params.push(value);
    conditions.push(field.column + " " + SQL_OPS[op] + " $" + params.length);
  }
  return { where: conditions.join(" AND "), params };
}`,
      tests: [
        { description: "equality and range", call: `buildWhere({ category: "shoes", "price[gte]": "50", "price[lte]": "100" })`, expected: { where: "category = $1 AND price_cents >= $2 AND price_cents <= $3", params: ["shoes", 50, 100] } },
        { description: "no filters", call: `buildWhere({})`, expected: { where: "", params: [] } },
        { description: "unknown field", call: `buildWhere({ catgory: "shoes" })`, expected: { error: "catgory" } },
        { description: "injection stays a value", call: `buildWhere({ category: "x' OR '1'='1" })`, expected: { where: "category = $1", params: ["x' OR '1'='1"] }, hidden: true },
        { description: "operator not allowed", call: `buildWhere({ "category[gte]": "a" })`, expected: { error: "category[gte]" }, hidden: true },
        { description: "invalid number", call: `buildWhere({ "price[gte]": "cheap" })`, expected: { error: "price[gte]" }, hidden: true },
      ],
      hints: [
        "Use a regular expression such as `/^([a-z]+)(?:\\[([a-z]+)\\])?$/` to split `field[op]`.",
        "Keep a table of allowed fields with their column name, operators and whether the value is numeric.",
        "Push each value into `params` and reference it as `$` + `params.length` in the condition string.",
      ],
      explanation: "Column names and operators come from a fixed table, values travel only in `params`. Even a hostile value like `x' OR '1'='1` ends up as a harmless bound string. Rejecting the first bad key gives the client a precise 400 message.",
    },
  ],

  quiz: [
    {
      id: "fs-sort-meaning",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Under the common convention, what does `?sort=-price,name` mean?",
      options: ["price ascending, then name descending", "price descending, then name ascending", "exclude price, sort by name", "sort by price minus name"],
      answer: 1,
      explanation: "A leading `-` marks descending order; fields are applied left to right.",
    },
    {
      id: "fs-injection",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Which line is vulnerable to SQL injection?",
      code: { language: "javascript", code: `// A
db.query("SELECT * FROM products WHERE category = $1", [req.query.category]);
// B
db.query("SELECT * FROM products ORDER BY " + req.query.sort);
// C
db.query("SELECT * FROM products WHERE price_cents >= $1", [Number(req.query.min)]);` },
      options: ["A", "B", "C", "None, because Express escapes query strings"],
      answer: 1,
      optionNotes: ["The value is bound as a parameter.", null, "The value is bound as a parameter.", "Express does not escape anything for SQL."],
      explanation: "B concatenates user input into the SQL text. Identifiers cannot be bound, so they must come from an allowlist map.",
    },
    {
      id: "fs-unknown-param",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A client calls `GET /products?catgory=shoes` (typo) and gets every product. What change prevents this class of bug?",
      options: ["Add an index on category", "Reject unknown query parameters with 400 Bad Request", "Return 404 when no category matches", "Cache the response for less time"],
      answer: 1,
      explanation: "Strict validation (`forbidNonWhitelisted`, Zod `.strict()`) surfaces typos instead of silently returning unfiltered data.",
    },
    {
      id: "fs-express5",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "In Express 5, `?price[gte]=50` is parsed into `req.query.price.gte` by default.",
      answer: false,
      explanation: "Express 5's default query parser is `simple` (`node:querystring`), so you get `req.query[\"price[gte]\"]`. Set `app.set(\"query parser\", \"extended\")` to use `qs` nesting.",
    },
    {
      id: "fs-fields",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the request so only `id`, `name` and `price` are returned: `GET /products?______=id,name,price` (the conventional parameter name).",
      accepted: ["fields"],
      explanation: "`fields` (sparse fieldsets) is the common convention, used by JSON:API as `fields[type]=...`.",
    },
  ],

  recap: [
    "Filtering, sorting, search and field selection belong in the query string of the collection URL.",
    "Use a consistent convention: `field=value`, `field[op]=value`, `sort=-a,b`, `q=`, `fields=`.",
    "Validate everything against allowlists; unknown or malformed parameters return 400 problem details.",
    "Map API names to SQL identifiers server-side and bind every value; identifiers can never be bound, so they must be allowlisted.",
    "Only expose indexed, non-sensitive fields for filtering and sorting, and always add a unique tiebreaker.",
  ],

  flashcards: [
    { id: "fc-fs-1", kind: "syntax", front: "Descending sort by createdAt then name", back: "`?sort=-createdAt,name`" },
    { id: "fc-fs-2", kind: "concept", front: "Why can't you bind `ORDER BY` columns as parameters?", back: "Parameters are values; identifiers are part of the statement structure. Use an allowlist map instead." },
    { id: "fc-fs-3", kind: "definition", front: "Sparse fieldsets", back: "A `fields=` parameter that limits which properties are returned for each item." },
    { id: "fc-fs-4", kind: "mistake", front: "Danger of ignoring unknown query parameters", back: "Typos silently return unfiltered or wrongly filtered data." },
    { id: "fc-fs-5", kind: "concept", front: "Express 5 default query parser", back: "`simple` (`node:querystring`): no bracket nesting unless you set `query parser` to `extended`." },
  ],

  references: [
    { label: "JSON:API: Fetching data (sorting, sparse fieldsets, filtering)", url: "https://jsonapi.org/format/#fetching" },
    { label: "Express 5: Migrating (query parser change)", url: "https://expressjs.com/en/guide/migrating-5.html" },
    { label: "PostgreSQL: Full text search", url: "https://www.postgresql.org/docs/17/textsearch.html" },
    { label: "OWASP: SQL Injection Prevention Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html" },
    { label: "MDN: URLSearchParams", url: "https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams" },
  ],
};

export default filteringSortingAndFieldSelection;
