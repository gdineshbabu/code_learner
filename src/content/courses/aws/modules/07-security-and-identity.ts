import type { Module } from "@/types/content";
import iamIdentitiesAndRoles from "../lessons/security-and-identity/iam-identities-and-roles";
import iamPoliciesAndEvaluation from "../lessons/security-and-identity/iam-policies-and-evaluation";
import kmsSecretsManagerAndParameterStore from "../lessons/security-and-identity/kms-secrets-manager-and-parameter-store";
import amazonCognito from "../lessons/security-and-identity/amazon-cognito";

const securityAndIdentity: Module = {
  slug: "security-and-identity",
  title: "Security and Identity: IAM, KMS, Secrets and Cognito",
  level: "intermediate",
  introduction: "Every AWS API call is authenticated and authorised, every piece of stored data can be encrypted under keys you control, and every application needs somewhere safe to keep credentials and a way to sign in its own users. This module covers the identity and data-protection services that sit underneath everything else in the course. IAM decides which principals exist (root, users, roles, federated identities) and what they may do (policies, SCPs, boundaries and the evaluation logic). KMS provides keys and envelope encryption for data at rest, Secrets Manager and Parameter Store keep credentials and configuration out of code, and Amazon Cognito authenticates your application's end users and issues the tokens your APIs check. All examples are simulations: no AWS account is needed.",
  objectives: [
    "Give humans, workloads, CI pipelines and other accounts access through roles and federation instead of long-term keys",
    "Write least-privilege identity and resource policies and predict the result of IAM policy evaluation, including SCPs and boundaries",
    "Encrypt data with KMS customer managed keys, envelope encryption and encryption context, and control key use with key policies",
    "Store, rotate and inject secrets and configuration with Secrets Manager and Parameter Store",
    "Authenticate application users with Cognito user pools, validate their tokens in APIs, and use identity pools for scoped AWS access",
  ],
  lessons: [iamIdentitiesAndRoles, iamPoliciesAndEvaluation, kmsSecretsManagerAndParameterStore, amazonCognito],
  quiz: [
    {
      id: "m07-role-vs-user",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A Node.js service on EC2 needs to read from S3. What is the recommended way to give it credentials?",
      options: ["Create an IAM user and put its access keys in environment variables", "Attach an IAM role through an instance profile and let the SDK fetch temporary credentials", "Use the root user's access keys", "Store access keys in Parameter Store and read them at start-up"],
      answer: 1,
      optionNotes: ["Long-term keys leak and must be rotated manually.", null, "The root user should have no access keys at all.", "Still long-term keys; it only moves the problem."],
      explanation: "Instance profiles deliver automatically rotated temporary credentials via IMDSv2; nothing long-lived is stored.",
    },
    {
      id: "m07-evaluation",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "If an identity policy allows `s3:GetObject` but an SCP on the account's OU does not allow it, the request is still allowed because the identity policy is more specific.",
      answer: false,
      explanation: "SCPs set the maximum permissions for principals in member accounts. An action not allowed by the SCPs is implicitly denied regardless of identity policies.",
    },
    {
      id: "m07-kms-access",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A role in account B has `s3:GetObject` on a bucket in account A (granted by the bucket policy) but reads fail with AccessDenied. Objects are encrypted with a customer managed KMS key in account A. What is missing?",
      options: ["Nothing; the bucket policy is enough", "The key policy in A must allow account B (or the role) to `kms:Decrypt`, and B's IAM policy must allow it too", "The object must be re-uploaded with SSE-S3 by B", "Account B must create its own KMS key with the same ID"],
      answer: 1,
      explanation: "Cross-account KMS use needs both the key policy (resource side) and the caller's IAM policy (identity side) to allow the operation.",
    },
    {
      id: "m07-secrets-choice",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which statements about Secrets Manager and Parameter Store are correct? (Select all that apply)",
      options: ["Secrets Manager can rotate RDS credentials automatically", "Parameter Store SecureString values are encrypted with KMS", "Parameter Store has built-in Lambda rotation like Secrets Manager", "Parameter Store can reference Secrets Manager secrets via `/aws/reference/secretsmanager/`"],
      answers: [0, 1, 3],
      explanation: "Rotation is a Secrets Manager feature; Parameter Store offers hierarchies, SecureString encryption and references to Secrets Manager.",
    },
    {
      id: "m07-cognito-token",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "An API Gateway route protected by a Cognito authorizer must allow only partner systems with the `orders/read` scope. Which token should partners send?",
      options: ["An ID token from the hosted login page", "An access token obtained with the client credentials grant for the `orders/read` scope", "A refresh token", "Identity pool AWS credentials"],
      answer: 1,
      explanation: "Machine-to-machine clients use the client credentials grant against a resource server's scopes and send the resulting access token.",
    },
    {
      id: "m07-confused-deputy",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which condition key does a role trust policy require from a third-party vendor to prevent the confused deputy problem?",
      accepted: ["sts:ExternalId", "ExternalId"],
      explanation: "The vendor passes a per-customer ExternalId on AssumeRole and the trust policy requires it.",
    },
  ],
  assignment: {
    title: "Security baseline for a multi-account SaaS application",
    brief: "A SaaS company runs a customer-facing web app (React SPA + API Gateway + Lambda + Aurora PostgreSQL + S3 for customer documents) across a `dev`, a `prod` and a `security` account in AWS Organizations, deployed from GitHub Actions. Design its identity and data-protection baseline and prove key parts with JavaScript simulations from this module.",
    requirements: [
      "Human access through IAM Identity Center with at least three permission sets and the accounts they apply to; root user handling for every account",
      "A GitHub Actions OIDC deploy role per environment with a trust policy pinned to repository and environment, and a least-privilege permissions policy",
      "Two SCPs: one denying actions outside approved Regions (with exemptions for global services) and one protecting CloudTrail and KMS keys from deletion",
      "A customer managed KMS key for customer documents with a key policy separating administrators from users and using `kms:ViaService`",
      "Aurora credentials in Secrets Manager with a rotation strategy and justification, plus application configuration in a Parameter Store hierarchy",
      "A Cognito user pool design (app clients, flows, scopes, token lifetimes, one trigger) and the API authorisation rules",
      "A JavaScript simulation that evaluates at least five access requests against your SCP + identity policy + resource policy and prints Allow/Deny with the reason",
    ],
    acceptanceCriteria: [
      "No IAM users with long-term access keys exist in the design",
      "Every trust policy has a condition that limits who can assume the role (sub, ExternalId, SourceArn or aud)",
      "Encrypted documents cannot be read by a principal that has S3 permissions but no KMS permission, and the simulation shows this",
      "APIs accept only Cognito access tokens and check scopes; the SPA uses authorization code + PKCE",
      "Secrets are injected at runtime and cached; nothing sensitive appears in code, images or plain environment variables",
    ],
    stretchGoals: [
      "Add ABAC: tag-based access so developers can manage only Lambda functions tagged with their team",
      "Use IAM Access Analyzer policy validation and custom policy checks in the CI pipeline to block policies that grant new permissions without review",
    ],
  },
  summary: [
    "Humans federate through IAM Identity Center, workloads assume roles, CI uses OIDC federation; nobody should hold long-term access keys.",
    "IAM evaluation: explicit Deny wins; an action must be allowed by every applicable guardrail (SCPs, boundaries, session policies) and by an identity or resource policy.",
    "KMS protects data with envelope encryption; key policies are the root of trust, encryption context binds ciphertext to its purpose, and deletion is irreversible.",
    "Secrets Manager stores and rotates credentials; Parameter Store holds hierarchical configuration and SecureStrings; inject both at runtime and cache them.",
    "Cognito user pools authenticate end users and issue JWTs that APIs must fully validate; identity pools exchange them for scoped AWS credentials.",
  ],
};

export default securityAndIdentity;
