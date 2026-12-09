import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: DNS                                                               */
/* -------------------------------------------------------------------------- */

const dns: Lesson = {
  slug: "dns",
  title: "DNS: Resolution, Record Types and TTL Caching",
  level: "intermediate",
  minutes: 35,
  summary: "Follow a name from the stub resolver through recursive resolvers, root, TLD and authoritative servers; learn the record types you configure daily and how TTLs and caching shape every DNS change.",
  objectives: [
    "Trace a recursive and iterative DNS lookup end to end",
    "Choose the right record type: A, AAAA, CNAME, MX, TXT, NS, SRV, CAA and alias records",
    "Explain TTLs, caching and negative caching, and plan DNS changes around them",
    "Debug resolution with dig and understand /etc/hosts, resolv.conf and search domains",
  ],
  keyConcepts: ["Stub resolver", "Recursive resolver", "Root, TLD and authoritative servers", "Delegation (NS records)", "Record types", "CNAME restrictions", "TTL", "Negative caching", "dig"],

  what: `The **Domain Name System** is a distributed, hierarchical database that maps names like \`api.example.com\` to data such as IP addresses, mail servers and verification strings. No single server knows every name: the namespace is split into **zones**, each served by **authoritative name servers**, and the root delegates to top-level domains (\`.com\`, \`.io\`), which delegate to individual domains.

**Resolvers** do the work of walking this hierarchy and **cache** answers for the time each record's **TTL** (time to live) allows.`,

  why: `"It's always DNS" is a running joke in operations because DNS sits in front of almost every request:

- A migration goes wrong because clients keep using the old IP for hours: the TTL was 86400 seconds.
- An apex domain (\`example.com\`) cannot be a CNAME to a load balancer hostname without provider-specific alias records.
- Email from your domain lands in spam because SPF/DKIM/DMARC TXT records are missing.
- Kubernetes service discovery, TLS certificate validation (ACME DNS-01) and cloud failover all rely on DNS.

Understanding resolution and caching lets you plan changes, debug outages and design failover realistically.`,

  how: `Resolving \`api.example.com\` with an empty cache:

1. The application calls the OS **stub resolver** (\`getaddrinfo\`), which checks \`/etc/hosts\` and then sends a recursive query to the resolver configured in \`/etc/resolv.conf\` (often a local cache like systemd-resolved at \`127.0.0.53\`, or the VPC resolver).
2. The **recursive resolver** asks a **root server**: "api.example.com?" The root replies with a **referral**: the NS records for \`.com\`.
3. It asks a \`.com\` **TLD server**, which refers it to \`example.com\`'s authoritative servers (e.g. \`ns1.dnsprovider.net\`), including **glue** A records when needed.
4. It asks the **authoritative server**, which returns the final answer (e.g. \`A 203.0.113.10\`, TTL 300).
5. The resolver caches every response (referrals and answers) for its TTL and returns the answer to the stub.

The next lookup for any \`*.example.com\` name skips straight to step 4, and repeated lookups of the same name are answered from cache until the TTL expires.`,

  subtopics: [
    {
      title: "Record types you will configure",
      body: `| Type | Purpose | Example |
|---|---|---|
| A / AAAA | Name → IPv4 / IPv6 address | \`api A 203.0.113.10\` |
| CNAME | Alias to another name (the resolver follows it) | \`www CNAME example.com.\` |
| MX | Mail servers with priority | \`@ MX 10 mx1.mail.example.net.\` |
| TXT | Arbitrary text: SPF, DKIM, DMARC, domain verification | \`@ TXT "v=spf1 include:_spf.google.com -all"\` |
| NS | Delegates a zone to name servers | \`dev NS ns1.other-provider.com.\` |
| SOA | Zone metadata: primary NS, serial, negative-cache TTL | one per zone |
| SRV | Service location: priority, weight, port, target | \`_sip._tcp SRV 10 5 5060 sip1\` |
| CAA | Which CAs may issue certificates for the domain | \`@ CAA 0 issue "letsencrypt.org"\` |
| PTR | Reverse lookup: IP → name | \`10.113.0.203.in-addr.arpa PTR api.example.com.\` |

**CNAME rules:** a name with a CNAME cannot have any other record, so the zone apex (which must have SOA and NS) cannot be a CNAME. DNS providers offer **ALIAS/ANAME** or cloud **alias records** (Route 53) that resolve the target server-side and return A/AAAA records.`,
    },
    {
      title: "TTL and caching",
      body: `Every record carries a TTL in seconds. Resolvers cache it for at most that long; the TTL shown by \`dig\` against a caching resolver counts down. Consequences:

- **Changes are not instant.** After you change a record, clients may use the old value until their cached copy expires. Lower the TTL (e.g. to 60) at least one old-TTL period **before** a migration, make the change, then raise it again.
- **Short TTLs** enable fast failover but increase query volume and latency (more cache misses).
- **Negative caching:** an NXDOMAIN ("no such name") answer is cached too, for the minimum of the SOA's minimum field and the SOA TTL. Querying a name *before* creating it can make it "not exist" for that long.
- Some clients ignore TTLs: older JVMs cached forever with a security manager (\`networkaddress.cache.ttl\`), and connection pools keep using already-resolved IPs.`,
    },
    {
      title: "Debugging with dig",
      body: `\`dig\` shows the full response: status (\`NOERROR\`, \`NXDOMAIN\`, \`SERVFAIL\`), flags (\`aa\` authoritative answer, \`rd\` recursion desired, \`ra\` recursion available), the answer with TTLs, and which server answered. \`+trace\` performs the iterative walk itself, from the root down, which shows exactly where delegation breaks. \`+short\` prints only the data.`,
      code: {
        language: "bash",
        code: `$ dig api.example.com A

;; ->>HEADER<<- opcode: QUERY, status: NOERROR, id: 4031
;; flags: qr rd ra; QUERY: 1, ANSWER: 2, AUTHORITY: 0, ADDITIONAL: 1

;; ANSWER SECTION:
api.example.com.        245     IN      CNAME   api-prod.eu-west-1.elb.amazonaws.com.
api-prod.eu-west-1.elb.amazonaws.com. 45 IN A   203.0.113.10

;; Query time: 2 msec
;; SERVER: 127.0.0.53#53(127.0.0.53) (UDP)

$ dig +short NS example.com
ns-1201.awsdns-22.org.
ns-301.awsdns-37.com.
$ dig +trace +nodnssec api.example.com | grep -E 'NS|A\\s' | head -4`,
      },
    },
    {
      title: "Local resolution: /etc/hosts, resolv.conf and search domains",
      body: `\`/etc/nsswitch.conf\` (\`hosts: files dns\`) makes \`/etc/hosts\` win over DNS. \`/etc/resolv.conf\` lists \`nameserver\`s and \`search\` domains: with \`search svc.cluster.local\`, a lookup for \`db\` also tries \`db.svc.cluster.local\`. The \`ndots\` option sets how many dots a name needs before it is tried as absolute first. Kubernetes sets \`ndots:5\`, so an external name like \`api.stripe.com\` (2 dots) is first tried with every search suffix, multiplying queries; append a trailing dot (\`api.stripe.com.\`) or lower ndots for heavy external callers.

Note that \`dig\` talks to DNS directly and ignores \`/etc/hosts\`; use \`getent hosts name\` to see what applications actually get.`,
    },
  ],

  syntax: {
    body: "A zone file fragment (BIND format) and the commands to query it:",
    code: {
      language: "text",
      code: `$ORIGIN example.com.
$TTL 3600
@     IN SOA  ns1.example.com. hostmaster.example.com. (
              2025060201 ; serial (YYYYMMDDnn)
              7200       ; refresh
              900        ; retry
              1209600    ; expire
              300 )      ; negative-caching TTL
@     IN NS    ns1.example.com.
@     IN NS    ns2.example.net.
@     IN A     203.0.113.10
www   300 IN CNAME example.com.
api   60  IN A  203.0.113.20
@     IN MX 10 mx1.mail.example.net.
@     IN TXT   "v=spf1 include:_spf.mail.example.net -all"
@     IN CAA 0 issue "letsencrypt.org"

dig example.com MX +short     dig @ns1.example.com api.example.com     getent hosts api.example.com`,
    },
  },

  examples: [
    {
      id: "iterative-walk",
      title: "Simulating an iterative resolution",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Each "server" knows only its slice of the namespace.
const servers = {
  root: { com: { referral: "tld-com" } },
  "tld-com": { "example.com": { referral: "ns1.example-dns.net" } },
  "ns1.example-dns.net": { "api.example.com": { answer: "203.0.113.20", ttl: 60 } },
};

function resolve(name) {
  let server = "root";
  const labels = name.split(".");
  for (let i = labels.length - 1; i >= 0; i--) {
    const suffix = labels.slice(i).join(".");
    const entry = servers[server][suffix];
    if (!entry) continue;
    if (entry.referral) {
      console.log("ask " + server + " -> referral to " + entry.referral);
      server = entry.referral;
    } else {
      console.log("ask " + server + " -> answer " + entry.answer + " (TTL " + entry.ttl + ")");
      return entry.answer;
    }
  }
  return null;
}

resolve("api.example.com");`,
      expectedOutput: `ask root -> referral to tld-com
ask tld-com -> referral to ns1.example-dns.net
ask ns1.example-dns.net -> answer 203.0.113.20 (TTL 60)`,
      explanation: "The resolver moves down the tree one delegation at a time, from the root towards the most specific zone. In reality the referrals are NS records (plus glue), and the resolver caches them, so later queries for any `example.com` name go straight to the authoritative server.",
    },
    {
      id: "migration-ttl",
      title: "Planning a DNS cut-over around TTLs",
      level: "intermediate",
      language: "text",
      code: `Goal: move api.example.com from 203.0.113.20 (old LB) to 198.51.100.7 (new LB)
Current TTL: 3600 s

T-48h   lower TTL of api.example.com to 60        (old 3600 s TTL still cached for up to 1 h)
T-1h    verify: dig api.example.com shows TTL <= 60 from several public resolvers
T0      change A record to 198.51.100.7
T0..+1m most resolvers pick up the new address
T0..+1h keep the OLD load balancer running: clients that pin IPs, long-lived
        connections and resolvers that clamp TTLs upward still hit it
T+1d    raise TTL back to 3600, decommission old LB after its traffic drops to zero`,
      explanation: "Lowering the TTL only takes effect once the *previous* TTL has expired everywhere, so it must happen at least one old-TTL period before the change. Keeping the old endpoint alive covers clients that do not honour TTLs.",
    },
    {
      id: "nxdomain-cache",
      title: "Negative caching surprise",
      level: "advanced",
      language: "bash",
      code: `$ dig +short new-feature.example.com     # checked before the record existed
$ dig new-feature.example.com | grep -E 'status|SOA'
;; ->>HEADER<<- opcode: QUERY, status: NXDOMAIN, id: 5530
example.com.  900  IN  SOA  ns-1201.awsdns-22.org. awsdns-hostmaster.amazon.com. 1 7200 900 1209600 86400
# ...record created in Route 53 a minute later...
$ dig +short new-feature.example.com @1.1.1.1    # still NXDOMAIN from this resolver's cache
$ dig +short new-feature.example.com @ns-1201.awsdns-22.org   # authoritative already has it
198.51.100.30`,
      explanation: "The NXDOMAIN answer was cached for up to 900 s (the lower of the SOA TTL and its minimum field; Route 53's default SOA has minimum 86400 but SOA TTL 900). Querying the authoritative server directly proves the record exists; the rest is caching. Create records before announcing them, and avoid probing names that do not exist yet.",
    },
    {
      id: "email-records",
      title: "Real-world: DNS records for sending email",
      level: "real-world",
      language: "text",
      code: `example.com.                      MX   10 mx1.mail.example.net.
example.com.                      TXT  "v=spf1 include:_spf.mail.example.net include:amazonses.com -all"
s1._domainkey.example.com.        TXT  "v=DKIM1; k=rsa; p=MIIBIjANBgkqh..."
_dmarc.example.com.               TXT  "v=DMARC1; p=quarantine; rua=mailto:dmarc@example.com"
example.com.                      CAA  0 issue "letsencrypt.org"`,
      explanation: "SPF lists who may send mail for the domain, DKIM publishes the public key that verifies message signatures, and DMARC tells receivers what to do when checks fail and where to send reports. Major mailbox providers now require SPF, DKIM and DMARC from bulk senders, so missing records directly hurt deliverability.",
    },
  ],

  internals: `### The wire protocol

A DNS message has a 12-byte header (ID, flags, counts) followed by question, answer, authority and additional sections. Queries go over **UDP port 53**; if a response does not fit (traditionally 512 bytes, larger with the **EDNS(0)** extension, commonly 1232 bytes today), the server sets the **TC** (truncated) flag and the client retries over **TCP**. Encrypted transports exist: DNS over TLS (port 853) and DNS over HTTPS.

### Caches everywhere

There are many caches between an application and the authoritative server: language runtimes, the OS (systemd-resolved, nscd), the local or VPC resolver, and public resolvers. Each honours (or clamps) TTLs independently, so propagation is really *expiry*: nothing is pushed to resolvers when a record changes.

### Delegation and glue

The parent zone stores NS records for the child. If a child's name servers live inside the child zone (\`ns1.example.com\` for \`example.com\`), the parent also serves **glue** A records to avoid a chicken-and-egg problem. Changing DNS providers means updating the NS records at the registrar, and those NS records in the TLD often have TTLs of 1-2 days.

### Security

Classic DNS is unauthenticated, so cache-poisoning attacks forge responses (mitigated by random query IDs and source ports). **DNSSEC** signs records so resolvers can verify them, using RRSIG, DNSKEY and DS records chained from the root. CAA records restrict certificate issuance but are only enforced by compliant CAs.

### Anycast

The 13 root server *names* (a-m.root-servers.net) are served by well over a thousand instances worldwide using **anycast**: the same IP is announced from many locations and BGP routes you to a nearby one. Public resolvers like 1.1.1.1 and 8.8.8.8 use the same technique.`,

  mistakes: [
    {
      title: "Changing a record without lowering the TTL first",
      explanation: "With a TTL of a day, some clients use the old address for up to a day after the change. Lower the TTL at least one old-TTL period before planned changes.",
    },
    {
      title: "Putting a CNAME at the zone apex",
      explanation: "The apex must hold SOA and NS records, and a CNAME cannot coexist with other records. Use your provider's ALIAS/alias record, or A/AAAA records.",
      wrong: { language: "text", code: `example.com.  CNAME  my-lb-123.eu-west-1.elb.amazonaws.com.` },
      right: { language: "text", code: `example.com.  A  ALIAS my-lb-123.eu-west-1.elb.amazonaws.com.   (Route 53 alias record)
www           CNAME  example.com.` },
    },
    {
      title: "Debugging with dig while the app uses /etc/hosts",
      explanation: "dig bypasses nsswitch and /etc/hosts. If an entry in /etc/hosts overrides the name, the app and dig see different addresses. Use `getent hosts` to see what the application resolves.",
    },
    {
      title: "Forgetting the trailing dot in zone files",
      explanation: "In zone files, names without a trailing dot are relative to `$ORIGIN`. `www CNAME example.com` becomes `example.com.example.com.`.",
      wrong: { language: "text", code: `www  CNAME  example.com` },
      right: { language: "text", code: `www  CNAME  example.com.` },
    },
  ],

  bestPractices: [
    "Manage DNS as code (Terraform, OctoDNS) so changes are reviewed and reversible.",
    "Use moderate TTLs (300-3600 s) normally; lower them ahead of planned migrations and keep old endpoints running until traffic drains.",
    "Add CAA records to restrict which CAs can issue certificates for your domains.",
    "Publish SPF, DKIM and DMARC for every domain that sends email, and `v=spf1 -all` for domains that do not.",
    "Monitor resolution from outside your network (synthetic checks), not just from inside the VPC.",
  ],

  interview: [
    {
      question: "What happens when you type a URL into a browser, from a DNS perspective?",
      answer: "The browser checks its own cache, then asks the OS stub resolver, which checks /etc/hosts and its cache, then queries the configured recursive resolver. On a miss, the recursive resolver walks root → TLD → authoritative servers following NS referrals, caches each response for its TTL and returns the A/AAAA records (following any CNAMEs). The browser then connects to the IP.",
      level: "beginner",
    },
    {
      question: "Why can't you put a CNAME on the root of a domain?",
      answer: "A CNAME says the name is an alias and must have no other records, but the zone apex must have SOA and NS records. Providers work around it with ALIAS/ANAME or cloud alias records that resolve the target on the server side and return A/AAAA records.",
      level: "intermediate",
    },
    {
      question: "You changed an A record an hour ago and some users still hit the old server. Explain and fix.",
      answer: "Resolvers and clients cached the old record for its TTL (and some clamp or ignore TTLs; long-lived connections never re-resolve). Nothing can flush caches globally. Keep the old server serving (or proxying to the new one) until traffic drains, and next time lower the TTL well before the change.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "follow-cnames",
      title: "Follow a CNAME chain",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `resolveA(records, name)` where `records` is an array of `{ name, type, value }`. Return the array of A record values for `name`, following CNAME records (at most 8 hops). Return `[]` if the name does not exist or a CNAME loop is detected.",
      requirements: ["Follow CNAMEs until A records are found", "Return all A values for the final name", "Detect loops and limit hops to 8"],
      input: "resolveA([{ name: \"www.example.com\", type: \"CNAME\", value: \"example.com\" }, { name: \"example.com\", type: \"A\", value: \"203.0.113.10\" }], \"www.example.com\")",
      expectedOutput: "[ '203.0.113.10' ]",
      starter: `function resolveA(records, name) {
  return records.filter((r) => r.name === name && r.type === "A").map((r) => r.value);
}
`,
      hints: [
        "Loop: look for a CNAME for the current name; if found, move to its value; otherwise collect A records.",
        "Keep a Set of visited names: seeing one twice means a loop.",
        "Stop after 8 CNAME hops and return [].",
      ],
      tests: [
        { description: "direct A records", call: "resolveA([{ name: \"api.example.com\", type: \"A\", value: \"10.0.0.1\" }, { name: \"api.example.com\", type: \"A\", value: \"10.0.0.2\" }], \"api.example.com\")", expected: ["10.0.0.1", "10.0.0.2"] },
        { description: "one CNAME", call: "resolveA([{ name: \"www.example.com\", type: \"CNAME\", value: \"example.com\" }, { name: \"example.com\", type: \"A\", value: \"203.0.113.10\" }], \"www.example.com\")", expected: ["203.0.113.10"] },
        { description: "two CNAMEs", call: "resolveA([{ name: \"a\", type: \"CNAME\", value: \"b\" }, { name: \"b\", type: \"CNAME\", value: \"c\" }, { name: \"c\", type: \"A\", value: \"1.1.1.1\" }], \"a\")", expected: ["1.1.1.1"] },
        { description: "NXDOMAIN", call: "resolveA([], \"missing.example.com\")", expected: [] },
        { description: "loop", call: "resolveA([{ name: \"x\", type: \"CNAME\", value: \"y\" }, { name: \"y\", type: \"CNAME\", value: \"x\" }], \"x\")", expected: [], hidden: true },
      ],
      solution: `function resolveA(records, name) {
  const seen = new Set();
  let current = name;
  for (let hops = 0; hops <= 8; hops++) {
    if (seen.has(current)) return [];
    seen.add(current);
    const cname = records.find((r) => r.name === current && r.type === "CNAME");
    if (!cname) {
      return records.filter((r) => r.name === current && r.type === "A").map((r) => r.value);
    }
    current = cname.value;
  }
  return [];
}`,
      explanation: "Resolvers follow CNAMEs exactly like this and also put a hop limit on chains to avoid loops (misconfigured CNAMEs pointing at each other produce SERVFAIL). Each hop can require another query, which is one reason long CNAME chains add latency.",
    },
    {
      kind: "code",
      id: "ttl-cache",
      title: "A caching resolver that honours TTLs",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`createResolver(upstream)\`. \`upstream(name)\` returns \`{ value, ttl }\` (TTL in seconds; \`value\` is \`null\` for NXDOMAIN). The returned object has \`resolve(name, now)\` (\`now\` in seconds) that returns \`{ value, source }\`, where \`source\` is \`"cache"\` or \`"upstream"\`.

- Cache every answer, including NXDOMAIN (negative caching), for its TTL.
- An entry stored at time \`t\` with TTL \`ttl\` is valid while \`now < t + ttl\`.
- A TTL of 0 means "do not cache".`,
      requirements: ["Call upstream only on a miss or after expiry", "Cache negative answers", "Respect TTL 0"],
      input: "resolve(\"a.com\", 0), then resolve(\"a.com\", 59), then resolve(\"a.com\", 60) with TTL 60",
      expectedOutput: "sources: upstream, cache, upstream",
      starter: `function createResolver(upstream) {
  return {
    resolve(name, now) {
      const { value } = upstream(name);
      return { value, source: "upstream" };
    },
  };
}
`,
      hints: [
        "Keep a `Map` from name to `{ value, expiresAt }`.",
        "On resolve: if an entry exists and `now < expiresAt`, return it with source `cache`.",
        "Otherwise call upstream, store `{ value, expiresAt: now + ttl }` when `ttl > 0`, and return source `upstream`.",
      ],
      tests: [
        {
          description: "hit within TTL, miss at expiry",
          call: "(() => { const r = createResolver(() => ({ value: \"1.2.3.4\", ttl: 60 })); return [r.resolve(\"a.com\", 0).source, r.resolve(\"a.com\", 59).source, r.resolve(\"a.com\", 60).source]; })()",
          expected: ["upstream", "cache", "upstream"],
        },
        {
          description: "upstream call count",
          call: "(() => { let calls = 0; const r = createResolver(() => { calls++; return { value: \"1.2.3.4\", ttl: 300 }; }); r.resolve(\"a.com\", 0); r.resolve(\"a.com\", 100); r.resolve(\"b.com\", 100); r.resolve(\"a.com\", 299); return calls; })()",
          expected: 2,
        },
        {
          description: "negative caching",
          call: "(() => { const r = createResolver(() => ({ value: null, ttl: 30 })); r.resolve(\"nope.com\", 0); return r.resolve(\"nope.com\", 10); })()",
          expected: { value: null, source: "cache" },
        },
        {
          description: "TTL 0 is never cached",
          call: "(() => { const r = createResolver(() => ({ value: \"9.9.9.9\", ttl: 0 })); r.resolve(\"z.com\", 0); return r.resolve(\"z.com\", 0).source; })()",
          expected: "upstream",
          hidden: true,
        },
        {
          description: "returns the cached value",
          call: "(() => { let n = 0; const r = createResolver(() => ({ value: \"10.0.0.\" + (++n), ttl: 60 })); r.resolve(\"a\", 0); return [r.resolve(\"a\", 30).value, r.resolve(\"a\", 61).value]; })()",
          expected: ["10.0.0.1", "10.0.0.2"],
          hidden: true,
        },
      ],
      solution: `function createResolver(upstream) {
  const cache = new Map(); // name -> { value, expiresAt }
  return {
    resolve(name, now) {
      const hit = cache.get(name);
      if (hit && now < hit.expiresAt) {
        return { value: hit.value, source: "cache" };
      }
      const { value, ttl } = upstream(name);
      if (ttl > 0) cache.set(name, { value, expiresAt: now + ttl });
      else cache.delete(name);
      return { value, source: "upstream" };
    },
  };
}`,
      explanation: "Storing an absolute expiry time makes the check O(1). Negative answers are cached just like positive ones, which protects authoritative servers from repeated lookups of missing names but also explains why a newly created record can stay invisible. Real resolvers also return the *remaining* TTL to clients (expiresAt - now), so downstream caches do not extend the lifetime.",
    },
    {
      kind: "self-check",
      id: "dns-records-task",
      title: "Write the DNS records for a launch",
      difficulty: "medium",
      language: "text",
      prompt: "Your product `shop.example` launches next week. Write the records (zone-file style) for: the apex and `www` pointing at a load balancer `lb-1.eu.cdn-provider.net` (the provider supports ALIAS), an API at `api` on 198.51.100.7 with a 60 s TTL, mail handled by two servers with priorities, SPF that only allows that mail provider, a DMARC policy that quarantines, and CAA allowing only Let's Encrypt.",
      requirements: ["Apex uses ALIAS (no CNAME at the apex)", "Correct MX priorities and trailing dots", "SPF, DMARC and CAA syntax"],
      hints: ["Lower priority numbers are preferred in MX records.", "DMARC lives at `_dmarc.<domain>`.", "CAA syntax: `0 issue \"letsencrypt.org\"`."],
      checklist: [
        "Apex is an ALIAS (or provider alias) record, not a CNAME",
        "`www` is a CNAME to the apex or the load balancer, with a trailing dot",
        "`api` A record has TTL 60",
        "Two MX records with different priorities (e.g. 10 and 20)",
        "SPF TXT ends with `-all` (or `~all`) and includes only the mail provider",
        "`_dmarc` TXT starts with `v=DMARC1; p=quarantine`",
        "CAA record `0 issue \"letsencrypt.org\"`",
      ],
      solution: `$ORIGIN shop.example.
@        300  IN ALIAS lb-1.eu.cdn-provider.net.
www      300  IN CNAME shop.example.
api      60   IN A     198.51.100.7
@        3600 IN MX    10 mx1.mailprovider.net.
@        3600 IN MX    20 mx2.mailprovider.net.
@        3600 IN TXT   "v=spf1 include:spf.mailprovider.net -all"
_dmarc   3600 IN TXT   "v=DMARC1; p=quarantine; rua=mailto:dmarc@shop.example"
@        3600 IN CAA   0 issue "letsencrypt.org"`,
      explanation: "The ALIAS record gives the apex the load balancer's addresses without violating CNAME rules. A short TTL on `api` keeps failover options open; longer TTLs on stable records reduce query load. Email authentication and CAA protect the brand from spoofing and mis-issued certificates.",
    },
  ],

  quiz: [
    {
      id: "q-order",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "With an empty cache, in what order does a recursive resolver query servers for `api.example.com`?",
      options: ["Authoritative → TLD → root", "Root → .com TLD → example.com authoritative", ".com TLD → root → authoritative", "It asks every server in parallel"],
      answer: 1,
      explanation: "Resolution starts at the root and follows referrals down the hierarchy.",
    },
    {
      id: "q-ttl",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A record has TTL 3600. You plan to change its IP on Friday at 10:00. When should you lower the TTL to 60 at the latest?",
      options: ["Friday 10:00", "Friday 09:59", "Friday 09:00 or earlier", "TTL does not matter"],
      answer: 2,
      explanation: "Resolvers may hold the record with the old 3600 s TTL for up to an hour after you lower it. Lower it at least one old TTL (1 hour) before the change; earlier is safer.",
    },
    {
      id: "q-types",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which record types are stored as TXT records? (Select all that apply)",
      options: ["SPF policy", "DKIM public key", "DMARC policy", "Mail server list"],
      answers: [0, 1, 2],
      explanation: "SPF, DKIM and DMARC all use TXT records; mail servers are MX records.",
    },
    {
      id: "q-dig-hosts",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`dig` takes entries in /etc/hosts into account.",
      answer: false,
      explanation: "dig queries DNS servers directly. Use `getent hosts` to resolve the way applications do.",
    },
    {
      id: "q-tcp-fallback",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "DNS normally uses UDP. Which header flag tells the client to retry over TCP because the answer did not fit? (two letters)",
      accepted: ["TC", "tc"],
      explanation: "The TC (truncated) flag signals the response was cut off; the client repeats the query over TCP.",
    },
  ],

  recap: [
    "DNS is hierarchical: root → TLD → authoritative, connected by NS delegations.",
    "Stub resolvers ask recursive resolvers, which walk the hierarchy and cache everything.",
    "Know A/AAAA, CNAME, MX, TXT, NS, SOA, SRV, CAA; no CNAME at the apex.",
    "TTL controls caching; lower it before migrations; NXDOMAIN is cached too.",
    "Use dig (+trace, @server) for DNS and getent for what apps actually resolve.",
  ],

  flashcards: [
    { id: "fc-ttl", kind: "definition", front: "TTL in DNS?", back: "Seconds a resolver may cache a record before asking again." },
    { id: "fc-apex", kind: "mistake", front: "Why no CNAME at example.com?", back: "The apex needs SOA/NS records and a CNAME cannot coexist with other records; use ALIAS." },
    { id: "fc-trace", kind: "syntax", front: "See the full delegation path for a name?", back: "`dig +trace name`" },
    { id: "fc-negative", kind: "concept", front: "Negative caching?", back: "NXDOMAIN answers are cached (SOA minimum/TTL), so a new record can appear missing for a while." },
    { id: "fc-caa", kind: "definition", front: "CAA record?", back: "Lists which certificate authorities may issue certificates for the domain." },
  ],

  references: [
    { label: "RFC 1034: Domain Names, Concepts and Facilities", url: "https://www.rfc-editor.org/rfc/rfc1034" },
    { label: "RFC 2308: Negative Caching of DNS Queries", url: "https://www.rfc-editor.org/rfc/rfc2308" },
    { label: "Cloudflare Learning: What is DNS?", url: "https://www.cloudflare.com/learning/dns/what-is-dns/" },
    { label: "AWS Route 53: alias records", url: "https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resource-record-sets-choosing-alias-non-alias.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: HTTP and HTTPS                                                    */
/* -------------------------------------------------------------------------- */

const httpHttps: Lesson = {
  slug: "http-https-tls",
  title: "HTTP and HTTPS: Messages, Versions, TLS and Certificates",
  level: "intermediate",
  minutes: 40,
  summary: "Read and write raw HTTP messages, understand methods, status codes and headers, compare HTTP/1.1, HTTP/2 and HTTP/3, and see how TLS 1.3 and X.509 certificates make HTTPS secure.",
  objectives: [
    "Describe the structure of HTTP requests and responses",
    "Use methods, status codes and caching/security headers correctly",
    "Explain the TLS 1.3 handshake, SNI and ALPN",
    "Explain certificate chains, validation and automated renewal with ACME",
  ],
  keyConcepts: ["HTTP request/response", "Methods and idempotency", "Status codes", "Headers", "HTTP/1.1, HTTP/2, HTTP/3", "TLS 1.3 handshake", "X.509 certificates", "Chain of trust", "SNI", "HSTS", "ACME / Let's Encrypt"],

  what: `**HTTP** is the text-based (in HTTP/1.1) request/response protocol of the web and of most APIs. A client sends a **request** (method, path, headers, optional body) and the server returns a **response** (status code, headers, optional body). HTTP is **stateless**: each request carries everything the server needs, with cookies or tokens providing session continuity.

**HTTPS** is HTTP over **TLS** (Transport Layer Security). TLS encrypts the traffic, protects it from tampering, and lets the client verify the server's identity using an **X.509 certificate** signed by a trusted **certificate authority (CA)**.`,

  why: `As a DevOps engineer you configure the things that sit in the HTTP path: load balancers, reverse proxies, CDNs, ingress controllers, health checks and certificates. Typical tasks and incidents:

- A health check fails because the app returns 301 to HTTPS and the checker expects 200.
- A certificate expires at 3 a.m. and every client fails with \`certificate has expired\`.
- Clients get \`unable to get local issuer certificate\` because the server sends only the leaf certificate and not the intermediate.
- A misconfigured cache header serves one user's private page to another.

Knowing the protocol at the byte level makes these quick to diagnose with \`curl -v\` and \`openssl s_client\`.`,

  how: `An HTTPS request to \`https://api.example.com/orders\` proceeds as:

1. **DNS** resolves the host name.
2. **TCP** handshake (1 RTT), or QUIC for HTTP/3.
3. **TLS 1.3 handshake** (1 RTT): the client sends **ClientHello** with supported cipher suites, a key share (ephemeral Diffie-Hellman public key), the **SNI** (server name) and **ALPN** (preferred protocols, e.g. \`h2\`). The server replies with **ServerHello** (its key share), then, already encrypted, its **certificate chain**, a **CertificateVerify** signature proving it owns the certificate's private key, and **Finished**. Both sides derive the same session keys from the Diffie-Hellman exchange.
4. The client **validates the certificate**: chain to a trusted root, validity dates, host name in the Subject Alternative Names, revocation status where checked.
5. The client sends the encrypted **HTTP request**, and the server responds.

Because the key exchange is ephemeral, recorded traffic cannot be decrypted later even if the server's private key leaks (**forward secrecy**).`,

  subtopics: [
    {
      title: "Anatomy of an HTTP message",
      body: `An HTTP/1.1 message is a start line, header lines, a blank line (CRLF CRLF) and an optional body. The \`Host\` header is mandatory in HTTP/1.1 and lets one IP serve many sites. The body length is given by \`Content-Length\` or \`Transfer-Encoding: chunked\`.

Methods have defined semantics: **GET** (read, safe), **HEAD** (headers only), **POST** (create/process, not idempotent), **PUT** (replace, idempotent), **PATCH** (partial update), **DELETE** (idempotent), **OPTIONS** (capabilities, CORS preflight). Idempotency matters operationally: proxies and clients may automatically retry idempotent requests after a connection failure, but must not blindly retry POST.`,
      code: {
        language: "text",
        code: `POST /v1/orders HTTP/1.1
Host: api.example.com
Content-Type: application/json
Authorization: Bearer eyJhbGciOi...
Content-Length: 28

{"sku":"A-100","quantity":2}

HTTP/1.1 201 Created
Content-Type: application/json
Location: /v1/orders/9812
Cache-Control: no-store
Content-Length: 30

{"id":9812,"status":"pending"}`,
      },
    },
    {
      title: "Status codes and the headers that matter in operations",
      body: `| Class | Meaning | Operational examples |
|---|---|---|
| 2xx | success | 200 OK, 201 Created, 204 No Content |
| 3xx | redirection | 301/308 permanent, 302/307 temporary, 304 Not Modified |
| 4xx | client error | 400, 401 (not authenticated), 403 (not allowed), 404, 409, 429 Too Many Requests |
| 5xx | server error | 500 bug, 502 Bad Gateway (proxy got an invalid/no response from upstream), 503 unavailable/overloaded, 504 Gateway Timeout (upstream too slow) |

Headers you will configure: \`Cache-Control\` (\`no-store\` for private data, \`public, max-age=31536000, immutable\` for hashed assets), \`Strict-Transport-Security\` (HSTS), \`X-Forwarded-For\`/\`X-Forwarded-Proto\` or the standard \`Forwarded\` (set by proxies), \`Retry-After\` (with 429/503), \`Content-Security-Policy\`. 502 vs 504 at a load balancer immediately tells you whether the upstream crashed/refused or was merely slow.`,
    },
    {
      title: "HTTP/1.1 vs HTTP/2 vs HTTP/3",
      body: `- **HTTP/1.1**: text protocol, one request at a time per connection (pipelining is effectively unused), so browsers open ~6 connections per host.
- **HTTP/2**: binary framing, many concurrent **streams** multiplexed on one TCP connection, HPACK header compression. Negotiated via ALPN (\`h2\`) during TLS. Still suffers TCP head-of-line blocking when packets are lost.
- **HTTP/3**: HTTP over **QUIC** (UDP). Independent streams, combined transport+TLS handshake, connection migration. Advertised with the \`Alt-Svc\` header or HTTPS DNS records, so the first visit usually starts on HTTP/2.

Semantics (methods, status codes, headers) are the same across versions; only the wire format changes.`,
    },
    {
      title: "Certificates and the chain of trust",
      body: `An X.509 certificate binds a **public key** to **names** (in the Subject Alternative Name extension; the old Common Name is ignored by browsers) and is **signed** by an issuer. Servers present a chain: **leaf** (your domain) → one or more **intermediates** → a **root** that is pre-installed in the client's trust store. The client verifies each signature up the chain, the validity period of each certificate, and that the requested host matches a SAN (a wildcard \`*.example.com\` matches exactly one label: \`api.example.com\` but not \`example.com\` or \`a.b.example.com\`).

Certificate lifetimes are shrinking: publicly trusted TLS certificates are limited to 398 days, and the CA/Browser Forum has approved a phased reduction (200 days from March 2026, 100 days from March 2027, 47 days from March 2029). Manual renewal no longer scales: use **ACME** clients (certbot, cert-manager, Caddy, cloud certificate managers) which prove domain control via HTTP-01 or DNS-01 challenges and renew automatically.`,
      code: {
        language: "bash",
        code: `$ openssl s_client -connect api.example.com:443 -servername api.example.com </dev/null 2>/dev/null | head -6
CONNECTED(00000003)
---
Certificate chain
 0 s:CN = api.example.com
   i:C = US, O = Let's Encrypt, CN = R11
 1 s:C = US, O = Let's Encrypt, CN = R11
$ echo | openssl s_client -connect api.example.com:443 -servername api.example.com 2>/dev/null \\
  | openssl x509 -noout -dates -ext subjectAltName
notBefore=May 20 08:14:02 2025 GMT
notAfter=Aug 18 08:14:01 2025 GMT
X509v3 Subject Alternative Name:
    DNS:api.example.com, DNS:www.example.com`,
      },
    },
    {
      title: "HSTS, redirects and TLS termination",
      body: `Redirecting HTTP to HTTPS still leaves the very first plain-HTTP request open to interception. **HSTS** (\`Strict-Transport-Security: max-age=63072000; includeSubDomains; preload\`) tells browsers to use HTTPS only for that host for the given period.

In most architectures TLS is **terminated** at a load balancer, ingress or CDN, which forwards plain HTTP (or re-encrypts) to the backends and adds \`X-Forwarded-Proto: https\`. Backends must trust that header only from the proxy, otherwise redirect loops ("too many redirects") and spoofing follow. **Mutual TLS (mTLS)**, where clients also present certificates, is common for service-to-service traffic (service meshes do it automatically).`,
    },
  ],

  syntax: {
    body: "Everyday commands to inspect HTTP and TLS:",
    code: {
      language: "bash",
      code: `curl -v https://api.example.com/health              # full request/response + TLS info
curl -sS -o /dev/null -w '%{http_code} %{time_connect} %{time_appconnect} %{time_total}\\n' URL
curl -I https://example.com                         # HEAD request: headers only
curl --http2 / --http3 URL                          # force protocol version
curl --resolve api.example.com:443:10.0.1.5 https://api.example.com/   # test a specific backend
openssl s_client -connect host:443 -servername host  # raw TLS handshake and chain
openssl x509 -in cert.pem -noout -text               # decode a certificate`,
    },
  },

  examples: [
    {
      id: "curl-verbose",
      title: "Reading curl -v output",
      level: "basic",
      language: "bash",
      code: `$ curl -sv https://api.example.com/health -o /dev/null
* Connected to api.example.com (203.0.113.10) port 443
* ALPN: curl offers h2,http/1.1
* TLSv1.3 (OUT), TLS handshake, Client hello (1):
* TLSv1.3 (IN), TLS handshake, Server hello (2):
* TLSv1.3 (IN), TLS handshake, Certificate (11):
* TLSv1.3 (IN), TLS handshake, CERT verify (15):
* TLSv1.3 (IN), TLS handshake, Finished (20):
* SSL connection using TLSv1.3 / TLS_AES_128_GCM_SHA256 / x25519
* ALPN: server accepted h2
* Server certificate:
*  subject: CN=api.example.com
*  expire date: Aug 18 08:14:01 2025 GMT
*  subjectAltName: host "api.example.com" matched cert's "api.example.com"
> GET /health HTTP/2
> Host: api.example.com
< HTTP/2 200
< content-type: application/json
< strict-transport-security: max-age=63072000`,
      explanation: "Each `*` line is connection metadata, `>` is what curl sent and `<` what it received. You can see the TLS 1.3 messages in order, the negotiated cipher and key exchange group (x25519), ALPN choosing HTTP/2, and the SAN check that proves the host name matched.",
    },
    {
      id: "parse-request",
      title: "Parsing a raw HTTP/1.1 request",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const raw = "GET /search?q=dns HTTP/1.1\\r\\nHost: example.com\\r\\nAccept: text/html\\r\\nX-Request-Id: abc123\\r\\n\\r\\n";

const [head, body] = raw.split("\\r\\n\\r\\n");
const [requestLine, ...headerLines] = head.split("\\r\\n");
const [method, target, version] = requestLine.split(" ");
const headers = {};
for (const line of headerLines) {
  const i = line.indexOf(":");
  headers[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
}

console.log(method, target, version);
console.log(headers);
console.log(JSON.stringify(body));`,
      expectedOutput: `GET /search?q=dns HTTP/1.1
{ host: 'example.com', accept: 'text/html', 'x-request-id': 'abc123' }
""`,
      explanation: "HTTP/1.1 framing is just CRLF-separated lines and a blank line before the body. Header names are case-insensitive, so parsers normalise them (HTTP/2 requires lowercase on the wire). Splitting only on the first colon matters because values like URLs and times contain colons.",
    },
    {
      id: "timing-breakdown",
      title: "Where does request time go?",
      level: "advanced",
      language: "bash",
      code: `$ curl -sS -o /dev/null -w 'dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total}\\n' https://api.example.com/v1/orders
dns=0.004 tcp=0.091 tls=0.180 ttfb=0.612 total=0.615`,
      explanation: "Values are cumulative seconds. DNS took 4 ms, the TCP handshake 87 ms (one RTT), TLS another 89 ms (TLS 1.3 = one RTT), and the server spent about 432 ms (ttfb - tls) producing the response. The fix here is server-side; a connection reused with keep-alive would also save the ~176 ms of handshakes on subsequent requests.",
    },
    {
      id: "cert-expiry-check",
      title: "Real-world: alerting before certificates expire",
      level: "real-world",
      language: "bash",
      code: `#!/usr/bin/env bash
set -euo pipefail
# check-certs.sh: warn when any certificate expires within 21 days
for host in api.example.com www.example.com admin.example.com; do
  end=$(echo | openssl s_client -connect "$host:443" -servername "$host" 2>/dev/null \\
        | openssl x509 -noout -enddate | cut -d= -f2)
  days=$(( ( $(date -d "$end" +%s) - $(date +%s) ) / 86400 ))
  if (( days < 21 )); then
    echo "WARN $host expires in $days days ($end)"
  else
    echo "ok   $host $days days"
  fi
done`,
      explanation: "Automated renewal can fail silently (a DNS-01 credential rotated, a firewall blocking HTTP-01). An independent expiry check catches that. In production you would export this as a metric (e.g. Prometheus blackbox exporter's `probe_ssl_earliest_cert_expiry`) and alert, rather than run a script by hand.",
    },
  ],

  visualization: {
    id: "http-request-lifecycle",
    caption: "Step through a request from DNS lookup to TCP and TLS handshakes, request, server processing and response. Notice how many round trips happen before the first byte of the response, and which ones connection reuse eliminates.",
  },

  internals: `### TLS 1.3 key exchange

TLS 1.3 (RFC 8446) removed static RSA key exchange, so every handshake uses ephemeral (EC)DHE: the client guesses a group (e.g. x25519) and sends its key share in the first message, saving a round trip compared with TLS 1.2's 2-RTT handshake. All messages after ServerHello are encrypted, including the certificate. Session **resumption** with pre-shared keys allows **0-RTT** data on reconnects, at the cost of possible replay, so only idempotent requests should use it.

### Signatures and the chain

Each certificate contains the issuer's signature over its contents. Validation walks from the leaf to a trusted root: verify the signature with the issuer's public key, check \`notBefore\`/\`notAfter\`, check that intermediates have the CA flag (basicConstraints) and permitted key usages. Servers must send intermediates; clients usually do not fetch them (browsers sometimes do via AIA, which hides misconfigurations until a stricter client like curl or a mobile app fails).

### Revocation

Revocation (CRLs, OCSP) has historically been unreliable, which is a key motivation for short certificate lifetimes: a compromised key is only useful until the certificate expires. Let's Encrypt ended its OCSP service in 2025 in favour of CRLs.

### SNI and ALPN

The ClientHello carries the **Server Name Indication** in plaintext (Encrypted Client Hello is being deployed to fix this), which lets a load balancer choose the right certificate for one of many hosts on the same IP. **ALPN** negotiates \`h2\` or \`http/1.1\` within the same handshake, so there is no extra round trip to upgrade.`,

  mistakes: [
    {
      title: "Serving only the leaf certificate",
      explanation: "Without the intermediate, clients that do not fetch missing intermediates fail with 'unable to get local issuer certificate', while desktop browsers may work, hiding the problem. Serve the full chain (fullchain.pem).",
      wrong: { language: "text", code: `ssl_certificate /etc/letsencrypt/live/example.com/cert.pem;` },
      right: { language: "text", code: `ssl_certificate /etc/letsencrypt/live/example.com/fullchain.pem;` },
    },
    {
      title: "Disabling certificate verification to make an error go away",
      explanation: "`curl -k`, `NODE_TLS_REJECT_UNAUTHORIZED=0` or `verify=False` turn HTTPS into unauthenticated encryption, open to man-in-the-middle attacks. Fix the trust store or the chain instead (e.g. add your internal CA via `NODE_EXTRA_CA_CERTS`).",
      wrong: { language: "bash", code: `NODE_TLS_REJECT_UNAUTHORIZED=0 node app.js` },
      right: { language: "bash", code: `NODE_EXTRA_CA_CERTS=/etc/ssl/certs/internal-ca.pem node app.js` },
    },
    {
      title: "Retrying non-idempotent requests blindly",
      explanation: "A timeout on POST /payments does not mean the payment failed. Retrying can charge twice. Use idempotency keys (`Idempotency-Key` header) so the server can deduplicate.",
    },
    {
      title: "Trusting X-Forwarded-* from anyone",
      explanation: "Clients can send their own X-Forwarded-For. Only accept forwarding headers from your proxies (e.g. Express `app.set('trust proxy', ...)` with specific addresses), and take the right-most untrusted address.",
    },
  ],

  bestPractices: [
    "Automate certificate issuance and renewal with ACME, and monitor expiry independently.",
    "Serve the full chain, support TLS 1.2 and 1.3 only, and enable HSTS once HTTPS works everywhere.",
    "Return precise status codes (401 vs 403, 502 vs 504, 429 with Retry-After) so clients and dashboards can react correctly.",
    "Reuse connections (keep-alive, HTTP/2) and set explicit client timeouts.",
    "Use idempotency keys for operations that create or charge, and retry only idempotent requests automatically.",
  ],

  interview: [
    {
      question: "Explain the TLS 1.3 handshake.",
      answer: "ClientHello: supported versions, cipher suites, key share (ephemeral ECDHE public key), SNI and ALPN. ServerHello: chosen suite and the server's key share; both sides now derive handshake keys. The server then sends, encrypted, EncryptedExtensions, its certificate chain, CertificateVerify (a signature over the transcript with the certificate's private key) and Finished. The client validates the chain and host name, sends Finished, and application data flows. One round trip in total, with forward secrecy.",
      level: "advanced",
    },
    {
      question: "What is the difference between 502 and 504 from a load balancer?",
      answer: "502 Bad Gateway: the proxy could not get a valid response from the upstream (connection refused/reset, upstream crashed, malformed response). 504 Gateway Timeout: the upstream accepted the request but did not respond within the proxy's timeout. 502 points to a dead or misbehaving backend; 504 to a slow one.",
      level: "intermediate",
    },
    {
      question: "How does a client know a certificate is legitimate?",
      answer: "It builds a chain from the server's certificate through intermediates to a root in its trust store, verifies each signature with the issuer's public key, checks validity dates, CA constraints and key usage, and checks the requested host name against the leaf's Subject Alternative Names. The server proves possession of the private key by signing the handshake transcript.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-http-request",
      title: "Parse a raw HTTP/1.1 request",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`parseRequest(raw)\` that parses an HTTP/1.1 request string (lines separated by \`\\r\\n\`) into \`{ method, path, query, version, headers, body }\`:

- \`path\` is the target without the query string; \`query\` is an object of decoded query parameters (\`{}\` if none).
- Header names are lowercased; values are trimmed. If a header repeats, join the values with \`", "\`.
- \`body\` is everything after the blank line (empty string if none).`,
      requirements: ["Split head and body at the first blank line", "Lowercase header names and join repeats with \", \"", "Parse and decode the query string"],
      input: "parseRequest(\"GET /search?q=a%20b HTTP/1.1\\r\\nHost: x.com\\r\\n\\r\\n\")",
      expectedOutput: "{ method: 'GET', path: '/search', query: { q: 'a b' }, version: 'HTTP/1.1', headers: { host: 'x.com' }, body: '' }",
      starter: `function parseRequest(raw) {
  const [requestLine] = raw.split("\\r\\n");
  const [method, path, version] = requestLine.split(" ");
  return { method, path, query: {}, version, headers: {}, body: "" };
}
`,
      hints: [
        "Use `indexOf(\"\\r\\n\\r\\n\")` to find where the head ends; the body starts 4 characters later.",
        "Split the target at `?`; parse the query with `new URLSearchParams(qs)`, which also decodes `%20` and `+`.",
        "For headers, split each line at the **first** colon only.",
      ],
      tests: [
        { description: "simple GET with query", call: "parseRequest(\"GET /search?q=a%20b HTTP/1.1\\r\\nHost: x.com\\r\\n\\r\\n\")", expected: { method: "GET", path: "/search", query: { q: "a b" }, version: "HTTP/1.1", headers: { host: "x.com" }, body: "" } },
        { description: "POST with body", call: "parseRequest(\"POST /orders HTTP/1.1\\r\\nHost: api.example.com\\r\\nContent-Type: application/json\\r\\n\\r\\n{\\\"sku\\\":\\\"A\\\"}\").body", expected: "{\"sku\":\"A\"}" },
        { description: "lowercased header names", call: "Object.keys(parseRequest(\"GET / HTTP/1.1\\r\\nX-Request-ID: 1\\r\\nHOST: a\\r\\n\\r\\n\").headers)", expected: ["x-request-id", "host"] },
        { description: "colon inside value", call: "parseRequest(\"GET / HTTP/1.1\\r\\nReferer: https://a.com:8443/x\\r\\n\\r\\n\").headers.referer", expected: "https://a.com:8443/x" },
        { description: "repeated header joined", call: "parseRequest(\"GET / HTTP/1.1\\r\\nAccept: text/html\\r\\naccept: application/json\\r\\n\\r\\n\").headers.accept", expected: "text/html, application/json", hidden: true },
        { description: "no query", call: "parseRequest(\"DELETE /orders/7 HTTP/1.1\\r\\nHost: a\\r\\n\\r\\n\").query", expected: {}, hidden: true },
      ],
      solution: `function parseRequest(raw) {
  const sep = raw.indexOf("\\r\\n\\r\\n");
  const head = sep === -1 ? raw : raw.slice(0, sep);
  const body = sep === -1 ? "" : raw.slice(sep + 4);
  const [requestLine, ...headerLines] = head.split("\\r\\n");
  const [method, target, version] = requestLine.split(" ");

  const q = target.indexOf("?");
  const path = q === -1 ? target : target.slice(0, q);
  const query = {};
  if (q !== -1) {
    for (const [k, v] of new URLSearchParams(target.slice(q + 1))) query[k] = v;
  }

  const headers = {};
  for (const line of headerLines) {
    if (!line) continue;
    const i = line.indexOf(":");
    const name = line.slice(0, i).trim().toLowerCase();
    const value = line.slice(i + 1).trim();
    headers[name] = name in headers ? headers[name] + ", " + value : value;
  }
  return { method, path, query, version, headers, body };
}`,
      explanation: "This is what every HTTP server and proxy does first. Splitting at the first colon handles values containing colons; lowercasing implements case-insensitive names; joining repeated headers with a comma is the combination rule from the HTTP spec (Set-Cookie is the notable exception, which real parsers keep as a list). Production parsers also enforce size limits and reject ambiguous framing to prevent request smuggling.",
    },
    {
      kind: "code",
      id: "verify-chain",
      title: "Validate a certificate chain",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`verifyChain(chain, trustedRoots, hostname, now)\`. \`chain\` is an array (leaf first) of certificates \`{ subject, issuer, notBefore, notAfter, names, isCA }\` (times are numbers; \`names\` is the SAN list, only meaningful on the leaf). \`trustedRoots\` is an array of root subject names. Return the **first** problem found, checking in this order:

1. \`"hostname mismatch"\` if \`hostname\` matches no name in the leaf's \`names\`. A wildcard \`*.example.com\` matches exactly one extra label (\`api.example.com\`, not \`example.com\` or \`a.b.example.com\`).
2. For each certificate in order: \`"expired: <subject>"\` if \`now > notAfter\`, \`"not yet valid: <subject>"\` if \`now < notBefore\`.
3. For each link: \`"broken chain at <subject>"\` if a certificate's \`issuer\` is not the next certificate's \`subject\`, and \`"not a CA: <subject>"\` if a certificate used as an issuer has \`isCA\` false.
4. \`"untrusted root"\` if the last certificate's \`issuer\` is not in \`trustedRoots\`.

Otherwise return \`"ok"\`.`,
      requirements: ["Implement single-label wildcard matching", "Check validity periods for every certificate", "Check issuer/subject links and the CA flag", "Check the anchor against trusted roots"],
      input: "verifyChain([leaf, intermediate], [\"Root X1\"], \"api.example.com\", now)",
      expectedOutput: "\"ok\"",
      starter: `function verifyChain(chain, trustedRoots, hostname, now) {
  const leaf = chain[0];
  if (!leaf.names.includes(hostname)) return "hostname mismatch";
  return "ok";
}
`,
      hints: [
        "Wildcard: if a name starts with `*.`, the hostname must have the form `<label>.<rest>` where `<label>` has no dot and `<rest>` equals the name without `*.`.",
        "Loop over `chain` for dates; then loop `i` from 0 to `chain.length - 2` comparing `chain[i].issuer` with `chain[i + 1].subject`.",
        "The root itself is usually not sent; the last certificate's issuer must be a trusted root subject.",
      ],
      tests: [
        { description: "valid chain", call: "verifyChain([{ subject: \"api.example.com\", issuer: \"R11\", notBefore: 0, notAfter: 100, names: [\"api.example.com\"], isCA: false }, { subject: \"R11\", issuer: \"Root X1\", notBefore: 0, notAfter: 1000, names: [], isCA: true }], [\"Root X1\"], \"api.example.com\", 50)", expected: "ok" },
        { description: "wildcard matches one label", call: "verifyChain([{ subject: \"w\", issuer: \"R\", notBefore: 0, notAfter: 100, names: [\"*.example.com\"], isCA: false }, { subject: \"R\", issuer: \"Root\", notBefore: 0, notAfter: 100, names: [], isCA: true }], [\"Root\"], \"shop.example.com\", 1)", expected: "ok" },
        { description: "wildcard does not match two labels", call: "verifyChain([{ subject: \"w\", issuer: \"R\", notBefore: 0, notAfter: 100, names: [\"*.example.com\"], isCA: false }], [\"R\"], \"a.b.example.com\", 1)", expected: "hostname mismatch" },
        { description: "wildcard does not match apex", call: "verifyChain([{ subject: \"w\", issuer: \"R\", notBefore: 0, notAfter: 100, names: [\"*.example.com\"], isCA: false }], [\"R\"], \"example.com\", 1)", expected: "hostname mismatch" },
        { description: "expired leaf", call: "verifyChain([{ subject: \"api\", issuer: \"R\", notBefore: 0, notAfter: 100, names: [\"api\"], isCA: false }, { subject: \"R\", issuer: \"Root\", notBefore: 0, notAfter: 1000, names: [], isCA: true }], [\"Root\"], \"api\", 101)", expected: "expired: api" },
        { description: "missing intermediate", call: "verifyChain([{ subject: \"api\", issuer: \"R11\", notBefore: 0, notAfter: 100, names: [\"api\"], isCA: false }], [\"Root X1\"], \"api\", 10)", expected: "untrusted root" },
        { description: "broken link", call: "verifyChain([{ subject: \"api\", issuer: \"R11\", notBefore: 0, notAfter: 100, names: [\"api\"], isCA: false }, { subject: \"R10\", issuer: \"Root\", notBefore: 0, notAfter: 100, names: [], isCA: true }], [\"Root\"], \"api\", 10)", expected: "broken chain at api", hidden: true },
        { description: "issuer without CA flag", call: "verifyChain([{ subject: \"api\", issuer: \"evil\", notBefore: 0, notAfter: 100, names: [\"api\"], isCA: false }, { subject: \"evil\", issuer: \"Root\", notBefore: 0, notAfter: 100, names: [\"evil\"], isCA: false }], [\"Root\"], \"api\", 10)", expected: "not a CA: evil", hidden: true },
        { description: "not yet valid intermediate", call: "verifyChain([{ subject: \"api\", issuer: \"R\", notBefore: 0, notAfter: 100, names: [\"api\"], isCA: false }, { subject: \"R\", issuer: \"Root\", notBefore: 20, notAfter: 100, names: [], isCA: true }], [\"Root\"], \"api\", 10)", expected: "not yet valid: R", hidden: true },
      ],
      solution: `function verifyChain(chain, trustedRoots, hostname, now) {
  const matches = (pattern, host) => {
    if (!pattern.startsWith("*.")) return pattern === host;
    const rest = pattern.slice(2);
    const dot = host.indexOf(".");
    return dot > 0 && host.slice(dot + 1) === rest;
  };

  const leaf = chain[0];
  if (!leaf.names.some((n) => matches(n, hostname))) return "hostname mismatch";

  for (const cert of chain) {
    if (now > cert.notAfter) return "expired: " + cert.subject;
    if (now < cert.notBefore) return "not yet valid: " + cert.subject;
  }

  for (let i = 0; i < chain.length - 1; i++) {
    const cert = chain[i];
    const issuer = chain[i + 1];
    if (cert.issuer !== issuer.subject) return "broken chain at " + cert.subject;
    if (!issuer.isCA) return "not a CA: " + issuer.subject;
  }

  const last = chain[chain.length - 1];
  if (!trustedRoots.includes(last.issuer)) return "untrusted root";
  return "ok";
}`,
      explanation: "Real validation also verifies each cryptographic signature, key usages, path-length constraints and revocation, but the structure is the same. The `isCA` check matters: without it, any leaf certificate holder could issue certificates for other domains (a real historical bug class). The \"missing intermediate\" case reports `untrusted root` because the chain ends at a certificate whose issuer is not a root, which is exactly the error you get when a server omits its intermediate.",
    },
    {
      kind: "self-check",
      id: "nginx-tls",
      title: "Configure HTTPS on a reverse proxy",
      difficulty: "medium",
      language: "text",
      prompt: "Write an nginx server configuration that: redirects all HTTP traffic on port 80 to HTTPS (except ACME HTTP-01 challenges), serves `app.example.com` on 443 with HTTP/2 using Let's Encrypt certificates, allows only TLS 1.2 and 1.3, sends HSTS, and proxies to a backend on 127.0.0.1:3000 with the correct forwarding headers.",
      requirements: ["Port 80 redirect with an ACME exception", "TLS with the full chain and modern protocols", "HSTS header and forwarding headers"],
      hints: [
        "ACME challenges are served from `/.well-known/acme-challenge/`.",
        "Use `fullchain.pem` and `privkey.pem` from `/etc/letsencrypt/live/<domain>/`.",
        "Set `X-Forwarded-Proto $scheme` and `X-Forwarded-For $proxy_add_x_forwarded_for`.",
      ],
      checklist: [
        "Port-80 server returns `301` to `https://$host$request_uri`",
        "A `location /.well-known/acme-challenge/` is served over HTTP without redirect",
        "`listen 443 ssl` with HTTP/2 enabled (`http2 on;` in nginx 1.25.1+ or `listen 443 ssl http2` in older versions)",
        "`ssl_certificate` points to `fullchain.pem`",
        "`ssl_protocols TLSv1.2 TLSv1.3;`",
        "`add_header Strict-Transport-Security \"max-age=63072000\" always;`",
        "`proxy_set_header` for Host, X-Forwarded-For and X-Forwarded-Proto",
      ],
      solution: `server {
    listen 80;
    server_name app.example.com;
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / { return 301 https://$host$request_uri; }
}

server {
    listen 443 ssl;
    http2 on;
    server_name app.example.com;

    ssl_certificate     /etc/letsencrypt/live/app.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/app.example.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    add_header Strict-Transport-Security "max-age=63072000" always;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}`,
      explanation: "TLS terminates at nginx; the backend receives plain HTTP plus headers describing the original request. The ACME exception keeps automated renewal working after the redirect is in place. `always` makes nginx send HSTS on error responses too.",
    },
  ],

  quiz: [
    {
      id: "q-504",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your load balancer returns 504 for /reports while other endpoints work. What is most likely?",
      options: ["The backend is down", "The /reports handler takes longer than the load balancer's timeout", "The certificate expired", "DNS is misconfigured"],
      answer: 1,
      explanation: "504 means the upstream did not answer in time. A down backend gives 502/503; certificate and DNS problems would affect every endpoint.",
    },
    {
      id: "q-idempotent",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which methods are idempotent by definition? (Select all that apply)",
      options: ["GET", "PUT", "DELETE", "POST"],
      answers: [0, 1, 2],
      explanation: "Repeating GET, PUT or DELETE has the same effect as doing it once. POST is not idempotent.",
    },
    {
      id: "q-tls-rtt",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "How many round trips does a full TLS 1.3 handshake need (excluding TCP)?",
      options: ["0", "1", "2", "3"],
      answer: 1,
      explanation: "TLS 1.3 sends the key share in ClientHello, completing in 1 RTT (TLS 1.2 needed 2). Resumed sessions can use 0-RTT.",
    },
    {
      id: "q-wildcard",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A certificate for `*.example.com` is valid for `example.com`.",
      answer: false,
      explanation: "A wildcard matches exactly one label in its position; include the apex as a separate SAN.",
    },
    {
      id: "q-chain-error",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Chrome loads your site fine, but `curl` reports `unable to get local issuer certificate`. What is the likely cause?",
      options: ["The certificate is expired", "The server sends only the leaf, not the intermediate", "HSTS is misconfigured", "The server does not support HTTP/2"],
      answer: 1,
      explanation: "Browsers may fetch or cache missing intermediates; curl and many libraries do not. Serve the full chain.",
    },
  ],

  recap: [
    "HTTP messages: start line, headers, blank line, body; methods have defined safety/idempotency.",
    "Status classes: 2xx success, 3xx redirect, 4xx client, 5xx server; 502 vs 504 distinguishes dead vs slow upstreams.",
    "HTTP/2 multiplexes streams over TCP; HTTP/3 runs over QUIC/UDP; semantics are unchanged.",
    "TLS 1.3: 1-RTT handshake with ephemeral key exchange and encrypted certificates.",
    "Certificates chain leaf → intermediate → trusted root; serve the full chain and automate renewal with ACME.",
  ],

  flashcards: [
    { id: "fc-sni", kind: "definition", front: "SNI?", back: "Server Name Indication: the host name in ClientHello so a server can pick the right certificate." },
    { id: "fc-hsts", kind: "definition", front: "HSTS?", back: "`Strict-Transport-Security` header: browsers use HTTPS only for the host for max-age seconds." },
    { id: "fc-502-504", kind: "interview", front: "502 vs 504?", back: "502: invalid/no response from upstream. 504: upstream too slow (timeout)." },
    { id: "fc-fullchain", kind: "mistake", front: "'unable to get local issuer certificate'?", back: "Server is missing the intermediate certificate; serve fullchain.pem." },
    { id: "fc-curl-timing", kind: "syntax", front: "Measure DNS/TCP/TLS/TTFB with curl?", back: "`curl -w '%{time_namelookup} %{time_connect} %{time_appconnect} %{time_starttransfer}'`" },
  ],

  references: [
    { label: "MDN: An overview of HTTP", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview" },
    { label: "RFC 9110: HTTP Semantics", url: "https://www.rfc-editor.org/rfc/rfc9110" },
    { label: "RFC 8446: TLS 1.3", url: "https://www.rfc-editor.org/rfc/rfc8446" },
    { label: "Let's Encrypt: How it works", url: "https://letsencrypt.org/how-it-works/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: SSH                                                               */
/* -------------------------------------------------------------------------- */

const ssh: Lesson = {
  slug: "ssh",
  title: "SSH: Keys, Agent, Config and Tunnels",
  level: "intermediate",
  minutes: 35,
  summary: "Use SSH securely and productively: key pairs and authorized_keys, host key verification, ssh-agent, ~/.ssh/config with ProxyJump, local/remote/dynamic port forwarding, and server hardening.",
  objectives: [
    "Generate and deploy ed25519 keys and explain how public-key authentication works",
    "Explain host key verification and known_hosts",
    "Use ssh-agent safely and organise hosts in ~/.ssh/config, including bastions with ProxyJump",
    "Create local, remote and dynamic tunnels and harden sshd",
  ],
  keyConcepts: ["Public-key authentication", "authorized_keys", "Host keys and known_hosts", "ssh-agent", "Agent forwarding", "~/.ssh/config", "ProxyJump / bastion", "Local, remote and dynamic forwarding", "sshd hardening", "SSH certificates"],

  what: `**SSH** (Secure Shell) is an encrypted protocol for logging into remote machines, running commands, copying files (\`scp\`, \`sftp\`, \`rsync\` over SSH) and **tunnelling** other TCP connections. It runs over TCP port 22.

SSH authenticates **both sides**: the **server** proves its identity with a **host key** that the client remembers in \`known_hosts\`, and the **user** usually proves theirs with a **key pair**: a private key that never leaves the client and a public key listed in the server's \`~/.ssh/authorized_keys\`.`,

  why: `SSH is the front door to servers, network devices and Git hosting:

- Every \`git push\` to GitHub over \`git@github.com:\` uses SSH keys.
- Reaching a database in a private subnet requires a tunnel through a bastion host.
- Password logins on internet-facing servers are brute-forced constantly; keys and hardened sshd settings shut that down.
- Mismanaged keys (shared private keys, forwarded agents on untrusted hosts, never-rotated authorized_keys) are a common path in real breaches.

Cloud-native alternatives (AWS SSM Session Manager, GCP IAP, short-lived SSH certificates) build on the same concepts.`,

  how: `1. **Transport:** client and server agree on algorithms and run an (EC)DH key exchange to derive session keys. The server signs the exchange with its **host key**; the client checks that key against \`~/.ssh/known_hosts\`. If the host is new, it asks you to confirm the fingerprint (**trust on first use**); if the key changed, it refuses with a loud warning.
2. **User authentication:** the client offers a public key. If the server finds it in \`authorized_keys\`, it asks the client to **sign** data bound to this session with the matching private key. The server verifies the signature with the public key. The private key never crosses the network, so a malicious server cannot steal it.
3. **Connection:** the encrypted connection carries multiple **channels**: an interactive shell, a command, an SFTP subsystem, or forwarded TCP connections.`,

  subtopics: [
    {
      title: "Key pairs and authorized_keys",
      body: `Generate an **ed25519** key (small, fast, secure; use RSA 3072+ only for legacy systems) protected by a passphrase. The public key (\`.pub\`) can be shared freely; the private key must stay private (mode 600). \`ssh-copy-id\` appends your public key to the server's \`~/.ssh/authorized_keys\`.

Each line of \`authorized_keys\` can carry **options** that restrict what the key can do: \`from="10.0.0.0/8"\`, \`command="/usr/local/bin/backup"\`, \`no-port-forwarding\`, \`no-agent-forwarding\`, which is how you give a CI system a key that can only run one command.`,
      code: {
        language: "bash",
        code: `$ ssh-keygen -t ed25519 -C "ada@laptop-2025" -f ~/.ssh/id_ed25519
Generating public/private ed25519 key pair.
Enter passphrase (empty for no passphrase):
Your public key has been saved in /home/ada/.ssh/id_ed25519.pub
The key fingerprint is:
SHA256:q3xk8sJb0m2d9Y1vZ7Xc4Kp0nWf5eR6tY8uI9oP1aS2 ada@laptop-2025
$ ssh-copy-id -i ~/.ssh/id_ed25519.pub ada@web1.example.com
$ cat ~/.ssh/authorized_keys     # on the server
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIL5... ada@laptop-2025
from="10.0.5.0/24",command="/usr/local/bin/run-backup",no-pty,no-port-forwarding ssh-ed25519 AAAAC3Nz... ci-backup`,
      },
    },
    {
      title: "Host keys and known_hosts",
      body: `The first connection shows the server's host key fingerprint. **Verify it out of band** (cloud console output, config management, or published fingerprints like GitHub's) before typing \`yes\`. After that, a changed key produces \`WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!\`, which means either the server was rebuilt or someone is intercepting the connection. Remove the stale entry with \`ssh-keygen -R host\` only once you know which.

For fleets, distribute host keys ahead of time (\`known_hosts\` via config management, SSHFP DNS records, or **host certificates** signed by an SSH CA) instead of training people to type \`yes\`. Never set \`StrictHostKeyChecking no\` globally.`,
    },
    {
      title: "ssh-agent and agent forwarding",
      body: `\`ssh-agent\` holds decrypted private keys in memory so you type the passphrase once per session. \`ssh-add\` loads keys; \`ssh-add -l\` lists them; \`ssh-add -t 1h\` loads a key for a limited time. On macOS, \`UseKeychain yes\` stores the passphrase in the keychain.

**Agent forwarding** (\`ssh -A\`) lets a remote host use your local agent, e.g. to \`git pull\` from a server. But anyone with root on that remote host can use your agent socket to authenticate **as you** to other servers for as long as you are connected. Prefer **ProxyJump** for hopping through bastions (keys never leave your laptop), and use deploy keys or short-lived tokens on servers instead of forwarding.`,
    },
    {
      title: "~/.ssh/config and ProxyJump",
      body: `The client config file turns long command lines into short names. For each option, the **first obtained value wins**, so put specific \`Host\` blocks before general ones (\`Host *\` last). Patterns support \`*\` and \`?\`.

**ProxyJump** (\`-J\`) connects to a target through a bastion: ssh opens a connection to the bastion and asks it to forward a TCP stream to the target, then runs a second, end-to-end encrypted SSH session through that stream. The bastion never sees your keys or the inner session's plaintext.`,
      code: {
        language: "text",
        code: `# ~/.ssh/config
Host bastion
    HostName 203.0.113.10
    User ops
    IdentityFile ~/.ssh/id_ed25519

Host *.prod.internal
    ProxyJump bastion
    User app

Host *
    IdentitiesOnly yes
    ServerAliveInterval 30
    AddKeysToAgent yes

# usage:  ssh api-1.prod.internal   (goes through the bastion automatically)`,
      },
    },
    {
      title: "Port forwarding: local, remote and dynamic",
      body: `| Flag | Direction | Use case |
|---|---|---|
| \`-L 5433:db.internal:5432\` | **Local**: a port on your machine → a host reachable *from the server* | reach a private database from your laptop |
| \`-R 8080:localhost:3000\` | **Remote**: a port on the server → a host reachable *from your machine* | expose a local dev server to a remote host |
| \`-D 1080\` | **Dynamic**: local SOCKS proxy; destination chosen per connection | browse internal web UIs through a bastion |

Add \`-N\` (no remote command) and \`-f\` (background) for pure tunnels. The forwarded traffic is encrypted between you and the SSH server; from the server to the final destination it is plain TCP on that network.`,
      code: {
        language: "bash",
        code: `$ ssh -N -L 5433:orders-db.cluster-abc.eu-west-1.rds.amazonaws.com:5432 bastion &
$ psql "host=localhost port=5433 dbname=orders user=readonly"
orders=> select count(*) from orders;
 count
-------
 48213
$ ssh -N -D 1080 bastion   # then configure the browser to use SOCKS5 localhost:1080`,
      },
    },
  ],

  syntax: {
    body: "Core client commands and a hardened server baseline:",
    code: {
      language: "bash",
      code: `ssh user@host                     # interactive login
ssh host 'uptime; df -h /'        # run a command
ssh -J bastion user@private-host  # jump through a bastion
ssh -N -L LPORT:target:TPORT host # local forward
ssh -N -R RPORT:target:TPORT host # remote forward
ssh -N -D 1080 host               # SOCKS proxy
scp file host:/tmp/ ; rsync -az -e ssh dir/ host:/srv/dir/
ssh-keygen -t ed25519 -C comment  # new key pair
ssh-keygen -lf key.pub            # fingerprint
ssh-keygen -R host                # remove a stale known_hosts entry
ssh -v host                       # debug authentication problems

# /etc/ssh/sshd_config.d/10-hardening.conf
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
AllowGroups ssh-users
MaxAuthTries 3`,
    },
  },

  examples: [
    {
      id: "first-connect",
      title: "First connection and host key verification",
      level: "basic",
      language: "bash",
      code: `$ ssh ada@web1.example.com
The authenticity of host 'web1.example.com (203.0.113.21)' can't be established.
ED25519 key fingerprint is SHA256:Hk3sQ9wqk1m2Lx4y7Zb8Nc0Vd5Fe6Gh7Jk8Lm9Np0Q.
This key is not known by any other names.
Are you sure you want to continue connecting (yes/no/[fingerprint])? SHA256:Hk3sQ9wqk1m2Lx4y7Zb8Nc0Vd5Fe6Gh7Jk8Lm9Np0Q
Warning: Permanently added 'web1.example.com' (ED25519) to the list of known hosts.
ada@web1:~$`,
      explanation: "Instead of typing `yes`, you can paste the fingerprint you obtained out of band (e.g. from the cloud console's boot log or `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` run on the console); ssh then compares it for you. The entry in known_hosts protects every future connection.",
    },
    {
      id: "debug-auth",
      title: "Debugging 'Permission denied (publickey)'",
      level: "intermediate",
      language: "bash",
      code: `$ ssh -v deploy@web1.example.com 2>&1 | grep -E 'Offering|Authentications|denied'
debug1: Authentications that can continue: publickey
debug1: Offering public key: /home/ada/.ssh/id_rsa RSA SHA256:7d9...
debug1: Offering public key: /home/ada/.ssh/id_ed25519 ED25519 SHA256:q3x...
debug1: Authentications that can continue: publickey
deploy@web1.example.com: Permission denied (publickey).
# server side:
$ sudo journalctl -u ssh -n 3 --no-pager -o cat
Authentication refused: bad ownership or modes for file /home/deploy/.ssh/authorized_keys
Connection closed by authenticating user deploy 198.51.100.4 port 51022 [preauth]`,
      explanation: "The client side shows which keys were offered; the server log shows *why* they were refused. Here the key was right but `authorized_keys` had loose permissions (see the permissions lesson). Other common causes: wrong user, key not in the file, or too many keys offered (MaxAuthTries) before the right one, fixed with `IdentitiesOnly yes`.",
    },
    {
      id: "forward-model",
      title: "What each forwarding flag connects",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function describeForward(flag, spec) {
  const parts = spec.split(":");
  if (flag === "-D") {
    return "SOCKS proxy listening on your machine at localhost:" + parts[parts.length - 1];
  }
  const [bindPort, host, port] = parts.slice(-3);
  const bind = parts.length === 4 ? parts[0] : "localhost";
  if (flag === "-L") {
    return "your machine " + bind + ":" + bindPort + " -> (via SSH server) -> " + host + ":" + port;
  }
  return "SSH server " + bind + ":" + bindPort + " -> (via your machine) -> " + host + ":" + port;
}

console.log(describeForward("-L", "5433:db.internal:5432"));
console.log(describeForward("-R", "8080:localhost:3000"));
console.log(describeForward("-L", "0.0.0.0:9000:grafana.internal:3000"));
console.log(describeForward("-D", "1080"));`,
      expectedOutput: `your machine localhost:5433 -> (via SSH server) -> db.internal:5432
SSH server localhost:8080 -> (via your machine) -> localhost:3000
your machine 0.0.0.0:9000 -> (via SSH server) -> grafana.internal:3000
SOCKS proxy listening on your machine at localhost:1080`,
      explanation: "The target host in `-L` is resolved **by the SSH server**, so `db.internal` only needs to be reachable from there. In `-R`, `localhost:3000` means *your* machine. Binding to `0.0.0.0` exposes the tunnel to your whole network (for `-R`, the server must allow it with `GatewayPorts`); the default bind is loopback for a reason.",
    },
    {
      id: "ssh-certs",
      title: "Real-world: short-lived SSH certificates instead of authorized_keys",
      level: "real-world",
      language: "bash",
      code: `# CA operator signs ada's public key for 8 hours, valid as principal "app"
$ ssh-keygen -s /secure/user_ca -I ada@example.com -n app -V +8h ~/.ssh/id_ed25519.pub
Signed user key /home/ada/.ssh/id_ed25519-cert.pub: id "ada@example.com" serial 0 for app valid from 2025-06-02T09:00:00 to 2025-06-02T17:01:00
# every server trusts the CA once, instead of listing individual keys:
$ grep TrustedUserCAKeys /etc/ssh/sshd_config.d/ca.conf
TrustedUserCAKeys /etc/ssh/user_ca.pub
$ ssh app@api-1.prod.internal     # works today, expires automatically tonight`,
      explanation: "With an SSH CA, servers trust one CA key, and users get certificates that expire within hours. Offboarding no longer means hunting keys in authorized_keys files across the fleet. Tools like HashiCorp Vault, Teleport and Smallstep automate issuance after SSO login.",
    },
  ],

  internals: `### Protocol layers

SSH-2 (RFC 4251-4254) has three layers: the **transport layer** (algorithm negotiation, key exchange, encryption and integrity, re-keying), the **user authentication layer** (publickey, password, keyboard-interactive, GSSAPI) and the **connection layer**, which multiplexes many **channels** over one encrypted connection. Port forwards, the shell and SFTP are all channels, which is why one SSH connection can carry several tunnels.

### What the signature proves

During public-key authentication the client signs a blob containing the **session identifier** (derived from the key exchange). A signature captured from one session is useless in another, and a malicious server cannot relay it to a third server. That is also why agent forwarding is dangerous: the attacker does not need the key, only access to a signing oracle (your forwarded agent socket).

### Host key algorithms and modern crypto

Current OpenSSH defaults prefer ed25519 host keys, curve25519 or hybrid post-quantum key exchange (\`mlkem768x25519-sha256\` is the default since OpenSSH 10.0, and \`sntrup761x25519-sha512\` before that) and ChaCha20-Poly1305 or AES-GCM ciphers. DSA support has been removed, and RSA signatures with SHA-1 (\`ssh-rsa\`) are disabled by default, which is why very old servers or clients sometimes fail to connect.

### Multiplexing

\`ControlMaster auto\` with \`ControlPath\` and \`ControlPersist 10m\` reuses one authenticated connection for subsequent ssh/scp/git commands to the same host, removing handshake latency; Ansible uses this heavily.`,

  mistakes: [
    {
      title: "Disabling host key checking",
      explanation: "`StrictHostKeyChecking no` and `UserKnownHostsFile /dev/null` remove protection against man-in-the-middle attacks. For automation, pre-populate known_hosts (`ssh-keyscan` from a trusted network, then verify fingerprints) or use host certificates.",
      wrong: { language: "text", code: `Host *\n    StrictHostKeyChecking no\n    UserKnownHostsFile /dev/null` },
      right: { language: "text", code: `Host *\n    StrictHostKeyChecking ask\n    # new hosts: accept-new only inside trusted automation\n    HashKnownHosts yes` },
    },
    {
      title: "Forwarding your agent to shared servers",
      explanation: "Root on that server can use your agent to log into anything your keys can reach while you are connected. Use ProxyJump to traverse bastions and deploy keys or tokens for server-side Git access.",
      wrong: { language: "bash", code: `ssh -A bastion` },
      right: { language: "bash", code: `ssh -J bastion app@api-1.prod.internal` },
    },
    {
      title: "Sharing one private key across a team",
      explanation: "Shared keys cannot be revoked for one person, provide no audit trail and leak easily. Give every person and every system its own key (or certificate) and remove keys on offboarding.",
    },
    {
      title: "Leaving password authentication enabled on public servers",
      explanation: "Internet-facing SSH receives continuous password-guessing attempts. Disable passwords, disallow root login, and restrict who may log in.",
      wrong: { language: "text", code: `PasswordAuthentication yes\nPermitRootLogin yes` },
      right: { language: "text", code: `PasswordAuthentication no\nPermitRootLogin no\nAllowGroups ssh-users` },
    },
  ],

  bestPractices: [
    "Use ed25519 keys with a passphrase, loaded into ssh-agent with a lifetime; one key per person and per device.",
    "Verify host key fingerprints out of band, or distribute them via config management or host certificates.",
    "Reach private hosts with ProxyJump through a hardened bastion (or SSM/IAP), not agent forwarding or public IPs.",
    "Harden sshd: no passwords, no root login, AllowGroups, and drop-in files in /etc/ssh/sshd_config.d/; validate with `sshd -t` before reloading.",
    "Prefer short-lived SSH certificates for large fleets so access expires automatically.",
  ],

  interview: [
    {
      question: "How does SSH public-key authentication work, and why can't the server steal your private key?",
      answer: "The client offers a public key; if it is in authorized_keys, the server asks for a signature over data that includes the unique session ID. The client signs with its private key and the server verifies with the public key. Only the signature crosses the network, and it is bound to that session, so it cannot be replayed elsewhere.",
      level: "intermediate",
    },
    {
      question: "What is the difference between ssh -L and ssh -R?",
      answer: "-L opens a listening port on the client and forwards connections through the SSH server to a destination reachable from the server (reach private services). -R opens a listening port on the server and forwards connections back through the client to a destination reachable from the client (expose a local service to the remote side).",
      level: "intermediate",
    },
    {
      question: "Why is ProxyJump safer than agent forwarding for using a bastion?",
      answer: "With ProxyJump the bastion only forwards an encrypted TCP stream; authentication to the target happens end to end from your laptop, so the bastion never gets access to your keys. With agent forwarding, a compromised bastion can use your agent socket to authenticate as you to other hosts.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "ssh-config-resolve",
      title: "Resolve effective options from ~/.ssh/config",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`resolveSshConfig(text, host)\` that returns the effective options for \`host\` as an object with **lowercased** keyword keys, following OpenSSH rules:

- Lines are \`Keyword value...\` (extra spaces allowed); blank lines and lines starting with \`#\` are ignored.
- \`Host p1 p2 ...\` starts a block that applies if **any** pattern matches. Patterns support \`*\` (any sequence) and \`?\` (one character). Lines before the first \`Host\` apply to every host.
- For each keyword, the **first** value obtained wins; later blocks cannot override it.
- Do not include \`host\` itself in the result.`,
      requirements: ["Parse Host blocks and keyword lines", "Implement * and ? glob matching", "First value wins per keyword", "Keys are lowercase"],
      input: "resolveSshConfig(config, \"api-1.prod.internal\")",
      expectedOutput: "{ proxyjump: 'bastion', user: 'app', identitiesonly: 'yes' }",
      starter: `function resolveSshConfig(text, host) {
  const result = {};
  for (const line of text.split("\\n")) {
    const [key, ...rest] = line.trim().split(" ").filter(Boolean);
    if (key) result[key.toLowerCase()] = rest.join(" ");
  }
  return result;
}
`,
      hints: [
        "Write a recursive `glob(pattern, str)`: `*` matches zero characters (`glob(p.slice(1), s)`) or one more (`glob(p, s.slice(1))`); `?` or an equal character consumes one of each.",
        "Track `active` (does the current block apply?). Start with `true` for lines before the first Host.",
        "When `active`, set `result[key]` only if it is not already set.",
      ],
      tests: [
        {
          description: "specific block plus defaults",
          call: "resolveSshConfig([\"Host bastion\", \"  HostName 203.0.113.10\", \"  User ops\", \"\", \"Host *.prod.internal\", \"  ProxyJump bastion\", \"  User app\", \"\", \"Host *\", \"  User ada\", \"  IdentitiesOnly yes\"].join(\"\\n\"), \"api-1.prod.internal\")",
          expected: { proxyjump: "bastion", user: "app", identitiesonly: "yes" },
        },
        {
          description: "bastion block",
          call: "resolveSshConfig([\"Host bastion\", \"  HostName 203.0.113.10\", \"  User ops\", \"Host *\", \"  User ada\"].join(\"\\n\"), \"bastion\")",
          expected: { hostname: "203.0.113.10", user: "ops" },
        },
        {
          description: "first value wins even if Host * comes first",
          call: "resolveSshConfig([\"Host *\", \"  User ada\", \"Host db\", \"  User postgres\"].join(\"\\n\"), \"db\")",
          expected: { user: "ada" },
        },
        {
          description: "? and multiple patterns, comments",
          call: "resolveSshConfig([\"# fleet\", \"Host web? cache-*\", \"  Port 2222\", \"Host *\", \"  Port 22\"].join(\"\\n\"), \"web3\")",
          expected: { port: "2222" },
        },
        {
          description: "? matches exactly one character",
          call: "resolveSshConfig([\"Host web?\", \"  Port 2222\", \"Host *\", \"  Port 22\"].join(\"\\n\"), \"web10\")",
          expected: { port: "22" },
          hidden: true,
        },
        {
          description: "global lines before first Host",
          call: "resolveSshConfig([\"ServerAliveInterval 30\", \"Host x\", \"  User u\"].join(\"\\n\"), \"y\")",
          expected: { serveraliveinterval: "30" },
          hidden: true,
        },
      ],
      solution: `function resolveSshConfig(text, host) {
  const glob = (p, s) => {
    if (p === "") return s === "";
    if (p[0] === "*") return glob(p.slice(1), s) || (s.length > 0 && glob(p, s.slice(1)));
    if (s.length > 0 && (p[0] === "?" || p[0] === s[0])) return glob(p.slice(1), s.slice(1));
    return false;
  };

  const result = {};
  let active = true; // lines before the first Host apply everywhere
  for (const raw of text.split("\\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const [keyword, ...rest] = line.split(" ").filter(Boolean);
    const key = keyword.toLowerCase();
    if (key === "host") {
      active = rest.some((pattern) => glob(pattern, host));
      continue;
    }
    if (active && !(key in result)) result[key] = rest.join(" ");
  }
  return result;
}`,
      explanation: "\"First obtained value wins\" is the rule that surprises people: a `Host *` block at the top of the file sets defaults that specific blocks below can no longer change, which is why `Host *` belongs at the end. Real OpenSSH also supports negated patterns (`!pattern`), `Match` blocks and some keywords (like `IdentityFile`, `LocalForward`) that accumulate instead of being overridden. You can check the real result with `ssh -G host`.",
    },
    {
      kind: "self-check",
      id: "bastion-setup",
      title: "Configure bastion access and harden sshd",
      difficulty: "medium",
      language: "text",
      prompt: "Write (1) a `~/.ssh/config` that reaches every host matching `*.prod.internal` through `bastion.example.com` (user `ops`) as user `app`, using a dedicated key `~/.ssh/prod_ed25519`, with keep-alives and connection multiplexing; and (2) an sshd drop-in that disables password and root login, limits logins to group `ssh-users`, disables agent forwarding, and the command to validate the server config before reloading.",
      requirements: ["Use ProxyJump, not agent forwarding", "Specific blocks before Host *", "sshd drop-in plus validation command"],
      hints: ["`IdentitiesOnly yes` stops ssh offering every key in the agent.", "Multiplexing uses ControlMaster, ControlPath and ControlPersist.", "`sshd -t` checks the configuration syntax."],
      checklist: [
        "A `Host bastion.example.com` (or alias) block with `User ops`",
        "`Host *.prod.internal` block with `ProxyJump bastion...`, `User app` and `IdentityFile ~/.ssh/prod_ed25519`",
        "`IdentitiesOnly yes` and `ServerAliveInterval` set",
        "`ControlMaster auto`, a `ControlPath` containing `%C` or `%r@%h:%p`, and `ControlPersist`",
        "Drop-in has `PasswordAuthentication no`, `PermitRootLogin no`, `AllowGroups ssh-users`, `AllowAgentForwarding no`",
        "Validation with `sudo sshd -t` before `sudo systemctl reload ssh` (or sshd)",
      ],
      solution: `# ~/.ssh/config
Host bastion.example.com
    User ops
    IdentityFile ~/.ssh/prod_ed25519
    IdentitiesOnly yes

Host *.prod.internal
    User app
    ProxyJump bastion.example.com
    IdentityFile ~/.ssh/prod_ed25519
    IdentitiesOnly yes

Host *
    ServerAliveInterval 30
    ControlMaster auto
    ControlPath ~/.ssh/cm-%C
    ControlPersist 10m

# /etc/ssh/sshd_config.d/10-hardening.conf (on every server)
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
AllowGroups ssh-users
AllowAgentForwarding no

# validate, then reload (keep your current session open while testing!)
sudo sshd -t && sudo systemctl reload ssh`,
      explanation: "ProxyJump keeps keys on the laptop; IdentitiesOnly avoids MaxAuthTries failures; multiplexing makes repeated connections (Ansible, scp) instant. Validating with `sshd -t` and keeping an existing session open while testing protects you from locking yourself out of the server.",
    },
  ],

  quiz: [
    {
      id: "q-ssh-L",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A database at `10.0.3.7:5432` is reachable only from the bastion. Which command lets you connect to it as `localhost:5433` from your laptop?",
      options: ["ssh -R 5433:10.0.3.7:5432 bastion", "ssh -L 5433:10.0.3.7:5432 bastion", "ssh -D 5433 10.0.3.7", "ssh -L 5432:localhost:5433 bastion"],
      answer: 1,
      explanation: "Local forwarding listens on your machine (5433) and the SSH server connects onward to 10.0.3.7:5432.",
    },
    {
      id: "q-host-key-changed",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You see `REMOTE HOST IDENTIFICATION HAS CHANGED` for a production server. What is the right response?",
      options: ["Run `ssh-keygen -R host` and reconnect immediately", "Set StrictHostKeyChecking no", "Find out whether the server was rebuilt and verify the new fingerprint out of band before trusting it", "Use a password instead"],
      answer: 2,
      explanation: "A changed key can mean a rebuild or an interception. Verify the new fingerprint through a trusted channel before removing the old entry.",
    },
    {
      id: "q-config-order",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "With this config, which user does `ssh db` use?",
      code: { language: "text", code: `Host *\n    User ada\nHost db\n    User postgres` },
      options: ["ada", "postgres", "the local username", "an error"],
      answer: 0,
      explanation: "For each option the first obtained value wins, so `Host *` at the top sets User before the `db` block is reached. Put `Host *` last.",
    },
    {
      id: "q-agent",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With agent forwarding, root on the remote server can authenticate as you to other servers while you are connected.",
      answer: true,
      explanation: "Root can access the forwarded agent socket and request signatures. Prefer ProxyJump.",
    },
    {
      id: "q-keytype",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete: `ssh-keygen -t ______` generates the recommended modern key type.",
      accepted: ["ed25519"],
      explanation: "ed25519 keys are short, fast and secure; use RSA only for legacy compatibility.",
    },
  ],

  recap: [
    "SSH authenticates the server (host key, known_hosts) and the user (key pair, authorized_keys).",
    "The private key never leaves the client; it signs a session-bound challenge.",
    "Use ssh-agent with passphrased ed25519 keys; avoid agent forwarding.",
    "~/.ssh/config: first value wins, specific blocks first, ProxyJump for bastions.",
    "-L local, -R remote, -D SOCKS forwarding; harden sshd and validate with sshd -t.",
  ],

  flashcards: [
    { id: "fc-proxyjump", kind: "syntax", front: "Connect to a private host through a bastion?", back: "`ssh -J bastion user@private-host` (or `ProxyJump` in ~/.ssh/config)." },
    { id: "fc-L", kind: "concept", front: "`ssh -L 5433:db:5432 bastion`?", back: "localhost:5433 on your machine is forwarded via bastion to db:5432." },
    { id: "fc-first-wins", kind: "mistake", front: "Why put `Host *` last in ssh config?", back: "The first obtained value for each option wins; defaults at the top override specific blocks." },
    { id: "fc-known-hosts", kind: "definition", front: "known_hosts?", back: "Client-side list of trusted server host keys, protecting against man-in-the-middle attacks." },
    { id: "fc-sshd-t", kind: "syntax", front: "Validate sshd config before reload?", back: "`sudo sshd -t`" },
  ],

  references: [
    { label: "OpenSSH manual pages", url: "https://www.openssh.com/manual.html" },
    { label: "man 5 ssh_config", url: "https://man.openbsd.org/ssh_config" },
    { label: "man 5 sshd_config", url: "https://man.openbsd.org/sshd_config" },
    { label: "RFC 4251: SSH Protocol Architecture", url: "https://www.rfc-editor.org/rfc/rfc4251" },
  ],
};

const dnsHttpSsh: Module = {
  slug: "dns-http-ssh",
  title: "DNS, HTTP/HTTPS and SSH",
  level: "intermediate",
  introduction: `Three application-layer protocols carry almost all operational traffic: DNS turns names into addresses, HTTP(S) carries web and API traffic securely, and SSH gives you secure remote access and tunnels. This module explains how each works internally and how to configure, secure and debug them.`,
  objectives: [
    "Trace DNS resolution and plan record changes around TTLs",
    "Read HTTP traffic and diagnose status codes and timing",
    "Explain TLS 1.3 and certificate validation, and automate certificates",
    "Use SSH keys, config, bastions and tunnels securely",
  ],
  lessons: [dns, httpHttps, ssh],
  quiz: [
    {
      id: "m4-sequence",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "For a first request to `https://api.example.com`, what is the correct order?",
      options: ["TLS → DNS → TCP → HTTP", "DNS → TCP → TLS → HTTP", "TCP → DNS → TLS → HTTP", "DNS → TLS → TCP → HTTP"],
      answer: 1,
      explanation: "The name must be resolved before connecting; TLS runs over the established TCP connection; HTTP runs inside TLS.",
    },
    {
      id: "m4-ttl",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Updating a DNS record immediately updates every resolver's cached copy.",
      answer: false,
      explanation: "Resolvers keep cached answers until their TTL expires; changes propagate by expiry.",
    },
    {
      id: "m4-cert",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your monitoring shows certificate expiry in 5 days though cert-manager is installed. What should you check first?",
      options: ["The HTTP/2 configuration", "Whether ACME challenges are failing (cert-manager Certificate/Order status, DNS or HTTP-01 reachability)", "The DNS TTL of the domain", "The SSH host keys"],
      answer: 1,
      explanation: "Automated renewal normally happens 30 days before expiry; a certificate this close to expiry means renewal has been failing.",
    },
    {
      id: "m4-ssh",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are good SSH security practices? (Select all that apply)",
      options: ["PasswordAuthentication no", "Agent forwarding to every server", "Verifying host key fingerprints out of band", "Short-lived SSH certificates", "Sharing one deploy key among the team"],
      answers: [0, 2, 3],
      explanation: "Agent forwarding to untrusted hosts and shared keys both weaken security.",
    },
    {
      id: "m4-http-version",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which protocol runs HTTP over QUIC?",
      options: ["HTTP/1.1", "HTTP/2", "HTTP/3", "HTTPS"],
      answer: 2,
      explanation: "HTTP/3 maps HTTP semantics onto QUIC streams over UDP.",
    },
  ],
  assignment: {
    title: "Ship a secure endpoint end to end",
    brief: "Take a small web service from a bare VM to a public HTTPS endpoint: DNS records, TLS via ACME, a reverse proxy, and SSH access through a bastion only.",
    requirements: [
      "Create A/AAAA (or alias) and CAA records for your domain with deliberate TTLs, managed as code if possible",
      "Obtain a certificate via ACME and configure nginx or Caddy with HTTP→HTTPS redirect, HSTS and the full chain",
      "Restrict SSH on the app server to the bastion's address and use ProxyJump from your laptop",
      "Document a curl -w timing breakdown and an openssl s_client chain dump of the final endpoint",
    ],
    acceptanceCriteria: [
      "SSL Labs (or testssl.sh) grades the endpoint A or better",
      "`ssh app-server` from the laptop works only through the bastion; direct SSH times out",
      "`dig +trace` output shows the delegation to your DNS provider",
      "Renewal is automated and verified with a dry run (e.g. `certbot renew --dry-run`)",
    ],
    stretchGoals: ["Enable HTTP/3 and verify it with `curl --http3`", "Replace authorized_keys with short-lived SSH certificates"],
  },
  summary: [
    "DNS resolves names hierarchically with caching governed by TTLs.",
    "HTTP defines request/response semantics; HTTPS adds TLS for confidentiality, integrity and server authentication.",
    "Certificates chain to trusted roots; automate issuance and monitor expiry.",
    "SSH provides authenticated, encrypted access and tunnels; keys, config and bastions should be managed deliberately.",
  ],
};

export default dnsHttpSsh;
