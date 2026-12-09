import type { Lesson } from "@/types/content";

const apiVersioningAndEvolution: Lesson = {
  slug: "api-versioning-and-evolution",
  title: "API Versioning, Evolution and Deprecation",
  level: "intermediate",
  minutes: 40,
  summary: "Evolve an API without breaking clients: tell compatible from breaking changes, choose a versioning strategy, and retire old versions with Deprecation and Sunset headers.",
  objectives: [
    "Classify API changes as backwards-compatible or breaking",
    "Apply the tolerant reader pattern on clients and servers",
    "Compare URI path, header, media type, query parameter and date-based versioning",
    "Announce and enforce deprecation with the Deprecation (RFC 9745) and Sunset (RFC 8594) headers",
    "Configure versioning in NestJS 11 with `enableVersioning`",
  ],
  keyConcepts: ["Breaking change", "Additive change", "Tolerant reader", "URI versioning", "Media type versioning", "Date-based versioning", "Deprecation header", "Sunset header"],

  what: `**API versioning** is how a provider lets clients keep working while the API changes. An API is a contract: field names, types, status codes, URLs and behaviour that clients have built code against. Some changes keep that contract (adding an optional field) and some break it (renaming a field).

**Evolution** is the discipline of changing an API mostly through **compatible** changes so that new versions are rarely needed. **Versioning** is the mechanism used when a breaking change is unavoidable: the old and the new contract run side by side, and clients choose which one they talk to, via the URL (\`/v2/orders\`), a header, the media type or a date.

**Deprecation** is the process of announcing that a version or endpoint will go away, and the **sunset** is the moment it actually stops working.`,

  why: `You do not control when clients upgrade. Mobile apps stay installed for years, partner integrations are built once and forgotten, and other teams' services deploy on their own schedules. A breaking change shipped without versioning turns into outages in systems you cannot see.

On the other hand, every live version costs you: more code paths, more tests, more documentation, more security patches. Good versioning strategy balances the two:

- evolve compatibly by default so most releases need no new version;
- when breaking, version explicitly so old clients keep working;
- deprecate with machine-readable signals and dates so clients can plan, and so you can eventually delete old code.`,

  how: `1. **Classify the change.** Additive changes (new endpoint, new optional request field, new response field) are compatible *if* clients follow the tolerant reader rule. Removing, renaming or retyping fields, making optional inputs required, changing defaults, status codes or error types are breaking.
2. **If compatible, just ship it** in the current version and document it in the changelog.
3. **If breaking, introduce a version.** The server routes each request to the right implementation based on the version selector (path segment, header, media type parameter, or the account's pinned API date). Usually only the edge changes: a translation layer converts between the latest internal model and the older representation.
4. **Deprecate the old version** by adding \`Deprecation\` and \`Sunset\` headers plus a \`Link\` to migration docs on every response, contacting known clients and watching usage metrics.
5. **Sunset.** After the date, respond with \`410 Gone\` (or redirect where meaningful) and delete the code.`,

  subtopics: [
    {
      title: "Compatible vs breaking changes",
      body: `| Change | Compatible? | Why |
|---|---|---|
| Add a new endpoint | Yes | Nobody calls it yet |
| Add an optional request field with a default that preserves old behaviour | Yes | Old requests behave the same |
| Add a field to a response | Yes, for tolerant readers | Strict deserializers that reject unknown fields will break |
| Add a new enum value in a response | **Risky** | Clients with exhaustive \`switch\` may crash; document that enums are open |
| Remove or rename a field | **No** | Clients read a field that no longer exists |
| Change a field's type (\`"42"\` to \`42\`) or format | **No** | Parsing fails |
| Make an optional request field required | **No** | Old requests now fail validation |
| Change the default of a parameter, a status code or error \`type\` | **No** | Same request, different behaviour |
| Tighten validation (max length 255 to 100) | **No** | Previously valid requests rejected |

A practical rule: *a change is breaking if any reasonable existing client could observe a difference that makes it fail.*`,
    },
    {
      title: "The tolerant reader pattern",
      body: `Popularised by Martin Fowler, the **tolerant reader** pattern (a client-side expression of Postel's robustness principle) says: read only the fields you need, ignore everything you do not recognise, and be prepared for new enum values. Servers should likewise ignore unknown query parameters only if that is documented (many APIs instead reject unknown fields to catch typos, which is safer for writes).

Tolerant readers are what make additive changes safe. Ship SDKs and examples that behave this way, and say so explicitly in your API guidelines: *"Clients must ignore unknown fields and handle unknown enum values."*`,
      code: {
        language: "typescript",
        code: `// Tolerant: pick what you need, default unknown enum values
type Status = "pending" | "paid" | "unknown";
function readOrder(json: any) {
  const status: Status = ["pending", "paid"].includes(json.status) ? json.status : "unknown";
  return { id: String(json.id), total: Number(json.total), status };
}`,
      },
    },
    {
      title: "Where to put the version",
      body: `| Strategy | Example | Pros | Cons |
|---|---|---|---|
| **URI path** | \`GET /v2/orders/42\` | Obvious, easy to route, test in a browser, cache-friendly | The "same" resource gets several URIs; tempts big-bang versions of everything |
| **Custom header** | \`Api-Version: 2\` | Clean URIs | Invisible in links and logs; caches need \`Vary: Api-Version\` |
| **Media type** | \`Accept: application/vnd.example.order+json; version=2\` | Most "RESTful": versions the representation, not the resource | Harder to use and test; needs \`Vary: Accept\` |
| **Query parameter** | \`/orders/42?api-version=2024-10-01\` | Easy to add; used by Azure APIs | Mixes versioning with filtering; easy to drop when building links |
| **Date-based (pinned)** | \`Stripe-Version: 2024-06-20\`, default pinned per account | Fine-grained, small changes; clients upgrade on their own schedule | Requires a version-translation layer in the server |

Most public APIs choose **URI major versions** for simplicity, and avoid needing \`v3\` by evolving compatibly. Whatever you choose, pick one scheme for the whole API and default sensibly: never silently move unversioned clients to a new major version.`,
    },
    {
      title: "Date-based versioning and version translation",
      body: `Stripe popularised **date-based versioning**: every breaking change ships as a small, named change tied to a release date. Each account is **pinned** to the version that was current when it made its first request, and can override per request with a header. Internally the server runs **only the latest code**; a chain of *version change modules* transforms responses (and requests) backwards, one step at a time, until they match the client's pinned date.

This keeps upgrades small (clients adopt one change at a time instead of a whole \`v2\`) and keeps the core codebase single-version. The cost is building and testing the transformation chain.`,
    },
    {
      title: "Deprecation and Sunset headers",
      body: `Two standard response headers make deprecation machine-readable:

- **\`Deprecation\`** (RFC 9745, March 2025) says the resource is or will be deprecated, as a Structured Field **date** (\`@\` followed by a Unix timestamp): \`Deprecation: @1767225600\` (1 January 2026). A date in the past means "already deprecated". Deprecated still works.
- **\`Sunset\`** (RFC 8594, 2019) gives the HTTP-date after which the resource is expected to become unresponsive: \`Sunset: Wed, 01 Jul 2026 00:00:00 GMT\`. The sunset must not be earlier than the deprecation date.
- **\`Link\`** points to human documentation: \`Link: <https://developer.example.com/migrate-v2>; rel="deprecation"; type="text/html"\` (RFC 9745) and optionally \`rel="sunset"\` (RFC 8594).

Client SDKs, API gateways and monitoring tools can detect these headers and warn developers long before the sunset. After the sunset, return **410 Gone** with a problem details body linking to the migration guide.`,
      code: {
        language: "text",
        code: `HTTP/1.1 200 OK
Content-Type: application/json
Deprecation: @1767225600
Sunset: Wed, 01 Jul 2026 00:00:00 GMT
Link: <https://developer.example.com/migrate-v2>; rel="deprecation"; type="text/html"`,
      },
    },
    {
      title: "Versioning in NestJS 11",
      body: `NestJS has built-in versioning. Enable it once in \`main.ts\` and choose a type: \`VersioningType.URI\` (\`/v1/...\`), \`HEADER\` (custom header name), \`MEDIA_TYPE\` (a key in the \`Accept\` header, such as \`v=\`) or \`CUSTOM\` (your own extractor). Then mark controllers or individual routes with \`@Version()\` or the \`version\` option of \`@Controller()\`. \`VERSION_NEUTRAL\` marks routes that serve every version, and \`defaultVersion\` decides what unversioned requests receive.`,
      code: {
        language: "typescript",
        filename: "main.ts + orders.controller.ts",
        code: `// main.ts
app.enableVersioning({ type: VersioningType.URI, defaultVersion: "1" });

// orders.controller.ts
@Controller({ path: "orders", version: "1" })
export class OrdersV1Controller {
  @Get(":id") findOne(@Param("id") id: string) { /* returns { id, total: "12.50" } */ }
}

@Controller({ path: "orders", version: "2" })
export class OrdersV2Controller {
  @Get(":id") findOne(@Param("id") id: string) { /* returns { id, total: { amount: 1250, currency: "EUR" } } */ }
}

@Controller({ path: "health", version: VERSION_NEUTRAL })
export class HealthController { @Get() ok() { return { status: "ok" }; } }`,
      },
    },
  ],

  syntax: {
    body: "The four common version selectors and the deprecation signals, as they appear on the wire:",
    code: {
      language: "text",
      code: `GET /v2/orders/42                                   # URI path
GET /orders/42  Api-Version: 2                      # custom header (+ Vary: Api-Version)
GET /orders/42  Accept: application/vnd.acme+json;version=2   # media type (+ Vary: Accept)
GET /orders/42?api-version=2024-10-01               # query parameter

# deprecation signals on responses of the old version
Deprecation: @<unix-seconds>
Sunset: <HTTP-date>
Link: <https://docs.example.com/migrate>; rel="deprecation"`,
    },
  },

  examples: [
    {
      id: "classify-changes",
      title: "Detecting breaking changes between two response schemas",
      level: "basic",
      language: "javascript",
      runnable: true,
      explanation: "A tiny schema diff: removed fields and changed types are breaking, added fields are additive. Real tools such as oasdiff do the same over whole OpenAPI documents in CI.",
      code: `function diffSchemas(oldFields, newFields) {
  const breaking = [];
  const additive = [];
  for (const [name, type] of Object.entries(oldFields)) {
    if (!(name in newFields)) breaking.push(\`removed \${name}\`);
    else if (newFields[name] !== type) breaking.push(\`\${name}: \${type} -> \${newFields[name]}\`);
  }
  for (const name of Object.keys(newFields)) {
    if (!(name in oldFields)) additive.push(\`added \${name}\`);
  }
  return { breaking, additive };
}

const v1 = { id: "string", total: "string", status: "string" };
const next = { id: "string", total: "object", status: "string", createdAt: "string" };
console.log(diffSchemas(v1, next));
console.log(diffSchemas(v1, { ...v1, notes: "string" }).breaking.length === 0);`,
      expectedOutput: `{ breaking: [ 'total: string -> object' ], additive: [ 'added createdAt' ] }
true`,
    },
    {
      id: "version-router",
      title: "Routing by URI, header or media type",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      explanation: "One resolver accepts the three common selectors, falls back to a default version, and rejects unknown versions. The handlers return different representations of the same order.",
      code: `const handlers = {
  "1": (order) => ({ id: order.id, total: (order.cents / 100).toFixed(2) }),
  "2": (order) => ({ id: order.id, total: { amount: order.cents, currency: order.currency } }),
};

function resolveVersion(req) {
  const fromPath = req.path.match(/^\\/v(\\d+)\\//)?.[1];
  const fromHeader = req.headers["api-version"];
  const fromAccept = req.headers.accept?.match(/version=(\\d+)/)?.[1];
  return fromPath ?? fromHeader ?? fromAccept ?? "1";
}

function getOrder(req) {
  const version = resolveVersion(req);
  const handler = handlers[version];
  if (!handler) return { status: 400, body: { title: "Unsupported API version", version } };
  return { status: 200, body: handler({ id: "42", cents: 1250, currency: "EUR" }) };
}

console.log(JSON.stringify(getOrder({ path: "/v1/orders/42", headers: {} }).body));
console.log(JSON.stringify(getOrder({ path: "/orders/42", headers: { "api-version": "2" } }).body));
console.log(JSON.stringify(getOrder({ path: "/orders/42", headers: { accept: "application/vnd.acme+json;version=2" } }).body));
console.log(getOrder({ path: "/v9/orders/42", headers: {} }).status);`,
      expectedOutput: `{"id":"42","total":"12.50"}
{"id":"42","total":{"amount":1250,"currency":"EUR"}}
{"id":"42","total":{"amount":1250,"currency":"EUR"}}
400`,
    },
    {
      id: "date-versions",
      title: "Date-based versioning with a backwards transformation chain",
      level: "advanced",
      language: "javascript",
      runnable: true,
      explanation: "The server only produces the latest representation. Each change knows how to undo itself. For a client pinned to an older date, every change newer than that date is applied in reverse order, newest first. ISO dates compare correctly as strings.",
      code: `const changes = [
  { date: "2024-03-01", name: "split name", down: (u) => { const { firstName, lastName, ...rest } = u; return { ...rest, name: \`\${firstName} \${lastName}\` }; } },
  { date: "2025-01-15", name: "rename created", down: (u) => { const { createdAt, ...rest } = u; return { ...rest, created: createdAt }; } },
];

function render(latest, pinnedVersion) {
  return changes
    .filter((c) => c.date > pinnedVersion)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .reduce((body, change) => change.down(body), latest);
}

const latestUser = { id: "u1", firstName: "Ada", lastName: "Lovelace", createdAt: "2023-05-01" };
console.log(JSON.stringify(render(latestUser, "2025-06-01")));
console.log(JSON.stringify(render(latestUser, "2024-06-01")));
console.log(JSON.stringify(render(latestUser, "2023-01-01")));`,
      expectedOutput: `{"id":"u1","firstName":"Ada","lastName":"Lovelace","createdAt":"2023-05-01"}
{"id":"u1","firstName":"Ada","lastName":"Lovelace","created":"2023-05-01"}
{"id":"u1","created":"2023-05-01","name":"Ada Lovelace"}`,
    },
    {
      id: "deprecation-headers",
      title: "Real world: deprecation and sunset middleware",
      level: "real-world",
      language: "javascript",
      runnable: true,
      explanation: "Before the sunset, the old version still answers but advertises its deprecation. After the sunset it returns 410 Gone with a problem body. `toUTCString()` produces the IMF-fixdate format HTTP requires; the Deprecation header uses `@` plus Unix seconds.",
      code: `const policy = {
  deprecatedAt: new Date("2026-01-01T00:00:00Z"),
  sunsetAt: new Date("2026-07-01T00:00:00Z"),
  docs: "https://developer.example.com/migrate-v2",
};

function withDeprecation(handler, now) {
  return (req) => {
    if (now >= policy.sunsetAt) {
      return {
        status: 410,
        headers: { "content-type": "application/problem+json", link: \`<\${policy.docs}>; rel="sunset"\` },
        body: { type: "about:blank", title: "Gone", status: 410, detail: "API v1 was retired. See the migration guide." },
      };
    }
    const res = handler(req);
    res.headers = {
      ...res.headers,
      deprecation: \`@\${policy.deprecatedAt.getTime() / 1000}\`,
      sunset: policy.sunsetAt.toUTCString(),
      link: \`<\${policy.docs}>; rel="deprecation"; type="text/html"\`,
    };
    return res;
  };
}

const v1Handler = () => ({ status: 200, headers: { "content-type": "application/json" }, body: { id: "42" } });

const before = withDeprecation(v1Handler, new Date("2026-03-10T00:00:00Z"))({});
console.log(before.status, before.headers.deprecation);
console.log(before.headers.sunset);
const after = withDeprecation(v1Handler, new Date("2026-08-01T00:00:00Z"))({});
console.log(after.status, after.body.title);`,
      expectedOutput: `200 @1767225600
Wed, 01 Jul 2026 00:00:00 GMT
410 Gone`,
    },
  ],

  internals: `**Caching and versions.** Caches key responses by URL. With URI versioning, \`/v1/orders/42\` and \`/v2/orders/42\` are different cache entries automatically. With header or media-type versioning the URL is the same, so the server **must** send \`Vary: Api-Version\` (or \`Vary: Accept\`); otherwise a CDN may serve a v2 body to a v1 client.

**Implementation shape.** Mature APIs rarely duplicate whole stacks per version. The usual design is a single domain core plus per-version **adapters** at the edge (request mappers, response serializers) or a translation chain as in date-based versioning. This keeps business rules and security fixes in one place.

**Version resolution order.** Frameworks resolve the version before route matching. NestJS, for example, extracts the version from the URI prefix, header or media type according to \`enableVersioning\`, then picks the handler whose \`version\` metadata matches, falling back to \`VERSION_NEUTRAL\` routes and finally to \`defaultVersion\` for unversioned requests.

**Structured fields.** \`Deprecation\` is defined as an RFC 9651 Structured Field Item of type Date, serialised as \`@\` plus integer seconds since the epoch. Early drafts used \`Deprecation: true\` or an HTTP-date; the final RFC 9745 only defines the date form. \`Sunset\` predates structured fields and uses the classic HTTP-date format.`,

  mistakes: [
    {
      title: "Treating a field rename as a minor change",
      explanation: "Renaming `created` to `createdAt` in place breaks every client that reads `created`. Add the new field, keep the old one (marked deprecated in the docs) until a new version or sunset removes it.",
      wrong: { language: "json", code: `// v1 yesterday: { "id": "42", "created": "2025-01-01" }\n// v1 today:     { "id": "42", "createdAt": "2025-01-01" }` },
      right: { language: "json", code: `// v1 today: both fields, old one documented as deprecated\n{ "id": "42", "created": "2025-01-01", "createdAt": "2025-01-01" }` },
    },
    {
      title: "Strict clients that reject unknown fields",
      explanation: "A client deserializer configured to fail on unknown properties turns every additive server change into an outage. Clients should be tolerant readers; strictness belongs on the server's input validation, not on clients parsing responses.",
      wrong: { language: "typescript", code: `const Order = z.object({ id: z.string(), total: z.number() }).strict();\nOrder.parse(await res.json()); // throws once the server adds "currency"` },
      right: { language: "typescript", code: `const Order = z.object({ id: z.string(), total: z.number() }); // unknown keys are stripped\nOrder.parse(await res.json());` },
    },
    {
      title: "Header versioning without Vary",
      explanation: "If the version is chosen by a request header, caches must know the response depends on it. Forgetting `Vary: Api-Version` lets a shared cache return v2 bodies to v1 clients.",
    },
    {
      title: "Defaulting unversioned requests to the newest version",
      explanation: "If clients that never sent a version silently start receiving v2 on release day, versioning gave them no protection. Default to the oldest supported version, pin accounts to a version, or require the version explicitly.",
    },
    {
      title: "Sunsetting without warning",
      explanation: "Turning v1 off on a date that only appeared in a blog post breaks integrations whose owners never read it. Send Deprecation/Sunset headers for months, email known consumers, and track remaining traffic per client before switching off.",
    },
  ],

  bestPractices: [
    "Evolve compatibly by default: add, never remove or rename, within a version.",
    "Document that clients must ignore unknown fields and handle unknown enum values (tolerant reader).",
    "Choose one versioning scheme for the whole API; URI major versions are the simplest to operate.",
    "Keep one domain core and translate at the edge instead of copying code per version.",
    "Run an OpenAPI diff tool in CI to flag breaking changes before they merge.",
    "Announce deprecation with `Deprecation`, `Sunset` and `Link` headers, plus changelog and direct communication; measure per-client usage of old versions.",
    "After the sunset return `410 Gone` with a problem details body pointing to the migration guide.",
  ],

  interview: [
    {
      question: "Which changes to a REST API are breaking?",
      answer: "Anything an existing client can observe as failure: removing or renaming fields or endpoints, changing types or formats, making optional input required, tightening validation, changing defaults, status codes, error types or semantics, and (for strict clients) adding enum values. Adding endpoints, optional inputs and response fields is compatible provided clients are tolerant readers.",
      level: "intermediate",
    },
    {
      question: "Compare URI versioning with media type versioning.",
      answer: "URI versioning (`/v2/orders`) is explicit, easy to route, test and cache, but gives one resource several URIs. Media type versioning (`Accept: application/vnd.acme.v2+json`) versions the representation and keeps URIs stable, which is closer to REST principles, but is harder to discover and test, and needs `Vary: Accept` for caches. Most public APIs pick URI versioning for operational simplicity.",
      level: "intermediate",
    },
    {
      question: "How does Stripe-style date versioning work and why use it?",
      answer: "Each breaking change is released as a small dated change. Accounts are pinned to the version current at their first request and can override per request with a header. The server implements only the newest behaviour and applies a chain of backward transformations for older pinned versions. Clients upgrade one small change at a time and the provider avoids maintaining parallel codebases.",
      level: "advanced",
    },
    {
      question: "How do you retire an old API version safely?",
      answer: "Announce in docs and changelog, send `Deprecation` (RFC 9745) and `Sunset` (RFC 8594) headers with a `Link rel=\"deprecation\"` to the migration guide, notify known consumers, track usage per client, possibly run brownouts (short planned outages) to surface forgotten integrations, and after the sunset respond with 410 Gone and a problem details body.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "classify-change",
      kind: "code",
      language: "javascript",
      title: "Classify a schema change",
      difficulty: "medium",
      prompt: `Write \`classifyChange(oldSchema, newSchema)\` for request/response field definitions. Each schema maps field names to \`{ type, required }\`. Return \`"breaking"\` if any of these hold, otherwise \`"compatible"\`:

- a field was removed;
- a field's \`type\` changed;
- a field that existed as optional is now required;
- a **new** field is required.`,
      requirements: [
        "Return the string \"breaking\" or \"compatible\"",
        "Adding optional fields is compatible",
        "Making a required field optional is compatible",
      ],
      hints: [
        "Loop over old fields first: removed or retyped means breaking.",
        "Then loop over new fields: a new field (or a previously optional one) with `required: true` is breaking.",
      ],
      starter: `function classifyChange(oldSchema, newSchema) {
  return Object.keys(newSchema).length >= Object.keys(oldSchema).length ? "compatible" : "breaking";
}`,
      solution: `function classifyChange(oldSchema, newSchema) {
  for (const [name, def] of Object.entries(oldSchema)) {
    const next = newSchema[name];
    if (!next) return "breaking";
    if (next.type !== def.type) return "breaking";
    if (!def.required && next.required) return "breaking";
  }
  for (const [name, def] of Object.entries(newSchema)) {
    if (!(name in oldSchema) && def.required) return "breaking";
  }
  return "compatible";
}`,
      tests: [
        { description: "adding an optional field", call: `classifyChange({ id: { type: "string", required: true } }, { id: { type: "string", required: true }, note: { type: "string", required: false } })`, expected: "compatible" },
        { description: "removing a field", call: `classifyChange({ id: { type: "string", required: true }, note: { type: "string", required: false } }, { id: { type: "string", required: true } })`, expected: "breaking" },
        { description: "changing a type", call: `classifyChange({ total: { type: "string", required: true } }, { total: { type: "number", required: true } })`, expected: "breaking" },
        { description: "optional becomes required", call: `classifyChange({ note: { type: "string", required: false } }, { note: { type: "string", required: true } })`, expected: "breaking" },
        { description: "new required field", call: `classifyChange({ id: { type: "string", required: true } }, { id: { type: "string", required: true }, sku: { type: "string", required: true } })`, expected: "breaking", hidden: true },
        { description: "required becomes optional", call: `classifyChange({ note: { type: "string", required: true } }, { note: { type: "string", required: false } })`, expected: "compatible", hidden: true },
      ],
      explanation: "The rules mirror what old clients experience: they still send old requests (so new required inputs reject them) and still read old fields (so removals and type changes break parsing). Relaxing a requirement accepts strictly more requests, so it is safe.",
    },
    {
      id: "deprecation-header-values",
      kind: "code",
      language: "javascript",
      title: "Generate deprecation headers",
      difficulty: "medium",
      prompt: `Write \`deprecationHeaders({ deprecatedAt, sunsetAt, docsUrl })\` where both dates are ISO strings. Return an object with lowercase keys:

- \`deprecation\`: \`@\` + Unix seconds of \`deprecatedAt\`;
- \`sunset\`: the HTTP-date of \`sunsetAt\` (use \`toUTCString()\`);
- \`link\`: \`<docsUrl>; rel="deprecation"\`.

If \`sunsetAt\` is earlier than \`deprecatedAt\`, throw an \`Error\` with message \`"sunset before deprecation"\`.`,
      requirements: [
        "Deprecation uses the structured-field date form @<seconds>",
        "Sunset uses IMF-fixdate via toUTCString",
        "Reject inconsistent dates",
      ],
      hints: [
        "`new Date(iso).getTime()` is milliseconds; divide by 1000 and use `Math.floor`.",
        "Compare the two `getTime()` values before building the object.",
      ],
      starter: `function deprecationHeaders({ deprecatedAt, sunsetAt, docsUrl }) {
  return { deprecation: "true", sunset: sunsetAt, link: docsUrl };
}`,
      solution: `function deprecationHeaders({ deprecatedAt, sunsetAt, docsUrl }) {
  const dep = new Date(deprecatedAt);
  const sun = new Date(sunsetAt);
  if (sun.getTime() < dep.getTime()) throw new Error("sunset before deprecation");
  return {
    deprecation: \`@\${Math.floor(dep.getTime() / 1000)}\`,
    sunset: sun.toUTCString(),
    link: \`<\${docsUrl}>; rel="deprecation"\`,
  };
}`,
      tests: [
        { description: "builds all three headers", call: `deprecationHeaders({ deprecatedAt: "2026-01-01T00:00:00Z", sunsetAt: "2026-07-01T00:00:00Z", docsUrl: "https://d.example/m" })`, expected: { deprecation: "@1767225600", sunset: "Wed, 01 Jul 2026 00:00:00 GMT", link: "<https://d.example/m>; rel=\"deprecation\"" } },
        { description: "rejects sunset before deprecation", call: `(() => { try { deprecationHeaders({ deprecatedAt: "2026-07-01T00:00:00Z", sunsetAt: "2026-01-01T00:00:00Z", docsUrl: "x" }); return "no error"; } catch (e) { return e.message; } })()`, expected: "sunset before deprecation" },
        { description: "same day is allowed", call: `deprecationHeaders({ deprecatedAt: "1970-01-02T00:00:00Z", sunsetAt: "1970-01-02T00:00:00Z", docsUrl: "x" }).deprecation`, expected: "@86400", hidden: true },
      ],
      explanation: "RFC 9745 serialises Deprecation as a Structured Field Date (`@` + integer seconds). Sunset (RFC 8594) uses the HTTP-date format that `toUTCString()` produces. RFC 8594 also notes the sunset should not precede deprecation, so validating it prevents contradictory signals.",
    },
    {
      id: "versioning-plan",
      kind: "self-check",
      language: "text",
      title: "Plan a breaking change",
      difficulty: "hard",
      prompt: "Your `GET /v1/orders/{id}` returns `total` as a string (\"12.50\"). You must switch to `{ amount: 1250, currency: \"EUR\" }`. Write a migration plan: versioning approach, how v1 and v2 share code, cache considerations, the deprecation timeline with exact headers, how you will measure remaining v1 usage, and what happens after the sunset.",
      requirements: [
        "Explain why this is breaking and how the old contract survives",
        "Give concrete header values and dates",
        "Describe the post-sunset behaviour",
      ],
      hints: [
        "Could you avoid a new version entirely by adding a new field instead of changing `total`?",
        "Think about a v1 adapter that converts the v2 representation back.",
      ],
      solution: `1. Breaking: total changes type (string -> object). First consider the additive option: keep "total" and add "totalMoney": { amount, currency } in v1. If the product requires the clean shape, ship /v2.
2. Approach: URI versioning, /v2/orders/{id}. One domain service returns Money; v1 serializer converts to (amount/100).toFixed(2), v2 serializer returns the object.
3. Caching: separate URIs, so no Vary needed; CDN purges per prefix.
4. Timeline: v2 GA 2026-01-01. v1 responses from that day:
   Deprecation: @1767225600
   Sunset: Wed, 01 Jul 2026 00:00:00 GMT
   Link: <https://developer.example.com/migrate-orders-v2>; rel="deprecation"; type="text/html"
   Changelog entry, emails to API key owners, banner in developer portal.
5. Measure: metrics on requests per API key per version; contact the top remaining consumers monthly; two short brownouts (May, June) returning 410 for 10 minutes.
6. After 2026-07-01: v1 returns 410 Gone, Content-Type application/problem+json, detail and Link rel="sunset" to the guide; remove v1 serializer one release later.`,
      explanation: "A good plan first checks whether an additive change suffices, keeps business logic single-sourced, publishes machine-readable signals early, verifies with data that clients moved, and ends with a clear, documented failure mode.",
      checklist: [
        "Considers an additive alternative before introducing a new version",
        "v1 and v2 share one domain implementation with per-version serializers or adapters",
        "Deprecation uses @<unix seconds>, Sunset uses an HTTP-date, and Sunset is after Deprecation",
        "Includes a way to measure per-client usage of the old version",
        "Post-sunset behaviour is 410 Gone with a problem details body and migration link",
      ],
    },
  ],

  quiz: [
    {
      id: "q-additive",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which changes are backwards-compatible for tolerant-reader clients?",
      options: ["Adding a response field", "Adding a new endpoint", "Renaming a response field", "Making an optional request field required", "Adding an optional query parameter"],
      answers: [0, 1, 4],
      optionNotes: [null, null, "Clients still read the old name.", "Old requests that omit it now fail.", null],
      explanation: "Additions that do not change existing behaviour are compatible. Renames and tightened requirements break existing clients.",
    },
    {
      id: "q-vary",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You version with the `Api-Version` request header and serve through a CDN. Some v1 clients receive v2 bodies. What is missing?",
      options: ["`Cache-Control: no-store`", "`Vary: Api-Version`", "`Deprecation` header", "A `/v1` path prefix"],
      answer: 1,
      optionNotes: ["Would fix it by disabling caching entirely, which throws away the benefit.", null, "Unrelated to cache keys.", "Would work, but changes the strategy; the direct fix is Vary."],
      explanation: "`Vary` tells caches which request headers affect the response, so they store separate entries per version.",
    },
    {
      id: "q-deprecation-format",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "Which value is valid for the `Deprecation` header defined in RFC 9745?",
      options: ["`Deprecation: true`", "`Deprecation: @1767225600`", "`Deprecation: 2026-01-01`", "`Deprecation: v1`"],
      answer: 1,
      explanation: "RFC 9745 defines Deprecation as a Structured Field Date: `@` followed by seconds since the Unix epoch. `true` was used by earlier drafts only.",
    },
    {
      id: "q-sunset-status",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which HTTP status code should a retired (sunset) API version return? Give the number.",
      accepted: ["410"],
      explanation: "410 Gone says the resource existed but has been permanently removed, which is exactly the situation after a sunset.",
    },
    {
      id: "q-enum",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Adding a new value to a response enum (e.g. status `\"refunded\"`) can break clients even though no field was removed.",
      answer: true,
      explanation: "Clients with exhaustive switches or strict enum parsing fail on unknown values. Document enums as open-ended and make clients handle unknown values.",
    },
  ],

  recap: [
    "Prefer evolution: additive changes do not need a new version if clients are tolerant readers.",
    "Breaking changes include removals, renames, type changes, new required inputs, tighter validation and changed defaults.",
    "Versions can live in the URI path, a header, the media type, a query parameter or an account-pinned date; header and media-type schemes need `Vary`.",
    "Deprecate with `Deprecation: @<seconds>` (RFC 9745), `Sunset: <HTTP-date>` (RFC 8594) and `Link rel=\"deprecation\"`; return 410 after the sunset.",
    "NestJS 11: `app.enableVersioning({ type: VersioningType.URI })` plus `version` on controllers or `@Version()` on routes.",
  ],

  flashcards: [
    { id: "fc-tolerant", kind: "concept", front: "What is a tolerant reader?", back: "A client that reads only the fields it needs and ignores unknown fields and enum values, so additive server changes do not break it." },
    { id: "fc-headers", kind: "syntax", front: "Headers that announce deprecation and removal?", back: "`Deprecation: @<unix seconds>` (RFC 9745), `Sunset: <HTTP-date>` (RFC 8594), `Link: <...>; rel=\"deprecation\"`." },
    { id: "fc-breaking", kind: "definition", front: "Breaking change?", back: "A change that any reasonable existing client can observe as a failure: removal, rename, type change, new required input, changed default or semantics." },
    { id: "fc-date", kind: "concept", front: "How does date-based versioning keep one codebase?", back: "The server produces only the latest representation and applies backward transformations for each change newer than the client's pinned date." },
    { id: "fc-nest", kind: "syntax", front: "Enable URI versioning in NestJS?", back: "`app.enableVersioning({ type: VersioningType.URI, defaultVersion: \"1\" })` then `@Controller({ path: \"orders\", version: \"2\" })`." },
  ],

  references: [
    { label: "RFC 9745: The Deprecation HTTP Response Header Field", url: "https://www.rfc-editor.org/rfc/rfc9745" },
    { label: "RFC 8594: The Sunset HTTP Header Field", url: "https://www.rfc-editor.org/rfc/rfc8594" },
    { label: "NestJS: Versioning", url: "https://docs.nestjs.com/techniques/versioning" },
    { label: "Stripe: API versioning", url: "https://docs.stripe.com/api/versioning" },
    { label: "Martin Fowler: Tolerant Reader", url: "https://martinfowler.com/bliki/TolerantReader.html" },
  ],
};

export default apiVersioningAndEvolution;
