import type { Lesson } from "@/types/content";

const representationDesign: Lesson = {
  slug: "representation-design",
  title: "Designing Representations: JSON Payloads that Last",
  level: "beginner",
  minutes: 35,
  summary: "Separate resources from their representations, and design JSON bodies with consistent naming, safe types for ids, money and dates, related-resource embedding and response DTOs.",
  objectives: [
    "Explain the difference between a resource, its state and its representation",
    "Choose consistent conventions for field names, ids, timestamps, money and enums",
    "Decide between bare and enveloped responses, and between links, ids and embedded related resources",
    "Map internal models to response DTOs so internal fields never leak",
  ],
  keyConcepts: ["Representation", "Media type", "DTO / serializer", "RFC 3339 timestamps", "Minor currency units", "Envelope", "Embedding vs linking", "Number precision"],

  what: `A **representation** is the data a server sends (or accepts) to describe the current or intended state of a resource. The resource \`/orders/42\` is an abstract thing; the JSON document \`{ "id": "ord_42", "status": "paid", ... }\` is one representation of it. The same resource can have several representations: JSON for apps, CSV for exports, a PDF invoice, different languages.

A representation is described by its **media type** (\`application/json\`, \`text/csv\`) and by the **shape** of its content: which fields, what types, what naming conventions. This lesson focuses on designing that shape for JSON, the de-facto format of modern APIs (JSON itself is specified by RFC 8259).`,

  why: `Clients parse your payloads in many languages and keep them in databases, caches and logs for years. Small early decisions become permanent:

- An id returned as a number silently loses digits in JavaScript once it exceeds 2^53 - 1.
- Prices as floats (\`19.99\`) produce rounding errors in totals.
- Local-time strings without an offset (\`"2026-03-01 10:00"\`) are ambiguous across time zones.
- Returning the database row directly leaks \`password_hash\`, internal flags and schema details, and every column rename becomes a breaking change.

Consistent, explicit representations make APIs easier to learn, safer to evolve and harder to misuse.`,

  how: `In code, representation design means putting a **mapping layer** between storage and HTTP:

1. The repository returns an internal model (database row, ORM entity, domain object).
2. A **serializer / response DTO** builds the public representation: selects fields, renames them, converts types (\`Date\` → RFC 3339 string, cents → integer, bigint id → string), adds links.
3. The framework encodes it with \`JSON.stringify\` and sets \`Content-Type: application/json\`.

For input the path runs backwards: parse JSON, **validate** against a schema (Zod, class-validator in NestJS, JSON Schema via OpenAPI), then map the DTO to the internal model. Keeping both directions explicit is what lets the database and the public contract evolve independently.`,

  subtopics: [
    {
      title: "Resource vs representation",
      body: `REST clients never manipulate a resource directly; they exchange representations. That is why \`PUT\` sends a representation of the desired state, and why the server is free to compute fields (\`total\`), omit internal ones and change storage without changing URIs. It is also why one resource can have many representations, selected with content negotiation (\`Accept: text/csv\`), which the HTTP semantics module covers.`,
    },
    {
      title: "Naming and structural conventions",
      body: `Pick conventions once and apply them everywhere (ideally enforced by an OpenAPI linter):

- **Field casing**: \`camelCase\` (natural for JavaScript clients; used by Google APIs) or \`snake_case\` (Stripe, GitHub). Both are fine; mixing is not.
- **Booleans** read as predicates: \`isActive\`, \`hasMore\`, \`emailVerified\`.
- **Enums as lowercase strings** (\`"pending" | "paid"\`), never integers whose meaning lives in your source code. Document that new values may be added, so clients handle unknown values.
- **Absent vs null**: decide whether optional fields are omitted or sent as \`null\`, and document it. A common rule: always include declared fields, use \`null\` for "no value".
- **Arrays** for collections even when there is one element; never switch between object and array.`,
    },
    {
      title: "Ids, numbers and money",
      body: `JSON numbers have no size limit in the spec, but JavaScript parses them as IEEE 754 doubles. Integers above \`Number.MAX_SAFE_INTEGER\` (9007199254740991) lose precision silently. Twitter famously had to add \`id_str\` for this reason.

- **Ids**: send as **strings**, even when they are numeric in the database (PostgreSQL \`bigint\`/\`bigserial\`).
- **Money**: send integer **minor units** with an explicit currency (\`{ "amount": 1999, "currency": "EUR" }\`), as Stripe does, or a **decimal string** (\`"19.99"\`). Never a binary float. Note some currencies have 0 or 3 decimal places (JPY, KWD).
- **Large counters and quantities** that may exceed 2^53: strings as well.`,
      code: {
        language: "javascript",
        code: `JSON.parse('{"id": 9007199254740993}').id; // 9007199254740992  (wrong!)
JSON.parse('{"id": "9007199254740993"}').id; // "9007199254740993" (exact)
0.1 + 0.2; // 0.30000000000000004  -> never use floats for money`,
      },
    },
    {
      title: "Dates and times",
      body: `Use **RFC 3339** (a profile of ISO 8601) timestamps in **UTC** with a \`Z\` suffix: \`"2026-03-01T10:00:00Z"\`. JavaScript's \`Date.prototype.toISOString()\` produces exactly this (with milliseconds). Rules:

- Instants (when something happened): full timestamp in UTC.
- Calendar dates with no time (birthdays, due dates): \`"2026-03-01"\`, never a midnight timestamp that shifts across time zones.
- If the user's local time matters (a meeting in Berlin), send the instant plus an IANA zone name: \`{ "startsAt": "...Z", "timeZone": "Europe/Berlin" }\`.
- Avoid Unix epoch numbers in public APIs unless clearly named (\`createdAtEpochMs\`); they are unreadable in logs and ambiguous between seconds and milliseconds.`,
    },
    {
      title: "Envelopes, embedding and links",
      body: `**Bare vs enveloped**: a single item is usually returned bare (\`{ "id": ..., ... }\`). Collections are usually wrapped so you can add metadata without breaking clients: \`{ "data": [...], "nextCursor": "..." }\`. Avoid wrapping everything in \`{ "success": true, "data": ... }\`: the status code already says whether it succeeded.

**Related resources** can be represented three ways:

| Style | Example | Trade-off |
|---|---|---|
| Id | \`"customerId": "cus_7"\` | Small; client needs another request |
| Link | \`"customer": { "href": "/customers/cus_7" }\` | Discoverable, still another request |
| Embedded | \`"customer": { "id": "cus_7", "name": "Ada" }\` | One round trip; bigger payload, harder caching |

Many APIs return ids by default and let clients opt in to embedding with a parameter, for example Stripe's \`expand[]=customer\` or \`?include=customer\` in JSON:API.`,
    },
  ],

  syntax: {
    body: "A well-formed order representation applying the conventions in this lesson.",
    code: {
      language: "json",
      code: `{
  "id": "ord_01HV3K8Q2Z",
  "status": "paid",
  "customerId": "cus_7",
  "currency": "EUR",
  "totalAmount": 4998,
  "items": [
    { "sku": "BOOK-42", "quantity": 2, "unitAmount": 2499 }
  ],
  "deliveryDate": "2026-03-04",
  "createdAt": "2026-03-01T10:00:00.000Z",
  "updatedAt": "2026-03-01T10:05:12.000Z",
  "_links": {
    "self": { "href": "/orders/ord_01HV3K8Q2Z" },
    "customer": { "href": "/customers/cus_7" }
  }
}`,
    },
  },

  examples: [
    {
      id: "precision-loss",
      title: "Why ids and money are not JSON numbers",
      level: "basic",
      language: "javascript",
      runnable: true,
      explanation: `A PostgreSQL \`bigint\` id larger than 2^53 - 1 is silently rounded when a JavaScript client parses it. Sending it as a string keeps it exact. Summing float prices drifts; summing integer cents does not.`,
      code: `const raw = '{"id": 9007199254740993, "idStr": "9007199254740993"}';
const parsed = JSON.parse(raw);
console.log(parsed.id);
console.log(parsed.idStr);
console.log(Number.isSafeInteger(9007199254740993));

const floatTotal = [0.1, 0.2].reduce((a, b) => a + b, 0);
const centsTotal = [10, 20].reduce((a, b) => a + b, 0);
console.log(floatTotal, centsTotal / 100);`,
      expectedOutput: `9007199254740992
9007199254740993
false
0.30000000000000004 0.3`,
    },
    {
      id: "serializer",
      title: "A response serializer that hides internals",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      explanation: `The database row has snake_case columns, a bigint id, a password hash and an internal fraud score. The serializer is an **allowlist**: it builds the public shape explicitly, so a new column added to the table is never exposed by accident.`,
      code: `const row = {
  id: 9007199254740993n,
  email: "ada@example.com",
  password_hash: "$argon2id$v=19$...",
  fraud_score: 0.12,
  display_name: "Ada",
  created_at: new Date("2026-01-15T08:30:00Z"),
  plan: 2,
};
const PLAN_NAMES = { 1: "free", 2: "pro", 3: "enterprise" };

function toUserResponse(r) {
  return {
    id: "usr_" + r.id.toString(),
    email: r.email,
    displayName: r.display_name,
    plan: PLAN_NAMES[r.plan],
    createdAt: r.created_at.toISOString(),
  };
}

const body = JSON.stringify(toUserResponse(row));
console.log(body);
console.log(body.includes("password"), body.includes("fraud"));`,
      expectedOutput: `{"id":"usr_9007199254740993","email":"ada@example.com","displayName":"Ada","plan":"pro","createdAt":"2026-01-15T08:30:00.000Z"}
false false`,
    },
    {
      id: "expand",
      title: "Opt-in embedding with an expand parameter",
      level: "advanced",
      language: "javascript",
      runnable: true,
      explanation: `By default the order references its customer by id. When the client asks for \`expand=customer\`, the server replaces the id with the embedded customer representation. An allowlist of expandable relations prevents clients from triggering arbitrary, expensive joins.`,
      code: `const customers = { cus_7: { id: "cus_7", name: "Ada" } };
const order = { id: "ord_1", customerId: "cus_7", totalAmount: 4998 };
const EXPANDABLE = new Set(["customer"]);

function renderOrder(o, query) {
  const expand = (query.expand ?? "").split(",").filter(Boolean);
  const unknown = expand.filter((e) => !EXPANDABLE.has(e));
  if (unknown.length) return { status: 400, body: { detail: "Cannot expand: " + unknown.join(", ") } };
  const out = { ...o };
  if (expand.includes("customer")) {
    delete out.customerId;
    out.customer = customers[o.customerId];
  }
  return { status: 200, body: out };
}

console.log(renderOrder(order, {}).body);
console.log(renderOrder(order, { expand: "customer" }).body);
console.log(renderOrder(order, { expand: "payments" }));`,
      expectedOutput: `{ id: 'ord_1', customerId: 'cus_7', totalAmount: 4998 }
{ id: 'ord_1', totalAmount: 4998, customer: { id: 'cus_7', name: 'Ada' } }
{ status: 400, body: { detail: 'Cannot expand: payments' } }`,
    },
    {
      id: "nest-serialization",
      title: "Real world: response DTOs in NestJS 11 with class-transformer",
      level: "real-world",
      language: "typescript",
      explanation: `NestJS's \`ClassSerializerInterceptor\` applies class-transformer rules to returned class instances. With \`excludeExtraneousValues: true\` only properties marked \`@Expose()\` are serialized, which turns the DTO into an allowlist. \`@Transform\` converts types such as bigint ids and dates. Returning plain objects bypasses this, so always return the DTO class.`,
      code: `import { ClassSerializerInterceptor, Controller, Get, Param, SerializeOptions, UseInterceptors } from "@nestjs/common";
import { Expose, Transform } from "class-transformer";

export class UserResponse {
  @Expose() @Transform(({ obj }) => \`usr_\${obj.id.toString()}\`) id!: string;
  @Expose() email!: string;
  @Expose({ name: "displayName" }) @Transform(({ obj }) => obj.display_name) displayName!: string;
  @Expose() @Transform(({ obj }) => obj.created_at.toISOString()) createdAt!: string;

  constructor(partial: Partial<UserResponse>) { Object.assign(this, partial); }
}

@Controller("users")
@UseInterceptors(ClassSerializerInterceptor)
@SerializeOptions({ excludeExtraneousValues: true })
export class UsersController {
  constructor(private readonly users: UsersRepository) {}

  @Get(":id")
  async findOne(@Param("id") id: string) {
    const row = await this.users.findById(id); // includes password_hash, fraud_score...
    return new UserResponse(row);             // only @Expose()d fields are sent
  }
}`,
    },
  ],

  internals: `\`JSON.stringify\` walks the object graph and calls \`toJSON()\` when present: that is why a \`Date\` becomes an ISO string automatically (\`Date.prototype.toJSON\` calls \`toISOString\`). It **throws** on \`BigInt\` values ("Do not know how to serialize a BigInt") and on circular references (common with ORM entities that link both ways), and it silently **drops** \`undefined\`, functions and symbols, which is one way "absent vs null" becomes inconsistent. Express's \`res.json()\` calls \`JSON.stringify\` (with the app's \`json replacer\` and \`json spaces\` settings) and sets \`Content-Type: application/json; charset=utf-8\`.

On the client, \`JSON.parse\` converts every number to a double before your code sees it, so precision is lost before any reviver could help (\`JSON.parse\` with a reviver receives the already-rounded number; newer engines pass the raw source text as a third \`context.source\` argument, but you cannot rely on every client supporting it). The only portable fix is a string on the wire.`,

  mistakes: [
    {
      title: "Returning the ORM entity or database row directly",
      explanation: `It leaks sensitive and internal fields, couples the API to the schema, and can crash on bigint or circular references. Map to an explicit response object.`,
      wrong: {
        language: "javascript",
        code: `app.get("/users/:id", async (req, res) => {
  res.json(await db.users.findById(req.params.id)); // includes password_hash!
});`,
      },
      right: {
        language: "javascript",
        code: `app.get("/users/:id", async (req, res) => {
  const user = await db.users.findById(req.params.id);
  if (!user) return res.status(404).end();
  res.json(toUserResponse(user)); // explicit allowlist of public fields
});`,
      },
    },
    {
      title: "Local or offset-less timestamps",
      explanation: `\`"2026-03-01 10:00:00"\` has no zone; clients in different regions interpret it differently. Send UTC instants with \`Z\` (or an explicit offset) and plain dates for calendar days.`,
      wrong: { language: "json", code: `{ "createdAt": "01/03/2026 10:00" }` },
      right: { language: "json", code: `{ "createdAt": "2026-03-01T10:00:00Z", "dueDate": "2026-03-15" }` },
    },
    {
      title: "Floats for money",
      explanation: `Binary floating point cannot represent most decimal fractions exactly. Use integer minor units plus a currency code, or decimal strings, and do arithmetic in integers or a decimal library.`,
      wrong: { language: "json", code: `{ "price": 19.99 }` },
      right: { language: "json", code: `{ "priceAmount": 1999, "currency": "USD" }` },
    },
    {
      title: "Redundant success envelopes",
      explanation: `\`{ "success": false, "data": null }\` with status 200 hides failures from every HTTP-aware tool (monitoring, retries, caches). Use status codes for outcome and a standard error body (problem details, covered later) for failures.`,
    },
  ],

  bestPractices: [
    "Map internal models to explicit response DTOs (an allowlist); never serialize database rows or entities directly.",
    "Send ids and other potentially large integers as strings.",
    "Represent money as integer minor units plus an ISO 4217 currency code (or as a decimal string).",
    "Use RFC 3339 UTC timestamps for instants and `YYYY-MM-DD` for calendar dates.",
    "Use one field-name casing everywhere and string enums that clients must treat as open (may grow).",
    "Wrap collections in an object so metadata (cursors, links) can be added without breaking clients.",
  ],

  interview: [
    {
      question: "Why do many APIs send numeric ids as strings?",
      answer: `Because JSON numbers are parsed as IEEE 754 doubles in JavaScript (and in many other clients), integers above 2^53 - 1 lose precision silently. Database bigint ids, snowflake ids and similar can exceed this. Strings are exact in every language, and they also signal that ids are opaque (no arithmetic), which lets the server change id formats later.`,
      level: "beginner",
    },
    {
      question: "How would you represent a related resource in a response: id, link or embedded object?",
      answer: `Default to an id (or id plus link) to keep payloads small and cacheable, and offer opt-in embedding (\`expand\`/\`include\`) for clients that need fewer round trips. Restrict expansions with an allowlist and depth limit to control query cost. Always-embedded relations make payloads large, encourage N+1 queries on the server and complicate cache invalidation because the embedded data changes independently.`,
      level: "intermediate",
    },
    {
      question: "What is the purpose of a response DTO layer if the ORM entity already has the right fields?",
      answer: `It decouples the public contract from storage. Renaming a column, adding an internal field or splitting a table should not change the API. A DTO acts as an allowlist (preventing leaks of secrets or internal flags), centralises type conversions (bigint → string, Date → RFC 3339), and gives one place to version or document the shape. It also avoids serializer crashes on lazy relations and circular references.`,
      level: "intermediate",
    },
  ],

  exercises: [
    {
      id: "to-order-response",
      kind: "code",
      language: "javascript",
      title: "Write an order serializer",
      difficulty: "easy",
      prompt: `Write \`toOrderResponse(row)\` that maps a database row to the public representation.

Input row: \`{ id: 42, customer_id: 7, status_code: 2, total_cents: 4998, currency: "eur", created_at: Date, internal_notes: "..." }\`

Output:
\`\`\`json
{ "id": "ord_42", "customerId": "cus_7", "status": "paid", "totalAmount": 4998, "currency": "EUR", "createdAt": "<ISO string>" }
\`\`\`
Status codes: \`1 → "pending"\`, \`2 → "paid"\`, \`3 → "shipped"\`. \`internal_notes\` must not appear.`,
      requirements: ["Prefix ids and send them as strings", "Map status codes to string enums", "Uppercase the currency", "Use toISOString for createdAt", "Exclude internal fields"],
      hints: [
        "Build a new object literal instead of copying the row with spread.",
        "A lookup object `{ 1: \"pending\", 2: \"paid\", 3: \"shipped\" }` handles the status mapping.",
      ],
      starter: `function toOrderResponse(row) {
  return { ...row };
}`,
      solution: `const STATUS = { 1: "pending", 2: "paid", 3: "shipped" };

function toOrderResponse(row) {
  return {
    id: "ord_" + row.id,
    customerId: "cus_" + row.customer_id,
    status: STATUS[row.status_code],
    totalAmount: row.total_cents,
    currency: row.currency.toUpperCase(),
    createdAt: row.created_at.toISOString(),
  };
}`,
      tests: [
        {
          description: "maps all fields",
          call: `toOrderResponse({ id: 42, customer_id: 7, status_code: 2, total_cents: 4998, currency: "eur", created_at: new Date("2026-03-01T10:00:00Z"), internal_notes: "vip" })`,
          expected: { id: "ord_42", customerId: "cus_7", status: "paid", totalAmount: 4998, currency: "EUR", createdAt: "2026-03-01T10:00:00.000Z" },
        },
        {
          description: "does not leak internal_notes",
          call: `"internal_notes" in toOrderResponse({ id: 1, customer_id: 1, status_code: 1, total_cents: 0, currency: "usd", created_at: new Date(0), internal_notes: "x" })`,
          expected: false,
        },
        {
          description: "shipped status",
          call: `toOrderResponse({ id: 5, customer_id: 2, status_code: 3, total_cents: 100, currency: "usd", created_at: new Date(0) }).status`,
          expected: "shipped",
          hidden: true,
        },
      ],
      explanation: `Building the response field by field is an allowlist: only intended data leaves the server, names follow the public convention and types are converted once in one place.`,
    },
    {
      id: "parse-money",
      kind: "code",
      language: "javascript",
      title: "Convert decimal money strings to minor units safely",
      difficulty: "medium",
      prompt: `Clients send prices as decimal strings. Write \`toMinorUnits(amount, currency)\` that converts a string like \`"19.99"\` to an integer number of minor units **without floating-point arithmetic**.

Decimal places per currency: \`JPY\` 0, \`KWD\` 3, all others 2.

- \`toMinorUnits("19.99", "EUR")\` → \`1999\`
- \`toMinorUnits("5", "USD")\` → \`500\`
- \`toMinorUnits("1500", "JPY")\` → \`1500\`
- \`toMinorUnits("1.5", "KWD")\` → \`1500\`
- Return \`null\` if the string is not a non-negative decimal or has more fraction digits than the currency allows (\`"1.999"\` in EUR).`,
      requirements: ["No parseFloat / Number on the full decimal string", "Validate format with a regular expression", "Pad the fraction to the currency's decimals"],
      hints: [
        "Match with `/^(\\d+)(?:\\.(\\d+))?$/` to get integer and fraction parts separately.",
        "Pad the fraction with `padEnd(decimals, \"0\")`, concatenate it to the integer part, then convert that integer string with `Number`.",
      ],
      starter: `function toMinorUnits(amount, currency) {
  return Math.round(parseFloat(amount) * 100);
}`,
      solution: `function toMinorUnits(amount, currency) {
  const decimals = currency === "JPY" ? 0 : currency === "KWD" ? 3 : 2;
  const m = /^(\\d+)(?:\\.(\\d+))?$/.exec(amount);
  if (!m) return null;
  const frac = m[2] ?? "";
  if (frac.length > decimals) return null;
  return Number(m[1] + frac.padEnd(decimals, "0"));
}`,
      tests: [
        { description: "EUR with cents", call: `toMinorUnits("19.99", "EUR")`, expected: 1999 },
        { description: "whole USD", call: `toMinorUnits("5", "USD")`, expected: 500 },
        { description: "JPY has no minor unit", call: `toMinorUnits("1500", "JPY")`, expected: 1500 },
        { description: "KWD has three decimals", call: `toMinorUnits("1.5", "KWD")`, expected: 1500 },
        { description: "too many decimals", call: `toMinorUnits("1.999", "EUR")`, expected: null, hidden: true },
        { description: "invalid format", call: `toMinorUnits("-3", "EUR")`, expected: null, hidden: true },
      ],
      explanation: `String manipulation keeps the value exact: the decimal point is moved by concatenating digits rather than multiplying a binary float. Currency-specific exponents come from ISO 4217; production code should use a full table or a library.`,
    },
  ],

  quiz: [
    {
      id: "id-type",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A PostgreSQL `bigint` id should be sent in JSON as…",
      options: ["A JSON number", "A string", "A float with `.0`", "Base64-encoded binary"],
      answer: 1,
      explanation: "JavaScript clients parse JSON numbers as doubles, which lose precision above 2^53 - 1. Strings are exact everywhere.",
    },
    {
      id: "date-format",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which value is the best representation of the moment an order was created?",
      options: ["`\"03/01/2026 10:00\"`", "`1772359200`", "`\"2026-03-01T10:00:00Z\"`", "`\"2026-03-01\"`"],
      answer: 2,
      optionNotes: ["Ambiguous locale format with no time zone.", "Unclear unit (seconds or ms) and unreadable in logs.", null, "A calendar date loses the time; fine for due dates, not instants."],
      explanation: "Instants are RFC 3339 UTC timestamps.",
    },
    {
      id: "stringify-bigint",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What happens?",
      code: { language: "javascript", code: `JSON.stringify({ id: 10n });` },
      options: ["`'{\"id\":10}'`", "`'{\"id\":\"10\"}'`", "It throws a TypeError", "`'{}'`"],
      answer: 2,
      explanation: "`JSON.stringify` throws `TypeError: Do not know how to serialize a BigInt`. Convert to a string in your serializer.",
    },
    {
      id: "allowlist",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Deleting sensitive fields from the database row before `res.json(row)` is as safe as building the response from an explicit allowlist of fields.",
      answer: false,
      explanation: "A denylist fails open: any column added later is exposed automatically. An allowlist fails closed.",
    },
    {
      id: "money-repr",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are safe representations of a price of 19.99 euros?",
      options: ["`{ \"amount\": 1999, \"currency\": \"EUR\" }`", "`{ \"amount\": 19.99 }`", "`{ \"amount\": \"19.99\", \"currency\": \"EUR\" }`", "`{ \"amount\": \"19,99 €\" }`"],
      answers: [0, 2],
      optionNotes: [null, "Binary float and no currency.", null, "Locale-formatted display text is not machine-friendly."],
      explanation: "Integer minor units or decimal strings, always with an explicit currency code.",
    },
  ],

  recap: [
    "Clients exchange representations of resources; the same resource may have several representations.",
    "Map internal models to explicit response DTOs: an allowlist that also converts types.",
    "Ids and large integers as strings, money as minor units + currency, instants as RFC 3339 UTC, calendar days as `YYYY-MM-DD`.",
    "One naming convention, string enums, a clear null-vs-absent rule.",
    "Wrap collections in an object; return related resources as ids/links by default with opt-in `expand`.",
  ],

  flashcards: [
    { id: "fc-representation", kind: "definition", front: "Representation", back: "A document (with a media type) describing a resource's state, e.g. the JSON for /orders/42. Resources are never transferred directly." },
    { id: "fc-safe-int", kind: "concept", front: "Number.MAX_SAFE_INTEGER", back: "9007199254740991 (2^53 - 1). Larger integers parsed from JSON lose precision in JavaScript; send them as strings." },
    { id: "fc-money", kind: "concept", front: "How to send money in JSON", back: "Integer minor units plus ISO 4217 currency ({ amount: 1999, currency: \"EUR\" }) or a decimal string. Never floats." },
    { id: "fc-rfc3339", kind: "syntax", front: "Timestamp format for APIs", back: "RFC 3339 in UTC, e.g. 2026-03-01T10:00:00Z (Date#toISOString)." },
    { id: "fc-dto", kind: "mistake", front: "res.json(dbRow)", back: "Leaks internal fields and couples clients to the schema. Use a response DTO / serializer allowlist." },
  ],

  references: [
    { label: "RFC 8259: The JSON Data Interchange Format", url: "https://www.rfc-editor.org/rfc/rfc8259" },
    { label: "RFC 3339: Date and Time on the Internet", url: "https://www.rfc-editor.org/rfc/rfc3339" },
    { label: "MDN: JSON.stringify", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/stringify" },
    { label: "NestJS: Serialization", url: "https://docs.nestjs.com/techniques/serialization" },
    { label: "Stripe API: Expanding responses", url: "https://docs.stripe.com/api/expanding_objects" },
  ],
};

export default representationDesign;
