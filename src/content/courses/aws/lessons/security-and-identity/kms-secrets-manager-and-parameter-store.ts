import type { Lesson } from "@/types/content";

const kmsSecretsManagerAndParameterStore: Lesson = {
  slug: "kms-secrets-manager-and-parameter-store",
  title: "Encryption and Secrets: AWS KMS, Secrets Manager and Parameter Store",
  level: "intermediate",
  minutes: 50,
  summary: "Protect data and credentials on AWS: how KMS keys, key policies, envelope encryption and encryption context work, when to store a value in Secrets Manager versus SSM Parameter Store, how automatic secret rotation avoids downtime, and how applications load secrets and configuration safely.",
  objectives: [
    "Explain the types of KMS keys and how key policies, IAM policies and grants combine to control key use",
    "Describe envelope encryption and why KMS encrypts data keys rather than your data",
    "Use encryption context to bind ciphertext to its purpose and make decrypts auditable",
    "Choose between Secrets Manager and Parameter Store for a given value, and design zero-downtime rotation",
    "Load secrets and configuration into Lambda, ECS and EC2 workloads without hard-coding them",
  ],
  keyConcepts: ["KMS key", "AWS managed vs customer managed key", "Key policy", "Grant", "Envelope encryption", "Data key", "Encryption context", "Key rotation", "Secrets Manager", "Staging labels", "Rotation strategies", "Parameter Store", "SecureString", "Parameter hierarchy"],

  what: `Three services work together to keep sensitive data and credentials out of plain sight:

- **AWS Key Management Service (KMS)** creates and holds **KMS keys** inside hardware security modules (validated under FIPS 140-3). Key material never leaves KMS unencrypted; you send it API calls such as \`Encrypt\`, \`Decrypt\` and \`GenerateDataKey\`, and every call is authorised by policy and logged in CloudTrail. S3, EBS, RDS, DynamoDB, SQS, SNS, Secrets Manager and most other services use KMS for encryption at rest.
- **AWS Secrets Manager** stores secrets such as database passwords, API keys and OAuth client secrets, encrypts them with KMS, versions them and can **rotate them automatically**.
- **AWS Systems Manager Parameter Store** is a hierarchical key-value store for configuration (\`/shop/prod/db/url\`) and, through the \`SecureString\` type, for KMS-encrypted values that do not need rotation.`,

  why: `Credentials in source code, AMIs, container images and plain environment variables are a classic breach path: they get copied, logged and leaked, and changing them means a redeploy. Unencrypted data at rest fails audits (PCI DSS, HIPAA, SOC 2) and turns a stolen snapshot into a data breach.

KMS gives you encryption whose *permission to decrypt* is controlled separately from *permission to read the storage*: someone who can copy an S3 object or an EBS snapshot still cannot read it without \`kms:Decrypt\` on the key, and every decrypt leaves an audit record. Secrets Manager and Parameter Store give applications one authoritative place to fetch credentials at runtime, so you can rotate a password without rebuilding anything and see exactly which roles read it.`,

  how: `### KMS: keys that never leave the service

A symmetric KMS key can directly encrypt at most **4 KB** of data, and every call is a network request. So services use **envelope encryption**:

1. Call \`GenerateDataKey\` on a KMS key. KMS returns a fresh 256-bit **data key** twice: in plaintext and encrypted under the KMS key.
2. Encrypt your data locally with the plaintext data key (AES-GCM), then discard the plaintext key from memory.
3. Store the **encrypted data key next to the ciphertext**.
4. To read, call \`Decrypt\` on the encrypted data key (KMS works out which key was used from metadata in the blob), then decrypt the data locally.

### Who may use a key

Every KMS key has exactly one **key policy** (a resource-based policy). IAM policies only take effect for a key if its key policy allows it, typically through the default statement that trusts the account root principal. **Grants** add temporary, narrowly scoped permissions that AWS services use on your behalf (for example EBS attaching an encrypted volume).

### Secrets and parameters

Secrets Manager and Parameter Store \`SecureString\` both call KMS for you: the value is encrypted with a KMS key on write and decrypted on read, so the reader needs permission on both the secret/parameter **and** the key (implicitly satisfied for the AWS managed key in the same account).`,

  subtopics: [
    {
      title: "Types of KMS keys and what they cost",
      body: `| Key type | Who manages it | Key policy | Rotation | Typical use |
|---|---|---|---|---|
| AWS owned key | AWS, shared across accounts | Not visible | AWS decides | Default encryption in many services (e.g. DynamoDB default) |
| AWS managed key (\`aws/s3\`, \`aws/rds\` …) | AWS, in your account | Read-only, cannot be changed | Automatic, yearly | Quick start; cannot be shared cross-account |
| Customer managed key | You | You write it | Optional automatic (configurable period) and on-demand | Production data, cross-account sharing, separation of duties |

Customer managed keys cost a monthly fee per key plus a small charge per API request (check current KMS pricing). They are the right choice when you need to **control the key policy**, share encrypted resources (snapshots, AMIs, S3 objects) with another account, disable a key in an emergency, or prove separation of duties to an auditor.

Besides symmetric AES keys, KMS offers **asymmetric** keys (RSA, ECC; for signing or for encryption outside AWS), **HMAC** keys, and **multi-Region keys**: related keys in several Regions sharing key material, so data encrypted in one Region can be decrypted in another without a cross-Region call, which is useful for global tables and disaster recovery.`,
    },
    {
      title: "Key policies, IAM policies and grants",
      body: `A key policy is mandatory and is the root of trust for the key. The **default key policy** contains a statement giving the account root principal \`kms:*\`, which does *not* make the key public: it means "let IAM policies in this account decide". Remove that statement and IAM policies are ignored for this key, so you can lock yourself out (recovery then needs AWS Support).

A common production key policy separates roles:

- **Key administrators** may manage the key (\`kms:Create*\`, \`kms:Put*\`, \`kms:ScheduleKeyDeletion\` …) but not use it.
- **Key users** may \`kms:Encrypt\`, \`kms:Decrypt\`, \`kms:GenerateDataKey*\` and \`kms:DescribeKey\`.
- **Service access** is limited with the \`kms:ViaService\` condition (e.g. only through \`s3.eu-west-1.amazonaws.com\`) and \`kms:CallerAccount\`.

**Grants** are attached to a key programmatically (\`CreateGrant\`), name a grantee principal and allowed operations, and can be retired when no longer needed. Services such as EBS, RDS and Lambda create them for you; you rarely create them by hand.`,
      code: {
        language: "json",
        filename: "orders-key-policy.json",
        code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "EnableIamPolicies",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::111122223333:root" },
      "Action": "kms:*",
      "Resource": "*"
    },
    {
      "Sid": "OrdersApiMayUseKeyOnlyThroughS3",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::111122223333:role/orders-api" },
      "Action": ["kms:Decrypt", "kms:GenerateDataKey"],
      "Resource": "*",
      "Condition": {
        "StringEquals": { "kms:ViaService": "s3.eu-west-1.amazonaws.com" }
      }
    }
  ]
}`,
      },
    },
    {
      title: "Encryption context, rotation and deletion",
      body: `**Encryption context** is a set of non-secret key-value pairs (\`{"tenant":"a"}\`) supplied on encrypt. KMS binds it cryptographically to the ciphertext as *additional authenticated data*: decrypt succeeds only with the exact same pairs. It is written to CloudTrail, so audit logs show *what* was decrypted, and key policies can require it (\`kms:EncryptionContext:tenant\`). AWS services set it for you: S3 uses the bucket/object ARN, Secrets Manager the secret ARN.

**Rotation** creates new key material behind the same key ID; old material is kept so existing ciphertext still decrypts, and nothing needs re-encrypting. AWS managed keys rotate yearly. For customer managed keys you can enable automatic rotation with a configurable period (AWS introduced periods between 90 and 2,560 days in 2024; the default is 365) and trigger on-demand rotation. Rotation does *not* help if a plaintext data key leaked: that requires re-encrypting the data.

**Deletion** is irreversible and destroys every piece of data encrypted under the key, so KMS enforces a waiting period of **7 to 30 days** (default 30). Prefer **disabling** a key, alarm on \`ScheduleKeyDeletion\` in CloudTrail, and use an SCP to restrict who can call it.`,
    },
    {
      title: "Secrets Manager: storage, rotation and replication",
      body: `A secret is a versioned value (usually a JSON string such as \`{"username":"app","password":"…","host":"…"}\`) encrypted with a KMS key. Versions carry **staging labels**: \`AWSCURRENT\` (what \`GetSecretValue\` returns by default), \`AWSPENDING\` (during rotation) and \`AWSPREVIOUS\` (the last good value, for rollback).

**Rotation** runs on a schedule (a rate or cron expression; as often as every four hours) and performs four steps: \`createSecret\`, \`setSecret\`, \`testSecret\`, \`finishSecret\`. For Amazon RDS, Aurora, Redshift and DocumentDB, AWS provides rotation function templates, and with **managed rotation** (for example RDS \`--manage-master-user-password\`) the service rotates its own secret without a Lambda function you maintain.

Two **rotation strategies**:

- **Single user**: change the password of one user. Clients holding the old value fail until they refetch, so callers must retry on authentication errors.
- **Alternating users**: two database users with identical grants; each rotation updates the *inactive* user and flips \`AWSCURRENT\`. The previous credentials stay valid for a full rotation period, which avoids failed logins.

Secrets can be **replicated** to other Regions for disaster recovery, shared cross-account with a resource policy (requires a customer managed key), and are priced per secret per month plus per API call.`,
    },
    {
      title: "Parameter Store: hierarchical configuration",
      body: `Parameters have a name path, a type and versions:

- \`String\` and \`StringList\` (comma-separated) for plain configuration.
- \`SecureString\` encrypted with a KMS key (\`aws/ssm\` or your own).

Organise them as a hierarchy (\`/app/env/component/name\`) and grant access by path: \`arn:aws:ssm:eu-west-1:111122223333:parameter/shop/prod/*\`. \`GetParametersByPath\` loads a whole subtree (paginated, up to 10 per page).

| | Standard tier | Advanced tier |
|---|---|---|
| Max value size | 4 KB | 8 KB |
| Parameters per account/Region | 10,000 | 100,000 |
| Parameter policies (expiration, notifications) | No | Yes |
| Cost | No storage charge | Per parameter per month |

Standard throughput is free; a higher throughput setting is billed per API interaction. Parameter Store has **no built-in rotation**, but it can *reference* a Secrets Manager secret through \`/aws/reference/secretsmanager/<secret-name>\`. AWS also publishes **public parameters**, such as the latest Amazon Linux AMI ID under \`/aws/service/ami-amazon-linux-latest/\`.

**Rule of thumb**: credentials that should rotate, be replicated or be shared cross-account go in Secrets Manager; everything else (feature flags, endpoints, non-rotating keys) goes in Parameter Store.`,
    },
    {
      title: "Getting secrets into workloads",
      body: `- **Lambda**: fetch in the init phase (outside the handler) and cache, or use the **AWS Parameters and Secrets Lambda Extension**, a local HTTP cache that the function queries on \`localhost:2773\`.
- **ECS**: the \`secrets\` section of a task definition injects a Secrets Manager secret or SSM parameter as an environment variable at container start; the **task execution role** needs read access. Values are fixed for the task's lifetime, so a rotated value arrives with the next deployment or task replacement.
- **EKS**: the Secrets Store CSI Driver with the AWS provider mounts secrets as files.
- **EC2 / any SDK app**: call \`GetSecretValue\` with the instance role and cache with a TTL (the AWS secrets caching libraries do this).

Never log the value, never bake it into images, and prefer injecting at runtime over writing it into Infrastructure as Code state.`,
      code: {
        language: "json",
        filename: "task-definition-fragment.json",
        code: `{
  "containerDefinitions": [
    {
      "name": "orders-api",
      "image": "111122223333.dkr.ecr.eu-west-1.amazonaws.com/orders-api:1.8.0",
      "secrets": [
        { "name": "DB_SECRET", "valueFrom": "arn:aws:secretsmanager:eu-west-1:111122223333:secret:prod/orders/db-AbCdEf" },
        { "name": "STRIPE_KEY", "valueFrom": "arn:aws:ssm:eu-west-1:111122223333:parameter/shop/prod/stripe/key" }
      ],
      "environment": [{ "name": "LOG_LEVEL", "value": "info" }]
    }
  ]
}`,
      },
    },
  ],

  syntax: {
    body: "Common KMS, Secrets Manager and Parameter Store commands (non-runnable; ARNs and output abbreviated):",
    code: {
      language: "bash",
      code: `# KMS: create a customer managed key with an alias and yearly rotation
aws kms create-key --description "orders data" --query KeyMetadata.KeyId
aws kms create-alias --alias-name alias/orders --target-key-id 1234abcd-...
aws kms enable-key-rotation --key-id alias/orders --rotation-period-in-days 365

# Envelope encryption primitives
aws kms generate-data-key --key-id alias/orders --key-spec AES_256 \\
  --encryption-context tenant=a
aws kms decrypt --ciphertext-blob fileb://datakey.enc --encryption-context tenant=a

# Secrets Manager
aws secretsmanager create-secret --name prod/orders/db \\
  --kms-key-id alias/orders \\
  --secret-string '{"username":"app_a","password":"...","host":"orders.cluster-xyz.eu-west-1.rds.amazonaws.com"}'
aws secretsmanager rotate-secret --secret-id prod/orders/db \\
  --rotation-lambda-arn arn:aws:lambda:eu-west-1:111122223333:function:rotate-pg \\
  --rotation-rules '{"ScheduleExpression":"rate(30 days)"}'
aws secretsmanager get-secret-value --secret-id prod/orders/db --version-stage AWSCURRENT

# Parameter Store
aws ssm put-parameter --name /shop/prod/db/url --type String \\
  --value "postgres://orders.internal:5432/shop"
aws ssm put-parameter --name /shop/prod/stripe/key --type SecureString \\
  --key-id alias/orders --value "sk_live_..."
aws ssm get-parameters-by-path --path /shop/prod --recursive --with-decryption`,
    },
  },

  examples: [
    {
      id: "envelope-encryption",
      title: "Envelope encryption with a data key",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Toy cipher (XOR + hex) standing in for AES-GCM. NOT real cryptography.
function xorHex(text, key) {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    out += (text.charCodeAt(i) ^ key.charCodeAt(i % key.length)).toString(16).padStart(2, "0");
  }
  return out;
}
function unxorHex(hex, key) {
  let out = "";
  for (let i = 0; i < hex.length; i += 2) {
    out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key.charCodeAt((i / 2) % key.length));
  }
  return out;
}

// Simulated KMS: key material stays inside, only API calls cross the boundary
const kms = {
  keys: { "alias/orders": "k3y-m4teri4l" },
  calls: 0,
  generateDataKey(keyId, freshKey) {
    this.calls++;
    return { Plaintext: freshKey, CiphertextBlob: keyId + "|" + xorHex(freshKey, this.keys[keyId]) };
  },
  decrypt(blob) {
    this.calls++;
    const [keyId, hex] = blob.split("|");
    return { Plaintext: unxorHex(hex, this.keys[keyId]) };
  },
};

// Encrypt: one KMS call, then local encryption with the data key
const dk = kms.generateDataKey("alias/orders", "dk-7f3a");
const record = { ciphertext: xorHex("card ending 4242", dk.Plaintext), encryptedKey: dk.CiphertextBlob };
console.log("stored:", JSON.stringify(record));

// Decrypt: one KMS call to unwrap the data key, then local decryption
const key = kms.decrypt(record.encryptedKey).Plaintext;
console.log("plaintext:", unxorHex(record.ciphertext, key));
console.log("KMS calls:", kms.calls);`,
      expectedOutput: `stored: {"ciphertext":"070a5f5346560f000243504607535059","encryptedKey":"alias/orders|0f58541a0b0715"}
plaintext: card ending 4242
KMS calls: 2
`,
      explanation: "The stored record holds only ciphertext and an *encrypted* data key, so anyone who copies it still needs `kms:Decrypt` on the KMS key. The payload never travels to KMS, which is how S3, EBS and the AWS Encryption SDK encrypt gigabytes with a key that can only encrypt 4 KB directly. In real code the data key is random (KMS generates it) and the local cipher is AES-256-GCM.",
    },
    {
      id: "encryption-context",
      title: "Encryption context must match exactly",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// KMS binds the encryption context to the ciphertext as additional authenticated data.
// Decrypt succeeds only when the caller supplies exactly the same key-value pairs.
function canonical(ctx) {
  return Object.keys(ctx).sort().map((k) => k + "=" + ctx[k]).join(",");
}

function encrypt(plaintext, context) {
  return { blob: "ct(" + plaintext.length + " bytes)", aad: canonical(context), plaintext };
}

function decrypt(ciphertext, context) {
  if (canonical(context) !== ciphertext.aad) {
    return "InvalidCiphertextException";
  }
  return ciphertext.plaintext;
}

const ct = encrypt("tenant-a payroll.csv key", { tenant: "a", bucket: "payroll" });

console.log(decrypt(ct, { bucket: "payroll", tenant: "a" }));   // order does not matter
console.log(decrypt(ct, { tenant: "b", bucket: "payroll" }));   // another tenant's context
console.log(decrypt(ct, {}));                                   // context forgotten
console.log("CloudTrail logs:", canonical({ tenant: "a", bucket: "payroll" }));`,
      expectedOutput: `tenant-a payroll.csv key
InvalidCiphertextException
InvalidCiphertextException
CloudTrail logs: bucket=payroll,tenant=a`,
      explanation: "In a multi-tenant system, encrypting each tenant's data keys with `{ tenant: id }` as context means a bug that passes the wrong tenant ID fails loudly instead of silently decrypting someone else's data. KMS returns the same `InvalidCiphertextException` it returns for corrupted ciphertext, and the context appears in plaintext in the CloudTrail `Decrypt` event, so never put secrets in it.",
    },
    {
      id: "alternating-rotation",
      title: "Zero-downtime rotation with alternating users",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Alternating-users rotation: Secrets Manager moves staging labels between versions.
const secret = {
  versions: { v1: { username: "app_a", password: "pw-1" } },
  labels: { AWSCURRENT: "v1" },
};
const db = { app_a: "pw-1", app_b: "pw-0" }; // two DB users with the same grants

function rotate(secret, newVersion, newPassword) {
  const current = secret.versions[secret.labels.AWSCURRENT];
  const nextUser = current.username === "app_a" ? "app_b" : "app_a";
  // 1. createSecret: new version labelled AWSPENDING
  secret.versions[newVersion] = { username: nextUser, password: newPassword };
  secret.labels.AWSPENDING = newVersion;
  // 2. setSecret: change the *other* user's password in the database
  db[nextUser] = newPassword;
  // 3. testSecret: log in with the pending credentials
  if (db[nextUser] !== newPassword) throw new Error("test failed");
  // 4. finishSecret: move labels
  secret.labels.AWSPREVIOUS = secret.labels.AWSCURRENT;
  secret.labels.AWSCURRENT = newVersion;
  delete secret.labels.AWSPENDING;
}

function login(version) {
  const v = secret.versions[version];
  return db[v.username] === v.password ? "ok as " + v.username : "auth failed";
}

rotate(secret, "v2", "pw-2");
console.log("labels:", JSON.stringify(secret.labels));
console.log("app still holding v1:", login("v1"));
console.log("app refreshed to v2:", login(secret.labels.AWSCURRENT));

rotate(secret, "v3", "pw-3");
console.log("labels:", JSON.stringify(secret.labels));
console.log("app still holding v2:", login("v2"));
console.log("app still holding v1:", login("v1"));`,
      expectedOutput: `labels: {"AWSCURRENT":"v2","AWSPREVIOUS":"v1"}
app still holding v1: ok as app_a
app refreshed to v2: ok as app_b
labels: {"AWSCURRENT":"v3","AWSPREVIOUS":"v2"}
app still holding v2: ok as app_b
app still holding v1: auth failed`,
      explanation: "Each rotation changes the password of the user that is *not* current, so an application instance that cached the previous value keeps working for a whole rotation period. Only credentials two rotations old fail. With the single-user strategy the old password would stop working immediately, so every client would need retry-and-refetch logic.",
    },
    {
      id: "config-loader",
      title: "Real-world: loading and caching a parameter hierarchy",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Simulated SSM GetParametersByPath with pagination (max 10 results per page)
const store = {};
for (let i = 1; i <= 12; i++) store["/shop/prod/flags/f" + String(i).padStart(2, "0")] = i % 3 === 0 ? "on" : "off";
store["/shop/prod/db/url"] = "postgres://db.internal:5432/shop";
store["/shop/prod/db/password"] = "{SecureString, decrypted}";
store["/shop/dev/db/url"] = "postgres://localhost/shop";

let apiCalls = 0;
function getParametersByPath(path, nextToken = 0) {
  apiCalls++;
  const names = Object.keys(store).filter((n) => n.startsWith(path)).sort();
  const page = names.slice(nextToken, nextToken + 10);
  const more = nextToken + 10 < names.length;
  return { Parameters: page.map((Name) => ({ Name, Value: store[Name] })), NextToken: more ? nextToken + 10 : undefined };
}

// Cache the whole hierarchy for ttlMs, like the Parameters and Secrets Lambda Extension does
function makeConfigLoader(path, ttlMs) {
  let cache = null;
  let loadedAt = 0;
  return function load(now) {
    if (cache && now - loadedAt < ttlMs) return cache;
    const result = {};
    let token = 0;
    do {
      const page = getParametersByPath(path, token);
      for (const p of page.Parameters) result[p.Name.slice(path.length)] = p.Value;
      token = page.NextToken;
    } while (token !== undefined);
    cache = result;
    loadedAt = now;
    return cache;
  };
}

const load = makeConfigLoader("/shop/prod/", 300000); // 5 minutes
const cfg = load(0);
console.log("keys:", Object.keys(cfg).length, "db/url:", cfg["db/url"]);
console.log("calls after first load:", apiCalls);
load(60000); load(120000);
console.log("calls after 2 cached loads:", apiCalls);
load(300000);
console.log("calls after TTL expiry:", apiCalls);`,
      expectedOutput: `keys: 14 db/url: postgres://db.internal:5432/shop
calls after first load: 2
calls after 2 cached loads: 2
calls after TTL expiry: 4`,
      explanation: "Fetching configuration on every request multiplies API calls (and can hit Parameter Store throughput limits during a traffic spike). Loading the subtree once, following `NextToken` until it is absent, and caching with a TTL keeps calls proportional to time rather than traffic, while still picking up changes within the TTL. The `/shop/dev/` parameter is never returned because the path scopes the query, which is also how IAM scopes access.",
    },
  ],

  internals: `### Inside KMS

KMS keys live in a fleet of FIPS-validated HSMs. A KMS key's **key material** is only ever in plaintext inside HSM memory; at rest it is stored encrypted under HSM domain keys. A ciphertext blob returned by \`Encrypt\` or \`GenerateDataKey\` contains a header with the key ID and key material version, an IV, the AES-GCM ciphertext and the authentication tag. That is why \`Decrypt\` for symmetric keys does not need a key ID, and why rotation does not break old ciphertext: the header says which material version to use.

### Request flow for an SSE-KMS object in S3

1. \`PutObject\` → S3 calls \`GenerateDataKey\` with context \`aws:s3:arn = arn:aws:s3:::bucket/key\`, *as the caller* (\`kms:ViaService\` = S3).
2. S3 encrypts the object with the data key and stores the encrypted data key in object metadata.
3. \`GetObject\` → S3 calls \`Decrypt\`; if the caller lacks \`kms:Decrypt\`, the read fails with AccessDenied even with full S3 permissions.
4. **S3 Bucket Keys** reduce these KMS calls by deriving per-object keys from a short-lived bucket-level key.

### Quotas

KMS cryptographic operations share a per-account, per-Region request quota (thousands to tens of thousands per second depending on Region and key type). High-volume workloads that call KMS per item hit \`ThrottlingException\`; data-key caching, S3 Bucket Keys and envelope encryption are the fixes.

### Custom key stores

For regulatory needs, KMS can use an **AWS CloudHSM key store** (your own single-tenant HSM cluster) or an **external key store** (XKS, keys held in an HSM outside AWS). Both add latency and availability responsibility to you.`,

  mistakes: [
    {
      title: "Hard-coding secrets in code, images or plain environment variables",
      explanation: "Secrets in Git or a Docker layer are effectively public forever, and plain env vars in a task definition are visible to anyone with `ecs:DescribeTaskDefinition`. Store them in Secrets Manager or SecureString parameters and inject them at runtime.",
      wrong: { language: "json", code: `"environment": [{ "name": "DB_PASSWORD", "value": "Sup3rS3cret!" }]` },
      right: { language: "json", code: `"secrets": [{ "name": "DB_PASSWORD", "valueFrom": "arn:aws:secretsmanager:eu-west-1:111122223333:secret:prod/orders/db-AbCdEf:password::" }]` },
    },
    {
      title: "Granting S3 or Secrets Manager access but forgetting the KMS key",
      explanation: "With a customer managed key, reading an SSE-KMS object or a secret needs `kms:Decrypt` on that key too, allowed by the key policy (directly or by delegating to IAM). The error is an AccessDenied that mentions KMS. Cross-account access always requires the key policy to name the other account.",
    },
    {
      title: "Calling KMS Encrypt for every record",
      explanation: "Direct `Encrypt` is limited to 4 KB, costs a request each, and hits the shared request quota at scale. Use envelope encryption (the AWS Encryption SDK does it for you) and cache data keys where your threat model allows.",
      wrong: { language: "javascript", code: `for (const row of rows) {
  row.ssn = await kms.encrypt({ KeyId: "alias/pii", Plaintext: row.ssn }); // one network call per row
}` },
      right: { language: "javascript", code: `// One GenerateDataKey call, then local AES-GCM for every row
const { Plaintext, CiphertextBlob } = await kms.generateDataKey({ KeyId: "alias/pii", KeySpec: "AES_256" });
const encryptedRows = rows.map((row) => encryptLocally(row, Plaintext));
store({ encryptedRows, encryptedDataKey: CiphertextBlob });` },
    },
    {
      title: "Scheduling key deletion to 'clean up'",
      explanation: "Deleting a KMS key makes every snapshot, backup and object encrypted under it permanently unreadable. Disable the key first, watch CloudTrail for failed decrypts during the waiting period, and restrict `kms:ScheduleKeyDeletion` with an SCP.",
    },
    {
      title: "Fetching the secret on every request",
      explanation: "Calling `GetSecretValue` per request adds latency and per-call cost and can be throttled. Cache in memory with a TTL (or use the Lambda extension) and refetch on authentication failure.",
    },
  ],

  bestPractices: [
    "Use customer managed keys for production data you need to control, audit or share across accounts; separate key administrators from key users in the key policy.",
    "Keep the default 'enable IAM policies' statement unless you have a deliberate reason not to, and scope service use with `kms:ViaService` and `kms:CallerAccount`.",
    "Use encryption context for every application-level encryption and require it in key policies where practical.",
    "Enable automatic rotation on customer managed keys and alarm on `DisableKey` and `ScheduleKeyDeletion` events.",
    "Store rotating credentials in Secrets Manager with automatic rotation (managed rotation for RDS/Aurora where available); prefer the alternating-users strategy for databases that cannot tolerate failed logins.",
    "Use Parameter Store hierarchies for configuration and grant IAM access by path per environment.",
    "Inject secrets at runtime (ECS `secrets`, Lambda extension, CSI driver) and cache them; never bake them into images or IaC state.",
  ],

  interview: [
    {
      question: "What is envelope encryption and why does AWS use it?",
      answer: "Data is encrypted locally with a data key, and the data key is encrypted under a KMS key and stored next to the ciphertext. KMS only ever handles the small data key, so large data never crosses the network to KMS, the 4 KB direct-encrypt limit does not matter, performance is local AES speed, and access is still controlled because unwrapping the data key requires `kms:Decrypt` on the KMS key (which is logged).",
      level: "intermediate",
    },
    {
      question: "When would you use Secrets Manager instead of Parameter Store SecureString?",
      answer: "Secrets Manager when you need automatic rotation (built-in for RDS, Aurora, Redshift and DocumentDB), cross-Region replication, cross-account sharing through a resource policy, or values up to 64 KB. Parameter Store for configuration and secrets that do not rotate, where its hierarchies, free standard tier and simple path-based IAM are enough. Many teams use both, and Parameter Store can reference Secrets Manager secrets.",
      level: "intermediate",
    },
    {
      question: "A developer has `s3:GetObject` on a bucket but gets AccessDenied reading one object. What do you check?",
      answer: "Whether the object is encrypted with SSE-KMS under a customer managed key, and if so whether the developer's role is allowed `kms:Decrypt` by the key policy (directly or through the root-delegation statement plus an IAM policy), whether a `kms:ViaService` or encryption-context condition blocks it, and for cross-account access whether the key policy names the other account. Then the usual S3 checks: bucket policy denies, SCPs, VPC endpoint policies.",
      level: "advanced",
    },
    {
      question: "Does rotating a KMS key require re-encrypting your data?",
      answer: "No. Rotation creates new key material behind the same key ID and keeps the old material. New encryptions use the new material, and the ciphertext header tells KMS which material to use for decryption. If you need to stop old material from being usable (e.g. a compromise), you must re-encrypt data under a new key and then disable or delete the old one.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "build-config-tree",
      title: "Turn a parameter hierarchy into a config object",
      difficulty: "easy",
      language: "javascript",
      prompt: `\`GetParametersByPath\` returns a flat list of \`{ Name, Value, Type }\`. Write \`buildConfig(parameters, prefix)\` that turns it into a nested object.

- Only include parameters under \`prefix\` (with or without a trailing slash: \`/shop/prod\` and \`/shop/prod/\` are equivalent). \`/shop/production/x\` is **not** under \`/shop/prod\`.
- Strip the prefix and nest by \`/\`: \`/shop/prod/db/url\` → \`{ db: { url: ... } }\`.
- \`StringList\` values become arrays (split on \`,\`); \`String\` and \`SecureString\` stay strings.`,
      requirements: ["Filter by path prefix on a segment boundary", "Nest by path segments", "Split StringList values", "Return {} when nothing matches"],
      input: `buildConfig([{ Name: "/shop/prod/db/url", Value: "pg://x", Type: "String" }, { Name: "/shop/prod/regions", Value: "eu-west-1,eu-central-1", Type: "StringList" }], "/shop/prod")`,
      expectedOutput: `{ db: { url: "pg://x" }, regions: ["eu-west-1", "eu-central-1"] }`,
      starter: `function buildConfig(parameters, prefix) {
  const config = {};
  // your code here
  return config;
}
`,
      hints: [
        "Normalise the prefix so it always ends with `/`; then `name.startsWith(base)` also handles the `/shop/production` case.",
        "Split the remainder on `/`, walk/create nested objects for every segment except the last, then assign the value.",
        "For `Type === \"StringList\"` use `Value.split(\",\")`.",
      ],
      tests: [
        { description: "nests by path", call: `buildConfig([{ Name: "/shop/prod/db/url", Value: "pg://x", Type: "String" }, { Name: "/shop/prod/db/port", Value: "5432", Type: "String" }], "/shop/prod")`, expected: { db: { url: "pg://x", port: "5432" } } },
        { description: "StringList becomes array", call: `buildConfig([{ Name: "/shop/prod/regions", Value: "eu-west-1,eu-central-1", Type: "StringList" }], "/shop/prod/")`, expected: { regions: ["eu-west-1", "eu-central-1"] } },
        { description: "other environments are ignored", call: `buildConfig([{ Name: "/shop/dev/db/url", Value: "pg://dev", Type: "String" }, { Name: "/shop/prod/flag", Value: "on", Type: "String" }], "/shop/prod")`, expected: { flag: "on" } },
        { description: "prefix matches on segment boundary", call: `buildConfig([{ Name: "/shop/production/x", Value: "1", Type: "String" }], "/shop/prod")`, expected: {}, hidden: true },
        { description: "SecureString stays a string", call: `buildConfig([{ Name: "/a/b/c/d", Value: "s3cr3t", Type: "SecureString" }], "/a")`, expected: { b: { c: { d: "s3cr3t" } } }, hidden: true },
      ],
      solution: `function buildConfig(parameters, prefix) {
  const base = prefix.endsWith("/") ? prefix : prefix + "/";
  const config = {};
  for (const { Name, Value, Type } of parameters) {
    if (!Name.startsWith(base)) continue;
    const parts = Name.slice(base.length).split("/");
    let node = config;
    for (let i = 0; i < parts.length - 1; i++) {
      node[parts[i]] = node[parts[i]] || {};
      node = node[parts[i]];
    }
    node[parts[parts.length - 1]] = Type === "StringList" ? Value.split(",") : Value;
  }
  return config;
}`,
      explanation: "Hierarchical names let one `GetParametersByPath` call (plus pagination) load all configuration for one environment, and let IAM grant `ssm:GetParametersByPath` on `parameter/shop/prod/*` only. Matching on a segment boundary matters for the same reason it matters in IAM resource ARNs: `prod` must not also match `production`.",
    },
    {
      kind: "self-check",
      id: "secure-orders-secrets",
      title: "Design key and secret access for an orders service",
      difficulty: "hard",
      language: "json",
      prompt: "The `orders-api` ECS service (task role `orders-api`, execution role `orders-exec`) in account `111122223333` reads customer documents from an SSE-KMS bucket and connects to Aurora PostgreSQL. A separate `analytics` account (`444455556666`) must be able to decrypt the documents through S3 only. Design: (1) the customer managed key policy, (2) where the database credentials live and how they rotate, (3) how the container receives them, and (4) the alarms you would add.",
      requirements: ["Key policy with separated admin/user statements", "Cross-account use through S3 only", "Rotating DB credentials", "Runtime injection", "Monitoring of dangerous key operations"],
      hints: [
        "Cross-account KMS needs both the key policy (naming the other account) and an IAM policy in that account.",
        "`kms:ViaService` restricts use to calls made by a specific service on the principal's behalf.",
        "Which ECS role fetches secrets for the `secrets` section of a task definition?",
      ],
      checklist: [
        "Key policy keeps the root-delegation statement and has a separate key-administrator statement without Encrypt/Decrypt",
        "`orders-api` may use `kms:Decrypt`/`kms:GenerateDataKey` with `kms:ViaService = s3.eu-west-1.amazonaws.com`",
        "Account `444455556666` is allowed `kms:Decrypt` only with the same `kms:ViaService` condition, and its own IAM policy grants the analytics role `kms:Decrypt` on the key ARN",
        "DB credentials are in Secrets Manager (managed master password or alternating-users rotation for the app user) with a rotation schedule",
        "The task definition uses `secrets` with the secret ARN, and `orders-exec` (execution role) has `secretsmanager:GetSecretValue` on that secret plus `kms:Decrypt` on its key",
        "EventBridge/CloudWatch alarms on `ScheduleKeyDeletion`, `DisableKey`, `PutKeyPolicy` and failed rotations",
      ],
      solution: `// 1. Key policy (alias/orders-docs)
{
  "Version": "2012-10-17",
  "Statement": [
    { "Sid": "EnableIamPolicies", "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::111122223333:root" }, "Action": "kms:*", "Resource": "*" },
    { "Sid": "KeyAdmins", "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::111122223333:role/security-key-admin" },
      "Action": ["kms:Describe*", "kms:List*", "kms:Get*", "kms:Put*", "kms:Update*", "kms:Enable*",
                 "kms:Disable*", "kms:TagResource", "kms:UntagResource", "kms:ScheduleKeyDeletion",
                 "kms:CancelKeyDeletion", "kms:RotateKeyOnDemand"],
      "Resource": "*" },
    { "Sid": "OrdersApiViaS3", "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::111122223333:role/orders-api" },
      "Action": ["kms:Decrypt", "kms:GenerateDataKey"], "Resource": "*",
      "Condition": { "StringEquals": { "kms:ViaService": "s3.eu-west-1.amazonaws.com" } } },
    { "Sid": "AnalyticsDecryptViaS3", "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::444455556666:root" },
      "Action": "kms:Decrypt", "Resource": "*",
      "Condition": { "StringEquals": { "kms:ViaService": "s3.eu-west-1.amazonaws.com" } } }
  ]
}
// In 444455556666: analytics role policy allows kms:Decrypt on the key ARN; bucket policy allows its s3:GetObject.

// 2. Aurora: --manage-master-user-password for the admin user (managed rotation);
//    app user prod/orders/db in Secrets Manager, alternating-users rotation every 30 days.

// 3. Task definition
"secrets": [{ "name": "DB_SECRET",
  "valueFrom": "arn:aws:secretsmanager:eu-west-1:111122223333:secret:prod/orders/db-AbCdEf" }]
// orders-exec: secretsmanager:GetSecretValue on that ARN + kms:Decrypt on the secret's key.
// New tasks pick up rotated values; alternating users keeps old tasks working meanwhile.

// 4. EventBridge rules on CloudTrail events: ScheduleKeyDeletion, DisableKey, PutKeyPolicy,
//    and Secrets Manager RotationFailed -> SNS to the security on-call.`,
      explanation: "Separating administrators from users means no single role can both change the key policy and read the data. `kms:ViaService` keeps the key from being used directly by scripts, even by the analytics account. Alternating-users rotation is what makes environment-variable injection workable: tasks started before a rotation keep valid credentials until they are replaced.",
    },
  ],

  quiz: [
    {
      id: "q-kms-4kb",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Why does S3 use `GenerateDataKey` instead of sending each object to KMS `Encrypt`?",
      options: ["KMS cannot encrypt binary data", "Direct Encrypt is limited to 4 KB and every call is a network request; envelope encryption encrypts locally", "GenerateDataKey is free", "Encrypt does not support customer managed keys"],
      answer: 1,
      explanation: "Envelope encryption keeps bulk data local and only sends the small data key to KMS.",
    },
    {
      id: "q-default-policy",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "The default key policy statement that allows `arn:aws:iam::111122223333:root` to perform `kms:*` lets every principal in that account use the key.",
      answer: false,
      explanation: "It delegates to IAM: principals in the account can use the key only if their IAM policies allow the KMS actions. It does not grant anything by itself to users or roles.",
    },
    {
      id: "q-context",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Data was encrypted with encryption context `{ \"tenant\": \"a\" }`. What happens when `Decrypt` is called with no encryption context?",
      options: ["It succeeds; context is optional on decrypt", "It fails with InvalidCiphertextException", "It succeeds but logs a warning in CloudTrail", "It returns the ciphertext unchanged"],
      answer: 1,
      explanation: "Context is authenticated data: decrypt must supply exactly the same pairs or the authentication check fails.",
    },
    {
      id: "q-rotation",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which values belong in Secrets Manager rather than Parameter Store? (Select all that apply)",
      options: ["An RDS password that must rotate every 30 days", "A feature flag `/shop/prod/flags/new-checkout`", "An API key shared with another AWS account and replicated to a DR Region", "The public Amazon Linux AMI ID"],
      answers: [0, 2],
      optionNotes: [null, "Plain configuration fits Parameter Store.", null, "That is an AWS public parameter in Parameter Store."],
      explanation: "Rotation, replication and cross-account sharing are Secrets Manager features.",
    },
    {
      id: "q-ecs-secrets",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "An ECS task fails to start with `ResourceInitializationError: unable to pull secrets`. The **task role** has `secretsmanager:GetSecretValue`. What is the likely fix?",
      options: ["Grant the permission to the task execution role (and kms:Decrypt on the secret's key if it is customer managed)", "Make the secret public", "Move the secret to the same subnet", "Use an IAM user's access keys instead"],
      answer: 0,
      explanation: "Secrets in the `secrets` section are fetched by the ECS agent before your container starts, using the execution role.",
    },
    {
      id: "q-deletion-window",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "What is the maximum waiting period, in days, that you can set when scheduling a KMS key for deletion?",
      accepted: ["30", "30 days"],
      explanation: "The waiting period is 7 to 30 days (default 30). During it the key is unusable and deletion can be cancelled.",
    },
  ],

  recap: [
    "KMS keys never leave KMS; every use is an API call authorised by the key policy (plus IAM and grants) and logged in CloudTrail.",
    "Envelope encryption: encrypt data locally with a data key and store the data key encrypted under the KMS key.",
    "Encryption context binds ciphertext to its purpose and appears in audit logs; decrypt needs the identical context.",
    "Rotation keeps old key material, so no re-encryption is needed; deletion is irreversible and has a 7–30 day waiting period.",
    "Secrets Manager: versioned secrets, staging labels, automatic rotation (single or alternating users), replication. Parameter Store: hierarchical config, SecureString, standard and advanced tiers.",
    "Inject secrets at runtime and cache them; never bake them into code, images or plain env vars.",
  ],

  flashcards: [
    { id: "fc-envelope", kind: "definition", front: "Envelope encryption", back: "Encrypt data with a data key locally; encrypt the data key with a KMS key; store the encrypted data key with the ciphertext." },
    { id: "fc-key-types", kind: "concept", front: "AWS managed vs customer managed KMS key", back: "AWS managed (`aws/s3`): free storage, fixed policy, yearly rotation, no cross-account sharing. Customer managed: you own the policy, rotation, disabling and sharing; monthly fee." },
    { id: "fc-labels", kind: "syntax", front: "Secrets Manager staging labels", back: "`AWSCURRENT` (default value), `AWSPENDING` (during rotation), `AWSPREVIOUS` (last good value)." },
    { id: "fc-ssm-tiers", kind: "concept", front: "Parameter Store standard vs advanced", back: "Standard: 4 KB, 10,000 params, no storage charge. Advanced: 8 KB, 100,000 params, parameter policies, paid per parameter." },
    { id: "fc-kms-mistake", kind: "mistake", front: "AccessDenied reading an S3 object despite s3:GetObject", back: "The object is SSE-KMS encrypted and the caller lacks `kms:Decrypt` on the customer managed key." },
  ],

  references: [
    { label: "AWS KMS concepts", url: "https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html" },
    { label: "Key policies in AWS KMS", url: "https://docs.aws.amazon.com/kms/latest/developerguide/key-policies.html" },
    { label: "Encryption context", url: "https://docs.aws.amazon.com/kms/latest/developerguide/encrypt_context.html" },
    { label: "Rotating AWS KMS keys", url: "https://docs.aws.amazon.com/kms/latest/developerguide/rotate-keys.html" },
    { label: "AWS Secrets Manager rotation", url: "https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotating-secrets.html" },
    { label: "AWS Systems Manager Parameter Store", url: "https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html" },
  ],
};

export default kmsSecretsManagerAndParameterStore;
