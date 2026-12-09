import type { Lesson } from "@/types/content";

const securityProductionDeployment: Lesson = {
  slug: "security-production-deployment",
  title: "Security Hardening and Production Deployment",
  level: "expert",
  minutes: 50,
  summary: "Harden a NestJS 11 API and ship it: helmet, CORS, rate limiting with @nestjs/throttler, input and body-size limits, validated configuration and secrets, structured logging with redaction, health checks, graceful shutdown, and a small, non-root Docker image on Node 24 LTS.",
  objectives: [
    "Apply HTTP hardening: helmet, a CORS allow-list, body size limits and trust-proxy settings",
    "Rate-limit endpoints with @nestjs/throttler and a shared Redis store",
    "Validate configuration at startup and keep secrets out of code, images and logs",
    "Implement health checks, structured logging and graceful shutdown for orchestrated environments",
    "Build a production Docker image and a release process for a Nest service",
  ],
  keyConcepts: ["helmet", "CORS allow-list", "@nestjs/throttler", "trust proxy", "Body size limit", "Mass assignment", "ConfigModule validation", "Secrets management", "nestjs-pino", "Log redaction", "@nestjs/terminus", "enableShutdownHooks", "SIGTERM", "Multi-stage Dockerfile"],

  what: `**Security hardening** is the set of defaults and controls around your business logic that make an API resistant to common attacks: security headers (\`helmet\`), a strict **CORS** policy, **rate limiting** (\`@nestjs/throttler\`), strict input validation (\`ValidationPipe\` with \`whitelist\`), request size limits, secret handling and safe error output. Authentication and authorisation were covered in module 5; this lesson covers everything around them.

**Production deployment** is how the service runs reliably once built: validated configuration (\`@nestjs/config\`), JSON logs with request ids and redaction (\`nestjs-pino\`), liveness and readiness endpoints (\`@nestjs/terminus\`), graceful shutdown on \`SIGTERM\` (\`app.enableShutdownHooks()\`), and an immutable, minimal container image built once and promoted through environments.`,

  why: `Most production incidents in Node APIs are not exotic: a forgotten \`.env\` value that crashes the first request, a missing rate limit that lets a script brute-force logins, a debug log that writes every \`Authorization\` header to a log vendor, a deploy that drops in-flight requests because the process exits on \`SIGTERM\`, or an image that runs as root with the whole dev toolchain inside.

The OWASP API Security Top 10 (2023) lists *Security Misconfiguration* and *Unrestricted Resource Consumption* among the most common problems; both are configuration, not code. Getting these defaults right once, in \`main.ts\`, a config module and a Dockerfile, protects every endpoint the team adds later.`,

  how: `A hardened bootstrap runs in this order:

1. \`NestFactory.create(AppModule, { bufferLogs: true })\`; \`ConfigModule\` validates environment variables while modules initialise and **fails the boot** on invalid config.
2. \`app.useLogger(app.get(Logger))\` switches to pino JSON logs with redaction.
3. \`app.set('trust proxy', 1)\` (Express) so \`req.ip\` is the client, not the load balancer, which rate limiting and audit logs depend on.
4. \`app.use(helmet())\`, \`app.enableCors({ origin: allowList, credentials: true })\`, \`app.useBodyParser('json', { limit: '100kb' })\`.
5. Global \`ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })\`, global \`ThrottlerGuard\` via \`APP_GUARD\` with Redis storage.
6. \`app.enableShutdownHooks()\` so \`SIGTERM\` triggers \`onModuleDestroy\` → \`beforeApplicationShutdown\` → HTTP server close → \`onApplicationShutdown\`.
7. \`await app.listen(port, '0.0.0.0')\`.

In Kubernetes, the pod receives \`SIGTERM\` while endpoints are being removed; readiness turns unhealthy, in-flight requests finish, connections close, and the process exits before \`terminationGracePeriodSeconds\` (30 s by default) ends in \`SIGKILL\`.`,

  subtopics: [
    {
      title: "HTTP hardening: helmet, CORS, limits and trust proxy",
      body: `- **helmet** sets headers such as \`Strict-Transport-Security\`, \`X-Content-Type-Options: nosniff\`, \`X-Frame-Options\`, a default \`Content-Security-Policy\` and removes \`X-Powered-By\`. For pure JSON APIs the defaults are fine; relax CSP only for the Swagger UI route if you serve it. On Fastify use \`@fastify/helmet\`.
- **CORS** is a browser mechanism, not authentication: it controls which *origins* may read responses in a browser. Use an explicit allow-list; never reflect any origin together with \`credentials: true\`. Non-browser clients ignore CORS entirely.
- **Body size**: Express's JSON parser defaults to 100 kb; set limits explicitly per content type (\`app.useBodyParser('json', { limit: '100kb' })\`) and use \`rawBody: true\` only where webhooks need it.
- **trust proxy**: behind a load balancer every request comes from the proxy's IP. Set \`trust proxy\` to the number of proxy hops (or the proxy subnets), never \`true\` blindly, or clients can spoof \`X-Forwarded-For\`.
- **Mass assignment**: \`whitelist: true\` strips properties not declared in the DTO, \`forbidNonWhitelisted\` rejects them, so a client cannot set \`role: "ADMIN"\` on sign-up.
- **Errors**: never return stack traces or ORM messages; map them in an exception filter and log details server-side with the request id.`,
    },
    {
      title: "Rate limiting with @nestjs/throttler",
      body: `\`@nestjs/throttler\` (v6 for Nest 11) counts requests per tracker (IP by default) in time windows. \`ttl\` is in **milliseconds** (helpers \`seconds()\`, \`minutes()\`); several named throttlers can apply at once (burst and sustained).

- Register \`ThrottlerGuard\` globally with \`APP_GUARD\`, override per route with \`@Throttle({ default: { limit: 5, ttl: minutes(1) } })\` and exempt health checks with \`@SkipThrottle()\`.
- The default storage is in memory, **per instance**: with 4 replicas a client gets 4× the limit. Use a Redis storage (e.g. \`@nest-lab/throttler-storage-redis\`) so all replicas share counters.
- Track by something meaningful: override \`getTracker()\` to use the user id for authenticated routes, and IP + e-mail for login so attackers cannot spread attempts across accounts.
- Clients receive **429 Too Many Requests** with \`Retry-After\`. Gateways or WAFs (CloudFront + AWS WAF, Cloudflare) should absorb volumetric attacks before they reach Node.`,
      code: {
        language: "typescript",
        filename: "src/app.module.ts",
        code: `@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [
          { name: "burst", ttl: seconds(1), limit: 10 },
          { name: "sustained", ttl: minutes(1), limit: 300 },
        ],
        storage: new ThrottlerStorageRedisService(config.getOrThrow("REDIS_URL")),
      }),
    }),
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}

// auth.controller.ts
@Throttle({ burst: { limit: 3, ttl: seconds(1) }, sustained: { limit: 5, ttl: minutes(15) } })
@Post("login")
login(@Body() dto: LoginDto) {}`,
      },
    },
    {
      title: "Configuration and secrets",
      body: `Follow the twelve-factor rule: configuration comes from the environment, and the same image runs in every environment.

- \`ConfigModule.forRoot({ isGlobal: true, validate })\` with a class-validator, Zod or Joi schema. Invalid or missing values stop the boot with a clear message, instead of failing on the first request at 3 a.m.
- Inject typed config (\`ConfigService<Env, true>\`, \`registerAs\` namespaces) and use \`getOrThrow\`.
- **Secrets** (database password, JWT keys, provider API keys) come from a secret manager (AWS Secrets Manager, SSM Parameter Store, Vault, Kubernetes Secrets synced by External Secrets) injected as environment variables or files at runtime. Never bake them into images, \`Dockerfile\` \`ENV\` lines or the repository.
- Rotate secrets: support two JWT verification keys at once (\`kid\`) so keys can roll without logging everyone out.
- Prefer short-lived credentials: IAM roles for AWS, IAM database authentication or rotated passwords for PostgreSQL.`,
    },
    {
      title: "Logging, health checks and graceful shutdown",
      body: `**Logs**: \`nestjs-pino\` writes one JSON line per event with a request id (\`genReqId\` reading \`x-request-id\` or generating a UUID) and automatic request/response logging. Configure \`redact\` for \`req.headers.authorization\`, \`req.headers.cookie\`, \`*.password\` and tokens. Log to stdout; the platform ships logs.

**Health**: \`@nestjs/terminus\` provides \`HealthCheckService\` and indicators (\`PrismaHealthIndicator\`, \`MemoryHealthIndicator\`, HTTP pings). Expose \`/health/live\` (process is responsive, **no dependency checks**, otherwise a database blip restarts every pod) and \`/health/ready\` (dependencies reachable, accept traffic). Exclude them from auth, throttling and Swagger.

**Graceful shutdown**: without \`enableShutdownHooks()\`, Nest does not listen for signals and lifecycle hooks never run. On \`SIGTERM\`: mark readiness as failing, wait a few seconds for the load balancer to stop routing (\`preStop\` sleep), let in-flight requests finish, close the HTTP server, then queues, Redis and Prisma. Run Node as PID 1 directly (\`CMD ["node", "dist/main.js"]\`), not through \`npm start\`, which may not forward signals.`,
      code: {
        language: "typescript",
        filename: "src/health/health.controller.ts",
        code: `@Controller("health")
@SkipThrottle()
@Public()
@ApiExcludeController()
export class HealthController {
  private shuttingDown = false;
  constructor(private readonly health: HealthCheckService, private readonly prismaHealth: PrismaHealthIndicator, private readonly prisma: PrismaService) {}

  @Get("live")
  live() { return { status: "ok" }; }

  @Get("ready")
  @HealthCheck()
  ready() {
    if (this.shuttingDown) throw new ServiceUnavailableException("shutting down");
    return this.health.check([() => this.prismaHealth.pingCheck("db", this.prisma, { timeout: 1000 })]);
  }

  beforeApplicationShutdown() { this.shuttingDown = true; }
}`,
      },
    },
    {
      title: "The production image and release process",
      body: `A good image for Node 24 LTS is **multi-stage**: build with dev dependencies, then copy only \`dist\`, production \`node_modules\` and generated artefacts (Prisma client) into a slim runtime stage that runs as the non-root \`node\` user.

Release process:

1. CI builds the image once, tags it with the commit SHA, runs tests and scans (\`npm audit\`/Dependabot, image scanning with Trivy or the registry's scanner).
2. A **migration job** (\`prisma migrate deploy\`) runs once per release before the new pods roll out.
3. A rolling (or canary) deployment replaces pods gated by readiness, with resource requests/limits and at least two replicas.
4. Rollback means redeploying the previous image; migrations are written to be backwards compatible (expand and contract), so the old version still works.

Set \`NODE_ENV=production\`, and size the heap for the container (\`--max-old-space-size\` around 75% of the memory limit) if you need more control than Node's container-aware defaults.`,
      code: {
        language: "dockerfile",
        filename: "Dockerfile",
        code: `# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --from=build --chown=node:node /app/package.json ./
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]`,
      },
    },
  ],

  syntax: {
    body: "A production `main.ts` for NestJS 11 on Express 5 (display only).",
    code: {
      language: "typescript",
      filename: "src/main.ts",
      code: `async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true, rawBody: true });
  const config = app.get(ConfigService);

  app.useLogger(app.get(Logger));                     // nestjs-pino
  app.set("trust proxy", config.get<number>("TRUST_PROXY_HOPS", 1));
  app.use(helmet());
  app.enableCors({ origin: config.getOrThrow<string>("CORS_ORIGINS").split(","), credentials: true });
  app.useBodyParser("json", { limit: "100kb" });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.enableShutdownHooks();

  await app.listen(config.get<number>("PORT", 3000), "0.0.0.0");
}
bootstrap();`,
    },
  },

  examples: [
    {
      id: "throttle-trust-proxy",
      title: "Rate limiting and why trust proxy matters",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Fixed-window limiter, as the throttler does per tracker key
function createLimiter({ ttl, limit }) {
  const hits = new Map(); // key -> { windowStart, count }
  return (key, now) => {
    const entry = hits.get(key);
    if (!entry || now - entry.windowStart >= ttl) {
      hits.set(key, { windowStart: now, count: 1 });
      return 200;
    }
    entry.count++;
    return entry.count > limit ? 429 : 200;
  };
}

// Three different customers behind one load balancer (10.0.0.5)
const requests = [
  { lb: "10.0.0.5", xff: "203.0.113.7" },
  { lb: "10.0.0.5", xff: "198.51.100.2" },
  { lb: "10.0.0.5", xff: "192.0.2.44" },
  { lb: "10.0.0.5", xff: "203.0.113.7" },
];

for (const trustProxy of [false, true]) {
  const limit = createLimiter({ ttl: 1000, limit: 2 });
  const statuses = requests.map((r, i) => limit(trustProxy ? r.xff : r.lb, i * 10));
  console.log("trust proxy " + trustProxy + ":", statuses.join(" "));
}`,
      expectedOutput: `trust proxy false: 200 200 429 429
trust proxy true: 200 200 200 200`,
      explanation: "Without `trust proxy`, `req.ip` is the load balancer, so all customers share one bucket and legitimate users get 429s. With it, the client IP from `X-Forwarded-For` is used. Set it to the exact number of proxy hops: trusting every hop lets attackers forge the header and dodge limits.",
    },
    {
      id: "log-redaction",
      title: "Redacting secrets before logs leave the process",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// pino's redact option takes paths; this models the idea with key names at any depth
const SENSITIVE = new Set(["authorization", "cookie", "password", "token", "refreshtoken", "cardnumber"]);

function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SENSITIVE.has(k.toLowerCase()) ? "[Redacted]" : redact(v);
    }
    return out;
  }
  return value;
}

const logLine = {
  level: 30,
  reqId: "7f3a",
  req: { method: "POST", url: "/auth/login", headers: { Authorization: "Bearer eyJhbGci...", "user-agent": "curl/8.7" } },
  body: { email: "ada@example.com", password: "hunter2" },
  payments: [{ id: "p1", cardNumber: "4242424242424242", amountCents: 1299 }],
};

console.log(JSON.stringify(redact(logLine)));`,
      expectedOutput: `{"level":30,"reqId":"7f3a","req":{"method":"POST","url":"/auth/login","headers":{"Authorization":"[Redacted]","user-agent":"curl/8.7"}},"body":{"email":"ada@example.com","password":"[Redacted]"},"payments":[{"id":"p1","cardNumber":"[Redacted]","amountCents":1299}]}`,
      explanation: "Logs are copied to vendors, backups and laptops, so a secret written once is effectively leaked. In `nestjs-pino`, configure `pinoHttp.redact` with explicit paths such as `req.headers.authorization` and `req.headers.cookie`, and avoid logging request bodies on auth and payment routes altogether. E-mail addresses are personal data too; decide deliberately whether to keep them.",
    },
    {
      id: "graceful-shutdown",
      title: "Graceful shutdown: finishing in-flight requests",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = [];

function createServer() {
  let accepting = true;
  const inFlight = new Set();
  return {
    async handle(id, ms) {
      if (!accepting) { log.push(id + " refused (503)"); return; }
      const p = sleep(ms).then(() => { log.push(id + " completed"); inFlight.delete(p); });
      inFlight.add(p);
      return p;
    },
    async close() {
      accepting = false;                 // like server.close(): stop accepting new connections
      log.push("server closing, waiting for " + inFlight.size + " request(s)");
      await Promise.all(inFlight);
      log.push("server closed");
    },
  };
}

const server = createServer();
const db = { async disconnect() { log.push("prisma disconnected"); } };

async function onSigterm() {
  log.push("SIGTERM: readiness -> 503");
  await sleep(5);                        // preStop / endpoint propagation delay
  await server.close();                  // HTTP first ...
  await db.disconnect();                 // ... then dependencies (onApplicationShutdown)
  log.push("exit 0");
}

server.handle("req-1", 20);
server.handle("req-2", 40);
const shutdown = onSigterm();
await sleep(10);
server.handle("req-3", 5);               // arrives after close began
await shutdown;
console.log(log.join("\\n"));`,
      expectedOutput: `SIGTERM: readiness -> 503
server closing, waiting for 2 request(s)
req-3 refused (503)
req-1 completed
req-2 completed
server closed
prisma disconnected
exit 0`,
      explanation: "The order matters: stop receiving traffic, drain in-flight work, then close dependencies that requests still use. If the database were closed first, req-1 and req-2 would fail. `app.enableShutdownHooks()` gives you this sequence through Nest lifecycle hooks; Kubernetes must allow enough `terminationGracePeriodSeconds` for the slowest request.",
    },
    {
      id: "config-module",
      title: "Real-world: validated, typed configuration",
      level: "real-world",
      language: "typescript",
      filename: "src/config/env.validation.ts",
      code: `export class Env {
  @IsIn(["development", "test", "production"]) NODE_ENV: "development" | "test" | "production";
  @Type(() => Number) @IsInt() @Min(1) @Max(65535) PORT = 3000;
  @IsUrl({ protocols: ["postgresql", "postgres"], require_tld: false }) DATABASE_URL: string;
  @IsUrl({ protocols: ["redis", "rediss"], require_tld: false }) REDIS_URL: string;
  @IsString() @MinLength(32) JWT_ACCESS_SECRET: string;
  @IsString() CORS_ORIGINS: string;
  @Type(() => Number) @IsInt() @Min(0) TRUST_PROXY_HOPS = 1;
}

export function validate(raw: Record<string, unknown>) {
  const env = plainToInstance(Env, raw, { enableImplicitConversion: false });
  const errors = validateSync(env, { skipMissingProperties: false, whitelist: true });
  if (errors.length) {
    const lines = errors.map((e) => \`- \${e.property}: \${Object.values(e.constraints ?? {}).join(", ")}\`);
    throw new Error(\`Invalid environment configuration:\\n\${lines.join("\\n")}\`);
  }
  return env;
}

// app.module.ts
ConfigModule.forRoot({ isGlobal: true, cache: true, validate });

// usage: typed and fail-fast
constructor(private readonly config: ConfigService<Env, true>) {}
const origins = this.config.get("CORS_ORIGINS", { infer: true }).split(",");`,
      explanation: "The process refuses to start with a readable list of what is wrong, so a misconfigured deploy fails its readiness gate and never receives traffic. Error messages list variable names, never values, because values may be secrets.",
    },
  ],

  internals: `**Signals and PID 1**: in a container the first process receives \`SIGTERM\` from the runtime. Node installs no default handler that runs your cleanup; \`app.enableShutdownHooks()\` registers \`process.on('SIGTERM')\` (and other signals) handlers that call \`app.close()\`. \`app.close()\` calls \`onModuleDestroy\` on all providers, then \`beforeApplicationShutdown(signal)\`, closes the HTTP adapter (Node's \`server.close()\` stops accepting and waits for active connections; idle keep-alive sockets are closed), and finally \`onApplicationShutdown(signal)\`. Shells (\`sh -c\`) and \`npm start\` may not forward signals, so the process would be \`SIGKILL\`ed after the grace period with requests still in flight.

**Kubernetes termination**: removing a pod from Service endpoints and sending \`SIGTERM\` happen in parallel, so for a moment new requests can still arrive after the signal. A short \`preStop\` sleep or a few seconds of "not ready but still serving" closes that gap.

**Throttler internals**: \`ThrottlerGuard\` builds a key from the controller, handler, throttler name and tracker (hashed), calls \`storage.increment(key, ttl, limit, blockDuration, name)\` and compares \`totalHits\` with the limit, setting \`X-RateLimit-*\` / \`Retry-After\` headers. The Redis storage implements \`increment\` with an atomic Lua script, so concurrent replicas cannot race.`,

  mistakes: [
    {
      title: "CORS that reflects any origin with credentials",
      explanation: "`origin: true` with `credentials: true` lets any website make authenticated requests from a logged-in user's browser and read the responses. Use an explicit allow-list.",
      wrong: { language: "typescript", code: `app.enableCors({ origin: true, credentials: true });` },
      right: { language: "typescript", code: `app.enableCors({ origin: ["https://shop.example", "https://admin.shop.example"], credentials: true });` },
    },
    {
      title: "In-memory throttling with several replicas",
      explanation: "Each instance counts separately, so the effective limit is multiplied by the replica count and changes during autoscaling. Use a shared Redis storage.",
    },
    {
      title: "Starting with `npm start` and no shutdown hooks",
      explanation: "Signals may not reach Node, lifecycle hooks never run, and every deploy cuts off in-flight requests. Use `CMD [\"node\", \"dist/main.js\"]` and `app.enableShutdownHooks()`.",
      wrong: { language: "dockerfile", code: `CMD npm run start:prod` },
      right: { language: "dockerfile", code: `USER node
CMD ["node", "dist/main.js"]` },
    },
    {
      title: "Checking the database in the liveness probe",
      explanation: "A short database outage then restarts every pod at once, turning a dependency blip into a full outage and a thundering herd on recovery. Liveness checks only the process; readiness checks dependencies.",
    },
    {
      title: "Secrets in the image or repository",
      explanation: "`ENV JWT_SECRET=...` in a Dockerfile or a committed `.env` is readable by anyone with the image or repo, forever (layers and git history keep it). Inject secrets at runtime from a secret manager and rotate any that leaked.",
    },
  ],

  bestPractices: [
    "Configure security once in `main.ts`: helmet, CORS allow-list, body limits, trust proxy, global ValidationPipe with whitelist.",
    "Apply a global ThrottlerGuard with Redis storage and stricter limits on authentication and expensive endpoints.",
    "Validate configuration at boot with a schema and inject secrets at runtime from a secret manager.",
    "Log JSON to stdout with request ids and explicit redaction; never log tokens, cookies or passwords.",
    "Separate liveness from readiness, enable shutdown hooks and drain before closing dependencies.",
    "Build a multi-stage, non-root Node 24 image once per commit, scan it, migrate once per release and roll out gated by readiness.",
    "Keep dependencies patched (Dependabot/Renovate, `npm audit` in CI) and review the OWASP API Security Top 10 before launch.",
  ],

  interview: [
    {
      question: "Walk through what happens when Kubernetes terminates a pod running a Nest API, and how you avoid dropped requests.",
      answer: "The pod is marked terminating, endpoint removal starts and, in parallel, the container receives SIGTERM (after any `preStop` hook). With `enableShutdownHooks()`, Nest calls `onModuleDestroy`, `beforeApplicationShutdown` (where readiness can start failing), closes the HTTP server so it stops accepting connections while in-flight requests finish, then `onApplicationShutdown` closes Prisma, Redis and queue connections. A short `preStop` sleep covers the endpoint-propagation race, the process runs as PID 1 via `node dist/main.js` so it receives the signal, and `terminationGracePeriodSeconds` exceeds the slowest request; otherwise SIGKILL ends it.",
      level: "advanced",
    },
    {
      question: "How do you rate-limit login attempts effectively in a horizontally scaled Nest API?",
      answer: "Use `@nestjs/throttler` with a shared Redis storage so counters are global, configure `trust proxy` correctly so the client IP is real, and apply stricter `@Throttle` limits to the login route with a tracker combining IP and the submitted e-mail (so neither distributed IPs against one account nor one IP against many accounts get through). Add exponential lockout or CAPTCHA after repeated failures, keep generic error messages, log failures with the request id, and put a WAF or CDN rate rule in front for volumetric attacks.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "validate-env",
      title: "Validate environment configuration",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `validateEnv(env)` where `env` is an object of strings (like `process.env`). Rules:\n- `NODE_ENV`: required, one of `development`, `test`, `production`.\n- `PORT`: optional, default `3000`; if present it must be an integer string between 1 and 65535. Return it as a number.\n- `DATABASE_URL`: required, must start with `postgresql://` or `postgres://`.\n- `JWT_SECRET`: required, at least 32 characters.\n- `CORS_ORIGINS`: optional, comma-separated; return an array of trimmed, non-empty entries (default `[]`). In `production` it is **required** and must not contain `*`.\n\nIf any rule fails, return `{ ok: false, errors }` where `errors` is a **sorted** array of the failing variable names (each name once). Otherwise return `{ ok: true, config: { nodeEnv, port, databaseUrl, jwtSecret, corsOrigins } }`. Never include values in errors.",
      requirements: ["Collect all errors, not just the first", "Errors contain names only, sorted", "Apply defaults and conversions on success"],
      starter: `function validateEnv(env) {
  return { ok: true, config: { nodeEnv: env.NODE_ENV, port: env.PORT, databaseUrl: env.DATABASE_URL, jwtSecret: env.JWT_SECRET, corsOrigins: env.CORS_ORIGINS } };
}
`,
      hints: [
        "Push a variable name into an `errors` array for each failed rule, then check `errors.length` at the end.",
        "For PORT use `/^\\d+$/.test(value)` before converting with `Number`.",
        "Parse origins with `split(\",\").map((s) => s.trim()).filter(Boolean)` and check `includes(\"*\")` when `NODE_ENV` is production.",
      ],
      tests: [
        { description: "valid development config with defaults", call: `validateEnv({ NODE_ENV: "development", DATABASE_URL: "postgresql://localhost/shop", JWT_SECRET: "x".repeat(32) })`, expected: { ok: true, config: { nodeEnv: "development", port: 3000, databaseUrl: "postgresql://localhost/shop", jwtSecret: "x".repeat(32), corsOrigins: [] } } },
        { description: "multiple errors, sorted, names only", call: `validateEnv({ NODE_ENV: "prod", PORT: "70000", DATABASE_URL: "mysql://x", JWT_SECRET: "short" })`, expected: { ok: false, errors: ["DATABASE_URL", "JWT_SECRET", "NODE_ENV", "PORT"] } },
        { description: "production requires CORS without wildcard", call: `validateEnv({ NODE_ENV: "production", DATABASE_URL: "postgres://db/shop", JWT_SECRET: "y".repeat(40), CORS_ORIGINS: "https://shop.example, *" })`, expected: { ok: false, errors: ["CORS_ORIGINS"] } },
        { description: "production valid with parsed origins", call: `validateEnv({ NODE_ENV: "production", PORT: "8080", DATABASE_URL: "postgres://db/shop", JWT_SECRET: "y".repeat(40), CORS_ORIGINS: " https://shop.example ,https://admin.shop.example," })`, expected: { ok: true, config: { nodeEnv: "production", port: 8080, databaseUrl: "postgres://db/shop", jwtSecret: "y".repeat(40), corsOrigins: ["https://shop.example", "https://admin.shop.example"] } } },
        { description: "production missing CORS", call: `validateEnv({ NODE_ENV: "production", DATABASE_URL: "postgres://db/shop", JWT_SECRET: "y".repeat(40) })`, expected: { ok: false, errors: ["CORS_ORIGINS"] }, hidden: true },
        { description: "non-integer port", call: `validateEnv({ NODE_ENV: "test", PORT: "80.5", DATABASE_URL: "postgres://db/t", JWT_SECRET: "z".repeat(32) })`, expected: { ok: false, errors: ["PORT"] }, hidden: true },
        { description: "everything missing", call: `validateEnv({})`, expected: { ok: false, errors: ["DATABASE_URL", "JWT_SECRET", "NODE_ENV"] }, hidden: true },
      ],
      solution: `function validateEnv(env) {
  const errors = [];
  const nodeEnv = env.NODE_ENV;
  if (!["development", "test", "production"].includes(nodeEnv)) errors.push("NODE_ENV");

  let port = 3000;
  if (env.PORT !== undefined) {
    const n = Number(env.PORT);
    if (!/^\\d+$/.test(env.PORT) || n < 1 || n > 65535) errors.push("PORT");
    else port = n;
  }

  const databaseUrl = env.DATABASE_URL;
  if (typeof databaseUrl !== "string" || !/^postgres(ql)?:\\/\\//.test(databaseUrl)) errors.push("DATABASE_URL");

  const jwtSecret = env.JWT_SECRET;
  if (typeof jwtSecret !== "string" || jwtSecret.length < 32) errors.push("JWT_SECRET");

  const corsOrigins = (env.CORS_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (nodeEnv === "production" && (corsOrigins.length === 0 || corsOrigins.includes("*"))) errors.push("CORS_ORIGINS");

  if (errors.length) return { ok: false, errors: [...new Set(errors)].sort() };
  return { ok: true, config: { nodeEnv, port, databaseUrl, jwtSecret, corsOrigins } };
}`,
      explanation: "Collecting every error makes a broken deploy fixable in one iteration, and reporting names only keeps secrets out of logs. Environment-dependent rules (strict CORS in production) belong in the same validation, so a production pod can never start with a development-grade policy. `ConfigModule.forRoot({ validate })` calls a function like this at boot.",
    },
    {
      kind: "self-check",
      id: "production-dockerfile",
      title: "Review and fix a production Dockerfile",
      difficulty: "medium",
      language: "dockerfile",
      prompt: "Rewrite this Dockerfile for production and list what you changed and why.\n\n```dockerfile\nFROM node:latest\nWORKDIR /app\nCOPY . .\nRUN npm install\nRUN npm run build\nENV DATABASE_URL=postgresql://admin:secret@db/shop\nCMD npm run start:prod\n```",
      requirements: ["Pinned Node 24 base image", "Multi-stage with production dependencies only", "Non-root user, exec-form CMD, no secrets"],
      hints: [
        "Copy `package*.json` first and run `npm ci` so dependency layers are cached.",
        "Prune dev dependencies in the build stage and copy only what the runtime needs.",
      ],
      checklist: [
        "Base image is a pinned Node 24 LTS variant (e.g. `node:24-bookworm-slim`), not `latest`",
        "`npm ci` with the lockfile replaces `npm install`, and dependency install is cached before `COPY . .`",
        "The runtime stage contains only `dist`, production `node_modules` and required assets",
        "`DATABASE_URL` and other secrets are removed from the image and provided at runtime",
        "`USER node` is set and `CMD [\"node\", \"dist/main.js\"]` uses exec form",
        "A `.dockerignore` excludes `node_modules`, `.git`, `.env` and test output",
      ],
      solution: `# .dockerignore: node_modules, dist, .git, .env*, coverage, test

FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/prisma ./prisma
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]

# DATABASE_URL comes from the orchestrator (Kubernetes Secret / secret manager) at runtime.`,
      explanation: "Pinned, slim images make builds reproducible and reduce attack surface; layer ordering keeps rebuilds fast; non-root limits the blast radius of an RCE; exec-form CMD makes Node PID 1 so SIGTERM reaches `enableShutdownHooks`; and secrets never become part of an image layer that anyone with registry access can read.",
    },
  ],

  quiz: [
    {
      id: "q-sec-cors",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A strict CORS configuration protects the API from requests made by scripts such as curl or a malicious server.",
      answer: false,
      explanation: "CORS is enforced by browsers only. It protects users' browsers from cross-origin reads; authentication, authorisation and rate limiting protect the API.",
    },
    {
      id: "q-sec-throttle-ttl",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In `@nestjs/throttler` v6, `{ ttl: 60000, limit: 10 }` means:",
      options: ["10 requests per 60,000 seconds", "10 requests per minute", "60,000 requests per 10 seconds", "10 requests per hour"],
      answer: 1,
      explanation: "`ttl` is in milliseconds since v5; use `seconds()`/`minutes()` helpers to avoid confusion.",
    },
    {
      id: "q-sec-shutdown",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "During every rolling deploy, a few requests fail with connection resets, and `onApplicationShutdown` logs never appear. What is missing?",
      options: ["`app.enableCors()`", "`app.enableShutdownHooks()` (and running Node directly so it receives SIGTERM)", "A larger connection pool", "`helmet()`"],
      answer: 1,
      explanation: "Without shutdown hooks, Nest ignores SIGTERM, so connections are cut when the container is killed.",
    },
    {
      id: "q-sec-liveness",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which check belongs in the liveness probe?",
      options: ["PostgreSQL ping", "Redis ping", "Only that the process responds (event loop alive)", "Calling the payment provider"],
      answer: 2,
      explanation: "Liveness failures restart the pod; dependency outages should only remove it from traffic via readiness.",
    },
    {
      id: "q-sec-whitelist",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which `ValidationPipe` option strips properties that are not declared in the DTO, preventing mass assignment? (one word)",
      accepted: ["whitelist"],
      explanation: "`whitelist: true` strips unknown properties; `forbidNonWhitelisted: true` rejects the request instead.",
    },
  ],

  recap: [
    "Harden HTTP in `main.ts`: helmet, CORS allow-list, body limits, correct trust proxy, ValidationPipe with whitelist.",
    "`@nestjs/throttler` (ttl in ms) with Redis storage and stricter limits on auth routes; 429 with Retry-After.",
    "Validate config at boot; inject secrets at runtime from a manager; never bake them into images or logs.",
    "pino JSON logs with request ids and redaction; Terminus liveness vs readiness; shutdown hooks with draining.",
    "Multi-stage, non-root Node 24 image with exec-form CMD, built once, scanned, migrated once and rolled out behind readiness.",
  ],

  flashcards: [
    { id: "fc-sec-trust", kind: "concept", front: "Why set `trust proxy` behind a load balancer?", back: "So `req.ip` is the real client from `X-Forwarded-For` (rate limits, audit logs); set it to the exact hop count to prevent spoofing." },
    { id: "fc-sec-hooks", kind: "syntax", front: "Enable graceful shutdown in Nest?", back: "`app.enableShutdownHooks()`; then `onModuleDestroy`, `beforeApplicationShutdown`, `onApplicationShutdown` run on SIGTERM." },
    { id: "fc-sec-probes", kind: "concept", front: "Liveness vs readiness?", back: "Liveness: is the process alive (restart if not). Readiness: can it serve traffic now (dependencies OK); failing removes it from the load balancer." },
    { id: "fc-sec-cmd", kind: "mistake", front: "Why `CMD [\"node\", \"dist/main.js\"]` instead of `npm start`?", back: "Exec form makes Node PID 1 so it receives SIGTERM directly; npm/shell wrappers may not forward signals." },
  ],

  references: [
    { label: "NestJS: Helmet", url: "https://docs.nestjs.com/security/helmet" },
    { label: "NestJS: CORS", url: "https://docs.nestjs.com/security/cors" },
    { label: "NestJS: Rate limiting", url: "https://docs.nestjs.com/security/rate-limiting" },
    { label: "NestJS: Configuration", url: "https://docs.nestjs.com/techniques/configuration" },
    { label: "NestJS: Lifecycle events (shutdown hooks)", url: "https://docs.nestjs.com/fundamentals/lifecycle-events" },
    { label: "NestJS: Health checks (Terminus)", url: "https://docs.nestjs.com/recipes/terminus" },
    { label: "OWASP API Security Top 10 (2023)", url: "https://owasp.org/API-Security/editions/2023/en/0x11-t10/" },
    { label: "Kubernetes: Pod termination", url: "https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-termination" },
  ],
};

export default securityProductionDeployment;
