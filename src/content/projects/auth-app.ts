import type { Project } from "@/types/content";

const authApp: Project = {
  slug: "auth-app",
  title: "Authentication Application",
  difficulty: "hard",
  tier: "intermediate",
  summary:
    "Build a secure email/password authentication system with an Express + PostgreSQL API and a React client: hashed passwords, session cookies, email verification, password reset, rate limiting and role-based access.",
  description: `Authentication is the part of an app where small mistakes become security incidents. In this project you build a complete auth system end to end: sign-up, email verification, login, logout, "forgot password", protected routes and an admin-only area.

The backend is an **Express API** with **PostgreSQL**; the frontend is a **React** (Vite) single-page app. You will use **server-side sessions stored in Postgres** delivered via an \`HttpOnly\`, \`SameSite\` cookie — the most robust default for a browser app — and you will understand *why* that beats storing a JWT in \`localStorage\`.

Email is sent to **Mailpit**, a local SMTP server with a web inbox, so verification and reset links work without any paid email service.

> [!WARNING]
> This is a learning project. In production, prefer a well-reviewed library or provider for auth. Building it once yourself is how you learn to evaluate those libraries.`,
  technologies: ["Node.js", "Express", "PostgreSQL", "argon2", "Zod", "React (Vite)", "TypeScript", "Docker Compose", "Mailpit", "Vitest", "Supertest", "Playwright"],
  courses: ["nodejs", "express", "postgresql", "rest-apis", "react", "typescript"],
  objectives: [
    "Hash and verify passwords correctly with a slow, salted algorithm (argon2id)",
    "Implement server-side sessions with secure cookie attributes and session rotation",
    "Design single-use, expiring tokens for email verification and password reset",
    "Defend against brute force, user enumeration, CSRF and session fixation",
    "Implement role-based authorization as Express middleware",
    "Build protected routes and an auth context in React",
    "Test security behaviour with integration tests, not just happy paths",
  ],
  features: [
    "Sign-up with email + password (strength rules, duplicate-email handling)",
    "Email verification link sent via SMTP to Mailpit; unverified users cannot log in",
    "Login/logout with a session cookie (`HttpOnly`, `Secure` in prod, `SameSite=Lax`)",
    "Forgot password / reset password with single-use tokens that expire after 30 minutes",
    "\"Log out of all devices\" which revokes every session for the user",
    "Rate limiting on login and reset endpoints, and generic error messages to prevent account enumeration",
    "Role-based access: `user` and `admin`; admin page lists users",
    "React client with an auth context, protected routes and a profile page",
  ],
  steps: [
    {
      title: "Set up the monorepo, Postgres and Mailpit",
      detail: `Use two folders, \`api/\` and \`web/\`, and a \`docker-compose.yml\` for infrastructure only (run Node locally for fast reloads).

\`\`\`yaml
services:
  db:
    image: postgres:16
    environment: { POSTGRES_PASSWORD: dev, POSTGRES_DB: auth }
    ports: ["5432:5432"]
  mail:
    image: axllent/mailpit
    ports: ["1025:1025", "8025:8025"]   # SMTP, web inbox
\`\`\`

Load config from environment variables and validate them at startup with Zod — crash immediately if \`DATABASE_URL\` or \`SESSION_SECRET\` is missing rather than failing on the first request.`,
    },
    {
      title: "Design the schema and migrations",
      detail: `\`\`\`sql
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email citext UNIQUE NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  email_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sessions (
  id text PRIMARY KEY,                 -- hash of the random session id
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  user_agent text
);
CREATE TABLE auth_tokens (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('verify_email','reset_password')),
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
\`\`\`

Use \`citext\` (\`CREATE EXTENSION citext\`) so \`Ana@x.com\` and \`ana@x.com\` are the same user. Store **hashes** of session ids and tokens: if the database leaks, the raw tokens are still unusable. Use a migration tool (\`node-pg-migrate\`) rather than hand-run SQL.`,
    },
    {
      title: "Implement sign-up and password hashing",
      detail: `Validate the body with Zod (email format, password ≥ 12 chars). Hash with **argon2id** — never SHA-256 or MD5, which are fast and therefore easy to brute-force.

\`\`\`ts
import argon2 from "argon2";
const hash = await argon2.hash(password, { type: argon2.argon2id });
const ok = await argon2.verify(user.password_hash, attempt);
\`\`\`

For a duplicate email, return the **same response** as a successful sign-up ("Check your inbox") and email the existing user instead. Returning "email already registered" lets attackers discover who has an account.`,
    },
    {
      title: "Create single-use tokens and send email",
      detail: `Generate tokens with a CSPRNG, store only the SHA-256 hash, and email the raw token in a link.

\`\`\`ts
import { randomBytes, createHash } from "node:crypto";
const raw = randomBytes(32).toString("base64url");
const tokenHash = createHash("sha256").update(raw).digest("hex");
await db.query(
  "INSERT INTO auth_tokens (token_hash, user_id, purpose, expires_at) VALUES ($1,$2,$3, now() + interval '30 minutes')",
  [tokenHash, userId, "verify_email"],
);
await mailer.sendMail({ to: email, subject: "Verify your email", text: \`\${APP_URL}/verify?token=\${raw}\` });
\`\`\`

Consuming a token must be **atomic**: \`UPDATE auth_tokens SET used_at = now() WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now() RETURNING user_id\`. If no row comes back, the token is invalid, used or expired — one query, no race condition. Use \`nodemailer\` pointed at \`localhost:1025\` and open \`http://localhost:8025\` to read the mail.`,
    },
    {
      title: "Implement login, sessions and logout",
      detail: `On login: look up the user, verify the password (run a dummy \`argon2.verify\` when the user does not exist so response time does not reveal it), reject unverified emails, then **create a new session** — never reuse an existing id (prevents session fixation).

\`\`\`ts
res.cookie("sid", rawSessionId, {
  httpOnly: true,                 // JS cannot read it → XSS cannot steal it
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",                // blocks most cross-site POSTs (CSRF)
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/",
});
\`\`\`

An \`authenticate\` middleware hashes the cookie value, loads the session joined to the user, checks \`expires_at\`, and sets \`req.user\`. Logout deletes the session row and clears the cookie. "Log out everywhere" deletes all sessions for \`req.user.id\`. Password reset must also delete all sessions.`,
    },
    {
      title: "Add authorization, rate limiting and CSRF protection",
      detail: `\`\`\`ts
export const requireRole = (role: "admin" | "user") =>
  (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: "unauthenticated" });
    if (role === "admin" && req.user.role !== "admin") return res.status(403).json({ error: "forbidden" });
    next();
  };
\`\`\`

- **401 vs 403:** 401 means "who are you?", 403 means "I know who you are, and no".
- Use \`express-rate-limit\` on \`/auth/login\` (e.g. 5 attempts per 15 minutes per IP+email) and \`/auth/forgot-password\`.
- \`SameSite=Lax\` plus requiring \`Content-Type: application/json\` on state-changing routes blocks classic form-based CSRF. Also check the \`Origin\` header against an allow-list.
- Add \`helmet\` for security headers and configure CORS with \`credentials: true\` and an explicit origin (never \`*\` with credentials).`,
    },
    {
      title: "Build the React client",
      detail: `Create an \`AuthProvider\` that calls \`GET /auth/me\` on load and exposes \`{ user, status, login, logout }\`. All requests use \`fetch(url, { credentials: "include" })\` so the cookie is sent.

\`\`\`tsx
function ProtectedRoute({ role, children }: { role?: "admin"; children: ReactNode }) {
  const { user, status } = useAuth();
  if (status === "loading") return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) return <p>You do not have access to this page.</p>;
  return children;
}
\`\`\`

Remember the client-side check is **UX only** — the API's middleware is the real security boundary. Pages: Sign up, Check your email, Verify, Login, Forgot password, Reset password, Profile (with "log out everywhere"), Admin users.`,
    },
    {
      title: "Write security-focused tests",
      detail: `Spin up a separate test database (\`auth_test\`) and truncate tables between tests. Use Supertest's \`agent\` to keep cookies across requests.

\`\`\`ts
const agent = request.agent(app);
await agent.post("/auth/login").send({ email, password }).expect(200);
await agent.get("/auth/me").expect(200);
await agent.post("/auth/logout").expect(204);
await agent.get("/auth/me").expect(401);
\`\`\`

To read verification emails in tests, inject a fake mailer that records messages instead of using SMTP.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
auth-app/
├── docker-compose.yml          # postgres + mailpit
├── api/
│   ├── src/
│   │   ├── app.ts              # express app (exported for tests)
│   │   ├── server.ts           # app.listen
│   │   ├── config.ts           # zod-validated env
│   │   ├── db.ts               # pg Pool
│   │   ├── auth/               # routes, service, tokens, sessions, middleware
│   │   ├── users/              # admin routes
│   │   └── mail.ts             # nodemailer transport (Mailpit in dev)
│   ├── migrations/
│   └── test/
└── web/                        # Vite + React + TS
    └── src/ (auth/, pages/, api.ts)
\`\`\`

### Commands

\`\`\`bash
docker compose up -d
cd api && npm init -y
npm install express pg argon2 zod helmet cors cookie-parser express-rate-limit nodemailer
npm install -D typescript tsx vitest supertest @types/express @types/node node-pg-migrate
cd ../web && npm create vite@latest . -- --template react-ts && npm install react-router-dom
\`\`\`

### Libraries

- **argon2** — memory-hard password hashing (OWASP's first recommendation).
- **pg** — plain SQL with parameterised queries; you see exactly what runs.
- **express-rate-limit, helmet, cors** — standard hardening middleware.
- **nodemailer + Mailpit** — real SMTP flow locally with no paid provider.
- **Supertest** — HTTP-level integration tests against the Express app without opening a port.`,
  acceptanceCriteria: [
    "Passwords are stored only as argon2id hashes; session ids and email tokens are stored only as SHA-256 hashes",
    "An unverified account cannot log in; the verification link works once and fails after use or after 30 minutes",
    "The session cookie is `HttpOnly` and `SameSite=Lax` (and `Secure` when `NODE_ENV=production`)",
    "Sign-up with an existing email and forgot-password for an unknown email return the same response as the success case",
    "The 6th failed login within 15 minutes returns HTTP 429",
    "A password reset invalidates all existing sessions for that user",
    "`GET /admin/users` returns 401 without a session and 403 for a non-admin user",
    "Refreshing the React app on a protected page keeps the user logged in; logging out redirects to /login",
  ],
  testing: [
    "Unit: token generation/hashing helpers and Zod schemas (weak password, malformed email)",
    "Integration (Supertest + test Postgres): full sign-up → verify → login → me → logout flow",
    "Integration: reused/expired tokens rejected, reset revokes sessions, enumeration-safe responses, 429 after limit",
    "Integration: authorization matrix for every protected route (anonymous, user, admin)",
    "E2E (Playwright): sign up, read the link from the Mailpit API (`GET http://localhost:8025/api/v1/messages`), verify, log in, visit protected page",
  ],
  architecture: `A classic browser → API → database architecture with stateful sessions.

\`\`\`text
 React SPA (web/)  ── fetch, credentials: "include" ──▶  Express API (api/)
   AuthProvider                                           helmet → cors → json → cookieParser
   ProtectedRoute                                         rateLimit (auth routes)
                                                          authenticate (cookie → session → req.user)
                                                          requireRole('admin')
                                                              │
                                     ┌────────────────────────┼────────────────────┐
                                     ▼                        ▼                    ▼
                               PostgreSQL               auth service          nodemailer
                     users / sessions / auth_tokens   (hash, tokens)       → Mailpit :1025
\`\`\`

| Layer | Responsibility |
|---|---|
| Routes | Parse + validate input, call service, map errors to status codes |
| Auth service | Sign-up, verify, login, reset — all business rules |
| Session store | Create/rotate/revoke sessions in Postgres |
| Middleware | \`authenticate\`, \`requireRole\`, rate limits |

**Why sessions over JWT here:** a browser-only client, instant revocation ("log out everywhere"), and no token stored where JavaScript can read it.`,
  challenges: [
    "Add TOTP two-factor authentication (`otplib`) with recovery codes",
    "Add \"Sign in with GitHub\" using OAuth 2.0 Authorization Code + PKCE",
    "Implement account lockout with exponential backoff and an unlock email",
    "Add a sessions page listing active devices with the ability to revoke each one",
    "Move sessions to Redis with TTLs and compare the trade-offs with Postgres",
    "Add passkey (WebAuthn) login with `@simplewebauthn/server`",
  ],
  estimatedHours: 35,
};

export default authApp;
