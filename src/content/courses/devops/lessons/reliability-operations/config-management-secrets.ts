import type { Lesson } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Configuration management and secrets management                             */
/* -------------------------------------------------------------------------- */

const configManagementSecrets: Lesson = {
  slug: "config-management-secrets",
  title: "Configuration Management and Secrets Management",
  level: "intermediate",
  minutes: 45,
  summary: "Keep servers and applications consistently configured with idempotent tools such as Ansible or with immutable images, separate configuration from code following the twelve-factor approach, and store, deliver and rotate secrets safely with a secrets manager, short-lived credentials and secret scanning.",
  objectives: [
    "Explain idempotent configuration management and write a basic Ansible playbook with inventory, tasks and handlers",
    "Compare mutable configuration management with immutable images and cloud-init",
    "Apply twelve-factor configuration: environment-specific values outside the code with clear precedence",
    "Choose a secrets store (Vault, AWS Secrets Manager, SOPS) and deliver secrets without leaking them",
    "Use dynamic, short-lived credentials, rotation and secret scanning to limit the damage of a leak",
  ],
  keyConcepts: ["Configuration management", "Idempotency", "Ansible inventory, playbooks, modules, handlers", "Immutable infrastructure", "cloud-init", "Twelve-factor config", "Configuration precedence", "Secrets manager", "Dynamic secrets and leases", "Secret rotation", "SOPS / encrypted files", "Secret scanning"],

  what: `**Configuration** is everything that varies between deployments of the same code: hostnames, ports, feature toggles, pool sizes, log levels. **Secrets** are the subset of configuration that grants access: database passwords, API keys, TLS private keys, signing keys, cloud credentials.

**Configuration management (CM)** tools such as **Ansible**, Chef, Puppet and Salt describe the desired state of machines (packages installed, files present, services running) and converge servers to it. Ansible, the most widely used today, is agentless: it connects over SSH and runs small **modules** that each check the current state before changing anything.

**Secrets management** is the practice and tooling for storing secrets encrypted, controlling and auditing who can read them, delivering them to applications at runtime, and rotating or revoking them. Common tools are **HashiCorp Vault** (or its fork OpenBao), cloud services such as **AWS Secrets Manager** and **SSM Parameter Store**, Azure Key Vault and GCP Secret Manager, and **SOPS** for encrypted files in Git.`,

  why: `Hand-configured servers drift: one has an extra package, another a different \`nginx.conf\`, and nobody can rebuild them after a disk failure. CM makes configuration repeatable, reviewable and testable, just as Terraform does for the infrastructure around it.

Secrets are the most common way attackers move from a small foothold to a full breach. Leaked keys in public repositories are found by automated scanners within minutes; credentials baked into container images are visible to anyone who can pull the image; a password shared in a team chat lives forever. Every year, credential leaks appear near the top of breach reports.

Good secret handling limits the **blast radius**: each service gets only the secrets it needs, credentials expire quickly, every read is audited, and a leaked value can be revoked and rotated in minutes without redeploying everything.`,

  how: `### Configuration

1. **Separate config from code** (twelve-factor app, factor III): the same artefact runs in every environment; only configuration differs.
2. **Layer it with a clear precedence**, for example: built-in defaults < config file < environment variables < command-line flags.
3. **Validate at startup**: fail fast with a clear error if a required value is missing or invalid.

### Machine configuration

- **Mutable approach:** Ansible connects to existing servers and converges them. Every module is **idempotent**: \`apt: name=nginx state=present\` installs nginx only if it is missing and reports \`changed\` only when it did something.
- **Immutable approach:** bake everything into an image (Packer AMI, container image), configure only instance-specific details at boot with **cloud-init**, and replace instances instead of modifying them.

### Secrets

1. Store secrets in a **secrets manager**, encrypted at rest with keys held in a KMS or HSM.
2. Applications **authenticate with their identity** (IAM role, Kubernetes service account, OIDC token), not with a stored password, and receive only the secrets their policy allows.
3. Prefer **dynamic secrets**: the manager creates a unique database user or cloud credential on request with a **lease** (TTL) and deletes it when the lease expires.
4. **Rotate** static secrets on a schedule and immediately after suspected exposure; **audit** every read.
5. **Scan** commits, images and logs for secrets so leaks are caught before or soon after they happen.`,

  subtopics: [
    {
      title: "Ansible: inventory, playbooks, modules and handlers",
      body: `- **Inventory**: the hosts to manage, grouped (\`[web]\`, \`[db]\`), with variables per group or host. It can be a static INI/YAML file or dynamic (generated from a cloud API).
- **Playbook**: YAML listing **plays**; each play targets hosts and runs **tasks** in order.
- **Modules**: units of work such as \`ansible.builtin.apt\`, \`template\`, \`service\`, \`user\`, \`lineinfile\`. Each reports \`ok\` (already correct) or \`changed\`.
- **Handlers**: tasks that run once at the end of the play, and only if notified by a task that changed something; for example, reload nginx only when its config file changed.
- **Roles** package tasks, templates, handlers and defaults for reuse; **Ansible Galaxy** collections distribute them.
- **Check mode** (\`--check --diff\`) previews changes like a Terraform plan.`,
      code: {
        language: "yaml",
        code: `# inventory.yml
all:
  children:
    web:
      hosts:
        web-1.internal: {}
        web-2.internal: {}
      vars:
        nginx_worker_connections: 2048

# site.yml
- name: Configure web servers
  hosts: web
  become: true
  tasks:
    - name: Install nginx
      ansible.builtin.apt:
        name: nginx
        state: present
        update_cache: true

    - name: Deploy nginx configuration
      ansible.builtin.template:
        src: templates/nginx.conf.j2
        dest: /etc/nginx/nginx.conf
        mode: "0644"
        validate: nginx -t -c %s        # refuse to install a broken config
      notify: Reload nginx

    - name: Ensure nginx is running and enabled
      ansible.builtin.service:
        name: nginx
        state: started
        enabled: true

  handlers:
    - name: Reload nginx
      ansible.builtin.service:
        name: nginx
        state: reloaded`,
      },
    },
    {
      title: "Mutable configuration vs immutable images",
      body: `| | Mutable (Ansible on long-lived servers) | Immutable (images + replace) |
|---|---|---|
| Change process | Run the playbook against existing hosts | Build a new image, roll instances |
| Drift | Possible between runs | Nearly none: instances are never modified |
| Rollback | Re-run old playbook (may not undo everything) | Redeploy the previous image |
| Speed of small change | Fast | Slower (build, then roll) |
| Typical today | Databases, bare metal, network devices, legacy fleets | Containers, autoscaling groups, Kubernetes nodes |

**cloud-init** runs on first boot of most cloud Linux images and applies user data: create users, write files, install packages, run commands. In an immutable setup it handles only what differs per instance (hostname, environment name), while the image carries everything else. Ansible remains useful for building images (Packer can run Ansible) and for systems that cannot be replaced easily.`,
      code: {
        language: "yaml",
        code: `#cloud-config
hostname: api-7
write_files:
  - path: /etc/app/env
    permissions: "0640"
    content: |
      APP_ENV=production
      APP_REGION=eu-west-1
runcmd:
  - systemctl enable --now app.service`,
      },
    },
    {
      title: "Twelve-factor configuration and precedence",
      body: `The twelve-factor rule: **store config in the environment** so the same build runs everywhere and config never sits in the codebase. In practice:

- Commit **non-secret defaults** (in code or a \`config/default.yaml\`).
- Override per environment with files rendered at deploy time, environment variables, Kubernetes ConfigMaps or a config service.
- Keep the precedence order documented and predictable; the most specific source (a command-line flag) wins.
- **Validate** the merged result at startup with a schema (Zod, JSON Schema, Pydantic) and crash early with a helpful message.
- Environment variables are convenient but not ideal for secrets: they are inherited by child processes and can show up in crash dumps, debug pages and \`/proc/<pid>/environ\`. Mounted files with tight permissions, or fetching from the secrets manager at startup, leak less.`,
    },
    {
      title: "Secrets stores: Vault, cloud secret managers and SOPS",
      body: `- **HashiCorp Vault** (BSL licence since 1.14; **OpenBao** is the open-source fork): a central server with pluggable **auth methods** (Kubernetes, AWS IAM, OIDC, AppRole), **secrets engines** (KV, database dynamic credentials, PKI certificates, cloud credentials, transit encryption-as-a-service), fine-grained **policies** and a full audit log.
- **AWS Secrets Manager**: managed storage with IAM-based access, built-in rotation via Lambda functions and native integration with RDS. **SSM Parameter Store** \`SecureString\` is a cheaper option for simple values without managed rotation.
- **SOPS** (Secrets OPerationS, a CNCF project) encrypts the *values* in YAML/JSON/ENV files with AWS KMS, GCP KMS, Azure Key Vault, age or PGP keys, leaving keys readable. Encrypted files can be committed and reviewed in Git; CI or GitOps tools decrypt at deploy time.
- **Kubernetes Secrets** are only base64-encoded by default; enable encryption at rest and restrict RBAC, or sync from an external manager with the External Secrets Operator. The Kubernetes course covers this in depth.`,
      code: {
        language: "bash",
        code: `# Vault: static KV secret
vault kv put secret/checkout/stripe api_key="sk_live_..."
vault kv get -field=api_key secret/checkout/stripe

# Vault: dynamic database credentials (unique user per request, 1h lease)
vault read database/creds/checkout-readonly
#   lease_id        database/creds/checkout-readonly/2f6a...
#   lease_duration  1h
#   username        v-k8s-checkout-ro-8Hq2...
#   password        A1a-zk3...

# AWS Secrets Manager
aws secretsmanager get-secret-value --secret-id prod/checkout/db --query SecretString --output text

# SOPS: encrypt values with a KMS key, commit the encrypted file
sops --encrypt --kms arn:aws:kms:eu-west-1:123456789012:key/abcd... secrets.yaml > secrets.enc.yaml
sops --decrypt secrets.enc.yaml`,
      },
    },
    {
      title: "Short-lived credentials, rotation and secret scanning",
      body: `**Short-lived beats long-lived.** A credential that expires in an hour is worth little to an attacker who finds it in a log next week. Examples: Vault dynamic database users, AWS STS role sessions, GitHub Actions OIDC tokens exchanged for cloud credentials (covered in the CI/CD course), workload identity on Kubernetes.

**Rotation** replaces static secrets regularly. Safe rotation uses **two valid versions** during the switch: create the new credential, deploy it to consumers, verify, then revoke the old one. AWS Secrets Manager tracks this with \`AWSPENDING\`, \`AWSCURRENT\` and \`AWSPREVIOUS\` version stages.

**Secret scanning** catches leaks:
- Pre-commit hooks and CI checks with **gitleaks** or **trufflehog**.
- GitHub **push protection** blocks pushes containing known token formats; GitHub notifies many providers (AWS, Stripe, Slack) who revoke leaked keys automatically.
- Image scanners (Trivy) find secrets baked into container layers.

If a secret reaches Git, **assume it is compromised**: rotate it first, then clean history. Deleting the file in a new commit does not remove it from history or from forks and clones.`,
    },
  ],

  syntax: {
    body: "Everyday commands across the tools in this lesson (display only):",
    code: {
      language: "bash",
      code: `# Ansible
ansible all -i inventory.yml -m ansible.builtin.ping          # connectivity check
ansible-playbook -i inventory.yml site.yml --check --diff       # dry run with diffs
ansible-playbook -i inventory.yml site.yml --limit web-1.internal
ansible-vault encrypt group_vars/prod/vault.yml                 # encrypt a vars file

# Vault
vault login -method=oidc
vault kv get secret/app/config
vault lease revoke -prefix database/creds/checkout-readonly     # revoke every issued credential

# Scanning
gitleaks git --redact .                  # scan repository history
trufflehog git file://. --only-verified  # report only credentials that still work`,
    },
  },

  examples: [
    {
      id: "idempotent-task",
      title: "Idempotency: an ensure-line task run twice",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Simulates ansible.builtin.lineinfile: make sure a line exists, change nothing otherwise
function ensureLine(fileLines, line) {
  if (fileLines.includes(line)) return { changed: false, lines: fileLines };
  return { changed: true, lines: [...fileLines, line] };
}

let sshdConfig = ["Port 22", "PermitRootLogin yes"];

for (const run of [1, 2]) {
  const result = ensureLine(sshdConfig, "PasswordAuthentication no");
  sshdConfig = result.lines;
  console.log("run " + run + ": " + (result.changed ? "changed" : "ok"));
}
console.log(sshdConfig.length, "lines");`,
      expectedOutput: `run 1: changed
run 2: ok
3 lines`,
      explanation: "The first run adds the line and reports `changed`; the second finds the system already correct and reports `ok`, adding nothing. This check-then-act pattern is what makes playbooks safe to re-run on a schedule, and the `changed` signal is what triggers handlers (here it would notify a handler that restarts sshd).",
    },
    {
      id: "dynamic-lease",
      title: "Dynamic secrets: leases expire on their own",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class SecretsEngine {
  constructor() { this.leases = new Map(); this.next = 1; }
  issue(role, now, ttlMin) {
    const id = role + "/" + this.next++;
    this.leases.set(id, { username: "v-" + role + "-" + id.split("/")[1], expiresAt: now + ttlMin });
    return id;
  }
  renew(id, now, ttlMin) { this.leases.get(id).expiresAt = now + ttlMin; }
  tick(now) {
    for (const [id, lease] of this.leases) {
      if (lease.expiresAt <= now) {
        this.leases.delete(id);
        console.log("t=" + now + ": revoked " + lease.username);
      }
    }
  }
}

const vault = new SecretsEngine();
const a = vault.issue("checkout", 0, 60);   // app instance A
vault.issue("checkout", 0, 60);             // app instance B (crashes, never renews)
vault.renew(a, 45, 60);                     // A renews before expiry
vault.tick(60);
vault.tick(105);
console.log("active leases:", vault.leases.size);`,
      expectedOutput: `t=60: revoked v-checkout-2
t=105: revoked v-checkout-1
active leases: 0`,
      explanation: "Each instance gets its own database user with a lease. Instance B crashed, so its credential is revoked automatically at t=60 instead of living forever. Instance A renewed at t=45, extending its lease to t=105. Unique per-instance credentials also make audit logs meaningful: you can see exactly which instance ran a query.",
    },
    {
      id: "sops-file",
      title: "An encrypted SOPS file committed to Git",
      level: "advanced",
      language: "yaml",
      code: `# secrets.enc.yaml (safe to commit: values are encrypted, keys are readable for review)
database:
  username: ENC[AES256_GCM,data:2xk5Tg==,iv:...,tag:...,type:str]
  password: ENC[AES256_GCM,data:Qm9vZ1h...,iv:...,tag:...,type:str]
stripe_api_key: ENC[AES256_GCM,data:c2tfbGl2...,iv:...,tag:...,type:str]
sops:
  kms:
    - arn: arn:aws:kms:eu-west-1:123456789012:key/1234abcd-...
      enc: AQICAHh...          # the data key, encrypted by KMS
  lastmodified: "2026-11-30T10:12:44Z"
  mac: ENC[AES256_GCM,data:...] # detects tampering with any value
  version: 3.9.1`,
      explanation: "SOPS uses **envelope encryption**: a random data key encrypts the values, and the data key itself is encrypted by one or more KMS/age/PGP master keys. Only identities allowed to call `kms:Decrypt` on that key can read the file. Reviewers still see *which* keys changed in a pull request, and the MAC detects tampering.",
    },
    {
      id: "app-secret-delivery",
      title: "Real-world: delivering a secret to an app without storing it anywhere",
      level: "real-world",
      language: "text",
      code: `ECS task / Kubernetes pod starts
  │ identity: IAM task role "checkout-prod" (or service account -> IAM role via workload identity)
  ▼
App startup (or a sidecar / CSI driver)
  │ GetSecretValue("prod/checkout/db")   <- IAM policy allows only this ARN
  ▼
AWS Secrets Manager ── decrypts with KMS key, writes a CloudTrail audit event
  │
  ▼
Secret held in memory (or a tmpfs file with mode 0400), never in the image, Git or env of the build
  │
Rotation Lambda (every 30 days): AWSPENDING -> test login -> AWSCURRENT, old becomes AWSPREVIOUS
  │ apps re-fetch on auth failure or on a cache TTL (e.g. every 5 minutes)`,
      explanation: "No long-lived credential exists in the deployment pipeline: the platform identity proves who the workload is, the policy limits which secret it can read, every read is audited, and rotation happens without a redeploy because apps re-fetch periodically. This is the pattern to aim for on any cloud.",
    },
  ],

  internals: `### How Ansible runs a task

For each task and host, Ansible renders the module arguments (Jinja2 templating with inventory variables), copies a small Python module to the host over SSH, executes it, and reads back JSON (\`{"changed": true, ...}\`). Hosts are processed in parallel (\`forks\`, default 5) task by task, the **linear strategy**. Facts (OS, IPs, memory) are gathered first so tasks can branch on them. Modules implement idempotency themselves: the \`apt\` module asks dpkg whether the package is installed; \`template\` compares checksums before writing. \`shell\` and \`command\` cannot know if they are idempotent, so you add \`creates:\`, \`removes:\` or \`changed_when:\`.

### Envelope encryption and KMS

Secrets managers do not encrypt every value with a master key directly. They generate a **data key**, encrypt the secret with it (AES-256-GCM), and store the data key encrypted by a **KMS key** that never leaves the HSM. Decryption requires calling KMS, which checks IAM permissions and logs the call. Revoking access to the KMS key therefore makes the data unreadable everywhere at once.

### Vault seal, tokens and leases

Vault's storage is encrypted with a root key that is itself protected by an **unseal** mechanism (Shamir key shares or auto-unseal via a cloud KMS); a sealed Vault cannot read its own data. Clients authenticate and receive a **token** with policies and a TTL. Every dynamic secret is tied to a **lease**; when a lease expires or is revoked, Vault calls the backend (e.g. runs \`DROP ROLE\` in PostgreSQL) to delete the credential. Revoking a parent token revokes every lease created under it.

### Why deleting a leaked secret from Git is not enough

Git stores every version of every file as an object addressed by its hash. A later commit that deletes the file only adds a new tree; the old blob is still reachable from earlier commits, from every clone and fork, and from caches such as pull request views. Rewriting history (\`git filter-repo\`) helps hygiene but cannot recall copies, which is why rotation comes first.`,

  mistakes: [
    {
      title: "Committing secrets to the repository",
      explanation: "Even in a private repository, secrets in Git are copied to every laptop, CI runner and backup. Use a secrets manager or SOPS-encrypted files, and add gitleaks to pre-commit and CI.",
      wrong: { language: "yaml", code: `# config/production.yaml\ndatabase:\n  host: db.internal\n  password: "S3cr3t-Pa55"` },
      right: { language: "yaml", code: `# config/production.yaml\ndatabase:\n  host: db.internal\n  password_secret: prod/checkout/db   # resolved from Secrets Manager at startup` },
    },
    {
      title: "Baking secrets into container images",
      explanation: "`ENV` and `ARG` values and copied files remain in image layers and history, readable by anyone who can pull the image. Inject secrets at runtime, and use BuildKit `--mount=type=secret` for build-time credentials.",
      wrong: { language: "dockerfile", code: `ARG NPM_TOKEN\nRUN echo "//registry.npmjs.org/:_authToken=\${NPM_TOKEN}" > .npmrc && npm ci` },
      right: { language: "dockerfile", code: `RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci` },
    },
    {
      title: "Non-idempotent shell tasks",
      explanation: "A `shell` task that appends to a file or creates a user runs again on every playbook run, duplicating lines or failing. Use a purpose-built module, or guard the command.",
      wrong: { language: "yaml", code: `- name: Add swap entry\n  ansible.builtin.shell: echo "/swapfile none swap sw 0 0" >> /etc/fstab` },
      right: { language: "yaml", code: `- name: Add swap entry\n  ansible.builtin.lineinfile:\n    path: /etc/fstab\n    line: "/swapfile none swap sw 0 0"` },
    },
    {
      title: "Rotating by deleting the old secret first",
      explanation: "Revoking the old credential before every consumer has the new one causes an outage. Rotate with overlap: create new, distribute, verify, then revoke old.",
    },
  ],

  bestPractices: [
    "Build one artefact and inject environment-specific configuration at deploy or run time; validate it at startup.",
    "Prefer immutable images plus minimal cloud-init; use idempotent Ansible modules where servers are long-lived.",
    "Keep secrets in a secrets manager or SOPS-encrypted files; never in Git, images, tickets or chat.",
    "Authenticate workloads by platform identity (IAM roles, workload identity, OIDC) instead of stored credentials.",
    "Prefer dynamic, short-lived credentials; rotate static ones with overlap and audit every read.",
    "Run secret scanning in pre-commit, CI and on images, and enable push protection; if a secret leaks, rotate first.",
  ],

  interview: [
    {
      question: "What does idempotency mean in configuration management, and how does Ansible achieve it?",
      answer: "Applying the same configuration repeatedly yields the same result and makes no changes when the system already matches. Ansible modules check current state before acting (is the package installed, does the file checksum match) and report `ok` or `changed`. Handlers run only when notified by a change. Raw `shell`/`command` tasks need guards such as `creates` or `changed_when`.",
      level: "beginner",
    },
    {
      question: "Mutable configuration management or immutable infrastructure: which would you choose?",
      answer: "For stateless workloads, immutable images (containers, baked AMIs) with minimal boot-time configuration: no drift, simple rollback, consistent environments. Mutable CM like Ansible remains appropriate for long-lived stateful hosts, bare metal and network devices, and for building the images themselves. Many teams use both: Ansible inside Packer to build images, and replacement to deploy them.",
      level: "intermediate",
    },
    {
      question: "How should an application running in the cloud get its database password?",
      answer: "Not from code, image or repository. The workload authenticates with its platform identity (IAM role, workload identity), the secrets manager's policy allows it to read only its own secret, and the app fetches it at startup into memory or a restricted file. Ideally the credential is dynamic and short-lived (Vault database engine, or IAM database authentication) and rotation happens without redeploying.",
      level: "intermediate",
    },
    {
      question: "A developer pushed an AWS access key to a public repository. What do you do?",
      answer: "Treat it as compromised immediately: deactivate and delete the key, issue a replacement through the proper channel, and check CloudTrail for activity by that key since the push. Then remove it from history (git filter-repo) for hygiene, add secret scanning and push protection, and run a blameless review of why a long-lived key existed on a laptop at all (prefer SSO and short-lived credentials).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "resolve-config",
      title: "Layered configuration from defaults and environment variables",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`resolveConfig(defaults, env, prefix)\` that merges environment variables over defaults, twelve-factor style.

- Only variables whose name starts with \`prefix + "_"\` are used; the prefix and underscore are removed.
- A double underscore \`__\` separates nesting levels, and each segment is lower-cased: \`APP_DB__HOST\` → \`db.host\`; \`APP_FEATURE__NEW_CHECKOUT\` → \`feature.new_checkout\`.
- Values are coerced: \`"true"\`/\`"false"\` → booleans, strings that look like numbers (\`"8080"\`, \`"-1"\`, \`"0.5"\`) → numbers, everything else stays a string.
- Missing intermediate objects are created. \`defaults\` must **not** be mutated.`,
      requirements: ["Filter by prefix", "Nest on double underscore and lower-case keys", "Coerce booleans and numbers", "Deep merge without mutating defaults"],
      input: "resolveConfig({ port: 3000, db: { host: \"localhost\", pool: 10 }, debug: false }, { APP_PORT: \"8080\", APP_DB__HOST: \"db.internal\", APP_DEBUG: \"true\", PATH: \"/usr/bin\" }, \"APP\")",
      expectedOutput: "{ port: 8080, db: { host: 'db.internal', pool: 10 }, debug: true }",
      starter: `function resolveConfig(defaults, env, prefix) {
  const result = defaults;
  for (const [key, value] of Object.entries(env)) {
    result[key.toLowerCase()] = value;
  }
  return result;
}
`,
      hints: [
        "Copy the defaults deeply first: `structuredClone(defaults)` or `JSON.parse(JSON.stringify(defaults))`.",
        "For each matching key: `key.slice(prefix.length + 1).split(\"__\").map((s) => s.toLowerCase())` gives the path.",
        "Walk the path creating `{}` where needed, then assign the coerced value at the last segment. A number check: `/^-?\\d+(\\.\\d+)?$/.test(v)`.",
      ],
      tests: [
        {
          description: "overrides, nesting and coercion",
          call: "resolveConfig({ port: 3000, db: { host: \"localhost\", pool: 10 }, debug: false }, { APP_PORT: \"8080\", APP_DB__HOST: \"db.internal\", APP_DEBUG: \"true\", PATH: \"/usr/bin\" }, \"APP\")",
          expected: { port: 8080, db: { host: "db.internal", pool: 10 }, debug: true },
        },
        {
          description: "creates new nested keys",
          call: "resolveConfig({ name: \"shop\" }, { APP_FEATURE__NEW_CHECKOUT: \"false\", APP_CACHE__TTL: \"0.5\" }, \"APP\")",
          expected: { name: "shop", feature: { new_checkout: false }, cache: { ttl: 0.5 } },
        },
        {
          description: "ignores other prefixes and keeps non-numeric strings",
          call: "resolveConfig({ region: \"eu-west-1\" }, { APPX_REGION: \"us-east-1\", OTHER_REGION: \"ap-south-1\", APP_VERSION: \"1.2.3\" }, \"APP\")",
          expected: { region: "eu-west-1", version: "1.2.3" },
        },
        {
          description: "does not mutate defaults",
          call: "(() => { const d = { db: { pool: 10 } }; resolveConfig(d, { APP_DB__POOL: \"20\" }, \"APP\"); return d; })()",
          expected: { db: { pool: 10 } },
          hidden: true,
        },
        {
          description: "negative numbers",
          call: "resolveConfig({ retries: 3 }, { APP_RETRIES: \"-1\" }, \"APP\")",
          expected: { retries: -1 },
          hidden: true,
        },
      ],
      solution: `function resolveConfig(defaults, env, prefix) {
  const result = JSON.parse(JSON.stringify(defaults));
  const start = prefix + "_";

  const coerce = (v) => {
    if (v === "true") return true;
    if (v === "false") return false;
    if (/^-?\\d+(\\.\\d+)?$/.test(v)) return Number(v);
    return v;
  };

  for (const [name, raw] of Object.entries(env)) {
    if (!name.startsWith(start)) continue;
    const path = name.slice(start.length).split("__").map((s) => s.toLowerCase());
    let node = result;
    for (const segment of path.slice(0, -1)) {
      if (typeof node[segment] !== "object" || node[segment] === null) node[segment] = {};
      node = node[segment];
    }
    node[path[path.length - 1]] = coerce(raw);
  }
  return result;
}`,
      explanation: "This is the convention used by many config libraries (for example .NET's `__` separator and similar loaders in Node and Python). Note `APPX_REGION` is ignored because the match includes the underscore after the prefix. Note too that `1.2.3` is not a number, so it stays a string. In production, follow this with schema validation so a typo like `APP_PROT` is reported instead of silently ignored.",
    },
    {
      kind: "code",
      id: "secret-scanner",
      title: "A minimal secret scanner",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`scanSecrets(text)\` that returns findings \`{ line, rule }\` (line numbers start at 1), ordered by line and then by the rule order below. Report each rule at most once per line.

| rule | matches |
|---|---|
| \`aws-access-key\` | \`AKIA\` or \`ASIA\` followed by exactly 16 uppercase letters or digits, as a whole word |
| \`github-token\` | \`ghp_\`, \`gho_\`, \`ghu_\`, \`ghs_\` or \`ghr_\` followed by exactly 36 letters or digits, as a whole word |
| \`private-key\` | a line containing \`-----BEGIN\`, optional words, then \`PRIVATE KEY-----\` |
| \`password-assignment\` | \`password\`, \`passwd\` or \`secret\` (any case), then optional spaces, \`=\` or \`:\`, optional spaces and an optional quote, then a value of at least one character that is **not** a reference starting with \`$\` |`,
      requirements: ["Split the text into lines and report 1-based line numbers", "Implement the four rules with whole-word matching where required", "Ignore values that reference variables such as ${DB_PASSWORD}"],
      input: "scanSecrets([\"region = eu-west-1\", \"aws_access_key_id = AKIAIOSFODNN7EXAMPLE\", \"db_password: ${DB_PASSWORD}\"].join(\"\\n\"))",
      expectedOutput: "[ { line: 2, rule: 'aws-access-key' } ]",
      starter: `function scanSecrets(text) {
  const findings = [];
  text.split("\\n").forEach((line, i) => {
    if (line.includes("AKIA")) findings.push({ line: i + 1, rule: "aws-access-key" });
  });
  return findings;
}
`,
      hints: [
        "Keep the rules in an ordered array of `{ rule, re }` and test every line against each.",
        "Use `\\b` for whole words: `/\\b(AKIA|ASIA)[0-9A-Z]{16}\\b/`.",
        "For the assignment rule capture the value: `/(password|passwd|secret)\\s*[:=]\\s*[\"']?([^\\s\"']+)/i`, then reject it when the captured value starts with `$`.",
      ],
      tests: [
        {
          description: "AWS key found, variable reference ignored",
          call: "scanSecrets([\"region = eu-west-1\", \"aws_access_key_id = AKIAIOSFODNN7EXAMPLE\", \"db_password: ${DB_PASSWORD}\"].join(\"\\n\"))",
          expected: [{ line: 2, rule: "aws-access-key" }],
        },
        {
          description: "GitHub token, private key and password",
          call: "scanSecrets([\"token: ghp_a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8\", \"-----BEGIN OPENSSH PRIVATE KEY-----\", \"DB_PASSWORD='hunter2'\", \"name: shop\"].join(\"\\n\"))",
          expected: [{ line: 1, rule: "github-token" }, { line: 2, rule: "private-key" }, { line: 3, rule: "password-assignment" }],
        },
        {
          description: "clean file",
          call: "scanSecrets([\"port: 8080\", \"log_level: info\"].join(\"\\n\"))",
          expected: [],
        },
        {
          description: "too-short key and empty password are not findings",
          call: "scanSecrets([\"id = AKIA1234\", \"password =\", \"see docs for the secret: $VAULT_PATH\"].join(\"\\n\"))",
          expected: [],
          hidden: true,
        },
        {
          description: "two rules on one line, rule order preserved",
          call: "scanSecrets([\"secret=ASIAABCDEFGHIJKLMNOP\"].join(\"\\n\"))",
          expected: [{ line: 1, rule: "aws-access-key" }, { line: 1, rule: "password-assignment" }],
          hidden: true,
        },
        {
          description: "RSA private key header",
          call: "scanSecrets([\"x\", \"-----BEGIN RSA PRIVATE KEY-----\"].join(\"\\n\"))",
          expected: [{ line: 2, rule: "private-key" }],
          hidden: true,
        },
      ],
      solution: `function scanSecrets(text) {
  const rules = [
    { rule: "aws-access-key", test: (l) => /\\b(AKIA|ASIA)[0-9A-Z]{16}\\b/.test(l) },
    { rule: "github-token", test: (l) => /\\bgh[pousr]_[A-Za-z0-9]{36}\\b/.test(l) },
    { rule: "private-key", test: (l) => /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(l) },
    {
      rule: "password-assignment",
      test: (l) => {
        const m = l.match(/(password|passwd|secret)\\s*[:=]\\s*["']?([^\\s"']+)/i);
        return m !== null && !m[2].startsWith("$");
      },
    },
  ];

  const findings = [];
  text.split("\\n").forEach((line, i) => {
    for (const { rule, test } of rules) {
      if (test(line)) findings.push({ line: i + 1, rule });
    }
  });
  return findings;
}`,
      explanation: "Real scanners such as gitleaks and trufflehog work the same way at their core: a library of regular expressions for known token formats plus generic patterns, with allow rules for references and test fixtures. Known prefixes (`AKIA`, `ghp_`) give high-confidence matches; generic `password=` rules are noisier, which is why tools add entropy checks and, in trufflehog's case, verify candidates against the provider's API. Whole-word boundaries stop `AKIA1234` or longer random strings from matching.",
    },
    {
      kind: "self-check",
      id: "ansible-playbook",
      title: "Write an idempotent Ansible playbook",
      difficulty: "medium",
      language: "yaml",
      prompt: "Write a playbook for the `app` inventory group that: creates a system user `app`; installs `nginx`; deploys `/etc/nginx/sites-available/app.conf` from a Jinja2 template using a `server_name` variable, validating it with `nginx -t`; enables the site with a symlink; reloads nginx only when the config changes; and ensures nginx is started and enabled. Running it twice must report zero changes the second time.",
      requirements: ["Only idempotent modules (no raw shell for these steps)", "A handler notified by the template task", "Variables for anything environment-specific"],
      hints: [
        "`ansible.builtin.user` with `system: true`, and `ansible.builtin.file` with `state: link` for the symlink.",
        "Handlers run once at the end of the play, only if notified.",
        "Put `server_name` in `group_vars/app.yml` or play `vars`.",
      ],
      checklist: [
        "Uses `ansible.builtin.user`, `apt`, `template`, `file` and `service` modules, with no `shell` or `command` tasks",
        "The template task has `validate:` and `notify:` pointing at a reload handler",
        "The symlink uses `state: link` from sites-available to sites-enabled",
        "The service task sets `state: started` and `enabled: true`",
        "A second run with `--check --diff` would show no changes",
      ],
      solution: `- name: Configure app servers
  hosts: app
  become: true
  vars:
    server_name: shop.example.com
  tasks:
    - name: Create app system user
      ansible.builtin.user:
        name: app
        system: true
        shell: /usr/sbin/nologin

    - name: Install nginx
      ansible.builtin.apt:
        name: nginx
        state: present
        update_cache: true
        cache_valid_time: 3600

    - name: Deploy site configuration
      ansible.builtin.template:
        src: templates/app.conf.j2
        dest: /etc/nginx/sites-available/app.conf
        owner: root
        group: root
        mode: "0644"
        validate: nginx -t -c /etc/nginx/nginx.conf
      notify: Reload nginx

    - name: Enable site
      ansible.builtin.file:
        src: /etc/nginx/sites-available/app.conf
        dest: /etc/nginx/sites-enabled/app.conf
        state: link
      notify: Reload nginx

    - name: Ensure nginx is running
      ansible.builtin.service:
        name: nginx
        state: started
        enabled: true

  handlers:
    - name: Reload nginx
      ansible.builtin.service:
        name: nginx
        state: reloaded`,
      explanation: "Each module compares desired and actual state, so a second run reports `ok` for every task and the handler does not fire. `cache_valid_time` avoids refreshing the package index on every run. (A stricter validation for a site snippet could render a test config including it; `nginx -t` on the main config catches most syntax errors once the site is linked.)",
    },
  ],

  quiz: [
    {
      id: "q-idempotent-cm",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Running an idempotent Ansible playbook a second time on an unchanged server should report no changes.",
      answer: true,
      explanation: "Idempotent modules detect that the system already matches and report `ok`.",
    },
    {
      id: "q-handler",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "When does an Ansible handler run?",
      options: ["After every task", "At the end of the play, once, if a task that notifies it reported changed", "Only when called with --handlers", "Before the first task"],
      answer: 1,
      explanation: "Handlers are deferred and deduplicated: notified any number of times, they run once at the end of the play (or when handlers are flushed).",
    },
    {
      id: "q-leaked-secret",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An API key was committed to a repository yesterday. What is the most important first step?",
      options: ["Delete the file in a new commit", "Rewrite Git history", "Revoke and rotate the key", "Make the repository private"],
      answer: 2,
      explanation: "Assume it is compromised. Removing it from Git does not recall copies in clones, forks and caches; only revoking makes it useless.",
      optionNotes: ["The secret remains in history.", "Good hygiene, but copies already exist.", null, "Others may already have cloned it."],
    },
    {
      id: "q-dynamic",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are benefits of dynamic secrets (e.g. Vault database credentials)? (choose all that apply)",
      options: ["Each consumer gets a unique credential", "Credentials expire automatically when the lease ends", "No authentication to the secrets manager is needed", "A leaked credential is useful only for a short time"],
      answers: [0, 1, 3],
      explanation: "Dynamic secrets are unique, leased and revocable. Consumers still authenticate (with a platform identity) to obtain them.",
    },
    {
      id: "q-k8s-secret",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A Kubernetes Secret is encrypted by default because its data is base64-encoded.",
      answer: false,
      explanation: "Base64 is an encoding, not encryption. Enable encryption at rest, restrict RBAC, or sync from an external secrets manager.",
    },
    {
      id: "q-twelve-factor",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "The twelve-factor app says to store config in the ____ (one word).",
      accepted: ["environment", "env"],
      explanation: "Factor III: config varies per deploy and belongs in the environment, not in the code.",
    },
  ],

  recap: [
    "Configuration varies per environment; keep it out of code, layer it with clear precedence and validate at startup.",
    "Ansible converges hosts with idempotent modules; handlers react only to changes; check mode previews changes.",
    "Immutable images plus minimal cloud-init avoid drift; mutable CM still fits long-lived and stateful systems.",
    "Secrets live in a secrets manager or SOPS-encrypted files, accessed by workload identity, with every read audited.",
    "Prefer short-lived dynamic credentials, rotate with overlap, scan for leaks, and rotate first if a secret leaks.",
  ],

  flashcards: [
    { id: "fc-idempotent", kind: "definition", front: "Idempotent configuration?", back: "Applying it repeatedly gives the same result; no changes when the system already matches." },
    { id: "fc-handler", kind: "concept", front: "Ansible handler?", back: "A task run once at the end of a play, only when notified by a task that changed something (e.g. reload nginx)." },
    { id: "fc-dynamic-secret", kind: "definition", front: "Dynamic secret?", back: "A credential generated on demand for one consumer with a lease (TTL), revoked automatically when it expires." },
    { id: "fc-sops", kind: "concept", front: "What does SOPS encrypt?", back: "The values in YAML/JSON/ENV files (keys stay readable), using KMS, age or PGP via envelope encryption." },
    { id: "fc-leak", kind: "mistake", front: "Secret pushed to Git: first action?", back: "Revoke and rotate it; deleting the file does not remove it from history or clones." },
  ],

  references: [
    { label: "Ansible documentation: Getting started", url: "https://docs.ansible.com/ansible/latest/getting_started/index.html" },
    { label: "Ansible: Handlers", url: "https://docs.ansible.com/ansible/latest/playbook_guide/playbooks_handlers.html" },
    { label: "HashiCorp Vault documentation", url: "https://developer.hashicorp.com/vault/docs" },
    { label: "AWS Secrets Manager: Rotation", url: "https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotating-secrets.html" },
    { label: "SOPS documentation", url: "https://getsops.io/docs/" },
    { label: "The Twelve-Factor App: Config", url: "https://12factor.net/config" },
    { label: "cloud-init documentation", url: "https://cloudinit.readthedocs.io/" },
    { label: "Gitleaks", url: "https://github.com/gitleaks/gitleaks" },
  ],
};

export default configManagementSecrets;
