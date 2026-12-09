import type { Lesson } from "@/types/content";

const conditionalRequestsAndEtags: Lesson = {
  slug: "conditional-requests-and-etags",
  title: "Conditional Requests: ETags, 304 Not Modified and Optimistic Concurrency",
  level: "intermediate",
  minutes: 40,
  summary: "Use validators (ETag, Last-Modified) to revalidate cached responses cheaply with 304 Not Modified and to prevent lost updates with If-Match, 412 and 428.",
  objectives: [
    "Explain validators and the difference between strong and weak ETags",
    "Implement GET revalidation with If-None-Match / If-Modified-Since returning 304 Not Modified",
    "Prevent the lost-update problem with If-Match and 412 Precondition Failed",
    "Require preconditions on writes with 428 Precondition Required",
  ],
  keyConcepts: ["Validator", "ETag", "Strong vs weak comparison", "Last-Modified", "If-None-Match", "304 Not Modified", "If-Match", "412 Precondition Failed", "428 Precondition Required", "Lost update"],

  what: `A **conditional request** is an HTTP request whose outcome depends on the current state of the resource on the server. The client sends a **precondition header** containing a **validator** it received earlier, and the server only performs the method if the precondition holds.

There are two validators:

- **\`ETag\`** (entity tag): an opaque string identifying one specific version of a representation, for example \`ETag: "v7"\` or \`ETag: W/"5f2c"\`.
- **\`Last-Modified\`**: the time the resource last changed, with one-second precision.

And four common precondition headers, defined in RFC 9110 section 13: \`If-None-Match\` and \`If-Modified-Since\` (used on reads, answered with **304 Not Modified**) and \`If-Match\` and \`If-Unmodified-Since\` (used on writes, answered with **412 Precondition Failed** when they fail).`,

  why: `Conditional requests solve two different production problems with the same mechanism:

1. **Cheap revalidation.** When a cached response becomes stale (or is marked \`no-cache\`), the client asks "has it changed since version X?". If not, the server answers \`304 Not Modified\` with no body. A 200 KB product list costs a few hundred bytes instead, and often no database work if the version is cheap to look up.
2. **Safe concurrent writes.** Two admins open the same product, both edit it, both press Save. Without a precondition the second \`PUT\` silently overwrites the first change: the **lost update** problem. With \`If-Match\` the second save fails with 412 and the client can reload and merge, which is **optimistic concurrency control** without any locks.`,

  how: `**Reads (revalidation).**

1. The server sends \`ETag: "v7"\` (and/or \`Last-Modified\`) with a 200 response.
2. Later the client (or a cache on its behalf) sends \`GET\` with \`If-None-Match: "v7"\`.
3. The server computes the current ETag. If it matches (weak comparison), it returns **304** with the \`ETag\`, \`Cache-Control\` and \`Vary\` headers but no body; the cache refreshes its stored copy's freshness. Otherwise it returns 200 with the new body and new ETag.

**Writes (optimistic concurrency).**

1. The client \`GET\`s the resource and remembers \`ETag: "v7"\`.
2. It sends \`PUT\`/\`PATCH\`/\`DELETE\` with \`If-Match: "v7"\`.
3. The server compares with the current ETag using **strong comparison**. Match: perform the write and return the new ETag. No match: **412 Precondition Failed**, nothing changes.
4. If the API requires preconditions and the client sent none, the server answers **428 Precondition Required** (RFC 6585).

When both are present, \`If-None-Match\` takes precedence over \`If-Modified-Since\`, and \`If-Match\` over \`If-Unmodified-Since\`.`,

  subtopics: [
    {
      title: "Strong vs weak ETags",
      body: `An ETag is a quoted string, optionally prefixed with \`W/\` to mark it as **weak**:

\`\`\`text
ETag: "a1b2c3"      strong: byte-for-byte identical representation
ETag: W/"a1b2c3"    weak: semantically equivalent, bytes may differ
\`\`\`

RFC 9110 defines two comparison functions:

| Comparison | Rule | Used by |
|---|---|---|
| **Strong** | Both tags are strong and the opaque strings are equal | \`If-Match\`, range requests |
| **Weak** | The opaque strings are equal, ignoring \`W/\` | \`If-None-Match\` |

Weak ETags are common because compression or JSON key order can change the bytes without changing meaning. Reverse proxies such as nginx downgrade strong ETags to weak when they gzip a response on the fly. Because \`If-Match\` uses strong comparison, a weak ETag can **never** satisfy it, so for optimistic concurrency use strong ETags derived from a version number.`,
    },
    {
      title: "Generating ETags",
      body: `Two approaches, both valid:

- **Version-based**: derive the tag from a row version column or \`updated_at\` (\`"product-42-v7"\`). Cheap: you can answer a conditional GET with a single indexed lookup, before loading or serialising the full resource. Ideal for If-Match.
- **Content hash**: hash the serialised body (Express does this automatically with a weak ETag computed from the body). Always correct, but the server must build the whole response before it can return 304, so it saves bandwidth, not CPU.

For collections, combine the max \`updated_at\` and the row count (or a hash of ids and versions) so deletions also change the tag. Never put secrets or internal data in an ETag; clients see it.`,
    },
    {
      title: "Last-Modified and If-Modified-Since",
      body: `\`Last-Modified\` is the older validator. The client echoes it in \`If-Modified-Since\` and the server returns 304 if the resource has not changed since that time.

Limitations: one-second precision (two changes in the same second look identical), clocks on multiple servers may disagree, and a value that goes backwards (restoring a backup) confuses caches. Prefer ETags for APIs; send \`Last-Modified\` too if it is cheap because some clients and heuristic caching use it. Servers must ignore \`If-Modified-Since\` when \`If-None-Match\` is present.`,
    },
    {
      title: "If-Match, 412 and 428: preventing lost updates",
      body: `The lost-update problem:

\`\`\`text
Alice: GET /products/42   -> price 10, ETag "v1"
Bob:   GET /products/42   -> price 10, ETag "v1"
Alice: PUT price=12, If-Match: "v1" -> 200, ETag "v2"
Bob:   PUT price=9,  If-Match: "v1" -> 412 Precondition Failed
\`\`\`

Bob's client must now re-fetch, show the conflict and let him decide. Without If-Match, Bob's write would silently erase Alice's.

To make this mandatory, reject unconditional writes with **428 Precondition Required**, ideally with a problem-details body explaining that \`If-Match\` is needed. \`If-Match: *\` means "only if the resource exists", and \`If-None-Match: *\` on a \`PUT\` means "only if it does not exist yet", which makes create-with-PUT safe against overwriting.

In the database, implement the check atomically: \`UPDATE products SET ..., version = version + 1 WHERE id = $1 AND version = $2\`; zero affected rows means 412.`,
      code: {
        language: "sql",
        code: `UPDATE products
SET price = $3, version = version + 1, updated_at = now()
WHERE id = $1 AND version = $2
RETURNING version;   -- no row returned => 412 Precondition Failed`,
      },
    },
  ],

  syntax: {
    body: "Request and response headers in a revalidation exchange and in a conditional update.",
    code: {
      language: "text",
      code: `GET /products/42 HTTP/1.1
If-None-Match: "v7"

HTTP/1.1 304 Not Modified
ETag: "v7"
Cache-Control: private, no-cache

PATCH /products/42 HTTP/1.1
If-Match: "v7"
Content-Type: application/merge-patch+json

{ "price": 12 }

HTTP/1.1 412 Precondition Failed
Content-Type: application/problem+json`,
    },
  },

  examples: [
    {
      id: "etag-comparison",
      title: "Strong and weak comparison",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function parseTag(tag) {
  const weak = tag.startsWith("W/");
  return { weak, opaque: weak ? tag.slice(2) : tag };
}

function strongMatch(a, b) {
  const x = parseTag(a), y = parseTag(b);
  return !x.weak && !y.weak && x.opaque === y.opaque;
}

function weakMatch(a, b) {
  return parseTag(a).opaque === parseTag(b).opaque;
}

const pairs = [['"v1"', '"v1"'], ['W/"v1"', '"v1"'], ['W/"v1"', 'W/"v1"'], ['"v1"', '"v2"']];
for (const [a, b] of pairs) {
  console.log(a, b, "strong:", strongMatch(a, b), "weak:", weakMatch(a, b));
}`,
      expectedOutput: `"v1" "v1" strong: true weak: true
W/"v1" "v1" strong: false weak: true
W/"v1" W/"v1" strong: false weak: true
"v1" "v2" strong: false weak: false`,
      explanation: "Weak comparison ignores the `W/` prefix; strong comparison requires both tags to be strong. Note that two identical weak tags still fail strong comparison, which is why `If-Match` never succeeds with weak ETags.",
    },
    {
      id: "conditional-get",
      title: "A GET handler that answers 304 Not Modified",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// FNV-1a: a tiny deterministic hash, good enough to fingerprint a body.
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16);
}

const db = { 42: { id: 42, name: "Desk", price: 199 } };

function getProduct(req) {
  const product = db[req.params.id];
  if (!product) return { status: 404 };
  const body = JSON.stringify(product);
  const etag = '"' + fnv1a(body) + '"';
  const inm = req.headers["if-none-match"];
  if (inm && inm.split(",").map((t) => t.trim().replace(/^W\\//, "")).some((t) => t === etag || t === "*")) {
    return { status: 304, headers: { etag, "cache-control": "no-cache" } };
  }
  return { status: 200, headers: { etag, "cache-control": "no-cache" }, body };
}

const first = getProduct({ params: { id: 42 }, headers: {} });
console.log(first.status, first.headers.etag, first.body.length + " bytes");

const again = getProduct({ params: { id: 42 }, headers: { "if-none-match": first.headers.etag } });
console.log(again.status, again.body);

db[42].price = 179;
const changed = getProduct({ params: { id: 42 }, headers: { "if-none-match": first.headers.etag } });
console.log(changed.status, changed.headers.etag !== first.headers.etag);`,
      expectedOutput: `200 "ceaa89fc" 35 bytes
304 undefined
200 true`,
      explanation: "The first request returns the body and its fingerprint. Re-sending that fingerprint in `If-None-Match` yields a body-less 304. After the price changes, the hash changes and the client receives a fresh 200. `If-None-Match` may contain several tags or `*`, and uses weak comparison, so the `W/` prefix is stripped before comparing.",
    },
    {
      id: "optimistic-concurrency",
      title: "Preventing a lost update with If-Match, 412 and 428",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const products = new Map([[42, { id: 42, price: 10, version: 1 }]]);
const etagOf = (p) => '"v' + p.version + '"';

function patchProduct(req) {
  const p = products.get(req.params.id);
  if (!p) return { status: 404 };
  const ifMatch = req.headers["if-match"];
  if (!ifMatch) {
    return { status: 428, body: { title: "Precondition Required", detail: "Send If-Match with the ETag you last read." } };
  }
  const ok = ifMatch === "*" || ifMatch.split(",").map((t) => t.trim()).includes(etagOf(p));
  if (!ok) {
    return { status: 412, body: { title: "Precondition Failed", detail: "Resource changed; current " + etagOf(p) } };
  }
  Object.assign(p, req.body, { version: p.version + 1 });
  return { status: 200, headers: { etag: etagOf(p) }, body: p };
}

const read = (id) => ({ etag: etagOf(products.get(id)) });
const alice = read(42);
const bob = read(42);

const r1 = patchProduct({ params: { id: 42 }, headers: { "if-match": alice.etag }, body: { price: 12 } });
console.log("alice:", r1.status, r1.headers.etag);

const r2 = patchProduct({ params: { id: 42 }, headers: { "if-match": bob.etag }, body: { price: 9 } });
console.log("bob:", r2.status, r2.body.detail);

const r3 = patchProduct({ params: { id: 42 }, headers: {}, body: { price: 1 } });
console.log("no precondition:", r3.status);

console.log(products.get(42));`,
      expectedOutput: `alice: 200 "v2"
bob: 412 Resource changed; current "v2"
no precondition: 428
{ id: 42, price: 12, version: 2 }`,
      explanation: "Alice and Bob both read version 1. Alice's write succeeds and bumps the version. Bob's write carries the old tag and is rejected with 412, so Alice's price is preserved. A write without any precondition is refused with 428. In a real database the compare-and-increment must be a single atomic `UPDATE ... WHERE version = $n`.",
    },
    {
      id: "express-etag",
      title: "Real world: Express 5 and a version column",
      level: "real-world",
      language: "javascript",
      filename: "routes/products.js",
      code: `// Express generates weak ETags for res.json/res.send by default ("etag" setting)
// and answers If-None-Match with 304 automatically via req.fresh.
app.get("/products/:id", async (req, res) => {
  const product = await db.products.find(req.params.id);
  if (!product) return res.status(404).json({ title: "Not Found" });
  res.set("Cache-Control", "private, no-cache");
  res.set("ETag", \`"\${product.id}-v\${product.version}"\`); // strong, version-based
  if (req.fresh) return res.status(304).end();
  res.json(product);
});

app.patch("/products/:id", async (req, res) => {
  const ifMatch = req.get("If-Match");
  if (!ifMatch) return res.status(428).type("application/problem+json").json({
    type: "https://api.example.com/problems/precondition-required",
    title: "Precondition Required",
    status: 428,
  });
  const expected = Number(/-v(\\d+)"$/.exec(ifMatch)?.[1]);
  const updated = await db.query(
    "UPDATE products SET price = $1, version = version + 1 WHERE id = $2 AND version = $3 RETURNING *",
    [req.body.price, req.params.id, expected],
  );
  if (updated.rowCount === 0) return res.status(412).type("application/problem+json").json({
    type: "https://api.example.com/problems/stale-etag",
    title: "Precondition Failed",
    status: 412,
  });
  const p = updated.rows[0];
  res.set("ETag", \`"\${p.id}-v\${p.version}"\`).json(p);
});`,
      explanation: "Setting your own strong, version-based ETag lets `req.fresh` answer 304 and lets writes use `If-Match`. The database `WHERE version = $3` makes check-and-update atomic, so two concurrent writes cannot both succeed. Error bodies use problem details (covered in the errors module).",
    },
  ],

  internals: `When a cache holds a stale response that has a validator, it does not discard it; it converts the client's request into a conditional one. If the origin answers 304, the cache **updates the stored headers** (new \`Date\`, \`Cache-Control\`, \`ETag\`) and serves its stored body with status 200 to the client, which never sees the 304. Browsers do the same: \`fetch()\` shows your code a 200 from cache, and DevTools reveals the underlying 304.

A 304 must include any of \`Cache-Control\`, \`Content-Location\`, \`Date\`, \`ETag\`, \`Expires\` and \`Vary\` that a 200 would have included, so caches can refresh their metadata.

Precondition evaluation order (RFC 9110 section 13.2.2) is: \`If-Match\`, then \`If-Unmodified-Since\` (only without If-Match), then \`If-None-Match\`, then \`If-Modified-Since\` (only for GET/HEAD and only without If-None-Match), then \`If-Range\`. A failed \`If-None-Match\` on GET/HEAD yields 304; on other methods it yields 412.

Content-hash ETags computed by frameworks happen **after** the handler has run, so they save bytes on the wire but not database time. Version-based ETags allow a short-circuit: look up only the version and skip the expensive work.`,

  mistakes: [
    {
      title: "Using weak ETags for If-Match",
      explanation: "`If-Match` uses strong comparison, so `W/` tags never match and every write fails with 412 (or, if you compare naively, matches incorrectly). Proxies that gzip on the fly may also weaken your strong tags. Use explicit strong, version-based tags for resources clients will update.",
      wrong: { language: "javascript", code: `// framework default: weak hash of the body
// ETag: W/"2a-k8Ixm3"
if (req.get("If-Match") !== res.get("ETag")) return res.sendStatus(412);` },
      right: { language: "javascript", code: `res.set("ETag", \`"\${p.id}-v\${p.version}"\`); // strong
// and compare against the version inside an atomic UPDATE` },
    },
    {
      title: "Check-then-write race",
      explanation: "Reading the version, comparing it in application code and then updating in a separate statement leaves a window where another request can write in between. The comparison must be part of the write itself.",
      wrong: { language: "sql", code: `SELECT version FROM products WHERE id = 42;   -- app compares
UPDATE products SET price = 9 WHERE id = 42;` },
      right: { language: "sql", code: `UPDATE products SET price = 9, version = version + 1
WHERE id = 42 AND version = 7;  -- 0 rows => 412` },
    },
    {
      title: "Returning a body with 304",
      explanation: "A 304 response must not contain a body. Clients reuse their stored copy; extra bytes are ignored at best and break connection framing at worst. Send only the relevant headers.",
    },
    {
      title: "ETags that do not change on delete or reorder",
      explanation: "A collection ETag built only from `max(updated_at)` does not change when an item is deleted. Include the count or hash the list of `id:version` pairs.",
    },
  ],

  bestPractices: [
    "Send an `ETag` on every cacheable GET and on responses to successful writes, so the client always has the latest validator.",
    "Use strong ETags derived from a version column for resources that clients update; reserve weak ETags for revalidation only.",
    "Require `If-Match` on `PUT`, `PATCH` and `DELETE` of shared resources and answer 428 when it is missing.",
    "Make the precondition check atomic in the database (`WHERE version = $n`).",
    "Return a problem-details body with 412 and 428 explaining how to recover (re-fetch, merge, retry).",
    "Combine `Cache-Control: no-cache` with ETags for data that must be current but is expensive to transfer.",
  ],

  interview: [
    {
      question: "How do ETags enable optimistic concurrency control?",
      answer: "The client reads a resource and its ETag, then sends the write with `If-Match: <etag>`. The server only applies the write if the current ETag still matches (strong comparison), otherwise it returns 412 Precondition Failed. No locks are held between read and write; conflicts are detected at write time. Implement the check atomically, for example `UPDATE ... WHERE id = $1 AND version = $2`.",
      level: "intermediate",
    },
    {
      question: "What is the difference between 304, 412 and 428?",
      answer: "304 Not Modified: a conditional GET/HEAD found the client's copy still valid, no body. 412 Precondition Failed: a precondition (usually `If-Match`) evaluated to false, so the method was not applied. 428 Precondition Required (RFC 6585): the server requires a conditional request and the client sent none.",
      level: "intermediate",
    },
    {
      question: "Does a content-hash ETag reduce database load?",
      answer: "Not by itself: to compute the hash the server must load and serialise the resource, so it saves only bandwidth. Version-based ETags (from a version or `updated_at` column) allow a cheap lookup that can short-circuit with 304 before doing the expensive work.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      id: "conditional-get-exercise",
      kind: "code",
      language: "javascript",
      title: "Evaluate If-None-Match",
      difficulty: "easy",
      prompt: `Implement \`conditionalGet(currentEtag, ifNoneMatch)\` that returns the status code a GET handler should send.

- \`ifNoneMatch\` is the raw header value or \`undefined\`. It may be \`*\` or a comma-separated list of tags, some weak (\`W/"x"\`).
- Use **weak comparison**: ignore \`W/\` on both sides.
- Return \`304\` if any tag matches (or the header is \`*\`), otherwise \`200\`.`,
      requirements: ["Handle a missing header", "Handle lists and *", "Ignore the W/ prefix"],
      starter: `function conditionalGet(currentEtag, ifNoneMatch) {
  return ifNoneMatch === currentEtag ? 304 : 200;
}`,
      solution: `function conditionalGet(currentEtag, ifNoneMatch) {
  if (!ifNoneMatch) return 200;
  if (ifNoneMatch.trim() === "*") return 304;
  const strip = (t) => t.trim().replace(/^W\\//, "");
  const current = strip(currentEtag);
  return ifNoneMatch.split(",").some((t) => strip(t) === current) ? 304 : 200;
}`,
      tests: [
        { description: "no header", call: `conditionalGet('"v1"', undefined)`, expected: 200 },
        { description: "exact match", call: `conditionalGet('"v1"', '"v1"')`, expected: 304 },
        { description: "weak vs strong", call: `conditionalGet('"v1"', 'W/"v1"')`, expected: 304 },
        { description: "list contains match", call: `conditionalGet('"v3"', '"v1", W/"v3"')`, expected: 304, hidden: true },
        { description: "star", call: `conditionalGet('"v9"', '*')`, expected: 304, hidden: true },
        { description: "no match", call: `conditionalGet('"v2"', '"v1"')`, expected: 200 },
      ],
      hints: [
        "Split the header on commas and trim each tag.",
        "Write a helper that removes a leading `W/` and apply it to both the current tag and each candidate.",
      ],
      explanation: "`If-None-Match` uses weak comparison because revalidation only cares about semantic equivalence. Accepting lists lets a cache holding several variants revalidate them in one request.",
    },
    {
      id: "conditional-update-exercise",
      kind: "code",
      language: "javascript",
      title: "Optimistic concurrency for PUT",
      difficulty: "medium",
      prompt: `Implement \`updateDoc(store, id, ifMatch, changes)\`. \`store\` is a plain object mapping ids to \`{ version, ...fields }\`. The ETag of a document is \`'"' + version + '"'\` (strong).

Return an object \`{ status, etag? }\`:
- \`404\` if the document does not exist.
- \`428\` if \`ifMatch\` is missing.
- \`412\` if \`ifMatch\` is not \`*\` and does not strongly match the current ETag (weak tags never match).
- Otherwise merge \`changes\` into the document, increment \`version\`, and return \`{ status: 200, etag }\` with the new ETag.`,
      requirements: ["Return 404, 428, 412 or 200 as specified", "Never modify the document on 412 or 428", "Increment version on success"],
      starter: `function updateDoc(store, id, ifMatch, changes) {
  const doc = store[id];
  Object.assign(doc, changes);
  return { status: 200 };
}`,
      solution: `function updateDoc(store, id, ifMatch, changes) {
  const doc = store[id];
  if (!doc) return { status: 404 };
  if (!ifMatch) return { status: 428 };
  const current = '"' + doc.version + '"';
  const ok = ifMatch.trim() === "*" || ifMatch.split(",").map((t) => t.trim()).includes(current);
  if (!ok) return { status: 412 };
  Object.assign(doc, changes, { version: doc.version + 1 });
  return { status: 200, etag: '"' + doc.version + '"' };
}`,
      tests: [
        { description: "successful update", call: `(() => { const s = { a: { version: 1, title: "x" } }; const r = updateDoc(s, "a", '"1"', { title: "y" }); return [r, s.a]; })()`, expected: [{ status: 200, etag: '"2"' }, { version: 2, title: "y" }] },
        { description: "stale tag gives 412 and no change", call: `(() => { const s = { a: { version: 3, title: "x" } }; const r = updateDoc(s, "a", '"2"', { title: "y" }); return [r, s.a.title]; })()`, expected: [{ status: 412 }, "x"] },
        { description: "missing header gives 428", call: `updateDoc({ a: { version: 1 } }, "a", undefined, {})`, expected: { status: 428 } },
        { description: "unknown id gives 404", call: `updateDoc({}, "zz", '"1"', {})`, expected: { status: 404 }, hidden: true },
        { description: "weak tag never matches", call: `updateDoc({ a: { version: 1 } }, "a", 'W/"1"', {}).status`, expected: 412, hidden: true },
        { description: "star matches existing", call: `updateDoc({ a: { version: 5 } }, "a", "*", {})`, expected: { status: 200, etag: '"6"' }, hidden: true },
      ],
      hints: [
        "Handle the error cases first in the order 404, 428, 412.",
        "Build the current ETag string and compare exactly; because the comparison is exact, `W/\"1\"` will not equal `\"1\"`.",
        "Only call `Object.assign` after every check has passed, and bump the version in the same call.",
      ],
      explanation: "This is the server half of optimistic concurrency. Exact string comparison against a strong tag implements strong comparison. Returning the new ETag lets the client chain further edits without re-reading.",
    },
  ],

  quiz: [
    {
      id: "cr-304-body",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A 304 Not Modified response carries the full representation so the client can update its cache.",
      answer: false,
      explanation: "304 has no body. It carries updated metadata headers such as `ETag` and `Cache-Control`; the client reuses its stored body.",
    },
    {
      id: "cr-if-match-status",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A client sends `PUT /docs/7` with `If-Match: \"v3\"` but the document is now at `\"v4\"`. What should the server respond?",
      options: ["200 OK and overwrite", "304 Not Modified", "409 Conflict", "412 Precondition Failed"],
      answer: 3,
      optionNotes: ["That causes the lost update you wanted to prevent.", "304 is only for GET/HEAD revalidation.", "409 is for state conflicts in the request content; a failed precondition header has its own code.", null],
      explanation: "A false `If-Match` precondition means the method must not be applied and the server returns 412.",
    },
    {
      id: "cr-weak-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Using the RFC 9110 comparison rules, what do these return?",
      code: { language: "text", code: `strongCompare('W/"a"', 'W/"a"')
weakCompare('W/"a"', '"a"')` },
      options: ["true, true", "false, true", "true, false", "false, false"],
      answer: 1,
      explanation: "Strong comparison requires both tags to be strong, so two weak tags fail. Weak comparison ignores `W/`, so the second pair matches.",
    },
    {
      id: "cr-428",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which status code tells a client that the server requires a conditional request (for example `If-Match`) and none was sent? Answer with the number.",
      accepted: ["428"],
      explanation: "428 Precondition Required, defined in RFC 6585.",
    },
    {
      id: "cr-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "What is wrong with this update flow?",
      code: { language: "javascript", code: `const row = await db.one("SELECT version FROM docs WHERE id = $1", [id]);
if (\`"\${row.version}"\` !== req.get("If-Match")) return res.sendStatus(412);
await db.none("UPDATE docs SET body = $1, version = version + 1 WHERE id = $2", [body, id]);` },
      options: ["Nothing", "It should return 409, not 412", "Another request can update between the SELECT and the UPDATE, so lost updates are still possible", "ETags cannot contain numbers"],
      answer: 2,
      explanation: "The check and the write are separate statements. Put the version in the UPDATE's WHERE clause (or lock the row) so the check is atomic.",
    },
  ],

  recap: [
    "Validators (`ETag`, `Last-Modified`) identify a version of a representation.",
    "`If-None-Match` / `If-Modified-Since` turn a GET into a revalidation answered with a body-less 304 when nothing changed.",
    "`If-Match` uses strong comparison and prevents lost updates; failure is 412 Precondition Failed.",
    "Use 428 Precondition Required to force clients to send `If-Match` on writes.",
    "Version-based strong ETags are cheap to check and safe for concurrency; enforce the check atomically in SQL.",
  ],

  flashcards: [
    { id: "fc-cr-1", kind: "definition", front: "Strong vs weak ETag", back: "Strong: byte-identical representation. Weak (`W/\"x\"`): semantically equivalent. `If-Match` needs strong; `If-None-Match` uses weak comparison." },
    { id: "fc-cr-2", kind: "concept", front: "What problem does `If-Match` solve?", back: "The lost update: two clients edit the same version; the second write is rejected with 412 instead of silently overwriting the first." },
    { id: "fc-cr-3", kind: "syntax", front: "Atomic optimistic update in SQL", back: "`UPDATE t SET ..., version = version + 1 WHERE id = $1 AND version = $2` and treat 0 rows as 412." },
    { id: "fc-cr-4", kind: "definition", front: "428 Precondition Required", back: "RFC 6585 status telling the client the server requires a conditional request (e.g. `If-Match`)." },
    { id: "fc-cr-5", kind: "mistake", front: "Why prefer ETag over Last-Modified?", back: "Last-Modified has one-second precision and depends on clocks; ETags identify exact versions." },
  ],

  references: [
    { label: "RFC 9110 section 13: Conditional Requests", url: "https://www.rfc-editor.org/rfc/rfc9110#name-conditional-requests" },
    { label: "RFC 6585: Additional HTTP Status Codes (428)", url: "https://www.rfc-editor.org/rfc/rfc6585" },
    { label: "MDN: ETag", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/ETag" },
    { label: "MDN: HTTP conditional requests", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests" },
  ],
};

export default conditionalRequestsAndEtags;
