import type { Module } from "@/types/content";
import authenticationAndPasswordHashing from "../lessons/authentication-and-security/authentication-and-password-hashing";
import jwt from "../lessons/authentication-and-security/jwt";
import webSecurityEssentials from "../lessons/authentication-and-security/web-security-essentials";

const authenticationAndSecurity: Module = {
  slug: "authentication-and-security",
  title: "Authentication and Security",
  level: "intermediate",
  introduction: `Once an API is reachable, the first questions are *who is calling* and *what may they do*, and the second is *what will attackers try*. This module starts with authentication fundamentals: sessions versus tokens, storing passwords with scrypt or Argon2id, and authorization middleware. It then dissects JSON Web Tokens, including the verification rules that prevent forged tokens and refresh-token rotation. It finishes with the baseline every public service needs: security headers, CORS, rate limiting, schema validation, prototype-pollution defence and safe file uploads, mapped to the OWASP Top 10.`,
  objectives: [
    "Store and verify passwords with a slow, salted hash and implement safe login flows",
    "Choose between cookie sessions and JWTs, and verify JWTs with pinned algorithms and claims",
    "Configure helmet, CORS and rate limiting correctly for a service behind a load balancer",
    "Validate all untrusted input and accept file uploads without trusting client metadata",
  ],
  lessons: [authenticationAndPasswordHashing, jwt, webSecurityEssentials],
  quiz: [
    {
      id: "m-sec-password-hash",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which is an appropriate way to store user passwords?",
      options: [
        "SHA-256 of the password",
        "AES-encrypted password with a key in an environment variable",
        "scrypt or Argon2id with a per-user random salt and tuned cost parameters",
        "bcrypt-compatible MD5 with a global salt",
      ],
      answer: 2,
      explanation: "Password hashing must be slow and salted per user so offline guessing is expensive. Fast hashes and reversible encryption are both inappropriate.",
      optionNotes: ["Fast hashes allow billions of guesses per second on a GPU.", "Encryption is reversible; a leaked key exposes every password.", null, "MD5 is fast and a global salt does not prevent cross-user precomputation."],
    },
    {
      id: "m-sec-jwt-verify",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "When verifying an access-token JWT, what should the server enforce? (Select all that apply)",
      options: [
        "An explicit allow-list of algorithms",
        "The signature with the expected key",
        "`exp` (and usually `iss` and `aud`)",
        "That the token is valid Base64 only, because the payload is encrypted",
      ],
      answers: [0, 1, 2],
      explanation: "Pin algorithms, verify the signature and check registered claims. A standard JWS payload is only Base64url-encoded, not encrypted, so it must never contain secrets.",
    },
    {
      id: "m-sec-cors",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Setting `cors({ origin: true, credentials: true })` is safe because the server still checks the session cookie.",
      answer: false,
      explanation: "Reflecting every origin with credentials lets any website make authenticated requests from the user's browser and read the responses. Use an explicit allow-list.",
    },
    {
      id: "m-sec-rate-limit",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Attackers try one leaked password against each of 100,000 accounts from thousands of IPs (credential stuffing). Which combination helps most?",
      options: [
        "A per-IP limit of 1,000 requests per minute only",
        "Per-account and per-IP login limits in a shared store, breached-password checks and alerting on failed-login rates",
        "A stricter CORS policy",
        "Longer JWT expiry so users log in less often",
      ],
      answer: 1,
      explanation: "Distributed attacks evade per-IP limits alone. Per-account limits, breached-password checks (and MFA) plus monitoring address the attack; CORS has no effect on non-browser clients.",
    },
    {
      id: "m-sec-mass-assign",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`PATCH /users/me` runs `users.update(req.user.id, req.body)`. Which OWASP-style issue does this create?",
      options: ["Cross-site scripting", "Mass assignment leading to broken access control (e.g. setting `role`)", "Server-side request forgery", "Clickjacking"],
      answer: 1,
      explanation: "Unvalidated bodies let clients write fields they must not control. Validate with a schema and pass only the parsed, allowed fields.",
    },
  ],
  assignment: {
    title: "Secure account service",
    brief: "Build an Express 5 account service with registration, login, logout, profile updates and avatar upload that would pass a basic security review.",
    requirements: [
      "Passwords hashed with scrypt (or Argon2id) and a per-user salt; login returns identical errors for unknown users and wrong passwords",
      "Short-lived access JWTs verified with a pinned algorithm, issuer and audience, plus rotating refresh tokens stored server-side",
      "helmet, an origin allow-list CORS configuration with credentials, and `trust proxy` set for one load balancer",
      "Global and per-account login rate limits backed by Redis, returning 429 with Retry-After",
      "Zod (or similar) validation on every body and query, with unknown fields stripped",
      "Avatar upload limited to 2 MB, verified by magic bytes against an allow-list and stored under a random key outside the web root",
    ],
    acceptanceCriteria: [
      "A JWT signed with `alg: none` or with a different algorithm is rejected with 401",
      "Six login attempts for the same account within 15 minutes produce a 429 on the sixth, even from different IPs",
      "`PATCH /users/me` with `{ \"role\": \"admin\" }` does not change the role",
      "An HTML file renamed to `.png` is rejected with 415, and a 3 MB file with 413",
      "A request from an origin not on the allow-list receives no `Access-Control-Allow-Origin` header",
      "Reusing a rotated refresh token revokes the whole token family",
    ],
    stretchGoals: [
      "Add TOTP-based multi-factor authentication",
      "Check new passwords against the Have I Been Pwned k-anonymity API",
      "Run an OWASP ZAP baseline scan in CI and fix its findings",
    ],
  },
  summary: [
    "Authentication proves identity, authorization decides permissions; both run on every request.",
    "Passwords are stored with slow, salted hashes and compared in constant time.",
    "JWTs are signed, not encrypted: pin algorithms, verify claims, keep them short-lived and rotate refresh tokens.",
    "Baseline web security: helmet headers, allow-listed CORS, shared-store rate limits, schema validation and safe uploads.",
  ],
};

export default authenticationAndSecurity;
