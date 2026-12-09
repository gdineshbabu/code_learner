import type { Lesson } from "@/types/content";

const iamIdentitiesAndRoles: Lesson = {
  slug: "iam-identities-and-roles",
  title: "IAM Identities and Roles: Root User, Users, Roles, STS and Federation",
  level: "intermediate",
  minutes: 45,
  summary: "Understand who can call AWS APIs: the root user, IAM users, roles and IAM Identity Center, how STS issues temporary credentials, how trust policies decide who may assume a role, and how EC2, Lambda, ECS, other accounts and GitHub Actions get credentials without long-term keys.",
  objectives: [
    "Distinguish the root user, IAM users, IAM roles and IAM Identity Center users and pick the right one for humans and workloads",
    "Explain how STS AssumeRole issues temporary credentials and what limits their lifetime",
    "Read and write a role trust policy, including ExternalId and OIDC conditions",
    "Give EC2 instances, Lambda functions and ECS tasks permissions through roles instead of access keys",
    "Design cross-account access and keyless CI/CD deployments with OIDC federation",
  ],
  keyConcepts: ["Root user", "IAM user", "IAM role", "IAM Identity Center", "AWS STS", "Temporary credentials", "Trust policy", "Instance profile", "Task role vs execution role", "Cross-account role", "OIDC federation", "Credential provider chain"],

  what: `**AWS Identity and Access Management (IAM)** decides *who* can do *what* on *which* resources in an AWS account. This lesson covers the "who": the **principals** that can make signed API calls.

- The **root user** is the email address that created the account. It has unrestricted access and cannot be limited by IAM policies.
- An **IAM user** is a long-lived identity with a password and/or **access keys** (\`AKIA...\`).
- An **IAM role** is an identity with permissions but **no long-term credentials**. Someone or something *assumes* it and receives **temporary credentials** (\`ASIA...\` plus a session token) from the **AWS Security Token Service (STS)**.
- **IAM Identity Center** (successor to AWS SSO) is where human users should live: it connects to your identity provider (Okta, Entra ID, Google Workspace or its own directory) and lets people sign in to many accounts through roles called *permission sets*.`,

  why: `Leaked long-term access keys are one of the most common root causes of AWS breaches: they get committed to Git, baked into AMIs, pasted into CI variables and never rotated. Bots scan public repositories and start crypto-mining within minutes of a key being pushed.

Roles solve this. Temporary credentials expire automatically (15 minutes to 12 hours), are delivered to workloads by the platform (EC2, Lambda, ECS, EKS) and can be obtained by CI systems through OIDC federation, so there is nothing to leak or rotate. Roles are also how you safely grant access **across accounts** (a security tooling account reading every workload account, a vendor scanning your account) and how organisations with dozens of accounts give engineers access without creating users everywhere.`,

  how: `### Signing requests

Every AWS API call is signed with **Signature Version 4** using a secret key. AWS looks up the access key ID, recomputes the signature and, if it matches, the request is *authenticated* as that principal. Authorisation (policy evaluation) happens next and is covered in the following lesson.

### Assuming a role

1. A caller with valid credentials calls \`sts:AssumeRole\` (or \`AssumeRoleWithWebIdentity\` / \`AssumeRoleWithSAML\` for federation) with a role ARN and a session name.
2. STS checks the role's **trust policy** (a resource-based policy on the role saying *who may assume it*), and for AWS principals also checks that the caller's own identity policy allows \`sts:AssumeRole\` on that role.
3. STS returns an access key ID, secret key and **session token**, valid for \`DurationSeconds\` (900 seconds up to the role's \`MaxSessionDuration\`, which is 1 hour by default and at most 12 hours).
4. Calls made with those credentials run as \`arn:aws:sts::ACCOUNT:assumed-role/ROLE/SESSION\` and get the role's permissions, not the caller's.

### Two policies per role

A role always has a **trust policy** (who can become the role) and one or more **permissions policies** (what the role can do). Confusing the two is the most common IAM mistake.`,

  subtopics: [
    {
      title: "The root user: lock it away",
      body: `The root user can close the account, change the support plan, restore IAM access and perform a handful of other *root-only* tasks. It cannot be restricted by identity policies (only by Organizations SCPs in member accounts). Best practice: enable **MFA** (AWS now enforces MFA for root users of standalone and management accounts), delete any root access keys, and never use it for daily work.

In AWS Organizations you can go further with **centralised root access management**: member accounts are created without root credentials, and the security team performs the few root-only actions through short-lived privileged sessions from the management account.`,
    },
    {
      title: "Users vs roles vs Identity Center",
      body: `| Identity | Credentials | Use it for |
|---|---|---|
| Root user | Password + MFA | Root-only tasks, nothing else |
| IAM Identity Center user | Federated sign-in, temporary role sessions | Humans: console and CLI (\`aws sso login\`) |
| IAM role | Temporary (STS) | Workloads, CI/CD, cross-account access, break-glass |
| IAM user | Long-term password/access keys | Legacy tools that cannot use roles; avoid |

The rule of thumb: **humans federate, workloads assume roles, nobody holds long-term access keys**. If a third-party tool truly needs an access key, scope it tightly, rotate it, and alert on its use.`,
    },
    {
      title: "Workload roles: instance profiles, Lambda and ECS",
      body: `AWS delivers role credentials to compute services automatically, and the SDK's **default credential provider chain** finds them:

- **EC2**: a role is attached through an **instance profile**. The SDK fetches credentials from the instance metadata service (use IMDSv2) and refreshes them before they expire.
- **Lambda**: the **execution role** is assumed by \`lambda.amazonaws.com\`; credentials are injected as environment variables into the execution environment.
- **ECS**: the **task execution role** lets the ECS agent pull images and write logs; the **task role** is what *your application code* uses. Keep them as two separate, least-privilege roles.
- **EKS**: **EKS Pod Identity** (or the older IRSA, IAM Roles for Service Accounts) maps a Kubernetes service account to a role.

The trust policy names the service as principal, e.g. \`"Service": "ec2.amazonaws.com"\`.`,
      code: {
        language: "json",
        filename: "lambda-trust-policy.json",
        code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "lambda.amazonaws.com" },
      "Action": "sts:AssumeRole",
      "Condition": { "StringEquals": { "aws:SourceAccount": "111122223333" } }
    }
  ]
}`,
      },
    },
    {
      title: "Cross-account roles and the confused deputy",
      body: `To let account B (\`444455556666\`) use a role in account A, account A's trust policy names account B (or a specific role in B) as principal, and account B's identity policy must allow \`sts:AssumeRole\` on the role ARN. **Both sides must agree.**

When the caller is a third-party SaaS that serves many customers, add an **ExternalId** condition: a secret-ish value unique to your relationship. Without it, another customer of the vendor could give the vendor *your* role ARN and trick the vendor into acting on your account: the **confused deputy** problem. For AWS services acting on your behalf, the equivalent guard is \`aws:SourceArn\` / \`aws:SourceAccount\`.`,
      code: {
        language: "json",
        filename: "vendor-trust-policy.json",
        code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::444455556666:root" },
      "Action": "sts:AssumeRole",
      "Condition": { "StringEquals": { "sts:ExternalId": "acme-7781-c2f9" } }
    }
  ]
}`,
      },
    },
    {
      title: "OIDC federation: deploying from GitHub Actions without keys",
      body: `An OIDC identity provider (GitHub Actions, GitLab, EKS, Google) issues a signed **JWT** describing the workload. You register the provider in IAM once, then create a role whose trust policy allows \`sts:AssumeRoleWithWebIdentity\` from that provider **with conditions on the token claims**. For GitHub the important claims are \`aud\` (must be \`sts.amazonaws.com\`) and \`sub\` (e.g. \`repo:acme/web:ref:refs/heads/main\` or \`repo:acme/web:environment:production\`).

The workflow requests a token (\`permissions: id-token: write\`), and the \`aws-actions/configure-aws-credentials\` action exchanges it for role credentials. **Always constrain \`sub\`**: a trust policy that only checks \`aud\` lets *any* GitHub repository in the world assume your role.`,
      code: {
        language: "yaml",
        filename: ".github/workflows/deploy.yml",
        code: `permissions:
  id-token: write   # allow the job to request an OIDC token
  contents: read
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v4
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::111122223333:role/github-deploy
          aws-region: eu-west-1
      - run: aws sts get-caller-identity`,
      },
    },
  ],

  syntax: {
    body: "Working with roles from the AWS CLI (non-runnable; output abbreviated):",
    code: {
      language: "bash",
      code: `# Who am I right now?
aws sts get-caller-identity
# { "UserId": "AROA...:alice", "Account": "111122223333",
#   "Arn": "arn:aws:sts::111122223333:assumed-role/AWSReservedSSO_Admin_abc/alice" }

# Create a role with a trust policy, then attach a permissions policy
aws iam create-role --role-name report-reader \\
  --assume-role-policy-document file://trust.json --max-session-duration 3600
aws iam attach-role-policy --role-name report-reader \\
  --policy-arn arn:aws:iam::aws:policy/AmazonS3ReadOnlyAccess

# Assume it explicitly (SDKs and CLI profiles usually do this for you)
aws sts assume-role --role-arn arn:aws:iam::111122223333:role/report-reader \\
  --role-session-name alice-reporting --duration-seconds 900

# ~/.aws/config profile that assumes a role in another account automatically
# [profile prod-readonly]
# source_profile = sso-dev
# role_arn = arn:aws:iam::444455556666:role/readonly`,
    },
  },

  examples: [
    {
      id: "sts-session",
      title: "What AssumeRole returns and how long it lasts",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function assumeRole(role, { sessionName, durationSeconds = 3600, now }) {
  if (durationSeconds < 900 || durationSeconds > role.maxSessionDuration) {
    return { error: "ValidationError: DurationSeconds must be between 900 and " + role.maxSessionDuration };
  }
  return {
    accessKeyId: "ASIA" + "EXAMPLE",
    assumedRoleArn: "arn:aws:sts::" + role.account + ":assumed-role/" + role.name + "/" + sessionName,
    expiresAt: new Date(now + durationSeconds * 1000).toISOString(),
  };
}

const role = { account: "111122223333", name: "deploy", maxSessionDuration: 3600 };
const t0 = Date.UTC(2026, 0, 1, 12, 0, 0);
console.log(assumeRole(role, { sessionName: "ci-run-42", now: t0 }));
console.log(assumeRole(role, { sessionName: "ci-run-43", durationSeconds: 43200, now: t0 }));`,
      expectedOutput: `{ accessKeyId: 'ASIAEXAMPLE', assumedRoleArn: 'arn:aws:sts::111122223333:assumed-role/deploy/ci-run-42', expiresAt: '2026-01-01T13:00:00.000Z' }
{ error: 'ValidationError: DurationSeconds must be between 900 and 3600' }`,
      explanation: "Temporary credentials start with `ASIA` (long-term keys start with `AKIA`) and carry a session token. The session name appears in the assumed-role ARN and in every CloudTrail event, so use something meaningful such as the CI run ID or the user's name. Asking for more than the role's MaxSessionDuration fails; raise the role setting (up to 12 hours) if you really need longer sessions.",
    },
    {
      id: "github-oidc-trust",
      title: "Evaluating a GitHub Actions OIDC trust policy",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// IAM StringLike supports * wildcards
function like(pattern, value) {
  const parts = pattern.split("*");
  if (parts.length === 1) return pattern === value;
  if (!value.startsWith(parts[0])) return false;
  let pos = parts[0].length;
  for (let i = 1; i < parts.length - 1; i++) {
    const idx = value.indexOf(parts[i], pos);
    if (idx === -1) return false;
    pos = idx + parts[i].length;
  }
  const last = parts[parts.length - 1];
  return value.length - last.length >= pos && value.endsWith(last);
}

const PROVIDER = "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com";

function canAssumeWithWebIdentity(policy, provider, claims) {
  if (policy.Principal.Federated !== provider) return "denied: wrong identity provider";
  for (const [key, expected] of Object.entries(policy.Condition.StringEquals || {})) {
    if (claims[key.split(":")[1]] !== expected) return "denied: " + key + " must equal " + expected;
  }
  for (const [key, pattern] of Object.entries(policy.Condition.StringLike || {})) {
    if (!like(pattern, claims[key.split(":")[1]] ?? "")) return "denied: " + key + " does not match " + pattern;
  }
  return "allowed";
}

const strict = {
  Principal: { Federated: PROVIDER },
  Condition: {
    StringEquals: { "token.actions.githubusercontent.com:aud": "sts.amazonaws.com" },
    StringLike: { "token.actions.githubusercontent.com:sub": "repo:acme/web:ref:refs/heads/main" },
  },
};

console.log(canAssumeWithWebIdentity(strict, PROVIDER, { aud: "sts.amazonaws.com", sub: "repo:acme/web:ref:refs/heads/main" }));
console.log(canAssumeWithWebIdentity(strict, PROVIDER, { aud: "sts.amazonaws.com", sub: "repo:acme/web:pull_request" }));
console.log(canAssumeWithWebIdentity(strict, PROVIDER, { aud: "https://github.com/evil", sub: "repo:acme/web:ref:refs/heads/main" }));

const loose = { ...strict, Condition: { ...strict.Condition, StringLike: { "token.actions.githubusercontent.com:sub": "repo:acme/*" } } };
console.log("loose policy:", canAssumeWithWebIdentity(loose, PROVIDER, { aud: "sts.amazonaws.com", sub: "repo:acme/sandbox:pull_request" }));`,
      expectedOutput: `allowed
denied: token.actions.githubusercontent.com:sub does not match repo:acme/web:ref:refs/heads/main
denied: token.actions.githubusercontent.com:aud must equal sts.amazonaws.com
loose policy: allowed`,
      explanation: "The `sub` claim encodes the repository and the trigger (branch, tag, environment or pull_request). A strict pattern lets only pushes to `main` of `acme/web` deploy; the loose `repo:acme/*` pattern lets a pull request in any repository of the organisation (including ones anyone in the org can create) assume the production role.",
    },
    {
      id: "credential-chain",
      title: "How the SDK finds credentials (default provider chain)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Simplified order used by the AWS SDK for JavaScript v3 in Node.js
const chain = [
  ["environment variables", (ctx) => ctx.env.AWS_ACCESS_KEY_ID],
  ["shared config / SSO profile", (ctx) => ctx.profile],
  ["web identity token (OIDC, EKS IRSA)", (ctx) => ctx.env.AWS_WEB_IDENTITY_TOKEN_FILE],
  ["container credentials (ECS task role, EKS Pod Identity)", (ctx) => ctx.env.AWS_CONTAINER_CREDENTIALS_FULL_URI || ctx.env.AWS_CONTAINER_CREDENTIALS_RELATIVE_URI],
  ["instance metadata (EC2 instance profile)", (ctx) => ctx.imds],
];

function resolveCredentials(ctx) {
  for (const [source, probe] of chain) if (probe(ctx)) return source;
  return "CredentialsProviderError: Could not load credentials from any providers";
}

console.log("laptop:   ", resolveCredentials({ env: {}, profile: "dev-sso" }));
console.log("ECS task: ", resolveCredentials({ env: { AWS_CONTAINER_CREDENTIALS_RELATIVE_URI: "/v2/credentials/abc" } }));
console.log("EC2 + env:", resolveCredentials({ env: { AWS_ACCESS_KEY_ID: "AKIAOLDKEY" }, imds: true }));
console.log("nothing:  ", resolveCredentials({ env: {} }));`,
      expectedOutput: `laptop:    shared config / SSO profile
ECS task:  container credentials (ECS task role, EKS Pod Identity)
EC2 + env: environment variables
nothing:   CredentialsProviderError: Could not load credentials from any providers`,
      explanation: "The first provider that yields credentials wins. That is why a stale `AWS_ACCESS_KEY_ID` left in an EC2 user data script silently overrides the instance profile role: the app runs with a long-term key and the wrong permissions. In production code, create clients without explicit credentials and let the chain pick up the platform-provided role.",
    },
    {
      id: "cross-account-sdk",
      title: "Real-world: assuming a cross-account role from Node.js",
      level: "real-world",
      language: "typescript",
      code: `import { S3Client, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { fromTemporaryCredentials } from "@aws-sdk/credential-providers";

// Runs in the security account; reads audit logs in a workload account.
const s3 = new S3Client({
  region: "eu-west-1",
  credentials: fromTemporaryCredentials({
    params: {
      RoleArn: "arn:aws:iam::444455556666:role/audit-log-reader",
      RoleSessionName: "nightly-audit",
      DurationSeconds: 900,
    },
  }),
});

const page = await s3.send(new ListObjectsV2Command({ Bucket: "workload-audit-logs", Prefix: "2026/12/" }));
console.log(page.KeyCount);`,
      explanation: "`fromTemporaryCredentials` uses the caller's own credentials (from the default chain) to call `AssumeRole`, caches the result and refreshes it before expiry. The workload account's role trusts the security account; the security account's role allows `sts:AssumeRole` on that ARN. This snippet needs real AWS access, so it is display-only.",
    },
  ],

  visualization: {
    id: "aws-architecture",
    caption: "Every arrow between components in the architecture is an API call made by some principal. Ask for each one: which role is the caller using, who is allowed to assume it (trust policy), and what can it do (permissions policy)?",
  },

  internals: `### What a session token contains

Temporary credentials consist of an access key ID (\`ASIA...\`), a secret key and an opaque **session token**. The session token is an encrypted blob that carries the role, the session name, the expiry, **session tags**, any **session policy** passed to AssumeRole and the source identity. AWS services decrypt it on every request, which is why a session's permissions can be narrowed (by a session policy) but never widened beyond the role.

### Where credentials are served from

- **EC2**: the IMDS endpoint \`169.254.169.254\` serves \`/latest/meta-data/iam/security-credentials/ROLE\`. With IMDSv2 the SDK first PUTs to obtain a session token with a hop limit, which blocks SSRF attacks that can only issue GETs.
- **ECS/EKS Pod Identity**: an agent exposes a local endpoint referenced by \`AWS_CONTAINER_CREDENTIALS_FULL_URI\` or \`..._RELATIVE_URI\`, authenticated with a token file.
- **Lambda**: credentials are placed in environment variables before your handler's init phase runs.

### Revocation

You cannot "delete" issued temporary credentials. To cut off active sessions, IAM's *Revoke active sessions* adds an inline deny policy with an \`aws:TokenIssueTime\` condition that rejects every session issued before now.

### Regional STS

STS has regional endpoints (\`sts.eu-west-1.amazonaws.com\`); current SDKs default to them, and tokens from regional endpoints work in all Regions.`,

  mistakes: [
    {
      title: "Creating IAM users with access keys for applications",
      explanation: "Access keys in environment variables, config files or CI secrets live forever and leak. Give EC2, Lambda and ECS workloads a role, and give CI systems OIDC federation.",
      wrong: { language: "bash", code: `# user data on an EC2 instance
export AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
export AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
node server.js` },
      right: { language: "bash", code: `# Attach an instance profile with the role "orders-api" when launching,
# then let the SDK's default credential chain fetch role credentials via IMDSv2.
node server.js` },
    },
    {
      title: "Putting permissions in the trust policy (or trust in the permissions policy)",
      explanation: "The trust policy only says who may call `sts:AssumeRole`. Writing `s3:GetObject` into it grants nothing, and attaching a policy with `sts:AssumeRole` to the role itself does not make it assumable by others.",
    },
    {
      title: "OIDC trust policy without a `sub` condition",
      explanation: "Checking only `aud = sts.amazonaws.com` trusts every repository on GitHub. Always pin `sub` to your organisation, repository and branch or environment.",
      wrong: { language: "json", code: `"Condition": { "StringEquals": { "token.actions.githubusercontent.com:aud": "sts.amazonaws.com" } }` },
      right: { language: "json", code: `"Condition": {
  "StringEquals": {
    "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
    "token.actions.githubusercontent.com:sub": "repo:acme/web:environment:production"
  }
}` },
    },
    {
      title: "Confusing the ECS task role with the task execution role",
      explanation: "Granting S3 access to the execution role does not help your code (it uses the task role), and granting ECR/logs access to the task role does not help the agent. Keep them separate and least-privilege.",
    },
  ],

  bestPractices: [
    "Protect the root user with MFA, delete its access keys and use it only for root-only tasks; in Organizations, centralise root access.",
    "Put human users in IAM Identity Center with permission sets and federate from your corporate identity provider.",
    "Use roles for every workload: instance profiles, Lambda execution roles, ECS task roles, EKS Pod Identity.",
    "Use OIDC federation for CI/CD and pin the `sub` claim to specific repositories and branches or environments.",
    "Require `sts:ExternalId` for third-party cross-account roles and `aws:SourceArn`/`aws:SourceAccount` for service principals.",
    "Use meaningful role session names (or `sts:SourceIdentity`) so CloudTrail shows who did what.",
    "Keep `MaxSessionDuration` as short as the workflow allows.",
  ],

  interview: [
    {
      question: "What is the difference between an IAM user and an IAM role?",
      answer: "A user is a permanent identity with long-term credentials (password, access keys) tied to one person or application. A role has no credentials of its own: trusted principals assume it through STS and receive temporary credentials that expire. Roles are preferred for workloads, federation and cross-account access because there is nothing long-lived to leak or rotate.",
      level: "beginner",
    },
    {
      question: "Account A wants to let a Lambda function in account B read a DynamoDB table in A. What needs to be configured?",
      answer: "In account A: a role with a permissions policy allowing the DynamoDB reads on that table, and a trust policy whose principal is the Lambda execution role ARN in B (or account B). In account B: the Lambda execution role's identity policy must allow `sts:AssumeRole` on the role ARN in A. The function calls AssumeRole (e.g. with `fromTemporaryCredentials`) and uses the returned credentials for DynamoDB. DynamoDB also supports resource-based policies, so an alternative is a table policy granting B's role directly.",
      level: "intermediate",
    },
    {
      question: "What is the confused deputy problem and how does AWS mitigate it?",
      answer: "A trusted intermediary (the deputy, e.g. a SaaS vendor) is tricked by one customer into using its privileges against another customer, for example by being handed someone else's role ARN. Mitigations: an `sts:ExternalId` condition in the trust policy with a value unique per customer that the vendor generates and stores, and for AWS service principals the `aws:SourceArn` and `aws:SourceAccount` condition keys.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "evaluate-trust-policy",
      title: "Decide whether a principal may assume a role",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`canAssume(trust, req)\` that evaluates a role **trust policy**.

- \`trust.Statement\` is an array of \`{ Effect, Principal, Action, Condition? }\`. \`Principal\` is \`{ AWS: string | string[] }\` or \`{ Service: string | string[] }\`. \`Action\` is a string or array.
- \`req\` is \`{ principal, principalType: "AWS" | "Service", action, context? }\`.
- A principal matches if the statement lists the same type and an equal value, \`"*"\`, or an account root ARN (\`arn:aws:iam::ACCOUNT:root\`) whose account (the 5th \`:\`-separated field) equals the caller's account.
- \`Condition\` may contain only \`StringEquals\`: every key must equal \`req.context[key]\`.
- Return \`false\` if any matching statement is a Deny, \`true\` if at least one matching Allow exists, otherwise \`false\`.`,
      requirements: ["Match principal type and value, including account root ARNs", "Match the action", "Check StringEquals conditions", "Explicit Deny wins"],
      input: `canAssume({ Statement: [{ Effect: "Allow", Principal: { Service: "ec2.amazonaws.com" }, Action: "sts:AssumeRole" }] }, { principal: "ec2.amazonaws.com", principalType: "Service", action: "sts:AssumeRole" })`,
      expectedOutput: "true",
      starter: `function canAssume(trust, req) {
  return true;
}
`,
      hints: [
        "Normalise strings to arrays with `[].concat(value)` so single values and lists are handled the same way.",
        "For root ARNs compare `p.split(\":\")[4]` with `req.principal.split(\":\")[4]`.",
        "Loop over statements: skip non-matching ones, return false immediately on a matching Deny, remember a matching Allow.",
      ],
      tests: [
        { description: "service principal allowed", call: `canAssume({ Statement: [{ Effect: "Allow", Principal: { Service: "ec2.amazonaws.com" }, Action: "sts:AssumeRole" }] }, { principal: "ec2.amazonaws.com", principalType: "Service", action: "sts:AssumeRole" })`, expected: true },
        { description: "other service not allowed", call: `canAssume({ Statement: [{ Effect: "Allow", Principal: { Service: "ec2.amazonaws.com" }, Action: "sts:AssumeRole" }] }, { principal: "lambda.amazonaws.com", principalType: "Service", action: "sts:AssumeRole" })`, expected: false },
        { description: "account root with matching ExternalId", call: `canAssume({ Statement: [{ Effect: "Allow", Principal: { AWS: "arn:aws:iam::444455556666:root" }, Action: "sts:AssumeRole", Condition: { StringEquals: { "sts:ExternalId": "acme-7781" } } }] }, { principal: "arn:aws:iam::444455556666:role/vendor-scanner", principalType: "AWS", action: "sts:AssumeRole", context: { "sts:ExternalId": "acme-7781" } })`, expected: true },
        { description: "missing ExternalId", call: `canAssume({ Statement: [{ Effect: "Allow", Principal: { AWS: "arn:aws:iam::444455556666:root" }, Action: "sts:AssumeRole", Condition: { StringEquals: { "sts:ExternalId": "acme-7781" } } }] }, { principal: "arn:aws:iam::444455556666:role/vendor-scanner", principalType: "AWS", action: "sts:AssumeRole" })`, expected: false },
        { description: "wrong action", call: `canAssume({ Statement: [{ Effect: "Allow", Principal: { AWS: "*" }, Action: ["sts:AssumeRole"] }] }, { principal: "arn:aws:iam::1:user/a", principalType: "AWS", action: "sts:AssumeRoleWithWebIdentity" })`, expected: false, hidden: true },
        { description: "explicit deny wins", call: `canAssume({ Statement: [{ Effect: "Allow", Principal: { AWS: "arn:aws:iam::111122223333:root" }, Action: "sts:AssumeRole" }, { Effect: "Deny", Principal: { AWS: ["arn:aws:iam::111122223333:user/intern"] }, Action: "sts:AssumeRole" }] }, { principal: "arn:aws:iam::111122223333:user/intern", principalType: "AWS", action: "sts:AssumeRole" })`, expected: false, hidden: true },
      ],
      solution: `function principalMatches(stmtPrincipal, req) {
  const values = [].concat(stmtPrincipal[req.principalType] || []);
  return values.some((p) =>
    p === "*" ||
    p === req.principal ||
    (p.endsWith(":root") && p.split(":")[4] === req.principal.split(":")[4])
  );
}

function conditionsMatch(condition = {}, context = {}) {
  return Object.entries(condition.StringEquals || {}).every(([key, value]) => context[key] === value);
}

function canAssume(trust, req) {
  let allowed = false;
  for (const s of trust.Statement) {
    if (![].concat(s.Action).includes(req.action)) continue;
    if (!principalMatches(s.Principal, req)) continue;
    if (!conditionsMatch(s.Condition, req.context)) continue;
    if (s.Effect === "Deny") return false;
    allowed = true;
  }
  return allowed;
}`,
      explanation: "A trust policy is a resource-based policy whose resource is the role itself. Naming an account root ARN trusts the whole account, which then delegates to its own IAM policies (the caller still needs `sts:AssumeRole` permission on their side). Conditions such as ExternalId narrow who can assume, and an explicit Deny always overrides any Allow.",
    },
    {
      kind: "self-check",
      id: "github-deploy-role",
      title: "Design a keyless GitHub Actions deploy role",
      difficulty: "medium",
      language: "json",
      prompt: "Write the trust policy and a permissions policy for a role `github-deploy` in account `111122223333` that the GitHub repository `acme/web` can assume **only** from jobs running in the `production` environment. The role must be able to upload to the `acme-web-assets` bucket and create CloudFront invalidations for distribution `E2EXAMPLE`, and nothing else. Also note the one-time setup the account needs.",
      requirements: ["OIDC provider registered once", "Trust policy using AssumeRoleWithWebIdentity", "aud and sub conditions", "Least-privilege permissions policy"],
      hints: [
        "The principal is the OIDC provider ARN: `arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com`.",
        "For environment-based jobs the sub claim looks like `repo:OWNER/REPO:environment:NAME`.",
      ],
      checklist: [
        "The IAM OIDC provider for `token.actions.githubusercontent.com` with audience `sts.amazonaws.com` is created once in the account",
        "Trust policy principal is `{ \"Federated\": <provider ARN> }` and action is `sts:AssumeRoleWithWebIdentity`",
        "Condition pins `aud` to `sts.amazonaws.com` and `sub` to `repo:acme/web:environment:production`",
        "Permissions allow `s3:PutObject` (and `s3:ListBucket`/`s3:DeleteObject` only if sync needs them) on the specific bucket ARNs",
        "Permissions allow `cloudfront:CreateInvalidation` only on `arn:aws:cloudfront::111122223333:distribution/E2EXAMPLE`",
        "No wildcards on actions such as `s3:*` and no `Resource: \"*\"` for S3",
      ],
      solution: `// Trust policy
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:acme/web:environment:production"
      }
    }
  }]
}

// Permissions policy
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": ["s3:ListBucket"], "Resource": "arn:aws:s3:::acme-web-assets" },
    { "Effect": "Allow", "Action": ["s3:PutObject", "s3:DeleteObject"], "Resource": "arn:aws:s3:::acme-web-assets/*" },
    { "Effect": "Allow", "Action": "cloudfront:CreateInvalidation", "Resource": "arn:aws:cloudfront::111122223333:distribution/E2EXAMPLE" }
  ]
}`,
      explanation: "The OIDC token proves which repository and environment the job runs in; pinning `sub` to the production environment means only jobs that passed GitHub's environment protection rules (required reviewers, branch restrictions) can deploy. The permissions policy names exact resources so a compromised workflow can only touch the website assets.",
    },
  ],

  quiz: [
    {
      id: "q-akia-asia",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "An access key ID starting with `ASIA` indicates…",
      options: ["A long-term IAM user key", "Temporary credentials issued by STS", "A root user key", "A key for the Asia Pacific Regions"],
      answer: 1,
      optionNotes: ["Long-term keys start with `AKIA`.", null, "Root keys are also `AKIA` (and should not exist).", "Key prefixes have nothing to do with Regions."],
      explanation: "`ASIA` keys are temporary and must be used together with a session token.",
    },
    {
      id: "q-trust-vs-permissions",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which policy controls **who can assume** a role?",
      options: ["The role's permissions policy", "The role's trust policy", "A service control policy", "The permission boundary"],
      answer: 1,
      explanation: "The trust policy is the role's resource-based policy for `sts:AssumeRole*`. Permissions policies control what the role can do once assumed.",
    },
    {
      id: "q-ecs-roles",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your ECS Fargate app gets `AccessDenied` calling `s3:GetObject`, even though you added S3 read access to the **task execution role**. What is wrong?",
      options: ["Fargate cannot access S3", "Application code uses the task role, not the task execution role", "You must restart the cluster", "S3 requires access keys from containers"],
      answer: 1,
      explanation: "The execution role is used by the ECS agent (pull images, push logs, fetch secrets for injection). The application's SDK calls use the task role.",
    },
    {
      id: "q-oidc-sub",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "A GitHub OIDC trust policy that only checks `token.actions.githubusercontent.com:aud = sts.amazonaws.com` is safe because only your repositories can mint tokens for your AWS account.",
      answer: false,
      explanation: "Every GitHub Actions token has that audience when requested for AWS. Without a `sub` condition, any repository on GitHub can assume the role.",
    },
    {
      id: "q-humans",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which are recommended ways for engineers to access 30 AWS accounts? (Select all that apply)",
      options: ["IAM Identity Center with permission sets, federated from the corporate IdP", "One IAM user per engineer per account with access keys", "`aws sso login` for short-lived CLI credentials", "Sharing the root user credentials in a password manager"],
      answers: [0, 2],
      explanation: "Identity Center centralises human access and issues temporary role sessions to every account; per-account users and shared root credentials do not scale and are insecure.",
    },
    {
      id: "q-confused-deputy",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which STS condition key should a trust policy for a third-party SaaS vendor require to prevent the confused deputy problem?",
      accepted: ["sts:ExternalId", "ExternalId", "sts:externalid"],
      explanation: "The vendor supplies a unique ExternalId per customer and passes it on AssumeRole; your trust policy requires it with StringEquals.",
    },
  ],

  recap: [
    "Root user: MFA, no access keys, root-only tasks only.",
    "Humans federate through IAM Identity Center; workloads assume roles; avoid IAM users with access keys.",
    "A role has a trust policy (who may assume it) and permissions policies (what it can do); STS issues temporary credentials for 15 min to 12 h.",
    "EC2 uses instance profiles, Lambda an execution role, ECS a task role (plus an execution role for the agent), EKS Pod Identity or IRSA.",
    "Cross-account access needs both sides to agree; use ExternalId for vendors and pin the `sub` claim for OIDC federation.",
  ],

  flashcards: [
    { id: "fc-role", kind: "definition", front: "What is an IAM role?", back: "An identity with permissions but no long-term credentials. Trusted principals assume it through STS and get temporary credentials." },
    { id: "fc-trust", kind: "concept", front: "Trust policy vs permissions policy", back: "Trust policy: who may assume the role (resource-based, on the role). Permissions policy: what the role may do once assumed." },
    { id: "fc-duration", kind: "syntax", front: "AssumeRole DurationSeconds range", back: "900 seconds up to the role's MaxSessionDuration (default 1 hour, max 12 hours). Role chaining is limited to 1 hour." },
    { id: "fc-oidc", kind: "mistake", front: "Most dangerous GitHub OIDC trust policy mistake", back: "Not constraining the `sub` claim, which lets any GitHub repository assume the role." },
    { id: "fc-task-role", kind: "interview", front: "ECS task role vs task execution role", back: "Task role: used by your application code. Execution role: used by the ECS agent to pull images, write logs and fetch injected secrets." },
  ],

  references: [
    { label: "IAM identities (users, groups, roles)", url: "https://docs.aws.amazon.com/IAM/latest/UserGuide/id.html" },
    { label: "IAM roles", url: "https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html" },
    { label: "AWS STS AssumeRole API", url: "https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html" },
    { label: "The confused deputy problem", url: "https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html" },
    { label: "Configuring OpenID Connect in AWS (GitHub Docs)", url: "https://docs.github.com/en/actions/security-for-github-actions/security-hardening-your-deployments/configuring-openid-connect-in-amazon-web-services" },
    { label: "What is IAM Identity Center?", url: "https://docs.aws.amazon.com/singlesignon/latest/userguide/what-is.html" },
  ],
};

export default iamIdentitiesAndRoles;
