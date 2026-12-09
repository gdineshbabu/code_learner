import type { Lesson } from "@/types/content";

const environmentVariables: Lesson = {
  slug: "environment-variables",
  title: "Environment Variables and Configuration",
  level: "intermediate",
  minutes: 35,
  summary: "Configure Node services through the environment: process.env semantics, built-in .env loading (--env-file, process.loadEnvFile), precedence, schema validation that fails fast, NODE_ENV pitfalls and secrets management.",
  objectives: [
    "Explain how process.env is populated, inherited and why every value is a string",
    "Load .env files with Node's built-in `--env-file`, `--env-file-if-exists` and `process.loadEnvFile()`",
    "Validate configuration once at startup and expose a typed, frozen config object",
    "Keep secrets out of source control and out of images, and know where they belong in production",
  ],
  keyConcepts: ["process.env", "12-factor config", "--env-file", "process.loadEnvFile", "util.parseEnv", "Fail fast", "Schema validation (zod)", "NODE_ENV", "Secret managers"],

  what: `An **environment variable** is a key/value string that the operating system hands to a process when it starts. In Node they appear on \`process.env\`, a plain-looking object whose values are **always strings** (or \`undefined\` when unset).

**Configuration** is everything that varies between deployments of the same code: the port, database URL, log level, API keys, feature flags. The [Twelve-Factor App](https://12factor.net/config) methodology says to store that configuration **in the environment**, not in the code, so the exact same build artifact runs in development, staging and production.

Since Node 20.6 the runtime can also load a \`.env\` file itself (\`node --env-file=.env app.js\`), so the \`dotenv\` package is no longer required for the common case.`,

  why: `Configuration bugs are among the most common causes of outages, and they usually show up late and far from the cause:

- \`PORT\` is read as \`"8080"\` and \`port + 1\` becomes \`"80801"\`.
- \`DEBUG=false\` turns debugging **on**, because \`Boolean("false")\` is \`true\`.
- A missing \`DATABASE_URL\` is only noticed on the first request, an hour after a "successful" deploy.
- An API key committed in \`.env\` ends up in Git history and in a public Docker image layer.

Reading the environment in one place, converting and validating it at startup, and crashing immediately with a clear message turns these into five-second fixes instead of production incidents.`,

  how: `1. When a shell, container runtime or process manager starts \`node\`, the OS copies its environment block into the new process. libuv/Node expose it as \`process.env\`.
2. With \`--env-file=.env\`, Node parses that file **before your code runs** and adds variables that are **not already set**; real environment variables win.
3. Your \`config\` module reads \`process.env\` once, coerces strings to numbers, booleans and enums, applies defaults, validates everything (for example with a zod schema) and either exports a frozen object or prints every problem and exits with code 1.
4. The rest of the application imports \`config\`, never \`process.env\` directly, so it gets real types (\`config.port\` is a \`number\`).
5. Child processes started with \`child_process\` inherit a copy of \`process.env\` unless you pass a custom \`env\` option.`,

  subtopics: [
    {
      title: "process.env: strings, copies and inheritance",
      body: `- Every value is a string. Assigning \`process.env.PORT = 8080\` stores \`"8080"\`; assigning \`undefined\` stores the string \`"undefined"\`. Use \`delete process.env.KEY\` to unset.
- \`process.env\` is a copy of the environment taken at startup. Changing it affects the current process and children spawned **afterwards**; it never changes the parent shell.
- On Windows keys are case-insensitive (\`process.env.path\` equals \`process.env.PATH\`); on Linux and macOS they are case-sensitive.
- Reading \`process.env\` goes through a C++ interceptor, so it is slower than a normal object property. Read it once at startup, not in hot paths.`,
      code: {
        language: "javascript",
        code: `process.env.PORT = 8080;
console.log(typeof process.env.PORT); // string
process.env.TOKEN = undefined;
console.log(process.env.TOKEN);       // undefined (the 9-character string!)
delete process.env.TOKEN;
console.log("TOKEN" in process.env);  // false`,
      },
    },
    {
      title: "Built-in .env loading: --env-file, --env-file-if-exists, process.loadEnvFile",
      body: `| API | Since | Behaviour |
|---|---|---|
| \`node --env-file=.env app.js\` | 20.6 | Load the file before the program starts; error if it is missing |
| \`node --env-file-if-exists=.env.local app.js\` | 22.9 | Same, but silently skip a missing file |
| \`process.loadEnvFile(path = ".env")\` | 20.12 / 21.7 | Load at runtime from code |
| \`util.parseEnv(text)\` | 20.12 / 21.7 | Parse dotenv text into an object, without touching \`process.env\` |

The format supports \`KEY=value\`, \`# comments\`, single/double/backtick quotes, multi-line double-quoted values and an optional \`export \` prefix. Flags can be repeated; later files override earlier ones, but **variables already present in the environment always win** over file values. Node does **not** expand \`\${OTHER}\` references; use \`dotenv-expand\` or set full values if you need that.`,
      code: {
        language: "bash",
        code: `# .env contains: PORT=3000
PORT=9000 node --env-file=.env -e 'console.log(process.env.PORT)'
# 9000   <- the real environment wins over the file

node --env-file=.env --env-file-if-exists=.env.local server.js
# .env.local (if present) overrides .env, the shell overrides both`,
      },
    },
    {
      title: "Validate once at startup and fail fast",
      body: `Treat the environment as **untrusted input**, exactly like a request body. A config module should:

1. Read every variable the app needs in one place.
2. Coerce types explicitly (\`Number\`, an explicit boolean parser, enum checks).
3. Apply defaults only where a safe default exists (\`PORT\`, \`LOG_LEVEL\`); require secrets and URLs.
4. Collect **all** errors, print them, and \`process.exit(1)\` before opening any ports.
5. Export a frozen, typed object.

Crashing on boot is a feature: the orchestrator (Kubernetes, systemd, a PaaS) marks the deploy as failed and keeps the old version running, instead of a half-configured service accepting traffic.`,
    },
    {
      title: "NODE_ENV: what it really means",
      body: `\`NODE_ENV\` is a **convention**, not a Node feature: Node itself ignores it. Libraries read it: Express enables view caching and terser error pages when it equals \`"production"\`, React and many bundlers strip development checks, and some packages skip extra validation.

Pitfalls:

- Anything other than exactly \`"production"\` (e.g. \`"prod"\`, \`"Production"\`, \`"staging"\`) gives you development behaviour, often slower.
- \`npm ci\`/\`npm install\` skip devDependencies when \`NODE_ENV=production\` is set at install time (equivalent to \`--omit=dev\`), which breaks build steps that need TypeScript or bundlers.
- Do not use \`NODE_ENV\` as your deployment-environment switch (\`staging\` vs \`production\`). Run staging with \`NODE_ENV=production\` too, and use a separate variable such as \`APP_ENV\` or explicit settings (\`LOG_LEVEL\`, \`FEATURE_X\`).`,
    },
    {
      title: "Secrets management",
      body: `- Never commit \`.env\`. Commit a \`.env.example\` with every key and safe dummy values, and add \`.env*\` (except the example) to \`.gitignore\` **and** \`.dockerignore\`.
- Never bake secrets into images (\`ENV API_KEY=...\` in a Dockerfile, or \`COPY .env\`): image layers are readable by anyone who can pull the image.
- In production inject secrets at runtime from a secret store: AWS Secrets Manager / SSM Parameter Store, GCP Secret Manager, Azure Key Vault, HashiCorp Vault, or Kubernetes \`Secret\` objects mounted as env vars or files.
- Environment variables are visible to the whole process, its children and crash dumps, and may be printed by debug tooling. For highly sensitive values prefer mounted files (\`/run/secrets/db_password\`) read once at startup, and rotate secrets regularly.
- If a secret leaks into Git, **rotate it**; rewriting history does not un-leak it.`,
    },
  ],

  syntax: {
    body: "The everyday building blocks:",
    code: {
      language: "javascript",
      code: `// Start-up flags (no dependency needed)
// node --env-file=.env --env-file-if-exists=.env.local src/server.js

import { parseEnv } from "node:util";

process.loadEnvFile();                       // loads ./.env into process.env (no override)
const vars = parseEnv("A=1\\nB=\\"two words\\""); // { A: '1', B: 'two words' }

const port = Number(process.env.PORT ?? 3000);        // explicit conversion
const debug = process.env.DEBUG === "true";             // explicit boolean
const env = process.env.APP_ENV ?? "development";

// Pass a controlled environment to a child process
import { spawn } from "node:child_process";
spawn("node", ["worker.js"], { env: { ...process.env, WORKER_ID: "1" } });`,
    },
  },

  examples: [
    {
      id: "env-strings",
      title: "Every environment value is a string",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A plain object stands in for process.env; real values are strings too.
const env = { PORT: "8080", DEBUG: "false", WORKERS: "" };

console.log(typeof env.PORT, env.PORT + 1); // string concatenation, not addition
console.log(Boolean(env.DEBUG));             // any non-empty string is truthy
console.log(Number(env.WORKERS));            // empty string converts to 0
console.log(env.MISSING);                    // unset variables are undefined

// Correct conversions
console.log(Number(env.PORT) + 1, env.DEBUG === "true");`,
      expectedOutput: `string 80801
true
0
undefined
8081 false`,
      explanation: "The four classic bugs in one snippet: string concatenation, `\"false\"` being truthy, empty strings silently becoming `0`, and missing variables being `undefined`. Explicit conversion (`Number(...)`, comparing to `\"true\"`) plus validation fixes all of them.",
    },
    {
      id: "fail-fast-config",
      title: "A fail-fast config loader that reports every problem",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const LEVELS = ["debug", "info", "warn", "error"];

function loadConfig(env) {
  const errors = [];

  const port = Number(env.PORT ?? "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    errors.push(\`PORT must be an integer 1-65535 (got "\${env.PORT}")\`);
  }

  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) errors.push("DATABASE_URL is required");

  const logLevel = env.LOG_LEVEL ?? "info";
  if (!LEVELS.includes(logLevel)) {
    errors.push(\`LOG_LEVEL must be one of \${LEVELS.join(", ")} (got "\${logLevel}")\`);
  }

  if (errors.length) throw new Error("Invalid configuration:\\n- " + errors.join("\\n- "));
  return Object.freeze({ port, databaseUrl, logLevel });
}

console.log(loadConfig({ DATABASE_URL: "postgres://db/app" }));

try {
  loadConfig({ PORT: "abc", LOG_LEVEL: "verbose" });
} catch (err) {
  console.log(err.message); // in Node: console.error(err.message); process.exit(1);
}`,
      expectedOutput: `{ port: 3000, databaseUrl: 'postgres://db/app', logLevel: 'info' }
Invalid configuration:
- PORT must be an integer 1-65535 (got "abc")
- DATABASE_URL is required
- LOG_LEVEL must be one of debug, info, warn, error (got "verbose")`,
      explanation: "Collecting all errors before throwing means one failed deploy shows every misconfiguration at once, instead of one per attempt. `Object.freeze` stops code elsewhere from mutating config at runtime. In a real service the `catch` prints to stderr and exits with code 1 before any server starts listening.",
    },
    {
      id: "zod-config",
      title: "Advanced: a typed config module with zod",
      level: "advanced",
      language: "typescript",
      filename: "src/config.ts",
      code: `import * as z from "zod"; // zod 4

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url(),
  LOG_LEVEL: z.enum(["trace", "debug", "info", "warn", "error", "fatal"]).default("info"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  FEATURE_NEW_CHECKOUT: z.stringbool().default(false), // "true"/"1"/"yes"/"on" -> true
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment:\\n" + z.prettifyError(parsed.error));
  process.exit(1);
}

const env = parsed.data;
export const config = Object.freeze({
  env: env.NODE_ENV,
  port: env.PORT,
  databaseUrl: env.DATABASE_URL,
  logLevel: env.LOG_LEVEL,
  jwtSecret: env.JWT_SECRET,
  features: { newCheckout: env.FEATURE_NEW_CHECKOUT },
});
export type Config = typeof config;

// $ PORT=abc node --env-file=.env src/config.ts
// Invalid environment:
// ✖ Invalid input: expected number, received NaN
//   → at PORT
// (process exits with code 1)`,
      explanation: "The schema is the single source of truth: it documents every variable, coerces strings (`z.coerce.number`, `z.stringbool`), applies defaults and produces the TypeScript type for free. Node 24 can run this `.ts` file directly thanks to type stripping. Everything else imports `config`, so a typo such as `config.prot` is a compile error, while `process.env.PROT` would silently be `undefined`.",
    },
    {
      id: "env-files-real-world",
      title: "Real-world: local, test and production configuration without dotenv",
      level: "real-world",
      language: "bash",
      code: `# .env.example (committed): documents every key with safe values
PORT=3000
DATABASE_URL=postgres://app:app@localhost:5432/app
LOG_LEVEL=debug
JWT_SECRET=change-me-change-me-change-me-change-me

# .gitignore and .dockerignore
.env
.env.*
!.env.example

# package.json scripts
#   "dev":   "node --watch --env-file=.env --env-file-if-exists=.env.local src/server.ts"
#   "test":  "node --env-file=.env.test --test"
#   "start": "node src/server.ts"          <- production: no .env file at all

# Production (Kubernetes): values come from a ConfigMap and a Secret
#   envFrom:
#     - configMapRef: { name: api-config }
#     - secretRef:    { name: api-secrets }

$ PORT=4000 npm run dev
# Server listening on http://localhost:4000   (shell beats .env.local beats .env)`,
      explanation: "Each environment gets its configuration from the right source: files for local development and tests, the orchestrator for production. The production start script deliberately loads no file, so a stray `.env` in the image cannot override real settings. The precedence rule (real environment > later file > earlier file) lets developers override one value without editing files.",
    },
  ],

  internals: `### Where process.env comes from

On POSIX systems \`execve()\` passes an \`envp\` array of \`KEY=value\` C strings to the new process. Node does not copy it into a normal JavaScript object; \`process.env\` is an object backed by **property interceptors** that call \`getenv\`/\`setenv\` (via libuv's \`uv_os_getenv\`/\`uv_os_setenv\`) on every access. That is why assignments are coerced to strings, why reads are comparatively slow, and why \`process.env\` changes are visible to native addons and spawned children.

### How --env-file is applied

The flag is handled in C++ during bootstrap, **before** any user JavaScript (including \`--import\` preloads) runs. Node's dotenv parser builds a key/value map from each file in order (later files overwrite earlier keys in the map), then sets each key only if it is **not already present** in the real environment. \`process.loadEnvFile()\` uses the same parser and the same no-override rule; \`util.parseEnv()\` returns the map without applying it. Because the values are in \`process.env\` before startup, they also affect Node options read from the environment, such as \`NODE_OPTIONS\`.

### Workers and children

\`worker_threads\` workers get their own copy of \`process.env\` by default (\`env: process.env\` snapshot); pass \`env: SHARE_ENV\` to share one. \`child_process.spawn\` passes \`options.env\` (default \`process.env\`) to the OS, so secrets present in the parent are inherited by every child unless you pass a filtered object.`,

  mistakes: [
    {
      title: "Treating environment values as numbers or booleans",
      explanation: "`process.env` values are strings. Arithmetic concatenates and `\"false\"` is truthy. Convert explicitly and validate.",
      wrong: { language: "javascript", code: `const port = process.env.PORT || 3000;\nserver.listen(port + 1);                 // "80801"\nif (process.env.CACHE) enableCache();    // CACHE=false still enables it` },
      right: { language: "javascript", code: `const port = Number(process.env.PORT ?? 3000);\nserver.listen(port + 1);                 // 8081\nif (process.env.CACHE === "true") enableCache();` },
    },
    {
      title: "Reading process.env all over the codebase",
      explanation: "Scattered `process.env.X` reads make it impossible to know which variables the app needs, skip validation, and fail lazily (on the first request that touches the code path). Read and validate in one `config` module and import that.",
      wrong: { language: "javascript", code: `// deep inside a payment handler, first executed at 3 a.m.\nconst client = new Stripe(process.env.STRIPE_KEY); // undefined -> 401 from Stripe` },
      right: { language: "javascript", code: `// src/config.ts validates STRIPE_KEY at startup (exit 1 if missing)\nimport { config } from "./config.ts";\nconst client = new Stripe(config.stripeKey);` },
    },
    {
      title: "Committing .env or baking secrets into the image",
      explanation: "A `.env` file in Git or `COPY . .` without a `.dockerignore` ships secrets to everyone with repository or registry access, forever. Commit only `.env.example`, ignore `.env*` in both ignore files, and inject secrets at runtime.",
      wrong: { language: "dockerfile", code: `COPY . .\nENV STRIPE_KEY=sk_live_51H...` },
      right: { language: "dockerfile", code: `# .dockerignore contains .env*\nCOPY . .\n# STRIPE_KEY is injected at runtime by the orchestrator's secret store` },
    },
    {
      title: "Using NODE_ENV to mean the deployment environment",
      explanation: "Setting `NODE_ENV=staging` silently switches libraries such as Express into development mode, so staging behaves differently from production. Keep `NODE_ENV=production` for every deployed environment and use a separate `APP_ENV` (or explicit settings) for environment-specific behaviour.",
    },
    {
      title: "Expecting --env-file to override variables already set",
      explanation: "If `PORT` is already exported in your shell or set by the container, the value in `.env` is ignored. This is intentional (deploy-time values win), but surprises developers who edit `.env` and see no change. Check with `node -p process.env.PORT` and unset the shell variable.",
    },
  ],

  bestPractices: [
    "Read, coerce and validate all configuration in one module at startup; export a frozen, typed object.",
    "Fail fast: print every configuration error and exit with code 1 before listening on a port.",
    "Prefer Node's built-in `--env-file` / `--env-file-if-exists` for local development; load no file in production.",
    "Commit `.env.example`, ignore `.env*` in `.gitignore` and `.dockerignore`, and never put secrets in Dockerfiles.",
    "Keep `NODE_ENV=production` in every deployed environment; model staging vs production with separate variables.",
    "Inject secrets at runtime from a secret manager or Kubernetes Secrets, rotate them, and never log configuration values that are secrets.",
    "Pass an explicit, minimal `env` to child processes that run untrusted or third-party code.",
  ],

  interview: [
    {
      question: "Why does the Twelve-Factor methodology store configuration in environment variables?",
      answer: "Configuration is what varies between deploys, code is what stays the same. Putting config in the environment lets one immutable build artifact run in every environment, keeps secrets out of the repository, and is language- and OS-agnostic, so every platform (Docker, Kubernetes, PaaS, systemd) can supply it. The app should read it at startup and validate it.",
      level: "beginner",
    },
    {
      question: "How do you load a .env file in modern Node without dependencies, and what wins if a variable is set in both the file and the shell?",
      answer: "Use `node --env-file=.env app.js` (Node 20.6+), `--env-file-if-exists` (22.9+) for optional files, or `process.loadEnvFile()` from code; `util.parseEnv()` parses without applying. When the same key is in the environment and the file, the environment value wins; between multiple files, later files override earlier ones. Node does not expand `${VAR}` references.",
      level: "intermediate",
    },
    {
      question: "What does NODE_ENV=production actually change, and why should staging also use it?",
      answer: "Node itself ignores NODE_ENV. Libraries read it: Express caches views and hides stack traces, bundlers and React drop development checks, npm omits devDependencies on install. Because so much behaviour hangs off it, staging should use exactly `production` so it behaves like production; environment-specific differences belong in separate variables.",
      level: "intermediate",
    },
    {
      question: "Where should secrets live in production and why not in environment variables baked into the image?",
      answer: "In a secret store (Vault, AWS Secrets Manager, Kubernetes Secrets with encryption at rest) injected at runtime as env vars or mounted files. Baked-in values are readable from image layers by anyone who can pull the image, cannot be rotated without rebuilding, and end up in CI logs. Mounted files avoid exposing values to every child process and diagnostic dump, and support rotation.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-env-file",
      title: "Write a minimal .env parser",
      difficulty: "easy",
      language: "javascript",
      prompt: `Implement \`parseEnvFile(text)\` that returns an object of variables, similar to \`util.parseEnv\`:

- One \`KEY=VALUE\` per line; split on the **first** \`=\` only (values may contain \`=\`).
- Trim whitespace around keys and values.
- Ignore blank lines and lines starting with \`#\`.
- Strip one pair of matching surrounding quotes (\`"..."\` or \`'...'\`) from values.
- Ignore an optional leading \`export \` before the key.
- Later duplicate keys override earlier ones.`,
      requirements: ["Split on the first '=' only", "Skip comments and blank lines", "Strip matching quotes", "Support the `export ` prefix"],
      input: `parseEnvFile("# db\\nPORT=3000\\nURL=\\"postgres://h/db?a=b\\"")`,
      expectedOutput: `{ PORT: '3000', URL: 'postgres://h/db?a=b' }`,
      starter: `function parseEnvFile(text) {
  const out = {};
  for (const line of text.split("\\n")) {
    const [key, value] = line.split("=");
    out[key] = value;
  }
  return out;
}
`,
      hints: [
        "Use `line.indexOf(\"=\")` and `slice` instead of `split(\"=\")`, which breaks values that contain `=`.",
        "After trimming, check whether the value starts and ends with the same quote character (`\"` or `'`) and has length >= 2, then slice it off. Remove `export ` with `key.startsWith(\"export \")`.",
      ],
      tests: [
        { description: "basic pairs and comments", call: `parseEnvFile("# comment\\nPORT=3000\\n\\nHOST = localhost ")`, expected: { PORT: "3000", HOST: "localhost" } },
        { description: "values containing = and quotes", call: `parseEnvFile("URL=\\"postgres://h/db?a=b\\"\\nNAME='Ada Lovelace'")`, expected: { URL: "postgres://h/db?a=b", NAME: "Ada Lovelace" } },
        { description: "export prefix and duplicates", call: `parseEnvFile("export TOKEN=abc\\nLEVEL=info\\nLEVEL=debug")`, expected: { TOKEN: "abc", LEVEL: "debug" } },
        { description: "lines without = are ignored, empty values kept", call: `parseEnvFile("garbage\\nEMPTY=\\nQ=\\"\\"")`, expected: { EMPTY: "", Q: "" }, hidden: true },
      ],
      solution: `function parseEnvFile(text) {
  const out = {};
  for (const raw of text.split("\\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    let key = line.slice(0, eq).trim();
    if (key.startsWith("export ")) key = key.slice(7).trim();
    let value = line.slice(eq + 1).trim();
    const q = value[0];
    if (value.length >= 2 && (q === '"' || q === "'") && value.endsWith(q)) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}`,
      explanation: "Splitting on the first `=` is the key detail: connection strings and base64 secrets often contain `=`. Node's real parser (`util.parseEnv`) additionally handles inline comments after unquoted values, backtick quotes and multi-line double-quoted values with `\\n` escapes, but the core algorithm is this line-by-line scan.",
    },
    {
      kind: "code",
      id: "load-config",
      title: "Coerce and validate configuration",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`loadConfig(env)\` that converts a string-only environment object into typed config. Treat **empty strings as unset**.

| Variable | Rule | Default |
|---|---|---|
| \`PORT\` | integer 1-65535 | \`3000\` |
| \`DATABASE_URL\` | required; must start with \`postgres://\` or \`postgresql://\` | none |
| \`DEBUG\` | \`"true"\`/\`"1"\` → \`true\`, \`"false"\`/\`"0"\` → \`false\`, anything else is an error | \`false\` |

Return \`{ ok: true, config: { port, databaseUrl, debug } }\` or \`{ ok: false, errors: [...] }\` with one message per invalid variable, in the order PORT, DATABASE_URL, DEBUG. Use exactly these messages: \`"PORT must be an integer between 1 and 65535"\`, \`"DATABASE_URL is required"\`, \`"DATABASE_URL must be a postgres URL"\`, \`"DEBUG must be true, false, 1 or 0"\`.`,
      requirements: ["Empty strings count as unset", "Collect all errors, do not stop at the first", "Return typed values (number, boolean)"],
      starter: `function loadConfig(env) {
  return {
    ok: true,
    config: { port: env.PORT || 3000, databaseUrl: env.DATABASE_URL, debug: Boolean(env.DEBUG) },
  };
}
`,
      hints: [
        "Normalise first: `const get = (k) => (env[k] === undefined || env[k] === \"\" ? undefined : env[k]);`",
        "For PORT use `Number(value)` and `Number.isInteger`. For DEBUG use a lookup object `{ true: true, 1: true, false: false, 0: false }` and check `value in lookup`.",
      ],
      tests: [
        { description: "defaults applied", call: `loadConfig({ DATABASE_URL: "postgres://localhost/app" })`, expected: { ok: true, config: { port: 3000, databaseUrl: "postgres://localhost/app", debug: false } } },
        { description: "values coerced", call: `loadConfig({ PORT: "8080", DATABASE_URL: "postgresql://db/x", DEBUG: "1" })`, expected: { ok: true, config: { port: 8080, databaseUrl: "postgresql://db/x", debug: true } } },
        { description: "all errors collected in order", call: `loadConfig({ PORT: "80.5", DEBUG: "yes" })`, expected: { ok: false, errors: ["PORT must be an integer between 1 and 65535", "DATABASE_URL is required", "DEBUG must be true, false, 1 or 0"] } },
        { description: "empty strings are unset; wrong scheme rejected", call: `loadConfig({ PORT: "", DATABASE_URL: "mysql://db/x", DEBUG: "" })`, expected: { ok: false, errors: ["DATABASE_URL must be a postgres URL"] }, hidden: true },
        { description: "port out of range", call: `loadConfig({ PORT: "70000", DATABASE_URL: "postgres://h/db" })`, expected: { ok: false, errors: ["PORT must be an integer between 1 and 65535"] }, hidden: true },
      ],
      solution: `function loadConfig(env) {
  const get = (k) => (env[k] === undefined || env[k] === "" ? undefined : env[k]);
  const errors = [];

  const port = Number(get("PORT") ?? "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    errors.push("PORT must be an integer between 1 and 65535");
  }

  const databaseUrl = get("DATABASE_URL");
  if (databaseUrl === undefined) {
    errors.push("DATABASE_URL is required");
  } else if (!/^postgres(ql)?:\\/\\//.test(databaseUrl)) {
    errors.push("DATABASE_URL must be a postgres URL");
  }

  const BOOLS = { true: true, 1: true, false: false, 0: false };
  const rawDebug = get("DEBUG") ?? "false";
  if (!(rawDebug in BOOLS)) errors.push("DEBUG must be true, false, 1 or 0");
  const debug = BOOLS[rawDebug];

  return errors.length ? { ok: false, errors } : { ok: true, config: { port, databaseUrl, debug } };
}`,
      explanation: "This is what schema libraries like zod do for you: normalise, coerce, apply defaults and accumulate errors. Treating `\"\"` as unset matters because `PORT=` in a file or `PORT=\"\"` in a manifest is a common accident, and `Number(\"\")` would otherwise silently produce `0`. Returning a result object (instead of throwing) makes the function trivial to test; the caller decides to print and `process.exit(1)`.",
    },
    {
      kind: "self-check",
      id: "config-module-project",
      title: "Production-ready configuration for an Express 5 API",
      difficulty: "hard",
      language: "typescript",
      prompt: "Create the configuration layer for an Express 5 API that needs `PORT`, `DATABASE_URL`, `REDIS_URL` (optional), `LOG_LEVEL`, `JWT_SECRET` and `CORS_ORIGINS` (comma-separated list). Provide `src/config.ts` using zod, a `.env.example`, ignore rules, npm scripts for dev/test/start, and explain how production receives the secrets.",
      requirements: [
        "zod schema with coercion, defaults and a typed, frozen export",
        "`CORS_ORIGINS` transformed into a `string[]`",
        "Startup exits with code 1 and lists every invalid variable",
        "No `.env` file is used in production",
      ],
      hints: [
        "Use `z.string().transform(s => s.split(\",\").map(x => x.trim()).filter(Boolean))` for the origin list.",
        "Scripts: `node --env-file=.env --watch src/server.ts` for dev, `node --env-file=.env.test --test` for tests, plain `node src/server.ts` for production.",
      ],
      checklist: [
        "Starting with `PORT=abc` prints an error mentioning PORT and exits with code 1 before listening",
        "`config.corsOrigins` is typed `string[]` and `config.port` is typed `number` (hover in the editor)",
        "`git status` never shows `.env`, and `docker build` context excludes `.env*` via `.dockerignore`",
        "No file other than `src/config.ts` reads `process.env` (search the codebase)",
        "`JWT_SECRET` has no default and a minimum length; it is supplied by a Secret in production",
      ],
      solution: `// src/config.ts
import * as z from "zod";

const Env = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url().optional(),
  LOG_LEVEL: z.enum(["trace", "debug", "info", "warn", "error", "fatal"]).default("info"),
  JWT_SECRET: z.string().min(32),
  CORS_ORIGINS: z
    .string()
    .default("")
    .transform((s) => s.split(",").map((o) => o.trim()).filter(Boolean)),
});

const result = Env.safeParse(process.env);
if (!result.success) {
  console.error("Invalid environment configuration:\\n" + z.prettifyError(result.error));
  process.exit(1);
}
const e = result.data;

export const config = Object.freeze({
  env: e.NODE_ENV,
  port: e.PORT,
  databaseUrl: e.DATABASE_URL,
  redisUrl: e.REDIS_URL,
  logLevel: e.LOG_LEVEL,
  jwtSecret: e.JWT_SECRET,
  corsOrigins: Object.freeze(e.CORS_ORIGINS),
});
export type Config = typeof config;

// .env.example
// PORT=3000
// DATABASE_URL=postgres://app:app@localhost:5432/app
// LOG_LEVEL=debug
// JWT_SECRET=dev-only-secret-dev-only-secret-0000
// CORS_ORIGINS=http://localhost:5173

// .gitignore / .dockerignore
// .env
// .env.*
// !.env.example

// package.json
// "dev":   "node --watch --env-file=.env --env-file-if-exists=.env.local src/server.ts"
// "test":  "node --env-file=.env.test --test"
// "start": "node src/server.ts"

// Production: Kubernetes Deployment uses envFrom with a ConfigMap (PORT, LOG_LEVEL,
// CORS_ORIGINS) and a Secret (DATABASE_URL, JWT_SECRET) synced from the cloud
// secret manager; NODE_ENV=production is set in the image.`,
      explanation: "The schema documents and enforces the contract between the app and its environment. Separating non-secret config (ConfigMap) from secrets (Secret) lets you audit and rotate secrets independently, and keeping production free of `.env` files avoids a stale file silently shadowing orchestrator settings.",
    },
  ],

  quiz: [
    {
      id: "q-env-type",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "Started with `PORT=8080 node app.js`, what does this print?",
      code: { language: "javascript", code: `const port = process.env.PORT || 3000;\nconsole.log(port + 1);` },
      options: ["8081", "80801", "3001", "NaN"],
      answer: 1,
      explanation: "`process.env.PORT` is the string `\"8080\"`, so `+` concatenates. Convert with `Number(...)` first.",
      optionNotes: [null, null, "PORT is set, so the fallback is not used.", "No numeric conversion happens at all."],
    },
    {
      id: "q-env-precedence",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`.env` contains `LOG_LEVEL=debug`, your shell has `export LOG_LEVEL=warn`, and you run `node --env-file=.env app.js`. What is `process.env.LOG_LEVEL`?",
      options: ["debug", "warn", "undefined", "Node exits with a conflict error"],
      answer: 1,
      explanation: "Variables already present in the environment win; `--env-file` only fills in missing keys. `process.loadEnvFile()` follows the same rule.",
    },
    {
      id: "q-node-env",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Node.js itself changes its behaviour (for example optimisation level) when `NODE_ENV=production`.",
      answer: false,
      explanation: "Node ignores NODE_ENV. Libraries and tools (Express, React, bundlers, npm install) read it by convention.",
    },
    {
      id: "q-secrets",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which practices keep secrets safe? (Select all that apply)",
      options: [
        "Commit `.env.example` with dummy values and ignore `.env`",
        "Set `ENV API_KEY=...` in the Dockerfile so every container has it",
        "Inject secrets at runtime from a secret manager or Kubernetes Secret",
        "Add `.env*` to `.dockerignore`",
        "Log the full config object at startup for debugging",
      ],
      answers: [0, 2, 3],
      explanation: "Secrets must stay out of Git, image layers and logs; they are injected at runtime. Dockerfile `ENV` values are stored in the image metadata.",
    },
    {
      id: "q-env-flag",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the command so Node loads `.env.local` only if it exists: `node ________=.env.local server.js`",
      accepted: ["--env-file-if-exists"],
      explanation: "`--env-file-if-exists` (Node 22.9+) behaves like `--env-file` but does not fail when the file is missing.",
    },
  ],

  recap: [
    "`process.env` values are always strings (or undefined); convert and validate explicitly.",
    "Node loads .env files natively: `--env-file`, `--env-file-if-exists`, `process.loadEnvFile()`, `util.parseEnv()`; real environment variables win.",
    "Read and validate config in one module at startup, export a frozen typed object, and exit 1 on any error.",
    "NODE_ENV is a library convention; keep it `production` in every deployed environment.",
    "Secrets live in a secret manager, never in Git, Dockerfiles, images or logs.",
  ],

  flashcards: [
    { id: "fc-env-strings", kind: "concept", front: "Type of every `process.env` value?", back: "String (or `undefined` if unset). Assigning a number stores its string form." },
    { id: "fc-env-file", kind: "syntax", front: "Load a .env file without dotenv?", back: "`node --env-file=.env app.js` (20.6+), `--env-file-if-exists` (22.9+), or `process.loadEnvFile()` in code." },
    { id: "fc-env-precedence", kind: "concept", front: "Shell variable vs .env value: which wins?", back: "The existing environment variable. Among several env files, later files override earlier ones." },
    { id: "fc-fail-fast", kind: "interview", front: "Why fail fast on bad config?", back: "The deploy fails visibly at startup (and the orchestrator keeps the old version) instead of erroring on the first affected request." },
    { id: "fc-boolean-env", kind: "mistake", front: "`if (process.env.FLAG)` with FLAG=false?", back: "Runs the branch: `\"false\"` is a non-empty string. Compare to `\"true\"` or use a boolean parser." },
  ],

  references: [
    { label: "Node.js API: process.env", url: "https://nodejs.org/api/process.html#processenv" },
    { label: "Node.js API: --env-file", url: "https://nodejs.org/api/cli.html#--env-filefile" },
    { label: "Node.js API: process.loadEnvFile", url: "https://nodejs.org/api/process.html#processloadenvfilepath" },
    { label: "Node.js Learn: How to read environment variables", url: "https://nodejs.org/en/learn/command-line/how-to-read-environment-variables-from-nodejs" },
    { label: "The Twelve-Factor App: Config", url: "https://12factor.net/config" },
    { label: "Zod documentation", url: "https://zod.dev/" },
  ],
};

export default environmentVariables;
