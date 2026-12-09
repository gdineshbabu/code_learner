import type { Lesson } from "@/types/content";

const headersAndContentNegotiation: Lesson = {
  slug: "headers-and-content-negotiation",
  title: "Headers, Content Negotiation and CORS",
  level: "intermediate",
  minutes: 45,
  summary: "Use request and response headers deliberately, negotiate formats and languages with Accept headers and q-values, answer 406/415 correctly, set Vary, name custom headers well and configure CORS preflights for browser clients.",
  objectives: [
    "Classify headers by role: representation metadata, content negotiation, authentication, control and CORS",
    "Implement proactive content negotiation with `Accept`, `Accept-Language`, `Accept-Encoding` and q-values",
    "Return `406 Not Acceptable` and `415 Unsupported Media Type` in the right situations",
    "Explain why `Vary` is required when responses depend on request headers",
    "Configure CORS response headers for a preflighted cross-origin API request",
  ],
  keyConcepts: ["Header fields", "Content-Type", "Accept", "q-values", "Proactive negotiation", "406 Not Acceptable", "415 Unsupported Media Type", "Vary", "RFC 6648 (no X- prefix)", "CORS preflight", "Access-Control-Allow-Origin"],

  what: `**Header fields** are the \`Name: value\` lines that follow the request or status line. They carry **metadata** about the message, the representation in the body, the client and the server. Names are **case-insensitive** (\`content-type\` equals \`Content-Type\`; HTTP/2 and HTTP/3 transmit them in lower case).

**Content negotiation** is how a single resource URL can be served in different **representations**: JSON or CSV, English or German, gzip or Brotli. With *proactive* (server-driven) negotiation the client lists what it can handle in \`Accept*\` headers, and the server picks the best match and labels the response with \`Content-Type\`, \`Content-Language\` and \`Content-Encoding\`.

**CORS** (Cross-Origin Resource Sharing) is a set of headers that lets a server tell **browsers** which other origins may call it from JavaScript.`,

  why: `Headers keep URLs about **resources** and bodies about **data**, while cross-cutting concerns travel separately:

- \`/reports/42\` can be fetched as JSON by an app and as CSV by a spreadsheet tool without inventing \`/reports/42.csv\` and \`/reports/42/json\` URLs.
- Authentication (\`Authorization\`), tracing (\`traceparent\`), caching (\`Cache-Control\`, \`ETag\`) and rate limits work the same way for every endpoint because they live in headers that gateways and middleware understand.
- Wrong headers cause real bugs: a JSON body sent with \`Content-Type: text/plain\` is ignored by \`express.json()\`, so \`req.body\` is \`undefined\`; a response that varies by \`Accept-Language\` without \`Vary\` gets cached in German and served to English users.
- Every SPA calling an API on a different origin hits CORS. Misconfigured CORS is either a blocked frontend or a security hole.`,

  how: `**Negotiation algorithm (server-driven):**

1. Parse the relevant request header into a list of ranges with weights: \`Accept: application/json;q=0.9, text/csv\` → \`text/csv\` (q=1), \`application/json\` (q=0.9). A missing \`q\` means 1; \`q=0\` means "not acceptable".
2. For each type the server can produce, find the **most specific** matching range (\`text/csv\` beats \`text/*\` beats \`*/*\`) and take its weight.
3. Pick the server type with the highest weight; break ties with the server's own preference order.
4. If nothing has q > 0, either respond \`406 Not Acceptable\` or (often friendlier, and allowed by RFC 9110) ignore the header and send the default representation.
5. Add \`Vary: Accept\` so caches key the stored response on that header too.

**Request bodies** go the other direction: the client declares \`Content-Type\`; if the server cannot process that media type it answers \`415 Unsupported Media Type\` (optionally with \`Accept\` or \`Accept-Patch\` listing supported types).

**CORS:** for a cross-origin \`fetch\` that is not "simple" (e.g. method PUT/PATCH/DELETE, \`Content-Type: application/json\`, or an \`Authorization\` header), the browser first sends an \`OPTIONS\` **preflight** with \`Origin\`, \`Access-Control-Request-Method\` and \`Access-Control-Request-Headers\`. The server answers with \`Access-Control-Allow-*\` headers; only if they permit the request does the browser send the real one, and the real response must also carry \`Access-Control-Allow-Origin\`.`,

  subtopics: [
    {
      title: "Header roles in an API",
      body: `| Role | Request headers | Response headers |
|---|---|---|
| Representation metadata | \`Content-Type\`, \`Content-Length\`, \`Content-Encoding\` | same, plus \`Content-Language\` |
| Negotiation | \`Accept\`, \`Accept-Language\`, \`Accept-Encoding\` | \`Vary\` |
| Authentication | \`Authorization\` | \`WWW-Authenticate\` |
| Control / context | \`Host\`, \`User-Agent\`, \`Prefer\`, \`traceparent\` | \`Location\`, \`Retry-After\`, \`Allow\` |
| Caching & conditionals (module 03) | \`If-None-Match\`, \`If-Match\` | \`Cache-Control\`, \`ETag\`, \`Last-Modified\` |
| CORS | \`Origin\`, \`Access-Control-Request-*\` | \`Access-Control-Allow-*\`, \`Access-Control-Expose-Headers\` |

Treat header names case-insensitively in your own code. Node lower-cases them in \`req.headers\`, and the Fetch API's \`Headers\` object is case-insensitive.`,
    },
    {
      title: "Content-Type and media types",
      body: `A **media type** is \`type/subtype\` plus optional parameters: \`application/json\`, \`text/csv; charset=utf-8\`, \`application/problem+json\`, \`application/merge-patch+json\`. The \`+json\` **structured syntax suffix** tells generic tools "this is JSON underneath", so JSON parsers and viewers still work.

- JSON is always UTF-8 (RFC 8259), so \`charset\` is unnecessary for \`application/json\`.
- Express's \`express.json()\` only parses bodies whose type matches \`application/json\` by default; configure \`type: ["application/json", "application/*+json"]\` to also accept \`merge-patch+json\` or \`problem+json\`.
- Vendor types such as \`application/vnd.github+json\` let an API identify its own format (and sometimes a version, see the versioning lesson in module 04).`,
    },
    {
      title: "Accept, Accept-Language, Accept-Encoding and q-values",
      body: `- **Accept** selects the media type: \`Accept: text/csv, application/json;q=0.5\`.
- **Accept-Language** selects the natural language: \`Accept-Language: de-CH, de;q=0.9, en;q=0.5\`. Respond with \`Content-Language: de\`. Many APIs return machine data (codes, ISO dates) and only localise human-readable messages.
- **Accept-Encoding** selects compression: \`gzip, deflate, br, zstd\`. Respond with \`Content-Encoding: br\`. This is usually done by a reverse proxy, CDN or \`compression\` middleware, not by your handlers.

**q-values** ("quality") range from 0 to 1 with up to three decimals. Order in the header does not matter; weight and specificity do.`,
      code: {
        language: "text",
        code: `GET /reports/42 HTTP/1.1
Accept: text/csv, application/json;q=0.8, */*;q=0.1
Accept-Language: fr, en;q=0.7
Accept-Encoding: br, gzip

HTTP/1.1 200 OK
Content-Type: text/csv; charset=utf-8
Content-Language: fr
Content-Encoding: br
Vary: Accept, Accept-Language, Accept-Encoding`,
      },
    },
    {
      title: "406 vs 415",
      body: `They are easy to mix up:

- **406 Not Acceptable**: about the **response**. The client's \`Accept*\` headers exclude every representation the server can produce. Many public APIs avoid 406 and fall back to JSON instead; both behaviours are permitted, so document yours.
- **415 Unsupported Media Type**: about the **request body**. The client sent \`Content-Type: application/xml\` (or a patch format) the endpoint does not understand. Also correct when the body is compressed with an unsupported \`Content-Encoding\`.

Mnemonic: *406 = I cannot give you what you accept; 415 = I cannot accept what you give me.*`,
    },
    {
      title: "Vary: telling caches what the response depends on",
      body: `A cache normally keys stored responses on method + URL. If the server picked the representation based on \`Accept\` or \`Accept-Language\`, a cache must also consider those request headers, otherwise it will replay a CSV response to a client that asked for JSON.

\`Vary: Accept, Accept-Language\` instructs caches to include those request header values in the secondary cache key. \`Vary: Origin\` is required when \`Access-Control-Allow-Origin\` echoes the caller's origin. \`Vary: *\` effectively disables shared caching. Keep the list short: every varied header multiplies cache entries. Full caching semantics are covered in the *Caching and Collections* module.`,
    },
    {
      title: "Custom headers: naming and when to use them",
      body: `Since **RFC 6648 (2012)** the \`X-\` prefix for new headers is deprecated: experimental headers that later became standards (\`X-Forwarded-For\` → \`Forwarded\`) left everybody supporting two names. Name custom headers descriptively without a prefix, e.g. \`Request-Id\`, \`Idempotency-Key\`, \`RateLimit-Policy\`, and check the IANA field registry for an existing one first. Existing \`X-\` headers (\`X-Request-Id\`, \`X-Forwarded-For\`) are still widely used; do not rename working integrations just for style.

Prefer standard headers when they exist (\`traceparent\` from W3C Trace Context instead of an ad-hoc trace header, \`Retry-After\` instead of \`X-Retry-In\`). Put **resource data** in the body, not in headers. Browsers can only read non-safelisted response headers in cross-origin JavaScript if you list them in \`Access-Control-Expose-Headers\`.`,
    },
    {
      title: "CORS preflight for APIs",
      body: `CORS only matters for **browsers**; curl, servers and mobile apps ignore it. It relaxes the same-origin policy, it does not protect your API (authentication does).

Server responsibilities:

- Answer \`OPTIONS\` preflights with \`204\` and: \`Access-Control-Allow-Origin\` (a specific origin, or \`*\` for public, credential-less APIs), \`Access-Control-Allow-Methods\`, \`Access-Control-Allow-Headers\` (e.g. \`Authorization, Content-Type\`) and optionally \`Access-Control-Max-Age\` to cache the preflight.
- On actual responses, send \`Access-Control-Allow-Origin\` again, plus \`Access-Control-Expose-Headers\` for headers like \`Location\` or \`ETag\` that JavaScript must read.
- With cookies or other credentials (\`credentials: "include"\`), \`Access-Control-Allow-Credentials: true\` is required and the origin **cannot be \`*\`**; validate the origin against an allowlist and echo it, adding \`Vary: Origin\`.`,
      code: {
        language: "text",
        code: `OPTIONS /orders/42 HTTP/1.1
Origin: https://app.example.com
Access-Control-Request-Method: PATCH
Access-Control-Request-Headers: authorization, content-type

HTTP/1.1 204 No Content
Access-Control-Allow-Origin: https://app.example.com
Access-Control-Allow-Methods: GET, POST, PATCH, DELETE
Access-Control-Allow-Headers: Authorization, Content-Type
Access-Control-Max-Age: 600
Vary: Origin`,
      },
    },
  ],

  syntax: {
    body: "Content negotiation and CORS in Express 5 (with the `cors` package) and NestJS 11.",
    code: {
      language: "typescript",
      filename: "negotiation.ts",
      code: `// Express 5: res.format() negotiates on Accept, sets Vary: Accept, and sends 406 if nothing matches
app.get("/reports/:id", async (req, res) => {
  const report = await reports.find(req.params.id);
  res.format({
    "application/json": () => res.json(report),
    "text/csv": () => res.type("text/csv").send(toCsv(report)),
  });
});

// Reject unsupported request bodies with 415
app.patch("/users/:id", (req, res, next) => {
  if (!req.is("application/merge-patch+json")) {
    return res.set("Accept-Patch", "application/merge-patch+json").sendStatus(415);
  }
  next();
});

// CORS with an allowlist
import cors from "cors";
app.use(cors({
  origin: ["https://app.example.com"],
  methods: ["GET", "POST", "PATCH", "DELETE"],
  allowedHeaders: ["Authorization", "Content-Type"],
  exposedHeaders: ["Location", "ETag"],
  maxAge: 600,
}));

// NestJS 11
const app = await NestFactory.create(AppModule, { cors: { origin: ["https://app.example.com"] } });`,
    },
  },

  examples: [
    {
      id: "parse-accept",
      title: "Parsing an Accept header with q-values",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function parseAccept(header) {
  return header
    .split(",")
    .map((part) => {
      const [type, ...params] = part.trim().split(";").map((s) => s.trim());
      const qParam = params.find((p) => p.startsWith("q="));
      return { type: type.toLowerCase(), q: qParam ? Number(qParam.slice(2)) : 1 };
    })
    .sort((a, b) => b.q - a.q);
}

console.log(parseAccept("application/json;q=0.8, text/csv, */*;q=0.1"));`,
      expectedOutput: `[ { type: 'text/csv', q: 1 }, { type: 'application/json', q: 0.8 }, { type: '*/*', q: 0.1 } ]`,
      explanation: "Order in the header is irrelevant; the weights decide. `text/csv` has no `q`, so it defaults to 1 and wins. `Array.prototype.sort` is stable, so equal weights keep their original order.",
    },
    {
      id: "negotiate",
      title: "Choosing a representation, with specificity and 406",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function parseAccept(header) {
  return header.split(",").map((part) => {
    const [type, ...params] = part.trim().split(";").map((s) => s.trim());
    const q = params.find((p) => p.startsWith("q="));
    return { type: type.toLowerCase(), q: q ? Number(q.slice(2)) : 1 };
  });
}

function specificity(range, type) {
  if (range === type) return 3;
  if (range.endsWith("/*") && type.startsWith(range.slice(0, -1))) return 2;
  if (range === "*/*") return 1;
  return 0;
}

function negotiate(acceptHeader, available) {
  if (!acceptHeader) return available[0];
  const ranges = parseAccept(acceptHeader);
  let best = null;
  let bestQ = 0;
  for (const type of available) {
    // The most specific matching range decides this type's weight.
    let match = null;
    for (const r of ranges) {
      const s = specificity(r.type, type);
      if (s > 0 && (!match || s > match.s)) match = { s, q: r.q };
    }
    if (match && match.q > bestQ) { best = type; bestQ = match.q; }
  }
  return best; // null → 406
}

const produces = ["application/json", "text/csv"];
console.log(negotiate("text/*, application/json;q=0.5", produces));
console.log(negotiate("*/*;q=0.3, text/csv;q=0", produces));
console.log(negotiate(undefined, produces));
console.log(negotiate("application/xml", produces) ?? "406 Not Acceptable");`,
      expectedOutput: `text/csv
application/json
application/json
406 Not Acceptable`,
      explanation: "In the second call `*/*;q=0.3` would allow CSV, but the more specific `text/csv;q=0` overrides it and explicitly forbids CSV, so JSON wins. With no `Accept` header the client accepts anything and the server's default (first) type is used. When nothing matches, the caller decides between `406` and sending the default.",
    },
    {
      id: "content-type-check",
      title: "Validating request Content-Type for 415",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function mediaType(header = "") {
  return header.split(";")[0].trim().toLowerCase();
}

function patchUser(req) {
  const type = mediaType(req.headers["content-type"]);
  const supported = ["application/merge-patch+json", "application/json-patch+json"];
  if (!supported.includes(type)) {
    return { status: 415, headers: { "Accept-Patch": supported.join(", ") } };
  }
  return { status: 200, headers: { "Content-Type": "application/json" } };
}

const cases = [
  "application/merge-patch+json",
  "Application/JSON-Patch+JSON; charset=utf-8",
  "application/json",
  undefined,
];
for (const ct of cases) {
  const res = patchUser({ headers: { "content-type": ct } });
  console.log(String(ct).padEnd(44), res.status, res.headers["Accept-Patch"] ?? "-");
}`,
      expectedOutput: `application/merge-patch+json                 200 -
Application/JSON-Patch+JSON; charset=utf-8   200 -
application/json                             415 application/merge-patch+json, application/json-patch+json
undefined                                    415 application/merge-patch+json, application/json-patch+json`,
      explanation: "Media types are case-insensitive and may carry parameters, so compare only the normalised `type/subtype`. Plain `application/json` is rejected for PATCH because it does not say *how* to apply the document; the 415 response advertises the supported patch formats with `Accept-Patch`.",
    },
    {
      id: "cors-preflight",
      title: "A CORS middleware with an origin allowlist",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const ALLOWED_ORIGINS = new Set(["https://app.example.com", "https://admin.example.com"]);

function corsHandler(req) {
  const origin = req.headers.origin;
  const headers = { Vary: "Origin" };
  if (!origin || !ALLOWED_ORIGINS.has(origin)) {
    // No CORS headers: the browser will block the response for that page.
    return { status: req.method === "OPTIONS" ? 204 : 200, headers };
  }
  headers["Access-Control-Allow-Origin"] = origin;
  headers["Access-Control-Allow-Credentials"] = "true";
  if (req.method === "OPTIONS" && req.headers["access-control-request-method"]) {
    headers["Access-Control-Allow-Methods"] = "GET, POST, PATCH, DELETE";
    headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type, Idempotency-Key";
    headers["Access-Control-Max-Age"] = "600";
    return { status: 204, headers };
  }
  headers["Access-Control-Expose-Headers"] = "Location, ETag";
  return { status: 200, headers };
}

const preflight = corsHandler({
  method: "OPTIONS",
  headers: { origin: "https://app.example.com", "access-control-request-method": "PATCH" },
});
console.log(preflight.status, preflight.headers["Access-Control-Allow-Origin"], preflight.headers["Access-Control-Allow-Methods"]);

const evil = corsHandler({ method: "GET", headers: { origin: "https://evil.example" } });
console.log(evil.status, evil.headers["Access-Control-Allow-Origin"] ?? "no ACAO header");

const actual = corsHandler({ method: "GET", headers: { origin: "https://admin.example.com" } });
console.log(actual.headers["Access-Control-Expose-Headers"], "| Vary:", actual.headers.Vary);`,
      expectedOutput: `204 https://app.example.com GET, POST, PATCH, DELETE
200 no ACAO header
Location, ETag | Vary: Origin
`,
      explanation: "Because credentials are allowed, the origin is echoed from an allowlist rather than `*`, and `Vary: Origin` prevents a cache from serving one origin's CORS headers to another. Note that the server still processed the evil origin's GET: CORS only stops the *browser* from exposing the response to the page, so authentication and CSRF defences remain essential.",
    },
  ],

  internals: `On the wire, HTTP/1.1 headers are plain text lines terminated by CRLF; HTTP/2 and HTTP/3 compress them with HPACK/QPACK and require lower-case names. Node's \`http\` parser (llhttp) exposes \`req.headers\` with lower-cased names, joining most duplicate headers with \`, \` (but keeping \`set-cookie\` as an array). Express's \`req.get()\`/\`req.is()\`/\`req.accepts()\` and \`res.format()\` are built on the \`accepts\`, \`type-is\` and \`negotiator\` packages, which implement exactly the q-value and specificity rules shown above; \`res.format()\` also appends \`Vary: Accept\` and returns 406 when nothing matches.

Browsers decide whether a cross-origin request needs a preflight: it is skipped only for GET/HEAD/POST with CORS-safelisted headers and a body type of \`text/plain\`, \`multipart/form-data\` or \`application/x-www-form-urlencoded\`. Sending JSON or an \`Authorization\` header always triggers one. The preflight result is cached per origin/URL for \`Access-Control-Max-Age\` seconds (Chromium caps it at 2 hours, Firefox at 24 hours). The browser enforces CORS **after** receiving the response, which is why the server still executes simple requests from disallowed origins.`,

  mistakes: [
    {
      title: "Omitting Vary when negotiating",
      explanation: "A CDN caches the first representation it sees for `/reports/42` and serves it to everyone, whatever their `Accept` or `Accept-Language`.",
      wrong: { language: "javascript", code: `res.set("Content-Language", lang).json(localised);` },
      right: { language: "javascript", code: `res.vary("Accept-Language").set("Content-Language", lang).json(localised);` },
    },
    {
      title: "Wildcard CORS with credentials, or reflecting any origin",
      explanation: "`Access-Control-Allow-Origin: *` is rejected by browsers when credentials are included. Developers then \"fix\" it by echoing whatever `Origin` arrives, which lets any website make authenticated calls with the user's cookies.",
      wrong: { language: "javascript", code: `res.set("Access-Control-Allow-Origin", req.headers.origin);
res.set("Access-Control-Allow-Credentials", "true");` },
      right: { language: "javascript", code: `if (ALLOWED.has(req.headers.origin)) {
  res.set("Access-Control-Allow-Origin", req.headers.origin);
  res.set("Access-Control-Allow-Credentials", "true");
}
res.vary("Origin");` },
    },
    {
      title: "Comparing Content-Type with ===",
      explanation: "`application/json; charset=utf-8` or `Application/JSON` fails a strict string comparison. Parse the media type (or use `req.is()`).",
      wrong: { language: "javascript", code: `if (req.headers["content-type"] !== "application/json") return res.sendStatus(415);` },
      right: { language: "javascript", code: `if (!req.is("application/json")) return res.sendStatus(415);` },
    },
    {
      title: "Confusing 406 and 415",
      explanation: "Returning 406 because the request body is XML (it should be 415), or 415 because the client asked for XML responses (it should be 406 or a fallback), sends clients debugging in the wrong direction.",
    },
    {
      title: "Forgetting Access-Control-Expose-Headers",
      explanation: "Browser code calling `response.headers.get(\"Location\")` or `\"ETag\"` on a cross-origin response gets `null` unless those headers are exposed, so the frontend cannot follow up on a 201 or send `If-Match`.",
    },
  ],

  bestPractices: [
    "Default to `application/json` and only add more representations (CSV, NDJSON) when there is a real consumer.",
    "Always label responses with an accurate `Content-Type`; use `application/problem+json` for errors.",
    "Add `Vary` for every request header that influences the response (Accept, Accept-Language, Origin).",
    "Document whether unsatisfiable `Accept` headers get `406` or a default representation.",
    "Return `415` (with `Accept` or `Accept-Patch`) for unsupported request body types.",
    "Name new headers without the `X-` prefix and reuse standard ones (`traceparent`, `Retry-After`, `Idempotency-Key`) before inventing your own.",
    "Configure CORS with an explicit origin allowlist, minimal methods/headers, `Access-Control-Max-Age` and exposed headers clients actually need.",
  ],

  interview: [
    {
      question: "How does server-driven content negotiation work, and what role does Vary play?",
      answer: "The client sends preferences in `Accept`, `Accept-Language`, `Accept-Encoding` with optional q-values. The server matches them against what it can produce (most specific range wins, highest weight chosen), labels the response with `Content-Type`/`Content-Language`/`Content-Encoding`, and adds `Vary` listing the request headers it used so caches store separate variants.",
      level: "intermediate",
    },
    {
      question: "What is the difference between 406 and 415?",
      answer: "406 Not Acceptable: the server cannot produce any response representation acceptable per the client's `Accept*` headers. 415 Unsupported Media Type: the server cannot process the request body's `Content-Type` (or `Content-Encoding`).",
      level: "beginner",
    },
    {
      question: "Does CORS protect an API from unauthorised access?",
      answer: "No. CORS is enforced by browsers to decide whether a page's JavaScript may read a cross-origin response. Non-browser clients ignore it, and for simple requests the server still executes the request. APIs must rely on authentication, authorization and CSRF protections (e.g. SameSite cookies or token headers); CORS only relaxes the same-origin policy for trusted origins.",
      level: "intermediate",
    },
    {
      question: "Why did the IETF deprecate the X- prefix for custom headers?",
      answer: "RFC 6648 found that experimental `X-` headers often became de facto standards, and standardising them required either keeping the awkward prefix forever or supporting two names. New headers should just get a clear name, ideally registered with IANA.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "best-language",
      kind: "code",
      language: "javascript",
      title: "Pick a response language",
      difficulty: "medium",
      prompt: "Implement `pickLanguage(acceptLanguage, supported)` that returns the best supported language tag. Parse `acceptLanguage` (e.g. `\"de-CH, de;q=0.9, en;q=0.5\"`). A range matches a supported tag if it is equal (case-insensitive) or if the range is a prefix followed by `-` (range `de` matches supported `de-DE`), or if the range is `*`. When several ranges match a tag, the most specific one (exact, then longest prefix, then `*`) decides its q. Choose the supported tag with the highest q; ties go to the earlier tag in `supported`. Ranges with q=0 never match. If the header is missing or nothing matches, return `supported[0]`.",
      requirements: [
        "Handle q-values, defaulting to 1",
        "Exact and prefix matching, plus `*`",
        "Fallback to the first supported language",
      ],
      hints: [
        "First turn the header into `[{ range, q }]`.",
        "For each supported tag, the most specific matching range (exact, then longest prefix, then `*`) decides its q; keep the tag with the best score (strictly greater, so earlier tags win ties).",
      ],
      starter: `function pickLanguage(acceptLanguage, supported) {
  return acceptLanguage ? acceptLanguage.split(",")[0].trim() : supported[0];
}`,
      solution: `function pickLanguage(acceptLanguage, supported) {
  if (!acceptLanguage) return supported[0];
  const ranges = acceptLanguage.split(",").map((part) => {
    const [range, ...params] = part.trim().split(";").map((s) => s.trim());
    const q = params.find((p) => p.startsWith("q="));
    return { range: range.toLowerCase(), q: q ? Number(q.slice(2)) : 1 };
  });
  let best = supported[0];
  let bestQ = 0;
  for (const tag of supported) {
    const t = tag.toLowerCase();
    // The most specific matching range decides the weight (exact > prefix > *).
    let match = null;
    for (const r of ranges) {
      const spec = r.range === t ? 1000 : t.startsWith(r.range + "-") ? r.range.length : r.range === "*" ? 0 : -1;
      if (spec >= 0 && (!match || spec > match.spec)) match = { spec, q: r.q };
    }
    const q = match ? match.q : 0;
    if (q > bestQ) { best = tag; bestQ = q; }
  }
  return best;
}`,
      tests: [
        { description: "exact match wins", call: `pickLanguage("fr, en;q=0.5", ["en", "fr"])`, expected: "fr" },
        { description: "prefix match", call: `pickLanguage("de;q=0.9, en;q=0.5", ["en-US", "de-DE"])`, expected: "de-DE" },
        { description: "no header → default", call: `pickLanguage(undefined, ["en", "fr"])`, expected: "en" },
        { description: "nothing matches → default", call: `pickLanguage("ja", ["en", "fr"])`, expected: "en" },
        { description: "q=0 excludes", call: `pickLanguage("fr;q=0, *;q=0.1", ["fr", "en"])`, expected: "en", hidden: true },
      ],
      explanation: "This is a simplified version of RFC 4647 lookup used with `Accept-Language`. Letting the most specific matching range set each supported tag's weight (so `fr;q=0` beats `*;q=0.1`), then picking the best tag overall,, implements proactive negotiation; falling back to a default rather than 406 is the common choice for languages.",
    },
    {
      id: "cors-design",
      kind: "self-check",
      language: "text",
      title: "Design the headers for a cross-origin PATCH",
      difficulty: "medium",
      prompt: "A React app at `https://shop.example.com` calls `PATCH https://api.example.com/carts/9` with `Content-Type: application/merge-patch+json`, an `Authorization: Bearer ...` header and `credentials: \"include\"`. It then reads the `ETag` response header. Write out the full preflight request, the preflight response, and the CORS/negotiation-related headers of the actual response.",
      requirements: [
        "Show the browser's OPTIONS request headers",
        "Show the server's 204 preflight response headers",
        "Show the headers on the real PATCH response that make it readable by the app",
      ],
      hints: [
        "Credentials rule out `*` for the allowed origin.",
        "Which header makes `ETag` readable from JavaScript?",
      ],
      solution: `OPTIONS /carts/9
Origin: https://shop.example.com
Access-Control-Request-Method: PATCH
Access-Control-Request-Headers: authorization, content-type

204 No Content
Access-Control-Allow-Origin: https://shop.example.com
Access-Control-Allow-Credentials: true
Access-Control-Allow-Methods: GET, PATCH, DELETE
Access-Control-Allow-Headers: Authorization, Content-Type
Access-Control-Max-Age: 600
Vary: Origin

PATCH response:
200 OK
Content-Type: application/json
ETag: "v7"
Access-Control-Allow-Origin: https://shop.example.com
Access-Control-Allow-Credentials: true
Access-Control-Expose-Headers: ETag
Vary: Origin`,
      checklist: [
        "Allowed origin is the exact app origin, not `*`",
        "`Access-Control-Allow-Credentials: true` appears on both preflight and actual response",
        "`Authorization` and `Content-Type` are listed in `Access-Control-Allow-Headers`",
        "`ETag` is listed in `Access-Control-Expose-Headers`",
        "`Vary: Origin` is present",
      ],
      explanation: "The JSON-like content type and the Authorization header make this a non-simple request, so a preflight is required. Credentials force an explicit origin, and the actual response must repeat the CORS headers and expose ETag for the app to read it.",
    },
  ],

  quiz: [
    {
      id: "q-q-values",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "The server can produce `application/json` and `text/csv`. Which does it choose for `Accept: text/*;q=0.4, application/json;q=0.2`?",
      options: ["application/json", "text/csv", "406 Not Acceptable", "Whichever is listed first in the header"],
      answer: 1,
      explanation: "`text/*` matches CSV with weight 0.4, which beats JSON's 0.2. Header order is irrelevant.",
    },
    {
      id: "q-415",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A client sends an XML body to a JSON-only `POST /orders`. Which status fits?",
      options: ["406 Not Acceptable", "415 Unsupported Media Type", "422 Unprocessable Content", "400 Bad Request"],
      answer: 1,
      optionNotes: ["406 concerns the response format the client accepts.", null, "422 is for well-formed content of a supported type that fails validation.", "Acceptable but less precise than 415."],
      explanation: "415 is specifically for request bodies whose media type the server does not support.",
    },
    {
      id: "q-vary",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which response header tells caches that the response depends on the `Accept-Language` request header?",
      accepted: ["Vary", "Vary: Accept-Language"],
      explanation: "`Vary: Accept-Language` makes caches key variants by that header.",
    },
    {
      id: "q-cors-wildcard",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`Access-Control-Allow-Origin: *` works together with `Access-Control-Allow-Credentials: true`.",
      answer: false,
      explanation: "Browsers reject the wildcard for credentialed requests; the server must return the specific origin (from an allowlist).",
    },
    {
      id: "q-preflight",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which cross-origin `fetch` calls trigger a CORS preflight?",
      options: [
        "GET with no custom headers",
        "POST with `Content-Type: application/json`",
        "DELETE /items/1",
        "GET with an `Authorization` header",
      ],
      answers: [1, 2, 3],
      explanation: "Only simple requests (GET/HEAD/POST with safelisted headers and form/text content types) skip the preflight. JSON bodies, non-simple methods and `Authorization` all require it.",
    },
  ],

  recap: [
    "Headers carry metadata; names are case-insensitive. Keep data in bodies and resources in URLs.",
    "Proactive negotiation: client sends `Accept*` with q-values, server picks the most specific, highest-weighted match and labels the response.",
    "406 = cannot produce an acceptable response; 415 = cannot process the request body's type.",
    "Add `Vary` for every request header that changed the response, including `Origin` for CORS.",
    "New custom headers should not use the `X-` prefix (RFC 6648).",
    "CORS: preflight `OPTIONS` + `Access-Control-Allow-*`; explicit origins with credentials; expose headers JavaScript needs. It is a browser relaxation, not API security.",
  ],

  flashcards: [
    { id: "fc-q", kind: "definition", front: "q-value in Accept headers", back: "A weight between 0 and 1 (default 1) expressing preference; q=0 means not acceptable." },
    { id: "fc-406-415", kind: "concept", front: "406 vs 415", back: "406: I cannot give you what you accept. 415: I cannot accept what you give me." },
    { id: "fc-vary", kind: "definition", front: "Vary header", back: "Lists request headers that influenced the response, so caches store and match separate variants." },
    { id: "fc-preflight", kind: "concept", front: "CORS preflight", back: "Browser OPTIONS request with Origin and Access-Control-Request-Method/Headers, sent before non-simple cross-origin requests." },
    { id: "fc-xprefix", kind: "mistake", front: "Naming a new header `X-Tenant`", back: "RFC 6648 deprecates the X- prefix; use a descriptive name like `Tenant-Id` and check the IANA registry first." },
  ],

  references: [
    { label: "RFC 9110 section 12: Content Negotiation", url: "https://www.rfc-editor.org/rfc/rfc9110#section-12" },
    { label: "RFC 6648: Deprecating the X- Prefix", url: "https://www.rfc-editor.org/rfc/rfc6648" },
    { label: "MDN: Content negotiation", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Content_negotiation" },
    { label: "MDN: Cross-Origin Resource Sharing (CORS)", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS" },
    { label: "Fetch Standard: CORS protocol", url: "https://fetch.spec.whatwg.org/#http-cors-protocol" },
    { label: "Express 5: res.format()", url: "https://expressjs.com/en/5x/api.html#res.format" },
  ],
};

export default headersAndContentNegotiation;
