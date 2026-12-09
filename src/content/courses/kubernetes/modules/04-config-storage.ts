import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 8: ConfigMaps and Secrets                                           */
/* -------------------------------------------------------------------------- */

const configmapsSecrets: Lesson = {
  slug: "configmaps-secrets",
  title: "ConfigMaps and Secrets: Configuration Outside the Image",
  level: "intermediate",
  minutes: 35,
  summary: "Separate configuration from images with ConfigMaps and Secrets, consume them as environment variables or mounted files, understand update propagation and immutability, and protect Secrets properly.",
  objectives: [
    "Create ConfigMaps and Secrets from literals, files and manifests",
    "Consume them via env, envFrom and volume mounts and predict precedence",
    "Explain which consumption methods see updates and how to trigger rollouts on change",
    "Explain why base64 is not encryption and how to secure Secrets (RBAC, encryption at rest, external secret stores)",
  ],
  keyConcepts: ["ConfigMap", "Secret", "env / envFrom", "valueFrom", "Projected volume", "subPath", "immutable", "Encryption at rest", "External Secrets Operator", "Sealed Secrets", "Checksum annotation"],

  what: `Container images should be **the same in every environment**; what differs (database host, feature flags, log level, credentials) is **configuration**. Kubernetes provides two objects for it:

- A **ConfigMap** holds non-sensitive key/value data or whole files (\`app.properties\`, \`nginx.conf\`).
- A **Secret** holds sensitive data (passwords, API tokens, TLS keys). Its structure is almost identical, but values are base64-encoded in the API, access is usually restricted more tightly, and the kubelet keeps mounted Secrets in memory (tmpfs) rather than on disk.

Pods consume both either as **environment variables** or as **files in a mounted volume**. Each object is limited to 1 MiB.`,

  why: `Baking configuration into images means rebuilding for every environment and leaking credentials into every registry that stores the image. The twelve-factor approach (config in the environment) lets you:

- promote the **same image digest** from staging to production;
- rotate a password without rebuilding;
- give different teams different access: developers may read ConfigMaps but not production Secrets.

Secrets deserve special attention: by default they are only **base64-encoded** and stored unencrypted in etcd, and anyone who can create a Pod in a namespace can mount any Secret in it. Many real breaches start with a leaked Kubernetes Secret.`,

  how: `1. You create a ConfigMap or Secret object; it is stored in etcd (Secrets optionally encrypted by the API server's **EncryptionConfiguration**).
2. When a Pod starts, the kubelet fetches the referenced objects.
   - **Environment variables** are resolved **once, at container start**. Later changes are not seen until the container restarts.
   - **Volume mounts** are written into a directory; the kubelet periodically syncs them (by default within about a minute, depending on the sync period and cache TTL). Updates are swapped in **atomically** via a symlink (\`..data\`) so the app never sees a half-written set of files.
   - Volume mounts using **subPath** never receive updates.
3. If a referenced key or object is missing (and not marked \`optional: true\`), the container fails to start with \`CreateContainerConfigError\`.
4. Marking a ConfigMap or Secret \`immutable: true\` prevents changes and lets the kubelet stop watching it, which reduces API server load in large clusters. To change it, you create a new object (e.g. with a hash suffix) and point the Pods at it, which triggers a rollout.`,

  subtopics: [
    {
      title: "Creating ConfigMaps and Secrets",
      body: `Generate manifests with kubectl and commit them (for ConfigMaps) rather than creating objects imperatively. For Secrets, use \`stringData\` in manifests so you can write plain text; the API server encodes it into \`data\`.`,
      code: {
        language: "bash",
        code: `kubectl create configmap api-config \\
  --from-literal=LOG_LEVEL=info \\
  --from-file=config/app.yaml \\
  --dry-run=client -o yaml > k8s/api-config.yaml

kubectl create secret generic db-credentials \\
  --from-literal=username=app \\
  --from-literal=password='s3cr3t!' \\
  --dry-run=client -o yaml          # do NOT commit this output to Git

kubectl create secret tls shop-tls --cert=tls.crt --key=tls.key
kubectl create secret docker-registry regcred --docker-server=ghcr.io \\
  --docker-username=bot --docker-password="$TOKEN"`,
      },
    },
    {
      title: "env, envFrom and volumes",
      body: `- \`env[].valueFrom.configMapKeyRef / secretKeyRef\`: one variable from one key.
- \`envFrom\`: import **all** keys as variables (optionally with a \`prefix\`). Keys that are not valid variable names are skipped (and reported in an event).
- **Volumes**: each key becomes a file; use \`items\` to select keys and set paths, and \`defaultMode\` for permissions.

Precedence: if the same variable is defined several times, explicit \`env\` entries override \`envFrom\`, and among \`envFrom\` sources the **later** source wins.

Prefer **files** for secrets: environment variables leak into crash dumps, \`/proc/<pid>/environ\`, child processes and debug output, and they cannot be updated without a restart.`,
      code: {
        language: "yaml",
        code: `containers:
  - name: api
    image: ghcr.io/example/api:2.5.0
    envFrom:
      - configMapRef: { name: api-config }          # LOG_LEVEL, FEATURE_X ...
    env:
      - name: LOG_LEVEL                             # overrides the ConfigMap value
        value: debug
      - name: DB_USER
        valueFrom: { secretKeyRef: { name: db-credentials, key: username } }
    volumeMounts:
      - { name: db, mountPath: /etc/secrets/db, readOnly: true }
      - { name: config, mountPath: /etc/api }
volumes:
  - name: db
    secret: { secretName: db-credentials, defaultMode: 0400 }
  - name: config
    configMap:
      name: api-config
      items: [{ key: app.yaml, path: app.yaml }]`,
      },
    },
    {
      title: "Rolling out configuration changes",
      body: `Changing a ConfigMap does **not** restart Pods. Environment variables keep their old values; mounted files change eventually, but only help if the app watches and reloads them.

Common patterns to trigger a rollout:

- **Checksum annotation** in the Pod template (Helm: \`checksum/config: {{ include (print $.Template.BasePath "/configmap.yaml") . | sha256sum }}\`): a config change alters the template and starts a rolling update.
- **Hash-suffixed names** (Kustomize \`configMapGenerator\` produces \`api-config-7h2k9fm\`), combined with \`immutable: true\`: each change creates a new object; old ReplicaSets keep referencing the old one, so rollbacks restore the old config too.
- \`kubectl rollout restart deployment/api\` as a manual fallback.`,
    },
    {
      title: "Securing Secrets",
      body: `1. **RBAC**: \`get\`/\`list\`/\`watch\` on Secrets is effectively read access to every credential in the namespace. Note that \`list\` returns the values too. Also, anyone who can create Pods can mount Secrets, so restrict Pod creation as well.
2. **Encryption at rest**: configure the API server with an \`EncryptionConfiguration\`, ideally using a **KMS v2** provider (GA in 1.29) so the key lives in a cloud KMS or HSM. Managed clusters often enable envelope encryption with a checkbox.
3. **Keep secrets out of Git**: use the **External Secrets Operator** (syncs from AWS Secrets Manager, Vault, GCP Secret Manager …), the **Secrets Store CSI Driver** (mounts directly from the external store), or **Sealed Secrets / SOPS** (encrypted values that are safe to commit).
4. **Avoid long-lived cloud keys altogether** with workload identity (IRSA/EKS Pod Identity, GKE Workload Identity, Azure Workload Identity).`,
    },
  ],

  syntax: {
    body: "Declarative ConfigMap and Secret manifests:",
    code: {
      language: "yaml",
      code: `apiVersion: v1
kind: ConfigMap
metadata: { name: api-config }
data:
  LOG_LEVEL: info
  FEATURE_NEW_CHECKOUT: "true"         # values must be strings: quote booleans/numbers
  app.yaml: |
    server:
      port: 8080
      timeoutSeconds: 15
---
apiVersion: v1
kind: Secret
metadata: { name: db-credentials }
type: Opaque
stringData:                            # plain text in; stored base64-encoded in data
  username: app
  password: change-me-in-the-real-store
immutable: true`,
    },
  },

  examples: [
    {
      id: "base64-not-encryption",
      title: "base64 is an encoding, not encryption",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// What you see in: kubectl get secret db-credentials -o yaml
const data = { username: "YXBw", password: "czNjcjN0IQ==" };

for (const [key, value] of Object.entries(data)) {
  console.log(key, "=>", atob(value));
}
console.log("encode:", btoa("s3cr3t!"));`,
      expectedOutput: `username => app
password => s3cr3t!
encode: czNjcjN0IQ==`,
      explanation: "Anyone who can read the Secret object can decode it instantly, exactly like `kubectl get secret db-credentials -o jsonpath='{.data.password}' | base64 -d`. base64 exists so Secrets can hold binary data (keystores, certificates). Protection comes from RBAC, encryption at rest and keeping values out of Git, not from the encoding.",
    },
    {
      id: "env-precedence",
      title: "Predicting the final environment",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const configMaps = {
  base: { LOG_LEVEL: "info", REGION: "eu-west-1", "app.yaml": "server: ..." },
  overrides: { LOG_LEVEL: "warn" },
};

const container = {
  envFrom: [{ configMapRef: "base" }, { configMapRef: "overrides", prefix: "" }],
  env: [{ name: "REGION", value: "us-east-1" }],
};

const finalEnv = {};
for (const source of container.envFrom) {
  for (const [k, v] of Object.entries(configMaps[source.configMapRef])) {
    const name = (source.prefix || "") + k;
    if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) finalEnv[name] = v; // skip keys like app.yaml
  }
}
for (const e of container.env) finalEnv[e.name] = e.value;
console.log(finalEnv);`,
      expectedOutput: `{ LOG_LEVEL: 'warn', REGION: 'us-east-1' }`,
      explanation: "Later `envFrom` sources override earlier ones (`warn` beats `info`), and explicit `env` entries override everything (`us-east-1`). The `app.yaml` key is not a usable variable name for most programs, so this model skips it (recent Kubernetes versions relax the API's own name validation through the RelaxedEnvironmentVariableValidation feature, but shells and most runtimes still cannot reference such names). Mount file-like keys as volumes instead.",
    },
    {
      id: "checksum-rollout",
      title: "Restart Pods when configuration changes",
      level: "advanced",
      language: "yaml",
      code: `# Helm template: deployment.yaml
spec:
  template:
    metadata:
      annotations:
        checksum/config: {{ include (print $.Template.BasePath "/configmap.yaml") . | sha256sum }}
        checksum/secret: {{ include (print $.Template.BasePath "/secret.yaml") . | sha256sum }}

# Kustomize: kustomization.yaml
configMapGenerator:
  - name: api-config
    files: [app.yaml]
    literals: [LOG_LEVEL=info]
# -> generates "api-config-5f9k2m7b8t" and rewrites every reference to it`,
      explanation: "Both approaches make a config change alter the Pod template, so the Deployment performs a normal, readiness-gated rolling update. Hash-suffixed names have an extra benefit: the previous ReplicaSet still references the previous ConfigMap, so `kubectl rollout undo` restores the old configuration together with the old Pods. (Old generated ConfigMaps must be pruned eventually.)",
    },
    {
      id: "external-secrets",
      title: "Real-world: syncing from a cloud secret manager",
      level: "real-world",
      language: "yaml",
      code: `apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata: { name: db-credentials, namespace: shop }
spec:
  refreshInterval: 1h
  secretStoreRef: { name: aws-secrets-manager, kind: ClusterSecretStore }
  target:
    name: db-credentials          # the Kubernetes Secret to create/update
    creationPolicy: Owner
  data:
    - secretKey: password
      remoteRef: { key: prod/shop/db, property: password }
    - secretKey: username
      remoteRef: { key: prod/shop/db, property: username }`,
      explanation: "The source of truth lives in AWS Secrets Manager (with its own audit log and rotation). The operator authenticates with workload identity, creates a normal Kubernetes Secret and refreshes it hourly. Git only contains this reference, never the value. Combine it with encryption at rest, since the synced Secret still lands in etcd.",
    },
  ],

  internals: `### How the kubelet delivers data

- For **volume** consumption, the kubelet's ConfigMap/Secret manager fetches the object (via watch, cache with TTL, or direct get depending on \`configMapAndSecretChangeDetectionStrategy\`, default *Watch*) and writes files into \`/var/lib/kubelet/pods/<uid>/volumes/...\`. Each update is written to a new timestamped directory and an atomic **symlink swap** of \`..data\` makes it visible. That is why apps watching a file should watch the directory or the symlink, and why \`subPath\` mounts (which bind-mount one resolved file) never update.
- **Secret volumes** are backed by **tmpfs**, so values are never written to the node's disk.
- The kubelet can only fetch Secrets for Pods bound to its own node: the **Node authorizer** and **NodeRestriction** admission plugin limit each kubelet's access.

### Encryption at rest

With an \`EncryptionConfiguration\`, the API server encrypts Secret values before writing them to etcd. KMS v2 uses **envelope encryption**: a data encryption key (DEK) encrypts the data and is itself encrypted by a key in the external KMS; DEKs are cached and rotated so the KMS is not called on every write. Existing Secrets are only re-encrypted when rewritten (\`kubectl get secrets -A -o json | kubectl replace -f -\`).

### Immutability

When \`immutable: true\`, the API server rejects changes to \`data\`, and kubelets stop watching the object, a measurable reduction in watch load for clusters with tens of thousands of Pods.`,

  mistakes: [
    {
      title: "Committing Secret manifests to Git",
      explanation: "base64 values in Git are plain-text credentials for anyone with repo access, forever (history). Use External Secrets, Sealed Secrets or SOPS, and rotate anything that has been committed.",
    },
    {
      title: "Expecting env vars to update",
      explanation: "Environment variables are resolved at container start. Editing the ConfigMap changes nothing for running Pods until they restart. Use a checksum annotation or hashed names to trigger a rollout.",
    },
    {
      title: "Unquoted non-string values in ConfigMap data",
      explanation: "ConfigMap `data` values must be strings. YAML parses `true` and `8080` as boolean and number, and the API server rejects the object.",
      wrong: { language: "yaml", code: `data:\n  ENABLE_CACHE: true\n  PORT: 8080` },
      right: { language: "yaml", code: `data:\n  ENABLE_CACHE: "true"\n  PORT: "8080"` },
    },
    {
      title: "Mounting over an existing directory",
      explanation: "Mounting a ConfigMap at `/etc/nginx` hides every other file the image had in that directory. Mount at a dedicated path, or use `subPath` for a single file (accepting that it will not auto-update).",
    },
  ],

  bestPractices: [
    "Keep images environment-agnostic; inject everything that differs via ConfigMaps and Secrets.",
    "Prefer file mounts over environment variables for secrets; set restrictive `defaultMode`.",
    "Use hash-suffixed, immutable ConfigMaps/Secrets (Kustomize generators) or checksum annotations to roll out changes.",
    "Enable encryption at rest (KMS v2) and restrict `get/list/watch` on Secrets with RBAC.",
    "Source secrets from an external manager via External Secrets Operator or the Secrets Store CSI Driver; prefer workload identity over static cloud keys.",
  ],

  interview: [
    {
      question: "Are Kubernetes Secrets secure?",
      answer: "Not by default. They are base64-encoded, stored unencrypted in etcd unless encryption at rest is configured, readable by anyone with get/list on Secrets, and mountable by anyone who can create Pods in the namespace. Securing them requires encryption at rest (ideally KMS), tight RBAC, limiting Pod creation, audit logging and preferably an external secret store.",
      level: "intermediate",
    },
    {
      question: "How do Pods see updates to a ConfigMap?",
      answer: "Env vars never update in a running container. Volume-mounted ConfigMaps are updated by the kubelet after a delay (sync period plus cache TTL, typically under a minute or two) via an atomic symlink swap, except subPath mounts, which never update. The application must reload the files itself; otherwise trigger a rollout.",
      level: "intermediate",
    },
    {
      question: "Why use immutable ConfigMaps?",
      answer: "They protect against accidental changes that could break all Pods at once, enable safe rollbacks when combined with versioned names, and let kubelets stop watching them, reducing API server load in large clusters.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "resolve-env",
      title: "Resolve a container's environment",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`resolveEnv(container, configMaps)\` that returns the final environment object.

- \`configMaps\` maps a name to its data object.
- \`container.envFrom\` is a list of \`{ name, prefix?, optional? }\`. Import all keys of that ConfigMap with the prefix prepended; **later sources override earlier ones**. Skip keys whose final name does not match \`/^[A-Za-z_][A-Za-z0-9_]*$/\`.
- \`container.env\` is a list of \`{ name, value }\` or \`{ name, configMapKeyRef: { name, key, optional? } }\`. These override everything from envFrom, in order.
- If a referenced ConfigMap (or key) is missing and \`optional\` is not true, throw an Error whose message is \`"CreateContainerConfigError"\`. If optional, skip it.`,
      requirements: ["Ordered envFrom overrides", "Prefix support", "Invalid names skipped", "env overrides envFrom", "Missing non-optional references throw"],
      input: `resolveEnv({ envFrom: [{ name: "a" }], env: [{ name: "X", value: "2" }] }, { a: { X: "1", Y: "1" } })`,
      expectedOutput: `{ X: "2", Y: "1" }`,
      starter: `function resolveEnv(container, configMaps) {
  const result = {};
  for (const e of container.env || []) {
    result[e.name] = e.value;
  }
  return result;
}
`,
      hints: [
        "Process `envFrom` first, then `env`, assigning into the same object so later writes win.",
        "For a missing ConfigMap: `if (!cm) { if (src.optional) continue; throw new Error(\"CreateContainerConfigError\"); }`.",
        "For `configMapKeyRef`, check both that the ConfigMap exists and that `key in data`.",
      ],
      tests: [
        { description: "env overrides envFrom", call: `resolveEnv({ envFrom: [{ name: "a" }], env: [{ name: "X", value: "2" }] }, { a: { X: "1", Y: "1" } })`, expected: { X: "2", Y: "1" } },
        { description: "later envFrom wins and prefix applies", call: `resolveEnv({ envFrom: [{ name: "a" }, { name: "b" }, { name: "c", prefix: "C_" }] }, { a: { L: "info" }, b: { L: "warn" }, c: { L: "x" } })`, expected: { L: "warn", C_L: "x" } },
        { description: "invalid names skipped", call: `resolveEnv({ envFrom: [{ name: "a" }] }, { a: { "app.yaml": "...", "1BAD": "x", OK: "y" } })`, expected: { OK: "y" } },
        { description: "configMapKeyRef", call: `resolveEnv({ env: [{ name: "DB", configMapKeyRef: { name: "a", key: "host" } }] }, { a: { host: "db.internal" } })`, expected: { DB: "db.internal" } },
        { description: "missing required ConfigMap throws", call: `(() => { try { resolveEnv({ envFrom: [{ name: "nope" }] }, {}); return "ok"; } catch (e) { return e.message; } })()`, expected: "CreateContainerConfigError" },
        { description: "optional missing references are skipped", call: `resolveEnv({ envFrom: [{ name: "nope", optional: true }], env: [{ name: "K", configMapKeyRef: { name: "a", key: "missing", optional: true } }, { name: "Z", value: "1" }] }, { a: {} })`, expected: { Z: "1" }, hidden: true },
      ],
      solution: `function resolveEnv(container, configMaps) {
  const fail = () => { throw new Error("CreateContainerConfigError"); };
  const validName = /^[A-Za-z_][A-Za-z0-9_]*$/;
  const result = {};

  for (const src of container.envFrom || []) {
    const data = configMaps[src.name];
    if (!data) { if (src.optional) continue; fail(); }
    for (const [key, value] of Object.entries(data)) {
      const name = (src.prefix || "") + key;
      if (validName.test(name)) result[name] = value;
    }
  }

  for (const e of container.env || []) {
    if (e.configMapKeyRef) {
      const ref = e.configMapKeyRef;
      const data = configMaps[ref.name];
      if (!data || !(ref.key in data)) { if (ref.optional) continue; fail(); }
      result[e.name] = data[ref.key];
    } else {
      result[e.name] = e.value;
    }
  }
  return result;
}`,
      explanation: "The kubelet builds the environment in exactly this order: envFrom sources in sequence, then explicit env entries, so the most specific definition wins. A missing required reference stops the container from being created (`CreateContainerConfigError`) rather than starting it with incomplete config, which is safer than silently running with defaults.",
    },
    {
      kind: "self-check",
      id: "config-secret-manifests",
      title: "Configure an app with files and secrets",
      difficulty: "medium",
      language: "yaml",
      prompt: "An app reads `/etc/app/settings.json` and a database password from the file `/run/secrets/db/password`, plus env var `LOG_LEVEL`. Write a ConfigMap (with settings.json and LOG_LEVEL), a Secret (password via stringData, immutable) and the Pod spec fragment that consumes them. The password file must be readable only by the owner.",
      requirements: ["ConfigMap with a file key and a plain key", "Immutable Secret using stringData", "Volume mounts and env var"],
      hints: ["`settings.json: |` lets you embed a multi-line file.", "Use `defaultMode: 0400` on the Secret volume."],
      checklist: [
        "ConfigMap has `settings.json` (multi-line) and `LOG_LEVEL` keys with string values",
        "Secret uses `stringData.password` and `immutable: true`",
        "Secret volume has `defaultMode: 0400` and is mounted read-only at `/run/secrets/db`",
        "ConfigMap volume uses `items` to mount only `settings.json` at `/etc/app`",
        "`LOG_LEVEL` comes from `configMapKeyRef`, not hard-coded",
      ],
      solution: `apiVersion: v1
kind: ConfigMap
metadata: { name: app-config }
data:
  LOG_LEVEL: info
  settings.json: |
    { "currency": "EUR", "pageSize": 50 }
---
apiVersion: v1
kind: Secret
metadata: { name: db }
type: Opaque
immutable: true
stringData:
  password: value-from-your-secret-manager
---
# Pod spec fragment
containers:
  - name: app
    image: ghcr.io/example/app:1.0.0
    env:
      - name: LOG_LEVEL
        valueFrom: { configMapKeyRef: { name: app-config, key: LOG_LEVEL } }
    volumeMounts:
      - { name: settings, mountPath: /etc/app, readOnly: true }
      - { name: db, mountPath: /run/secrets/db, readOnly: true }
volumes:
  - name: settings
    configMap:
      name: app-config
      items: [{ key: settings.json, path: settings.json }]
  - name: db
    secret: { secretName: db, defaultMode: 0400 }`,
      explanation: "File mounts keep the password out of the process environment, `items` avoids exposing `LOG_LEVEL` as a stray file, and immutability means a credential change is a deliberate new Secret plus rollout. In production the Secret itself would be created by External Secrets rather than written in YAML.",
    },
  ],

  quiz: [
    {
      id: "q-cfg-env-update",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "After you edit a ConfigMap, environment variables populated from it update inside running containers within a minute.",
      answer: false,
      explanation: "Env vars are fixed at container start. Only volume mounts (without subPath) are refreshed.",
    },
    {
      id: "q-cfg-base64",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Why are Secret values base64-encoded?",
      options: ["To encrypt them", "To allow arbitrary binary data in JSON/YAML", "To compress them", "To prevent RBAC bypass"],
      answer: 1,
      explanation: "base64 makes binary data safe to embed in JSON/YAML. It offers no confidentiality.",
    },
    {
      id: "q-cfg-precedence",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`envFrom` imports ConfigMap `a` (`MODE=dev`) then `b` (`MODE=prod`), and `env` sets `MODE=test`. What is `$MODE` in the container?",
      options: ["dev", "prod", "test", "The Pod fails to start"],
      answer: 2,
      explanation: "Explicit `env` entries take precedence over all `envFrom` sources.",
    },
    {
      id: "q-cfg-subpath",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "An nginx config mounted with `subPath: nginx.conf` never picks up ConfigMap changes, even after an hour. Why?",
      options: ["nginx caches config", "subPath mounts are never updated by the kubelet", "ConfigMaps are immutable by default", "The sync period is 24 hours"],
      answer: 1,
      explanation: "subPath bind-mounts a single resolved file, bypassing the atomic symlink update mechanism.",
    },
    {
      id: "q-cfg-secure",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which measures actually reduce the risk of Secret leakage? (Select all that apply)",
      options: ["Encryption at rest with a KMS provider", "Restricting get/list/watch on Secrets via RBAC", "base64-encoding values twice", "Syncing from an external secret manager instead of committing values to Git"],
      answers: [0, 1, 3],
      explanation: "Double encoding is still trivially reversible. Encryption, access control and keeping values out of Git are real controls.",
    },
  ],

  recap: [
    "ConfigMaps hold non-sensitive config; Secrets hold sensitive data (base64-encoded, tmpfs-mounted). Both max 1 MiB.",
    "Consume as env/envFrom (fixed at start) or volumes (updated atomically, except subPath).",
    "Precedence: later envFrom sources override earlier; explicit env overrides envFrom.",
    "Trigger rollouts on config change via checksum annotations or hash-suffixed immutable objects.",
    "Secure Secrets with RBAC, encryption at rest (KMS v2) and external secret stores.",
  ],

  flashcards: [
    { id: "fc-cm-update", kind: "concept", front: "Which ConfigMap consumers see live updates?", back: "Volume mounts without subPath. Env vars and subPath mounts do not." },
    { id: "fc-secret-b64", kind: "mistake", front: "\"Our Secrets are base64-encoded, so they are safe in Git.\"", back: "base64 is reversible encoding. Use Sealed Secrets/SOPS or an external store." },
    { id: "fc-immutable", kind: "definition", front: "`immutable: true` on a ConfigMap", back: "Data can no longer change; kubelets stop watching it. Change = create a new object." },
    { id: "fc-ccce", kind: "interview", front: "CreateContainerConfigError", back: "A referenced ConfigMap/Secret or key is missing (and not optional)." },
    { id: "fc-decode", kind: "syntax", front: "Decode a Secret value", back: "`kubectl get secret db -o jsonpath='{.data.password}' | base64 -d`" },
  ],

  references: [
    { label: "Kubernetes: ConfigMaps", url: "https://kubernetes.io/docs/concepts/configuration/configmap/" },
    { label: "Kubernetes: Secrets", url: "https://kubernetes.io/docs/concepts/configuration/secret/" },
    { label: "Kubernetes: Good practices for Secrets", url: "https://kubernetes.io/docs/concepts/security/secrets-good-practices/" },
    { label: "Kubernetes: Encrypting Confidential Data at Rest", url: "https://kubernetes.io/docs/tasks/administer-cluster/encrypt-data/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 9: Storage                                                          */
/* -------------------------------------------------------------------------- */

const storage: Lesson = {
  slug: "storage",
  title: "Storage: Volumes, PersistentVolumes, Claims and StorageClasses",
  level: "intermediate",
  minutes: 35,
  summary: "Persist data beyond a container's life: ephemeral volumes, PersistentVolumes and PersistentVolumeClaims, StorageClasses with dynamic provisioning, access modes, reclaim policies and volume binding modes.",
  objectives: [
    "Distinguish ephemeral volumes (emptyDir, projected) from persistent storage",
    "Explain how PVCs bind to PVs and how StorageClasses provision them dynamically via CSI",
    "Choose access modes, reclaim policies and volumeBindingMode correctly",
    "Expand and snapshot volumes and avoid common data-loss mistakes",
  ],
  keyConcepts: ["Volume", "emptyDir", "PersistentVolume", "PersistentVolumeClaim", "StorageClass", "CSI", "Dynamic provisioning", "Access modes", "Reclaim policy", "WaitForFirstConsumer", "Volume expansion", "VolumeSnapshot"],

  what: `A container's filesystem is **ephemeral**: when the container restarts, everything written to it is gone. **Volumes** attach storage to a Pod:

- **Ephemeral volumes** live as long as the Pod: \`emptyDir\` (scratch space, optionally in memory), \`configMap\`/\`secret\`/\`projected\` (injected data), generic ephemeral volumes.
- **Persistent volumes** outlive Pods. Kubernetes separates *what an app needs* from *what storage exists*:
  - a **PersistentVolumeClaim (PVC)** is a request: "10 GiB, ReadWriteOnce, class \`fast-ssd\`";
  - a **PersistentVolume (PV)** is an actual piece of storage (an EBS volume, a GCE PD, an NFS export);
  - a **StorageClass** describes *how to create* PVs on demand (provisioner, disk type, reclaim policy).`,

  why: `Databases, message queues, uploaded files and caches that are expensive to rebuild all need data that survives restarts, rescheduling and node failure.

The PV/PVC split solves an organisational problem as much as a technical one: application developers request storage abstractly with a PVC (portable across clouds and clusters), while platform teams decide what backs it via StorageClasses. With **dynamic provisioning**, a PVC automatically creates a correctly configured cloud disk, no tickets required.

Getting storage wrong is where Kubernetes mistakes become **data loss**: a \`Delete\` reclaim policy wiping a production disk, or a volume provisioned in a zone where the Pod can never be scheduled.`,

  how: `1. A PVC is created (directly or via a StatefulSet's \`volumeClaimTemplates\`) referencing a StorageClass.
2. With \`volumeBindingMode: Immediate\`, the external **CSI provisioner** creates a disk right away. With \`WaitForFirstConsumer\`, it waits until a Pod using the PVC is scheduled, so the disk is created **in the same zone as the chosen node**.
3. The provisioner creates a **PV** object and the PV controller **binds** PV and PVC one-to-one (\`status.phase: Bound\`).
4. When a Pod using the PVC lands on a node, the **attach/detach controller** attaches the disk to the node (cloud API call via the CSI controller plugin), and the kubelet's CSI node plugin **mounts** it into the Pod.
5. When the PVC is deleted, the PV's **reclaim policy** decides: \`Delete\` (destroy the disk) or \`Retain\` (keep it, PV becomes \`Released\` and needs manual cleanup before reuse).

Storage drivers today are **CSI** (Container Storage Interface) drivers; most old in-tree cloud plugins have been migrated to CSI and removed from Kubernetes.`,

  subtopics: [
    {
      title: "Ephemeral volumes: emptyDir and projected",
      body: `- \`emptyDir\`: created empty when the Pod starts on a node, shared by all containers in the Pod, deleted with the Pod (it **survives container restarts**). Set \`sizeLimit\`, and \`medium: Memory\` for a tmpfs (counts against the container's memory limit).
- \`projected\`: combines ConfigMaps, Secrets, the downward API and **service account tokens** into one directory.
- **Generic ephemeral volumes**: a PVC template inside the Pod spec; a real provisioned volume whose lifetime is tied to the Pod (useful for large scratch space).

Avoid \`hostPath\` for applications: it ties the Pod to one node's filesystem and is a security risk (Pod Security "baseline" forbids it).`,
      code: {
        language: "yaml",
        code: `volumes:
  - name: scratch
    emptyDir: { sizeLimit: 2Gi }
  - name: cache
    emptyDir: { medium: Memory, sizeLimit: 256Mi }
  - name: token
    projected:
      sources:
        - serviceAccountToken: { path: token, audience: vault, expirationSeconds: 3600 }`,
      },
    },
    {
      title: "Access modes",
      body: `| Mode | Short | Meaning |
|---|---|---|
| ReadWriteOnce | RWO | Read-write by **one node** (several Pods on that node can share it) |
| ReadOnlyMany | ROX | Read-only by many nodes |
| ReadWriteMany | RWX | Read-write by many nodes (NFS, EFS, CephFS, Azure Files) |
| ReadWriteOncePod | RWOP | Read-write by a **single Pod** (GA in 1.29) |

Block storage (EBS, PD, Azure Disk) supports RWO/RWOP; RWX requires a shared filesystem. Access modes describe *capabilities used for matching*, and RWO is enforced at node level, which is why RWOP exists for strict single-writer guarantees.`,
    },
    {
      title: "StorageClasses and volumeBindingMode",
      body: `A StorageClass names a **provisioner** (e.g. \`ebs.csi.aws.com\`), driver **parameters** (disk type, IOPS, encryption), a **reclaimPolicy** (default \`Delete\`), \`allowVolumeExpansion\`, and a \`volumeBindingMode\`.

\`WaitForFirstConsumer\` is almost always right for zonal block storage: with \`Immediate\`, the disk may be created in zone A while the scheduler later can only fit the Pod in zone B, leaving the Pod Pending with a **volume node affinity conflict** forever.

One StorageClass can be marked default (\`storageclass.kubernetes.io/is-default-class: "true"\`); PVCs without \`storageClassName\` use it. \`storageClassName: ""\` explicitly means "no class: bind only to a pre-created PV".`,
      code: {
        language: "yaml",
        code: `apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast-ssd
provisioner: ebs.csi.aws.com
parameters:
  type: gp3
  iops: "6000"
  encrypted: "true"
reclaimPolicy: Retain            # keep disks when PVCs are deleted
allowVolumeExpansion: true
volumeBindingMode: WaitForFirstConsumer`,
      },
    },
    {
      title: "Expansion, snapshots and reclaim",
      body: `- **Expansion**: if the class allows it, increase \`spec.resources.requests.storage\` on the PVC; the CSI driver grows the disk and the filesystem is resized (online for most drivers). Shrinking is not supported.
- **Snapshots**: \`VolumeSnapshotClass\` + \`VolumeSnapshot\` (GA since 1.20, requires the snapshot controller and CRDs) create point-in-time copies; a new PVC can use \`dataSource\` to restore from one. Snapshots are crash-consistent: quiesce databases or use their native backup tools for application consistency.
- **Reclaim**: with \`Retain\`, after PVC deletion the PV becomes \`Released\` and still contains data; an admin must remove \`spec.claimRef\` or recreate the PV to reuse it. You can change an existing PV's \`persistentVolumeReclaimPolicy\` to \`Retain\` before risky operations.`,
    },
  ],

  syntax: {
    body: "A PVC and a Pod using it:",
    code: {
      language: "yaml",
      code: `apiVersion: v1
kind: PersistentVolumeClaim
metadata: { name: uploads }
spec:
  accessModes: ["ReadWriteOnce"]
  storageClassName: fast-ssd
  resources:
    requests: { storage: 20Gi }
---
apiVersion: v1
kind: Pod
metadata: { name: uploader }
spec:
  securityContext: { fsGroup: 1000 }     # make the volume writable by group 1000
  containers:
    - name: app
      image: ghcr.io/example/uploader:1.3.0
      volumeMounts: [{ name: uploads, mountPath: /data }]
  volumes:
    - name: uploads
      persistentVolumeClaim: { claimName: uploads }`,
    },
  },

  examples: [
    {
      id: "emptydir-share",
      title: "emptyDir survives container restarts, not Pod deletion",
      level: "basic",
      language: "bash",
      code: `$ kubectl exec web -c app -- sh -c 'echo hello > /scratch/note'
$ kubectl exec web -c app -- kill 1           # container restarts (restartPolicy: Always)
$ kubectl exec web -c app -- cat /scratch/note
hello                                          # same Pod, same emptyDir
$ kubectl delete pod web && kubectl apply -f web.yaml
$ kubectl exec web -c app -- cat /scratch/note
cat: can't open '/scratch/note': No such file or directory`,
      explanation: "An emptyDir belongs to the Pod, not the container: a crash-restart keeps it, which makes it good for caches and for passing files between containers. Deleting or rescheduling the Pod creates a fresh, empty directory. Anything that must survive that needs a PVC.",
    },
    {
      id: "pvc-binding",
      title: "Watching dynamic provisioning with WaitForFirstConsumer",
      level: "intermediate",
      language: "text",
      code: `$ kubectl apply -f pvc.yaml
$ kubectl get pvc uploads
NAME      STATUS    VOLUME   CAPACITY   ACCESS MODES   STORAGECLASS
uploads   Pending                                      fast-ssd
$ kubectl describe pvc uploads | tail -1
  Normal  WaitForFirstConsumer  waiting for first consumer to be created before binding

$ kubectl apply -f pod.yaml
$ kubectl get pvc uploads
NAME      STATUS   VOLUME                                     CAPACITY   ACCESS MODES   STORAGECLASS
uploads   Bound    pvc-0b9f8c1e-2f4d-4b6e-9a51-7c3e2d1f0a88   20Gi       RWO            fast-ssd
$ kubectl get pv pvc-0b9f8c1e-2f4d-4b6e-9a51-7c3e2d1f0a88 -o jsonpath='{.spec.nodeAffinity}'
{"required":{"nodeSelectorTerms":[{"matchExpressions":[{"key":"topology.ebs.csi.aws.com/zone","operator":"In","values":["eu-west-1b"]}]}]}}`,
      explanation: "A Pending PVC is normal under WaitForFirstConsumer. Once the scheduler picks a node, the provisioner creates the disk in that node's zone, and the PV records zone **node affinity** so future Pods using it are only scheduled in eu-west-1b. That affinity is also why a zone outage makes such Pods unschedulable until the zone recovers.",
    },
    {
      id: "pv-binder",
      title: "How static PVs are matched to claims",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const toGi = (s) => parseInt(s, 10);
const pvs = [
  { name: "pv-small", capacity: "5Gi", modes: ["ReadWriteOnce"], className: "manual" },
  { name: "pv-large", capacity: "100Gi", modes: ["ReadWriteOnce"], className: "manual" },
  { name: "pv-nfs", capacity: "50Gi", modes: ["ReadWriteMany", "ReadWriteOnce"], className: "manual" },
];

function bind(claim, available) {
  const candidates = available.filter(
    (pv) =>
      pv.className === claim.className &&
      claim.modes.every((m) => pv.modes.includes(m)) &&
      toGi(pv.capacity) >= toGi(claim.request)
  );
  candidates.sort((a, b) => toGi(a.capacity) - toGi(b.capacity)); // smallest that fits
  return candidates[0] ? candidates[0].name : "Pending";
}

console.log(bind({ request: "10Gi", modes: ["ReadWriteOnce"], className: "manual" }, pvs));
console.log(bind({ request: "10Gi", modes: ["ReadWriteMany"], className: "manual" }, pvs));
console.log(bind({ request: "500Gi", modes: ["ReadWriteOnce"], className: "manual" }, pvs));`,
      expectedOutput: `pv-nfs
pv-nfs
Pending`,
      explanation: "The PV controller picks the **smallest** PV satisfying class, access modes and capacity, to avoid wasting a 100 GiB disk on a 10 GiB claim. The claim gets the PV's full capacity (50Gi here), not just what it asked for. Without a match the claim stays Pending until a suitable PV appears or a provisioner creates one.",
    },
    {
      id: "snapshot-restore",
      title: "Real-world: snapshot before an upgrade, restore into a new PVC",
      level: "real-world",
      language: "yaml",
      code: `apiVersion: snapshot.storage.k8s.io/v1
kind: VolumeSnapshot
metadata: { name: pg-data-before-17-upgrade }
spec:
  volumeSnapshotClassName: ebs-snapshots
  source:
    persistentVolumeClaimName: data-postgres-0
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata: { name: pg-data-restored }
spec:
  storageClassName: fast-ssd
  accessModes: ["ReadWriteOnce"]
  resources: { requests: { storage: 100Gi } }
  dataSource:
    apiGroup: snapshot.storage.k8s.io
    kind: VolumeSnapshot
    name: pg-data-before-17-upgrade`,
      explanation: "Taking a VolumeSnapshot before a risky change gives a fast rollback path; restoring creates a new disk pre-filled from the snapshot. Check `readyToUse: true` on the snapshot before proceeding. For databases, pair this with logical or WAL-based backups: a snapshot of a running database is only crash-consistent.",
    },
  ],

  internals: `### The CSI architecture

A CSI driver is deployed as two parts:

- A **controller plugin** (Deployment) with sidecars: \`external-provisioner\` (watches PVCs, calls CreateVolume), \`external-attacher\` (watches VolumeAttachment objects, calls ControllerPublishVolume to attach the disk to a node), \`external-resizer\` and \`external-snapshotter\`.
- A **node plugin** (DaemonSet) that the kubelet calls to **stage** (format and mount the device at a global path on the node) and **publish** (bind-mount it into the Pod's volume directory).

### Binding and protection

The PV controller binds PVCs to PVs by setting \`spec.volumeName\` on the claim and \`spec.claimRef\` on the volume. Finalizers (\`kubernetes.io/pvc-protection\`, \`kubernetes.io/pv-protection\`) prevent deleting a PVC that a Pod is still using, so \`kubectl delete pvc\` hangs in \`Terminating\` until the Pod is gone.

### Scheduling with volumes

With \`WaitForFirstConsumer\`, the scheduler's **VolumeBinding** plugin considers PV node affinity and StorageClass \`allowedTopologies\` while filtering nodes, then triggers provisioning for the chosen node. Node-level **attach limits** (e.g. a maximum number of EBS volumes per instance type, reported by the CSI driver in CSINode objects) are also enforced by the scheduler.

### fsGroup

When \`securityContext.fsGroup\` is set, the kubelet may recursively chown the volume on every mount, which can take minutes on large volumes. \`fsGroupChangePolicy: OnRootMismatch\` skips it when the top-level directory already has the right ownership.`,

  mistakes: [
    {
      title: "Delete reclaim policy on precious data",
      explanation: "Most default StorageClasses use `reclaimPolicy: Delete`. Deleting the PVC (or a namespace, or a Helm release that owns it) destroys the cloud disk. Use `Retain` classes for important data, patch existing PVs to Retain, and keep backups.",
      wrong: { language: "bash", code: `kubectl delete namespace staging   # PVCs deleted -> disks deleted` },
      right: { language: "bash", code: `kubectl patch pv pvc-0b9f... -p '{"spec":{"persistentVolumeReclaimPolicy":"Retain"}}'\n# then delete, and reattach the retained disk later if needed` },
    },
    {
      title: "Immediate binding for zonal disks",
      explanation: "The disk is created before scheduling, possibly in a zone with no capacity for the Pod, leading to `volume node affinity conflict`. Use `volumeBindingMode: WaitForFirstConsumer`.",
    },
    {
      title: "Using ReadWriteMany on block storage",
      explanation: "EBS/PD-style block devices cannot be mounted read-write on several nodes; the PVC stays Pending or the Pod fails to attach. Use a shared filesystem class (EFS, Filestore, Azure Files, NFS) for RWX, or redesign around object storage.",
    },
    {
      title: "Storing state in the container filesystem",
      explanation: "Data written outside volumes disappears on every restart and also counts against node ephemeral storage, which can trigger evictions. Mount a volume for anything you write.",
    },
  ],

  bestPractices: [
    "Use dynamic provisioning with `WaitForFirstConsumer` and `allowVolumeExpansion: true`.",
    "Use `Retain` (or patch PVs to Retain) for production data, and back up with snapshots plus application-level backups.",
    "Prefer ReadWriteOncePod for single-writer data on 1.29+.",
    "Set `sizeLimit` on emptyDir volumes and ephemeral-storage requests/limits to avoid node disk pressure evictions.",
    "Prefer object storage (S3, GCS) over RWX filesystems for shared, large data where the application allows it.",
  ],

  interview: [
    {
      question: "Explain PV, PVC and StorageClass.",
      answer: "A PVC is a namespaced request for storage (size, access mode, class). A PV is a cluster-scoped object representing actual storage. A StorageClass tells a provisioner how to create PVs dynamically. The PV controller binds a PVC to a matching PV one-to-one; with dynamic provisioning, the CSI provisioner creates a PV specifically for the PVC.",
      level: "beginner",
    },
    {
      question: "Why is WaitForFirstConsumer important in multi-zone clusters?",
      answer: "Block volumes are zonal. Immediate binding provisions the disk before the scheduler has chosen a node, possibly in a zone where the Pod cannot be scheduled (resources, affinity). Delaying provisioning until scheduling lets the disk be created in the chosen node's zone.",
      level: "intermediate",
    },
    {
      question: "What happens to data when a PVC is deleted?",
      answer: "It depends on the bound PV's reclaim policy. Delete: the PV and the backing disk are destroyed. Retain: the PV becomes Released, the disk and data remain, and an admin must manually reclaim or reuse it. Finalizers prevent deletion while a Pod still uses the PVC.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "pv-binder-exercise",
      title: "Bind claims to static PersistentVolumes",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`bindAll(pvs, claims)\` that binds claims **in order** to PVs and returns an object mapping claim name → PV name (or \`null\` if it stays Pending).

- PV: \`{ name, capacityGi, accessModes, storageClassName }\`. Claim: \`{ name, requestGi, accessModes, storageClassName }\`.
- A PV matches a claim if the class names are equal, the PV supports **every** access mode the claim requests, and \`capacityGi >= requestGi\`.
- Among matches choose the **smallest capacity**; on a tie, the PV that appears first.
- Each PV can be bound to **at most one** claim.`,
      requirements: ["Class, access mode and capacity checks", "Smallest fitting PV", "One-to-one binding", "Unmatched claims map to null"],
      input: `bindAll([{ name: "a", capacityGi: 10, accessModes: ["ReadWriteOnce"], storageClassName: "x" }], [{ name: "c1", requestGi: 5, accessModes: ["ReadWriteOnce"], storageClassName: "x" }])`,
      expectedOutput: `{ c1: "a" }`,
      starter: `function bindAll(pvs, claims) {
  const result = {};
  for (const claim of claims) {
    const pv = pvs.find((p) => p.capacityGi >= claim.requestGi);
    result[claim.name] = pv ? pv.name : null;
  }
  return result;
}
`,
      hints: [
        "Keep a `Set` of PV names that are already bound and skip them.",
        "Filter by class, `claim.accessModes.every((m) => pv.accessModes.includes(m))` and capacity.",
        "Pick the smallest with a loop that replaces the best only on strictly smaller capacity (keeps the first on ties).",
      ],
      tests: [
        { description: "simple bind", call: `bindAll([{ name: "a", capacityGi: 10, accessModes: ["ReadWriteOnce"], storageClassName: "x" }], [{ name: "c1", requestGi: 5, accessModes: ["ReadWriteOnce"], storageClassName: "x" }])`, expected: { c1: "a" } },
        { description: "smallest fitting PV wins", call: `bindAll([{ name: "big", capacityGi: 100, accessModes: ["ReadWriteOnce"], storageClassName: "x" }, { name: "mid", capacityGi: 20, accessModes: ["ReadWriteOnce"], storageClassName: "x" }], [{ name: "c", requestGi: 10, accessModes: ["ReadWriteOnce"], storageClassName: "x" }])`, expected: { c: "mid" } },
        { description: "PVs are bound once", call: `bindAll([{ name: "p", capacityGi: 10, accessModes: ["ReadWriteOnce"], storageClassName: "x" }], [{ name: "c1", requestGi: 1, accessModes: ["ReadWriteOnce"], storageClassName: "x" }, { name: "c2", requestGi: 1, accessModes: ["ReadWriteOnce"], storageClassName: "x" }])`, expected: { c1: "p", c2: null } },
        { description: "access modes and class must match", call: `bindAll([{ name: "rwo", capacityGi: 50, accessModes: ["ReadWriteOnce"], storageClassName: "x" }, { name: "rwx-y", capacityGi: 50, accessModes: ["ReadWriteMany"], storageClassName: "y" }], [{ name: "shared", requestGi: 10, accessModes: ["ReadWriteMany"], storageClassName: "x" }])`, expected: { shared: null } },
        { description: "order of claims matters", call: `bindAll([{ name: "s", capacityGi: 10, accessModes: ["ReadWriteOnce"], storageClassName: "x" }, { name: "l", capacityGi: 50, accessModes: ["ReadWriteOnce"], storageClassName: "x" }], [{ name: "small", requestGi: 5, accessModes: ["ReadWriteOnce"], storageClassName: "x" }, { name: "large", requestGi: 40, accessModes: ["ReadWriteOnce"], storageClassName: "x" }, { name: "extra", requestGi: 5, accessModes: ["ReadWriteOnce"], storageClassName: "x" }])`, expected: { small: "s", large: "l", extra: null }, hidden: true },
      ],
      solution: `function bindAll(pvs, claims) {
  const bound = new Set();
  const result = {};
  for (const claim of claims) {
    let best = null;
    for (const pv of pvs) {
      if (bound.has(pv.name)) continue;
      if (pv.storageClassName !== claim.storageClassName) continue;
      if (!claim.accessModes.every((m) => pv.accessModes.includes(m))) continue;
      if (pv.capacityGi < claim.requestGi) continue;
      if (best === null || pv.capacityGi < best.capacityGi) best = pv;
    }
    if (best) bound.add(best.name);
    result[claim.name] = best ? best.name : null;
  }
  return result;
}`,
      explanation: "This mirrors the PV controller's matching for pre-provisioned volumes: equality on class, subset on access modes, capacity at least the request, smallest fit to reduce waste, and a strict one-to-one binding. In real clusters a claim left without a match either waits for an admin to create a PV or triggers dynamic provisioning if its class has a provisioner.",
    },
    {
      kind: "self-check",
      id: "storage-manifests",
      title: "Design storage for a production database",
      difficulty: "medium",
      language: "yaml",
      prompt: "Write a StorageClass `db-ssd` for the AWS EBS CSI driver (gp3, encrypted) that keeps disks when claims are deleted, supports expansion and creates disks in the zone of the scheduled Pod. Then write the `volumeClaimTemplates` section of a StatefulSet requesting 200Gi per replica with single-Pod access.",
      requirements: ["StorageClass with provisioner, parameters and policies", "volumeClaimTemplates with RWOP"],
      hints: ["The EBS CSI provisioner is `ebs.csi.aws.com`.", "Single-Pod access is `ReadWriteOncePod`."],
      checklist: [
        "`provisioner: ebs.csi.aws.com` with `type: gp3` and `encrypted: \"true\"` parameters",
        "`reclaimPolicy: Retain`",
        "`allowVolumeExpansion: true`",
        "`volumeBindingMode: WaitForFirstConsumer`",
        "volumeClaimTemplates use `storageClassName: db-ssd`, `accessModes: [\"ReadWriteOncePod\"]` and `storage: 200Gi`",
      ],
      solution: `apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: db-ssd
provisioner: ebs.csi.aws.com
parameters:
  type: gp3
  encrypted: "true"
reclaimPolicy: Retain
allowVolumeExpansion: true
volumeBindingMode: WaitForFirstConsumer
---
# inside the StatefulSet spec
volumeClaimTemplates:
  - metadata:
      name: data
    spec:
      storageClassName: db-ssd
      accessModes: ["ReadWriteOncePod"]
      resources:
        requests:
          storage: 200Gi`,
      explanation: "Retain protects data from accidental deletion, expansion lets you grow without migration, WaitForFirstConsumer avoids zone mismatches, and RWOP guarantees a single writer even if two Pods land on the same node. Encryption and gp3 are driver parameters, which is why they are strings.",
    },
  ],

  quiz: [
    {
      id: "q-sto-emptydir",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Data in an emptyDir volume survives a container restart within the same Pod.",
      answer: true,
      explanation: "emptyDir lives as long as the Pod. Container restarts keep it; Pod deletion removes it.",
    },
    {
      id: "q-sto-rwo",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does ReadWriteOnce guarantee?",
      options: ["Only one Pod can mount the volume", "Only one node can mount it read-write", "Only one write per second", "Only one namespace can use it"],
      answer: 1,
      explanation: "RWO is node-scoped; several Pods on the same node can share it. ReadWriteOncePod restricts to one Pod.",
    },
    {
      id: "q-sto-pending",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A PVC is Pending with event `waiting for first consumer to be created before binding`. What should you do?",
      options: ["Delete and recreate the StorageClass", "Nothing unusual: create the Pod that uses it", "Switch to hostPath", "Increase the requested size"],
      answer: 1,
      explanation: "With WaitForFirstConsumer, provisioning starts only after a Pod using the PVC is scheduled.",
    },
    {
      id: "q-sto-reclaim",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which reclaim policy keeps the underlying disk after its PVC is deleted?",
      accepted: ["Retain"],
      explanation: "Retain leaves the PV in Released state with its data intact; Delete removes the disk.",
    },
    {
      id: "q-sto-shrink",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A team edits a PVC from 100Gi to 50Gi to save money. What happens?",
      options: ["The disk shrinks online", "The API server rejects the change: volumes cannot be shrunk", "The PV is deleted and recreated", "Data beyond 50Gi is truncated"],
      answer: 1,
      explanation: "Only expansion is supported. Shrinking requires migrating data to a new, smaller volume.",
    },
  ],

  recap: [
    "Container filesystems are ephemeral; emptyDir lives with the Pod; PVCs outlive Pods.",
    "PVC = request, PV = actual storage, StorageClass = recipe for dynamic provisioning via CSI.",
    "Access modes: RWO (one node), ROX, RWX (shared filesystem), RWOP (one Pod).",
    "Use WaitForFirstConsumer for zonal disks; use Retain for precious data.",
    "Volumes can be expanded (not shrunk) and snapshotted with VolumeSnapshots.",
  ],

  flashcards: [
    { id: "fc-pvc", kind: "definition", front: "PersistentVolumeClaim", back: "A namespaced request for storage (size, access modes, class) that binds to one PV." },
    { id: "fc-wffc", kind: "concept", front: "Why WaitForFirstConsumer?", back: "Provision the disk after scheduling, in the chosen node's zone, avoiding volume node affinity conflicts." },
    { id: "fc-rwop", kind: "definition", front: "ReadWriteOncePod", back: "Access mode allowing read-write by exactly one Pod (GA in 1.29)." },
    { id: "fc-delete", kind: "mistake", front: "Deleted a namespace and lost the database disk. Why?", back: "The PV's reclaim policy was Delete (the common default). Use Retain for important data." },
  ],

  references: [
    { label: "Kubernetes: Volumes", url: "https://kubernetes.io/docs/concepts/storage/volumes/" },
    { label: "Kubernetes: Persistent Volumes", url: "https://kubernetes.io/docs/concepts/storage/persistent-volumes/" },
    { label: "Kubernetes: Storage Classes", url: "https://kubernetes.io/docs/concepts/storage/storage-classes/" },
    { label: "Kubernetes: Volume Snapshots", url: "https://kubernetes.io/docs/concepts/storage/volume-snapshots/" },
  ],
};

const configStorage: Module = {
  slug: "config-storage",
  title: "Configuration and Storage",
  level: "intermediate",
  introduction: `Images should be immutable and environment-agnostic; data should outlive containers. This module covers how ConfigMaps and Secrets inject configuration and credentials, how to roll out configuration changes and protect secrets, and how volumes, PersistentVolumeClaims and StorageClasses provide durable storage.`,
  objectives: [
    "Inject configuration and secrets into Pods safely and roll out changes predictably",
    "Secure Secrets with RBAC, encryption at rest and external secret stores",
    "Provision and manage persistent storage with PVCs and StorageClasses",
  ],
  lessons: [configmapsSecrets, storage],
  quiz: [
    {
      id: "m4-k8s-config-change",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You change `LOG_LEVEL` in a ConfigMap consumed via `envFrom`. How do you make running Pods pick it up in a controlled way?",
      options: ["Wait a minute", "Trigger a rolling update (checksum annotation, new hashed ConfigMap or rollout restart)", "Delete the ConfigMap", "Edit the Pod directly"],
      answer: 1,
      explanation: "Env vars are fixed at container start; a rolling update replaces Pods gradually and safely.",
    },
    {
      id: "m4-k8s-secret-mount",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Secret volumes are stored on tmpfs on the node rather than written to disk.",
      answer: true,
      explanation: "The kubelet backs Secret volumes with memory-based tmpfs.",
    },
    {
      id: "m4-k8s-rwx",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Ten Pods on different nodes must write to the same directory. Which storage fits?",
      options: ["EBS gp3 with RWO", "A shared filesystem (EFS/NFS/CephFS) with RWX", "emptyDir", "A Secret volume"],
      answer: 1,
      explanation: "Multi-node read-write requires a shared filesystem supporting ReadWriteMany.",
    },
    {
      id: "m4-k8s-zone",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A Pod is Pending with `node(s) had volume node affinity conflict`. What most likely happened?",
      options: ["The Secret is missing", "The PV was provisioned in a zone where the Pod cannot be scheduled", "The image is too large", "RBAC denies the PVC"],
      answer: 1,
      explanation: "Zonal PVs carry node affinity. Immediate binding or a later zone capacity shortage can make the Pod unschedulable.",
    },
    {
      id: "m4-k8s-missing",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "A Pod references a ConfigMap that does not exist (not optional). What waiting reason does its container show?",
      accepted: ["CreateContainerConfigError"],
      explanation: "The kubelet cannot build the container config, so it reports CreateContainerConfigError until the object exists.",
    },
  ],
  assignment: {
    title: "Configure and persist a stateful app",
    brief: "Deploy a small app backed by PostgreSQL on a local cluster. Externalise all configuration, keep secrets out of Git, and make the database data survive Pod deletion.",
    requirements: [
      "ConfigMap for non-secret settings consumed as a mounted file and an env var",
      "Database password supplied via Sealed Secrets, SOPS or External Secrets (no plain values in Git)",
      "A checksum annotation or Kustomize generator so config changes roll the Deployment",
      "PostgreSQL as a StatefulSet with volumeClaimTemplates on a StorageClass using WaitForFirstConsumer",
      "A documented backup: VolumeSnapshot (if your cluster supports it) or `pg_dump` CronJob",
    ],
    acceptanceCriteria: [
      "Deleting the database Pod keeps all rows written before deletion",
      "Changing a config value triggers exactly one rolling update of the app",
      "`git grep` finds no plaintext credentials",
      "You can explain what happens to the data if the PVC is deleted with your StorageClass's reclaim policy",
    ],
    stretchGoals: ["Expand the database PVC online and verify the filesystem size", "Enable encryption at rest on a kind cluster with an EncryptionConfiguration"],
  },
  summary: [
    "ConfigMaps and Secrets keep images environment-agnostic; env vars are fixed at start, volume files update.",
    "Secrets are only encoded: protect them with RBAC, encryption at rest and external stores.",
    "PVCs request storage, PVs provide it and StorageClasses provision it dynamically via CSI.",
    "Access modes, reclaim policy and binding mode decide portability, safety and zone placement.",
  ],
};

export default configStorage;
