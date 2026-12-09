import type { Lesson } from "@/types/content";

const authenticationSessionsCookies: Lesson = {
  slug: "authentication-sessions-cookies",
  title: "Authentication, Sessions and Cookies",
  level: "advanced",
  minutes: 40,
  summary: "Implement sign-up, login and logout with Server Actions, store sessions in secure cookies (stateless signed tokens or database sessions), and use the async cookies() API correctly.",
  objectives: [
    "Build sign-up and login flows with Server Actions, server-side validation and password hashing",
    "Read and write cookies with the async `cookies()` API in the right contexts",
    "Choose secure cookie options (HttpOnly, Secure, SameSite, Path, Max-Age/Expires)",
    "Compare stateless (signed/encrypted token) and database sessions, including refresh and revocation",
    "Explain how CSRF is mitigated for Server Actions and cookie-based sessions",
  ],
  keyConcepts: ["Authentication", "Session", "cookies()", "HttpOnly", "Secure", "SameSite", "Stateless session (JWT/JWE)", "Database session", "Sliding expiration", "Password hashing", "CSRF"],

  what: `**Authentication** answers "who is this user?". In a web app it has three parts: **credentials** (password, passkey, OAuth provider, magic link), **verification** of those credentials on the server, and a **session** that remembers the result across requests so the user doesn't log in on every page.

In Next.js the session is almost always carried in a **cookie**. Cookies are just HTTP headers: the server sends \`Set-Cookie\`, and the browser returns the value in the \`Cookie\` header on later requests. Next.js gives you the async \`cookies()\` function from \`next/headers\` to read them in Server Components and to read **and write** them in Server Actions and Route Handlers.`,

  why: `Almost every real application has private data: dashboards, orders, settings. Getting authentication wrong has severe consequences: account takeover from stolen session tokens (XSS reading a non-HttpOnly cookie), credential stuffing against an unthrottled login endpoint, leaked password hashes that are easy to crack, or sessions that can never be revoked after a laptop is stolen.

Next.js doesn't ship a built-in auth system; it gives you the primitives (Server Actions, Route Handlers, \`cookies()\`, Proxy). Understanding how these fit together lets you either implement a small auth flow safely or evaluate libraries such as Auth.js, Better Auth, Clerk, Supabase Auth or WorkOS knowing what they do underneath.`,

  how: `A typical cookie-session flow:

1. **Sign-up/login form** posts to a Server Action.
2. The action **validates** the input, looks up the user and **verifies the password hash** (bcrypt, scrypt or Argon2), with rate limiting.
3. On success it **creates a session**: either a signed/encrypted token containing \`{ userId, role, expiresAt }\` (stateless) or a random session id stored in a \`sessions\` table (database session).
4. It sets the cookie with \`(await cookies()).set('session', value, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', expires })\` and redirects.
5. On later requests, Proxy can optimistically check the cookie, and the **Data Access Layer** verifies it (signature and expiry, or database lookup) before returning any data.
6. **Refresh** extends the expiry for active users; **logout** deletes the cookie (and the database row).

Because headers are sent before the body, cookies can only be **set** where Next.js still controls the response headers: Server Actions and Route Handlers (and Proxy). Server Components can only read them.`,

  subtopics: [
    {
      title: "The cookies() API",
      body: `\`cookies()\` is **async** since Next.js 15, and Next.js 16 removed the temporary synchronous compatibility, so always \`await cookies()\`. The returned store has \`get(name)\`, \`getAll()\`, \`has(name)\`, \`set(name, value, options)\`, \`delete(name)\` and \`toString()\`.

- **Server Components**: read only. Setting cookies during rendering is not supported, because the response may already be streaming. Reading cookies makes the component depend on request data; with Cache Components, wrap it in \`<Suspense>\` (or pass the extracted value to a cached function).
- **Server Actions**: read and write. Setting or deleting a cookie re-renders the current page in the same response so the UI reflects the change.
- **Route Handlers**: read and write; you can also set \`Set-Cookie\` on the returned \`Response\`.
- **Proxy**: use \`request.cookies\` and \`response.cookies\` instead.`,
      code: {
        language: "typescript",
        filename: "app/actions/theme.ts",
        code: `'use server'
import { cookies } from 'next/headers'

export async function setTheme(theme: 'light' | 'dark') {
  const store = await cookies()           // async in v15+, sync access removed in v16
  store.set('theme', theme, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
}`,
      },
    },
    {
      title: "Cookie attributes that matter for sessions",
      body: `| Attribute | Recommended | Why |
|---|---|---|
| \`HttpOnly\` | always for sessions | JavaScript (and therefore XSS) cannot read the cookie |
| \`Secure\` | always in production | only sent over HTTPS |
| \`SameSite\` | \`Lax\` (or \`Strict\`) | not sent on cross-site POSTs, a major CSRF defence; \`None\` requires \`Secure\` |
| \`Path\` | \`/\` | available to the whole app |
| \`Expires\` / \`Max-Age\` | match the session lifetime | without them it is a browser-session cookie |
| \`Domain\` | usually omit | omitting keeps it host-only; setting it shares with subdomains |

Cookies are limited to roughly 4KB, so store an id or a compact token, never a whole user profile. Prefix sensitive cookies with \`__Host-\` to force \`Secure\`, \`Path=/\` and no \`Domain\`.`,
    },
    {
      title: "Stateless vs database sessions",
      body: `**Stateless sessions** put the session data in the cookie itself, **signed** (JWT/JWS) so it can't be modified, and optionally **encrypted** (JWE) so it can't be read. The guide's examples use the \`jose\` library with \`SignJWT\`/\`jwtVerify\` and a secret from an environment variable. Verification is a fast CPU operation, so it works in Proxy without a database. The downside: you can't revoke a single token before it expires, and changing a role takes effect only when the token is refreshed.

**Database sessions** store a long random session id in the cookie and the session (user id, expiry, device) in a table or Redis. Every verification is a lookup, which is slower but enables instant revocation ("log out all devices"), auditing and server-side expiry.

Many production systems combine them: a short-lived signed token for cheap checks plus a database-backed refresh mechanism.`,
    },
    {
      title: "Refresh, logout and password handling",
      body: `**Sliding expiration** extends a session while the user is active: when a valid session is close to expiry, issue a new cookie with a later \`expires\`. Pair it with an **absolute maximum** lifetime so a stolen cookie can't be kept alive forever. Rotate the session id after login and privilege changes to prevent session fixation.

**Logout** must delete the cookie (\`(await cookies()).delete('session')\`) and, for database sessions, delete the row, then redirect.

**Passwords**: hash on the server with a slow, salted algorithm (bcrypt, scrypt, Argon2id); never store or log plaintext. Return the same generic message for "unknown email" and "wrong password" to avoid account enumeration, and rate-limit attempts per account and per IP.`,
    },
    {
      title: "CSRF and Server Actions",
      body: `Cookies are attached automatically by the browser, which is what makes cross-site request forgery possible: a malicious site submits a form to your app and the user's cookie rides along. Defences in a Next.js app:

- **SameSite=Lax/Strict** session cookies are not sent on cross-site POSTs.
- **Server Actions** are POST-only and Next.js compares the \`Origin\` header with the \`Host\` (or \`X-Forwarded-Host\`); mismatches are rejected. Configure \`experimental.serverActions.allowedOrigins\` if a trusted proxy changes the host.
- **Route Handlers** have no automatic origin check: for cookie-authenticated mutations, verify \`Origin\`, use SameSite cookies, or require a CSRF token or a non-cookie credential (for example a bearer token).
- Never perform mutations in \`GET\` handlers.`,
    },
  ],

  syntax: {
    body: "Creating and deleting a stateless session with `jose` and `cookies()`, following the shape of the Next.js authentication guide.",
    code: {
      language: "typescript",
      filename: "app/lib/session.ts",
      code: `import 'server-only'
import { SignJWT, jwtVerify } from 'jose'
import { cookies } from 'next/headers'

const key = new TextEncoder().encode(process.env.SESSION_SECRET)
type SessionPayload = { userId: string; role: 'user' | 'admin'; expiresAt: Date }

export async function encrypt(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(key)
}

export async function decrypt(token: string | undefined) {
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] })
    return payload as SessionPayload
  } catch {
    return null // invalid signature or expired
  }
}

export async function createSession(userId: string, role: SessionPayload['role']) {
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  const token = await encrypt({ userId, role, expiresAt })
  ;(await cookies()).set('session', token, {
    httpOnly: true, secure: true, sameSite: 'lax', path: '/', expires: expiresAt,
  })
}

export async function deleteSession() {
  ;(await cookies()).delete('session')
}`,
    },
  },

  examples: [
    {
      id: "login-action",
      title: "A login Server Action with generic errors",
      level: "basic",
      language: "typescript",
      filename: "app/(auth)/login/actions.ts",
      code: `'use server'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { redirect } from 'next/navigation'
import { db } from '@/lib/db'
import { createSession } from '@/app/lib/session'
import { rateLimit } from '@/lib/rate-limit'

const Login = z.object({ email: z.email(), password: z.string().min(1) })
export type LoginState = { message?: string; email?: string }

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = Login.safeParse(Object.fromEntries(formData))
  if (!parsed.success) return { message: 'Enter your email and password' }
  const { email, password } = parsed.data

  await rateLimit(\`login:\${email}\`, 5, '15m')
  const user = await db.user.findUnique({ where: { email } })
  const ok = user && (await bcrypt.compare(password, user.passwordHash))
  if (!ok) return { message: 'Invalid email or password', email } // same message either way

  await createSession(user.id, user.role)
  redirect('/dashboard')
}`,
      explanation: "Validation, rate limiting and hash comparison happen on the server. The error message doesn't reveal whether the email exists. The password is never echoed back in state. `redirect` is called after the session cookie is set, outside any try/catch.",
    },
    {
      id: "logout-and-read",
      title: "Reading the session in a Server Component and logging out",
      level: "intermediate",
      language: "tsx",
      filename: "app/dashboard/user-menu.tsx",
      code: `import { cookies } from 'next/headers'
import { decrypt, deleteSession } from '@/app/lib/session'
import { redirect } from 'next/navigation'

async function logout() {
  'use server'
  await deleteSession()
  redirect('/login')
}

// Render this inside <Suspense> so the rest of the page can prerender/stream
export async function UserMenu() {
  const session = await decrypt((await cookies()).get('session')?.value)
  if (!session) return <a href="/login">Sign in</a>
  return (
    <form action={logout}>
      <span>Signed in as {session.userId}</span>
      <button>Log out</button>
    </form>
  )
}`,
      explanation: "The Server Component only reads the cookie; writing happens in the `logout` action, where headers can still be set. Because reading cookies is request data, placing `UserMenu` inside a `<Suspense>` boundary keeps the rest of the layout in the static shell.",
    },
    {
      id: "model-signed-token",
      title: "Why signed sessions can't be tampered with (toy model)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Toy model of a signed, stateless session token (NOT real cryptography).
const SECRET = "server-only-secret";

function toyHmac(text) {
  let h = 5381;
  for (const ch of SECRET + "." + text) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  return h.toString(16);
}

function sign(payload) {
  const body = JSON.stringify(payload);
  return body + "." + toyHmac(body);
}

function verify(token, now) {
  const i = token.lastIndexOf(".");
  const body = token.slice(0, i);
  const sig = token.slice(i + 1);
  if (toyHmac(body) !== sig) return { ok: false, reason: "bad signature" };
  const payload = JSON.parse(body);
  if (now >= payload.exp) return { ok: false, reason: "expired" };
  return { ok: true, userId: payload.userId, role: payload.role };
}

const token = sign({ userId: "u_1", role: "user", exp: 1000 });
console.log(verify(token, 500));

// An attacker edits the cookie to become admin but cannot recompute the signature
const tampered = token.replace('"role":"user"', '"role":"admin"');
console.log(verify(tampered, 500));
console.log(verify(token, 1000));`,
      expectedOutput: `{ ok: true, userId: 'u_1', role: 'user' }
{ ok: false, reason: 'bad signature' }
{ ok: false, reason: 'expired' }`,
      explanation: "The server signs the payload with a secret only it knows. Anyone can *read* this token (it is only signed, not encrypted), but changing a single byte invalidates the signature. Expiry is enforced from the payload itself, with no database. Real apps use HMAC-SHA256 or asymmetric signatures via `jose`, and encrypt the token too if it contains anything sensitive.",
    },
    {
      id: "db-session-refresh",
      title: "Real-world: database sessions with sliding refresh and revocation",
      level: "real-world",
      language: "typescript",
      filename: "app/lib/db-session.ts",
      code: `import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { randomBytes, createHash } from 'node:crypto'
import { db } from '@/lib/db'

const DAY = 24 * 60 * 60 * 1000
const hash = (id: string) => createHash('sha256').update(id).digest('hex')

export async function createDbSession(userId: string) {
  const id = randomBytes(32).toString('base64url')        // high-entropy id
  const expiresAt = new Date(Date.now() + 30 * DAY)
  await db.session.create({ data: { idHash: hash(id), userId, expiresAt } }) // store a hash only
  ;(await cookies()).set('__Host-session', id, {
    httpOnly: true, secure: true, sameSite: 'lax', path: '/', expires: expiresAt,
  })
}

// Deduplicated per request: many components can call it, one DB query runs
export const getDbSession = cache(async () => {
  const id = (await cookies()).get('__Host-session')?.value
  if (!id) return null
  const session = await db.session.findUnique({ where: { idHash: hash(id) } })
  if (!session || session.expiresAt < new Date()) return null
  return session
})

// Call from a Server Action or Route Handler (cookies can be written there)
export async function touchSession() {
  const session = await getDbSession()
  if (!session) return
  if (session.expiresAt.getTime() - Date.now() < 15 * DAY) {
    const expiresAt = new Date(Date.now() + 30 * DAY)
    await db.session.update({ where: { id: session.id }, data: { expiresAt } })
  }
}

export async function revokeAllSessions(userId: string) {
  await db.session.deleteMany({ where: { userId } }) // "log out everywhere"
}`,
      explanation: "The cookie holds only a random id; the database stores its hash, so a database leak doesn't hand out valid cookies. `React.cache` deduplicates the lookup within one render. Sliding refresh only writes when the session is in the second half of its life, and revocation is a simple delete. The `__Host-` prefix forces `Secure`, `Path=/` and no `Domain`.",
    },
  ],

  internals: `### What cookies() really is

\`cookies()\` reads from the request store that Next.js creates per request (backed by \`AsyncLocalStorage\`), which is why it works anywhere in the server call tree without passing the request around, and why it can't be called inside \`'use cache'\` scopes (cached results must not depend on a specific request). Reading it marks the render as request-dependent.

Writes go into a mutable "response cookies" store that is only available in Server Actions and Route Handlers. When the action finishes, Next.js serialises the store into \`Set-Cookie\` headers on the action response and, because a cookie changed, re-renders the current route so Server Components see the new value in the same roundtrip.

### Signed vs encrypted tokens

A JWS (signed JWT) is \`base64url(header).base64url(payload).signature\`: readable by anyone, unforgeable without the key. A JWE encrypts the payload as well. With HMAC (HS256) the same secret signs and verifies; with RS256/EdDSA a private key signs and public keys verify, which lets other services verify tokens without being able to mint them. Always pin the allowed algorithms when verifying.`,

  mistakes: [
    {
      title: "Setting cookies in a Server Component",
      explanation: "During rendering the response may already be streaming, so headers can't change. Next.js does not support `cookies().set` while rendering a Server Component. Move the write to a Server Action, Route Handler or Proxy.",
      wrong: { language: "tsx", code: `export default async function Page() {\n  (await cookies()).set('visited', '1') // not supported during render\n  return <h1>Hi</h1>\n}` },
      right: { language: "typescript", code: `'use server'\nexport async function markVisited() {\n  (await cookies()).set('visited', '1', { path: '/' })\n}` },
    },
    {
      title: "Session cookie without HttpOnly/Secure",
      explanation: "A session cookie readable by JavaScript can be stolen by any XSS bug; one sent over HTTP can be sniffed. Always set `httpOnly: true` and `secure: true` (in production) and a `sameSite` policy.",
      wrong: { language: "typescript", code: `store.set('session', token)` },
      right: { language: "typescript", code: `store.set('session', token, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', expires })` },
    },
    {
      title: "Synchronous cookies() from older tutorials",
      explanation: "Next.js 15 made `cookies()` async with a temporary sync fallback; Next.js 16 removed the fallback. Code like `cookies().get('x')` must become `(await cookies()).get('x')`. The `next-async-request-api` codemod migrates it.",
      wrong: { language: "typescript", code: `const token = cookies().get('session')?.value` },
      right: { language: "typescript", code: `const token = (await cookies()).get('session')?.value` },
    },
    {
      title: "Revealing which emails are registered",
      explanation: "Different messages for 'no such user' and 'wrong password' let attackers enumerate accounts. Use one generic message and the same code path timing where possible.",
    },
  ],

  bestPractices: [
    "Use a maintained auth library for OAuth, passkeys and MFA unless you have strong reasons to build it yourself; understand what it stores in cookies.",
    "Session cookies: `HttpOnly`, `Secure`, `SameSite=Lax` (or `Strict`), `Path=/`, an explicit expiry, and ideally the `__Host-` prefix.",
    "Hash passwords with bcrypt/scrypt/Argon2id, rate-limit login and sign-up, and return generic error messages.",
    "Keep secrets (`SESSION_SECRET`, database URLs) in server-only environment variables and mark session modules with `import 'server-only'`.",
    "Pair sliding expiration with an absolute maximum lifetime and rotate the session id on login and privilege change.",
    "Prefer database sessions (or short-lived tokens plus refresh) when you need instant revocation.",
    "Verify the session in the Data Access Layer for every data access, not only in Proxy or layouts.",
  ],

  interview: [
    {
      question: "Stateless JWT sessions or database sessions: how do you choose?",
      answer: "Stateless tokens are cheap to verify (no I/O, works in Proxy) and scale easily, but can't be revoked individually before expiry and carry stale claims until refreshed. Database sessions need a lookup per verification but support instant revocation, device management and auditing. A common compromise is short-lived signed tokens plus a revocable, database-backed refresh session.",
      level: "advanced",
    },
    {
      question: "Why can a Server Action set cookies but a Server Component cannot?",
      answer: "Cookies are set with `Set-Cookie` response headers. A Server Component renders as part of a streamed response whose headers may already be sent. Server Actions and Route Handlers control their own response, so Next.js can attach the headers; an action that changes cookies also re-renders the page in the same response.",
      level: "intermediate",
    },
    {
      question: "How does a Next.js app defend against CSRF?",
      answer: "SameSite=Lax/Strict session cookies aren't sent on cross-site POSTs; Server Actions are POST-only and Next.js rejects requests whose Origin doesn't match the Host (configurable via allowedOrigins). Route Handlers that mutate with cookie auth need their own Origin check or CSRF token, and GET must never mutate.",
      level: "advanced",
    },
    {
      question: "What changed about cookies() in Next.js 15 and 16?",
      answer: "In v15 `cookies()` (along with `headers()`, `draftMode()`, `params` and `searchParams`) became async, with temporary synchronous compatibility and warnings. In v16 synchronous access was removed, so code must `await cookies()`.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cookie-parse-serialize",
      title: "Parse a Cookie header and serialise Set-Cookie",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement two functions.

**\`parseCookies(header)\`** takes a \`Cookie\` request header such as \`"theme=dark; session=abc%3D%3D"\` and returns an object of name → **decoded** value (\`decodeURIComponent\`). Trim whitespace around pairs, split each pair at the **first** \`=\`, skip pairs without \`=\` or with an empty name, and keep the **first** occurrence of a duplicated name. An empty or missing header returns \`{}\`.

**\`serializeCookie(name, value, options = {})\`** returns a \`Set-Cookie\` value: \`name=encodeURIComponent(value)\` followed by attributes in this order, each preceded by \`"; "\`, only when set:
\`Max-Age=<maxAge>\`, \`Path=<path>\`, \`HttpOnly\`, \`Secure\`, \`SameSite=<Lax|Strict|None>\` (capitalise the option \`lax\`/\`strict\`/\`none\`).
If \`sameSite\` is \`"none\"\`, \`Secure\` must be included even if \`secure\` was not set.`,
      requirements: ["Split on the first '=' only", "Values are URI-decoded/encoded", "Attribute order is fixed", "SameSite=None forces Secure"],
      input: `serializeCookie("session", "a b", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 3600 })`,
      expectedOutput: `"session=a%20b; Max-Age=3600; Path=/; HttpOnly; Secure; SameSite=Lax"`,
      starter: `function parseCookies(header) {
  return {};
}

function serializeCookie(name, value, options = {}) {
  return name + "=" + value;
}
`,
      hints: [
        "For parsing: `header.split(';')`, then `pair.indexOf('=')` to split on the first equals sign.",
        "For serialising: push attribute strings into an array and `join('; ')`.",
        "Capitalise with `s[0].toUpperCase() + s.slice(1)` and compute `secure = options.secure || options.sameSite === 'none'`.",
      ],
      tests: [
        { description: "parses and decodes", call: `parseCookies("theme=dark; session=abc%3D%3D")`, expected: { theme: "dark", session: "abc==" } },
        { description: "empty header", call: `[parseCookies(""), parseCookies(undefined)]`, expected: [{}, {}] },
        { description: "full serialisation", call: `serializeCookie("session", "a b", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 3600 })`, expected: "session=a%20b; Max-Age=3600; Path=/; HttpOnly; Secure; SameSite=Lax" },
        { description: "no options", call: `serializeCookie("theme", "dark")`, expected: "theme=dark" },
        { description: "first '=' only, duplicates keep first, junk skipped", call: `parseCookies(" token=a=b ; token=zzz; junk; =x ;lang=en")`, expected: { token: "a=b", lang: "en" }, hidden: true },
        { description: "SameSite=None forces Secure", call: `serializeCookie("x", "1", { sameSite: "none" })`, expected: "x=1; Secure; SameSite=None", hidden: true },
        { description: "maxAge 0 is still emitted (used for deletion)", call: `serializeCookie("x", "", { maxAge: 0, path: "/" })`, expected: "x=; Max-Age=0; Path=/", hidden: true },
      ],
      solution: `function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const pair = part.trim();
    const i = pair.indexOf("=");
    if (i <= 0) continue; // no '=' or empty name
    const name = pair.slice(0, i).trim();
    if (name in out) continue;
    out[name] = decodeURIComponent(pair.slice(i + 1).trim());
  }
  return out;
}

function serializeCookie(name, value, options = {}) {
  const parts = [name + "=" + encodeURIComponent(value)];
  if (options.maxAge !== undefined) parts.push("Max-Age=" + options.maxAge);
  if (options.path) parts.push("Path=" + options.path);
  if (options.httpOnly) parts.push("HttpOnly");
  if (options.secure || options.sameSite === "none") parts.push("Secure");
  if (options.sameSite) {
    const s = options.sameSite;
    parts.push("SameSite=" + s[0].toUpperCase() + s.slice(1));
  }
  return parts.join("; ");
}`,
      explanation: "This is what `request.cookies` and `cookies().set()` do for you. Cookie values may contain `=` (base64 tokens often end with it), so only the first `=` separates name and value. `Max-Age=0` is how a cookie is deleted, so it must be emitted even though `0` is falsy. Browsers reject `SameSite=None` cookies without `Secure`, so the serializer enforces it.",
    },
    {
      kind: "code",
      id: "sliding-session",
      title: "Sliding session refresh with an absolute limit",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`refreshSession(session, now, policy)\`.
- \`session\`: \`{ userId, issuedAt, expiresAt }\` (numbers, ms) or \`null\`
- \`policy\`: \`{ ttl, refreshWindow, absoluteMax }\`

Return:
1. \`{ status: "missing" }\` when \`session\` is null.
2. \`{ status: "expired" }\` when \`now >= expiresAt\` **or** \`now - issuedAt >= absoluteMax\`.
3. \`{ status: "refreshed", session: { ...session, expiresAt: newExpiry } }\` when \`expiresAt - now <= refreshWindow\`, where \`newExpiry = Math.min(now + ttl, issuedAt + absoluteMax)\`.
4. Otherwise \`{ status: "valid", session }\` (unchanged).`,
      requirements: ["Absolute lifetime can never be exceeded", "Only refresh inside the window", "Do not mutate the input session"],
      input: "refreshSession({ userId: 'u1', issuedAt: 0, expiresAt: 100 }, 90, { ttl: 100, refreshWindow: 20, absoluteMax: 1000 })",
      expectedOutput: "{ status: 'refreshed', session: { userId: 'u1', issuedAt: 0, expiresAt: 190 } }",
      starter: `function refreshSession(session, now, policy) {
  if (!session) return { status: "missing" };
  return { status: "valid", session };
}
`,
      hints: [
        "Check expiry conditions before refresh conditions.",
        "Build the new object with spread syntax so the input is not mutated.",
      ],
      tests: [
        { description: "refreshes near expiry", call: `refreshSession({ userId: "u1", issuedAt: 0, expiresAt: 100 }, 90, { ttl: 100, refreshWindow: 20, absoluteMax: 1000 })`, expected: { status: "refreshed", session: { userId: "u1", issuedAt: 0, expiresAt: 190 } } },
        { description: "valid outside the window", call: `refreshSession({ userId: "u1", issuedAt: 0, expiresAt: 100 }, 50, { ttl: 100, refreshWindow: 20, absoluteMax: 1000 })`, expected: { status: "valid", session: { userId: "u1", issuedAt: 0, expiresAt: 100 } } },
        { description: "expired", call: `refreshSession({ userId: "u1", issuedAt: 0, expiresAt: 100 }, 100, { ttl: 100, refreshWindow: 20, absoluteMax: 1000 })`, expected: { status: "expired" } },
        { description: "missing", call: `refreshSession(null, 5, { ttl: 1, refreshWindow: 1, absoluteMax: 1 })`, expected: { status: "missing" } },
        { description: "refresh capped by absoluteMax", call: `refreshSession({ userId: "u1", issuedAt: 0, expiresAt: 960 }, 950, { ttl: 100, refreshWindow: 20, absoluteMax: 1000 }).session.expiresAt`, expected: 1000, hidden: true },
        { description: "absolute lifetime reached", call: `refreshSession({ userId: "u1", issuedAt: 0, expiresAt: 2000 }, 1000, { ttl: 100, refreshWindow: 20, absoluteMax: 1000 })`, expected: { status: "expired" }, hidden: true },
        { description: "input is not mutated", call: `(() => { const s = { userId: "u1", issuedAt: 0, expiresAt: 100 }; refreshSession(s, 95, { ttl: 100, refreshWindow: 20, absoluteMax: 1000 }); return s.expiresAt; })()`, expected: 100, hidden: true },
      ],
      solution: `function refreshSession(session, now, policy) {
  if (!session) return { status: "missing" };
  if (now >= session.expiresAt || now - session.issuedAt >= policy.absoluteMax) {
    return { status: "expired" };
  }
  if (session.expiresAt - now <= policy.refreshWindow) {
    const expiresAt = Math.min(now + policy.ttl, session.issuedAt + policy.absoluteMax);
    return { status: "refreshed", session: { ...session, expiresAt } };
  }
  return { status: "valid", session };
}`,
      explanation: "Only refreshing inside a window avoids writing a cookie (and a database row) on every request. The absolute cap guarantees that even a constantly used stolen cookie eventually dies, forcing re-authentication. In Next.js the `refreshed` branch would run in a Server Action or Route Handler (or Proxy), where a new `Set-Cookie` can be sent.",
    },
  ],

  quiz: [
    {
      id: "q-auth-set-where",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Where can you call `(await cookies()).set(...)`? (Select all that apply)",
      options: ["Server Action", "Route Handler", "Server Component during render", "Client Component"],
      answers: [0, 1],
      optionNotes: [null, null, "Rendering can't modify response headers; reading only.", "`next/headers` is server-only; client code would use `document.cookie` (not for HttpOnly cookies)."],
      explanation: "Cookies can be written where Next.js controls the response headers: Server Functions and Route Handlers (and Proxy via `response.cookies`).",
    },
    {
      id: "q-auth-httponly",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does the `HttpOnly` attribute prevent?",
      options: ["Sending the cookie over HTTP", "JavaScript reading the cookie via `document.cookie`", "Cross-site requests including the cookie", "The cookie expiring"],
      answer: 1,
      optionNotes: ["That's `Secure`.", null, "That's `SameSite`.", "Expiry is controlled by `Expires`/`Max-Age`."],
      explanation: "`HttpOnly` hides the cookie from client-side scripts, limiting the damage of XSS.",
    },
    {
      id: "q-auth-sync",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "After upgrading to Next.js 16 this line breaks. Why?",
      code: { language: "typescript", code: "const theme = cookies().get('theme')?.value" },
      options: ["`cookies` moved to `next/navigation`", "`cookies()` returns a Promise and must be awaited", "Cookies can no longer be read in Server Components", "`get` was renamed to `read`"],
      answer: 1,
      optionNotes: ["It is still imported from `next/headers`.", null, "Reading is still supported.", "The method is still `get`."],
      explanation: "v15 made request APIs async with a sync fallback; v16 removed the fallback. Use `(await cookies()).get('theme')`.",
    },
    {
      id: "q-auth-revoke",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Security requires 'log out of all devices' to take effect immediately. Which session design fits?",
      options: ["Long-lived stateless JWT in a cookie", "Database sessions (or a revocation list checked on each request)", "Storing the user id in `localStorage`", "A non-HttpOnly cookie with the role"],
      answer: 1,
      optionNotes: ["A stateless token stays valid until it expires.", null, "localStorage is readable by any script and isn't sent automatically.", "Readable by scripts and trivially forged if unsigned."],
      explanation: "Revocation requires server-side state checked on each request; database sessions provide it by deleting rows.",
    },
    {
      id: "q-auth-samesite",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A cookie with `SameSite=None` must also have the `Secure` attribute, or browsers reject it.",
      answer: true,
      explanation: "Modern browsers require `Secure` for `SameSite=None` cookies.",
    },
    {
      id: "q-auth-enum",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Returning 'No account with that email' vs 'Wrong password' enables account ______. (one word)",
      accepted: ["enumeration"],
      explanation: "Different messages reveal which emails are registered; use one generic message.",
    },
  ],

  recap: [
    "Authentication = verify credentials on the server, then remember the result in a session carried by a cookie.",
    "`cookies()` is async (sync access removed in v16): read in Server Components, read/write in Server Actions and Route Handlers.",
    "Session cookies need HttpOnly, Secure, SameSite, Path and an explicit expiry; keep them small.",
    "Stateless signed/encrypted tokens are cheap to verify but hard to revoke; database sessions are revocable but cost a lookup.",
    "Use sliding refresh with an absolute maximum lifetime and rotate ids on login.",
    "Hash passwords with slow algorithms, rate-limit, and use generic login errors.",
    "Server Actions get an Origin/Host check; cookie-authenticated Route Handlers need their own CSRF defence.",
  ],

  flashcards: [
    { id: "fc-auth-cookies", kind: "syntax", front: "Set a secure session cookie in a Server Action", back: "`(await cookies()).set('session', token, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', expires })`" },
    { id: "fc-auth-stateless", kind: "concept", front: "Main drawback of stateless sessions?", back: "They can't be revoked before expiry without extra server-side state." },
    { id: "fc-auth-samesite", kind: "definition", front: "SameSite=Lax", back: "Cookie is sent on same-site requests and top-level GET navigations, but not on cross-site POSTs or subresource requests: a CSRF defence." },
    { id: "fc-auth-render", kind: "mistake", front: "Why can't a Server Component set a cookie?", back: "Rendering may already be streaming the response, so `Set-Cookie` headers can no longer be added." },
    { id: "fc-auth-maxage0", kind: "concept", front: "How is a cookie deleted over HTTP?", back: "By sending it again with `Max-Age=0` (or a past `Expires`); `cookies().delete(name)` does this." },
  ],

  references: [
    { label: "Next.js: Authentication guide", url: "https://nextjs.org/docs/app/guides/authentication" },
    { label: "Next.js: cookies", url: "https://nextjs.org/docs/app/api-reference/functions/cookies" },
    { label: "MDN: Using HTTP cookies", url: "https://developer.mozilla.org/docs/Web/HTTP/Guides/Cookies" },
    { label: "OWASP: Session Management Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html" },
  ],
};

export default authenticationSessionsCookies;
