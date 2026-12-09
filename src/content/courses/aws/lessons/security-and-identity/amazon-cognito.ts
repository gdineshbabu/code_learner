import type { Lesson } from "@/types/content";

const amazonCognito: Lesson = {
  slug: "amazon-cognito",
  title: "Amazon Cognito: User Pools, Tokens and Identity Pools",
  level: "intermediate",
  minutes: 45,
  summary: "Add sign-up, sign-in and federation to applications with Cognito user pools, understand the ID, access and refresh tokens they issue and how APIs must validate them, and use identity pools to exchange those tokens for temporary AWS credentials.",
  objectives: [
    "Distinguish Cognito user pools (authentication, JWTs) from identity pools (AWS credentials)",
    "Choose the right OAuth 2.0 flow for web, mobile and machine-to-machine clients",
    "Validate Cognito JWTs correctly: signature, issuer, audience/client, token_use and expiry",
    "Customise authentication with Lambda triggers and authorise API requests with scopes and groups",
    "Map authenticated users to IAM roles with identity pools for direct, scoped access to AWS services",
  ],
  keyConcepts: ["User pool", "App client", "Managed login (hosted UI)", "Authorization code flow with PKCE", "ID token", "Access token", "Refresh token", "JWKS", "Lambda triggers", "Resource server and scopes", "Identity pool", "Authenticated and guest roles"],

  what: `**Amazon Cognito** is AWS's customer identity service: it manages the *end users* of your applications (customers, partners), not the engineers who operate your AWS accounts (those belong in IAM Identity Center).

It has two independent parts:

- **User pools** are user directories and OpenID Connect providers. They handle sign-up, sign-in, MFA, password reset, account verification and federation with social providers (Google, Apple, Facebook, Login with Amazon) and enterprise identity providers (SAML 2.0, OIDC). After authentication they issue standard **JSON Web Tokens (JWTs)**.
- **Identity pools** (federated identities) exchange a token from a user pool or another identity provider for **temporary AWS credentials** for an IAM role, so a mobile or web app can call AWS services such as S3 or IoT directly.`,

  why: `Building authentication yourself means storing password hashes, implementing MFA, account recovery, brute-force protection, token signing and key rotation, and federation protocols, and getting every detail right because mistakes become account takeovers. Cognito provides these as a managed, scalable service that integrates directly with **API Gateway**, **Application Load Balancer**, **AppSync** and Lambda.

Identity pools solve a second problem: letting client apps upload a profile photo to S3 or read a user's own DynamoDB items **without** routing every byte through a backend and **without** shipping AWS access keys inside the app.`,

  how: `### Signing in with a user pool

1. The app redirects the user to the user pool's **managed login** pages (formerly called the hosted UI) or to a federated identity provider, using the **OAuth 2.0 authorization code flow with PKCE**. Native apps can instead call the user pool API directly (\`InitiateAuth\` with SRP or, more recently, passwordless options such as passkeys and email/SMS one-time codes).
2. Cognito authenticates the user, applies MFA and any **Lambda triggers**, and returns an authorization code that the app exchanges at the \`/oauth2/token\` endpoint.
3. The app receives three tokens:
   - **ID token**: who the user is (\`sub\`, \`email\`, \`cognito:groups\`, custom attributes). For the client.
   - **Access token**: what the client may do (\`scope\`, \`cognito:groups\`, \`client_id\`). Send it to your APIs.
   - **Refresh token**: obtains new ID and access tokens without signing in again.
4. Your API verifies the access token's **RS256 signature** with the pool's public keys (JWKS) and checks its claims.

### Getting AWS credentials with an identity pool

The app sends the ID token to the identity pool (\`GetId\`, then \`GetCredentialsForIdentity\`). The identity pool picks an IAM role (default authenticated role, rules on claims, or the token's preferred role) and calls STS \`AssumeRoleWithWebIdentity\`. The app receives credentials valid for about an hour, and IAM policies on that role decide what it can do.`,

  subtopics: [
    {
      title: "User pools, app clients and sign-in options",
      body: `A user pool holds users and their **attributes** (standard OIDC attributes such as \`email\` and \`phone_number\`, plus custom ones like \`custom:tenant_id\`). Decide at creation time whether users sign in with a username or with email/phone as the username, which attributes are required, and which are immutable: some of these choices cannot be changed later without creating a new pool.

An **app client** represents one application. Public clients (single-page apps, mobile apps) have **no client secret** and must use authorization code + PKCE. Confidential clients (server-side web apps) have a secret. Each app client sets allowed OAuth flows, scopes, callback URLs and token lifetimes.

Security features include MFA (TOTP authenticator apps, SMS, email codes), passkeys (WebAuthn), password policies, account lockout, and on the higher feature plan **threat protection** (adaptive authentication and compromised-credential detection, previously called advanced security features). Cognito introduced feature plans (Lite, Essentials, Plus) in late 2024; check the current pricing page for which features each plan includes.`,
    },
    {
      title: "Tokens: ID vs access vs refresh",
      body: `| | ID token | Access token | Refresh token |
|---|---|---|---|
| Format | JWT (RS256) | JWT (RS256) | Opaque, encrypted |
| Purpose | Identity of the user for the client | Authorise calls to APIs | Get new ID/access tokens |
| Key claims | \`sub\`, \`email\`, \`aud\`, \`token_use: id\` | \`sub\`, \`scope\`, \`client_id\`, \`token_use: access\` | – |
| Default lifetime | 1 hour | 1 hour | 30 days |

ID and access token lifetimes can be set between 5 minutes and 1 day; refresh tokens between 1 hour and 10 years. **Revocation**: \`GlobalSignOut\` or \`RevokeToken\` invalidates refresh tokens (and makes Cognito reject the related access tokens at its own endpoints), but an API that validates JWTs locally will keep accepting an already-issued access token until it expires. Short access-token lifetimes limit that window.

A **pre token generation** Lambda trigger can add, change or suppress claims and scopes, for example adding \`tenant_id\` or entitlements from your database.`,
    },
    {
      title: "Validating tokens in your API",
      body: `Never trust a JWT because it decodes. An API must:

1. Fetch the pool's public keys from \`https://cognito-idp.<region>.amazonaws.com/<userPoolId>/.well-known/jwks.json\` (cache them), select the key matching the token header's \`kid\` and verify the **RS256 signature**.
2. Check \`iss\` equals \`https://cognito-idp.<region>.amazonaws.com/<userPoolId>\`.
3. Check \`token_use\` is what you expect (\`access\` for APIs).
4. Check the client: \`aud\` for ID tokens, \`client_id\` for access tokens.
5. Check \`exp\` (and optionally \`auth_time\`) against the current time.
6. Authorise: required \`scope\`, \`cognito:groups\` or custom claims.

In Node.js, AWS maintains the \`aws-jwt-verify\` library which does steps 1–5. **API Gateway** can do it for you: REST APIs have a *Cognito user pool authorizer*, HTTP APIs a *JWT authorizer*. An **ALB** listener rule can run an \`authenticate-cognito\` action that handles the whole login flow and forwards user claims to targets in the \`x-amzn-oidc-data\` header.`,
      code: {
        language: "typescript",
        filename: "verify.ts",
        code: `import { CognitoJwtVerifier } from "aws-jwt-verify";

// Created once per process; JWKS are downloaded and cached on first use
const verifier = CognitoJwtVerifier.create({
  userPoolId: "eu-west-1_Ab12Cd34",
  tokenUse: "access",
  clientId: "3n4b5urk1ft4fl3mg5e62d9ado",
  scope: "orders/read",
});

export async function handler(event: { headers: Record<string, string> }) {
  try {
    const claims = await verifier.verify(event.headers.authorization.replace("Bearer ", ""));
    return { statusCode: 200, body: JSON.stringify({ user: claims.sub }) };
  } catch {
    return { statusCode: 401, body: "Unauthorized" };
  }
}`,
      },
    },
    {
      title: "Customising flows with Lambda triggers",
      body: `User pools invoke Lambda functions at defined points:

| Trigger | Typical use |
|---|---|
| Pre sign-up | Allow only company domains, auto-confirm invited users, link a federated user to an existing account |
| Post confirmation | Create the user's profile row in your database, send a welcome event |
| Pre authentication / post authentication | Block suspended accounts, audit sign-ins |
| Pre token generation | Add tenant ID, roles or entitlements as claims; customise scopes |
| Custom message / custom email and SMS sender | Branded, localised messages, or your own delivery provider |
| User migration | Move users from a legacy system on their first sign-in, without forcing a password reset |
| Define / create / verify auth challenge | Custom authentication flows |

Triggers run synchronously inside the sign-in path and must respond within a few seconds (Cognito times them out), so keep them fast and make them idempotent: Cognito may retry.`,
    },
    {
      title: "Machine-to-machine and resource servers",
      body: `For service-to-service calls with no user, define a **resource server** in the user pool (identifier such as \`orders\`) with custom scopes (\`orders/read\`, \`orders/write\`). A confidential app client with the **client credentials grant** requests a token for specific scopes at \`/oauth2/token\`. The resulting access token has \`scope\` and \`client_id\` but no user \`sub\` attributes or groups, so APIs must not assume a user is present.

Because client-credentials tokens are billed per request (check current pricing), callers should cache them until shortly before expiry rather than requesting one per call.`,
    },
    {
      title: "Identity pools: from tokens to AWS credentials",
      body: `An identity pool trusts one or more **identity providers** (a Cognito user pool, Google, Apple, SAML, OIDC) and creates a stable *identity ID* per user. It hands out credentials for:

- an **authenticated role**, chosen by default, by **rules** on token claims (e.g. \`cognito:groups\` contains \`admins\`), or from the token's \`cognito:preferred_role\`;
- optionally an **unauthenticated (guest) role** for users who have not signed in. Keep it extremely narrow or disabled.

The IAM role's trust policy allows \`cognito-identity.amazonaws.com\` with conditions on \`cognito-identity.amazonaws.com:aud\` (the identity pool ID) and \`amr\` (\`authenticated\`). Per-user isolation uses policy variables, for example letting a user access only \`arn:aws:s3:::photos/\${cognito-identity.amazonaws.com:sub}/*\`, or attribute-based access control with principal tags mapped from token claims.

Choose identity pools only when the client really needs to call AWS directly; most apps send the access token to their own API instead.`,
      code: {
        language: "json",
        filename: "authenticated-role-policy.json",
        code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::acme-user-photos/\${cognito-identity.amazonaws.com:sub}/*"
    }
  ]
}`,
      },
    },
  ],

  syntax: {
    body: "Creating a user pool, an app client and an identity pool with the AWS CLI (non-runnable; IDs abbreviated):",
    code: {
      language: "bash",
      code: `# User pool with email sign-in and optional TOTP MFA
aws cognito-idp create-user-pool --pool-name shop-customers \\
  --username-attributes email --auto-verified-attributes email \\
  --mfa-configuration OPTIONAL \\
  --software-token-mfa-configuration Enabled=true

# Public app client for a single-page app: code flow + PKCE, no secret
aws cognito-idp create-user-pool-client --user-pool-id eu-west-1_Ab12Cd34 \\
  --client-name web --no-generate-secret \\
  --allowed-o-auth-flows code --allowed-o-auth-flows-user-pool-client \\
  --allowed-o-auth-scopes openid email orders/read orders/write \\
  --callback-urls https://shop.example.com/callback \\
  --supported-identity-providers COGNITO Google \\
  --access-token-validity 15 --token-validity-units AccessToken=minutes

# Resource server with custom scopes
aws cognito-idp create-resource-server --user-pool-id eu-west-1_Ab12Cd34 \\
  --identifier orders --name Orders \\
  --scopes ScopeName=read,ScopeDescription=Read ScopeName=write,ScopeDescription=Write

# Identity pool trusting the user pool, no guest access
aws cognito-identity create-identity-pool --identity-pool-name shop \\
  --no-allow-unauthenticated-identities \\
  --cognito-identity-providers ProviderName=cognito-idp.eu-west-1.amazonaws.com/eu-west-1_Ab12Cd34,ClientId=3n4b5urk1ft4fl3mg5e62d9ado`,
    },
  },

  examples: [
    {
      id: "decode-jwt",
      title: "What is inside a Cognito ID token",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Build a fake (unsigned) Cognito-style ID token so we can decode it
function b64url(obj) {
  let s = btoa(JSON.stringify(obj)).split("+").join("-").split("/").join("_");
  while (s.endsWith("=")) s = s.slice(0, -1);
  return s;
}
const header = { kid: "abcd1234", alg: "RS256" };
const payload = {
  sub: "7d8e-42",
  "cognito:groups": ["admins"],
  email: "ana@example.com",
  iss: "https://cognito-idp.eu-west-1.amazonaws.com/eu-west-1_Ab12Cd34",
  aud: "3n4b5urk1ft4fl3mg5e62d9ado",
  token_use: "id",
  exp: 1767272400,
};
const token = b64url(header) + "." + b64url(payload) + ".signature";

// Decoding is only base64url: anyone holding a JWT can read it, so never put secrets in claims
function decodePart(part) {
  const b64 = part.split("-").join("+").split("_").join("/");
  return JSON.parse(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)));
}
const [h, p] = token.split(".");
console.log("parts:", token.split(".").length);
console.log("alg:", decodePart(h).alg, "kid:", decodePart(h).kid);
const claims = decodePart(p);
console.log("user:", claims.sub, "groups:", claims["cognito:groups"].join(","));
console.log("token_use:", claims.token_use, "expires:", new Date(claims.exp * 1000).toISOString());`,
      expectedOutput: `parts: 3
alg: RS256 kid: abcd1234
user: 7d8e-42 groups: admins
token_use: id expires: 2026-01-01T13:00:00.000Z`,
      explanation: "A JWT is `header.payload.signature`, each part base64url-encoded. The header's `kid` tells the verifier which public key from the pool's JWKS to use. The payload is readable by anyone, which is fine for identity claims but means tokens must never carry secrets, and that decoding alone proves nothing: only the signature check (with the cached JWKS) proves Cognito issued it.",
    },
    {
      id: "authorize-scopes",
      title: "Authorising API routes with scopes and groups",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// After the signature is verified, an API still has to authorise the request.
// Access tokens carry scopes (OAuth) and cognito:groups; route rules decide.
const routes = [
  { method: "GET", path: "/orders", scope: "orders/read" },
  { method: "POST", path: "/orders", scope: "orders/write" },
  { method: "DELETE", path: "/orders", scope: "orders/write", group: "admins" },
];

function authorize(req, accessToken) {
  const route = routes.find((r) => r.method === req.method && r.path === req.path);
  if (!route) return 404;
  const scopes = (accessToken.scope || "").split(" ");
  if (!scopes.includes(route.scope)) return 403;
  if (route.group && !(accessToken["cognito:groups"] || []).includes(route.group)) return 403;
  return 200;
}

const userToken = { token_use: "access", scope: "openid orders/read orders/write", "cognito:groups": ["customers"] };
const adminToken = { token_use: "access", scope: "openid orders/read orders/write", "cognito:groups": ["admins"] };
const m2mToken = { token_use: "access", scope: "orders/read" }; // client credentials grant: no user, no groups

console.log("user GET", authorize({ method: "GET", path: "/orders" }, userToken));
console.log("user DELETE", authorize({ method: "DELETE", path: "/orders" }, userToken));
console.log("admin DELETE", authorize({ method: "DELETE", path: "/orders" }, adminToken));
console.log("m2m GET", authorize({ method: "GET", path: "/orders" }, m2mToken));
console.log("m2m POST", authorize({ method: "POST", path: "/orders" }, m2mToken));`,
      expectedOutput: `user GET 200
user DELETE 403
admin DELETE 200
m2m GET 200
m2m POST 403`,
      explanation: "Scopes describe what the *client application* was granted; groups describe what the *user* is. Destructive routes check both. The machine-to-machine token from the client credentials grant has no groups, so code that blindly reads `cognito:groups[0]` would crash; defaulting to an empty list keeps authorisation fail-closed. API Gateway authorizers can enforce scopes declaratively per route.",
    },
    {
      id: "identity-pool-rules",
      title: "Identity pool rule-based role mapping",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Identity pool "rules" role mapping: first matching rule wins, else the fallback.
const rules = [
  { claim: "cognito:groups", matchType: "Contains", value: "admins", roleArn: "arn:aws:iam::111122223333:role/app-admin" },
  { claim: "custom:plan", matchType: "Equals", value: "pro", roleArn: "arn:aws:iam::111122223333:role/app-pro" },
  { claim: "email", matchType: "EndsWith", value: "@acme.com", roleArn: "arn:aws:iam::111122223333:role/app-staff" },
];

function matches(rule, claims) {
  const v = claims[rule.claim];
  if (v === undefined) return false;
  const s = Array.isArray(v) ? v.join(",") : String(v);
  if (rule.matchType === "Equals") return s === rule.value;
  if (rule.matchType === "Contains") return s.includes(rule.value);
  if (rule.matchType === "StartsWith") return s.startsWith(rule.value);
  if (rule.matchType === "EndsWith") return s.endsWith(rule.value);
  return false;
}

function resolveRole(claims, ambiguousRoleResolution) {
  if (!claims) return "arn:aws:iam::111122223333:role/app-guest"; // unauthenticated identity
  const hit = rules.find((r) => matches(r, claims));
  if (hit) return hit.roleArn;
  return ambiguousRoleResolution === "Deny" ? "Deny: no matching rule" : "arn:aws:iam::111122223333:role/app-user";
}

const short = (arn) => arn.split("/").pop();
console.log(short(resolveRole({ "cognito:groups": ["admins"], email: "bo@acme.com" }, "AuthenticatedRole")));
console.log(short(resolveRole({ "custom:plan": "pro", email: "ann@gmail.com" }, "AuthenticatedRole")));
console.log(short(resolveRole({ email: "eve@acme.com" }, "AuthenticatedRole")));
console.log(short(resolveRole({ email: "joe@gmail.com" }, "AuthenticatedRole")));
console.log(resolveRole({ email: "joe@gmail.com" }, "Deny"));
console.log(short(resolveRole(null)));`,
      expectedOutput: `app-admin
app-pro
app-staff
app-user
Deny: no matching rule
app-guest`,
      explanation: "Rules are evaluated in order and the first match wins, so put the most privileged, most specific rule first. When nothing matches, the `AmbiguousRoleResolution` setting either falls back to the default authenticated role or denies credentials. Rule-based mapping only reads claims, so claims that users can edit themselves (mutable custom attributes without restricted write access) must never drive role selection.",
    },
  ],

  internals: `### Where the keys live

Each user pool has RSA signing key pairs; the public halves are published at the JWKS URL. Verifiers cache them and refetch when they see an unknown \`kid\`, which is how key rollover works without outages. Signature verification is local, which is why JWT validation is fast and why already-issued access tokens remain valid at your API until they expire.

### Managed login and the OAuth endpoints

A user pool *domain* (a Cognito prefix domain or your own custom domain with an ACM certificate) exposes \`/oauth2/authorize\`, \`/oauth2/token\`, \`/oauth2/userInfo\`, \`/oauth2/revoke\`, \`/logout\` and the managed login pages. For PKCE the app sends \`code_challenge = BASE64URL(SHA256(code_verifier))\` on authorize and the original \`code_verifier\` on token exchange, so an intercepted authorization code is useless.

### Identity pool flow

\`GetId\` validates the provider token and returns an identity ID (stable per user per pool). \`GetCredentialsForIdentity\` (enhanced flow) resolves the role and calls STS on your behalf; the classic (basic) flow returns an OpenID token that the client passes to \`AssumeRoleWithWebIdentity\` itself. Credentials are standard STS session credentials, so CloudTrail records the role session.

### Quotas and regionality

User pools are regional. Request rates are governed by per-category quotas (user authentication, user creation, token requests, etc.), some adjustable. Users cannot be exported with their password hashes, so migrating away (or between Regions) relies on the user migration trigger or password resets; plan the Region and the pool's immutable settings carefully.`,

  mistakes: [
    {
      title: "Trusting a decoded token without verifying it",
      explanation: "Base64-decoding the payload and reading `sub` or `cognito:groups` lets anyone forge a token. Always verify the signature against the JWKS and check `iss`, `token_use`, client and `exp`, or let API Gateway/ALB do it.",
      wrong: { language: "javascript", code: `const claims = JSON.parse(atob(token.split(".")[1]));
if (claims["cognito:groups"].includes("admins")) deleteEverything();` },
      right: { language: "javascript", code: `const claims = await verifier.verify(token); // aws-jwt-verify: signature + iss + token_use + client + exp
if ((claims["cognito:groups"] || []).includes("admins")) deleteEverything();` },
    },
    {
      title: "Sending the ID token to APIs",
      explanation: "The ID token describes the user to the client; its audience is the app client, and it carries no OAuth scopes. APIs should require access tokens (`token_use: access`) and check scopes. Accepting both lets a token meant for one purpose be replayed for another.",
    },
    {
      title: "Using the implicit grant or a client secret in a browser app",
      explanation: "The implicit flow returns tokens in the URL fragment and is discouraged by current OAuth guidance; a client secret shipped in JavaScript is not secret. Use a public client with authorization code + PKCE.",
    },
    {
      title: "Letting users write the attributes that drive authorisation",
      explanation: "By default app clients can write custom attributes. If `custom:role` or `custom:tenant_id` drives access decisions, remove write permission for that attribute from the app client and set it only from trusted backend code or a trigger.",
    },
    {
      title: "Generous guest roles in identity pools",
      explanation: "Unauthenticated identities are available to anyone on the internet who knows the pool ID (it is in your app bundle). A guest role with `s3:*` or broad DynamoDB access is a public API to your data.",
    },
  ],

  bestPractices: [
    "Use user pools for customer identities and IAM Identity Center for workforce access to AWS; do not mix them.",
    "Use managed login or the OAuth endpoints with authorization code + PKCE for web and mobile apps; enable MFA or passkeys.",
    "Validate access tokens fully (signature, iss, token_use, client_id, exp, scope) with a maintained library or API Gateway/ALB authorizers.",
    "Keep access tokens short-lived (e.g. 5–15 minutes) and rely on refresh tokens; revoke refresh tokens on sign-out.",
    "Make authorisation attributes read-only for app clients and set them from trusted code or the pre token generation trigger.",
    "Keep Lambda triggers fast, idempotent and monitored; a failing trigger blocks sign-ins.",
    "Use identity pools only for direct AWS access, scope roles with policy variables per user, and disable guest access unless required.",
  ],

  interview: [
    {
      question: "What is the difference between a Cognito user pool and an identity pool?",
      answer: "A user pool is a user directory and OIDC identity provider: it authenticates users (directly or via federation) and issues JWTs (ID, access, refresh). An identity pool is an AWS credentials broker: it accepts tokens from identity providers, including user pools, and exchanges them for temporary IAM role credentials through STS. Many apps need only a user pool; identity pools are for clients that call AWS services directly.",
      level: "beginner",
    },
    {
      question: "How should a backend API validate a Cognito access token?",
      answer: "Verify the RS256 signature using the user pool's JWKS (selected by `kid`, cached), check `iss` matches the pool URL, `token_use` is `access`, `client_id` is an expected app client, and `exp` is in the future; then authorise with `scope` and groups or custom claims. Use `aws-jwt-verify`, or offload to an API Gateway Cognito/JWT authorizer or an ALB authenticate action.",
      level: "intermediate",
    },
    {
      question: "A user is removed from the admins group, but for the next 50 minutes they can still delete orders. Why, and how do you reduce this?",
      answer: "The API validates JWTs locally, and the user's existing access token still contains `cognito:groups: [admins]` until it expires (default 1 hour). Group changes only appear in newly issued tokens. Mitigations: shorter access-token lifetime, revoking the user's refresh tokens (`AdminUserGlobalSignOut`), and for highly sensitive operations checking current group membership or a deny list server-side instead of trusting the token alone.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "check-cognito-claims",
      title: "Check the claims of a verified Cognito token",
      difficulty: "medium",
      language: "javascript",
      prompt: `Assume the signature has already been verified. Write \`checkToken(claims, cfg, now)\` that returns \`"valid"\` or the **first** failing reason, checking in this order:

1. \`iss\` must equal \`"https://cognito-idp." + cfg.region + ".amazonaws.com/" + cfg.userPoolId\` → otherwise \`"invalid issuer"\`
2. \`token_use\` must equal \`cfg.tokenUse\` (\`"id"\` or \`"access"\`) → \`"wrong token_use"\`
3. The client must equal \`cfg.clientId\`: use \`aud\` for ID tokens and \`client_id\` for access tokens → \`"wrong client"\`
4. \`exp\` (seconds) must be greater than \`now\` (seconds) → \`"expired"\``,
      requirements: ["Build the expected issuer from region and pool ID", "Check token_use", "Read the client from aud or client_id depending on token type", "Reject exp <= now"],
      input: `checkToken({ iss: "https://cognito-idp.eu-west-1.amazonaws.com/eu-west-1_Ab12Cd34", token_use: "access", client_id: "app1", exp: 2000 }, { region: "eu-west-1", userPoolId: "eu-west-1_Ab12Cd34", clientId: "app1", tokenUse: "access" }, 1000)`,
      expectedOutput: `"valid"`,
      starter: `function checkToken(claims, cfg, now) {
  return "valid";
}
`,
      hints: [
        "Return early as soon as one check fails, in the order given.",
        "ID tokens put the app client ID in `aud`; access tokens put it in `client_id` and have no `aud`.",
        "A token whose `exp` equals `now` has expired.",
      ],
      tests: [
        { description: "valid access token", call: `checkToken({ iss: "https://cognito-idp.eu-west-1.amazonaws.com/eu-west-1_Ab12Cd34", token_use: "access", client_id: "app1", exp: 2000 }, { region: "eu-west-1", userPoolId: "eu-west-1_Ab12Cd34", clientId: "app1", tokenUse: "access" }, 1000)`, expected: "valid" },
        { description: "issuer from another pool", call: `checkToken({ iss: "https://cognito-idp.eu-west-1.amazonaws.com/eu-west-1_Other", token_use: "access", client_id: "app1", exp: 2000 }, { region: "eu-west-1", userPoolId: "eu-west-1_Ab12Cd34", clientId: "app1", tokenUse: "access" }, 1000)`, expected: "invalid issuer" },
        { description: "ID token sent to an API", call: `checkToken({ iss: "https://cognito-idp.eu-west-1.amazonaws.com/eu-west-1_Ab12Cd34", token_use: "id", aud: "app1", exp: 2000 }, { region: "eu-west-1", userPoolId: "eu-west-1_Ab12Cd34", clientId: "app1", tokenUse: "access" }, 1000)`, expected: "wrong token_use" },
        { description: "ID token uses aud", call: `checkToken({ iss: "https://cognito-idp.eu-west-1.amazonaws.com/eu-west-1_Ab12Cd34", token_use: "id", aud: "app1", exp: 2000 }, { region: "eu-west-1", userPoolId: "eu-west-1_Ab12Cd34", clientId: "app1", tokenUse: "id" }, 1000)`, expected: "valid" },
        { description: "access token for another client", call: `checkToken({ iss: "https://cognito-idp.eu-west-1.amazonaws.com/eu-west-1_Ab12Cd34", token_use: "access", client_id: "app2", exp: 2000 }, { region: "eu-west-1", userPoolId: "eu-west-1_Ab12Cd34", clientId: "app1", tokenUse: "access" }, 1000)`, expected: "wrong client", hidden: true },
        { description: "exp equal to now is expired", call: `checkToken({ iss: "https://cognito-idp.eu-west-1.amazonaws.com/eu-west-1_Ab12Cd34", token_use: "access", client_id: "app1", exp: 1000 }, { region: "eu-west-1", userPoolId: "eu-west-1_Ab12Cd34", clientId: "app1", tokenUse: "access" }, 1000)`, expected: "expired", hidden: true },
      ],
      solution: `function checkToken(claims, cfg, now) {
  const iss = "https://cognito-idp." + cfg.region + ".amazonaws.com/" + cfg.userPoolId;
  if (claims.iss !== iss) return "invalid issuer";
  if (claims.token_use !== cfg.tokenUse) return "wrong token_use";
  const client = claims.token_use === "id" ? claims.aud : claims.client_id;
  if (client !== cfg.clientId) return "wrong client";
  if (claims.exp <= now) return "expired";
  return "valid";
}`,
      explanation: "A valid signature only proves *some* Cognito pool issued the token. The issuer check pins it to your pool, `token_use` stops ID tokens being used as API credentials, the client check stops tokens minted for another app (for example a less-trusted partner client in the same pool) from being accepted, and `exp` bounds replay. This is the same sequence `aws-jwt-verify` performs.",
    },
    {
      kind: "self-check",
      id: "design-shop-auth",
      title: "Design authentication for a shop SPA, mobile app and partner API",
      difficulty: "hard",
      language: "text",
      prompt: "A shop has a React single-page app, an iOS app, an order API on API Gateway, and partner systems that call the API server-to-server. Customers can sign in with email/password or Google; staff use the corporate Entra ID. Mobile users upload avatar images directly to S3. Describe the Cognito setup: user pools, app clients and flows, token lifetimes, scopes, API authorisation, triggers, and how avatar uploads are authorised.",
      requirements: ["Choice of pools and federation", "App clients and OAuth flows", "API authorizer and scopes", "Direct S3 access design", "At least one Lambda trigger"],
      hints: [
        "Public clients cannot keep secrets; partners can.",
        "Which component turns a user's token into AWS credentials, and how do you stop users writing to each other's folders?",
      ],
      checklist: [
        "One customer user pool with Google as a social IdP; staff federated through SAML/OIDC from Entra ID (same pool with a staff group, or a separate pool) and not given IAM users",
        "SPA and iOS app clients are public (no secret) using authorization code + PKCE; partner clients are confidential using client credentials",
        "A resource server `orders` with `orders/read` and `orders/write` scopes; partners get only the scopes they need",
        "API Gateway uses a Cognito/JWT authorizer requiring access tokens and per-route scopes; admin routes also check the staff group",
        "Access tokens are short-lived (e.g. 15 minutes) with refresh tokens; sign-out revokes refresh tokens",
        "Identity pool trusts the user pool, guest access disabled, authenticated role allows `s3:PutObject` only on `avatars/${cognito-identity.amazonaws.com:sub}/*`",
        "At least one trigger is named with its purpose, e.g. post confirmation creates the customer profile, pre token generation adds `tenant`/entitlement claims",
      ],
      solution: `User pool "shop-customers" (email as username, MFA optional, passkeys enabled)
  - Identity providers: COGNITO, Google (social), EntraID (SAML) for staff -> mapped to group "staff"
  - App clients:
      web-spa   public, code + PKCE, scopes: openid email orders/read orders/write
      ios-app   public, code + PKCE, same scopes, callback myshop://callback
      partner-x confidential, client_credentials, scopes: orders/read
  - Token lifetimes: access 15 min, id 15 min, refresh 30 days (revoked on sign-out)
  - Resource server "orders": orders/read, orders/write
  - Triggers: post confirmation -> create customer row; pre token generation -> add loyalty tier claim

API Gateway HTTP API, JWT authorizer (issuer = pool URL, audience = app client IDs)
  GET  /orders         scope orders/read
  POST /orders         scope orders/write
  POST /admin/refunds  scope orders/write + Lambda checks cognito:groups contains staff

Identity pool "shop-avatars": provider = user pool + ios-app client, unauthenticated disabled
  Authenticated role policy: s3:PutObject on arn:aws:s3:::shop-avatars/\${cognito-identity.amazonaws.com:sub}/*
  Trust policy: cognito-identity.amazonaws.com:aud = <identity pool id>, amr = authenticated`,
      explanation: "Each client type gets the flow that matches whether it can keep a secret. Scopes limit what each client application may do, groups limit what each user may do, and the API enforces both with access tokens only. The identity pool gives mobile users narrowly scoped, per-user S3 credentials, so avatar bytes never pass through the API and users cannot overwrite each other's files.",
    },
  ],

  quiz: [
    {
      id: "q-pool-types",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "A mobile app must upload files directly to S3 using the signed-in user's identity. Which Cognito component provides the AWS credentials?",
      options: ["The user pool's access token", "An identity pool", "The user pool's refresh token", "A Lambda pre token generation trigger"],
      answer: 1,
      optionNotes: ["Access tokens authorise calls to your APIs; S3 needs SigV4-signed requests with AWS credentials.", null, "Refresh tokens only obtain new user pool tokens.", "Triggers customise tokens; they do not issue AWS credentials."],
      explanation: "Identity pools exchange user pool (or other IdP) tokens for temporary IAM role credentials via STS.",
    },
    {
      id: "q-spa-flow",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which OAuth configuration should a React single-page app use with a Cognito user pool?",
      options: ["Implicit grant with a client secret", "Authorization code grant with PKCE and no client secret", "Client credentials grant", "Resource owner password flow with the secret embedded in the bundle"],
      answer: 1,
      explanation: "Browser apps are public clients: they cannot protect a secret, and PKCE protects the code exchange.",
    },
    {
      id: "q-id-token-api",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "An API that accepts either ID tokens or access tokens is following best practice, as both are signed by the same user pool.",
      answer: false,
      explanation: "APIs should accept access tokens only (`token_use: access`) and check scopes; ID tokens are for the client and have a different audience.",
    },
    {
      id: "q-validate",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which checks must an API perform on a Cognito access token? (Select all that apply)",
      options: ["Verify the RS256 signature with the pool's JWKS", "Check `iss` is the expected user pool", "Check `client_id` is an expected app client", "Check that base64 decoding succeeds, which proves authenticity", "Check `exp` is in the future"],
      answers: [0, 1, 2, 4],
      explanation: "Decoding proves nothing; signature plus issuer, client, token_use and expiry checks do.",
    },
    {
      id: "q-trigger",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Which Cognito user pool Lambda trigger lets you move users from a legacy system on their first sign-in without forcing a password reset? (two words)",
      accepted: ["user migration", "migrate user", "user migration trigger"],
      explanation: "The user migration trigger is called when a user is not found; it validates credentials against the legacy system and returns attributes so Cognito creates the user.",
    },
  ],

  recap: [
    "User pools authenticate users (direct, social, SAML/OIDC) and issue ID, access and refresh tokens; identity pools exchange tokens for temporary AWS credentials.",
    "Web and mobile apps are public clients: authorization code + PKCE, no secret. Services use client credentials with resource-server scopes.",
    "APIs accept access tokens only and verify signature (JWKS), iss, token_use, client_id and exp, then authorise with scopes and groups.",
    "Lambda triggers customise sign-up, sign-in, messages, token claims and migration; keep them fast and idempotent.",
    "Already-issued access tokens stay valid until expiry, so keep them short-lived and revoke refresh tokens on sign-out.",
  ],

  flashcards: [
    { id: "fc-pools", kind: "definition", front: "User pool vs identity pool", back: "User pool: directory + OIDC provider issuing JWTs. Identity pool: exchanges tokens for temporary AWS (IAM role) credentials." },
    { id: "fc-tokens", kind: "concept", front: "ID token vs access token", back: "ID token: user identity for the client (`aud` = client). Access token: authorises API calls (`scope`, `client_id`, `token_use: access`)." },
    { id: "fc-jwks", kind: "syntax", front: "Cognito JWKS URL", back: "`https://cognito-idp.<region>.amazonaws.com/<userPoolId>/.well-known/jwks.json`" },
    { id: "fc-decode", kind: "mistake", front: "Authorising on a decoded but unverified JWT", back: "Anyone can forge the payload. Verify the signature and the iss, token_use, client and exp claims first." },
    { id: "fc-revocation", kind: "interview", front: "Why can a removed admin still act as admin for a while?", back: "Their unexpired access token still contains the old group claim; group changes appear only in new tokens. Use short token lifetimes and revoke refresh tokens." },
  ],

  references: [
    { label: "What is Amazon Cognito?", url: "https://docs.aws.amazon.com/cognito/latest/developerguide/what-is-amazon-cognito.html" },
    { label: "Understanding user pool JSON web tokens", url: "https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-with-identity-providers.html" },
    { label: "Verifying a JSON web token", url: "https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-verifying-a-jwt.html" },
    { label: "User pool Lambda triggers", url: "https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-working-with-lambda-triggers.html" },
    { label: "Identity pools", url: "https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-identity.html" },
    { label: "aws-jwt-verify (GitHub)", url: "https://github.com/awslabs/aws-jwt-verify" },
  ],
};

export default amazonCognito;
