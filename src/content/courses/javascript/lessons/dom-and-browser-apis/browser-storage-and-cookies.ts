import type { Lesson } from "@/types/content";

const browserStorageAndCookies: Lesson = {
  slug: "browser-storage-and-cookies",
  title: "Browser Storage: localStorage, sessionStorage and Cookies",
  level: "intermediate",
  minutes: 35,
  summary: "Choose between localStorage, sessionStorage and cookies by understanding their scope, lifetime, size limits and security properties.",
  objectives: [
    "Read and write localStorage and sessionStorage, including JSON serialisation",
    "Explain the scope and lifetime differences between localStorage, sessionStorage and cookies",
    "Parse and set cookies and explain HttpOnly, Secure, SameSite, Max-Age and Path",
    "Decide what must never be stored client-side and handle quota and privacy-mode errors",
  ],
  keyConcepts: ["Web Storage API", "localStorage", "sessionStorage", "Origin", "Cookies", "HttpOnly", "SameSite", "Secure", "storage event", "QuotaExceededError"],

  what: `Browsers give each website several ways to keep data on the user's device:

- **\`localStorage\`**: a synchronous key/value store of **strings** per **origin** (scheme + host + port). Data survives tab closes and browser restarts until cleared.
- **\`sessionStorage\`**: the same API, but scoped to **one tab** (top-level browsing context) and origin. Data survives reloads in that tab and disappears when the tab closes.
- **Cookies**: small \`name=value\` strings that the browser **sends to the server with every matching HTTP request**. They have expiry, path and domain scope and security attributes, and can be set by the server (\`Set-Cookie\` header) or by JavaScript (\`document.cookie\`).

Larger or structured data belongs in **IndexedDB** (asynchronous, transactional) or the Cache API; those are mentioned here for comparison.`,

  why: `Real applications need to remember things between page loads:

- UI preferences (theme, collapsed sidebar, language) without a round trip to the server.
- A draft message that must survive an accidental reload.
- A **session identifier** so the server knows who the user is on each request.

Choosing the wrong mechanism causes real incidents: auth tokens in \`localStorage\` are readable by any injected script (XSS steals them), large values in cookies are uploaded on every request (slow), and an unhandled \`QuotaExceededError\` in a private window can crash an app's startup.`,

  how: `**Web Storage** (\`localStorage\`/\`sessionStorage\`) is a \`Storage\` object per origin. \`setItem(key, value)\` converts the value to a **string** and writes it; \`getItem(key)\` returns the string or \`null\`. Calls are **synchronous**, blocking the main thread while the browser reads or writes its backing store (Chrome loads an origin's localStorage into memory on first access). When another tab of the same origin changes \`localStorage\`, every other tab receives a **\`storage\` event**.

**Cookies** live in the browser's cookie jar. On each HTTP request the browser selects cookies whose \`Domain\`, \`Path\`, \`Secure\` and \`SameSite\` rules match the request and sends them in one \`Cookie: a=1; b=2\` header. The server sets them with one \`Set-Cookie\` header per cookie. In JavaScript, **reading** \`document.cookie\` returns all non-\`HttpOnly\` cookies as one string, while **assigning** to it sets **one** cookie (it does not overwrite the others).`,

  subtopics: [
    {
      title: "localStorage",
      body: `Use \`localStorage\` for small, non-sensitive, persistent data: preferences, feature-flag overrides, recently viewed items. Typical quota is about **5 MiB per origin** (measured in UTF-16 characters in most browsers). Because only strings are stored, serialise with \`JSON.stringify\` and parse with \`JSON.parse\` inside a \`try/catch\` (stored data may be corrupt or from an older app version).

Writes can throw \`QuotaExceededError\` when storage is full, and in some privacy modes or when the user disables storage, even *accessing* \`window.localStorage\` throws a \`SecurityError\`. Wrap access in a small module that degrades to memory.`,
      code: {
        language: "javascript",
        code: `const prefs = { theme: "dark", fontSize: 16 };
localStorage.setItem("prefs", JSON.stringify(prefs));

const saved = JSON.parse(localStorage.getItem("prefs") ?? "null") ?? { theme: "light" };
localStorage.removeItem("prefs");
localStorage.clear(); // everything for this origin`,
      },
    },
    {
      title: "sessionStorage",
      body: `\`sessionStorage\` has the identical API but each **tab** gets its own copy. Reloading keeps it, opening the same URL in a new tab starts empty (duplicating a tab copies it). Use it for per-tab state: a multi-step form wizard, a scroll position to restore after reload, or which tab of a page the user was on.

The \`storage\` event does not help with sessionStorage across tabs, since other tabs never share that data.`,
    },
    {
      title: "Cookies: attributes that matter",
      body: `A cookie is set with attributes after the value:

\`\`\`text
Set-Cookie: session=abc123; Path=/; Max-Age=3600; HttpOnly; Secure; SameSite=Lax
\`\`\`

- **\`Max-Age\` / \`Expires\`**: lifetime. Without them it is a *session cookie* deleted when the browser session ends.
- **\`Path\` / \`Domain\`**: which URLs receive it. Omitting \`Domain\` makes it host-only (safest).
- **\`HttpOnly\`**: invisible to \`document.cookie\`; scripts (including injected ones) cannot read it. Use for session IDs.
- **\`Secure\`**: only sent over HTTPS.
- **\`SameSite\`**: \`Strict\` (never on cross-site requests), \`Lax\` (default in modern browsers: sent on top-level navigations, not on cross-site subrequests), \`None\` (always; requires \`Secure\`). This is the main defence against CSRF.

Limits: about **4 KB per cookie** and a per-domain count limit; every cookie adds bytes to every request.`,
    },
    {
      title: "Choosing the right storage",
      body: `| Need | Use |
|---|---|
| Server must know who the user is | \`HttpOnly; Secure; SameSite\` cookie |
| Small persistent UI preference | \`localStorage\` |
| Per-tab, survives reload | \`sessionStorage\` |
| Large or structured data, offline data | IndexedDB |
| Cached responses for offline use | Cache API (service worker) |

> [!WARNING]
> Never store secrets (passwords, long-lived tokens, personal data) in \`localStorage\`. Any XSS vulnerability can read every key. If you must keep a token in the browser, prefer an \`HttpOnly\` cookie the script cannot see.`,
    },
  ],

  syntax: {
    body: "The Web Storage API and cookie access from JavaScript:",
    code: {
      language: "javascript",
      code: `// Web Storage (same API for localStorage and sessionStorage)
localStorage.setItem("key", "value");   // value converted to string
localStorage.getItem("key");            // "value" or null
localStorage.removeItem("key");
localStorage.key(0);                    // name of the first key
localStorage.length;

// Cross-tab notifications (fires in OTHER tabs of the same origin)
window.addEventListener("storage", (e) => {
  console.log(e.key, e.oldValue, e.newValue, e.storageArea === localStorage);
});

// Cookies
document.cookie = "theme=dark; Path=/; Max-Age=31536000; SameSite=Lax; Secure";
document.cookie;                         // "theme=dark; lang=en" (non-HttpOnly only)
document.cookie = "theme=; Path=/; Max-Age=0"; // delete (same Path/Domain!)`,
    },
  },

  examples: [
    {
      id: "storage-strings",
      title: "Everything becomes a string",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// An in-memory Storage that follows the spec's conversion rules.
class MemoryStorage {
  #data = new Map();
  get length() { return this.#data.size; }
  key(i) { return [...this.#data.keys()][i] ?? null; }
  getItem(k) { return this.#data.has(String(k)) ? this.#data.get(String(k)) : null; }
  setItem(k, v) { this.#data.set(String(k), String(v)); }
  removeItem(k) { this.#data.delete(String(k)); }
  clear() { this.#data.clear(); }
}
const storage = new MemoryStorage();

storage.setItem("count", 5);
storage.setItem("user", { name: "Ada" });
storage.setItem("flag", false);

console.log(typeof storage.getItem("count"), storage.getItem("count") + 1);
console.log(storage.getItem("user"));
console.log(storage.getItem("flag") ? "truthy!" : "falsy");
console.log(storage.getItem("missing"));

storage.setItem("user", JSON.stringify({ name: "Ada" }));
console.log(JSON.parse(storage.getItem("user")).name);`,
      expectedOutput: `string 51
[object Object]
truthy!
null
Ada`,
      explanation: "Real `localStorage` converts values with `String()`, so `5` becomes `\"5\"` (and `+ 1` concatenates), an object becomes the useless `\"[object Object]\"`, and `false` becomes the **truthy** string `\"false\"`. Missing keys return `null`. Always serialise with `JSON.stringify` and parse on read.",
    },
    {
      id: "json-roundtrip",
      title: "What JSON serialisation loses",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const draft = {
  title: "Trip",
  savedAt: new Date("2025-01-15T10:00:00Z"),
  tags: new Set(["travel", "food"]),
  attempts: undefined,
  ratio: NaN,
};

const stored = JSON.stringify(draft);
console.log(stored);

const restored = JSON.parse(stored);
console.log(typeof restored.savedAt, restored.tags, "attempts" in restored, restored.ratio);

// Fix: convert explicitly in both directions
const toStore = { ...draft, savedAt: draft.savedAt.toISOString(), tags: [...draft.tags] };
const back = JSON.parse(JSON.stringify(toStore));
const revived = { ...back, savedAt: new Date(back.savedAt), tags: new Set(back.tags) };
console.log(revived.savedAt.getUTCHours(), revived.tags.has("food"));`,
      expectedOutput: `{"title":"Trip","savedAt":"2025-01-15T10:00:00.000Z","tags":{},"ratio":null}
string {} false null
10 true
`,
      explanation: "Dates become ISO strings (not Date objects), Sets and Maps become `{}`, `undefined` properties disappear and `NaN` becomes `null`. Storage wrappers should define explicit serialise/deserialise steps (or a schema version) rather than trusting `JSON.parse` to restore types.",
    },
    {
      id: "cookie-header",
      title: "Reading document.cookie safely",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// document.cookie returns one string like this:
const cookieString = "theme=dark; cart=%7B%22items%22%3A3%7D; lang=en-GB; empty=";

function parseCookies(str) {
  const result = {};
  for (const part of str.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const name = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (name && !(name in result)) result[name] = decodeURIComponent(value);
  }
  return result;
}

const cookies = parseCookies(cookieString);
console.log(cookies.theme, cookies.lang, JSON.stringify(cookies.empty));
console.log(JSON.parse(cookies.cart).items);`,
      expectedOutput: `dark en-GB ""
3`,
      explanation: "Values are split on the **first** `=` only (values may contain `=`), whitespace after `;` is trimmed, and values are URL-decoded because cookie values cannot contain `;`, `,` or spaces unencoded. If the same name appears twice (from different paths), the browser lists the more specific path first, so keeping the first occurrence is the usual rule.",
    },
    {
      id: "persisted-store",
      title: "Real-world: a safe persisted-preferences module",
      level: "real-world",
      language: "javascript",
      code: `const KEY = "app:prefs:v2";
const DEFAULTS = { theme: "system", density: "comfortable" };

function getStorage() {
  try {
    const s = window.localStorage;     // may throw SecurityError
    s.setItem("__probe__", "1");
    s.removeItem("__probe__");
    return s;
  } catch {
    return null;                        // storage disabled: fall back to memory
  }
}
const storage = getStorage();
let memory = { ...DEFAULTS };

export function loadPrefs() {
  if (!storage) return memory;
  try {
    return { ...DEFAULTS, ...JSON.parse(storage.getItem(KEY) ?? "{}") };
  } catch {
    storage.removeItem(KEY);            // corrupt data: reset
    return { ...DEFAULTS };
  }
}

export function savePrefs(prefs) {
  memory = prefs;
  try {
    storage?.setItem(KEY, JSON.stringify(prefs));
  } catch (err) {
    if (err.name === "QuotaExceededError") console.warn("Preferences not persisted: storage full");
    else throw err;
  }
}

// Keep tabs in sync
window.addEventListener("storage", (e) => {
  if (e.key === KEY) applyTheme(loadPrefs().theme);
});`,
      explanation: "A versioned key (`v2`) lets you change the format without parsing old data. Defaults are merged so newly added preferences get values. Access is wrapped because storage can be unavailable or full, and corrupt JSON resets instead of crashing startup. The `storage` event updates other open tabs when the theme changes.",
    },
  ],

  internals: `### Origins and partitioning
Web Storage is keyed by **origin**: \`https://app.example.com\` and \`https://example.com\` do not share data, and neither do \`http\` and \`https\`. Modern browsers also **partition** storage for third-party iframes by the top-level site (Storage Partitioning / State Partitioning), so an embedded widget on two different sites sees two different localStorage areas.

### Synchronous by design
The Web Storage API predates promises and is synchronous. Chrome keeps an origin's localStorage in an in-memory map in the renderer, loaded from a LevelDB/SQLite backing store on first access and flushed asynchronously; the *first* access can therefore block on disk I/O. Large values slow every \`getItem\`, because strings are copied across process boundaries.

### The cookie jar
Cookies are stored per browser profile with domain, path, expiry and flags. For each request the network stack filters by domain/path match, \`Secure\` (HTTPS only), \`SameSite\` (comparing the request's site with the top-level site), and expiry, then sorts by path length. Browsers are phasing out **third-party cookies** (or restricting them through tracking protection), so cross-site embeds should not rely on them.

### The storage event
When a script modifies localStorage, the browser queues a \`storage\` event task in **every other** same-origin document that shares the storage area. The modifying document itself does not receive it.`,

  mistakes: [
    {
      title: "Storing auth tokens in localStorage",
      explanation: "Any script running on the page, including one injected via XSS or a compromised third-party dependency, can read all of localStorage and exfiltrate the token. An `HttpOnly; Secure; SameSite` cookie cannot be read by script.",
      wrong: { language: "javascript", code: `localStorage.setItem("accessToken", token); // readable by any script` },
      right: { language: "text", code: `Set-Cookie: session=…; HttpOnly; Secure; SameSite=Lax; Path=/` },
    },
    {
      title: "Storing objects without JSON.stringify",
      explanation: "`setItem` calls `String(value)`, so objects become `\"[object Object]\"` and booleans become truthy strings.",
      wrong: { language: "javascript", code: `localStorage.setItem("cart", cart);\nif (localStorage.getItem("seenTour")) { /* "false" is truthy */ }` },
      right: { language: "javascript", code: `localStorage.setItem("cart", JSON.stringify(cart));\nconst seenTour = localStorage.getItem("seenTour") === "true";` },
    },
    {
      title: "Deleting a cookie with a different Path",
      explanation: "A cookie is identified by name + domain + path. Expiring `theme` with `Path=/settings` does not remove the cookie set with `Path=/`.",
      wrong: { language: "javascript", code: `document.cookie = "theme=; Max-Age=0"; // defaults to the current path` },
      right: { language: "javascript", code: `document.cookie = "theme=; Max-Age=0; Path=/";` },
    },
  ],

  bestPractices: [
    "Keep session identifiers in `HttpOnly; Secure; SameSite=Lax` (or `Strict`) cookies; keep cookies small.",
    "Wrap Web Storage access in one module that handles unavailable storage, quota errors and corrupt JSON.",
    "Namespace and version keys (`app:prefs:v2`) so format changes are safe.",
    "Store only non-sensitive data client-side; assume users and scripts can read and modify it.",
    "Use IndexedDB for large or structured data and to avoid blocking the main thread.",
    "Listen for the `storage` event to keep multiple tabs consistent.",
  ],

  interview: [
    {
      question: "Compare localStorage, sessionStorage and cookies.",
      answer: "localStorage: per-origin, persistent until cleared, ~5 MiB, synchronous, JS-only. sessionStorage: same API but per tab and cleared when the tab closes. Cookies: ~4 KB each, sent with every matching request, have expiry/path/domain scope, can be HttpOnly (hidden from JS), Secure and SameSite. Use cookies for data the server needs on each request (sessions), Web Storage for client-only preferences.",
      level: "beginner",
    },
    {
      question: "What does SameSite=Lax protect against?",
      answer: "Cross-Site Request Forgery. With Lax, the browser does not send the cookie on cross-site subrequests (forms POSTed from another site, images, fetch) but does send it on top-level GET navigations, so links into your site still keep the user logged in. Strict never sends it cross-site; None always does and requires Secure.",
      level: "intermediate",
    },
    {
      question: "Why might reading `window.localStorage` throw?",
      answer: "When storage is disabled by the user or policy, in some sandboxed iframes, or in certain privacy configurations, the getter throws a SecurityError. Writes can also throw QuotaExceededError when storage is full. Production code feature-detects and falls back to in-memory storage.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "serialize-cookie",
      title: "Serialise a Set-Cookie value",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `serializeCookie(name, value, options = {})` that returns a cookie string. Encode the value with `encodeURIComponent`, then append attributes in this order when present: `Max-Age=<n>`, `Path=<p>`, `Domain=<d>`, `SameSite=<s>`, `Secure`, `HttpOnly`, separated by `\"; \"`. If `sameSite` is `\"None\"`, `Secure` must be added even when not requested.",
      requirements: ["URL-encode the value", "Attribute order: Max-Age, Path, Domain, SameSite, Secure, HttpOnly", "SameSite=None forces Secure"],
      input: `serializeCookie("theme", "dark mode", { path: "/", maxAge: 60, sameSite: "Lax" })`,
      expectedOutput: `'theme=dark%20mode; Max-Age=60; Path=/; SameSite=Lax'`,
      starter: `function serializeCookie(name, value, options = {}) {
  return name + "=" + value;
}
`,
      hints: ["Collect parts in an array and `join(\"; \")`.", "Use `options.maxAge !== undefined` so `0` (delete) still works.", "`const secure = options.secure || options.sameSite === \"None\"`."],
      tests: [
        { description: "basic with path, max-age and SameSite", call: `serializeCookie("theme", "dark mode", { path: "/", maxAge: 60, sameSite: "Lax" })`, expected: "theme=dark%20mode; Max-Age=60; Path=/; SameSite=Lax" },
        { description: "no options", call: `serializeCookie("a", "1")`, expected: "a=1" },
        { description: "SameSite=None forces Secure", call: `serializeCookie("t", "x", { sameSite: "None" })`, expected: "t=x; SameSite=None; Secure" },
        { description: "Max-Age=0 for deletion, all flags", call: `serializeCookie("s", "", { maxAge: 0, path: "/", domain: "example.com", secure: true, httpOnly: true })`, expected: "s=; Max-Age=0; Path=/; Domain=example.com; Secure; HttpOnly", hidden: true },
      ],
      solution: `function serializeCookie(name, value, options = {}) {
  const parts = [name + "=" + encodeURIComponent(value)];
  if (options.maxAge !== undefined) parts.push("Max-Age=" + options.maxAge);
  if (options.path) parts.push("Path=" + options.path);
  if (options.domain) parts.push("Domain=" + options.domain);
  if (options.sameSite) parts.push("SameSite=" + options.sameSite);
  if (options.secure || options.sameSite === "None") parts.push("Secure");
  if (options.httpOnly) parts.push("HttpOnly");
  return parts.join("; ");
}`,
      explanation: "Encoding keeps `;`, `,` and spaces from breaking the cookie syntax. Checking `maxAge !== undefined` rather than truthiness preserves `Max-Age=0`, the standard way to delete a cookie. Browsers reject `SameSite=None` without `Secure`, so the serialiser enforces it. (Note: `HttpOnly` can only be set from a server header; `document.cookie` ignores it.)",
    },
    {
      kind: "code",
      id: "ttl-storage",
      title: "A storage wrapper with expiry",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `createTtlStore(storage, now = () => Date.now())` returning `{ set(key, value, ttlMs), get(key) }`. `set` stores `{ value, expiresAt }` as JSON in the given Storage-like object. `get` returns the parsed value, or `null` if the key is missing, expired (`now() >= expiresAt`; expired entries must be **removed**), or contains invalid JSON (also removed). A `ttlMs` of `Infinity` or omitted means never expire.",
      requirements: ["Store JSON strings via setItem", "Return null and remove expired or corrupt entries", "Use the injected `now` for testability", "Support values that are falsy (0, false, \"\")"],
      input: "store.set('a', 1, 1000); clock += 1000; store.get('a')",
      expectedOutput: "null",
      starter: `function createTtlStore(storage, now = () => Date.now()) {
  return {
    set(key, value, ttlMs) {},
    get(key) { return null; },
  };
}
`,
      hints: ["`JSON.stringify(Infinity)` is `null`, so store `expiresAt: null` for no expiry.", "Wrap `JSON.parse` in try/catch and call `storage.removeItem(key)` on failure.", "Compare `expiresAt !== null && now() >= expiresAt`."],
      tests: [
        {
          description: "returns value before expiry",
          call: `(() => { const m = new Map(); const s = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; let t = 0; const store = createTtlStore(s, () => t); store.set("a", { x: 1 }, 1000); t = 999; return store.get("a"); })()`,
          expected: { x: 1 },
        },
        {
          description: "expired entries return null and are removed",
          call: `(() => { const m = new Map(); const s = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; let t = 0; const store = createTtlStore(s, () => t); store.set("a", 1, 1000); t = 1000; return [store.get("a"), m.has("a")]; })()`,
          expected: [null, false],
        },
        {
          description: "falsy values and no expiry",
          call: `(() => { const m = new Map(); const s = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; let t = 0; const store = createTtlStore(s, () => t); store.set("zero", 0); store.set("no", false, Infinity); t = 1e12; return [store.get("zero"), store.get("no"), store.get("missing")]; })()`,
          expected: [0, false, null],
        },
        {
          description: "corrupt JSON is removed",
          call: `(() => { const m = new Map([["bad", "{oops"]]); const s = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; const store = createTtlStore(s, () => 0); return [store.get("bad"), m.has("bad")]; })()`,
          expected: [null, false],
          hidden: true,
        },
      ],
      solution: `function createTtlStore(storage, now = () => Date.now()) {
  return {
    set(key, value, ttlMs = Infinity) {
      const expiresAt = Number.isFinite(ttlMs) ? now() + ttlMs : null;
      storage.setItem(key, JSON.stringify({ value, expiresAt }));
    },
    get(key) {
      const raw = storage.getItem(key);
      if (raw === null) return null;
      let entry;
      try {
        entry = JSON.parse(raw);
      } catch {
        storage.removeItem(key);
        return null;
      }
      if (!entry || typeof entry !== "object" || !("value" in entry)) {
        storage.removeItem(key);
        return null;
      }
      if (entry.expiresAt !== null && now() >= entry.expiresAt) {
        storage.removeItem(key);
        return null;
      }
      return entry.value;
    },
  };
}`,
      explanation: "Web Storage has no expiry, so the wrapper stores metadata next to the value and enforces it lazily on read. Injecting both the storage and the clock makes the module testable without a browser or real waiting. Returning `entry.value` (not a truthiness check) keeps `0` and `false` intact.",
    },
  ],

  quiz: [
    {
      id: "q-lifetime",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A multi-step checkout should survive a page reload but must not leak into a second tab the user opens. Which storage fits?",
      options: ["localStorage", "sessionStorage", "A cookie with Max-Age", "A global variable"],
      answer: 1,
      explanation: "sessionStorage is per tab and survives reloads; a new tab starts with an empty sessionStorage.",
    },
    {
      id: "q-string",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this log?",
      code: { language: "javascript", code: `localStorage.setItem("n", 10);\nconsole.log(localStorage.getItem("n") + 5);` },
      options: ["15", "\"105\" (logged as 105)", "NaN", "TypeError"],
      answer: 1,
      explanation: "Values are stored as strings, so `\"10\" + 5` concatenates to `\"105\"`.",
    },
    {
      id: "q-httponly",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A cookie set with `HttpOnly` can be read via `document.cookie`.",
      answer: false,
      explanation: "HttpOnly cookies are sent with requests but hidden from scripts, which protects them from XSS theft.",
    },
    {
      id: "q-cookie-flags",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about cookies are true? (Select all that apply)",
      options: [
        "`SameSite=None` requires the `Secure` attribute",
        "Assigning to `document.cookie` replaces all existing cookies",
        "Cookies are sent with every matching HTTP request, adding to request size",
        "Without Max-Age or Expires, a cookie is a session cookie",
      ],
      answers: [0, 2, 3],
      optionNotes: [null, "Each assignment sets or updates one cookie; others are untouched.", null, null],
      explanation: "Browsers reject `SameSite=None` without `Secure`; `document.cookie = ...` sets a single cookie; cookies travel in every matching request; no expiry means session lifetime.",
    },
    {
      id: "q-storage-event",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which window event fires in other same-origin tabs when localStorage changes?",
      accepted: ["storage", "\"storage\""],
      explanation: "The `storage` event fires in every other document sharing the storage area, not in the one that made the change.",
    },
  ],

  recap: [
    "localStorage: per origin, persistent, ~5 MiB, synchronous, strings only.",
    "sessionStorage: same API, per tab, survives reload, cleared when the tab closes.",
    "Cookies travel with every matching request; use `HttpOnly`, `Secure`, `SameSite` for session cookies.",
    "Serialise with JSON and handle corrupt data, quota errors and unavailable storage.",
    "Never put secrets in Web Storage; XSS can read it all.",
  ],

  flashcards: [
    { id: "fc-ls-ss", kind: "concept", front: "localStorage vs sessionStorage scope?", back: "localStorage: origin-wide, persistent. sessionStorage: one tab + origin, cleared when the tab closes." },
    { id: "fc-httponly", kind: "definition", front: "What does `HttpOnly` do?", back: "Hides the cookie from `document.cookie`, so scripts (and XSS) cannot read it." },
    { id: "fc-samesite", kind: "interview", front: "What is the default SameSite in modern browsers?", back: "`Lax`: sent on top-level navigations, not on cross-site subrequests." },
    { id: "fc-string", kind: "mistake", front: "Why is `localStorage.getItem('flag')` truthy after storing `false`?", back: "Values are stored as strings: `\"false\"` is a non-empty, truthy string." },
  ],

  references: [
    { label: "MDN: Web Storage API", url: "https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API" },
    { label: "MDN: Using HTTP cookies", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies" },
    { label: "MDN: Set-Cookie header", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie" },
    { label: "MDN: Storage quotas and eviction criteria", url: "https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria" },
  ],
};

export default browserStorageAndCookies;
