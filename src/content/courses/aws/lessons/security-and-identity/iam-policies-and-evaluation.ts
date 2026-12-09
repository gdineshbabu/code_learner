import type { Lesson } from "@/types/content";

const iamPoliciesAndEvaluation: Lesson = {
  slug: "iam-policies-and-evaluation",
  title: "IAM Policies: Anatomy, Policy Types and the Evaluation Logic",
  level: "intermediate",
  minutes: 50,
  summary: "Read and write IAM policy JSON, understand identity-based, resource-based, SCP, permission boundary and session policies, predict allow/deny decisions with the evaluation logic, and apply least privilege with IAM Access Analyzer.",
  objectives: [
    "Read every element of a policy statement: Effect, Action, Resource, Principal and Condition",
    "Compare identity-based and resource-based policies, and AWS managed, customer managed and inline policies",
    "Predict the result of a request using the policy evaluation logic, including explicit deny, SCPs, permission boundaries and session policies",
    "Use condition keys and tag-based (ABAC) policies to scope access",
    "Apply least privilege with IAM Access Analyzer and last-accessed data",
  ],
  keyConcepts: ["Policy statement", "Effect / Action / Resource / Condition", "Identity-based policy", "Resource-based policy", "Managed vs inline", "Implicit vs explicit deny", "Service control policy (SCP)", "Permissions boundary", "Session policy", "ABAC", "Least privilege", "IAM Access Analyzer"],

  what: `An **IAM policy** is a JSON document that grants or denies permissions. Each policy contains one or more **statements**; each statement says that an **Effect** (\`Allow\` or \`Deny\`) applies to some **Actions** (API operations such as \`s3:GetObject\`) on some **Resources** (ARNs), optionally only when a **Condition** holds. Resource-based policies add a **Principal** saying who the statement applies to.

Policies are attached in different places and play different roles: **identity-based policies** (on users, groups, roles), **resource-based policies** (on S3 buckets, KMS keys, SQS queues, Lambda functions, role trust policies…), **service control policies** (on AWS Organizations accounts/OUs), **permissions boundaries** (a ceiling on a user or role) and **session policies** (passed when assuming a role). AWS combines all applicable policies for every single API request using a fixed **evaluation logic**.`,

  why: `Almost every "AccessDenied" you will debug, and almost every cloud security incident caused by over-permissive access, comes down to policies. Teams that grant \`"Action": "*"\` to get unblocked end up with roles that can delete production databases or exfiltrate every bucket when compromised.

Understanding the evaluation logic lets you:

- Diagnose denials quickly (is it an SCP? a boundary? a missing resource-policy grant in another account?).
- Delegate safely: let developers create roles for their Lambdas without letting them escalate privileges (permissions boundaries).
- Enforce organisation-wide guardrails that no account admin can bypass (SCPs: "never leave the EU Regions", "never disable CloudTrail").
- Implement least privilege: grant only what a workload actually uses.`,

  how: `### Default deny

Every request starts as an **implicit deny**. Only an applicable \`Allow\` can change that, and any applicable **explicit \`Deny\`** overrides every Allow.

### Evaluation order (single account)

1. **Explicit deny check**: if any statement in *any* applicable policy (SCP, resource-based, identity-based, boundary, session) denies the request, the result is **Deny**.
2. **SCPs / RCPs**: if the account is in an Organization, SCPs (and resource control policies) must allow the action, or the result is an implicit deny.
3. **Resource-based policy**: an Allow here can grant access within the same account even without an identity policy allow (for IAM users and for role ARNs; role *sessions* are still limited by boundaries and session policies).
4. **Identity-based policies** must allow the action.
5. **Permissions boundary** (if set) must also allow it.
6. **Session policy** (if passed) must also allow it.

The effective permissions are the **intersection** of identity policy, boundary, SCP and session policy (plus whatever the resource policy grants).

### Cross-account

When the principal and the resource are in **different accounts**, *both* sides must allow: the caller's identity policy in account A **and** the resource-based policy (or a role trust policy) in account B.`,

  subtopics: [
    {
      title: "Policy anatomy",
      body: `\`Version\` should always be \`"2012-10-17"\` (the older version does not support policy variables). \`Sid\` is an optional label. \`Action\` and \`Resource\` accept \`*\` (any characters, including \`/\` and \`:\`) and \`?\` (one character) wildcards. \`NotAction\` / \`NotResource\` invert the match and are mostly useful in Deny statements. Action names are case-insensitive; resource ARNs are case-sensitive.

Note the classic S3 trap: \`ListBucket\` applies to the **bucket** ARN (\`arn:aws:s3:::reports\`) while \`GetObject\` applies to **object** ARNs (\`arn:aws:s3:::reports/*\`).`,
      code: {
        language: "json",
        filename: "reports-reader.json",
        code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ListOnlyTheReportsPrefix",
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::acme-reports",
      "Condition": { "StringLike": { "s3:prefix": ["finance/*"] } }
    },
    {
      "Sid": "ReadFinanceReports",
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:GetObjectVersion"],
      "Resource": "arn:aws:s3:::acme-reports/finance/*"
    }
  ]
}`,
      },
    },
    {
      title: "Identity-based vs resource-based; managed vs inline",
      body: `**Identity-based** policies attach to a user, group or role and have no \`Principal\` (the principal is whoever they are attached to). They come in three flavours:

- **AWS managed** (e.g. \`ReadOnlyAccess\`, \`AmazonS3ReadOnlyAccess\`): maintained by AWS, broad, updated over time. Good for getting started and job functions.
- **Customer managed**: your own reusable, versioned policies (up to 5 versions). The default choice for least privilege.
- **Inline**: embedded in a single identity, deleted with it. Use for strict one-to-one relationships.

**Resource-based** policies attach to a resource and *must* name a \`Principal\`. They are the main way to grant **cross-account** access without role assumption (S3 buckets, KMS keys, SQS, SNS, Lambda, Secrets Manager, ECR, DynamoDB tables).`,
    },
    {
      title: "Conditions and global condition keys",
      body: `Conditions compare **context keys** from the request with values. All condition operators in a statement must be true (AND); multiple values for one key are OR'ed. Useful global keys: \`aws:SourceIp\`, \`aws:SourceVpce\`, \`aws:RequestedRegion\`, \`aws:MultiFactorAuthPresent\`, \`aws:PrincipalOrgID\`, \`aws:SecureTransport\`, \`aws:PrincipalTag/...\`, \`aws:ResourceTag/...\`.

Missing keys matter: a normal operator on a missing key is false, a negated one (\`StringNotEquals\`) is true, and the \`...IfExists\` suffix makes a missing key evaluate to true. For example \`aws:MultiFactorAuthPresent\` is absent for requests signed with long-term access keys, so deny-without-MFA policies use \`BoolIfExists\`.`,
    },
    {
      title: "ABAC: attribute-based access control with tags",
      body: `Instead of writing one policy per team and resource, **ABAC** compares tags on the principal with tags on the resource using policy variables. One policy then scales to any number of teams: a role tagged \`team=payments\` can only manage instances tagged \`team=payments\`. Protect the tags themselves (deny \`ec2:CreateTags\` / \`DeleteTags\` on the \`team\` key for non-admins), or users can retag resources to gain access.`,
      code: {
        language: "json",
        filename: "abac-ec2.json",
        code: `{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["ec2:StartInstances", "ec2:StopInstances", "ec2:RebootInstances"],
    "Resource": "arn:aws:ec2:*:*:instance/*",
    "Condition": {
      "StringEquals": { "aws:ResourceTag/team": "\${aws:PrincipalTag/team}" }
    }
  }]
}`,
      },
    },
    {
      title: "Guardrails: SCPs, permissions boundaries and session policies",
      body: `These policy types **never grant** anything; they only cap what other policies can grant.

- **SCPs** (AWS Organizations) apply to every principal in member accounts, *including the account root user*, but not to the management account or to service-linked roles. Typical uses: deny leaving approved Regions, deny disabling CloudTrail/GuardDuty, deny leaving the organization.
- **Resource control policies (RCPs)** are the resource-side counterpart, capping what resource-based policies in member accounts can allow (e.g. "no principal outside our org may access our S3 buckets").
- A **permissions boundary** is a managed policy attached to a user or role as a maximum. The classic use is *safe delegation*: developers may create roles only if they attach the \`dev-boundary\` to them, so they cannot create a role more powerful than allowed.
- A **session policy** is passed with \`AssumeRole\` (\`Policy\` / \`PolicyArns\`) to narrow one session, e.g. a broker that vends per-tenant credentials restricted to \`tenant-42/*\`.`,
      code: {
        language: "json",
        filename: "scp-approved-regions.json",
        code: `{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "DenyOutsideEU",
    "Effect": "Deny",
    "NotAction": ["iam:*", "organizations:*", "sts:*", "support:*", "cloudfront:*", "route53:*", "budgets:*"],
    "Resource": "*",
    "Condition": { "StringNotEquals": { "aws:RequestedRegion": ["eu-west-1", "eu-central-1"] } }
  }]
}`,
      },
    },
    {
      title: "Least privilege with IAM Access Analyzer",
      body: `Writing least-privilege policies by hand is hard; AWS gives you tools:

- **Policy validation** flags errors, security warnings (e.g. \`iam:PassRole\` with \`*\`) and suggestions while you author policies.
- **Policy generation** builds a policy from the actions a role actually called, based on CloudTrail history.
- **External access findings** list resources (buckets, KMS keys, roles, queues…) shared outside your account or organization.
- **Unused access findings** report unused roles, access keys, passwords and unused permissions.
- **Custom policy checks** (\`check-no-new-access\`, \`check-access-not-granted\`) can gate CI pipelines so a pull request cannot widen access unnoticed.

IAM also shows **last accessed** information per service (and per action for some services) to help you remove what is not used.`,
    },
  ],

  syntax: {
    body: "Inspecting and testing policies from the CLI (non-runnable; output abbreviated):",
    code: {
      language: "bash",
      code: `# Simulate a request against a principal's policies (identity + boundary + SCP-free view)
aws iam simulate-principal-policy \\
  --policy-source-arn arn:aws:iam::111122223333:role/reports-reader \\
  --action-names s3:GetObject s3:PutObject \\
  --resource-arns arn:aws:s3:::acme-reports/finance/q1.csv
# EvalActionName: s3:GetObject  EvalDecision: allowed
# EvalActionName: s3:PutObject  EvalDecision: implicitDeny

# Validate a policy before attaching it
aws accessanalyzer validate-policy --policy-type IDENTITY_POLICY \\
  --policy-document file://reports-reader.json

# Fail CI if a new policy version grants more than the old one
aws accessanalyzer check-no-new-access --policy-type IDENTITY_POLICY \\
  --existing-policy-document file://old.json --new-policy-document file://new.json
# { "result": "FAIL", "message": "The modified permissions grant new access compared to your existing policy." }`,
    },
  },

  examples: [
    {
      id: "wildcards",
      title: "How Action and Resource wildcards match",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// * matches any sequence (including "/" and ":"), ? matches exactly one character
function wildcardMatch(pattern, value) {
  let p = 0, v = 0, star = -1, mark = 0;
  while (v < value.length) {
    if (p < pattern.length && (pattern[p] === "?" || pattern[p] === value[v])) { p++; v++; }
    else if (p < pattern.length && pattern[p] === "*") { star = p++; mark = v; }
    else if (star !== -1) { p = star + 1; v = ++mark; }
    else return false;
  }
  while (p < pattern.length && pattern[p] === "*") p++;
  return p === pattern.length;
}

const cases = [
  ["action", "s3:Get*", "s3:GetObject"],
  ["action", "s3:Get*", "s3:PutObject"],
  ["action", "S3:getobject", "s3:GetObject"],
  ["resource", "arn:aws:s3:::acme-reports/*", "arn:aws:s3:::acme-reports"],
  ["resource", "arn:aws:s3:::acme-reports/*", "arn:aws:s3:::acme-reports/2026/q1.csv"],
  ["resource", "arn:aws:dynamodb:*:*:table/orders-??", "arn:aws:dynamodb:eu-west-1:111122223333:table/orders-eu"],
];

for (const [kind, pattern, value] of cases) {
  // Actions are case-insensitive, ARNs are case-sensitive
  const ok = kind === "action"
    ? wildcardMatch(pattern.toLowerCase(), value.toLowerCase())
    : wildcardMatch(pattern, value);
  console.log(kind + ":", pattern, "~", value, "=>", ok);
}`,
      expectedOutput: `action: s3:Get* ~ s3:GetObject => true
action: s3:Get* ~ s3:PutObject => false
action: S3:getobject ~ s3:GetObject => true
resource: arn:aws:s3:::acme-reports/* ~ arn:aws:s3:::acme-reports => false
resource: arn:aws:s3:::acme-reports/* ~ arn:aws:s3:::acme-reports/2026/q1.csv => true
resource: arn:aws:dynamodb:*:*:table/orders-?? ~ arn:aws:dynamodb:eu-west-1:111122223333:table/orders-eu => true`,
      explanation: "`bucket/*` does not match the bucket ARN itself, which is why `s3:ListBucket` needs a separate statement with the bare bucket ARN. Wildcards also cross `/`, so `acme-reports/*` covers every \"subfolder\".",
    },
    {
      id: "conditions-and-deny",
      title: "Explicit deny and conditions in one identity policy",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function wildcardMatch(pattern, value) {
  let p = 0, v = 0, star = -1, mark = 0;
  while (v < value.length) {
    if (p < pattern.length && (pattern[p] === "?" || pattern[p] === value[v])) { p++; v++; }
    else if (p < pattern.length && pattern[p] === "*") { star = p++; mark = v; }
    else if (star !== -1) { p = star + 1; v = ++mark; }
    else return false;
  }
  while (p < pattern.length && pattern[p] === "*") p++;
  return p === pattern.length;
}
const list = (x) => [].concat(x);

function conditionMatches(condition = {}, ctx) {
  return Object.entries(condition).every(([op, pairs]) =>
    Object.entries(pairs).every(([key, expected]) => {
      const actual = ctx[key];
      const values = list(expected);
      const ifExists = op.endsWith("IfExists");
      const base = ifExists ? op.slice(0, -8) : op;
      if (actual === undefined) return ifExists || base.includes("Not");
      if (base === "StringEquals") return values.includes(actual);
      if (base === "StringNotEquals") return !values.includes(actual);
      if (base === "StringLike") return values.some((v) => wildcardMatch(v, actual));
      if (base === "Bool") return values.includes(String(actual));
      return false;
    })
  );
}

function statementMatches(s, req) {
  return list(s.Action).some((a) => wildcardMatch(a.toLowerCase(), req.action.toLowerCase())) &&
    list(s.Resource).some((r) => wildcardMatch(r, req.resource)) &&
    conditionMatches(s.Condition, req.context);
}

function evaluate(policy, req) {
  const matching = policy.Statement.filter((s) => statementMatches(s, req));
  if (matching.some((s) => s.Effect === "Deny")) return "ExplicitDeny";
  return matching.some((s) => s.Effect === "Allow") ? "Allow" : "ImplicitDeny";
}

const policy = { Statement: [
  { Effect: "Allow", Action: ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"], Resource: "arn:aws:s3:::acme-reports/*" },
  { Effect: "Deny", Action: "*", Resource: "*",
    Condition: { StringNotEquals: { "aws:RequestedRegion": ["eu-west-1", "eu-central-1"] } } },
  { Effect: "Deny", Action: "s3:DeleteObject", Resource: "*",
    Condition: { BoolIfExists: { "aws:MultiFactorAuthPresent": "false" } } },
] };

const obj = "arn:aws:s3:::acme-reports/q1.csv";
console.log("get, eu-west-1:      ", evaluate(policy, { action: "s3:GetObject", resource: obj, context: { "aws:RequestedRegion": "eu-west-1" } }));
console.log("get, us-east-1:      ", evaluate(policy, { action: "s3:GetObject", resource: obj, context: { "aws:RequestedRegion": "us-east-1" } }));
console.log("delete, no MFA:      ", evaluate(policy, { action: "s3:DeleteObject", resource: obj, context: { "aws:RequestedRegion": "eu-west-1", "aws:MultiFactorAuthPresent": false } }));
console.log("delete, access key:  ", evaluate(policy, { action: "s3:DeleteObject", resource: obj, context: { "aws:RequestedRegion": "eu-west-1" } }));
console.log("delete, with MFA:    ", evaluate(policy, { action: "s3:DeleteObject", resource: obj, context: { "aws:RequestedRegion": "eu-west-1", "aws:MultiFactorAuthPresent": true } }));
console.log("list bucket:         ", evaluate(policy, { action: "s3:ListBucket", resource: "arn:aws:s3:::acme-reports", context: { "aws:RequestedRegion": "eu-west-1" } }));`,
      expectedOutput: `get, eu-west-1:       Allow
get, us-east-1:       ExplicitDeny
delete, no MFA:       ExplicitDeny
delete, access key:   ExplicitDeny
delete, with MFA:     Allow
list bucket:          ImplicitDeny`,
      explanation: "The Region deny overrides the Allow regardless of order: statement order never matters in IAM. Requests signed with long-term access keys carry no `aws:MultiFactorAuthPresent` key at all; `BoolIfExists` treats the missing key as a match so those deletes are denied too (a plain `Bool` would let them through). `ListBucket` is an implicit deny because nothing allows it on the bucket ARN.",
    },
    {
      id: "full-evaluation",
      title: "Combining SCPs, resource policies, boundaries and session policies",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function wildcardMatch(pattern, value) {
  let p = 0, v = 0, star = -1, mark = 0;
  while (v < value.length) {
    if (p < pattern.length && (pattern[p] === "?" || pattern[p] === value[v])) { p++; v++; }
    else if (p < pattern.length && pattern[p] === "*") { star = p++; mark = v; }
    else if (star !== -1) { p = star + 1; v = ++mark; }
    else return false;
  }
  while (p < pattern.length && pattern[p] === "*") p++;
  return p === pattern.length;
}
const list = (x) => [].concat(x);
const matches = (s, req) =>
  list(s.Action).some((a) => wildcardMatch(a.toLowerCase(), req.action.toLowerCase())) &&
  list(s.Resource).some((r) => wildcardMatch(r, req.resource));
const has = (statements, effect, req) => statements.some((s) => s.Effect === effect && matches(s, req));

function authorize(req, p) {
  const all = [p.scp, p.resource, p.identity, p.boundary, p.session].filter(Boolean).flat();
  if (has(all, "Deny", req)) return "ExplicitDeny";
  if (p.scp && !has(p.scp, "Allow", req)) return "ImplicitDeny (SCP)";
  if (p.resource && has(p.resource, "Allow", req)) return "Allow (resource-based policy)";
  if (!has(p.identity, "Allow", req)) return "ImplicitDeny (no identity allow)";
  if (p.boundary && !has(p.boundary, "Allow", req)) return "ImplicitDeny (permissions boundary)";
  if (p.session && !has(p.session, "Allow", req)) return "ImplicitDeny (session policy)";
  return "Allow";
}

const policies = {
  scp: [{ Effect: "Allow", Action: "*", Resource: "*" }, { Effect: "Deny", Action: "iam:CreateUser", Resource: "*" }],
  identity: [{ Effect: "Allow", Action: ["s3:*", "iam:CreateUser"], Resource: "*" }],
  boundary: [{ Effect: "Allow", Action: "s3:Get*", Resource: "*" }],
  resource: [{ Effect: "Allow", Action: "s3:PutObject", Resource: "arn:aws:s3:::shared-drop/*" }],
};

console.log("1", authorize({ action: "s3:GetObject", resource: "arn:aws:s3:::acme-reports/q1.csv" }, policies));
console.log("2", authorize({ action: "s3:PutObject", resource: "arn:aws:s3:::acme-reports/q1.csv" }, policies));
console.log("3", authorize({ action: "iam:CreateUser", resource: "arn:aws:iam::111122223333:user/bob" }, policies));
console.log("4", authorize({ action: "s3:PutObject", resource: "arn:aws:s3:::shared-drop/in.csv" }, policies));
const narrowed = { ...policies, session: [{ Effect: "Allow", Action: "s3:GetObject", Resource: "arn:aws:s3:::acme-reports/public/*" }] };
console.log("5", authorize({ action: "s3:GetObject", resource: "arn:aws:s3:::acme-reports/q1.csv" }, narrowed));`,
      expectedOutput: `1 Allow
2 ImplicitDeny (permissions boundary)
3 ExplicitDeny
4 Allow (resource-based policy)
5 ImplicitDeny (session policy)`,
      explanation: "Effective permissions are the intersection of identity policy, boundary, SCP and session policy. The identity policy says `s3:*`, but the boundary caps it at `s3:Get*` (2). The SCP's explicit deny beats the identity allow even for admins (3). A same-account resource-based policy can grant on its own (4; simplified here, see the How section for role-session nuances). The session policy narrows one session further (5).",
    },
    {
      id: "access-analyzer-ci",
      title: "Real-world: blocking privilege creep in CI",
      level: "real-world",
      language: "bash",
      code: `#!/usr/bin/env bash
# Run in the pull-request pipeline before deploying IAM changes.
set -euo pipefail

# 1. Lint the new policy
aws accessanalyzer validate-policy --policy-type IDENTITY_POLICY \\
  --policy-document file://policies/orders-api.json \\
  --query 'findings[?findingType==\`ERROR\` || findingType==\`SECURITY_WARNING\`]' --output json > findings.json
test "$(jq length findings.json)" -eq 0 || { cat findings.json; exit 1; }

# 2. Never allow these sensitive actions, whatever the policy says
aws accessanalyzer check-access-not-granted --policy-type IDENTITY_POLICY \\
  --policy-document file://policies/orders-api.json \\
  --access '[{"actions":["iam:PassRole","kms:ScheduleKeyDeletion","s3:DeleteBucket"]}]' \\
  --query result --output text | grep -q PASS

# 3. Require a security review if access grows compared to main
git show origin/main:policies/orders-api.json > old.json
aws accessanalyzer check-no-new-access --policy-type IDENTITY_POLICY \\
  --existing-policy-document file://old.json --new-policy-document file://policies/orders-api.json \\
  --query result --output text | grep -q PASS || echo "::warning::policy grants new access, needs security review"`,
      explanation: "Access Analyzer's custom policy checks use automated reasoning (formal methods), not pattern matching, so they catch wildcards that indirectly grant a sensitive action. Running them in CI turns least privilege from a periodic audit into a merge gate. This script calls real AWS APIs, so it is display-only.",
    },
  ],

  visualization: {
    id: "aws-architecture",
    caption: "Pick any arrow in the architecture (for example the app tier reading from S3 or DynamoDB) and list every policy that is evaluated for that call: the SCP of the account, the role's identity policies and boundary, and the resource's own policy.",
  },

  internals: `### Building the request context

Before evaluation, AWS assembles a **request context**: the principal (and its tags, account, org ID), the action, the resource ARN (and its tags), and environment data such as source IP, VPC endpoint, Region, time, TLS and MFA status. Every condition key you write is looked up in this context.

### Where evaluation happens

Authorisation is performed by each service's front end using a shared, distributed authorisation engine. Policies are cached close to the service endpoints, which is why IAM is **eventually consistent**: a newly attached policy can take a few seconds to take effect globally. Production automation that creates a role and immediately uses it should retry on AccessDenied for a short period.

### Size limits that shape design

Managed policies are limited to 6,144 characters, inline policies for roles to 10,240 characters combined, a role can have 10 managed policies by default (raisable to 20), and SCPs are limited to 5,120 characters. Hitting these limits usually signals you should use wildcards on well-named resource prefixes, ABAC tags, or split responsibilities across roles.

### Formal verification

Access Analyzer and S3 Block Public Access use **Zelkova**, an AWS automated-reasoning engine that translates policies into logical formulas and asks an SMT solver questions such as "can any principal outside this account read this bucket?". This is how it can prove properties for *all* possible requests rather than testing a few.`,

  mistakes: [
    {
      title: "Granting `*` to get unblocked",
      explanation: "`Action: \"*\", Resource: \"*\"` turns a compromised Lambda into account takeover. Start from the specific actions and ARNs the workload needs, then use Access Analyzer policy generation and last-accessed data to refine.",
      wrong: { language: "json", code: `{ "Effect": "Allow", "Action": "*", "Resource": "*" }` },
      right: { language: "json", code: `{
  "Effect": "Allow",
  "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:Query"],
  "Resource": "arn:aws:dynamodb:eu-west-1:111122223333:table/orders"
}` },
    },
    {
      title: "Using the object ARN for ListBucket",
      explanation: "`s3:ListBucket` is a bucket-level action. Granting it on `bucket/*` silently matches nothing, and the request is implicitly denied.",
      wrong: { language: "json", code: `{ "Effect": "Allow", "Action": ["s3:ListBucket", "s3:GetObject"], "Resource": "arn:aws:s3:::acme-reports/*" }` },
      right: { language: "json", code: `{ "Effect": "Allow", "Action": "s3:ListBucket", "Resource": "arn:aws:s3:::acme-reports" },
{ "Effect": "Allow", "Action": "s3:GetObject", "Resource": "arn:aws:s3:::acme-reports/*" }` },
    },
    {
      title: "`iam:PassRole` on `*`",
      explanation: "PassRole lets a principal hand a role to a service (EC2, Lambda, ECS). With `Resource: \"*\"`, a developer can launch a Lambda with the admin role and escalate privileges. Scope PassRole to specific role ARNs and add `iam:PassedToService`.",
    },
    {
      title: "Expecting an Allow to beat a Deny",
      explanation: "Statement order and policy type order are irrelevant: one matching explicit Deny anywhere (including an SCP you cannot see from the member account) wins. When debugging, check SCPs, boundaries and resource policies, not only the role's own policy.",
    },
    {
      title: "Using `Bool` instead of `BoolIfExists` for MFA conditions",
      explanation: "Requests made with long-term access keys have no `aws:MultiFactorAuthPresent` key, so `\"Bool\": {\"aws:MultiFactorAuthPresent\": \"false\"}` does not match and the deny is skipped. Use `BoolIfExists`.",
    },
  ],

  bestPractices: [
    "Grant least privilege: specific actions on specific resource ARNs, narrowed further with conditions.",
    "Prefer customer managed policies for reuse; use AWS managed job-function policies only as a starting point.",
    "Use SCPs for organisation-wide guardrails (Regions, protecting CloudTrail and security services) and RCPs to keep data inside the organization.",
    "Use permissions boundaries to let developers create roles safely, and scope `iam:PassRole` to exact role ARNs.",
    "Adopt ABAC with protected tags when many teams share similar access patterns.",
    "Run Access Analyzer validation and custom policy checks in CI; review external and unused access findings regularly.",
    "Debug denials with the CloudTrail error message (it names the policy type that denied, e.g. \"with an explicit deny in a service control policy\") and the IAM policy simulator.",
  ],

  interview: [
    {
      question: "Walk through how AWS decides whether a request is allowed.",
      answer: "Start from implicit deny. Collect all applicable policies. If any explicit Deny matches in any of them (SCP/RCP, resource-based, identity-based, permissions boundary, session policy), deny. Otherwise, SCPs must allow it (if in an Organization). A resource-based policy Allow in the same account can grant access; otherwise identity-based policies must allow it, and if present, the permissions boundary and session policy must allow it too. Cross-account requests need an allow on both sides: the caller's identity policy and the resource's policy.",
      level: "intermediate",
    },
    {
      question: "What is the difference between an SCP and a permissions boundary?",
      answer: "Both are guardrails that never grant permissions. An SCP is set in AWS Organizations and applies to every principal in an account or OU, including the root user of member accounts. A permissions boundary is attached to an individual user or role inside an account and sets the maximum permissions of that identity; it is typically used to delegate role creation safely.",
      level: "intermediate",
    },
    {
      question: "How would you let developers create IAM roles for their Lambda functions without allowing privilege escalation?",
      answer: "Grant `iam:CreateRole`/`iam:PutRolePolicy`/`iam:AttachRolePolicy` only with a condition `iam:PermissionsBoundary` equal to a `dev-boundary` policy ARN, deny removing or changing that boundary, restrict role names to a prefix (e.g. `role/app-*`), and scope `iam:PassRole` to that prefix with `iam:PassedToService = lambda.amazonaws.com`. Any role they create is capped by the boundary.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "policy-evaluator",
      title: "Implement the IAM policy evaluation logic",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`evaluate(req, policies)\` returning \`"Allow"\`, \`"ExplicitDeny"\` or \`"ImplicitDeny"\`.

- \`req\` is \`{ action, resource }\`.
- \`policies\` is \`{ identity, resource?, boundary?, scp? }\`, each an **array of statements** \`{ Effect, Action, Resource }\` where \`Action\`/\`Resource\` are a string or array of strings. A missing (undefined) policy type does not apply.
- \`*\` in a pattern matches any sequence of characters. Actions compare case-insensitively; resources case-sensitively.
- Rules (same account): any matching Deny in any policy → \`ExplicitDeny\`. If \`scp\` exists and none of its statements allow → \`ImplicitDeny\`. If \`resource\` allows → \`Allow\`. If \`identity\` allows and (no \`boundary\` or the boundary allows) → \`Allow\`. Otherwise \`ImplicitDeny\`.`,
      requirements: ["Wildcard matching with *", "Case-insensitive actions", "Explicit deny overrides everything", "SCP and boundary act as ceilings", "Resource-based allow grants on its own"],
      input: `evaluate({ action: "s3:GetObject", resource: "arn:aws:s3:::r/a.txt" }, { identity: [{ Effect: "Allow", Action: "s3:Get*", Resource: "arn:aws:s3:::r/*" }] })`,
      expectedOutput: `'Allow'`,
      starter: `function evaluate(req, policies) {
  const allowed = policies.identity.some(
    (s) => s.Effect === "Allow" && s.Action === req.action && s.Resource === req.resource
  );
  return allowed ? "Allow" : "ImplicitDeny";
}
`,
      hints: [
        "Write a `matches(pattern, value)` helper first. Converting the pattern into a RegExp is fine if you escape special characters; splitting on `*` and checking pieces in order also works.",
        "Write `has(statements, effect, req)` that checks whether any statement with that effect matches both action and resource; normalise with `[].concat(x)`.",
        "Check in order: deny across all policy types, then SCP, then resource policy, then identity plus boundary.",
      ],
      tests: [
        { description: "wildcard action allow", call: `evaluate({ action: "s3:GetObject", resource: "arn:aws:s3:::r/a.txt" }, { identity: [{ Effect: "Allow", Action: "s3:Get*", Resource: "arn:aws:s3:::r/*" }] })`, expected: "Allow" },
        { description: "nothing allows", call: `evaluate({ action: "s3:PutObject", resource: "arn:aws:s3:::r/a.txt" }, { identity: [{ Effect: "Allow", Action: "s3:Get*", Resource: "*" }] })`, expected: "ImplicitDeny" },
        { description: "explicit deny overrides allow", call: `evaluate({ action: "s3:DeleteObject", resource: "arn:aws:s3:::r/a.txt" }, { identity: [{ Effect: "Allow", Action: "s3:*", Resource: "*" }, { Effect: "Deny", Action: ["s3:DeleteObject"], Resource: "*" }] })`, expected: "ExplicitDeny" },
        { description: "boundary caps identity", call: `evaluate({ action: "s3:PutObject", resource: "arn:aws:s3:::r/a.txt" }, { identity: [{ Effect: "Allow", Action: "s3:*", Resource: "*" }], boundary: [{ Effect: "Allow", Action: "s3:GetObject", Resource: "*" }] })`, expected: "ImplicitDeny" },
        { description: "SCP must allow", call: `evaluate({ action: "s3:GetObject", resource: "arn:aws:s3:::r/a.txt" }, { identity: [{ Effect: "Allow", Action: "s3:*", Resource: "*" }], scp: [{ Effect: "Allow", Action: "ec2:*", Resource: "*" }] })`, expected: "ImplicitDeny", hidden: true },
        { description: "resource policy grants alone", call: `evaluate({ action: "s3:GetObject", resource: "arn:aws:s3:::shared/x" }, { identity: [], resource: [{ Effect: "Allow", Action: "s3:GetObject", Resource: "arn:aws:s3:::shared/*" }] })`, expected: "Allow", hidden: true },
        { description: "case-insensitive action, case-sensitive resource", call: `[evaluate({ action: "s3:GetObject", resource: "arn:aws:s3:::r/a" }, { identity: [{ Effect: "Allow", Action: "S3:getobject", Resource: "arn:aws:s3:::r/*" }] }), evaluate({ action: "s3:GetObject", resource: "arn:aws:s3:::R/a" }, { identity: [{ Effect: "Allow", Action: "s3:GetObject", Resource: "arn:aws:s3:::r/*" }] })]`, expected: ["Allow", "ImplicitDeny"], hidden: true },
        { description: "deny in SCP beats resource policy", call: `evaluate({ action: "s3:GetObject", resource: "arn:aws:s3:::shared/x" }, { identity: [], resource: [{ Effect: "Allow", Action: "s3:GetObject", Resource: "*" }], scp: [{ Effect: "Allow", Action: "*", Resource: "*" }, { Effect: "Deny", Action: "s3:*", Resource: "arn:aws:s3:::shared/*" }] })`, expected: "ExplicitDeny", hidden: true },
      ],
      solution: `function matches(pattern, value) {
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

function statementMatches(s, req) {
  return [].concat(s.Action).some((a) => matches(a.toLowerCase(), req.action.toLowerCase())) &&
    [].concat(s.Resource).some((r) => matches(r, req.resource));
}

function has(statements, effect, req) {
  return statements.some((s) => s.Effect === effect && statementMatches(s, req));
}

function evaluate(req, policies) {
  const { identity = [], resource, boundary, scp } = policies;
  const all = [identity, resource, boundary, scp].filter(Boolean).flat();
  if (has(all, "Deny", req)) return "ExplicitDeny";
  if (scp && !has(scp, "Allow", req)) return "ImplicitDeny";
  if (resource && has(resource, "Allow", req)) return "Allow";
  if (has(identity, "Allow", req) && (!boundary || has(boundary, "Allow", req))) return "Allow";
  return "ImplicitDeny";
}`,
      explanation: "The decision is a fixed pipeline: explicit deny anywhere first, then ceilings (SCP), then grants (resource policy or identity policy, the latter capped by the boundary). Because Deny is checked across the union of all policies before any Allow, statement order never matters. Real IAM adds conditions, NotAction/NotResource, RCPs, session policies and cross-account rules, but the shape is the same.",
    },
    {
      kind: "self-check",
      id: "delegated-role-creation",
      title: "Let developers create Lambda roles safely",
      difficulty: "expert",
      language: "json",
      prompt: "Write an identity policy for the `developers` permission set that lets them create and manage IAM roles named `app-*` for Lambda **only** if each role has the permissions boundary `arn:aws:iam::111122223333:policy/dev-boundary` attached, and lets them pass those roles to Lambda only. They must not be able to remove the boundary, edit the boundary policy, or pass any other role.",
      requirements: ["Create/attach/put role policy only with the boundary condition", "Role name prefix restriction", "Deny boundary removal and boundary policy edits", "PassRole scoped to app-* and Lambda"],
      hints: [
        "The condition key is `iam:PermissionsBoundary`.",
        "Use `iam:PassedToService` to limit which service a role can be passed to.",
      ],
      checklist: [
        "`iam:CreateRole`, `iam:AttachRolePolicy`, `iam:DetachRolePolicy`, `iam:PutRolePolicy`, `iam:DeleteRolePolicy` allowed on `arn:aws:iam::111122223333:role/app-*` with `StringEquals iam:PermissionsBoundary` = the dev-boundary ARN",
        "Explicit Deny on `iam:DeleteRolePermissionsBoundary` for all roles",
        "Explicit Deny on `iam:CreatePolicyVersion`, `iam:DeletePolicy`, `iam:SetDefaultPolicyVersion` for the dev-boundary policy ARN",
        "`iam:PassRole` allowed only on `role/app-*` with `iam:PassedToService` = `lambda.amazonaws.com`",
        "No `iam:*` or `Resource: \"*\"` allows",
      ],
      solution: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ManageAppRolesWithBoundary",
      "Effect": "Allow",
      "Action": ["iam:CreateRole", "iam:AttachRolePolicy", "iam:DetachRolePolicy", "iam:PutRolePolicy", "iam:DeleteRolePolicy"],
      "Resource": "arn:aws:iam::111122223333:role/app-*",
      "Condition": { "StringEquals": { "iam:PermissionsBoundary": "arn:aws:iam::111122223333:policy/dev-boundary" } }
    },
    {
      "Sid": "ReadAndDeleteAppRoles",
      "Effect": "Allow",
      "Action": ["iam:GetRole", "iam:ListRolePolicies", "iam:ListAttachedRolePolicies", "iam:DeleteRole"],
      "Resource": "arn:aws:iam::111122223333:role/app-*"
    },
    {
      "Sid": "PassAppRolesToLambdaOnly",
      "Effect": "Allow",
      "Action": "iam:PassRole",
      "Resource": "arn:aws:iam::111122223333:role/app-*",
      "Condition": { "StringEquals": { "iam:PassedToService": "lambda.amazonaws.com" } }
    },
    {
      "Sid": "NeverRemoveBoundaries",
      "Effect": "Deny",
      "Action": "iam:DeleteRolePermissionsBoundary",
      "Resource": "*"
    },
    {
      "Sid": "ProtectBoundaryPolicy",
      "Effect": "Deny",
      "Action": ["iam:CreatePolicyVersion", "iam:DeletePolicy", "iam:DeletePolicyVersion", "iam:SetDefaultPolicyVersion"],
      "Resource": "arn:aws:iam::111122223333:policy/dev-boundary"
    }
  ]
}`,
      explanation: "Whatever policies developers attach to their `app-*` roles, the effective permissions are capped by `dev-boundary`, so they cannot create a role more powerful than intended. Explicit denies protect the boundary itself, and scoped PassRole prevents handing an existing admin role to a Lambda function.",
    },
  ],

  quiz: [
    {
      id: "q-default",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A role has no policies attached. What happens when it calls `s3:ListBuckets`?",
      options: ["Allowed, because nothing denies it", "Implicitly denied", "Explicitly denied", "Allowed only in the same Region"],
      answer: 1,
      explanation: "Everything starts as an implicit deny; only an applicable Allow changes that.",
    },
    {
      id: "q-allow-deny",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A user's identity policy allows `s3:*` on `*`. An SCP on the account allows `*` but also denies `s3:DeleteBucket`. The user calls `DeleteBucket`. Result?",
      options: ["Allowed: identity policies take precedence", "Explicitly denied by the SCP", "Allowed for the root user only", "Implicitly denied"],
      answer: 1,
      explanation: "An explicit deny in any applicable policy, including SCPs, overrides all allows.",
    },
    {
      id: "q-listbucket",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does `aws s3 ls s3://acme-reports/` fail with AccessDenied?",
      code: { language: "json", code: `{ "Effect": "Allow", "Action": ["s3:ListBucket", "s3:GetObject"], "Resource": "arn:aws:s3:::acme-reports/*" }` },
      options: ["The CLI needs s3:ListAllMyBuckets", "ListBucket applies to the bucket ARN, which `acme-reports/*` does not match", "Actions must be listed in separate statements", "GetObject and ListBucket cannot be combined"],
      answer: 1,
      explanation: "Add a statement allowing `s3:ListBucket` on `arn:aws:s3:::acme-reports`.",
    },
    {
      id: "q-boundary",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Attaching a permissions boundary that allows `s3:*` to a role with no identity policies lets the role use S3.",
      answer: false,
      explanation: "Boundaries only cap permissions; the identity policy must still grant them. Effective permissions are the intersection.",
    },
    {
      id: "q-cross-account",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A role in account A must read objects from a bucket in account B, without assuming a role in B. What is required? (Select all that apply)",
      options: ["An identity policy on the role in A allowing s3:GetObject on the bucket's objects", "A bucket policy in B allowing the role in A as Principal", "An SCP in A that explicitly allows S3", "If objects are SSE-KMS encrypted with a key in B, the key policy must allow the role in A to decrypt"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Only needed if SCPs exist and currently don't allow S3; SCPs never grant on their own.", null],
      explanation: "Cross-account access needs an Allow on both sides; with SSE-KMS the KMS key policy is a third resource policy that must also allow `kms:Decrypt`.",
    },
    {
      id: "q-abac",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Complete the ABAC condition so a principal can only act on resources with the same `team` tag: `\"aws:ResourceTag/team\": \"${...}\"`. What goes inside the policy variable?",
      accepted: ["aws:PrincipalTag/team", "aws:principaltag/team"],
      explanation: "`${aws:PrincipalTag/team}` is replaced with the caller's `team` tag value at evaluation time.",
    },
  ],

  recap: [
    "Statements combine Effect, Action, Resource, optional Principal (resource policies) and Condition; actions are case-insensitive, ARNs case-sensitive.",
    "Default is implicit deny; any matching explicit Deny wins; statement order is irrelevant.",
    "Effective permissions = identity policy ∩ boundary ∩ SCP ∩ session policy, plus grants from resource-based policies.",
    "Cross-account access needs an Allow on both sides (identity policy and resource policy or trust policy).",
    "Use conditions, ABAC tags and Access Analyzer (validation, generation, unused and external access, CI checks) to reach least privilege.",
  ],

  flashcards: [
    { id: "fc-explicit-deny", kind: "concept", front: "What beats an explicit Allow?", back: "An explicit Deny in any applicable policy (identity, resource, SCP, RCP, boundary, session)." },
    { id: "fc-boundary", kind: "definition", front: "Permissions boundary", back: "A managed policy set as the maximum permissions for a user or role. It grants nothing by itself." },
    { id: "fc-scp", kind: "definition", front: "Service control policy (SCP)", back: "An Organizations policy that caps permissions for all principals in member accounts, including their root users." },
    { id: "fc-listbucket", kind: "mistake", front: "ListBucket resource ARN", back: "`arn:aws:s3:::bucket` (the bucket), not `arn:aws:s3:::bucket/*` (objects)." },
    { id: "fc-ifexists", kind: "syntax", front: "What does the `IfExists` suffix do?", back: "If the condition key is missing from the request context, the condition evaluates to true." },
    { id: "fc-analyzer", kind: "interview", front: "Name three IAM Access Analyzer capabilities", back: "External access findings, unused access findings, policy validation, policy generation from CloudTrail, custom policy checks for CI." },
  ],

  references: [
    { label: "Policy evaluation logic", url: "https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html" },
    { label: "IAM JSON policy elements reference", url: "https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements.html" },
    { label: "Permissions boundaries for IAM entities", url: "https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html" },
    { label: "Service control policies", url: "https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html" },
    { label: "ABAC for AWS", url: "https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction_attribute-based-access-control.html" },
    { label: "Using IAM Access Analyzer", url: "https://docs.aws.amazon.com/IAM/latest/UserGuide/what-is-access-analyzer.html" },
  ],
};

export default iamPoliciesAndEvaluation;
