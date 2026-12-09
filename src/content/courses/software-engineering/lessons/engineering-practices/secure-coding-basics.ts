import type { Lesson } from "@/types/content";

const secureCodingBasics: Lesson = {
  slug: "secure-coding-basics",
  title: "Secure Coding Basics: Threat Modelling, Injection, Access Control and Secrets",
  level: "advanced",
  minutes: 50,
  summary: "The security habits every engineer needs: think like an attacker with a threat model, keep untrusted data out of code (injection, XSS, path traversal), check authorization on every request, store passwords and secrets properly, and secure the dependency supply chain.",
  objectives: [
    "Run a lightweight threat model with trust boundaries and STRIDE",
    "Prevent injection by keeping data separate from code: parameterised queries, output encoding and safe path handling",
    "Distinguish authentication from authorization and implement deny-by-default access checks",
    "Store passwords with a slow, salted hash and keep secrets out of code, logs and repositories",
    "Reduce supply-chain risk with lockfiles, audits and minimal dependencies",
    "Build security into the development workflow instead of bolting it on at the end",
  ],
  keyConcepts: ["Attack surface", "Trust boundary", "STRIDE", "Injection", "Parameterised queries", "Context-aware output encoding", "Path traversal", "Authentication vs authorization", "Deny by default", "IDOR / broken access control", "Least privilege", "Password hashing (Argon2id, bcrypt)", "Secrets management", "Supply-chain security", "Defence in depth"],

  what: `**Secure coding** is the set of habits that stop ordinary code from becoming an entry point for attackers. It is not a separate specialty bolted on by a security team: most vulnerabilities are ordinary bugs (a missing check, a string concatenated into a query, a secret committed to Git) in code written by ordinary engineers.

This lesson covers the fundamentals that apply in every language and framework: **threat modelling** (where can things go wrong?), **injection** (untrusted data interpreted as code), **access control** (who may do what), **passwords and secrets**, and the **software supply chain** (the code you did not write). It builds on the boundary validation from the error-handling lesson; framework-specific details (Helmet, CSRF tokens, JWT handling, cookie flags) are covered in the backend courses.`,

  why: `Security bugs are uniquely expensive: one missing authorization check can expose every customer's data, trigger legal reporting duties and destroy trust built over years. Attackers automate scanning, so a vulnerable endpoint is usually found within hours of going live, not months.

The good news is that the most common classes of vulnerability (broken access control, injection, leaked credentials, outdated dependencies) are well understood and preventable with a handful of consistent habits. Fixing a design flaw on a whiteboard costs minutes; fixing it after a breach costs incident response, customer notifications and a rewrite under pressure.`,

  how: `Secure code follows a few recurring principles:

1. **Know your attack surface**: list the entry points (HTTP endpoints, file uploads, message consumers, admin tools) and the **trust boundaries** where data crosses from less trusted to more trusted zones.
2. **Never let data become code**: when untrusted input reaches an interpreter (SQL, HTML, a shell, the file system), pass it through an API that keeps data and code separate (bound parameters, encoding, allowlists).
3. **Check authorization on every request, server-side, deny by default**: the client hiding a button is not a security control.
4. **Least privilege**: every user, service and database account gets only the permissions it needs.
5. **Protect secrets**: hash passwords with a slow algorithm, load credentials from a secret store at runtime, never log or commit them.
6. **Defence in depth**: assume any single control can fail and layer several (validation + parameterised queries + a low-privilege DB user + monitoring).`,

  subtopics: [
    {
      title: "Threat modelling: attack surface, trust boundaries and STRIDE",
      body: `**Threat modelling** is a structured way to ask "what could go wrong?" before writing code. A lightweight version fits in a design review:

1. **Draw the data flow**: users, services, data stores, and arrows between them.
2. **Mark trust boundaries**: browser → API, API → third-party webhook, public network → internal network. Every arrow crossing a boundary needs validation and authentication.
3. **Walk each element through STRIDE** (Microsoft's mnemonic):

| Threat | Violates | Example | Typical control |
|---|---|---|---|
| **S**poofing | Authentication | Forged session cookie | Strong auth, signed tokens |
| **T**ampering | Integrity | Changing \`price\` in a request body | Server-side recomputation, signatures |
| **R**epudiation | Non-repudiation | "I never made that transfer" | Audit logs |
| **I**nformation disclosure | Confidentiality | Stack trace with DB credentials | Generic errors, encryption |
| **D**enial of service | Availability | Huge upload exhausts memory | Size limits, rate limiting |
| **E**levation of privilege | Authorization | Member calls an admin endpoint | Server-side role checks |

4. **Decide** for each threat: mitigate, accept (and document), or redesign. Record the outcome next to the ADR for the feature.`,
    },
    {
      title: "Injection: keep data and code separate",
      body: `**Injection** happens when untrusted input is concatenated into something an interpreter parses: SQL, HTML, a shell command, an LDAP filter, a template. The attacker's data changes the *structure* of the command instead of just filling a value.

The fix is never "escape it by hand and hope". Use the API that keeps the two channels apart:

| Interpreter | Vulnerable pattern | Safe pattern |
|---|---|---|
| SQL | \`"... WHERE email = '" + email + "'"\` | Bound parameters: \`query("... WHERE email = $1", [email])\` |
| HTML | \`el.innerHTML = comment\` | \`el.textContent = comment\`, or a framework that encodes by default (React, template engines with auto-escaping) |
| Shell | \`exec("convert " + filename)\` | \`execFile("convert", [filename])\` with no shell |
| File system | \`readFile(base + req.query.path)\` | Resolve, then verify the result is inside the base directory |

Validation at the boundary (error-handling lesson) is a useful *extra* layer, but it is not the fix: a valid name like \`O'Brien\` still breaks a concatenated query.`,
      code: {
        language: "javascript",
        code: `// node-postgres: the value travels separately from the SQL text
await pool.query("SELECT id, name FROM users WHERE email = $1", [email]);

// Node.js: no shell, arguments are passed as an array
import { execFile } from "node:child_process";
execFile("convert", [uploadPath, "-resize", "200x200", thumbPath], callback);`,
      },
    },
    {
      title: "Cross-site scripting (XSS) and context-aware encoding",
      body: `**XSS** is injection into a web page: attacker-controlled text is rendered as HTML or JavaScript in another user's browser, where it can read the page, act as the user or steal tokens stored in JavaScript-accessible storage.

Defences, in order of importance:

- **Encode on output, for the right context.** HTML body text needs \`&\`, \`<\`, \`>\` encoded; attribute values also need quotes encoded; URLs need scheme checks (\`javascript:\` URLs are code); data inside a \`<script>\` block needs JSON encoding. Encoding for one context does not protect another.
- **Use frameworks that encode by default.** React escapes text in JSX; the danger zones are escape hatches such as \`dangerouslySetInnerHTML\`, \`innerHTML\` and \`v-html\`. If you must render user HTML (rich text), sanitise it with a maintained library such as DOMPurify.
- **Content Security Policy (CSP)** as defence in depth: a response header that tells the browser which scripts may run, so an injected inline script is blocked even if encoding was missed.
- **HttpOnly cookies** for session tokens, so script injected into the page cannot read them.`,
    },
    {
      title: "Authentication vs authorization, and deny by default",
      body: `**Authentication (authn)** answers *who are you?* (password, passkey, SSO). **Authorization (authz)** answers *what may you do?* Broken access control has been at the top of the OWASP Top 10 since its 2021 edition because authorization is easy to forget: it must be checked for **every operation on every object**.

Classic failures:

- **IDOR (insecure direct object reference)**: \`GET /invoices/1043\` returns the invoice to any logged-in user who changes the number.
- **Function-level gaps**: the admin page hides the "delete user" button, but the API endpoint does not check the role.
- **Trusting the client**: role or price taken from the request body.
- **Missing tenant isolation** in multi-tenant systems: a query without \`WHERE tenant_id = $1\`.

Practices: centralise authorization in one policy function or module (not scattered \`if\` statements), make it **deny by default** (unknown roles and missing rules mean "no"), check ownership as well as role, return \`404\` instead of \`403\` when even the existence of an object is sensitive, and write tests that try to access another user's data.

**Least privilege** applies to machines too: the application's database user should not be able to \`DROP TABLE\`, a CI token should only reach the repository it builds, and a service should only read the secrets it needs.`,
    },
    {
      title: "Passwords and secrets",
      body: `**Passwords** must never be stored in plain text or with a fast hash (MD5, SHA-1, plain SHA-256): GPUs compute billions of fast hashes per second, so leaked hashes are cracked quickly. Use a **slow, salted, memory-hard password hashing function**: Argon2id (current OWASP recommendation), scrypt or bcrypt. The library stores the salt and cost parameters inside the hash string, and verification is a single call (\`argon2.verify(hash, password)\`). Compare secrets such as API tokens with a constant-time comparison (\`crypto.timingSafeEqual\` in Node.js).

**Secrets** (database passwords, API keys, signing keys) belong in a secret manager (AWS Secrets Manager, Vault, Kubernetes Secrets with encryption, your platform's environment settings), injected at runtime:

- Never commit them: add \`.env\` to \`.gitignore\`, and run a secret scanner (gitleaks, GitHub secret scanning push protection) in CI.
- A secret committed even once must be **rotated**: deleting the commit does not remove it from clones, forks and caches.
- Never log them: redact authorization headers, tokens and passwords in the logger configuration.
- Fail fast at startup if a required secret is missing, rather than running with a default like \`"changeme"\`.`,
    },
    {
      title: "Supply chain and security in the development workflow",
      body: `A typical Node.js service has hundreds of transitive dependencies, each one code that runs with your application's privileges. **Supply-chain** attacks include typosquatted packages, compromised maintainer accounts publishing malicious versions, and \`postinstall\` scripts that steal credentials from CI.

Habits that help:

- **Commit the lockfile** and install with \`npm ci\` in CI so builds use exactly the reviewed versions.
- **Audit and update continuously**: \`npm audit\`, Dependabot or Renovate, with small frequent upgrades instead of yearly big-bang ones.
- **Add dependencies deliberately**: check maintenance, download counts and the size of the transitive tree; a ten-line helper may not justify a package.
- **Limit what install scripts can do** (\`npm ci --ignore-scripts\` where possible) and give CI jobs short-lived, narrowly scoped credentials.

Security belongs in the normal workflow ("shift left"): threat-model significant designs, include security questions in code review (Teamwork module), run static analysis (SAST) and dependency scanning on every pull request, and write tests for abuse cases ("user A cannot read user B's invoice") just like functional ones.`,
    },
  ],

  syntax: {
    body: "A security checklist for any new endpoint, in the order a request flows through it.",
    code: {
      language: "text",
      code: `Request arrives
  1. Transport       HTTPS only; HSTS header; secure, HttpOnly, SameSite cookies
  2. Authentication  Who is calling? Reject anonymous calls unless the endpoint is public by design
  3. Rate limiting   Per user/IP limits on login, signup, password reset and expensive operations
  4. Parsing         Parse and validate input at the boundary (types, lengths, allowlists, size limits)
  5. Authorization   Policy check for THIS user, THIS action, THIS object (ownership + role + tenant), deny by default
  6. Data access     Parameterised queries; low-privilege DB user; tenant filter in every query
  7. Side effects    No shell strings; paths resolved inside a base directory; outbound URLs allowlisted
  8. Response        Encode for the output context; generic error messages; no stack traces or secrets
  9. Audit           Log who did what to which object (without passwords, tokens or card numbers)`,
    },
  },

  examples: [
    {
      id: "sql-injection-vs-parameters",
      title: "SQL injection vs bound parameters",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A fake driver that shows exactly what would be sent to the database
const db = {
  query(text, params = []) {
    return { text, params };
  },
};

function findUserUnsafe(email) {
  return db.query("SELECT * FROM users WHERE email = '" + email + "'");
}

function findUserSafe(email) {
  return db.query("SELECT * FROM users WHERE email = $1", [email]);
}

const attack = "x' OR '1'='1";

const unsafe = findUserUnsafe(attack);
console.log(unsafe.text);

const safe = findUserSafe(attack);
console.log(safe.text);
console.log(safe.params.length, safe.params[0] === attack);`,
      expectedOutput: `SELECT * FROM users WHERE email = 'x' OR '1'='1'
SELECT * FROM users WHERE email = $1
1 true`,
      explanation: "In the unsafe version the attacker's quote closes the string literal and `OR '1'='1'` becomes part of the SQL, so the query matches every user. In the safe version the SQL text never changes: the database parses `... WHERE email = $1` once, and the attacker's text arrives separately as a value, so it can only ever be compared with the `email` column. That separation, not escaping, is what makes parameterised queries safe.",
    },
    {
      id: "html-output-encoding",
      title: "Output encoding stops stored XSS",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;") // must run first, or it would re-encode the entities below
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// A comment stored by an attacker
const comment = '<img src=x onerror="alert(document.cookie)">';

console.log("<p>" + comment + "</p>");             // the browser would run the onerror handler
console.log("<p>" + escapeHtml(comment) + "</p>"); // the browser shows the text literally
console.log(escapeHtml("Tom & Jerry's"));`,
      expectedOutput: `<p><img src=x onerror="alert(document.cookie)"></p>
<p>&lt;img src=x onerror=&quot;alert(document.cookie)&quot;&gt;</p>
Tom &amp; Jerry&#39;s`,
      explanation: "Encoding turns characters with special meaning in HTML into entities, so the browser displays them instead of parsing them as tags. This function is correct for HTML text and quoted attribute values only; a value placed in a URL, a `<script>` block or CSS needs a different encoding. In real projects rely on the auto-escaping of React or your template engine, and treat every escape hatch (`innerHTML`, `dangerouslySetInnerHTML`) as a code-review red flag.",
    },
    {
      id: "deny-by-default-authorization",
      title: "Centralised, deny-by-default authorization (preventing IDOR)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const invoices = new Map([
  ["inv-1", { id: "inv-1", ownerId: "u1", tenantId: "acme", totalCents: 1200 }],
  ["inv-2", { id: "inv-2", ownerId: "u2", tenantId: "acme", totalCents: 5000 }],
  ["inv-3", { id: "inv-3", ownerId: "u3", tenantId: "globex", totalCents: 700 }],
]);

// Role -> permissions. Anything not listed is denied.
const permissions = {
  member: ["invoice:read:own"],
  accountant: ["invoice:read:own", "invoice:read:tenant"],
};

function can(user, action, invoice) {
  if (!invoice || invoice.tenantId !== user.tenantId) return false; // tenant isolation first
  const granted = permissions[user.role] ?? []; // unknown role => no permissions
  if (granted.includes(action + ":tenant")) return true;
  return granted.includes(action + ":own") && invoice.ownerId === user.id;
}

function getInvoice(user, id) {
  const invoice = invoices.get(id);
  // 404 for both "missing" and "not yours": do not reveal which ids exist
  if (!can(user, "invoice:read", invoice)) return { status: 404 };
  return { status: 200, body: invoice.totalCents };
}

const ada = { id: "u1", role: "member", tenantId: "acme" };
const bob = { id: "u9", role: "accountant", tenantId: "acme" };
const eve = { id: "u3", role: "superuser", tenantId: "globex" };

console.log(getInvoice(ada, "inv-1"), getInvoice(ada, "inv-2"));
console.log(getInvoice(bob, "inv-2"), getInvoice(bob, "inv-3"));
console.log(getInvoice(eve, "inv-3"), getInvoice(ada, "inv-404"));`,
      expectedOutput: `{ status: 200, body: 1200 } { status: 404 }
{ status: 200, body: 5000 } { status: 404 }
{ status: 404 } { status: 404 }`,
      explanation: "Ada can read her own invoice but not a colleague's, even though she is logged in and knows the id: that is the IDOR check. Bob's accountant role grants tenant-wide reading, but tenant isolation still stops him reading another company's invoice. Eve owns `inv-3`, yet her role `superuser` is not in the policy, so she gets nothing: deny by default means a typo or a forgotten role fails closed instead of open. Because every endpoint calls the same `can` function, the rules can be reviewed and tested in one place.",
    },
    {
      id: "path-traversal-guard",
      title: "Real-world: serving user-requested files without path traversal",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Returns the absolute path inside baseDir, or null if the request tries to escape it.
function resolveInside(baseDir, requested) {
  let decoded;
  try {
    decoded = decodeURIComponent(requested);
  } catch {
    return null; // malformed percent-encoding
  }
  if (decoded.includes("\\0")) return null; // NUL bytes confuse lower-level APIs
  const parts = [];
  for (const segment of decoded.replaceAll("\\\\", "/").split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      if (parts.length === 0) return null; // would climb above baseDir
      parts.pop();
    } else {
      parts.push(segment);
    }
  }
  return baseDir + "/" + parts.join("/");
}

const base = "/srv/uploads";
console.log(resolveInside(base, "avatars/ada.png"));
console.log(resolveInside(base, "a/./b/../c.txt"));
console.log(resolveInside(base, "../../etc/passwd"));
console.log(resolveInside(base, "avatars/../../secrets.env"));
console.log(resolveInside(base, "%2e%2e%2fconfig.json"));
console.log(resolveInside(base, "..\\\\windows\\\\win.ini"));`,
      expectedOutput: `/srv/uploads/avatars/ada.png
/srv/uploads/a/c.txt
null
null
null
null`,
      explanation: "A download endpoint like `GET /files?path=...` is a classic path-traversal target: `../../etc/passwd` walks out of the upload folder. The guard decodes first (so `%2e%2e%2f` cannot sneak `../` past a check), treats backslashes as separators, and rejects any path that climbs above the base. In Node.js the production version is `const full = path.resolve(base, requested)` followed by `full.startsWith(base + path.sep)`; even better, store files under generated ids and never use user-supplied names as paths at all.",
    },
  ],

  internals: `### Why the standard defences work

- **Parameterised queries at the protocol level**: PostgreSQL's extended query protocol sends the SQL text in a *Parse* message and the values in a separate *Bind* message. The parser has already built the query plan before any value arrives, so a value can never add a clause. Some drivers emulate parameters by escaping on the client; that is safer than concatenation but not identical, which is one reason to prefer drivers that use server-side binding.
- **How the browser turns text into code**: the HTML parser switches between contexts (text, attribute, \`<script>\`, URL, CSS). \`&lt;\` in a text context is emitted as a literal \`<\` character and never starts a tag. \`textContent\` and React's JSX text bypass the HTML parser entirely, which is why they are safe and \`innerHTML\` is not. CSP is enforced by the browser before executing each script, so it still helps when encoding was missed.
- **Why password hashes are slow on purpose**: Argon2id and scrypt require a configurable amount of memory and time per guess, which makes GPU and ASIC cracking expensive; bcrypt has a cost factor (each +1 doubles the work). A unique random **salt** per password means identical passwords produce different hashes, defeating precomputed rainbow tables. Raise the cost over time as hardware gets faster; libraries can rehash on the next successful login.
- **Timing attacks**: a naive \`a === b\` on strings stops at the first differing character, so response time leaks how much of a guessed token was correct. \`crypto.timingSafeEqual\` compares every byte regardless.
- **Why a leaked secret must be rotated**: Git history is content-addressed and copied to every clone and fork; bots scan public pushes for key patterns within minutes. Rewriting history does not reach copies that already exist.`,

  mistakes: [
    {
      title: "Building queries or commands by string concatenation",
      explanation: "Any user-controlled value concatenated into SQL, a shell command or HTML can change its structure. Template literals are concatenation too. Use bound parameters, argument arrays and auto-escaping instead.",
      wrong: { language: "javascript", code: "const rows = await pool.query(\n  `SELECT * FROM orders WHERE customer_id = ${req.query.customerId}`\n);" },
      right: { language: "javascript", code: "const rows = await pool.query(\n  \"SELECT * FROM orders WHERE customer_id = $1\",\n  [req.query.customerId]\n);" },
    },
    {
      title: "Checking authentication but not authorization",
      explanation: "`requireLogin` proves who the caller is, not that they may access this object. Every handler that loads an object by id must also check ownership, role and tenant, preferably through one shared policy function.",
      wrong: { language: "javascript", code: "app.get(\"/invoices/:id\", requireLogin, async (req, res) => {\n  res.json(await invoices.findById(req.params.id)); // any user, any invoice\n});" },
      right: { language: "javascript", code: "app.get(\"/invoices/:id\", requireLogin, async (req, res) => {\n  const invoice = await invoices.findById(req.params.id);\n  if (!can(req.user, \"invoice:read\", invoice)) return res.sendStatus(404);\n  res.json(invoice);\n});" },
    },
    {
      title: "Hashing passwords with a fast hash",
      explanation: "SHA-256 is designed to be fast, which is exactly wrong for passwords: leaked hashes can be guessed billions of times per second, and unsalted hashes reveal which users share a password. Use Argon2id, scrypt or bcrypt through a maintained library.",
      wrong: { language: "javascript", code: "const hash = createHash(\"sha256\").update(password).digest(\"hex\");" },
      right: { language: "javascript", code: "import argon2 from \"argon2\";\nconst hash = await argon2.hash(password); // Argon2id, random salt, params stored in the hash\nconst ok = await argon2.verify(hash, attempt);" },
    },
    {
      title: "Hard-coding secrets or shipping defaults",
      explanation: "A key in source code ends up in every clone, CI log and container image. A fallback like `\"dev-secret\"` silently ends up in production when configuration is missing. Load secrets at runtime and fail fast when they are absent.",
      wrong: { language: "javascript", code: "const JWT_SECRET = process.env.JWT_SECRET || \"dev-secret\";" },
      right: { language: "javascript", code: "const JWT_SECRET = process.env.JWT_SECRET;\nif (!JWT_SECRET) throw new Error(\"JWT_SECRET is not configured\");" },
    },
    {
      title: "Relying on client-side checks",
      explanation: "Hiding a button, disabling a field or validating in the browser improves UX but protects nothing: attackers call the API directly with curl or a modified request. Every rule that matters must be enforced on the server, including prices, quantities and roles.",
    },
  ],

  bestPractices: [
    "Threat-model every significant feature: draw the data flow, mark trust boundaries, walk through STRIDE.",
    "Keep data and code separate: bound parameters for SQL, argument arrays instead of shell strings, auto-escaping templates.",
    "Centralise authorization in one deny-by-default policy and check ownership, role and tenant for every object access.",
    "Grant least privilege to users, services, database accounts and CI tokens.",
    "Hash passwords with Argon2id, scrypt or bcrypt; never store or log plain passwords or tokens.",
    "Load secrets from a secret manager at runtime, scan for leaked secrets in CI, and rotate anything that leaks.",
    "Commit lockfiles, install with `npm ci`, and keep dependencies patched with automated update PRs.",
    "Write abuse-case tests (another user's id, oversized input, `../` paths) alongside functional tests.",
  ],

  interview: [
    {
      question: "Why do parameterised queries prevent SQL injection when escaping input often does not?",
      answer: "With parameters, the SQL text and the values travel separately: the database parses the statement with placeholders first and binds values afterwards, so a value can never change the statement's structure, whatever characters it contains. Manual escaping tries to neutralise special characters inside one combined string; it is easy to forget in one place, depends on the exact SQL dialect and encoding, and does not help for identifiers or numeric contexts without quotes.",
      level: "intermediate",
    },
    {
      question: "What is the difference between authentication and authorization? Give an example of a bug where one is present but the other is missing.",
      answer: "Authentication establishes who the caller is; authorization decides whether that caller may perform this action on this resource. An IDOR bug is the classic example: `GET /invoices/:id` requires login (authenticated), but returns any invoice whose id the user guesses because it never checks that the invoice belongs to them (no authorization). The fix is a server-side, deny-by-default policy check on every object access, plus tests that try to read another user's data.",
      level: "beginner",
    },
    {
      question: "How should a web application store user passwords, and why?",
      answer: "Store only a hash produced by a slow, salted, preferably memory-hard password hashing function such as Argon2id (or scrypt/bcrypt), using a maintained library that embeds the salt and cost parameters in the hash string. The slowness makes offline guessing after a breach expensive, the unique salt prevents rainbow tables and hides which users share a password, and the cost can be raised over time with rehash-on-login. Never use fast hashes like SHA-256 or reversible encryption for passwords.",
      level: "intermediate",
    },
    {
      question: "A developer accidentally pushed an AWS access key to a public repository and deleted the commit ten minutes later. What should happen next?",
      answer: "Treat the key as compromised: revoke and rotate it immediately, because bots scan public pushes within minutes and clones or caches may already contain it. Then review the cloud audit logs for activity with that key, check for unexpected resources (often crypto miners), clean the history if needed, and prevent recurrence with secret scanning in pre-commit hooks and CI (push protection), plus short-lived credentials instead of long-lived keys.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "escape-html",
      title: "Encode text for HTML",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`escapeHtml(value)\` that converts any value to a string safe to insert into HTML text or a quoted attribute.

Replace \`&\` with \`&amp;\`, \`<\` with \`&lt;\`, \`>\` with \`&gt;\`, \`"\` with \`&quot;\` and \`'\` with \`&#39;\`. Non-string values are converted with \`String(value)\` first.`,
      requirements: ["Encode all five characters", "Encode `&` without double-encoding the entities you produce", "Accept non-string values"],
      input: `escapeHtml("<b>Hi</b>")`,
      expectedOutput: `"&lt;b&gt;Hi&lt;/b&gt;"`,
      starter: `function escapeHtml(value) {
  return value;
}
`,
      hints: [
        "Chain `replaceAll` calls, one per character.",
        "Order matters: if you replace `<` with `&lt;` first and then `&` with `&amp;`, you get `&amp;lt;`. Replace `&` first.",
      ],
      tests: [
        { description: "tags", call: `escapeHtml("<b>Hi</b>")`, expected: "&lt;b&gt;Hi&lt;/b&gt;" },
        { description: "quotes", call: `escapeHtml("say \\"hi\\" & 'bye'")`, expected: "say &quot;hi&quot; &amp; &#39;bye&#39;" },
        { description: "already-looking-like-an-entity text", call: `escapeHtml("&lt;")`, expected: "&amp;lt;" },
        { description: "plain text unchanged", call: `escapeHtml("hello world")`, expected: "hello world" },
        { description: "non-string input", call: `escapeHtml(42)`, expected: "42", hidden: true },
      ],
      solution: `function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}`,
      explanation: "Encoding `&` first guarantees the entities produced by later replacements are not re-encoded. The text `&lt;` typed by a user must be shown literally, so it correctly becomes `&amp;lt;`. This covers HTML text and quoted attributes only; URLs, scripts and CSS need their own encoders, which is why frameworks with context-aware auto-escaping are preferred.",
    },
    {
      kind: "code",
      id: "safe-redirect",
      title: "Prevent open redirects after login",
      difficulty: "medium",
      language: "javascript",
      prompt: `After login, your app redirects to \`?next=...\`. Attackers abuse this with links like \`/login?next=https://evil.example\` (an **open redirect**, used in phishing).

Write \`isSafeRedirect(target)\` that returns \`true\` only for same-site relative paths:

- it is a string that starts with \`/\`
- it does **not** start with \`//\` or \`/\\\` (browsers treat both as "another host")
- it contains no whitespace or control characters (browsers strip tabs and newlines, so \`/<tab>/evil.example\` becomes \`//evil.example\`)`,
      requirements: ["Allow relative paths with query strings", "Reject absolute and protocol-relative URLs", "Reject backslash and whitespace tricks", "Reject non-strings and empty strings"],
      input: `isSafeRedirect("//evil.example")`,
      expectedOutput: "false",
      starter: `function isSafeRedirect(target) {
  return true;
}
`,
      hints: [
        "Start with an allowlist mindset: what does a safe value look like? Reject everything else.",
        "Check `startsWith(\"/\")`, then reject `startsWith(\"//\")` and `startsWith(\"/\\\\\")`.",
        "A regex like `/[\\u0000-\\u001F\\u007F\\s]/` finds control characters and whitespace.",
      ],
      tests: [
        { description: "plain path", call: `isSafeRedirect("/dashboard")`, expected: true },
        { description: "path with query", call: `isSafeRedirect("/settings?tab=profile")`, expected: true },
        { description: "absolute URL", call: `isSafeRedirect("https://evil.example")`, expected: false },
        { description: "protocol-relative URL", call: `isSafeRedirect("//evil.example")`, expected: false },
        { description: "backslash trick", call: `isSafeRedirect("/\\\\evil.example")`, expected: false },
        { description: "relative without slash", call: `isSafeRedirect("dashboard")`, expected: false },
        { description: "tab trick", call: `isSafeRedirect("/\\t/evil.example")`, expected: false, hidden: true },
        { description: "non-string", call: `isSafeRedirect(undefined)`, expected: false, hidden: true },
      ],
      solution: `function isSafeRedirect(target) {
  if (typeof target !== "string" || !target.startsWith("/")) return false;
  if (target.startsWith("//") || target.startsWith("/\\\\")) return false;
  if (/[\\u0000-\\u001F\\u007F\\s]/.test(target)) return false;
  return true;
}`,
      explanation: "The function describes what is allowed (a same-site path) instead of trying to list every dangerous URL, which is the allowlist principle. Browsers are lenient parsers: they treat `\\` like `/` in URLs and strip tabs and newlines, so checks must anticipate those normalisations. An even stronger design stores only an internal route name or id in `next` and maps it to a path on the server.",
    },
    {
      kind: "self-check",
      id: "threat-model-password-reset",
      title: "Threat-model a password reset feature",
      difficulty: "hard",
      language: "text",
      prompt: `Design the "forgot password" flow for a web app: the user enters an email, receives a link, opens it and sets a new password.

Draw (in text) the data flow and trust boundaries, then list at least one threat per STRIDE category with a concrete mitigation. Finish with the exact rules for the reset token (generation, storage, lifetime, usage).`,
      requirements: ["Data flow with trust boundaries", "At least one threat per STRIDE category", "Concrete mitigation for each threat", "Token rules: generation, storage, lifetime, single use"],
      hints: [
        "What can an attacker learn just from the response to 'send reset email' for an address that does not exist?",
        "If your database leaked tomorrow, could someone use the reset tokens stored in it?",
      ],
      checklist: [
        "Marks the browser → API and API → email provider boundaries",
        "Prevents account enumeration: the same response and similar timing whether or not the email exists",
        "Token generated with a cryptographically secure random generator (at least 128 bits), not derived from user id or time",
        "Only a hash of the token is stored, so a database leak does not expose usable tokens",
        "Token expires quickly (for example 15–60 minutes) and is single-use; issuing a new one invalidates older ones",
        "Rate limits requests per email and per IP (denial of service, email bombing)",
        "Invalidates existing sessions after the reset and notifies the user by email (repudiation, detection)",
        "Audit log of reset requests and completions without logging the token or password",
      ],
      solution: `Data flow:
  [Browser] --(1) POST /password-reset {email}--> [API] --(2) send email--> [Email provider] --> [User inbox]
  [Browser] --(3) GET /reset?token=...--> [API] --(4) POST /reset {token, newPassword}--> [API] --> [DB]
Trust boundaries: browser|API (untrusted input), API|email provider (third party), inbox (outside our control).

STRIDE:
- Spoofing: attacker guesses or reuses a token -> 256-bit token from crypto.randomBytes(32); single use; expires in 30 min.
- Tampering: token or user id altered in the request -> the token alone identifies the reset; never accept a user id from the client.
- Repudiation: "I did not reset my password" -> audit log (user id, time, IP, user agent) for request and completion;
  confirmation email "your password was changed".
- Information disclosure: account enumeration via different responses -> always respond 202 "If the address exists, we sent a link";
  send the email asynchronously so timing is similar. Token never logged; Referrer-Policy: no-referrer on the reset page.
- Denial of service: email bombing a victim or flooding the mail provider -> rate limit per email (3/hour) and per IP; CAPTCHA after limits.
- Elevation of privilege: a leaked DB dump yields valid tokens -> store only SHA-256(token) (a fast hash is fine for 256-bit random
  tokens); after reset, revoke all sessions and refresh tokens.

Token rules: crypto.randomBytes(32) -> base64url; store hash + user id + expiresAt; 30-minute lifetime; single use (delete on use);
a new request invalidates previous tokens; compare via hash lookup; new password hashed with Argon2id.`,
      explanation: "Password reset is a back door into every account, so it deserves the same care as login. The key ideas are unguessable single-use tokens stored only as hashes, no account enumeration, rate limiting, and revoking sessions plus notifying the user afterwards. Note that a fast hash is acceptable for random 256-bit tokens (they cannot be brute-forced) but never for human-chosen passwords.",
    },
  ],

  quiz: [
    {
      id: "q-sec-injection-fix",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the primary defence against SQL injection?",
      options: ["Removing single quotes from input", "Bound parameters (prepared statements)", "Validating input length", "Using HTTPS"],
      answer: 1,
      optionNotes: ["Blocks legitimate names like O'Brien and misses numeric contexts and other encodings.", null, "A useful extra layer, but short strings can still inject.", "Encrypts traffic; does nothing about what the server does with the data."],
      explanation: "With bound parameters the SQL structure is fixed before values arrive, so input can never be parsed as SQL.",
    },
    {
      id: "q-sec-idor",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What is the vulnerability in this handler?",
      code: { language: "javascript", code: "app.delete(\"/projects/:id\", requireLogin, async (req, res) => {\n  await projects.delete(req.params.id);\n  res.sendStatus(204);\n});" },
      options: ["SQL injection", "Missing authorization: any logged-in user can delete any project (IDOR)", "Cross-site scripting", "Missing authentication"],
      answer: 1,
      optionNotes: ["Nothing here shows string-built SQL.", null, "No HTML is rendered.", "`requireLogin` authenticates the caller; the gap is what they are allowed to do."],
      explanation: "The handler checks who the caller is but not whether this project belongs to them (or their tenant/role). Add a policy check such as `can(req.user, \"project:delete\", project)` before deleting.",
    },
    {
      id: "q-sec-password-hash",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are acceptable ways to store user passwords? (Select all that apply)",
      options: ["Argon2id with a random salt", "bcrypt with an appropriate cost factor", "SHA-256 of the password", "AES encryption with a key in the config", "scrypt with recommended parameters"],
      answers: [0, 1, 4],
      explanation: "Password storage needs slow, salted, preferably memory-hard hashing. Fast hashes are cheap to brute-force, and reversible encryption means anyone with the key gets every password.",
    },
    {
      id: "q-sec-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: "const esc = (s) => s.replaceAll(\"<\", \"&lt;\").replaceAll(\"&\", \"&amp;\");\nconsole.log(esc(\"<b>\"));" },
      options: ["&lt;b>", "&amp;lt;b>", "&lt;b&gt;", "<b>"],
      answer: 1,
      explanation: "`<` becomes `&lt;` first, then the `&` of that entity is encoded again to `&amp;`, producing `&amp;lt;b>`: the user would see `&lt;b>` on the page. Always encode `&` first (and `>` was never encoded here).",
    },
    {
      id: "q-sec-leaked-secret",
      format: "boolean",
      category: "scenario",
      difficulty: "easy",
      prompt: "If an API key is committed to a public repository, force-pushing a history without that commit is enough to make it safe again.",
      answer: false,
      explanation: "The key may already be in clones, forks, caches and the hands of scanning bots. It must be revoked and rotated; cleaning history is only a follow-up step.",
    },
    {
      id: "q-sec-stride",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In STRIDE, the threat category where a regular user gains admin capabilities is called elevation of ______.",
      accepted: ["privilege", "privileges"],
      explanation: "Elevation of privilege violates authorization; mitigate with server-side, deny-by-default permission checks and least privilege.",
    },
  ],

  recap: [
    "Threat-model features: data flow, trust boundaries, STRIDE, then mitigate, accept or redesign.",
    "Injection is data becoming code; bound parameters, argument arrays, context-aware encoding and path checks keep them apart.",
    "Authentication says who; authorization says what. Check ownership, role and tenant on every access, deny by default.",
    "Hash passwords with Argon2id, scrypt or bcrypt; keep secrets in a secret manager, out of code and logs, and rotate on leaks.",
    "Secure the supply chain with lockfiles, `npm ci`, audits and deliberate dependencies; build security checks into reviews and CI.",
  ],

  flashcards: [
    { id: "fc-sec-stride", kind: "definition", front: "STRIDE", back: "Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege: a checklist for threat modelling." },
    { id: "fc-sec-idor", kind: "mistake", front: "IDOR", back: "Insecure direct object reference: an endpoint loads an object by a client-supplied id without checking that the caller may access it." },
    { id: "fc-sec-params", kind: "concept", front: "Why bound parameters stop SQL injection", back: "The statement is parsed with placeholders before values are bound, so values can never change the query structure." },
    { id: "fc-sec-passwords", kind: "interview", front: "How to store passwords", back: "Argon2id (or scrypt/bcrypt): slow, salted, memory-hard hashing via a maintained library; never fast hashes or encryption." },
    { id: "fc-sec-deny-default", kind: "concept", front: "Deny by default", back: "Access is refused unless a rule explicitly allows it, so missing rules, unknown roles and typos fail closed." },
  ],

  references: [
    { label: "OWASP Top 10", url: "https://owasp.org/www-project-top-ten/" },
    { label: "OWASP Cheat Sheet: SQL Injection Prevention", url: "https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html" },
    { label: "OWASP Cheat Sheet: Cross Site Scripting Prevention", url: "https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html" },
    { label: "OWASP Cheat Sheet: Password Storage", url: "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html" },
    { label: "OWASP Cheat Sheet: Threat Modeling", url: "https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html" },
    { label: "Node.js: Security best practices", url: "https://nodejs.org/en/learn/getting-started/security-best-practices" },
    { label: "MDN: Content Security Policy", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP" },
  ],
};

export default secureCodingBasics;
