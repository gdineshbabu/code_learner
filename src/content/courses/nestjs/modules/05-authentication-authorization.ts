import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Authentication with Passport and JWT                             */
/* -------------------------------------------------------------------------- */

const passportJwt: Lesson = {
  slug: "passport-jwt-authentication",
  title: "Authentication with Passport, JWT and Refresh Tokens",
  level: "intermediate",
  minutes: 50,
  summary: "Authenticate users with hashed passwords, issue and verify JWT access tokens, rotate refresh tokens safely, and wire it all into Nest with Passport strategies or a plain guard.",
  objectives: [
    "Hash and verify passwords with argon2 (or bcrypt)",
    "Explain the structure of a JWT and what signature verification proves",
    "Implement local and JWT strategies with `@nestjs/passport`, and the equivalent without Passport",
    "Design access + refresh token flows with rotation and reuse detection",
    "Make authentication global with a `@Public()` opt-out",
  ],
  keyConcepts: ["Authentication vs authorization", "Password hashing", "JWT (header.payload.signature)", "Claims (sub, exp, iat)", "Passport strategy", "AuthGuard", "Access token", "Refresh token rotation", "@Public"],

  what: `**Authentication** answers *who are you?* In a typical API:

1. The user logs in with email and password. The server verifies the password against a **hash** stored in the database.
2. The server issues a short-lived **access token**, usually a **JWT** (JSON Web Token): \`base64url(header).base64url(payload).base64url(signature)\`. The payload holds **claims** such as \`sub\` (user id), \`role\`, \`iat\` (issued at) and \`exp\` (expiry).
3. The client sends \`Authorization: Bearer <token>\` on each request; a **guard** verifies the signature and expiry and attaches the user to \`request.user\`.
4. A longer-lived **refresh token** obtains new access tokens without re-entering the password.

**Passport** is a popular Node authentication library built around **strategies** (local, JWT, OAuth, SAML...). \`@nestjs/passport\` wraps strategies as injectable providers and exposes \`AuthGuard('jwt')\`. \`@nestjs/jwt\` provides \`JwtService\` for signing and verifying tokens.`,

  why: `Authentication protects every other feature. Common failures in production are not exotic cryptography attacks but mundane mistakes:

- Storing passwords with a fast hash (SHA-256) or, worse, in plain text, so a database leak exposes every password.
- Long-lived access tokens that cannot be revoked; a stolen token works for weeks.
- Accepting unsigned tokens (\`alg: none\`) or not checking expiry.
- Refresh tokens stored in \`localStorage\` and never rotated.

A well-designed flow (slow password hashing, short access tokens, rotating refresh tokens, revocation on reuse) limits the damage of leaks, and Nest's guards make it impossible to forget authentication on a new endpoint when the guard is global.`,

  how: `**Password hashing.** \`argon2.hash(password)\` produces a string embedding the algorithm (argon2id), parameters (memory, iterations), a random **salt** and the hash. \`argon2.verify(hash, password)\` recomputes with the same parameters. It is deliberately slow and memory-hard, so brute-forcing leaked hashes is expensive.

**JWT signing and verification.** \`jwtService.sign(payload)\` serialises header and payload, computes \`HMAC-SHA256(secret, header + '.' + payload)\` (HS256) or an RSA/ECDSA signature (RS256/ES256), and concatenates. \`verify(token)\` recomputes the signature, compares in constant time, then checks \`exp\`/\`nbf\` and optional \`iss\`/\`aud\`. A valid signature proves the token was issued by someone holding the key and has not been modified. **It does not encrypt the payload**: anyone can base64-decode and read it.

**Passport in Nest.** A strategy class extends \`PassportStrategy(Strategy, 'jwt')\`. Its constructor configures how to extract and verify credentials; its \`validate()\` return value becomes \`request.user\`. \`AuthGuard('jwt')\` runs the strategy inside a guard; failing verification throws \`UnauthorizedException\` (401).`,

  subtopics: [
    {
      title: "Login with the local strategy",
      body: `The **local strategy** reads \`username\` and \`password\` from the body (configure \`usernameField: 'email'\`) and calls your \`validate(email, password)\`. Return the user to succeed or throw \`UnauthorizedException\`. Use a **generic error** ("Invalid credentials") for both unknown email and wrong password to avoid user enumeration, and run a dummy hash verification when the user does not exist so timing does not leak it either.`,
      code: {
        language: "typescript",
        filename: "src/auth/strategies/local.strategy.ts",
        code: `@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {      // Strategy from "passport-local"
  constructor(private readonly auth: AuthService) {
    super({ usernameField: "email" });
  }

  async validate(email: string, password: string): Promise<AuthUser> {
    const user = await this.auth.validateCredentials(email, password);
    if (!user) throw new UnauthorizedException("Invalid credentials");
    return user;                                                     // -> request.user
  }
}

// auth.controller.ts
@Public()
@UseGuards(AuthGuard("local"))
@Post("login")
@HttpCode(200)
login(@CurrentUser() user: AuthUser) {
  return this.auth.issueTokens(user);
}`,
      },
    },
    {
      title: "Verifying JWTs with the jwt strategy",
      body: `The JWT strategy extracts the bearer token, verifies it with the secret or public key and passes the decoded payload to \`validate()\`. Keep \`validate()\` cheap: returning the claims avoids a database query per request. Load the full user only where needed (or check a token-version claim against a cache if you need instant revocation).`,
      code: {
        language: "typescript",
        filename: "src/auth/strategies/jwt.strategy.ts",
        code: `@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, "jwt") {   // Strategy from "passport-jwt"
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>("JWT_ACCESS_SECRET"),
      algorithms: ["HS256"],                                         // never allow "none"
      issuer: "shop-api",
      audience: "shop-web",
    });
  }

  validate(payload: { sub: string; role: Role; email: string }): AuthUser {
    return { id: payload.sub, role: payload.role, email: payload.email };
  }
}

@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {
  constructor(private readonly reflector: Reflector) { super(); }
  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()]);
    return isPublic ? true : super.canActivate(context);
  }
}`,
      },
    },
    {
      title: "Without Passport: a plain JwtService guard",
      body: `Passport adds value when you need many strategies (OAuth providers, SAML). For a single bearer-token scheme, a 20-line guard using \`JwtService.verifyAsync\` is simpler, fully typed and has no extra dependencies. Nest's official docs show both approaches. The guard in the Request Pipeline module (*Middleware vs guard for authentication*) is exactly this.`,
    },
    {
      title: "Access and refresh tokens with rotation",
      body: `- **Access token**: short-lived (5–15 minutes), sent on every request, stateless verification.
- **Refresh token**: long-lived (days), sent only to \`POST /auth/refresh\`, stored **server-side as a hash** with a \`familyId\`, ideally delivered in an \`HttpOnly; Secure; SameSite=Strict\` cookie.
- **Rotation**: every refresh returns a *new* refresh token and invalidates the old one.
- **Reuse detection**: if an already-used refresh token is presented again, someone stole it: revoke the whole family, forcing re-login.
- **Logout** deletes the stored refresh token; access tokens expire on their own shortly after.`,
      code: {
        language: "typescript",
        filename: "src/auth/auth.service.ts",
        code: `async refresh(presented: string) {
  const payload = await this.jwt.verifyAsync<RefreshPayload>(presented, { secret: this.refreshSecret });
  const stored = await this.prisma.refreshToken.findUnique({ where: { id: payload.jti } });

  if (!stored || stored.revokedAt || !(await argon2.verify(stored.tokenHash, presented))) {
    // Reuse of a rotated token: revoke the entire family
    await this.prisma.refreshToken.updateMany({ where: { familyId: payload.fam }, data: { revokedAt: new Date() } });
    throw new UnauthorizedException("Refresh token reuse detected");
  }

  await this.prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
  return this.issueTokens({ id: payload.sub, role: payload.role }, payload.fam);   // same family, new jti
}`,
      },
    },
  ],

  syntax: {
    body: "Wiring the AuthModule.",
    code: {
      language: "typescript",
      filename: "src/auth/auth.module.ts",
      code: `@Module({
  imports: [
    UsersModule,
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow("JWT_ACCESS_SECRET"),
        signOptions: { expiresIn: "15m", issuer: "shop-api", audience: "shop-web" },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    LocalStrategy,
    JwtStrategy,
    { provide: APP_GUARD, useClass: JwtAuthGuard },     // authenticate every route by default
  ],
})
export class AuthModule {}

// auth.service.ts
async issueTokens(user: AuthUser) {
  const accessToken = await this.jwt.signAsync({ sub: user.id, role: user.role, email: user.email });
  const refreshToken = await this.createRefreshToken(user);
  return { accessToken, refreshToken, expiresIn: 900 };
}`,
    },
  },

  examples: [
    {
      id: "jwt-anatomy",
      title: "Anatomy of a JWT: the payload is readable by anyone",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const b64url = (obj) => btoa(JSON.stringify(obj)).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
const decode = (part) => JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));

const header = { alg: "HS256", typ: "JWT" };
const payload = { sub: "u_42", role: "CUSTOMER", iat: 1735689600, exp: 1735690500 };
const token = b64url(header) + "." + b64url(payload) + ".signature-goes-here";

const [h, p] = token.split(".");
console.log(decode(h));
console.log(decode(p));
console.log("lifetime (min):", (payload.exp - payload.iat) / 60);`,
      expectedOutput: `{ alg: 'HS256', typ: 'JWT' }
{ sub: 'u_42', role: 'CUSTOMER', iat: 1735689600, exp: 1735690500 }
lifetime (min): 15`,
      explanation: "Header and payload are only base64url-encoded, not encrypted. Never put secrets or personal data you would not show the user into a JWT. Security comes from the **signature**: changing any character of header or payload invalidates it.",
    },
    {
      id: "sign-verify-model",
      title: "Signing and verifying (with a toy signature)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Toy keyed hash for illustration only: real JWTs use HMAC-SHA256 or RSA/ECDSA.
function toySign(data, secret) {
  let h = 2166136261;
  for (const ch of secret + "|" + data) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h.toString(16);
}
const enc = (o) => btoa(JSON.stringify(o));
const dec = (s) => JSON.parse(atob(s));

function sign(payload, secret) {
  const body = enc({ alg: "HS256", typ: "JWT" }) + "." + enc(payload);
  return body + "." + toySign(body, secret);
}
function verify(token, secret, nowSec) {
  const [h, p, sig] = token.split(".");
  if (toySign(h + "." + p, secret) !== sig) return "invalid signature";
  const payload = dec(p);
  if (payload.exp <= nowSec) return "jwt expired";
  return payload;
}

const secret = "s3cr3t";
const token = sign({ sub: "u1", role: "CUSTOMER", exp: 2000 }, secret);
console.log(verify(token, secret, 1000));
console.log(verify(token, secret, 2500));

// Tampering: change the role in the payload but keep the old signature
const [h, , sig] = token.split(".");
const forged = h + "." + enc({ sub: "u1", role: "ADMIN", exp: 2000 }) + "." + sig;
console.log(verify(forged, secret, 1000));
console.log(verify(token, "wrong-secret", 1000));`,
      expectedOutput: `{ sub: 'u1', role: 'CUSTOMER', exp: 2000 }
jwt expired
invalid signature
invalid signature`,
      explanation: "The verifier recomputes the signature over `header.payload` with its key; any modification or wrong key produces a mismatch. Expiry is checked only after the signature is trusted. `jsonwebtoken` (used by `@nestjs/jwt`) returns the same error messages: `invalid signature`, `jwt expired`.",
    },
    {
      id: "auth-service",
      title: "AuthService: register, validate credentials, issue tokens",
      level: "advanced",
      language: "typescript",
      filename: "src/auth/auth.service.ts",
      code: `import * as argon2 from "argon2";

@Injectable()
export class AuthService {
  // Precomputed hash used to equalise timing when the email does not exist
  private readonly dummyHash = "$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHQ$RdescudvJCsgt3ub+b+dWRWJTmaaJObG";

  constructor(private readonly users: UsersService, private readonly jwt: JwtService) {}

  async register(dto: RegisterDto) {
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    try {
      return await this.users.create({ email: dto.email.toLowerCase(), passwordHash, role: "CUSTOMER" });
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException("Email already registered");
      throw e;
    }
  }

  async validateCredentials(email: string, password: string): Promise<AuthUser | null> {
    const user = await this.users.findByEmail(email.toLowerCase());
    const ok = await argon2.verify(user?.passwordHash ?? this.dummyHash, password);
    if (!user || !ok) return null;
    if (argon2.needsRehash(user.passwordHash)) {
      await this.users.updatePasswordHash(user.id, await argon2.hash(password)); // upgrade parameters transparently
    }
    return { id: user.id, email: user.email, role: user.role };
  }
}`,
      explanation: "Hashing with argon2id, normalising emails, the same error and similar timing for unknown users and wrong passwords, and transparent rehashing when parameters are upgraded are the details that distinguish production authentication from tutorial code.",
    },
    {
      id: "auth-controller",
      title: "Real-world: auth endpoints with HttpOnly refresh cookie",
      level: "real-world",
      language: "typescript",
      filename: "src/auth/auth.controller.ts",
      code: `@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post("register")
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })        // brute-force protection (ms since throttler v5)
  @UseGuards(AuthGuard("local"))
  @Post("login")
  @HttpCode(200)
  async login(@CurrentUser() user: AuthUser, @Res({ passthrough: true }) res: Response) {
    const { accessToken, refreshToken } = await this.auth.issueTokens(user);
    res.cookie("rt", refreshToken, { httpOnly: true, secure: true, sameSite: "strict", path: "/auth/refresh", maxAge: 7 * 864e5 });
    return { accessToken, expiresIn: 900 };
  }

  @Public()
  @Post("refresh")
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { accessToken, refreshToken } = await this.auth.refresh(req.cookies["rt"]);
    res.cookie("rt", refreshToken, { httpOnly: true, secure: true, sameSite: "strict", path: "/auth/refresh" });
    return { accessToken, expiresIn: 900 };
  }

  @Post("logout")
  @HttpCode(204)
  async logout(@CurrentUser("id") userId: string, @Res({ passthrough: true }) res: Response) {
    await this.auth.revokeAll(userId);
    res.clearCookie("rt", { path: "/auth/refresh" });
  }
}`,
      explanation: "The access token is returned in the body (kept in memory by the SPA), while the refresh token lives in an HttpOnly cookie scoped to `/auth/refresh`, invisible to JavaScript and only sent where needed. Login is throttled. Every endpoint except register/login/refresh is protected by the global guard.",
    },
  ],

  internals: `### What \`AuthGuard('jwt')\` does

\`AuthGuard(type)\` is a mixin that creates a guard class. In \`canActivate\` it gets the request/response from the \`ExecutionContext\`, then calls \`passport.authenticate(type, options, callback)\` wrapped in a Promise. Passport looks up the registered strategy by name; \`PassportStrategy(Strategy, name)\` registered it when Nest instantiated your strategy provider (its constructor calls \`passport.use(name, strategyInstance)\`). The strategy's verify callback calls your \`validate()\`; whatever it returns is passed to \`handleRequest(err, user)\`, which throws \`UnauthorizedException\` if \`user\` is falsy and otherwise assigns \`request.user\`. Override \`handleRequest\` to customise errors.

### JWT verification details

\`jsonwebtoken.verify\`: split into three parts → decode header → reject algorithms not in the allowed list → recompute the signature with the secret/public key → constant-time compare → parse payload → check \`exp\` (with optional clock tolerance), \`nbf\`, \`aud\`, \`iss\`. Pinning \`algorithms\` prevents algorithm-confusion attacks (e.g. an attacker switching RS256 to HS256 and signing with the public key).

### Symmetric vs asymmetric keys

HS256 uses one shared secret for signing and verifying: simple, but every verifier can also mint tokens. RS256/ES256 sign with a private key and verify with a public key, so other services (or an API gateway) can verify tokens without being able to issue them; publish keys through a JWKS endpoint and include a \`kid\` header to rotate keys.`,

  mistakes: [
    {
      title: "Long-lived access tokens without revocation",
      explanation: "A 30-day access token cannot be revoked short of rotating the signing key for everyone. Keep access tokens short (5–15 min) and use rotating refresh tokens stored server-side.",
      wrong: { language: "typescript", code: `signOptions: { expiresIn: "30d" }` },
      right: { language: "typescript", code: `signOptions: { expiresIn: "15m" } // + refresh token rotation` },
    },
    {
      title: "Fast hashes for passwords",
      explanation: "SHA-256 can be computed billions of times per second on GPUs. Use argon2id (or bcrypt with cost ≥ 12) which are deliberately slow and salted.",
      wrong: { language: "typescript", code: `const hash = createHash("sha256").update(password).digest("hex");` },
      right: { language: "typescript", code: `const hash = await argon2.hash(password, { type: argon2.argon2id });` },
    },
    {
      title: "Putting sensitive data in the JWT payload",
      explanation: "The payload is base64, not encrypted. Do not include addresses, permissions lists that reveal internals, or anything secret; include the user id, role and minimal claims.",
    },
    {
      title: "Different error messages for unknown email vs wrong password",
      explanation: "\"No account with this email\" lets attackers enumerate registered users. Return the same 401 message in both cases and equalise timing.",
    },
  ],

  bestPractices: [
    "Hash passwords with argon2id (or bcrypt cost ≥ 12); rehash when parameters change.",
    "Keep access tokens short-lived; rotate refresh tokens and detect reuse.",
    "Pin `algorithms`, `issuer` and `audience` when verifying JWTs; prefer asymmetric keys when other services verify tokens.",
    "Make the JWT guard global and mark exceptions with `@Public()`.",
    "Throttle login, registration and password-reset endpoints.",
    "Store refresh tokens in HttpOnly, Secure, SameSite cookies scoped to the refresh path.",
  ],

  interview: [
    {
      question: "What does verifying a JWT signature guarantee, and what doesn't it guarantee?",
      answer: "It guarantees integrity and authenticity: the header and payload were produced by a holder of the signing key and were not modified. It does not guarantee confidentiality (the payload is readable), that the user still exists or has the same role (claims may be stale until expiry), or that the token was not stolen. Expiry, short lifetimes, refresh rotation and server-side checks address those.",
      level: "intermediate",
    },
    {
      question: "How do you log out a user when using stateless JWTs?",
      answer: "Access tokens cannot be un-issued, so keep them short-lived. Logout deletes/revokes the server-side refresh token(s) so no new access tokens can be minted. For immediate revocation, maintain a deny-list of token ids (jti) or a per-user token version in Redis checked by the guard, at the cost of a lookup per request.",
      level: "intermediate",
    },
    {
      question: "Explain refresh token rotation with reuse detection.",
      answer: "Each refresh call returns a new refresh token and invalidates the presented one; all tokens from one login share a family id. If an invalidated token is presented again, either the client or an attacker has a stolen copy, so the server revokes the whole family and forces re-authentication, limiting the window of a stolen refresh token to one use.",
      level: "advanced",
    },
    {
      question: "When would you use Passport in Nest and when a custom guard?",
      answer: "Passport is valuable with multiple or standard strategies (local, OAuth2/OIDC providers, SAML) because of its ecosystem. For a single bearer JWT scheme, a custom guard with `JwtService.verifyAsync` is simpler, typed and dependency-light. Both integrate the same way via guards and `request.user`.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "verify-token",
      title: "Verify a token: signature, algorithm, expiry, audience",
      difficulty: "medium",
      language: "javascript",
      prompt: "A helper `toySign(data, secret)` and encoders are provided in the starter. Write `verifyToken(token, secret, { now, audience })` that returns the payload or throws an `Error` with one of these messages, checked in this order:\n1. `\"jwt malformed\"` if the token does not have exactly 3 parts\n2. `\"invalid algorithm\"` if the decoded header's `alg` is not `\"HS256\"`\n3. `\"invalid signature\"` if `toySign(part0 + \".\" + part1, secret)` differs from part 2\n4. `\"jwt expired\"` if `payload.exp <= now`\n5. `\"jwt audience invalid\"` if `audience` is given and differs from `payload.aud`.",
      requirements: ["Check order exactly as listed", "Never trust payload before signature check", "Return the decoded payload on success"],
      input: `verifyToken(makeToken({ alg: "HS256" }, { sub: "u1", exp: 100 }, "k"), "k", { now: 50 })`,
      expectedOutput: `{ sub: "u1", exp: 100 }`,
      starter: `function toySign(data, secret) {
  let h = 2166136261;
  for (const ch of secret + "|" + data) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h.toString(16);
}
const enc = (o) => btoa(JSON.stringify(o));
const dec = (s) => JSON.parse(atob(s));
function makeToken(header, payload, secret) {
  const body = enc(header) + "." + enc(payload);
  return body + "." + toySign(body, secret);
}

function verifyToken(token, secret, { now, audience } = {}) {
  const [, payload] = token.split(".");
  return dec(payload);
}
`,
      hints: [
        "Split on `.` and check `parts.length !== 3` first.",
        "Decode the header with `dec(parts[0])` and check `alg` before computing anything else.",
        "Only after the signature matches, decode the payload and check `exp` and `aud`.",
      ],
      tests: [
        { description: "valid token", call: `verifyToken(makeToken({ alg: "HS256" }, { sub: "u1", exp: 100 }, "k"), "k", { now: 50 })`, expected: { sub: "u1", exp: 100 } },
        { description: "expired", call: `(() => { try { verifyToken(makeToken({ alg: "HS256" }, { sub: "u1", exp: 100 }, "k"), "k", { now: 100 }); return "ok"; } catch (e) { return e.message; } })()`, expected: "jwt expired" },
        { description: "tampered payload", call: `(() => { const t = makeToken({ alg: "HS256" }, { sub: "u1", role: "CUSTOMER", exp: 100 }, "k").split("."); t[1] = enc({ sub: "u1", role: "ADMIN", exp: 100 }); try { verifyToken(t.join("."), "k", { now: 1 }); return "ok"; } catch (e) { return e.message; } })()`, expected: "invalid signature" },
        { description: "alg none rejected", call: `(() => { try { verifyToken(makeToken({ alg: "none" }, { sub: "u1", exp: 100 }, "k"), "k", { now: 1 }); return "ok"; } catch (e) { return e.message; } })()`, expected: "invalid algorithm" },
        { description: "malformed", call: `(() => { try { verifyToken("abc.def", "k", { now: 1 }); return "ok"; } catch (e) { return e.message; } })()`, expected: "jwt malformed", hidden: true },
        { description: "audience mismatch", call: `(() => { try { verifyToken(makeToken({ alg: "HS256" }, { sub: "u1", exp: 100, aud: "admin-web" }, "k"), "k", { now: 1, audience: "shop-web" }); return "ok"; } catch (e) { return e.message; } })()`, expected: "jwt audience invalid", hidden: true },
      ],
      solution: `function toySign(data, secret) {
  let h = 2166136261;
  for (const ch of secret + "|" + data) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h.toString(16);
}
const enc = (o) => btoa(JSON.stringify(o));
const dec = (s) => JSON.parse(atob(s));
function makeToken(header, payload, secret) {
  const body = enc(header) + "." + enc(payload);
  return body + "." + toySign(body, secret);
}

function verifyToken(token, secret, { now, audience } = {}) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("jwt malformed");
  const header = dec(parts[0]);
  if (header.alg !== "HS256") throw new Error("invalid algorithm");
  if (toySign(parts[0] + "." + parts[1], secret) !== parts[2]) throw new Error("invalid signature");
  const payload = dec(parts[1]);
  if (payload.exp <= now) throw new Error("jwt expired");
  if (audience !== undefined && payload.aud !== audience) throw new Error("jwt audience invalid");
  return payload;
}`,
      explanation: "This is the verification order used by `jsonwebtoken`: structure, allowed algorithm (pinning prevents `alg: none` and algorithm confusion), signature, then time-based and audience claims. Claims are only trusted after the signature has been verified.",
    },
    {
      kind: "code",
      id: "refresh-rotation",
      title: "Refresh token rotation with reuse detection",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `createRefreshStore()` returning `{ issue(userId), rotate(token) }`. Tokens are strings `\"rt-1\"`, `\"rt-2\"`, ... (a global counter per store). `issue(userId)` starts a new **family** and returns a token. `rotate(token)`:\n- unknown token → throw `Error(\"invalid token\")`\n- token already used, or its family revoked → revoke the whole family and throw `Error(\"reuse detected\")`\n- otherwise mark it used and return `{ userId, token: <new token in the same family> }`.",
      requirements: ["Sequential token ids per store", "Each token is single-use", "Reuse revokes the entire family", "Other families are unaffected"],
      input: `const s = createRefreshStore(); const t1 = s.issue("u1"); s.rotate(t1)`,
      expectedOutput: `{ userId: "u1", token: "rt-2" }`,
      starter: `function createRefreshStore() {
  let n = 0;
  const tokens = new Map();
  return {
    issue(userId) {
      const token = "rt-" + ++n;
      tokens.set(token, { userId });
      return token;
    },
    rotate(token) {
      const t = tokens.get(token);
      return { userId: t.userId, token };
    },
  };
}
`,
      hints: [
        "Store per token `{ userId, family, used }` and keep a `Set` of revoked families.",
        "Check `used || revoked.has(family)` before issuing a new token; in that case add the family to the revoked set.",
        "New tokens issued by `rotate` copy the `family` of the presented token.",
      ],
      tests: [
        { description: "rotation returns a new token", call: `(() => { const s = createRefreshStore(); const t1 = s.issue("u1"); return s.rotate(t1); })()`, expected: { userId: "u1", token: "rt-2" } },
        { description: "reusing an old token is detected", call: `(() => { const s = createRefreshStore(); const t1 = s.issue("u1"); s.rotate(t1); try { s.rotate(t1); return "ok"; } catch (e) { return e.message; } })()`, expected: "reuse detected" },
        { description: "after reuse, the latest token is revoked too", call: `(() => { const s = createRefreshStore(); const t1 = s.issue("u1"); const { token: t2 } = s.rotate(t1); try { s.rotate(t1); } catch {} try { s.rotate(t2); return "ok"; } catch (e) { return e.message; } })()`, expected: "reuse detected" },
        { description: "unknown token", call: `(() => { try { createRefreshStore().rotate("rt-99"); return "ok"; } catch (e) { return e.message; } })()`, expected: "invalid token" },
        { description: "other families unaffected", call: `(() => { const s = createRefreshStore(); const a = s.issue("u1"); const b = s.issue("u2"); s.rotate(a); try { s.rotate(a); } catch {} return s.rotate(b).userId; })()`, expected: "u2", hidden: true },
      ],
      solution: `function createRefreshStore() {
  let n = 0;
  let families = 0;
  const tokens = new Map();
  const revoked = new Set();
  const mint = (userId, family) => {
    const token = "rt-" + ++n;
    tokens.set(token, { userId, family, used: false });
    return token;
  };
  return {
    issue(userId) {
      return mint(userId, ++families);
    },
    rotate(token) {
      const t = tokens.get(token);
      if (!t) throw new Error("invalid token");
      if (t.used || revoked.has(t.family)) {
        revoked.add(t.family);
        throw new Error("reuse detected");
      }
      t.used = true;
      return { userId: t.userId, token: mint(t.userId, t.family) };
    },
  };
}`,
      explanation: "Rotation makes every refresh token single-use; the family links all tokens from one login. If a used token reappears, the server cannot know whether the legitimate client or an attacker holds the newest token, so it revokes the family and forces both to re-authenticate. In production the store is a database table with hashed tokens.",
    },
  ],

  quiz: [
    {
      id: "q-jwt-encrypted",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "The payload of a signed JWT (JWS) is encrypted and cannot be read without the secret.",
      answer: false,
      explanation: "It is only base64url-encoded. The signature protects integrity, not confidentiality.",
    },
    {
      id: "q-validate-return",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In a Passport strategy, what happens to the value returned by `validate()`?",
      options: ["It is sent as the response", "It is assigned to `request.user`", "It is stored in the session store", "It is signed into a new JWT"],
      answer: 1,
      explanation: "`AuthGuard` passes the result to `handleRequest`, which assigns it to `request.user` (or throws 401 if falsy).",
    },
    {
      id: "q-hash",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Which algorithm should store user passwords?",
      options: ["SHA-256", "MD5", "argon2id", "AES-256 encryption"],
      answer: 2,
      optionNotes: ["Too fast; vulnerable to GPU brute force.", "Broken and fast.", null, "Encryption is reversible; passwords must be hashed one-way."],
      explanation: "argon2id is slow, salted and memory-hard, designed for password storage.",
    },
    {
      id: "q-reuse",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A refresh token that was already rotated is presented again. What should the server do?",
      options: ["Issue a new token as usual", "Ignore the request", "Revoke all tokens in that token family and require login", "Extend the old token's expiry"],
      answer: 2,
      explanation: "Reuse indicates theft; revoking the family invalidates whichever copy the attacker holds.",
    },
  ],

  recap: [
    "Authentication: verify identity (password hash), then issue tokens.",
    "JWT = base64url(header).base64url(payload).signature; signature proves integrity, payload is readable.",
    "Passport strategies (`local`, `jwt`) + `AuthGuard` set `request.user`; a plain JwtService guard also works.",
    "Short access tokens + rotating, server-stored refresh tokens with reuse detection.",
    "Global JWT guard with `@Public()` opt-outs makes new endpoints secure by default.",
  ],

  flashcards: [
    { id: "fc-jwt-parts", kind: "definition", front: "Three parts of a JWT?", back: "base64url(header) . base64url(payload) . signature" },
    { id: "fc-claims", kind: "concept", front: "Common JWT claims?", back: "`sub` (subject/user id), `iat`, `exp`, `nbf`, `iss`, `aud`, `jti`." },
    { id: "fc-authguard", kind: "syntax", front: "Protect a route with the jwt strategy?", back: "`@UseGuards(AuthGuard('jwt'))` or a global `APP_GUARD` extending it." },
    { id: "fc-rotation", kind: "interview", front: "Why rotate refresh tokens?", back: "Each token is single-use; reuse reveals theft and revokes the family." },
    { id: "fc-argon", kind: "mistake", front: "Why not SHA-256 for passwords?", back: "It is fast and unsalted by default; use argon2id or bcrypt." },
  ],

  references: [
    { label: "NestJS: Authentication", url: "https://docs.nestjs.com/security/authentication" },
    { label: "NestJS: Passport recipe", url: "https://docs.nestjs.com/recipes/passport" },
    { label: "RFC 7519: JSON Web Token", url: "https://datatracker.ietf.org/doc/html/rfc7519" },
    { label: "OWASP Password Storage Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Role-based and policy-based authorization                        */
/* -------------------------------------------------------------------------- */

const rbac: Lesson = {
  slug: "role-based-authorization",
  title: "Role-Based and Policy-Based Authorization",
  level: "advanced",
  minutes: 40,
  summary: "Decide what authenticated users may do: roles and permissions with guards, ownership checks, and attribute-based policies with CASL.",
  objectives: [
    "Distinguish authentication (401) from authorization (403)",
    "Implement RBAC with a `@Roles()` decorator and a `RolesGuard`",
    "Model permissions and role hierarchies instead of hard-coding role names",
    "Enforce resource ownership in services and queries",
    "Apply attribute/policy-based access control with CASL",
  ],
  keyConcepts: ["Authorization", "RBAC", "Permissions", "Role hierarchy", "Ownership check", "ABAC / policies", "CASL abilities", "401 vs 403", "IDOR"],

  what: `**Authorization** answers *what may you do?* once identity is known.

- **RBAC (role-based access control)**: users have roles (\`CUSTOMER\`, \`STAFF\`, \`ADMIN\`); routes require roles. Simple and coarse.
- **Permission-based**: roles map to permissions (\`order:read\`, \`order:refund\`); routes require permissions. Adding a role means editing a mapping, not every controller.
- **Ownership / ABAC (attribute-based)**: decisions depend on attributes of the user *and the resource*: "customers can read **their own** orders", "staff can cancel orders that are not shipped". Libraries like **CASL** express these as abilities.

In Nest, coarse checks live in **guards** driven by decorator metadata; fine-grained, resource-dependent checks live in **services** (or policy handlers) because they need the loaded resource.`,

  why: `Broken access control is the **#1 risk in the OWASP Top 10 (2021)**. The most common real bug is an **IDOR** (insecure direct object reference): \`GET /orders/123\` checks that the user is logged in but not that order 123 belongs to them. Changing the id in the URL reveals other customers' orders.

A layered approach prevents it: guards stop users without the right role from reaching admin endpoints; services scope queries by owner (\`where: { id, userId }\`) so even a bug in a controller cannot leak data; policies centralise rules so they are tested once and applied consistently.`,

  how: `1. Authentication (global guard) sets \`request.user = { id, role }\`.
2. A metadata decorator records requirements on handlers: \`@Roles(['ADMIN'])\` or \`@RequirePermissions('order:refund')\`.
3. \`RolesGuard\` reads the metadata with \`Reflector\` and compares it with the user: missing user → 401 (thrown by the auth guard), insufficient role → \`false\` → 403.
4. For resource-level rules, the service loads the resource and checks the policy, or embeds ownership in the query itself. A miss returns **404** rather than 403 so attackers cannot probe for existing ids.
5. With CASL, an \`AbilityFactory\` builds an ability per user (\`can('read', 'Order', { userId: user.id })\`) and code asks \`ability.can('read', subject('Order', order))\`. \`@casl/prisma\` can even convert abilities into Prisma \`where\` clauses.`,

  subtopics: [
    {
      title: "RolesGuard with a typed decorator",
      body: `\`Reflector.createDecorator<Role[]>()\` gives a typed \`@Roles()\` decorator. The guard uses \`getAllAndOverride\` so a method can tighten a class-level requirement. Register the guard globally **after** the authentication guard so \`request.user\` exists.`,
      code: {
        language: "typescript",
        filename: "src/auth/roles.guard.ts",
        code: `export const Roles = Reflector.createDecorator<Role[]>();

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride(Roles, [context.getHandler(), context.getClass()]);
    if (!required || required.length === 0) return true;
    const user = context.switchToHttp().getRequest().user as AuthUser | undefined;
    if (!user) throw new UnauthorizedException();
    return required.includes(user.role);
  }
}

@Controller("admin/orders")
@Roles(["STAFF", "ADMIN"])
export class AdminOrdersController {
  @Post(":id/refund")
  @Roles(["ADMIN"])                  // overrides the class requirement
  refund(@Param("id", ParseUUIDPipe) id: string) {}
}`,
      },
    },
    {
      title: "Permissions and role hierarchies",
      body: `Hard-coding role names in controllers spreads policy across the codebase. Map roles to permissions in one place and require permissions on routes. A **hierarchy** (ADMIN inherits STAFF inherits CUSTOMER) avoids repeating permissions. Keep the mapping in code (reviewed, versioned) or in the database if admins must edit it at runtime (then cache it).`,
      code: {
        language: "typescript",
        filename: "src/auth/permissions.ts",
        code: `export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  CUSTOMER: ["order:create", "order:read:own", "order:cancel:own"],
  STAFF: ["order:read:any", "order:ship", "product:update"],
  ADMIN: ["order:refund", "product:create", "product:delete", "user:manage"],
};
export const ROLE_PARENTS: Record<Role, Role[]> = { CUSTOMER: [], STAFF: ["CUSTOMER"], ADMIN: ["STAFF"] };

export const RequirePermissions = Reflector.createDecorator<Permission[]>();`,
      },
    },
    {
      title: "Ownership checks and IDOR prevention",
      body: `Ownership depends on data, so it cannot be decided from route metadata alone. The safest pattern puts the owner **into the query**: \`findFirst({ where: { id, userId: user.id } })\`. If nothing is found, respond 404. Staff with \`order:read:any\` skip the owner filter. This way a forgotten check in one controller cannot leak data, because the service never fetches it.`,
      code: {
        language: "typescript",
        filename: "src/orders/orders.service.ts",
        code: `async findOneFor(user: AuthUser, id: string) {
  const canReadAny = hasPermission(user.role, "order:read:any");
  const order = await this.prisma.order.findFirst({
    where: { id, ...(canReadAny ? {} : { userId: user.id }) },   // ownership in the query
    include: { items: true },
  });
  if (!order) throw new NotFoundException("Order not found");     // 404, not 403: don't reveal existence
  return order;
}`,
      },
    },
    {
      title: "Policy-based authorization with CASL",
      body: `CASL describes abilities as rules: \`can(action, subject, conditions)\` and \`cannot(...)\`. An \`AbilityFactory\` builds them from the user; a \`PoliciesGuard\` can check route-level policies, and services check instance-level ones. Benefits: rules live in one file, conditions use the same attributes as your data, and the same ability can generate database filters (\`accessibleBy(ability).Order\` with \`@casl/prisma\`).`,
      code: {
        language: "typescript",
        filename: "src/auth/ability.factory.ts",
        code: `@Injectable()
export class AbilityFactory {
  createForUser(user: AuthUser) {
    const { can, cannot, build } = new AbilityBuilder<AppAbility>(createPrismaAbility);
    if (user.role === "ADMIN") {
      can("manage", "all");
    } else if (user.role === "STAFF") {
      can("read", "Order");
      can("update", "Order", { status: { in: ["PENDING", "PAID"] } });
    } else {
      can("read", "Order", { userId: user.id });
      can("cancel", "Order", { userId: user.id, status: "PENDING" });
    }
    cannot("delete", "Order").because("Orders are never deleted, only cancelled");
    return build();
  }
}

// service
const ability = this.abilities.createForUser(user);
if (!ability.can("cancel", subject("Order", order))) throw new ForbiddenException();`,
      },
    },
  ],

  syntax: {
    body: "RBAC decorator, global guard registration and a permission check.",
    code: {
      language: "typescript",
      code: `// app/auth module
providers: [
  { provide: APP_GUARD, useClass: JwtAuthGuard },       // 1. who are you? (401)
  { provide: APP_GUARD, useClass: PermissionsGuard },   // 2. may you?     (403)
]

@Get()
@RequirePermissions(["order:read:any"])
listAll() {}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(ctx: ExecutionContext) {
    const required = this.reflector.getAllAndOverride(RequirePermissions, [ctx.getHandler(), ctx.getClass()]) ?? [];
    const { user } = ctx.switchToHttp().getRequest();
    return required.every((p) => hasPermission(user.role, p));
  }
}`,
    },
  },

  examples: [
    {
      id: "rbac-basic",
      title: "Role check outcomes: 401, 403 or allowed",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function authorize(user, requiredRoles) {
  if (!user) return 401;                                   // not authenticated
  if (requiredRoles.length && !requiredRoles.includes(user.role)) return 403; // not allowed
  return 200;
}

const routes = [
  ["GET /products", []],
  ["POST /products", ["ADMIN"]],
  ["POST /orders/:id/ship", ["STAFF", "ADMIN"]],
];
const users = [null, { id: "c1", role: "CUSTOMER" }, { id: "s1", role: "STAFF" }];

for (const [route, roles] of routes) {
  console.log(route.padEnd(24), users.map((u) => authorize(u, roles)).join(" "));
}`,
      expectedOutput: `GET /products            401 200 200
POST /products           401 403 403
POST /orders/:id/ship    401 403 200`,
      explanation: "401 means \"we don't know who you are\" (missing/invalid token); 403 means \"we know, and you may not\". Getting this right matters for clients: a 401 should trigger a token refresh or login, a 403 should not.",
    },
    {
      id: "hierarchy",
      title: "Permissions with a role hierarchy",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const PERMS = {
  CUSTOMER: ["order:create", "order:read:own"],
  STAFF: ["order:read:any", "order:ship"],
  ADMIN: ["order:refund", "product:delete"],
};
const PARENTS = { CUSTOMER: [], STAFF: ["CUSTOMER"], ADMIN: ["STAFF"] };

function permissionsOf(role, seen = new Set()) {
  if (seen.has(role)) return new Set();
  seen.add(role);
  const result = new Set(PERMS[role]);
  for (const parent of PARENTS[role]) permissionsOf(parent, seen).forEach((p) => result.add(p));
  return result;
}

console.log([...permissionsOf("STAFF")]);
console.log(permissionsOf("ADMIN").has("order:create"), permissionsOf("STAFF").has("order:refund"));`,
      expectedOutput: `[ 'order:read:any', 'order:ship', 'order:create', 'order:read:own' ]
true false`,
      explanation: "Each role lists only its *additional* permissions and inherits the rest. Admin can create orders through STAFF → CUSTOMER; staff cannot refund. Guards check permissions, so introducing a `SUPPORT` role later only changes this table.",
    },
    {
      id: "idor",
      title: "IDOR: the bug and the fix",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const orders = [
  { id: "o1", userId: "alice", totalCents: 4999 },
  { id: "o2", userId: "bob", totalCents: 1999 },
];

// Vulnerable: authenticated, but no ownership check
const findOneVulnerable = (user, id) => orders.find((o) => o.id === id) ?? "404";

// Fixed: ownership in the query; staff may read any order
const findOneFor = (user, id) =>
  orders.find((o) => o.id === id && (user.role === "STAFF" || o.userId === user.id)) ?? "404";

const alice = { id: "alice", role: "CUSTOMER" };
console.log(findOneVulnerable(alice, "o2"));
console.log(findOneFor(alice, "o2"));
console.log(findOneFor(alice, "o1").id);
console.log(findOneFor({ id: "s1", role: "STAFF" }, "o2").id);`,
      expectedOutput: `{ id: 'o2', userId: 'bob', totalCents: 1999 }
404
o1
o2`,
      explanation: "Changing `o1` to `o2` in the URL leaked Bob's order in the vulnerable version. Filtering by owner in the same query that loads the resource closes the hole, and answering 404 does not even confirm that `o2` exists.",
    },
    {
      id: "policies-guard",
      title: "Real-world: CASL PoliciesGuard with policy handlers",
      level: "real-world",
      language: "typescript",
      filename: "src/auth/policies.guard.ts",
      code: `type PolicyHandler = (ability: AppAbility) => boolean;
export const CheckPolicies = Reflector.createDecorator<PolicyHandler[]>();

@Injectable()
export class PoliciesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly abilities: AbilityFactory) {}

  canActivate(context: ExecutionContext): boolean {
    const handlers = this.reflector.get(CheckPolicies, context.getHandler()) ?? [];
    const req = context.switchToHttp().getRequest();
    const ability = this.abilities.createForUser(req.user);
    req.ability = ability;                                  // reuse in services for instance checks
    return handlers.every((handler) => handler(ability));
  }
}

@Controller("orders")
export class OrdersController {
  @Get()
  @CheckPolicies([(ability) => ability.can("read", "Order")])
  list(@Req() req: { ability: AppAbility }) {
    // Translate abilities into a Prisma where-clause: customers only see their own orders
    return this.prisma.order.findMany({ where: accessibleBy(req.ability).Order });
  }

  @Post(":id/cancellation")
  async cancel(@Param("id", ParseUUIDPipe) id: string, @Req() req: { ability: AppAbility }) {
    const order = await this.orders.findOrThrow(id);
    if (req.ability.cannot("cancel", subject("Order", order))) throw new ForbiddenException();
    return this.orders.cancel(order);
  }
}`,
      explanation: "Route-level policies (`can read Order` at all?) run in the guard; instance-level policies run after loading the resource. `accessibleBy` turns the same rules into a database filter, so list endpoints cannot leak rows the user may not see. All rules live in `AbilityFactory`, which is easy to unit test.",
    },
  ],

  internals: `### Where each check happens

| Check | Needs | Location |
|---|---|---|
| Is there a valid token? | request headers | global auth guard → 401 |
| Does the role/permission allow this route? | user + route metadata | \`RolesGuard\` / \`PermissionsGuard\` → 403 |
| May this user act on *this* record? | user + loaded resource | service / policy check → 404 or 403 |
| Which records may this user list? | user + query | query filters (\`where userId\`, \`accessibleBy\`) |

Guards run before pipes, so they cannot see validated DTOs and should not load resources. That is why resource-level checks belong in services.

### How CASL evaluates conditions

A CASL ability is a list of rules \`{ action, subject, conditions, inverted }\`. \`ability.can(action, obj)\` finds rules matching the action and the subject type (detected from \`subject('Order', obj)\` or the class), evaluates conditions using a MongoDB-query-like matcher (\`{ status: { $in: [...] } }\` or Prisma syntax with \`createPrismaAbility\`), and applies the **last matching rule** (later \`cannot\` rules override earlier \`can\` rules). \`accessibleBy\` converts the rule set into an \`OR\` of conditions minus inverted ones, which is valid as a database filter.

### Token claims vs fresh data

Roles inside a JWT are a snapshot. If an admin demotes a user, the old token keeps the old role until it expires. Short access-token lifetimes bound this window; for sensitive operations (refunds, user management) re-check the role from the database or a cache.`,

  mistakes: [
    {
      title: "Authorizing by role only, ignoring ownership",
      explanation: "`@Roles(['CUSTOMER'])` on `GET /orders/:id` lets any customer read any order (IDOR). Scope queries by owner.",
      wrong: { language: "typescript", code: `@Get(":id") @Roles(["CUSTOMER"])\nfindOne(@Param("id") id: string) { return this.prisma.order.findUnique({ where: { id } }); }` },
      right: { language: "typescript", code: `@Get(":id")\nfindOne(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {\n  return this.orders.findOneFor(user, id);\n}` },
    },
    {
      title: "Returning 403 for resources the user may not know exist",
      explanation: "403 on `/orders/o2` confirms the order exists. For private, per-user resources, prefer 404.",
    },
    {
      title: "Checking roles in the client only",
      explanation: "Hiding the admin button in the UI is not access control. Every rule must be enforced on the server.",
    },
    {
      title: "Hard-coding role names everywhere",
      explanation: "`if (user.role === 'ADMIN' || user.role === 'STAFF')` scattered across services is impossible to audit. Centralise permissions and check them by name.",
    },
  ],

  bestPractices: [
    "Deny by default: global auth guard, explicit `@Public()`, explicit role/permission requirements.",
    "Prefer permissions mapped from roles over role names in code.",
    "Enforce ownership in queries; return 404 for resources outside the user's scope.",
    "Centralise fine-grained rules in a policy/ability factory and unit test it thoroughly.",
    "Re-check privileges from fresh data for highly sensitive actions.",
    "Log authorization failures with user id and route for security monitoring.",
  ],

  interview: [
    {
      question: "What is the difference between 401 and 403?",
      answer: "401 Unauthorized means the request lacks valid authentication (no/invalid/expired token); the client should authenticate. 403 Forbidden means the server knows who the user is but they are not allowed to perform the action; re-authenticating will not help.",
      level: "beginner",
    },
    {
      question: "What is an IDOR and how do you prevent it in a Nest API?",
      answer: "Insecure Direct Object Reference: an endpoint uses a client-supplied id to fetch a record without checking that the user may access it. Prevent it by scoping queries by owner/tenant (`where: { id, userId }`), centralising policies (e.g. CASL with `accessibleBy`), returning 404 for out-of-scope ids, and writing tests that request other users' resources.",
      level: "intermediate",
    },
    {
      question: "RBAC vs ABAC: when do you need ABAC?",
      answer: "RBAC suffices when access depends only on who the user is (role). ABAC is needed when decisions depend on attributes of the resource or context: ownership, status, department, time of day, tenant. Most real systems combine them: roles grant broad capabilities, attribute conditions narrow them.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "permission-check",
      title: "Permission resolution with role inheritance",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `can(role, permission, config)` where `config = { permissions: { ROLE: [..] }, parents: { ROLE: [..] } }`. A role has its own permissions plus all permissions of its parents, recursively. Support wildcards: a granted permission `\"order:*\"` matches any permission starting with `\"order:\"`, and `\"*\"` matches everything. Guard against cycles in `parents`. Unknown roles have no permissions.",
      requirements: ["Inherit from parents recursively", "Support `resource:*` and `*` wildcards", "No infinite loop on cyclic hierarchies", "Unknown role → false"],
      input: `can("ADMIN", "order:create", { permissions: { CUSTOMER: ["order:create"], ADMIN: [] }, parents: { ADMIN: ["CUSTOMER"], CUSTOMER: [] } })`,
      expectedOutput: "true",
      starter: `function can(role, permission, config) {
  return (config.permissions[role] ?? []).includes(permission);
}
`,
      hints: [
        "Collect all granted permissions with a DFS over parents using a `visited` set.",
        "A granted `g` matches `permission` if `g === permission`, `g === \"*\"`, or `g.endsWith(\":*\")` and `permission.startsWith(g.slice(0, -1))`.",
      ],
      tests: [
        { description: "inherited permission", call: `can("ADMIN", "order:create", { permissions: { CUSTOMER: ["order:create"], ADMIN: [] }, parents: { ADMIN: ["CUSTOMER"], CUSTOMER: [] } })`, expected: true },
        { description: "not granted", call: `can("CUSTOMER", "order:refund", { permissions: { CUSTOMER: ["order:create"] }, parents: { CUSTOMER: [] } })`, expected: false },
        { description: "resource wildcard", call: `[can("STAFF", "order:ship", { permissions: { STAFF: ["order:*"] }, parents: { STAFF: [] } }), can("STAFF", "product:delete", { permissions: { STAFF: ["order:*"] }, parents: { STAFF: [] } })]`, expected: [true, false] },
        { description: "global wildcard", call: `can("ROOT", "anything:goes", { permissions: { ROOT: ["*"] }, parents: { ROOT: [] } })`, expected: true },
        { description: "cyclic hierarchy terminates", call: `can("A", "x:y", { permissions: { A: [], B: ["x:y"] }, parents: { A: ["B"], B: ["A"] } })`, expected: true, hidden: true },
        { description: "unknown role", call: `can("GHOST", "order:create", { permissions: {}, parents: {} })`, expected: false, hidden: true },
      ],
      solution: `function can(role, permission, config) {
  const granted = new Set();
  const visited = new Set();
  (function collect(r) {
    if (visited.has(r)) return;
    visited.add(r);
    (config.permissions[r] ?? []).forEach((p) => granted.add(p));
    (config.parents[r] ?? []).forEach(collect);
  })(role);
  for (const g of granted) {
    if (g === "*" || g === permission) return true;
    if (g.endsWith(":*") && permission.startsWith(g.slice(0, -1))) return true;
  }
  return false;
}`,
      explanation: "A `PermissionsGuard` in Nest would call this for each required permission. Wildcards keep role definitions short, inheritance avoids duplication, and the visited set makes the function robust against configuration mistakes (a cycle would otherwise crash every request with a stack overflow).",
    },
    {
      kind: "code",
      id: "order-policy",
      title: "Attribute-based policy for orders",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `defineAbility(user)` returning `{ can(action, order) }` with these rules (later rules override earlier ones, like CASL):\n1. ADMIN can do any action on any order.\n2. STAFF can `read` any order and `ship` orders with status `PAID`.\n3. CUSTOMER can `read` their own orders (`order.userId === user.id`) and `cancel` their own orders with status `PENDING`.\n4. Nobody can `delete` an order (overrides rule 1).\nAlso write `filterReadable(user, orders)` returning only the orders the user may `read`.",
      requirements: ["Rules evaluated with last-match-wins semantics", "Ownership and status conditions", "`delete` is always denied", "filterReadable uses the same ability"],
      input: `defineAbility({ id: "u1", role: "CUSTOMER" }).can("cancel", { userId: "u1", status: "PENDING" })`,
      expectedOutput: "true",
      starter: `function defineAbility(user) {
  return { can: (action, order) => user.role === "ADMIN" };
}
function filterReadable(user, orders) {
  return orders;
}
`,
      hints: [
        "Represent rules as `{ action, when: (order) => boolean, inverted?: true }` in order.",
        "To decide, scan rules from the end and return the first one whose action matches (`\"manage\"` matches all) and whose `when(order)` is true: `!rule.inverted`.",
        "If no rule matches, return false.",
      ],
      tests: [
        { description: "customer cancels own pending order", call: `defineAbility({ id: "u1", role: "CUSTOMER" }).can("cancel", { userId: "u1", status: "PENDING" })`, expected: true },
        { description: "customer cannot cancel paid or others' orders", call: `(() => { const a = defineAbility({ id: "u1", role: "CUSTOMER" }); return [a.can("cancel", { userId: "u1", status: "PAID" }), a.can("cancel", { userId: "u2", status: "PENDING" }), a.can("read", { userId: "u2", status: "PAID" })]; })()`, expected: [false, false, false] },
        { description: "staff ships only paid orders", call: `(() => { const a = defineAbility({ id: "s1", role: "STAFF" }); return [a.can("ship", { userId: "u1", status: "PAID" }), a.can("ship", { userId: "u1", status: "PENDING" }), a.can("read", { userId: "u9", status: "SHIPPED" })]; })()`, expected: [true, false, true] },
        { description: "admin can refund but not delete", call: `(() => { const a = defineAbility({ id: "a1", role: "ADMIN" }); return [a.can("refund", { userId: "u1", status: "PAID" }), a.can("delete", { userId: "u1", status: "PAID" })]; })()`, expected: [true, false] },
        { description: "filterReadable for a customer", call: `filterReadable({ id: "u1", role: "CUSTOMER" }, [{ id: "o1", userId: "u1", status: "PAID" }, { id: "o2", userId: "u2", status: "PAID" }]).map((o) => o.id)`, expected: ["o1"], hidden: true },
      ],
      solution: `function defineAbility(user) {
  const rules = [];
  const allow = (action, when = () => true) => rules.push({ action, when });
  const deny = (action, when = () => true) => rules.push({ action, when, inverted: true });

  if (user.role === "ADMIN") allow("manage");
  if (user.role === "STAFF") {
    allow("read");
    allow("ship", (o) => o.status === "PAID");
  }
  if (user.role === "CUSTOMER") {
    allow("read", (o) => o.userId === user.id);
    allow("cancel", (o) => o.userId === user.id && o.status === "PENDING");
  }
  deny("delete");

  return {
    can(action, order) {
      for (let i = rules.length - 1; i >= 0; i--) {
        const r = rules[i];
        if ((r.action === action || r.action === "manage") && r.when(order)) return !r.inverted;
      }
      return false;
    },
  };
}
function filterReadable(user, orders) {
  const ability = defineAbility(user);
  return orders.filter((o) => ability.can("read", o));
}`,
      explanation: "This is CASL's model: an ordered rule list with conditions, `manage` as a wildcard action and inverted rules that override earlier grants. Using the same ability for single checks and for filtering lists guarantees consistent results; in production `accessibleBy` pushes the filter into the SQL query instead of filtering in memory.",
    },
  ],

  quiz: [
    {
      id: "q-401-403",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A logged-in CUSTOMER calls `DELETE /products/1`, which requires ADMIN. What status is correct?",
      options: ["401", "403", "404", "400"],
      answer: 1,
      explanation: "The user is authenticated but not permitted: 403 Forbidden.",
    },
    {
      id: "q-idor",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What is the vulnerability?",
      code: { language: "typescript", code: `@Get(":id")\n@Roles(["CUSTOMER", "STAFF"])\nfindOne(@Param("id", ParseUUIDPipe) id: string) {\n  return this.prisma.order.findUnique({ where: { id } });\n}` },
      options: ["Missing validation", "Customers can read any order by changing the id (IDOR)", "STAFF should not be allowed", "ParseUUIDPipe leaks data"],
      answer: 1,
      explanation: "Roles are checked, ownership is not. Scope the query with `userId` for customers.",
    },
    {
      id: "q-guard-resource",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Guards are the best place to load an order from the database and check that the user owns it.",
      answer: false,
      explanation: "Guards run before pipes and should be fast and generic; resource-level checks belong in services or policy checks after loading (ideally in the query).",
    },
    {
      id: "q-stale-role",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "An admin demotes a user from STAFF to CUSTOMER. The user still has a valid access token with `role: STAFF`. What limits the impact?",
      options: ["Nothing, the role is permanent", "Short access-token lifetimes and re-checking roles from fresh data for sensitive actions", "Longer refresh tokens", "Storing the role in localStorage"],
      answer: 1,
      explanation: "JWT claims are snapshots; short expiry bounds staleness and sensitive operations should consult current data.",
    },
  ],

  recap: [
    "Authorization decides what an authenticated user may do: 401 = who are you, 403 = not allowed.",
    "RBAC via `@Roles()` metadata + `RolesGuard`; prefer permissions mapped from roles.",
    "Ownership and status rules need the resource: enforce in services and queries; return 404 out of scope.",
    "CASL abilities express attribute-based rules and can generate database filters.",
    "Deny by default and test access control explicitly.",
  ],

  flashcards: [
    { id: "fc-rbac", kind: "definition", front: "RBAC?", back: "Role-Based Access Control: permissions granted through roles assigned to users." },
    { id: "fc-abac", kind: "definition", front: "ABAC?", back: "Attribute-Based Access Control: decisions use attributes of user, resource and context (owner, status, tenant)." },
    { id: "fc-idor", kind: "mistake", front: "What is IDOR?", back: "Accessing another user's resource by changing an id because ownership is not checked." },
    { id: "fc-casl", kind: "syntax", front: "CASL rule for own pending orders?", back: "`can('cancel', 'Order', { userId: user.id, status: 'PENDING' })`" },
  ],

  references: [
    { label: "NestJS: Authorization", url: "https://docs.nestjs.com/security/authorization" },
    { label: "CASL documentation", url: "https://casl.js.org/v6/en/" },
    { label: "OWASP Top 10: A01 Broken Access Control", url: "https://owasp.org/Top10/A01_2021-Broken_Access_Control/" },
  ],
};

const authModule: Module = {
  slug: "authentication-authorization",
  title: "Authentication and Authorization",
  level: "advanced",
  introduction: "This module secures the API: password hashing, JWT access tokens, Passport strategies, refresh token rotation, then role-, permission- and policy-based authorization with guards and CASL. You will learn where each check belongs in the request pipeline and how to avoid the most common real-world vulnerability, broken access control.",
  objectives: [
    "Implement login, JWT verification and refresh token rotation",
    "Use Passport strategies or a plain JwtService guard",
    "Enforce RBAC, permissions and resource ownership",
    "Express attribute-based policies with CASL",
  ],
  lessons: [passportJwt, rbac],
  quiz: [
    {
      id: "m5-order",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In which order should the global guards run?",
      options: ["RolesGuard, then JwtAuthGuard", "JwtAuthGuard, then RolesGuard", "Order does not matter", "Only one global guard is allowed"],
      answer: 1,
      explanation: "Authentication must set `request.user` before authorization reads it. Multiple `APP_GUARD` providers run in registration order.",
    },
    {
      id: "m5-cookie",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which cookie attributes are appropriate for a refresh token? (Select all that apply)",
      options: ["HttpOnly", "Secure", "SameSite=Strict", "Readable by JavaScript"],
      answers: [0, 1, 2],
      explanation: "HttpOnly prevents XSS theft, Secure enforces HTTPS, SameSite limits CSRF.",
    },
    {
      id: "m5-public",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "With a global JWT guard, a `@Public()` decorator plus a `Reflector` check is a common way to allow anonymous access to selected routes.",
      answer: true,
      explanation: "Deny by default; opt specific routes out explicitly.",
    },
    {
      id: "m5-ownership",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Where is the most robust place to enforce \"customers only see their own orders\" for a list endpoint?",
      options: ["In the frontend", "In a response interceptor that filters arrays", "In the database query's where-clause", "In the JWT payload"],
      answer: 2,
      explanation: "Scoping the query guarantees unauthorized rows are never loaded and keeps pagination correct.",
    },
  ],
  assignment: {
    title: "Secure the order-management API",
    brief: "Add complete authentication and authorization to the orders API.",
    requirements: [
      "Register/login with argon2id hashing and generic error messages",
      "15-minute access tokens and rotating refresh tokens (HttpOnly cookie) with reuse detection stored in PostgreSQL",
      "Global `JwtAuthGuard` with `@Public()` and a `PermissionsGuard` driven by a role → permission map with inheritance",
      "CASL `AbilityFactory`: customers read/cancel own pending orders, staff ship paid orders, admins manage everything except delete",
    ],
    acceptanceCriteria: [
      "Requesting another customer's order returns 404",
      "Replaying a rotated refresh token revokes the session family (subsequent refresh fails)",
      "E2E tests cover 401, 403 and allowed cases for each role",
      "No JWT payload contains anything beyond `sub`, `role`, `email`, `iat`, `exp`, `iss`, `aud`",
    ],
    stretchGoals: ["Switch to RS256 with a JWKS endpoint", "Add a per-user token version in Redis for instant revocation"],
  },
  summary: [
    "Hash passwords with argon2id; issue short-lived JWT access tokens.",
    "Rotate refresh tokens and detect reuse; store them server-side.",
    "Guards authenticate (401) and authorize by role/permission (403).",
    "Ownership and attribute rules belong in services, queries and policies.",
  ],
};

export default authModule;
