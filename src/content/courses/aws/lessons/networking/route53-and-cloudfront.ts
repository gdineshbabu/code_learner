import type { Lesson } from "@/types/content";

const route53AndCloudfront: Lesson = {
  slug: "route53-and-cloudfront",
  title: "Route 53 DNS and CloudFront CDN: Routing Users to the Edge",
  level: "intermediate",
  minutes: 45,
  summary: "Resolve your domain with Route 53 (hosted zones, alias records, routing policies, health checks) and deliver content fast and securely with CloudFront (edge caching, cache keys, origins, OAC, invalidations and edge functions).",
  objectives: [
    "Create hosted zones and choose between alias, A/AAAA and CNAME records",
    "Pick a Route 53 routing policy (simple, weighted, latency, failover, geolocation, geoproximity, multivalue) for a scenario",
    "Explain how CloudFront caches content, what forms the cache key and how TTLs are chosen",
    "Serve a private S3 bucket and an ALB behind one CloudFront distribution",
    "Decide between invalidation and versioned file names",
  ],
  keyConcepts: ["Hosted zone", "Alias record", "TTL", "Routing policies", "Health checks", "CloudFront distribution", "Edge location", "Cache key", "Cache policy", "Origin Access Control", "Invalidation", "CloudFront Functions"],

  what: `**Amazon Route 53** is AWS's highly available DNS service (the name refers to DNS port 53). It hosts your domain's records in **hosted zones** (public for internet names, private for names inside VPCs), registers domains, and can route users based on latency, geography, weights and **health checks**. AWS offers a 100% availability SLA for Route 53 DNS queries.

**Amazon CloudFront** is AWS's **content delivery network (CDN)**. A **distribution** serves your content from hundreds of **edge locations** worldwide, caching responses close to users and fetching misses from **origins** such as S3 buckets, ALBs, API Gateway or any HTTP server. Together they form the front door of most AWS architectures: Route 53 answers "where is example.com?" and CloudFront answers the request from the nearest edge.`,

  why: `Users are far from your Region. A round trip from Sydney to us-east-1 takes about 200 ms; a page that needs 30 requests feels slow. CloudFront:

- **caches** static assets (and cacheable API responses) at the edge, cutting latency and origin load;
- keeps **TLS and TCP connections** to the origin warm over the AWS backbone, speeding up even uncacheable requests;
- absorbs **DDoS** traffic (AWS Shield Standard is included) and integrates with **AWS WAF**;
- usually lowers **data transfer** cost compared with serving directly from S3 or EC2.

Route 53 gives you **DNS-level control**: send users to the closest Region, shift 10% of traffic to a new stack, or fail over to a standby Region when health checks fail.`,

  how: `### DNS resolution

A browser asks a **recursive resolver** (ISP, 1.1.1.1, or the VPC resolver) for \`www.example.com\`. The resolver walks root → \`.com\` TLD → the domain's **authoritative name servers** (the four Route 53 name servers listed in the hosted zone's NS record, which you set at your registrar). Route 53 returns the record; the resolver caches it for the record's **TTL**.

### Alias records

An **alias** record is a Route 53 extension that points a name at an AWS resource (CloudFront distribution, ALB, S3 website, API Gateway, another record). Unlike a CNAME it works at the **zone apex** (\`example.com\`), automatically follows the target's changing IPs, and queries to AWS targets are free.

### CloudFront request flow

1. DNS for \`www.example.com\` (alias → \`d111.cloudfront.net\`) returns the IPs of a nearby edge location.
2. The edge computes the **cache key** (by default host + path; plus whatever query strings, headers and cookies your **cache policy** includes) and looks it up.
3. **Hit:** return the cached object. **Miss:** forward to a **regional edge cache**, then to the origin (optionally via **Origin Shield**), cache the response according to its TTL and return it.`,

  subtopics: [
    {
      title: "Route 53 record types and routing policies",
      body: `Common records: **A/AAAA** (IPv4/IPv6), **CNAME** (alias to another name; not allowed at the apex), **MX**, **TXT** (verification, SPF), **NS** and **SOA**, **CAA** (which CAs may issue certificates).

| Policy | Use |
|---|---|
| Simple | one resource |
| Weighted | split traffic by weight (canary, A/B) |
| Latency | send users to the Region with lowest latency |
| Failover | primary/secondary with health checks (active-passive DR) |
| Geolocation | by user continent/country/state (compliance, localisation) |
| Geoproximity | by distance with adjustable bias (traffic flow) |
| Multivalue answer | up to 8 healthy records, client-side spreading |
| IP-based | by client CIDR (e.g. ISP-specific routing) |

**Health checks** probe endpoints from multiple locations (or watch a CloudWatch alarm) and remove unhealthy records from answers.`,
    },
    {
      title: "TTL trade-offs",
      body: `TTL controls how long resolvers cache an answer. Long TTLs (1 day) reduce query cost and latency but make changes slow to propagate; short TTLs (60 s) allow fast failover and migrations at a higher query volume. Before a planned migration, lower the TTL at least one old-TTL period in advance. Alias records to AWS resources use the target's TTL (60 s for ELB).`,
    },
    {
      title: "Cache policies, origin request policies and TTLs",
      body: `A **cache policy** defines the cache key and TTL bounds (min, default, max). An **origin request policy** defines extra values forwarded to the origin **without** being part of the cache key. Keep the cache key minimal: including all headers or cookies makes every request unique and destroys the hit ratio. The origin's \`Cache-Control: max-age\` / \`s-maxage\` headers set the TTL within the policy's bounds; without them, the default TTL (24 hours in the managed CachingOptimized policy) applies. Use the managed **CachingDisabled** policy for dynamic API paths.`,
    },
    {
      title: "Origins, OAC and edge compute",
      body: `A distribution has one or more **origins** and **cache behaviors** that map path patterns to origins: \`/api/*\` → ALB (caching disabled, all viewer headers forwarded via an origin request policy), \`/*\` → S3. For S3, **Origin Access Control (OAC)** signs requests with SigV4 so the bucket can stay private and allow only that distribution (it replaces the legacy Origin Access Identity). **CloudFront Functions** (lightweight JavaScript at viewer request/response, sub-millisecond) handle redirects, header rewrites and URL normalisation; **Lambda@Edge** (Node.js/Python, also origin events, network access) handles heavier logic. CloudFront also supports **signed URLs and signed cookies** for private content.`,
    },
  ],

  syntax: {
    body: "Route 53 alias record and a CloudFront invalidation with the AWS CLI (display-only):",
    code: {
      language: "bash",
      code: `cat > change.json <<'EOF'
{
  "Changes": [{
    "Action": "UPSERT",
    "ResourceRecordSet": {
      "Name": "example.com",
      "Type": "A",
      "AliasTarget": {
        "HostedZoneId": "Z2FDTNDATAQYW2",
        "DNSName": "d111111abcdef8.cloudfront.net",
        "EvaluateTargetHealth": false
      }
    }
  }]
}
EOF
aws route53 change-resource-record-sets --hosted-zone-id Z0123456789ABC --change-batch file://change.json
# { "ChangeInfo": { "Status": "PENDING", ... } }   -> INSYNC within ~60 s

aws cloudfront create-invalidation --distribution-id E1ABCDEF --paths "/index.html" "/assets/*"
# { "Invalidation": { "Status": "InProgress", ... } }`,
    },
  },

  examples: [
    {
      id: "weighted-routing",
      title: "Weighted and failover DNS answers",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const records = [
  { id: "blue", value: "blue-alb.example.net", weight: 80, healthy: true },
  { id: "green", value: "green-alb.example.net", weight: 20, healthy: true },
];

// Route 53 picks a record with probability weight / sum(weights of healthy records)
function weightedShares(recs) {
  const healthy = recs.filter((r) => r.healthy && r.weight > 0);
  const total = healthy.reduce((s, r) => s + r.weight, 0);
  return Object.fromEntries(healthy.map((r) => [r.id, Math.round((r.weight / total) * 100) + "%"]));
}

console.log(weightedShares(records));
records[0].healthy = false; // health check on blue fails
console.log(weightedShares(records));

function failover(primary, secondary) {
  return primary.healthy ? primary.value : secondary.value;
}
console.log(failover({ value: "eu-west-1 ALB", healthy: false }, { value: "eu-central-1 ALB", healthy: true }));`,
      expectedOutput: `{ blue: '80%', green: '20%' }
{ green: '100%' }
eu-central-1 ALB`,
      explanation: "With health checks attached, Route 53 stops returning unhealthy records, so traffic shifts automatically. Clients still cache the old answer for up to the TTL, which is why failover records use short TTLs.",
    },
    {
      id: "cache-key",
      title: "How the cache key decides hits and misses",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function makeCache(policy) {
  const store = new Map();
  let hits = 0, misses = 0;
  function key(req) {
    const qs = policy.queryStrings === "all"
      ? Object.entries(req.query).sort().map(([k, v]) => k + "=" + v).join("&")
      : policy.queryStrings.filter((k) => k in req.query).map((k) => k + "=" + req.query[k]).join("&");
    const headers = policy.headers.map((h) => h + ":" + (req.headers[h] || "")).join("|");
    return req.path + "?" + qs + "#" + headers;
  }
  return {
    get(req) {
      const k = key(req);
      if (store.has(k)) hits++; else { misses++; store.set(k, "body"); }
    },
    stats: () => ({ hits, misses, ratio: Math.round((hits / (hits + misses)) * 100) + "%" }),
  };
}

const requests = [];
for (let i = 0; i < 100; i++) {
  requests.push({
    path: "/products",
    query: { page: String(1 + (i % 2)), utm_source: "ad" + i },
    headers: { "user-agent": "browser-" + (i % 10) },
  });
}

const naive = makeCache({ queryStrings: "all", headers: ["user-agent"] });
const tuned = makeCache({ queryStrings: ["page"], headers: [] });
requests.forEach((r) => { naive.get(r); tuned.get(r); });
console.log("all query strings + User-Agent:", naive.stats());
console.log("only ?page in the key:        ", tuned.stats());`,
      expectedOutput: `all query strings + User-Agent: { hits: 0, misses: 100, ratio: '0%' }
only ?page in the key:         { hits: 98, misses: 2, ratio: '98%' }`,
      explanation: "Tracking parameters like `utm_source` and high-cardinality headers like User-Agent make every request a unique cache key. Including only the values that change the response (here `page`) turns a 0% hit ratio into 98%.",
    },
    {
      id: "ttl-propagation",
      title: "How long until everyone sees a DNS change?",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Resolvers cached the old answer at random times within the last TTL window.
// Worst case: a resolver cached it just before the change.
function migrationPlan({ currentTtl, lowTtl }) {
  return [
    "T-" + currentTtl + "s: lower TTL from " + currentTtl + "s to " + lowTtl + "s",
    "T+0: change the record (old answers expire within " + currentTtl + "s of lowering)",
    "T+" + lowTtl + "s: all well-behaved resolvers use the new value",
    "later: raise TTL back to " + currentTtl + "s",
  ];
}

migrationPlan({ currentTtl: 86400, lowTtl: 60 }).forEach((step) => console.log(step));

const worstCaseWithoutPlanning = 86400 / 3600;
console.log("Without lowering first, stale answers can persist for", worstCaseWithoutPlanning, "hours");`,
      expectedOutput: `T-86400s: lower TTL from 86400s to 60s
T+0: change the record (old answers expire within 86400s of lowering)
T+60s: all well-behaved resolvers use the new value
later: raise TTL back to 86400s
Without lowering first, stale answers can persist for 24 hours`,
      explanation: "DNS has no push invalidation: you can only wait for caches to expire. Lowering the TTL one full old-TTL period ahead of a migration guarantees that, at cut-over time, no resolver holds the answer longer than the new short TTL. Some resolvers ignore TTLs, so keep the old endpoint running a while longer.",
    },
    {
      id: "versioned-assets",
      title: "Real-world: versioned asset names instead of invalidations",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Build tools emit content-hashed names; HTML references them and is cached briefly
function hashContent(text) {
  let h = 2166136261; // FNV-1a 32-bit
  for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(16).padStart(8, "0").slice(0, 8);
}

function buildAssets(files) {
  return files.map(({ name, content }) => {
    const [base, ext] = name.split(".");
    return {
      path: "/assets/" + base + "." + hashContent(content) + "." + ext,
      cacheControl: "public, max-age=31536000, immutable",
    };
  });
}

const v1 = buildAssets([{ name: "app.js", content: "console.log(1)" }]);
const v2 = buildAssets([{ name: "app.js", content: "console.log(2)" }]);
console.log(v1[0].path !== v2[0].path ? "new URL on change: no invalidation needed" : "same URL");
console.log(v1[0].cacheControl);
console.log("index.html -> Cache-Control: no-cache (revalidate every time)");`,
      expectedOutput: `new URL on change: no invalidation needed
public, max-age=31536000, immutable
index.html -> Cache-Control: no-cache (revalidate every time)`,
      explanation: "Content-hashed file names let you cache assets for a year at the edge and in browsers, while short-lived HTML points to the new names after each deploy. Invalidations still exist (first 1,000 paths per month free, then charged per path) but take time and do not clear browser caches.",
    },
  ],

  visualization: {
    id: "aws-architecture",
    caption: "Trace a request: Route 53 resolves the domain to CloudFront, the edge serves cached static assets from S3, and dynamic `/api/*` requests continue to the ALB in the VPC. Note which hops are cached and which reach the Region.",
  },

  internals: `### Route 53

Route 53 serves queries from a global anycast network of DNS servers; each hosted zone gets four name servers on different TLDs (\`.com\`, \`.net\`, \`.org\`, \`.co.uk\`) for resilience. Health checkers run in many Regions and a record is considered healthy when enough checkers agree. Changes propagate to all Route 53 servers typically within 60 seconds (\`GetChange\` reports \`INSYNC\`).

### CloudFront tiers

CloudFront has hundreds of **points of presence** plus a smaller set of **regional edge caches** with larger capacity. A miss at a PoP checks the regional edge cache before going to the origin; enabling **Origin Shield** adds one more designated caching layer in front of the origin to collapse requests from all regions into one. Edges also collapse simultaneous requests for the same uncached object into a single origin fetch.

### TLS and protocols

CloudFront terminates TLS at the edge (certificates for custom domains must be in ACM in **us-east-1**), supports HTTP/2 and HTTP/3 (QUIC) to viewers, and reuses persistent connections to origins. Distribution configuration changes deploy to all edges, which usually takes a few minutes.

> [!NOTE]
> CloudFront Functions run in a restricted JavaScript runtime (no network, ~1 ms budget, 10 KB code) at every edge location, while Lambda@Edge runs full Lambda functions in regional edge caches. Choose Functions for header and URL manipulation and Lambda@Edge for anything needing network calls or larger code.`,

  mistakes: [
    {
      title: "CNAME at the zone apex",
      explanation: "DNS forbids a CNAME at the apex (`example.com`) because it would conflict with SOA and NS records. In Route 53 use an alias A/AAAA record pointing to the CloudFront distribution or ALB.",
      wrong: { language: "text", code: `example.com.  CNAME  d111111abcdef8.cloudfront.net.` },
      right: { language: "text", code: `example.com.  A (alias)     d111111abcdef8.cloudfront.net.\nexample.com.  AAAA (alias)  d111111abcdef8.cloudfront.net.` },
    },
    {
      title: "Forwarding all headers, cookies and query strings",
      explanation: "Adding everything to the cache key makes nearly every request unique, so CloudFront effectively proxies every request to the origin. Include only values that change the response; forward others to the origin with an origin request policy.",
    },
    {
      title: "Requesting the CloudFront certificate in the wrong Region",
      explanation: "CloudFront only uses ACM certificates from us-east-1 (N. Virginia). A certificate created in eu-west-1 will not appear in the distribution settings.",
    },
    {
      title: "Relying on invalidations for every deploy",
      explanation: "Invalidating `/*` on each deploy is slow, costs money beyond the free tier and leaves browser caches stale. Use content-hashed asset names with long TTLs and short TTLs for HTML.",
    },
  ],

  bestPractices: [
    "Use alias records for AWS targets (free queries, works at the apex, follows IP changes).",
    "Lower TTLs ahead of planned migrations; keep failover records on short TTLs with health checks.",
    "Serve S3 content through CloudFront with Origin Access Control and keep the bucket private.",
    "Use separate cache behaviors for static (long TTL, minimal cache key) and dynamic paths (CachingDisabled).",
    "Emit `Cache-Control` headers from origins and use content-hashed asset names.",
    "Attach AWS WAF to the distribution and restrict the ALB origin to CloudFront (managed prefix list plus a secret header).",
    "Monitor cache hit rate, 4xx/5xx error rates and origin latency in CloudFront metrics.",
  ],

  interview: [
    {
      question: "What is the difference between an alias record and a CNAME in Route 53?",
      answer: "A CNAME maps a name to another name and cannot exist at the zone apex or alongside other records with the same name; the resolver must perform another lookup. An alias is a Route 53 feature that maps a name directly to an AWS resource (CloudFront, ELB, S3 website, API Gateway, another record in the zone), returns A/AAAA answers, works at the apex, tracks IP changes and incurs no query charge for AWS targets.",
      level: "beginner",
    },
    {
      question: "Your CloudFront cache hit ratio is 5%. How do you investigate and improve it?",
      answer: "Check the cache policy: which headers, cookies and query strings are in the cache key; tracking parameters and User-Agent/Authorization headers fragment the cache. Check origin Cache-Control headers (no-store, private or max-age=0 prevent caching). Look at the CloudFront cache statistics and popular objects reports. Fix by narrowing the cache key, moving forwarded-only values to an origin request policy, setting sensible max-age on responses, normalising URLs with CloudFront Functions and enabling Origin Shield for multi-region audiences.",
      level: "intermediate",
    },
    {
      question: "Design active-passive multi-Region failover for a web app using Route 53.",
      answer: "Create failover routing records: primary alias to the eu-west-1 ALB with EvaluateTargetHealth or a Route 53 health check on a deep /health endpoint; secondary alias to the standby Region's ALB. Use short TTLs (60 s). Data must be replicated (Aurora Global Database, DynamoDB global tables, S3 CRR). Test failover regularly. For tighter control, Route 53 Application Recovery Controller provides readiness checks and routing controls so failover is an explicit, reliable switch rather than health-check driven.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cache-key-builder",
      title: "Build a CloudFront-style cache key",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `cacheKey(req, policy)`. `req` is `{ path, query, headers }` (objects of strings); `policy` is `{ queryStrings: string[], headers: string[] }`. Return `path` followed by `?` and the **allowed** query parameters sorted by name as `k=v` joined with `&`, then `|` and the allowed headers (lower-cased names, in policy order) as `name:value` joined with `,`. Missing values are omitted.",
      requirements: ["Only allowed query strings", "Sort query parameters by name", "Header names lower-cased", "Omit missing values"],
      input: `cacheKey({ path: "/p", query: { b: "2", a: "1", utm: "x" }, headers: { "Accept-Language": "de" } }, { queryStrings: ["b", "a"], headers: ["Accept-Language"] })`,
      expectedOutput: `'/p?a=1&b=2|accept-language:de'`,
      starter: `function cacheKey(req, policy) {
  const qs = Object.entries(req.query).map(([k, v]) => k + "=" + v).join("&");
  return req.path + "?" + qs + "|";
}
`,
      hints: [
        "Filter `policy.queryStrings` to those present in `req.query`, then sort.",
        "Header lookup should be case-insensitive: build a lower-cased copy of `req.headers` first.",
      ],
      tests: [
        { description: "filters and sorts", call: `cacheKey({ path: "/p", query: { b: "2", a: "1", utm: "x" }, headers: { "Accept-Language": "de" } }, { queryStrings: ["b", "a"], headers: ["Accept-Language"] })`, expected: "/p?a=1&b=2|accept-language:de" },
        { description: "nothing allowed", call: `cacheKey({ path: "/x", query: { q: "1" }, headers: { Cookie: "s=1" } }, { queryStrings: [], headers: [] })`, expected: "/x?|" },
        { description: "missing values omitted", call: `cacheKey({ path: "/x", query: {}, headers: {} }, { queryStrings: ["page"], headers: ["origin"] })`, expected: "/x?|" },
        { description: "case-insensitive headers", call: `cacheKey({ path: "/", query: { page: "3" }, headers: { origin: "https://a.com" } }, { queryStrings: ["page"], headers: ["Origin"] })`, expected: "/?page=3|origin:https://a.com", hidden: true },
      ],
      solution: `function cacheKey(req, policy) {
  const qs = policy.queryStrings
    .filter((k) => k in req.query)
    .sort()
    .map((k) => k + "=" + req.query[k])
    .join("&");
  const lower = Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k.toLowerCase(), v]));
  const hs = policy.headers
    .map((h) => h.toLowerCase())
    .filter((h) => h in lower)
    .map((h) => h + ":" + lower[h])
    .join(",");
  return req.path + "?" + qs + "|" + hs;
}`,
      explanation: "The cache key is the identity of a cached object. Normalising it (allowlist, sorted parameters, case-insensitive headers) maximises hits while still separating responses that genuinely differ.",
    },
    {
      kind: "code",
      id: "latency-routing",
      title: "Latency-based routing with health checks",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `latencyRoute(endpoints, latencies)` where `endpoints` is `[{ region, healthy }]` and `latencies` maps region → measured latency (ms) for the user. Return the `region` of the **healthy** endpoint with the lowest latency, or `null` if none is healthy.",
      requirements: ["Ignore unhealthy endpoints", "Pick lowest latency", "Return null when none is healthy"],
      input: `latencyRoute([{ region: "us-east-1", healthy: true }, { region: "eu-west-1", healthy: true }], { "us-east-1": 90, "eu-west-1": 20 })`,
      expectedOutput: `'eu-west-1'`,
      starter: `function latencyRoute(endpoints, latencies) {
  return endpoints[0].region;
}
`,
      hints: ["Filter by `healthy` first.", "Reduce over the remaining endpoints comparing `latencies[e.region]`."],
      tests: [
        { description: "closest region", call: `latencyRoute([{ region: "us-east-1", healthy: true }, { region: "eu-west-1", healthy: true }], { "us-east-1": 90, "eu-west-1": 20 })`, expected: "eu-west-1" },
        { description: "skip unhealthy", call: `latencyRoute([{ region: "us-east-1", healthy: true }, { region: "eu-west-1", healthy: false }], { "us-east-1": 90, "eu-west-1": 20 })`, expected: "us-east-1" },
        { description: "none healthy", call: `latencyRoute([{ region: "us-east-1", healthy: false }], { "us-east-1": 90 })`, expected: null },
        { description: "three regions", call: `latencyRoute([{ region: "a", healthy: true }, { region: "b", healthy: true }, { region: "c", healthy: true }], { a: 50, b: 70, c: 10 })`, expected: "c", hidden: true },
      ],
      solution: `function latencyRoute(endpoints, latencies) {
  const healthy = endpoints.filter((e) => e.healthy);
  if (healthy.length === 0) return null;
  return healthy.reduce((best, e) => (latencies[e.region] < latencies[best.region] ? e : best)).region;
}`,
      explanation: "Route 53 latency routing uses AWS's measurements between the resolver's network and each Region, and health checks remove failing Regions, which gives automatic multi-Region active-active failover.",
    },
    {
      kind: "self-check",
      id: "distribution-design",
      title: "Design a CloudFront distribution for a web app",
      difficulty: "hard",
      language: "yaml",
      prompt: "Design (in YAML-like pseudo-config) a CloudFront distribution for `www.example.com` with a private S3 origin for the SPA and an ALB origin for `/api/*`. Include the Route 53 records, certificate, cache behaviors, policies, OAC, security for the ALB origin and the deployment caching strategy.",
      requirements: ["Two origins and two behaviors", "Correct cache policies", "OAC + bucket policy", "ALB locked to CloudFront", "Route 53 alias records", "Cache-Control strategy"],
      hints: ["Which Region must the certificate be in?", "Use the managed CachingOptimized and CachingDisabled policies."],
      checklist: [
        "ACM certificate for www.example.com in us-east-1",
        "Default behavior → S3 origin with OAC and CachingOptimized; bucket policy allows only this distribution's ARN",
        "`/api/*` behavior → ALB origin with CachingDisabled and an AllViewerExceptHostHeader origin request policy",
        "ALB security group uses the CloudFront origin-facing managed prefix list and the listener checks a secret custom header",
        "Route 53 alias A and AAAA records to the distribution",
        "Hashed assets with max-age=31536000, immutable; index.html with no-cache",
      ],
      solution: `Certificate: ACM www.example.com (us-east-1), DNS-validated
Route53: www.example.com A + AAAA alias -> d111.cloudfront.net

Distribution:
  Aliases: [www.example.com]
  ViewerProtocolPolicy: redirect-to-https
  WebACL: waf-web-acl
  Origins:
    - Id: spa-bucket   DomainName: acme-spa.s3.eu-west-1.amazonaws.com   OriginAccessControl: oac-spa
    - Id: api-alb      DomainName: api-alb-123.eu-west-1.elb.amazonaws.com  Protocol: https-only
                       CustomHeaders: { X-Origin-Verify: <secret from Secrets Manager> }
  DefaultCacheBehavior: { TargetOrigin: spa-bucket, CachePolicy: Managed-CachingOptimized, Compress: true,
                          FunctionAssociations: [viewer-request: spa-rewrite (serve /index.html for app routes)] }
  CacheBehaviors:
    - PathPattern: /api/*  TargetOrigin: api-alb  CachePolicy: Managed-CachingDisabled
      OriginRequestPolicy: Managed-AllViewerExceptHostHeader  AllowedMethods: [GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE]

Bucket policy: Allow s3:GetObject to cloudfront.amazonaws.com with AWS:SourceArn = distribution ARN.
ALB: SG ingress 443 from pl-cloudfront-origin-facing; listener rule requires X-Origin-Verify header, else 403.
Deploy: upload /assets/*.<hash>.js with Cache-Control max-age=31536000, immutable; index.html with no-cache.`,
      explanation: "Separate behaviors give static content long edge TTLs and minimal cache keys while dynamic APIs pass through uncached. OAC and the origin restrictions ensure users cannot bypass CloudFront (and WAF) by hitting S3 or the ALB directly.",
    },
  ],

  quiz: [
    {
      id: "q-apex",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "You want `example.com` (the apex) to point to a CloudFront distribution. Which record do you create?",
      options: ["CNAME to the distribution domain", "Route 53 alias A/AAAA record to the distribution", "MX record", "NS record"],
      answer: 1,
      optionNotes: ["CNAMEs are not allowed at the zone apex.", null, "MX is for mail.", "NS delegates zones."],
      explanation: "Alias records work at the apex and resolve directly to the distribution's IPs.",
    },
    {
      id: "q-policy",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You want to send 5% of users to a new stack and gradually increase it. Which Route 53 routing policy fits?",
      options: ["Latency", "Weighted", "Geolocation", "Multivalue answer"],
      answer: 1,
      explanation: "Weighted routing returns each record in proportion to its weight.",
    },
    {
      id: "q-cert-region",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In which Region must the ACM certificate for a CloudFront custom domain be requested?",
      options: ["The Region of the origin", "us-east-1", "Any Region", "eu-west-1"],
      answer: 1,
      explanation: "CloudFront is a global service that reads certificates from ACM in us-east-1 (N. Virginia).",
    },
    {
      id: "q-cache-key",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Adding more headers to the CloudFront cache key generally increases the cache hit ratio.",
      answer: false,
      explanation: "More values in the cache key create more distinct cache entries, lowering the hit ratio.",
    },
    {
      id: "q-ttl",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "A record has TTL 3600 s. At 12:00 you change its value without lowering the TTL first. A resolver cached the old answer at 11:59:30. Until when can it keep returning the old answer?",
      options: ["12:00:00", "12:01:00", "12:59:30", "13:00:00"],
      answer: 2,
      explanation: "The cached answer lives for the full TTL from when it was cached: 11:59:30 + 1 hour = 12:59:30.",
    },
    {
      id: "q-oac",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which CloudFront feature (three-letter acronym) lets a distribution read from a private S3 bucket using SigV4-signed requests?",
      accepted: ["OAC", "origin access control"],
      explanation: "Origin Access Control replaces the legacy Origin Access Identity (OAI) and supports SSE-KMS and all Regions.",
    },
  ],

  recap: [
    "Route 53 hosts public and private zones; alias records point names (including the apex) at AWS resources for free.",
    "Routing policies (weighted, latency, failover, geolocation, geoproximity, multivalue, IP-based) plus health checks give DNS-level traffic control.",
    "TTLs decide how quickly changes propagate; lower them before migrations.",
    "CloudFront caches at the edge by cache key; keep keys minimal and control TTLs with Cache-Control.",
    "Use OAC for private S3 origins, separate behaviors for static and dynamic paths, and hashed asset names instead of mass invalidations.",
  ],

  flashcards: [
    { id: "fc-alias", kind: "definition", front: "Route 53 alias record", back: "A Route 53-specific record that maps a name (even the apex) to an AWS resource, tracks its IPs and is free to query." },
    { id: "fc-cache-key", kind: "concept", front: "CloudFront cache key", back: "The values identifying a cached object: host + path by default, plus query strings, headers and cookies chosen in the cache policy." },
    { id: "fc-acm", kind: "mistake", front: "Certificate Region for CloudFront?", back: "us-east-1 (N. Virginia), regardless of where the origin runs." },
    { id: "fc-failover", kind: "interview", front: "How does Route 53 failover routing work?", back: "Primary and secondary records; a health check on the primary removes it from answers when unhealthy, so resolvers get the secondary after the TTL." },
    { id: "fc-fn", kind: "concept", front: "CloudFront Functions vs Lambda@Edge", back: "Functions: tiny, sub-ms JS at viewer events, no network. Lambda@Edge: full Lambda at viewer and origin events, network access, higher latency/cost." },
  ],

  references: [
    { label: "Amazon Route 53 Developer Guide", url: "https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/Welcome.html" },
    { label: "Choosing a routing policy", url: "https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html" },
    { label: "Alias vs non-alias records", url: "https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resource-record-sets-choosing-alias-non-alias.html" },
    { label: "Amazon CloudFront Developer Guide", url: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Introduction.html" },
    { label: "Controlling the cache key with a policy", url: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/controlling-the-cache-key.html" },
    { label: "Restricting access to an S3 origin (OAC)", url: "https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html" },
  ],
};

export default route53AndCloudfront;
