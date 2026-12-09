import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 10: Docker Compose, configuration and secrets                       */
/* -------------------------------------------------------------------------- */

const dockerCompose: Lesson = {
  slug: "docker-compose",
  title: "Docker Compose: Services, Health-Based Startup, Profiles, Environment and Secrets",
  level: "intermediate",
  minutes: 45,
  summary: "Describe a multi-container application declaratively in compose.yaml: services, networks, volumes, start-up ordering with healthchecks, optional services with profiles, configuration with environment variables and secrets.",
  objectives: [
    "Write a compose.yaml with services, networks, volumes and builds",
    "Order start-up correctly with `depends_on` conditions and healthchecks",
    "Use profiles, override files and `include` to vary a stack between environments",
    "Separate interpolation (`.env`) from container environment and pass secrets safely",
  ],
  keyConcepts: ["Compose Specification", "Service", "Project", "depends_on conditions", "healthcheck", "Profiles", "Variable interpolation", ".env file", "env_file", "Secrets", "Override files", "compose watch"],

  what: `**Docker Compose** runs a multi-container application from one declarative file, \`compose.yaml\`. Instead of a dozen \`docker network create\`, \`docker volume create\` and \`docker run\` commands, you describe the desired **services**, **networks**, **volumes**, **configs** and **secrets**, and \`docker compose up\` creates or updates everything to match.

A **project** is one running instance of a Compose file (named after the directory, or \`-p name\`). Every resource is prefixed with the project name, and every service is reachable by its **service name** on the project's default network.

Compose today is the \`docker compose\` CLI plugin (Compose v2), implementing the open **Compose Specification**. The old Python \`docker-compose\` (v1) is end-of-life, and the top-level \`version:\` key is obsolete and ignored.`,

  why: `Almost every real service depends on others: a database, a cache, a queue, a reverse proxy, a worker. Compose gives you:

- **One command for the whole stack.** New developers run \`docker compose up\` instead of following a wiki page of install instructions.
- **Correct start-up ordering.** With healthchecks and \`depends_on: condition: service_healthy\`, the API starts only once PostgreSQL actually accepts connections, eliminating "connection refused on boot" races.
- **Environment parity.** The same images and wiring run on laptops, in CI integration tests and on single-host deployments.
- **Safe configuration.** Variables, \`.env\` files and secrets keep credentials out of images and out of the Compose file itself.

It is also the stepping stone to Kubernetes: services, health probes, config and secrets map directly onto Deployments, probes, ConfigMaps and Secrets.`,

  how: `\`docker compose up\` does the following:

1. **Load and merge** the configuration: \`compose.yaml\` plus \`compose.override.yaml\` (if present) or the files given with \`-f\`, plus anything pulled in with \`include:\`.
2. **Interpolate** variables like \`\${TAG:-latest}\` using the shell environment and the project's \`.env\` file. This happens **before** anything runs; it rewrites the YAML text.
3. **Filter by profiles**: services with a \`profiles:\` list are only active if one of their profiles is enabled.
4. **Reconcile**: create missing networks and volumes; for each service compute a config hash and compare it with existing containers (identified by labels such as \`com.docker.compose.project\` and \`com.docker.compose.service\`). Unchanged containers are left running; changed ones are **recreated**.
5. **Start in dependency order**, waiting for each \`depends_on\` condition (\`service_started\`, \`service_healthy\`, \`service_completed_successfully\`) before starting dependants.

This is a small **reconciliation loop**: declare the desired state, let the tool compute and apply the difference. Kubernetes applies the same idea continuously.`,

  subtopics: [
    {
      title: "Services, builds, networks and volumes",
      body: `A service is a template for one or more identical containers:

\`\`\`yaml
services:
  api:
    build:
      context: .
      target: runtime          # multi-stage target
    image: ghcr.io/acme/api:dev
    ports: ["127.0.0.1:3000:3000"]
    networks: [frontend, backend]
    volumes:
      - uploads:/app/uploads
    restart: unless-stopped
    deploy:
      resources:
        limits: { cpus: "1.0", memory: 512M }

networks:
  frontend: {}
  backend: { internal: true }   # no outbound internet access

volumes:
  uploads: {}
\`\`\`

If you declare no networks, Compose creates \`<project>_default\` and attaches every service. \`internal: true\` networks have no route to the outside world, which is a good default for data stores.`,
    },
    {
      title: "Start-up order: depends_on and healthchecks",
      body: `Short form \`depends_on: [db]\` only waits for the db **container to start**, not for PostgreSQL to accept connections, which takes seconds. Use the long form with a healthcheck:

\`\`\`yaml
services:
  db:
    image: postgres:17
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 3s
      retries: 10
      start_period: 10s
  migrate:
    image: ghcr.io/acme/api:dev
    command: ["npm", "run", "migrate"]
    depends_on:
      db: { condition: service_healthy }
  api:
    image: ghcr.io/acme/api:dev
    depends_on:
      db: { condition: service_healthy, restart: true }
      migrate: { condition: service_completed_successfully }
\`\`\`

\`service_completed_successfully\` is ideal for one-shot jobs like migrations or seeders. \`restart: true\` restarts the API when Compose restarts the database. Applications should still **retry connections**: dependencies can fail at any time, not just at start-up.`,
    },
    {
      title: "Environment variables, .env and env_file",
      body: `Two different mechanisms are often confused:

| | Interpolation | Container environment |
|---|---|---|
| Purpose | Fill in values **in compose.yaml** | Set env vars **inside containers** |
| Sources | Shell env, then project \`.env\` file (or \`--env-file\`) | \`environment:\` and \`env_file:\` in the service |
| Syntax | \`\${VAR}\`, \`\${VAR:-default}\`, \`\${VAR:?error}\`, \`$$\` for a literal \`$\` | \`KEY: value\` or \`KEY=value\` lines |

The project \`.env\` file is **not** automatically passed into containers; it only feeds interpolation. To pass variables into a container use \`environment:\` (values can themselves be interpolated) or \`env_file:\`. If a variable is set in both, \`environment:\` wins over \`env_file:\`.

\`\${VAR:-default}\` uses the default when VAR is unset **or empty**; \`\${VAR-default}\` only when unset. \`\${VAR:?message}\` aborts with an error, perfect for required settings.`,
    },
    {
      title: "Secrets",
      body: `Environment variables leak easily: they show up in \`docker inspect\`, in crash dumps, in child processes and in logs of misconfigured frameworks. Compose **secrets** mount sensitive values as files under \`/run/secrets/<name>\`:

\`\`\`yaml
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD_FILE: /run/secrets/db_password
    secrets: [db_password]
secrets:
  db_password:
    file: ./secrets/db_password.txt   # git-ignored
  api_key:
    environment: API_KEY              # taken from the host env at deploy time
\`\`\`

Many official images support the \`*_FILE\` convention (postgres, mysql, mariadb). For your own apps, read the file at start-up. Build-time secrets use \`build.secrets\`, which maps to BuildKit secret mounts.`,
    },
    {
      title: "Profiles, overrides, include and watch",
      body: `- **Profiles** mark optional services: \`profiles: [debug]\` on \`pgadmin\` means it starts only with \`docker compose --profile debug up\` (or \`COMPOSE_PROFILES=debug\`), or when you target it explicitly.
- **Override files**: \`compose.override.yaml\` is merged automatically and typically holds dev-only settings (bind mounts, debug ports). For other environments, list files explicitly: \`docker compose -f compose.yaml -f compose.prod.yaml up -d\`. Later files override scalar values and extend lists/maps.
- **include** (Compose 2.20+): \`include: [../shared/observability.yaml]\` imports another Compose application with its own relative paths, useful for team-owned building blocks.
- **watch**: \`develop.watch\` rules plus \`docker compose watch\` sync changed files into the container or trigger a rebuild, an alternative to bind mounts that also works well with remote engines.`,
    },
  ],

  syntax: {
    body: "A complete development stack: API with build and hot reload, PostgreSQL with a healthcheck and secret, Redis, a one-shot migration job, and an optional admin UI behind a profile.",
    code: {
      language: "yaml",
      filename: "compose.yaml",
      code: `name: shop

services:
  api:
    build: { context: ., target: dev }
    image: ghcr.io/acme/shop-api:\${TAG:-dev}
    ports: ["127.0.0.1:3000:3000"]
    environment:
      NODE_ENV: development
      DATABASE_HOST: db
      REDIS_URL: redis://cache:6379
      DATABASE_PASSWORD_FILE: /run/secrets/db_password
    secrets: [db_password]
    depends_on:
      db: { condition: service_healthy, restart: true }
      cache: { condition: service_started }
      migrate: { condition: service_completed_successfully }
    develop:
      watch:
        - { action: sync, path: ./src, target: /app/src }
        - { action: rebuild, path: package-lock.json }

  migrate:
    image: ghcr.io/acme/shop-api:\${TAG:-dev}
    command: ["npm", "run", "migrate"]
    environment: { DATABASE_HOST: db, DATABASE_PASSWORD_FILE: /run/secrets/db_password }
    secrets: [db_password]
    depends_on:
      db: { condition: service_healthy }

  db:
    image: postgres:\${PG_VERSION:-17}
    environment:
      POSTGRES_PASSWORD_FILE: /run/secrets/db_password
    secrets: [db_password]
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 3s
      retries: 10
      start_period: 10s

  cache:
    image: redis:7.4-alpine

  pgadmin:
    image: dpage/pgadmin4:9
    profiles: [debug]
    ports: ["127.0.0.1:5050:80"]
    environment:
      PGADMIN_DEFAULT_EMAIL: dev@example.com
      PGADMIN_DEFAULT_PASSWORD: \${PGADMIN_PASSWORD:?set PGADMIN_PASSWORD in .env}

volumes:
  pgdata: {}

secrets:
  db_password:
    file: ./secrets/db_password.txt`,
    },
  },

  examples: [
    {
      id: "compose-cli",
      title: "The everyday Compose commands",
      level: "basic",
      language: "bash",
      code: `docker compose up -d --wait        # create/update everything, wait until healthy
docker compose ps                  # status and health of each service
docker compose logs -f api         # follow one service's logs
docker compose exec db psql -U postgres
docker compose run --rm api npm test   # one-off container with the service's config
docker compose --profile debug up -d   # include profile-gated services
docker compose config              # print the fully merged + interpolated config
docker compose down                # stop and remove containers and networks (keeps volumes)
docker compose down -v             # ...and delete named volumes (data loss!)`,
      explanation: "`docker compose config` is the most underrated command: it shows exactly what Compose will apply after merging override files, resolving `include`, and interpolating variables, which settles most \"why is this value wrong\" questions. `--wait` makes `up` block until services are running/healthy, which is ideal in CI.",
    },
    {
      id: "start-waves",
      title: "Modelling start-up order from depends_on",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const services = {
  db: {},
  cache: {},
  migrate: { depends_on: { db: "service_healthy" } },
  api: { depends_on: { db: "service_healthy", cache: "service_started", migrate: "service_completed_successfully" } },
  proxy: { depends_on: { api: "service_healthy" } },
};

// Kahn's algorithm: services whose dependencies are all satisfied start together.
function waves(services) {
  const remaining = new Set(Object.keys(services));
  const done = new Set();
  const result = [];
  while (remaining.size) {
    const ready = [...remaining].filter((s) =>
      Object.keys(services[s].depends_on ?? {}).every((d) => done.has(d)),
    );
    if (ready.length === 0) throw new Error("dependency cycle: " + [...remaining].join(", "));
    ready.sort();
    result.push(ready);
    for (const s of ready) { remaining.delete(s); done.add(s); }
  }
  return result;
}

waves(services).forEach((w, i) => console.log(\`wave \${i + 1}: \${w.join(", ")}\`));
try { waves({ a: { depends_on: { b: "service_started" } }, b: { depends_on: { a: "service_started" } } }); }
catch (e) { console.log(e.message); }`,
      expectedOutput: `wave 1: cache, db
wave 2: migrate
wave 3: api
wave 4: proxy
dependency cycle: a, b`,
      explanation: "Compose starts services in waves: independent services start in parallel, dependants wait until their conditions are met (healthy, completed, started). The last line shows a cycle: neither service can ever start, and Compose rejects such a file when loading it.",
    },
    {
      id: "interpolation-vs-env",
      title: "Interpolation vs container environment",
      level: "intermediate",
      language: "bash",
      code: `$ cat .env
TAG=1.8.0
DEBUG=true

$ cat compose.yaml
services:
  api:
    image: ghcr.io/acme/api:\${TAG}
    environment:
      LOG_LEVEL: \${LOG_LEVEL:-info}

$ docker compose config | grep -E 'image|LOG_LEVEL'
    image: ghcr.io/acme/api:1.8.0
      LOG_LEVEL: info

$ docker compose run --rm api printenv DEBUG
(empty: .env values are NOT injected into containers)

$ LOG_LEVEL=debug docker compose config | grep LOG_LEVEL
      LOG_LEVEL: debug     # shell environment beats .env and defaults`,
      explanation: "`.env` feeds interpolation only. `DEBUG` never reaches the container because no service declares it. Shell variables take precedence over `.env` during interpolation, which is how CI overrides tags and settings without editing files.",
    },
    {
      id: "prod-override",
      title: "Advanced: a production override and profiles",
      level: "advanced",
      language: "yaml",
      code: `# compose.prod.yaml  (used with: docker compose -f compose.yaml -f compose.prod.yaml up -d)
services:
  api:
    build: !reset null            # do not build in production, pull the image
    image: ghcr.io/acme/shop-api:\${TAG:?TAG is required}
    ports: !override
      - "127.0.0.1:3000:3000"
    develop: !reset {}
    restart: unless-stopped
    read_only: true
    tmpfs: [/tmp]
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    logging:
      driver: json-file
      options: { max-size: "10m", max-file: "5" }
    deploy:
      resources:
        limits: { cpus: "2", memory: 1G }

  db:
    restart: unless-stopped
    networks: [backend]

networks:
  backend: { internal: true }`,
      explanation: "Override files merge field by field: maps are merged and most sequences are appended, so `!override` replaces the list instead and `!reset` removes a value inherited from the base file. Production hardening (read-only root, dropped capabilities, log rotation, resource limits) lives in the override so the base file stays developer-friendly.",
    },
    {
      id: "ci-integration",
      title: "Real-world: integration tests in CI with Compose",
      level: "real-world",
      language: "bash",
      code: `#!/usr/bin/env bash
set -euo pipefail
export COMPOSE_PROJECT_NAME="ci-\${GITHUB_RUN_ID:-local}"   # isolate parallel jobs
export TAG="sha-\${GIT_SHA}"

trap 'docker compose logs --no-color > compose-logs.txt; docker compose down -v' EXIT

docker compose -f compose.yaml -f compose.ci.yaml up -d --wait --wait-timeout 120
docker compose run --rm --no-deps api npm run test:integration`,
      explanation: "A unique project name prevents parallel CI jobs on one runner from colliding. `--wait` turns healthchecks into a readiness gate, the tests run in a one-off container on the same network, and the trap always captures logs as an artefact and removes containers and volumes, even if the tests fail.",
    },
  ],

  internals: `### How Compose tracks what it created

Compose keeps no state file. It labels every container, network and volume it creates:

\`\`\`text
com.docker.compose.project=shop
com.docker.compose.service=api
com.docker.compose.container-number=1
com.docker.compose.config-hash=4f1c…
com.docker.compose.depends_on=db:service_healthy:true,…
\`\`\`

On \`up\`, it lists containers with the project label, compares each one's \`config-hash\` to the hash of the newly computed service config, and recreates only mismatches (\`--force-recreate\` and \`--no-recreate\` override this). Images are also compared: if \`pull\` or \`build\` produced a new image ID, the container is recreated.

### Healthchecks

A healthcheck is executed by dockerd **inside** the container (like \`docker exec\`) every \`interval\`. The status moves \`starting\` → \`healthy\` after a success, or → \`unhealthy\` after \`retries\` consecutive failures; failures during \`start_period\` do not count. The last results are visible in \`docker inspect --format '{{json .State.Health}}'\`. Note that plain Docker does **not** restart unhealthy containers; it only reports the status (Swarm and Kubernetes act on it).

### Merge rules

When merging files, Compose merges mappings recursively, appends most sequences (\`ports\`, \`volumes\` are merged by target), and lets later scalars win. The \`!reset\` and \`!override\` YAML tags (Compose 2.24+) give explicit control.

> [!NOTE]
> Compose is a single-host tool. For multi-host scheduling, self-healing across machines and rolling updates, the same concepts reappear in Kubernetes; tools like Kompose can translate Compose files as a starting point.`,

  mistakes: [
    {
      title: "Short-form depends_on for databases",
      explanation: "`depends_on: [db]` only waits for the container to start. The API boots before PostgreSQL accepts connections and crashes or logs errors. Add a healthcheck and use `condition: service_healthy`, and still make the app retry.",
      wrong: { language: "yaml", code: `api:\n  depends_on: [db]` },
      right: { language: "yaml", code: `api:\n  depends_on:\n    db: { condition: service_healthy }\ndb:\n  healthcheck:\n    test: ["CMD-SHELL", "pg_isready -U postgres"]\n    interval: 5s\n    retries: 10` },
    },
    {
      title: "Expecting .env values inside containers",
      explanation: "The project `.env` file is only for interpolating `compose.yaml`. Declare variables under `environment:` (e.g. `LOG_LEVEL: ${LOG_LEVEL}`) or point `env_file:` at the file explicitly.",
    },
    {
      title: "Committing secrets in compose.yaml",
      explanation: "Passwords written directly in `environment:` end up in Git history and in `docker inspect`. Use Compose secrets backed by git-ignored files or host environment variables, and `*_FILE` variables in the application.",
      wrong: { language: "yaml", code: `environment:\n  POSTGRES_PASSWORD: Sup3rS3cret!` },
      right: { language: "yaml", code: `environment:\n  POSTGRES_PASSWORD_FILE: /run/secrets/db_password\nsecrets: [db_password]` },
    },
    {
      title: "`docker compose down -v` out of habit",
      explanation: "`-v` deletes named volumes, i.e. your local databases. Use plain `down` normally and `down -v` only when you intend to reset state.",
    },
  ],

  bestPractices: [
    "Name the file `compose.yaml`, omit the obsolete `version:` key, and set `name:` for a stable project name.",
    "Give every dependency a healthcheck and use `depends_on` conditions; keep retry logic in the app anyway.",
    "Run migrations and seeders as one-shot services gated with `service_completed_successfully`.",
    "Keep dev conveniences in `compose.override.yaml` and production hardening in an explicit `-f` override.",
    "Use secrets (files under /run/secrets) for credentials; never commit them in compose files.",
    "Use `docker compose config` to review the final merged configuration in CI and when debugging.",
  ],

  interview: [
    {
      question: "How do you make sure a service starts only after its database is ready?",
      answer: "Define a healthcheck on the database (for example `pg_isready`) and use the long form of `depends_on` with `condition: service_healthy`. Compose then waits for the health status before starting the dependant. The application should still retry connections because the database can restart later.",
      level: "beginner",
    },
    {
      question: "What is the difference between the `.env` file, `env_file:` and `environment:` in Compose?",
      answer: "The project `.env` file supplies values for variable interpolation in the Compose file itself and is not injected into containers. `env_file:` loads a file of KEY=VALUE pairs into a service's container environment. `environment:` sets container variables inline and takes precedence over `env_file:`. Shell environment variables override `.env` during interpolation.",
      level: "intermediate",
    },
    {
      question: "How does `docker compose up` decide whether to recreate a container?",
      answer: "Compose labels containers with the project, service and a hash of the service configuration. On `up`, it recomputes the hash; if it differs, or if the image changed after pull/build, it recreates the container. Otherwise it leaves it running. Dependants may be recreated or restarted when their dependencies change if configured with `restart: true`.",
      level: "advanced",
    },
    {
      question: "Why are file-based secrets preferred over environment variables?",
      answer: "Environment variables are visible through `docker inspect`, `/proc/<pid>/environ`, are inherited by child processes and are frequently dumped in error reports. Secrets mounted as files under /run/secrets have restricted visibility, are not part of the container config, and integrate with the `*_FILE` convention.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "compose-interpolate",
      title: "Implement Compose variable interpolation",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`interpolate(text, env)\` supporting Compose's syntax:

- \`$VAR\` and \`\${VAR}\` → the value, or \`""\` if unset.
- \`\${VAR:-default}\` → default if VAR is unset **or empty**; \`\${VAR-default}\` → default only if **unset**.
- \`\${VAR:?message}\` → throw \`Error(message)\` if unset or empty; \`\${VAR?message}\` → only if unset.
- \`$$\` → a literal \`$\`.

Variable names match \`[A-Za-z_][A-Za-z0-9_]*\`. \`env\` is a plain object; a key with value \`""\` is set but empty.`,
      requirements: ["Support bare and braced variables", "Distinguish unset from empty with and without `:`", "Throw for required variables", "Escape `$$`"],
      input: `interpolate("postgres:\${PG_VERSION:-17}", {})`,
      expectedOutput: `"postgres:17"`,
      starter: `function interpolate(text, env) {
  return text;
}
`,
      hints: [
        "One regex with alternatives can find `$$`, `${...}` and `$NAME` in a single `replace` pass.",
        "Inside braces, parse `NAME`, an optional `:`, an operator `-` or `?`, and the argument.",
        "Compute `missing` as `value === undefined` (no colon) or `value === undefined || value === \"\"` (with colon).",
      ],
      tests: [
        { description: "default when unset", call: "interpolate(\"postgres:${PG_VERSION:-17}\", {})", expected: "postgres:17" },
        { description: ":- also applies when empty", call: "interpolate(\"postgres:${PG_VERSION:-17}\", { PG_VERSION: \"\" })", expected: "postgres:17" },
        { description: "- without colon keeps an empty value", call: "interpolate(\"tag=${TAG-latest}\", { TAG: \"\" })", expected: "tag=" },
        { description: "bare variable", call: "interpolate(\"$HOME/data\", { HOME: \"/home/ada\" })", expected: "/home/ada/data" },
        { description: "escaped dollar", call: "interpolate(\"price: $$5\", {})", expected: "price: $5" },
        { description: "required variable missing", call: "(() => { try { return interpolate(\"${API_KEY:?API_KEY must be set}\", {}); } catch (e) { return e.message; } })()", expected: "API_KEY must be set" },
        { description: "several variables in one string", call: "interpolate(\"${A}-${B:-x}-$C\", { A: \"1\", C: \"3\" })", expected: "1-x-3", hidden: true },
        { description: "? without colon accepts empty", call: "interpolate(\"[${TOKEN?missing}]\", { TOKEN: \"\" })", expected: "[]", hidden: true },
        { description: "value present ignores the default", call: "interpolate(\"${TAG:-dev}\", { TAG: \"1.2.0\" })", expected: "1.2.0", hidden: true },
      ],
      solution: `function interpolate(text, env) {
  const pattern = /\\$\\$|\\$\\{([^}]+)\\}|\\$([A-Za-z_][A-Za-z0-9_]*)/g;
  return text.replace(pattern, (match, braced, bare) => {
    if (match === "$$") return "$";
    if (bare !== undefined) return env[bare] ?? "";

    const parsed = /^([A-Za-z_][A-Za-z0-9_]*)(?:(:?)([-?])(.*))?$/.exec(braced);
    if (!parsed) throw new Error("invalid interpolation: " + match);
    const [, name, colon, op, arg] = parsed;
    const value = env[name];
    if (!op) return value ?? "";

    const missing = colon ? value === undefined || value === "" : value === undefined;
    if (!missing) return value;
    if (op === "-") return arg;
    throw new Error(arg || name + " is required");
  });
}`,
      explanation: "A single regex pass handles all three token types so `$$` is never misread as the start of a variable. The colon variants treat empty as missing, matching POSIX shell semantics that Compose follows. Failing loudly with `:?` for required settings (image tags, passwords) is far better than deploying `ghcr.io/acme/api:` with an empty tag.",
    },
    {
      kind: "code",
      id: "active-services",
      title: "Which services does `up` start?",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`activeServices(services, enabledProfiles, targets = [])\`. \`services\` maps names to \`{ profiles?: string[], depends_on?: string[] }\`.

- A service **without** \`profiles\` is active by default; a service **with** profiles is active only if one of them is in \`enabledProfiles\`.
- If \`targets\` is non-empty, only the targeted services **and their dependencies (transitively)** are started; an explicitly targeted service starts even if its profile is not enabled, and so do its dependencies.
- Return the active service names sorted alphabetically.`,
      requirements: ["Default services start without profiles", "Profiles gate optional services", "Targets restrict the set to targets + transitive dependencies"],
      input: `activeServices({ api: {}, db: {}, pgadmin: { profiles: ["debug"] } }, [])`,
      expectedOutput: `["api", "db"]`,
      starter: `function activeServices(services, enabledProfiles, targets = []) {
  return Object.keys(services).sort();
}
`,
      hints: [
        "Without targets: filter by `!profiles || profiles.some(p => enabledProfiles.includes(p))`.",
        "With targets: do a DFS from each target over `depends_on`, collecting names.",
        "Sort the result before returning.",
      ],
      tests: [
        { description: "profiled service is skipped by default", call: `activeServices({ api: {}, db: {}, pgadmin: { profiles: ["debug"] } }, [])`, expected: ["api", "db"] },
        { description: "enabled profile adds it", call: `activeServices({ api: {}, db: {}, pgadmin: { profiles: ["debug"] } }, ["debug"])`, expected: ["api", "db", "pgadmin"] },
        { description: "targets limit the set to dependencies", call: `activeServices({ api: { depends_on: ["db", "cache"] }, db: {}, cache: {}, worker: { depends_on: ["db"] } }, [], ["api"])`, expected: ["api", "cache", "db"] },
        { description: "explicit target ignores its profile", call: `activeServices({ db: {}, seed: { profiles: ["tools"], depends_on: ["db"] } }, [], ["seed"])`, expected: ["db", "seed"] },
        { description: "transitive dependencies", call: `activeServices({ proxy: { depends_on: ["api"] }, api: { depends_on: ["db"] }, db: {}, docs: {} }, [], ["proxy"])`, expected: ["api", "db", "proxy"], hidden: true },
        { description: "multiple profiles", call: `activeServices({ a: { profiles: ["x", "y"] }, b: { profiles: ["z"] }, c: {} }, ["y"])`, expected: ["a", "c"], hidden: true },
      ],
      solution: `function activeServices(services, enabledProfiles, targets = []) {
  if (targets.length === 0) {
    return Object.keys(services)
      .filter((name) => {
        const profiles = services[name].profiles;
        return !profiles || profiles.some((p) => enabledProfiles.includes(p));
      })
      .sort();
  }
  const active = new Set();
  const visit = (name) => {
    if (active.has(name) || !services[name]) return;
    active.add(name);
    for (const dep of services[name].depends_on ?? []) visit(dep);
  };
  targets.forEach(visit);
  return [...active].sort();
}`,
      explanation: "Profiles keep optional tooling (admin UIs, seeders, load generators) in the same file without starting it for everyone. Targeting a service (`docker compose run seed`, `docker compose up api`) starts it plus whatever it depends on, which is what you want for one-off tasks.",
    },
    {
      kind: "self-check",
      id: "write-compose",
      title: "Write a compose.yaml for a web app stack",
      difficulty: "medium",
      language: "yaml",
      prompt: "Write a `compose.yaml` for: a Python FastAPI service built from the local Dockerfile (port 8000), PostgreSQL 17 with persistent data, Redis 7.4, and a Celery worker using the same image as the API. The API and worker must wait for a healthy database. Credentials must not appear in the file. Add an optional `flower` monitoring UI that only starts with a `monitoring` profile. Publish only the API (localhost only) and flower.",
      requirements: ["Build + shared image", "Healthcheck-based depends_on", "Named volume", "Secret for the DB password", "Profile-gated monitoring"],
      hints: ["Give the API both `build:` and `image:` so the worker can reuse the image name.", "Use `POSTGRES_PASSWORD_FILE` with a secret backed by a git-ignored file."],
      checklist: [
        "`api` has `build: .` and an `image:` name that `worker` reuses",
        "`db` has a `pg_isready` healthcheck and a named volume at `/var/lib/postgresql/data`",
        "`api` and `worker` use `depends_on: db: { condition: service_healthy }`",
        "The DB password comes from a `secrets:` entry (file or environment source), not a literal",
        "`flower` has `profiles: [monitoring]`",
        "Only `api` (`127.0.0.1:8000:8000`) and `flower` publish ports; db and redis publish nothing",
        "No `version:` key",
      ],
      solution: `name: tasks

services:
  api:
    build: .
    image: tasks-api:dev
    ports: ["127.0.0.1:8000:8000"]
    environment:
      DATABASE_HOST: db
      DATABASE_PASSWORD_FILE: /run/secrets/db_password
      REDIS_URL: redis://redis:6379/0
    secrets: [db_password]
    depends_on:
      db: { condition: service_healthy }
      redis: { condition: service_started }

  worker:
    image: tasks-api:dev
    command: ["celery", "-A", "app.worker", "worker", "--loglevel=info"]
    environment:
      DATABASE_HOST: db
      DATABASE_PASSWORD_FILE: /run/secrets/db_password
      REDIS_URL: redis://redis:6379/0
    secrets: [db_password]
    depends_on:
      db: { condition: service_healthy }
      redis: { condition: service_started }

  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD_FILE: /run/secrets/db_password
    secrets: [db_password]
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 3s
      retries: 10

  redis:
    image: redis:7.4-alpine

  flower:
    image: mher/flower:2.0
    profiles: [monitoring]
    command: ["celery", "--broker=redis://redis:6379/0", "flower"]
    ports: ["127.0.0.1:5555:5555"]
    depends_on: [redis]

volumes:
  pgdata: {}

secrets:
  db_password:
    file: ./secrets/db_password.txt`,
      explanation: "The API and worker share one image (built once), wait for a healthy database, and read the password from a mounted secret. Data stores are reachable only on the project network. `docker compose up -d` starts the core stack; `docker compose --profile monitoring up -d` adds Flower.",
    },
  ],

  quiz: [
    {
      id: "q-depends",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "With `depends_on: [db]` (short form), when does Compose start the API?",
      options: ["After the db healthcheck passes", "After the db container has started", "After the db logs 'ready'", "At the same time as db"],
      answer: 1,
      explanation: "The short form is equivalent to `condition: service_started`. Use `service_healthy` with a healthcheck to wait for readiness.",
    },
    {
      id: "q-envfile",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Variables defined in the project's `.env` file are automatically available inside every service's container.",
      answer: false,
      explanation: "`.env` is used for interpolation of the Compose file only. Pass variables explicitly via `environment:` or `env_file:`.",
    },
    {
      id: "q-interp",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With `TAG=` (set but empty) in the environment, what does `image: app:${TAG-dev}` resolve to?",
      options: ["app:dev", "app:", "An error", "app:TAG"],
      answer: 1,
      explanation: "Without the colon, the default applies only when the variable is unset. An empty value is used as is. `${TAG:-dev}` would give `app:dev`.",
    },
    {
      id: "q-migrate",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the condition so the API waits for a one-shot migration container to exit with code 0: `migrate: { condition: ______ }`",
      accepted: ["service_completed_successfully"],
      explanation: "`service_completed_successfully` waits for the dependency to run to completion with exit code 0.",
    },
    {
      id: "q-down",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "What does `docker compose down` (without flags) remove? (Select all that apply)",
      options: ["The project's containers", "The project's default network", "Named volumes", "Pulled images"],
      answers: [0, 1],
      explanation: "Volumes are removed only with `-v`; images only with `--rmi`.",
    },
  ],

  recap: [
    "compose.yaml declares services, networks, volumes and secrets; `docker compose up` reconciles them.",
    "Services resolve each other by name on the project network.",
    "Use healthchecks + `depends_on` conditions for readiness; one-shot jobs use `service_completed_successfully`.",
    "`.env` feeds interpolation; `environment:`/`env_file:` set container variables.",
    "Secrets mount at /run/secrets; use `*_FILE` variables.",
    "Profiles gate optional services; override files and `include` compose environments.",
  ],

  flashcards: [
    { id: "fc-healthy", kind: "syntax", front: "Wait for a healthy database in Compose?", back: "`depends_on: { db: { condition: service_healthy } }` plus a `healthcheck` on db." },
    { id: "fc-dotenv", kind: "mistake", front: "Why is my `.env` variable missing in the container?", back: "`.env` is for interpolation only; declare it under `environment:` or use `env_file:`." },
    { id: "fc-profile", kind: "concept", front: "What do Compose profiles do?", back: "Services with `profiles:` start only when a listed profile is enabled (`--profile`, `COMPOSE_PROFILES`) or the service is explicitly targeted." },
    { id: "fc-config", kind: "syntax", front: "See the final merged Compose config?", back: "`docker compose config`" },
    { id: "fc-default", kind: "syntax", front: "`${VAR:-x}` vs `${VAR-x}`?", back: "`:-` uses x when VAR is unset or empty; `-` only when unset." },
  ],

  references: [
    { label: "Docker Docs: Compose overview", url: "https://docs.docker.com/compose/" },
    { label: "Compose file reference", url: "https://docs.docker.com/reference/compose-file/" },
    { label: "Docker Docs: Control startup order", url: "https://docs.docker.com/compose/how-tos/startup-order/" },
    { label: "Docker Docs: Variable interpolation", url: "https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/" },
    { label: "Docker Docs: Secrets in Compose", url: "https://docs.docker.com/compose/how-tos/use-secrets/" },
    { label: "Docker Docs: Profiles", url: "https://docs.docker.com/compose/how-tos/profiles/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 11: Debugging and operating containers                              */
/* -------------------------------------------------------------------------- */

const debuggingContainers: Lesson = {
  slug: "debugging-containers",
  title: "Debugging and Operating Containers: Logs, Exit Codes, Restarts and Inspection",
  level: "advanced",
  minutes: 40,
  summary: "A systematic toolkit for broken containers: read logs and exit codes, inspect state and health, get a shell (or a debug sidecar) into minimal images, understand restart policies, and keep hosts healthy with log rotation and pruning.",
  objectives: [
    "Interpret container exit codes and the `State` section of `docker inspect`",
    "Use logs, exec, cp, diff, top, stats and events to locate a fault",
    "Debug distroless and scratch containers without adding tools to the image",
    "Configure restart policies, log rotation and disk hygiene for long-running hosts",
  ],
  keyConcepts: ["Exit codes", "OOMKilled", "docker logs", "docker inspect", "docker exec", "docker debug", "Restart policies", "Restart backoff", "Log drivers and rotation", "docker events", "Disk usage"],

  what: `Debugging a container means answering three questions quickly: **Is it running? If not, why did it stop? If it is, why is it misbehaving?**

Docker gives you a small set of tools that cover nearly every case:

- \`docker ps -a\` and \`docker inspect\`: state, exit code, OOM flag, restart count, health status, mounts, networks, environment.
- \`docker logs\`: everything PID 1 wrote to stdout/stderr.
- \`docker exec\`: run a command (often a shell) inside the running container's namespaces.
- \`docker cp\`, \`docker diff\`, \`docker top\`, \`docker stats\`, \`docker events\`: copy files, see filesystem changes, list processes, watch resource usage, follow lifecycle events.
- \`docker debug\` (Docker Desktop) or a tools container sharing namespaces: debug images that have no shell.

**Restart policies** decide what Docker does automatically when a container exits.`,

  why: `Containers fail in production in a few recurring ways: a crash loop right after deploy, an OOM kill under load, a wrong config value, a dependency that is unreachable, or a full disk. Without a method, engineers fall back to guesswork, or worse, rebuild images with \`curl\` and \`bash\` "just to debug", making production images bigger and less secure.

A disciplined approach (state → exit code → logs → inspect → interactive) finds most faults in minutes. The same mental model transfers directly to Kubernetes, where \`kubectl describe\`, \`kubectl logs --previous\` and \`kubectl debug\` are the equivalents.`,

  how: `**Exit codes** encode how the main process ended:

| Code | Meaning |
|---|---|
| 0 | Exited normally (fine for one-shot jobs; a bug for a server) |
| 1 (or other 1–125 app codes) | Application error: read the logs |
| 125 | \`docker run\` itself failed (bad flag, invalid config) |
| 126 | Command found but not executable (permissions, wrong architecture) |
| 127 | Command not found (typo, missing binary, wrong PATH, shell-form in an image with no shell) |
| 128 + N | Killed by signal N: **137** = SIGKILL (OOM kill or forced stop), **143** = SIGTERM (graceful stop), **139** = SIGSEGV (segfault) |

**Logs.** The default \`json-file\` log driver captures PID 1's stdout/stderr into a JSON file per container; \`docker logs\` reads it. Applications must log to stdout/stderr, not to files inside the container. Without rotation (\`max-size\`, \`max-file\`) those files grow forever.

**Restart policies.** \`no\` (default), \`on-failure[:N]\` (restart on non-zero exit, up to N times), \`always\`, \`unless-stopped\`. Docker waits before each restart with an **exponential backoff** starting at 100 ms and doubling (capped), and resets it once a container stays up for at least 10 seconds.`,

  subtopics: [
    {
      title: "A triage workflow",
      body: `1. **State**: \`docker ps -a --filter name=api\`: Up? Restarting? Exited (code)?
2. **Exit reason**: \`docker inspect api --format '{{.State.ExitCode}} {{.State.OOMKilled}} {{.State.Error}} {{.RestartCount}}'\`
3. **Logs**: \`docker logs --tail 100 --timestamps api\` (logs survive until the container is removed, so stopped containers can still be read).
4. **Config**: \`docker inspect api\` for \`Config.Env\`, \`Config.Cmd\`, \`Mounts\`, \`NetworkSettings\`, \`HostConfig\` (limits, restart policy).
5. **Live behaviour**: \`docker stats\`, \`docker top\`, \`docker exec\` into the container, network checks from a tools container.
6. **Reproduce**: run the same image interactively with an overridden entrypoint: \`docker run --rm -it --entrypoint sh ghcr.io/acme/api:2.4.1\`.`,
    },
    {
      title: "Getting inside: exec, cp, diff",
      body: `\`\`\`bash
docker exec -it api sh                 # interactive shell (if the image has one)
docker exec api env                    # effective environment
docker exec -u 0 api id                # run as root for inspection (debug only)
docker cp api:/app/config/runtime.json ./   # copy files out (works on stopped containers too)
docker diff api                        # A = added, C = changed, D = deleted vs the image
\`\`\`

\`docker diff\` is a quick way to spot an app writing files where it should not (logs to disk, caches in the image path), or to see what an attacker changed in a compromised container before removing it.`,
    },
    {
      title: "Debugging images with no shell",
      body: `Distroless and scratch images have no \`sh\`, so \`docker exec -it api sh\` fails with exit 126/127 or "executable file not found". Options:

- **docker debug** (Docker Desktop): \`docker debug api\` attaches a toolbox shell to the container's namespaces and filesystem without modifying the image.
- **Share namespaces with a tools image**: \`docker run --rm -it --network container:api --pid container:api nicolaka/netshoot\`. You see its processes (\`ps\`), its network (\`ss\`, \`dig\`, \`curl\`), and can read its filesystem via \`/proc/<pid>/root\`.
- **Debug variants**: distroless publishes \`:debug\` tags with a busybox shell, for use in non-production environments only.

Kubernetes offers the same idea natively with ephemeral containers (\`kubectl debug -it pod/api --image=busybox --target=api\`).`,
    },
    {
      title: "Restart policies and crash loops",
      body: `| Policy | Restarts on exit? | After \`docker stop\`? | After daemon restart? |
|---|---|---|---|
| \`no\` | Never | – | No |
| \`on-failure[:N]\` | Only non-zero exit, up to N times | No | Yes, if it had not been stopped manually |
| \`always\` | Always | No (until daemon restart) | Yes, even if it had been stopped manually |
| \`unless-stopped\` | Always | No | Only if it was not stopped manually |

A container that keeps failing shows \`Restarting (1) 3 seconds ago\` and an increasing \`RestartCount\`. Restarting hides the problem but does not fix it; read the logs of the **previous** run (\`docker logs\` shows all runs concatenated) and check the exit code.`,
    },
    {
      title: "Host hygiene: logs, disk and events",
      body: `Long-running Docker hosts fail most often from **full disks**:

- Configure log rotation globally in \`/etc/docker/daemon.json\` (\`"log-driver": "json-file", "log-opts": {"max-size": "10m", "max-file": "3"}\`) or use the \`local\` driver, which rotates and compresses by default. Settings apply to containers created after the change.
- \`docker system df\` shows space used by images, containers, volumes and build cache; \`docker system prune\`, \`docker image prune -a\`, \`docker builder prune\` reclaim it (carefully, never blindly with \`--volumes\` on a database host).
- \`docker events --filter type=container --filter event=oom\` streams lifecycle events (start, die, oom, health_status), useful for spotting crash loops and OOM kills in real time.`,
    },
  ],

  syntax: {
    body: "The debugging toolkit in one place.",
    code: {
      language: "bash",
      code: `docker ps -a --format 'table {{.Names}}\\t{{.Status}}\\t{{.Image}}'
docker inspect api --format '{{.State.Status}} exit={{.State.ExitCode}} oom={{.State.OOMKilled}} restarts={{.RestartCount}}'
docker inspect api --format '{{json .State.Health}}' | jq
docker logs -f --since 10m --timestamps api
docker exec -it api sh
docker debug api                         # Docker Desktop: toolbox for shell-less images
docker run --rm -it --network container:api --pid container:api nicolaka/netshoot
docker top api                           # processes, host PIDs
docker stats --no-stream                 # CPU, memory vs limit, net and block I/O
docker diff api
docker events --since 30m --filter container=api
docker update --restart unless-stopped --memory 1g --memory-swap 1g api
docker system df -v`,
    },
  },

  examples: [
    {
      id: "exit-127",
      title: "Exit 127: command not found",
      level: "basic",
      language: "bash",
      code: `$ docker run --name job ghcr.io/acme/report:1.0
$ docker ps -a --filter name=job --format '{{.Status}}'
Exited (127) 4 seconds ago
$ docker logs job
/bin/sh: 1: python: not found

# The image is based on python:3.13-slim, which provides "python3" and "python";
# but this Dockerfile used FROM debian:bookworm-slim by mistake.
$ docker run --rm --entrypoint sh ghcr.io/acme/report:1.0 -c 'ls /usr/bin | grep -i py'
(no output)`,
      explanation: "Exit 127 comes from the shell when it cannot find a command. The fastest confirmation is to run the same image with an overridden entrypoint and look around. Common causes: wrong base image, binary not copied in a multi-stage build, or a shell-form CMD in an image that has no `/bin/sh`.",
    },
    {
      id: "explain-exit",
      title: "Turning exit codes into diagnoses",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const signals = { 2: "SIGINT", 6: "SIGABRT", 9: "SIGKILL", 11: "SIGSEGV", 15: "SIGTERM" };

function explain({ ExitCode: code, OOMKilled: oom }) {
  if (oom) return code + ": killed by the kernel OOM killer (memory limit)";
  if (code === 0) return "0: exited normally";
  if (code === 125) return "125: docker run failed (daemon or config error)";
  if (code === 126) return "126: command not executable";
  if (code === 127) return "127: command not found";
  if (code > 128 && code <= 128 + 64) {
    const n = code - 128;
    return code + ": terminated by signal " + n + (signals[n] ? " (" + signals[n] + ")" : "");
  }
  return code + ": application error, read the logs";
}

const states = [
  { ExitCode: 137, OOMKilled: true },
  { ExitCode: 137, OOMKilled: false },
  { ExitCode: 143, OOMKilled: false },
  { ExitCode: 139, OOMKilled: false },
  { ExitCode: 1, OOMKilled: false },
  { ExitCode: 127, OOMKilled: false },
];
for (const s of states) console.log(explain(s));`,
      expectedOutput: `137: killed by the kernel OOM killer (memory limit)
137: terminated by signal 9 (SIGKILL)
143: terminated by signal 15 (SIGTERM)
139: terminated by signal 11 (SIGSEGV)
1: application error, read the logs
127: command not found`,
      explanation: "137 alone is ambiguous: the OOM killer and a forced `docker stop`/`docker kill` both send SIGKILL. The `OOMKilled` flag disambiguates. 143 usually means a normal stop, which is only a problem if nobody asked the container to stop.",
    },
    {
      id: "crash-loop",
      title: "Intermediate: diagnosing a restart loop",
      level: "intermediate",
      language: "bash",
      code: `$ docker ps --filter name=api --format '{{.Status}}'
Restarting (1) 8 seconds ago

$ docker inspect api --format 'restarts={{.RestartCount}} policy={{.HostConfig.RestartPolicy.Name}}'
restarts=14 policy=unless-stopped

$ docker logs --tail 5 api
Error: connect ECONNREFUSED 172.19.0.4:5432
    at TCPConnectWrapper.afterConnect [as oncomplete] (node:net:1611:16)

$ docker inspect db --format '{{.State.Status}} {{.State.Health.Status}}'
running unhealthy
$ docker inspect db --format '{{range .State.Health.Log}}{{.Output}}{{end}}' | tail -n 2
pg_isready: /var/run/postgresql:5432 - no response`,
      explanation: "The API exits with code 1 because it cannot reach the database; the restart policy hides the failure as a loop. Following the dependency shows the real fault: PostgreSQL is unhealthy. Health logs (`.State.Health.Log`) keep the output of the last few health probes, which often contains the root cause.",
    },
    {
      id: "distroless-debug",
      title: "Advanced: debugging a distroless container",
      level: "advanced",
      language: "bash",
      code: `$ docker exec -it payments sh
OCI runtime exec failed: exec failed: unable to start container process:
exec: "sh": executable file not found in $PATH: unknown

# Share PID + network namespaces with a toolbox
$ docker run --rm -it --pid container:payments --network container:payments nicolaka/netshoot
netshoot# ps aux
PID   USER     COMMAND
    1 65532    /nodejs/bin/node dist/server.js
netshoot# ls /proc/1/root/app/dist          # the target's filesystem via /proc
server.js  routes/  ...
netshoot# ss -ltnp
LISTEN 0 511 0.0.0.0:8080 users:(("node",pid=1,fd=21))
netshoot# curl -s localhost:8080/healthz
{"status":"degraded","stripe":"timeout"}
netshoot# dig +short api.stripe.com
(no answer)   → DNS problem from this network`,
      explanation: "The production image stays minimal; the tools come from a separate container that joins the target's namespaces only for the debugging session. `/proc/1/root` exposes the target's root filesystem. `docker debug` on Docker Desktop and `kubectl debug` in Kubernetes automate exactly this pattern.",
    },
    {
      id: "daemon-json",
      title: "Real-world: hardening a Docker host's defaults",
      level: "real-world",
      language: "json",
      code: `{
  "log-driver": "local",
  "log-opts": { "max-size": "20m", "max-file": "5" },
  "live-restore": true,
  "default-ulimits": { "nofile": { "Name": "nofile", "Soft": 65536, "Hard": 65536 } },
  "userland-proxy": false,
  "no-new-privileges": true,
  "features": { "buildkit": true }
}`,
      explanation: "`/etc/docker/daemon.json` sets host-wide defaults: rotated, compressed logs so disks do not fill; `live-restore` keeps containers running while dockerd is upgraded or restarted; sane file-descriptor limits; `no-new-privileges` for every container by default. Restart dockerd after editing, and remember log options only affect containers created afterwards.",
    },
  ],

  visualization: {
    id: "docker-layers",
    caption: "Use the layer view while debugging: `docker diff` lists exactly the changes in the container's writable layer on top of the read-only image layers. Unexpected additions there (logs, caches, downloaded binaries) point to misconfiguration or compromise.",
  },

  internals: `### Where \`docker logs\` comes from

The containerd shim holds the container's stdout/stderr pipes. dockerd reads them and passes each line to the configured **log driver**: \`json-file\` (default) writes \`{"log":"…","stream":"stdout","time":"…"}\` lines to \`/var/lib/docker/containers/<id>/<id>-json.log\`; \`local\` uses a compact, rotated, compressed format; \`journald\`, \`syslog\`, \`fluentd\`, \`awslogs\`, \`gcplogs\` ship logs elsewhere. \`docker logs\` works with \`json-file\`, \`local\` and \`journald\` (and others through dual logging, enabled by default since Docker 20.10).

If PID 1 writes faster than the log driver can process (blocking mode, the default), writes to stdout block, which can stall the application. \`--log-opt mode=non-blocking\` with a ring buffer trades possible log loss for availability.

### How exec works

\`docker exec\` asks containerd to start an **additional process** in the existing container: runc \`setns()\`s into each of the container's namespaces, joins its cgroup, applies the same capabilities and seccomp profile, and execs the command. That is why exec'd processes share limits with the app (and can be OOM-killed with it) and why exec fails if the binary does not exist in the container's filesystem.

### Restart manager

dockerd's restart manager watches for container exits, applies the policy, and sleeps with a backoff that doubles from 100 ms (and resets after 10 s of successful running). With \`live-restore\`, containers keep running while dockerd is down because the shims, not dockerd, are their parents.

> [!INFO]
> The HEALTHCHECK status is informational in plain Docker. Nothing restarts an \`unhealthy\` container unless an orchestrator (Swarm, an autoheal sidecar, Kubernetes liveness probes) acts on it.`,

  mistakes: [
    {
      title: "Logging to files inside the container",
      explanation: "Logs written to `/app/logs/*.log` are invisible to `docker logs`, fill the writable layer and disappear with the container. Log to stdout/stderr and let the log driver handle storage and shipping.",
      wrong: { language: "javascript", code: `const stream = fs.createWriteStream("/app/logs/app.log");\nlogger.pipe(stream);` },
      right: { language: "javascript", code: `// structured JSON to stdout; the platform collects it\nconsole.log(JSON.stringify({ level: "info", msg: "order created", orderId }));` },
    },
    {
      title: "No log rotation",
      explanation: "The default json-file driver has no size limit unless configured. A chatty container can fill the host disk and take down every container on it. Set `max-size`/`max-file` or use the `local` driver.",
    },
    {
      title: "Adding debugging tools to production images",
      explanation: "Installing bash, curl and procps \"for debugging\" grows the image and helps attackers. Use `docker debug`, namespace-sharing tools containers or `kubectl debug` instead.",
      wrong: { language: "dockerfile", code: `RUN apt-get update && apt-get install -y curl vim procps net-tools` },
      right: { language: "bash", code: `docker run --rm -it --network container:api --pid container:api nicolaka/netshoot` },
    },
    {
      title: "Treating `restart: always` as a fix",
      explanation: "A restart policy keeps a broken container flapping and hides the error in an ever-growing restart count. Investigate exit codes and logs; use restarts for resilience against transient failures, not as error handling.",
    },
  ],

  bestPractices: [
    "Follow a fixed triage order: state → exit code/OOM flag → logs → inspect config → interactive debugging.",
    "Log structured JSON to stdout/stderr; never to files inside the container.",
    "Configure log rotation (or the `local` driver) and `live-restore` on every Docker host.",
    "Use `unless-stopped` or `on-failure:N` for services on single hosts; alert on rising restart counts.",
    "Debug minimal images with `docker debug` or a tools container sharing namespaces, never by adding tools to the image.",
    "Watch `docker system df` and prune build cache and unused images on a schedule, excluding volumes.",
  ],

  interview: [
    {
      question: "A container exits immediately after `docker run`. How do you investigate?",
      answer: "Check `docker ps -a` for the exit code, then `docker logs <name>` (logs persist for stopped containers). Interpret the code: 0 means the main process finished (often a server that daemonised or a wrong CMD), 125 a docker run error, 126/127 command not executable or not found, 137 SIGKILL/OOM, 1 an application error. Inspect `Config.Cmd/Entrypoint`, then reproduce with `docker run -it --entrypoint sh image` to look inside.",
      level: "beginner",
    },
    {
      question: "How do you debug a running container whose image has no shell?",
      answer: "Do not rebuild the image with tools. Use `docker debug` (Docker Desktop) or run a tools image that joins the target's namespaces: `docker run -it --pid container:X --network container:X nicolaka/netshoot`. You can see its processes, test its network, and read its filesystem through `/proc/<pid>/root`. In Kubernetes, use `kubectl debug` with an ephemeral container and `--target`.",
      level: "intermediate",
    },
    {
      question: "What is the difference between the `always` and `unless-stopped` restart policies?",
      answer: "Both restart a container whenever it exits. The difference is after a manual `docker stop` followed by a daemon restart (for example a host reboot): `always` starts the container again, `unless-stopped` leaves it stopped because the user explicitly stopped it.",
      level: "intermediate",
    },
    {
      question: "A Docker host ran out of disk. Where does the space usually go and how do you prevent it?",
      answer: "Typically unrotated json-file container logs, accumulated images and build cache, stopped containers' writable layers, and dangling volumes. `docker system df -v` shows the breakdown. Prevent it with log rotation (`max-size`, `max-file` or the `local` driver), scheduled `docker image prune`/`builder prune`, apps logging to stdout instead of files, and monitoring disk usage with alerts.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "should-restart",
      title: "Implement Docker's restart policy decision",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`shouldRestart(policy, exitCode, restartCount, manuallyStopped = false)\` returning \`true\` if Docker would restart the container after it exits.

- \`"no"\`: never.
- \`"always"\` and \`"unless-stopped"\`: always, unless \`manuallyStopped\` is true.
- \`"on-failure"\`: only if \`exitCode !== 0\` and not manually stopped. \`"on-failure:N"\` additionally requires \`restartCount < N\`.
- Throw \`Error("unknown policy")\` for anything else.`,
      requirements: ["Parse `on-failure:N`", "Respect manual stops", "Exit code 0 never restarts on-failure"],
      input: `shouldRestart("on-failure:3", 1, 3)`,
      expectedOutput: "false",
      starter: `function shouldRestart(policy, exitCode, restartCount, manuallyStopped = false) {
  return policy !== "no";
}
`,
      hints: [
        "Handle `manuallyStopped` first: no policy restarts a container the user stopped (until the daemon restarts).",
        "Split `on-failure:N` on `:` and convert N with `Number`.",
      ],
      tests: [
        { description: "no never restarts", call: `shouldRestart("no", 1, 0)`, expected: false },
        { description: "always restarts even on exit 0", call: `shouldRestart("always", 0, 5)`, expected: true },
        { description: "on-failure ignores success", call: `shouldRestart("on-failure", 0, 0)`, expected: false },
        { description: "on-failure:3 within budget", call: `shouldRestart("on-failure:3", 1, 2)`, expected: true },
        { description: "on-failure:3 budget exhausted", call: `shouldRestart("on-failure:3", 1, 3)`, expected: false },
        { description: "manual stop wins", call: `shouldRestart("unless-stopped", 143, 0, true)`, expected: false, hidden: true },
        { description: "unknown policy throws", call: `(() => { try { shouldRestart("sometimes", 1, 0); return "no error"; } catch (e) { return e.message; } })()`, expected: "unknown policy", hidden: true },
      ],
      solution: `function shouldRestart(policy, exitCode, restartCount, manuallyStopped = false) {
  const [name, max] = policy.split(":");
  if (!["no", "always", "unless-stopped", "on-failure"].includes(name)) {
    throw new Error("unknown policy");
  }
  if (name === "no" || manuallyStopped) return false;
  if (name === "always" || name === "unless-stopped") return true;
  // on-failure[:N]
  if (exitCode === 0) return false;
  if (max !== undefined && restartCount >= Number(max)) return false;
  return true;
}`,
      explanation: "`on-failure:N` is the most honest policy for jobs: it retries transient failures a bounded number of times and then leaves the container stopped with its exit code visible. `always`/`unless-stopped` suit long-running services, combined with alerting on restart counts so loops are noticed.",
    },
    {
      kind: "code",
      id: "backoff",
      title: "Compute the restart backoff schedule",
      difficulty: "easy",
      language: "javascript",
      prompt: "Docker waits before each automatic restart. The first delay is 100 ms and each subsequent delay doubles, capped at `maxMs` (default 60000). If a run lasted at least 10 seconds, the delay resets to 100 ms. Write `restartDelays(runDurationsMs, maxMs = 60000)` that returns the delay applied **after** each run, given how long each run lasted.",
      requirements: ["Start at 100 ms", "Double after each short run", "Cap at maxMs", "Reset after a run of at least 10 s"],
      input: "restartDelays([50, 50, 50])",
      expectedOutput: "[100, 200, 400]",
      starter: `function restartDelays(runDurationsMs, maxMs = 60000) {
  return runDurationsMs.map(() => 100);
}
`,
      hints: [
        "Keep a `next` delay starting at 100.",
        "For each run: if it lasted >= 10000 ms, reset `next` to 100 before using it.",
        "Push `next`, then set `next = Math.min(next * 2, maxMs)`.",
      ],
      tests: [
        { description: "doubling", call: "restartDelays([50, 50, 50])", expected: [100, 200, 400] },
        { description: "reset after a long run", call: "restartDelays([50, 50, 15000, 50])", expected: [100, 200, 100, 200] },
        { description: "cap", call: "restartDelays([1, 1, 1, 1, 1], 500)", expected: [100, 200, 400, 500, 500] },
        { description: "exactly 10 s resets", call: "restartDelays([1, 10000])", expected: [100, 100], hidden: true },
      ],
      solution: `function restartDelays(runDurationsMs, maxMs = 60000) {
  const delays = [];
  let next = 100;
  for (const duration of runDurationsMs) {
    if (duration >= 10000) next = 100;
    delays.push(next);
    next = Math.min(next * 2, maxMs);
  }
  return delays;
}`,
      explanation: "Exponential backoff protects the host and dependencies from a tight crash loop while still recovering quickly from one-off failures. Kubernetes' CrashLoopBackOff uses the same idea with a 10 s start and a 5 minute cap.",
    },
  ],

  quiz: [
    {
      id: "q-137-vs-143",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A container stopped with exit code 143. What happened?",
      options: ["It was OOM-killed", "It received SIGTERM and exited (e.g. `docker stop`)", "Command not found", "It segfaulted"],
      answer: 1,
      explanation: "143 = 128 + 15 (SIGTERM). A graceful stop usually looks like this.",
    },
    {
      id: "q-logs-stopped",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "You can read `docker logs` of a container that has exited but has not been removed.",
      answer: true,
      explanation: "Logs are kept with the container until `docker rm`. That is why `--rm` containers are harder to debug after a failure.",
    },
    {
      id: "q-noshell",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`docker exec -it api sh` fails with `executable file not found`. The image is distroless. What is the best next step?",
      options: ["Rebuild the image with bash", "Use `docker debug api` or run a tools container with `--pid container:api --network container:api`", "Restart the container", "Use `docker attach`"],
      answer: 1,
      explanation: "Bring tools to the container's namespaces instead of putting tools into the image.",
    },
    {
      id: "q-unhealthy",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "In plain Docker (no Swarm/Kubernetes), a container whose HEALTHCHECK reports `unhealthy` is restarted automatically.",
      answer: false,
      explanation: "Docker only records the health status. Compose uses it for `depends_on`; orchestrators act on it.",
    },
    {
      id: "q-disk",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A Docker host's disk is full. Which are likely culprits? (Select all that apply)",
      options: ["Unrotated json-file logs", "Build cache and unused images", "Stopped containers' writable layers", "Published ports"],
      answers: [0, 1, 2],
      explanation: "`docker system df -v` shows the breakdown; published ports use no disk.",
    },
  ],

  recap: [
    "Triage in order: state → exit code and OOMKilled → logs → inspect config → interactive debugging.",
    "125/126/127 are start-up problems; 128+N means signal N (137 SIGKILL/OOM, 143 SIGTERM, 139 SIGSEGV).",
    "Log to stdout/stderr; configure rotation or the `local` driver.",
    "Debug shell-less images with `docker debug` or a namespace-sharing tools container.",
    "Restart policies: no, on-failure[:N], always, unless-stopped; backoff doubles from 100 ms and resets after 10 s.",
    "Keep hosts healthy with `docker system df`, scheduled pruning and `live-restore`.",
  ],

  flashcards: [
    { id: "fc-127", kind: "concept", front: "Exit code 127?", back: "Command not found: wrong binary name, missing file, wrong PATH, or no shell for a shell-form command." },
    { id: "fc-oomflag", kind: "syntax", front: "Check whether a container was OOM-killed?", back: "`docker inspect -f '{{.State.OOMKilled}}' <name>`" },
    { id: "fc-netshoot", kind: "syntax", front: "Debug a distroless container's network?", back: "`docker run --rm -it --network container:<name> --pid container:<name> nicolaka/netshoot`" },
    { id: "fc-unless", kind: "concept", front: "`always` vs `unless-stopped`?", back: "Both restart on exit; after a manual stop and a daemon restart, `always` starts it again, `unless-stopped` does not." },
    { id: "fc-logrot", kind: "mistake", front: "Why did the host disk fill up with logs?", back: "json-file logs are unbounded by default. Set `max-size`/`max-file` or use the `local` driver." },
  ],

  references: [
    { label: "Docker CLI reference: docker inspect", url: "https://docs.docker.com/reference/cli/docker/inspect/" },
    { label: "Docker Docs: Start containers automatically (restart policies)", url: "https://docs.docker.com/engine/containers/start-containers-automatically/" },
    { label: "Docker Docs: Configure logging drivers", url: "https://docs.docker.com/engine/logging/configure/" },
    { label: "Docker Docs: docker debug", url: "https://docs.docker.com/reference/cli/docker/debug/" },
    { label: "Docker Docs: Live restore", url: "https://docs.docker.com/engine/daemon/live-restore/" },
  ],
};

const composeAndOperations: Module = {
  slug: "compose-and-operations",
  title: "Compose and Operating Containers",
  level: "advanced",
  introduction: `With images, storage and networking in place, this module puts everything together. You will describe whole applications declaratively with Docker Compose (health-gated start-up, profiles, environment and secrets), and then learn to operate and debug containers systematically: exit codes, logs, inspection, shell-less debugging, restart policies and host hygiene.`,
  objectives: [
    "Write Compose files with health-based ordering, profiles, overrides and secrets",
    "Distinguish interpolation from container environment and avoid leaking credentials",
    "Diagnose failed and misbehaving containers from exit codes, logs and inspect output",
    "Configure restart policies, log rotation and disk hygiene for long-running hosts",
  ],
  lessons: [dockerCompose, debuggingContainers],
  quiz: [
    {
      id: "m5-network",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In a Compose project, how does the `api` service reach the `db` service?",
      options: ["By the db container's IP address", "By the hostname `db` on the project network", "Via localhost", "Only through a published port"],
      answer: 1,
      explanation: "Compose creates a project network and registers each service name in the embedded DNS.",
    },
    {
      id: "m5-secret",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Where does Compose mount a secret named `db_password` inside the container?",
      options: ["/etc/secrets/db_password", "/run/secrets/db_password", "As env var DB_PASSWORD", "/var/lib/docker/secrets"],
      answer: 1,
      explanation: "Secrets are files under `/run/secrets/<name>`; apps read them directly or via `*_FILE` variables.",
    },
    {
      id: "m5-loop",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "`docker compose ps` shows `api` as `Restarting (1)`. What do you check first?",
      options: ["Rebuild the image", "`docker compose logs api` and the exit code, then the health of its dependencies", "Increase the restart count", "Delete the volumes"],
      answer: 1,
      explanation: "Exit code 1 is an application error; the logs explain it, and dependencies are a frequent root cause.",
    },
    {
      id: "m5-interp",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`${TAG:?TAG is required}` in compose.yaml makes `docker compose up` fail with that message when TAG is unset or empty.",
      answer: true,
      explanation: "The `:?` form errors on unset or empty values, a safe default for required deployment settings.",
    },
    {
      id: "m5-oom",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "`docker inspect` shows `ExitCode: 137, OOMKilled: false`. Which is the most likely explanation?",
      options: ["The kernel OOM killer", "The container was force-killed (e.g. `docker kill`, or `docker stop` timed out)", "Command not found", "A segfault"],
      answer: 1,
      explanation: "137 is SIGKILL. With OOMKilled false, something other than the OOM killer sent it: a forced kill or a stop timeout.",
    },
  ],
  assignment: {
    title: "Compose a production-like stack and break it on purpose",
    brief: "Build a Compose application (API, worker, PostgreSQL, Redis, reverse proxy) and then run a series of fault-injection drills, diagnosing each one with the debugging toolkit.",
    requirements: [
      "compose.yaml with healthchecks, `depends_on` conditions, a migration job, named volumes, two networks and file-based secrets",
      "A `debug` profile with an admin UI and a `compose.prod.yaml` override with read-only root, dropped capabilities, log rotation and resource limits",
      "Drill 1: set the API memory limit too low and diagnose the OOM kill",
      "Drill 2: break the database healthcheck and observe the dependent service's behaviour",
      "Drill 3: remove a binary from the image and diagnose the resulting exit code",
      "Drill 4: debug the distroless API container's network without adding tools to its image",
    ],
    acceptanceCriteria: [
      "`docker compose up -d --wait` brings the stack to healthy from scratch",
      "`docker compose config` shows no secrets in plain text",
      "Each drill has a short write-up: symptom, commands used, evidence (exit code, logs, inspect output) and fix",
      "Restart policies are chosen deliberately per service and justified",
    ],
    stretchGoals: ["Add `develop.watch` rules and use `docker compose watch` for the API", "Ship logs to a local Loki or Elasticsearch with a logging driver"],
  },
  summary: [
    "Compose declares and reconciles multi-container applications on one host.",
    "Health-gated `depends_on`, profiles, overrides and secrets make stacks reliable and safe.",
    "Exit codes, logs and inspect output locate most faults quickly.",
    "Minimal images stay minimal: bring debugging tools to the container, not into it.",
  ],
};

export default composeAndOperations;
