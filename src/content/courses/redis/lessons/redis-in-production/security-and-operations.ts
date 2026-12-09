import type { Lesson } from "@/types/content";

const securityAndOperations: Lesson = {
  slug: "security-and-operations",
  title: "Security, Monitoring and Operations: ACLs, TLS, Slow Logs, Metrics and Runbooks",
  level: "advanced",
  minutes: 50,
  summary: "Lock Redis down (network exposure, protected mode, ACL users with least privilege, TLS, protected configs and patching), then operate it: the metrics that matter, SLOWLOG and LATENCY, client and buffer limits, alerting, safe upgrades and the classic production pitfalls.",
  objectives: [
    "Explain why an exposed Redis is dangerous and harden network access with bind, protected mode, firewalls and TLS",
    "Create least-privilege ACL users with command categories, key patterns and channel patterns",
    "Identify the INFO metrics that matter and turn them into alerts",
    "Diagnose slow commands and latency spikes with SLOWLOG, LATENCY and commandstats",
    "Avoid production pitfalls: KEYS, MONITOR, unbounded buffers, missing timeouts and unpatched servers",
    "Plan zero-downtime upgrades and routine operational checks",
  ],
  keyConcepts: ["Protected mode", "bind", "ACL users", "Command categories (@read, @dangerous)", "Key patterns (~, %R~, %W~)", "Channel patterns (&)", "ACL LOG", "TLS (tls-port)", "Protected configs", "INFO metrics", "SLOWLOG", "LATENCY monitor", "INFO commandstats / latencystats", "Client output buffer limits", "redis_exporter", "Rolling upgrades"],

  what: `Running Redis in production means two jobs beyond writing correct commands:

- **Security**: making sure only the right services can reach Redis, that each of them can run only the commands and touch only the keys it needs, and that traffic is encrypted where networks are not trusted. Redis was designed to sit on a trusted network, so most protections are opt-in configuration rather than defaults.
- **Operations**: knowing what "healthy" looks like (memory, latency, hit ratio, replication, persistence), noticing when it changes, finding the command or client responsible, and making changes (upgrades, config, failovers) without downtime.

This lesson builds on the persistence, replication, Cluster, client and memory lessons, and turns them into a checklist you can apply to a real deployment.`,

  why: `Internet-exposed Redis instances are found and abused within minutes of going online: scanners look for port 6379, and an instance without authentication lets an attacker read and wipe data, mine cryptocurrency through loaded modules, or (on older versions) use \`CONFIG SET dir\` plus \`SAVE\` to write files such as SSH keys or cron jobs onto the host. Inside a private network, one compromised service with the shared \`default\` password can \`FLUSHALL\` every other team's data.

Operationally, Redis failures are usually slow-building: memory creeps towards \`maxmemory\` until evictions or OOM errors start, a new feature runs \`KEYS *\` or an \`HGETALL\` on a million-field hash and blocks the event loop, a pub/sub consumer falls behind and its output buffer eats gigabytes, or a background save starts failing and nobody notices until a restart loses a day of data. All of these show up in metrics long before they become outages, if you collect and alert on the right ones.`,

  how: `**Defence in depth, outside to inside:**

1. **Network**: Redis listens only on private interfaces (\`bind\`), security groups/firewalls allow only application subnets, and **protected mode** refuses remote connections when no password is set.
2. **Transport**: TLS (\`tls-port\`) encrypts client, replication and cluster-bus traffic and can require client certificates.
3. **Authentication and authorisation**: ACL users (Redis 6+) each have a password, a set of allowed **command categories/commands**, allowed **key patterns** and allowed **pub/sub channel patterns**. The \`default\` user is disabled or restricted.
4. **Server hardening**: dangerous configuration (\`dir\`, \`dbfilename\`), \`DEBUG\` and \`MODULE\` commands are blocked at runtime by default since Redis 7 (protected configs), Redis runs as an unprivileged user, and the server is patched promptly.

**Observability, from aggregate to specific:**

1. \`INFO\` exposes counters and gauges (memory, clients, hits/misses, evictions, persistence status, replication) that an exporter scrapes every few seconds into Prometheus or a cloud monitor.
2. \`INFO commandstats\` and \`INFO latencystats\` (Redis 7+) show which commands are called most, how long they take and their latency percentiles.
3. \`SLOWLOG\` records individual commands that exceeded a threshold, with their arguments and the client that sent them.
4. The **latency monitor** (\`LATENCY LATEST/HISTORY/DOCTOR\`) records spikes caused by events such as forks, AOF fsync, expiry cycles or eviction.
5. \`CLIENT LIST\` shows each connection's name, idle time, buffers and current command, which is how you find the culprit.`,

  subtopics: [
    {
      title: "Network exposure and protected mode",
      body: `The default configuration binds to loopback only (\`bind 127.0.0.1 -::1\`) and enables **protected mode**: if the server is bound to all interfaces *and* the \`default\` user has no password, it accepts connections only from loopback and replies to others with an error explaining how to fix it. Container images often override \`bind\` to \`0.0.0.0\` so other containers can connect, which makes the network layer your main protection.

Rules that prevent most incidents:

- Never expose 6379 (or the cluster bus port, 16379) to the internet. Put Redis in private subnets and allow only the application security group.
- Do not disable protected mode to "make it work"; set a password or ACL users instead.
- Remember that **Sentinel** (26379) and the **cluster bus** are network services too: firewall and authenticate them (\`sentinel auth-pass\`, \`masteruser\`/\`masterauth\`, \`requirepass\` on Sentinel itself).
- Redis is not designed to be safe against a client that can run arbitrary commands. Authentication and ACLs limit *who* can connect and *what* they can do; they are not a reason to expose the port.`,
      code: {
        language: "bash",
        code: `# redis.conf: network basics
bind 10.0.1.10 127.0.0.1      # private interface + loopback only
protected-mode yes
port 6379
tcp-keepalive 300
timeout 0                     # or N seconds to close idle clients (not for pools/subscribers)
maxclients 10000`,
      },
    },
    {
      title: "ACL users: least privilege",
      body: `Since Redis 6, authentication is per **user** (\`AUTH username password\` or \`HELLO 3 AUTH username password\`). \`requirepass\` still works and simply sets the password of the \`default\` user, which by default can run every command on every key.

An ACL user is a list of rules applied left to right:

| Rule | Meaning |
|---|---|
| \`on\` / \`off\` | Enable or disable the user |
| \`>password\` / \`#<sha256>\` | Add a password (stored as a SHA-256 hash) |
| \`+@read\`, \`-@dangerous\`, \`+get\`, \`-flushall\` | Allow/deny command categories or single commands |
| \`~cache:*\` | Allow read+write on keys matching the glob |
| \`%R~stats:*\` / \`%W~queue:*\` | Read-only / write-only key patterns (Redis 7+) |
| \`&notifications:*\` | Allow pub/sub channels matching the glob |
| \`resetchannels\`, \`resetkeys\`, \`nocommands\` | Start from nothing |
| \`(...)\` | A **selector** (Redis 7+): an extra, independent set of permissions |

Since Redis 7, new users have **no channel access** by default (\`acl-pubsub-default resetchannels\`), so pub/sub users need explicit \`&\` patterns.

Give every service its own user, named after the service, with only the categories and key prefixes it uses. That limits the blast radius of a leaked credential, makes \`ACL LOG\` and \`CLIENT LIST\` show *which* service did something, and lets you rotate one service's password without touching the others (a user can have two passwords during rotation).`,
      code: {
        language: "bash",
        code: `# users.acl (load with: aclfile /etc/redis/users.acl)
user default off
user admin on >long-admin-secret ~* &* +@all
user cache-svc on >cache-secret ~cache:* -@all +@read +@write +@string +@hash -@dangerous
user worker on >worker-secret ~bull:* -@all +@read +@write +@list +@sortedset +@stream +@scripting +@connection -@dangerous
user analytics on >analytics-secret %R~stats:* %R~cache:* -@all +@read +@connection
user notifier on >notifier-secret resetchannels &notify:* -@all +@pubsub +@connection

# operator commands
ACL WHOAMI
ACL LIST
ACL DRYRUN cache-svc SET session:1 x      # Redis 7+: would this be allowed?
ACL LOG 10                                # recent denials: user, command, key, client
ACL SAVE                                  # persist runtime changes back to the aclfile`,
      },
    },
    {
      title: "TLS, protected configs and patching",
      body: `**TLS** is built into Redis since 6.0 (when compiled with TLS support, which official packages and images generally are). Enable it with \`tls-port\`, certificates and keys, optionally require client certificates (\`tls-auth-clients yes\`), and turn it on for replication (\`tls-replication yes\`) and the cluster bus (\`tls-cluster yes\`). Clients use \`rediss://\` URLs. TLS costs CPU; Redis 8 and Valkey 8 can offload TLS work to I/O threads.

**Protected configs (Redis 7+)**: \`enable-protected-configs\`, \`enable-debug-command\` and \`enable-module-command\` default to \`no\`, so \`CONFIG SET dir\`, \`CONFIG SET dbfilename\`, \`DEBUG\` and \`MODULE LOAD\` are refused at runtime even for users allowed to run \`CONFIG\`. This closes the classic "write an SSH key through \`CONFIG SET dir\`" attack. Keep them off, and still deny \`@dangerous\` to application users. ACLs are preferred over the older \`rename-command\` trick, which breaks tools and replication of renamed commands.

**Patching**: Redis has had serious vulnerabilities, mostly reachable by *authenticated* clients that can run scripts or crafted commands. In October 2025, for example, a critical use-after-free in the embedded Lua interpreter (CVE-2025-49844) allowed an authenticated user to escape the Lua sandbox, and was fixed in patch releases of the supported Redis lines and in Valkey. The lessons: subscribe to the security advisories of the distribution you run (Redis, Valkey or your cloud provider), apply patch releases quickly, deny \`@scripting\` to users that do not need it, and never rely on "it requires authentication" when every service shares one password.`,
      code: {
        language: "bash",
        code: `# redis.conf: TLS only
port 0                                  # disable plaintext
tls-port 6379
tls-cert-file /etc/redis/tls/redis.crt
tls-key-file /etc/redis/tls/redis.key
tls-ca-cert-file /etc/redis/tls/ca.crt
tls-auth-clients optional               # 'yes' to require client certificates
tls-replication yes
tls-cluster yes

# keep runtime-dangerous features off (defaults since Redis 7)
enable-protected-configs no
enable-debug-command no
enable-module-command no`,
      },
    },
    {
      title: "Metrics that matter",
      body: `Scrape \`INFO\` every 10-15 seconds (the Prometheus \`redis_exporter\` and every cloud monitor do this) and watch these:

| Area | Metric | Why |
|---|---|---|
| Memory | \`used_memory\` vs \`maxmemory\` | Eviction or OOM errors start at the limit |
| Memory | \`mem_fragmentation_ratio\` | > 1.5 fragmented, < 1 swapping (see the memory lesson) |
| Cache | \`keyspace_hits\` / (\`hits\` + \`misses\`) | Hit ratio drop = cold cache, bad keys or evictions |
| Cache | \`evicted_keys\`, \`expired_keys\` rate | Evictions on a noeviction or queue instance are a bug |
| Load | \`instantaneous_ops_per_sec\`, CPU (\`used_cpu_sys/user\`) | Main thread near 100% CPU = at capacity |
| Clients | \`connected_clients\`, \`blocked_clients\`, \`rejected_connections\` | Leaks, pool misconfig, \`maxclients\` hit |
| Persistence | \`rdb_last_bgsave_status\`, \`aof_last_write_status\`, \`latest_fork_usec\` | Silent persistence failures and fork latency |
| Replication | \`master_link_status\`, replica \`lag\`, \`connected_slaves\` | Replicas down or resyncing |
| Latency | \`INFO latencystats\` p99, \`redis-cli --latency\` | User-visible slowness |

Alert on **symptoms with thresholds and durations** (memory > 85% for 10 minutes, p99 > 5 ms for 5 minutes, any \`rejected_connections\` increase, persistence status not \`ok\`, replica link down for 1 minute) rather than on every blip.`,
    },
    {
      title: "Finding slow commands and latency spikes",
      body: `**SLOWLOG** records commands whose *execution time* (not network time) exceeds \`slowlog-log-slower-than\` microseconds (default 10000 = 10 ms), keeping the last \`slowlog-max-len\` entries (default 128). Each entry has an ID, timestamp, duration, the arguments (truncated) and the client address and name. Lower the threshold to 1-5 ms on latency-sensitive instances and raise the length to around 1000.

The **latency monitor** is off by default (\`latency-monitor-threshold 0\`). Set it to, say, 50 ms to record spikes per event class: \`command\` and \`fast-command\`, \`fork\`, \`aof-fsync-always\`, \`aof-write\`, \`expire-cycle\`, \`eviction-cycle\` and others. \`LATENCY DOCTOR\` prints a human-readable analysis with advice.

Typical culprits and fixes:

- \`KEYS pattern\` → use \`SCAN\` with \`MATCH\`/\`COUNT\`, and deny \`KEYS\` via ACL.
- \`HGETALL\`/\`SMEMBERS\`/\`LRANGE 0 -1\` on huge collections → \`HSCAN\`/\`SSCAN\`, pagination, or split the key.
- \`DEL\` of big keys → \`UNLINK\` and \`lazyfree-lazy-user-del yes\`.
- Fork latency on large datasets → persistence on replicas, disable transparent huge pages.
- Long Lua scripts → keep scripts short; \`busy-reply-threshold\` (formerly \`lua-time-limit\`, default 5 s) only makes Redis start answering \`BUSY\`, it does not stop the script.

Avoid **\`MONITOR\`** on busy production servers: it streams every command to the monitoring client and can cut throughput substantially. Use it briefly on a replica or staging instead.`,
      code: {
        language: "bash",
        code: `CONFIG SET slowlog-log-slower-than 5000     # 5 ms
CONFIG SET slowlog-max-len 1000
SLOWLOG GET 2
1) 1) (integer) 8812                # id
   2) (integer) 1765200311          # unix time
   3) (integer) 843112              # microseconds
   4) 1) "KEYS"
      2) "session:*"
   5) "10.0.3.17:51234"
   6) "admin-script"                # client name (CLIENT SETNAME / client option)

CONFIG SET latency-monitor-threshold 50
LATENCY LATEST
LATENCY DOCTOR

INFO commandstats                   # cmdstat_hgetall:calls=...,usec_per_call=...
INFO latencystats                   # latency_percentiles_usec_get:p50=...,p99=...
CLIENT LIST                         # name, idle, qbuf, omem, cmd per connection
redis-cli --latency-history -i 5    # client-side round-trip latency over time`,
      },
    },
    {
      title: "Client limits, upgrades and routine operations",
      body: `**Buffers and limits.** Each client has an output buffer. Slow pub/sub subscribers and replicas are capped by \`client-output-buffer-limit\` (defaults: \`pubsub 32mb 8mb 60\`, \`replica 256mb 64mb 60\`), after which Redis disconnects them. Normal clients are unlimited by default, so one client reading a huge reply over a slow link can use gigabytes; Redis 7 added \`maxmemory-clients\` to cap total client memory and evict the biggest clients first. Name every connection (\`CLIENT SETNAME\`, or the client library's \`name\` option) so \`CLIENT LIST\` and \`SLOWLOG\` tell you which service is responsible.

**Upgrades without downtime.** With replication: upgrade replicas first, let them sync, fail over (\`SENTINEL FAILOVER\`, \`CLUSTER FAILOVER\` on a replica, or \`FAILOVER\`), then upgrade the old primary. Replicas may run a newer version than the primary, not the other way round, so always upgrade replicas first. Read the release notes for changed defaults, removed configs and licence changes (Redis 7.4 moved to RSALv2/SSPLv1; Redis 8 added AGPLv3; Valkey stays BSD), and test the RDB/AOF loading path because newer RDB versions cannot be loaded by older servers.

**Routine checks.** Weekly: \`redis-cli --bigkeys\`/\`--memkeys\` on a replica, SLOWLOG review, memory growth trend. Monthly: restore a backup into a scratch instance, rehearse a failover. Always: keep config in version control (or use \`CONFIG REWRITE\` after runtime changes) so a restart does not undo a fix.`,
    },
  ],

  syntax: {
    body: "A hardened, observable baseline configuration and the ACL syntax in one place:",
    code: {
      language: "bash",
      code: `# --- redis.conf baseline ---
bind 10.0.1.10 127.0.0.1
protected-mode yes
port 0
tls-port 6379
tls-cert-file /etc/redis/tls/redis.crt
tls-key-file /etc/redis/tls/redis.key
tls-ca-cert-file /etc/redis/tls/ca.crt
aclfile /etc/redis/users.acl
maxclients 10000
maxmemory 6gb
maxmemory-clients 5%
slowlog-log-slower-than 5000
slowlog-max-len 1000
latency-monitor-threshold 50
lazyfree-lazy-user-del yes

# --- ACL rule grammar ---
ACL SETUSER <name> [on|off] [>pass|<pass|#hash|nopass]
                   [~keyglob | %R~keyglob | %W~keyglob | allkeys | resetkeys]
                   [&channelglob | allchannels | resetchannels]
                   [+cmd | -cmd | +@category | -@category | allcommands | nocommands]
                   [(selector rules ...)]
ACL CAT                    # list categories; ACL CAT dangerous lists its commands
ACL DELUSER <name>
AUTH <name> <password>`,
    },
  },

  examples: [
    {
      id: "acl-model",
      title: "How ACL rules decide: categories first, then keys",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A tiny model of Redis ACL checks: command categories + key glob patterns
const CATEGORY = {
  GET: ["read", "string"], MGET: ["read", "string"], SET: ["write", "string"],
  DEL: ["write", "keyspace"], KEYS: ["read", "keyspace", "dangerous"],
  CONFIG: ["admin", "dangerous"],
};

function globMatch(p, s) {           // supports * and ?
  if (p === "") return s === "";
  if (p[0] === "*") return globMatch(p.slice(1), s) || (s !== "" && globMatch(p, s.slice(1)));
  return s !== "" && (p[0] === "?" || p[0] === s[0]) && globMatch(p.slice(1), s.slice(1));
}

function makeUser(name, spec) {
  const user = { name, on: false, allow: new Set(), deny: new Set(), keys: [] };
  for (const rule of spec.split(" ")) {
    if (rule === "on") user.on = true;
    else if (rule.startsWith("+@")) user.allow.add(rule.slice(2));
    else if (rule.startsWith("-@")) user.deny.add(rule.slice(2));
    else if (rule.startsWith("~")) user.keys.push(rule.slice(1));
  }
  return user;
}

function check(user, cmd, keys) {
  if (!user.on) return "WRONGPASS (user disabled)";
  const cats = CATEGORY[cmd];
  if (cats.some((c) => user.deny.has(c)) || !cats.some((c) => user.allow.has(c))) {
    return "NOPERM User " + user.name + " has no permissions to run the '" + cmd.toLowerCase() + "' command";
  }
  const denied = keys.find((k) => !user.keys.some((p) => globMatch(p, k)));
  return denied ? "NOPERM No permissions to access a key" : "OK";
}

const cacheSvc = makeUser("cache-svc", "on ~cache:* +@read +@write -@dangerous");
console.log(check(cacheSvc, "GET", ["cache:product:7"]));
console.log(check(cacheSvc, "SET", ["session:abc"]));
console.log(check(cacheSvc, "KEYS", ["cache:*"]));
console.log(check(cacheSvc, "CONFIG", []));
const analytics = makeUser("analytics", "on ~cache:* ~stats:* +@read");
console.log(check(analytics, "MGET", ["stats:daily", "cache:home"]));
console.log(check(analytics, "DEL", ["stats:daily"]));`,
      expectedOutput: `OK
NOPERM No permissions to access a key
NOPERM User cache-svc has no permissions to run the 'keys' command
NOPERM User cache-svc has no permissions to run the 'config' command
OK
NOPERM User analytics has no permissions to run the 'del' command`,
      explanation: "Redis first checks whether the command is allowed (by name or category; `-@dangerous` removes `KEYS` and `CONFIG` even though `+@read` would allow `KEYS`), then checks every key argument against the user's key patterns. Real Redis applies rules in order, so `+@all -@dangerous` and `-@dangerous +@all` differ; this model simplifies by letting any deny win.",
    },
    {
      id: "slowlog-model",
      title: "SLOWLOG: a bounded list of slow commands",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// slowlog-log-slower-than is in microseconds; slowlog-max-len bounds the list
const config = { slowerThan: 10000, maxLen: 3 };  // 10 ms, keep 3 entries
const slowlog = [];
let nextId = 0;

function execute(args, durationUs) {
  if (durationUs >= config.slowerThan) {
    slowlog.unshift({ id: nextId++, us: durationUs, cmd: args.join(" ") });
    if (slowlog.length > config.maxLen) slowlog.pop();  // oldest entry is dropped
  }
}

execute(["GET", "user:1"], 40);
execute(["KEYS", "session:*"], 850000);
execute(["HGETALL", "big:hash"], 23000);
execute(["SET", "a", "1"], 12);
execute(["ZRANGE", "leaderboard", "0", "-1"], 410000);
execute(["DEL", "huge:set"], 1200000);

console.log("SLOWLOG LEN:", slowlog.length);
for (const e of slowlog) console.log(e.id, (e.us / 1000) + "ms", e.cmd);`,
      expectedOutput: `SLOWLOG LEN: 3
3 1200ms DEL huge:set
2 410ms ZRANGE leaderboard 0 -1
1 23ms HGETALL big:hash`,
      explanation: "Only commands at or above the threshold are logged, newest first, and IDs keep increasing even when old entries fall off. The `KEYS` entry (850 ms, the worst offender in terms of blocking everyone) has already been pushed out of a 3-entry log, which is why production instances should use a larger `slowlog-max-len` and ship entries to a log system regularly. Every one of these slow commands blocked all other clients for its full duration.",
    },
    {
      id: "info-alerts",
      title: "Turning INFO into alerts",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const info = [
  "# Server", "redis_version:8.2.1", "uptime_in_seconds:86400",
  "# Clients", "connected_clients:4870", "blocked_clients:12", "rejected_connections:3",
  "# Memory", "used_memory:7516192768", "maxmemory:8589934592", "mem_fragmentation_ratio:1.62",
  "# Persistence", "rdb_last_bgsave_status:ok", "aof_last_write_status:ok", "latest_fork_usec:410000",
  "# Stats", "evicted_keys:0", "keyspace_hits:9120000", "keyspace_misses:2280000",
  "# Replication", "role:master", "connected_slaves:1",
].join("\\r\\n");

function parseInfo(text) {
  const out = {};
  for (const line of text.split("\\r\\n")) {
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf(":");
    const raw = line.slice(i + 1);
    out[line.slice(0, i)] = raw !== "" && !isNaN(Number(raw)) ? Number(raw) : raw;
  }
  return out;
}

const rules = [
  { name: "memory above 85% of maxmemory", fire: (m) => m.maxmemory > 0 && m.used_memory / m.maxmemory > 0.85 },
  { name: "fragmentation above 1.5", fire: (m) => m.mem_fragmentation_ratio > 1.5 },
  { name: "connections rejected", fire: (m) => m.rejected_connections > 0 },
  { name: "persistence failing", fire: (m) => m.rdb_last_bgsave_status !== "ok" || m.aof_last_write_status !== "ok" },
  { name: "fork slower than 300 ms", fire: (m) => m.latest_fork_usec > 300000 },
  { name: "hit ratio below 80%", fire: (m) => m.keyspace_hits / (m.keyspace_hits + m.keyspace_misses) < 0.8 },
  { name: "no replica connected", fire: (m) => m.role === "master" && m.connected_slaves < 1 },
];

const m = parseInfo(info);
console.log("version", m.redis_version, "memory used", Math.round((m.used_memory / m.maxmemory) * 100) + "%");
for (const r of rules) if (r.fire(m)) console.log("ALERT:", r.name);`,
      expectedOutput: `version 8.2.1 memory used 88%
ALERT: memory above 85% of maxmemory
ALERT: fragmentation above 1.5
ALERT: connections rejected
ALERT: fork slower than 300 ms`,
      explanation: "`INFO` is plain text: `# Section` headers and `field:value` lines separated by CRLF. Exporters parse exactly this. The hit ratio is exactly 80% (9.12M / 11.4M), so that rule stays quiet. In a real system these rules live in Prometheus alerting with a `for:` duration (counters such as `rejected_connections` are alerted on their *rate of increase*, not the absolute value), so a single scrape cannot page anyone.",
    },
    {
      id: "prod-compose",
      title: "A hardened Redis service with an exporter (Docker Compose)",
      level: "real-world",
      language: "yaml",
      code: `services:
  redis:
    image: redis:8.2            # pin a version; or valkey/valkey:8.1
    command: ["redis-server", "/usr/local/etc/redis/redis.conf"]
    volumes:
      - ./redis.conf:/usr/local/etc/redis/redis.conf:ro
      - ./users.acl:/usr/local/etc/redis/users.acl:ro
      - ./tls:/etc/redis/tls:ro
      - redis-data:/data
    networks: [backend]          # no "ports:" mapping: not reachable from the host network
    healthcheck:
      test: ["CMD-SHELL", "redis-cli --tls --cacert /etc/redis/tls/ca.crt --user healthcheck --pass \\"$$HC_PASS\\" PING | grep PONG"]
      interval: 10s

  redis-exporter:
    image: oliver006/redis_exporter:latest
    environment:
      REDIS_ADDR: rediss://redis:6379
      REDIS_USER: exporter       # ACL: on >... -@all +info +ping +config|get +client|list +slowlog|get +latency|latest +cluster|info
      REDIS_PASSWORD_FILE: /run/secrets/exporter_pass
    networks: [backend, monitoring]

networks:
  backend: { internal: true }
  monitoring: {}

volumes:
  redis-data: {}`,
      explanation: "Redis has no published port and sits on an internal network; the app and the exporter reach it by service name. The exporter has its own ACL user restricted to read-only introspection commands (subcommand rules like `+config|get` allow `CONFIG GET` but not `CONFIG SET`). Pin image versions so upgrades are deliberate; for Valkey use the `valkey/valkey` image and `valkey-server`.",
    },
  ],

  internals: `**ACL checks** happen in \`processCommand()\` after the command lookup: Redis tests the user's allowed-command bitmap (one bit per command ID and subcommand; categories are expanded into the bitmap when rules are set), then iterates over the key positions declared in the command's **key specs** (Redis 7 metadata describing where keys are in the arguments and whether they are read, written or both), matching each key against the user's patterns with the same glob matcher \`KEYS\` uses. Denials are recorded in an in-memory \`ACL LOG\` grouped by reason, user and object. Passwords are stored as SHA-256 digests, and comparison is constant-time.

**SLOWLOG** timing wraps only the command's execution (\`call()\`), measured with a monotonic clock, so a command that waited in the socket buffer behind a slow one does not appear: look for the slow one. Entries are kept in a linked list trimmed to \`slowlog-max-len\`, with arguments truncated to 32 per command and 128 characters per argument to bound memory.

The **latency monitor** keeps, per event name, a ring of 160 samples (one per second at most, the maximum latency seen in that second) when the event exceeds \`latency-monitor-threshold\`. Events are recorded at well-known points: around \`fork()\`, \`fsync\`, AOF writes, the active expire cycle, eviction, and command execution.

**INFO** fields are computed on demand from server counters (\`stat_numcommands\`, \`stat_keyspace_hits\`, \`zmalloc_used_memory()\`, RSS sampled periodically by \`serverCron\`). \`instantaneous_ops_per_sec\` is a moving average of samples taken by \`serverCron\` (100 ms period by default), not a precise instantaneous value.`,

  mistakes: [
    {
      title: "Exposing Redis with a single shared password",
      explanation: "One `requirepass` shared by every service means any compromised service can read every key, `FLUSHALL`, or run scripts, and you cannot tell from logs which service did what. Disable or restrict the `default` user and give each service its own ACL user with only the commands and key prefixes it needs.",
      wrong: {
        language: "bash",
        code: `bind 0.0.0.0
protected-mode no
requirepass changeme`,
      },
      right: {
        language: "bash",
        code: `bind 10.0.1.10 127.0.0.1
protected-mode yes
aclfile /etc/redis/users.acl   # user default off; one user per service`,
      },
    },
    {
      title: "Running KEYS (or MONITOR) in production",
      explanation: "`KEYS pattern` walks the whole keyspace in one blocking call: with 50 million keys it can stall every client for seconds. `MONITOR` streams every command and noticeably reduces throughput. Use `SCAN` with `MATCH` and `COUNT` for discovery, `--bigkeys`/`--memkeys` on a replica, and deny `@dangerous` to application users so the mistake cannot ship.",
      wrong: {
        language: "typescript",
        code: `const keys = await redis.keys("session:*");   // blocks the server
await Promise.all(keys.map((k) => redis.del(k)));`,
      },
      right: {
        language: "typescript",
        code: `for await (const batch of redis.scanIterator({ MATCH: "session:*", COUNT: 1000 })) {
  if (batch.length) await redis.unlink(batch);   // node-redis v5 yields arrays of keys
}`,
      },
    },
    {
      title: "Alerting on nothing until users complain",
      explanation: "Without alerts on `rdb_last_bgsave_status`/`aof_last_write_status`, a full disk silently stops persistence, and Redis (with `stop-writes-on-bgsave-error yes`, the default) then starts rejecting writes with `MISCONF`. Without memory and eviction alerts, a noeviction instance suddenly returns OOM errors. Scrape INFO with an exporter and alert on persistence status, memory, rejected connections, replication link and p99 latency.",
    },
    {
      title: "Unbounded client output buffers",
      explanation: "A slow consumer of a large reply, or `MONITOR` left running, can make Redis buffer gigabytes for one client, pushing the server over `maxmemory` (client buffers count) or into the OOM killer. Keep the pub/sub and replica limits, set `maxmemory-clients` (Redis 7+), and watch `omem` in `CLIENT LIST`.",
    },
  ],

  bestPractices: [
    "Keep Redis on private networks only; never publish 6379, 16379 or 26379 to the internet, and keep protected mode on.",
    "Disable the `default` user and create one ACL user per service with `-@all` plus only the categories, key prefixes (`~prefix:*`) and channels (`&chan:*`) it needs; deny `@dangerous` and `@scripting` where not required.",
    "Use TLS wherever traffic crosses an untrusted network, including replication and the cluster bus, and store credentials in a secret manager.",
    "Track security advisories for your distribution (Redis, Valkey or managed service) and apply patch releases promptly.",
    "Export INFO metrics and alert on memory, evictions, rejected connections, persistence status, replication link and p99 latency, with durations to avoid noise.",
    "Set `slowlog-log-slower-than` to a few milliseconds, enable the latency monitor, name every client connection, and review SLOWLOG regularly.",
    "Upgrade replicas first, fail over, then upgrade the old primary; read release notes for default and licence changes before upgrading.",
  ],

  interview: [
    {
      question: "How would you secure a self-hosted Redis instance?",
      answer: "Layers: private network only (bind to private interfaces, firewall/security groups, never internet-exposed, protected mode on); TLS for clients, replication and cluster bus where the network is not fully trusted; ACL users per service with least privilege (`-@all` plus needed categories, key and channel patterns) and the `default` user disabled; protected configs and `DEBUG`/`MODULE` left disabled; run as a non-root user with a restricted data directory; and patch promptly, since several critical CVEs have required only authenticated access.",
      level: "intermediate",
    },
    {
      question: "Users report intermittent 200 ms latency spikes from Redis. How do you investigate?",
      answer: "First separate server-side from network/client: compare app-side latency with `INFO latencystats` and `redis-cli --latency`. Then check `SLOWLOG GET` for slow commands (KEYS, big HGETALL, DEL of big keys, long Lua) and which client sent them; check `LATENCY LATEST`/`LATENCY DOCTOR` for fork, AOF fsync or expire-cycle events; correlate with `latest_fork_usec` and persistence timing; look at host metrics (swap, CPU steal, THP). Fixes follow the cause: SCAN instead of KEYS, split or UNLINK big keys, move persistence to a replica, disable THP.",
      level: "advanced",
    },
    {
      question: "Which Redis metrics would you alert on and why?",
      answer: "Memory used vs maxmemory (eviction/OOM), evicted keys on instances that should not evict, rejected connections (maxclients), connected/blocked client anomalies, persistence status fields (`rdb_last_bgsave_status`, `aof_last_write_status`) because failures can lead to MISCONF write errors or data loss, replication link status and lag, cache hit ratio for caches, p99 command latency, and main-thread CPU saturation.",
      level: "intermediate",
    },
    {
      question: "What changed with Redis 6 and 7 for access control?",
      answer: "Redis 6 introduced ACLs: named users, per-user passwords, command and category permissions and key patterns, plus TLS support. Redis 7 added pub/sub channel restrictions by default for new users (`resetchannels`), read/write-specific key patterns (`%R~`, `%W~`), selectors for multiple permission sets, `ACL DRYRUN`, and protected configs that block `CONFIG SET` of sensitive settings and `DEBUG`/`MODULE` at runtime by default.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "sec-parse-info",
      title: "Parse INFO and compute health indicators",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `parseInfo(text)` that parses Redis `INFO` output (lines separated by `\\r\\n`, section headers starting with `#`, empty lines, and `field:value` lines) into an object. Values that are valid numbers become numbers; others stay strings. Values may themselves contain `:` (for example `executable:/usr/bin/redis-server` or `master_host:10.0.0.1`), so split only on the **first** colon. Then implement `health(text)` returning `{ memoryPct, hitRatio, persistenceOk }`, where `memoryPct` is `used_memory / maxmemory * 100` rounded to an integer (or `null` if `maxmemory` is 0), `hitRatio` is `keyspace_hits / (hits + misses)` rounded to 2 decimals (or `null` if both are 0), and `persistenceOk` is true only if both `rdb_last_bgsave_status` and `aof_last_write_status` are `\"ok\"`.",
      requirements: [
        "Skip headers and empty lines; split on the first colon only",
        "Convert numeric strings to numbers",
        "Handle maxmemory 0 and zero traffic with null",
      ],
      input: `health("used_memory:50\\r\\nmaxmemory:200\\r\\nkeyspace_hits:3\\r\\nkeyspace_misses:1\\r\\nrdb_last_bgsave_status:ok\\r\\naof_last_write_status:ok")`,
      expectedOutput: `{ memoryPct: 25, hitRatio: 0.75, persistenceOk: true }`,
      starter: `function parseInfo(text) {
  const out = {};
  for (const line of text.split("\\r\\n")) {
    const [k, v] = line.split(":");
    out[k] = v;
  }
  return out;
}

function health(text) {
  const m = parseInfo(text);
  return { memoryPct: m.used_memory / m.maxmemory * 100, hitRatio: 0, persistenceOk: true };
}
`,
      hints: [
        "Skip a line when it is empty or starts with `#`.",
        "Use `indexOf(':')` and two `slice` calls instead of `split(':')`.",
        "Number conversion: `raw !== '' && !isNaN(Number(raw)) ? Number(raw) : raw`. Round with `Math.round(x * 100) / 100`.",
      ],
      tests: [
        { description: "basic health", call: `health("used_memory:50\\r\\nmaxmemory:200\\r\\nkeyspace_hits:3\\r\\nkeyspace_misses:1\\r\\nrdb_last_bgsave_status:ok\\r\\naof_last_write_status:ok")`, expected: { memoryPct: 25, hitRatio: 0.75, persistenceOk: true } },
        { description: "headers skipped, colons in values kept", call: `parseInfo("# Replication\\r\\nrole:slave\\r\\nmaster_host:10.0.0.1\\r\\n\\r\\nexecutable:/usr/bin/redis-server\\r\\nmaster_port:6379")`, expected: { role: "slave", master_host: "10.0.0.1", executable: "/usr/bin/redis-server", master_port: 6379 } },
        { description: "no maxmemory, no traffic, failing persistence", call: `health("used_memory:1000\\r\\nmaxmemory:0\\r\\nkeyspace_hits:0\\r\\nkeyspace_misses:0\\r\\nrdb_last_bgsave_status:err\\r\\naof_last_write_status:ok")`, expected: { memoryPct: null, hitRatio: null, persistenceOk: false } },
        { description: "rounding", call: `health("used_memory:1\\r\\nmaxmemory:3\\r\\nkeyspace_hits:2\\r\\nkeyspace_misses:1\\r\\nrdb_last_bgsave_status:ok\\r\\naof_last_write_status:ok")`, expected: { memoryPct: 33, hitRatio: 0.67, persistenceOk: true }, hidden: true },
      ],
      solution: `function parseInfo(text) {
  const out = {};
  for (const line of text.split("\\r\\n")) {
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf(":");
    if (i === -1) continue;
    const raw = line.slice(i + 1);
    out[line.slice(0, i)] = raw !== "" && !isNaN(Number(raw)) ? Number(raw) : raw;
  }
  return out;
}

function health(text) {
  const m = parseInfo(text);
  const memoryPct = m.maxmemory ? Math.round((m.used_memory / m.maxmemory) * 100) : null;
  const total = (m.keyspace_hits || 0) + (m.keyspace_misses || 0);
  const hitRatio = total ? Math.round((m.keyspace_hits / total) * 100) / 100 : null;
  const persistenceOk = m.rdb_last_bgsave_status === "ok" && m.aof_last_write_status === "ok";
  return { memoryPct, hitRatio, persistenceOk };
}`,
      explanation: "This is the core of every Redis exporter. Splitting on the first colon matters for fields like `executable` and some `slaveN:ip=...,port=...` lines. `maxmemory:0` means \"no limit\", so a percentage is meaningless and should not trigger an alert; a cold or idle instance has no hit ratio rather than a ratio of 0.",
    },
    {
      kind: "code",
      id: "sec-acl-check",
      title: "Implement an ACL permission check",
      difficulty: "hard",
      language: "javascript",
      prompt: "Implement `allowed(user, command, keys)`. `user` is `{ enabled, commands, keys }` where `commands` is an ordered array of rules like `\"+@all\"`, `\"-@dangerous\"`, `\"+get\"`, `\"-flushall\"`, and `keys` is an array of glob patterns supporting `*` and `?`. `command` is `{ name, categories }` (lowercase name, array of category names). Apply the command rules **in order**: a rule matches if it names the command (`+get`/`-get`) or one of its categories (`+@read`/`-@read`; `@all` matches every command); the **last matching rule wins**; with no matching rule the command is denied. Return `\"OK\"`, `\"DISABLED\"` if the user is not enabled, `\"NOPERM_CMD\"` if the command is denied, or `\"NOPERM_KEY\"` if any key matches none of the patterns.",
      requirements: [
        "Disabled users are rejected first",
        "Command rules are applied in order; last match wins; default deny",
        "Every key must match at least one glob pattern (* and ?)",
      ],
      input: `allowed({ enabled: true, commands: ["+@all", "-@dangerous"], keys: ["cache:*"] }, { name: "keys", categories: ["keyspace", "read", "slow", "dangerous"] }, [])`,
      expectedOutput: `'NOPERM_CMD'`,
      starter: `function allowed(user, command, keys) {
  if (user.commands.includes("+@all")) return "OK";
  return "NOPERM_CMD";
}
`,
      hints: [
        "Loop over the rules and keep a boolean `ok`; set it to `rule[0] === '+'` whenever a rule matches.",
        "A rule's target is `rule.slice(1)`; if it starts with `@`, compare the category (`all` matches everything), otherwise compare the command name.",
        "For globs, write a small recursive matcher: `*` either matches nothing or consumes one character and stays; `?` consumes exactly one.",
      ],
      tests: [
        { description: "dangerous denied after +@all", call: `allowed({ enabled: true, commands: ["+@all", "-@dangerous"], keys: ["cache:*"] }, { name: "keys", categories: ["keyspace", "read", "slow", "dangerous"] }, [])`, expected: "NOPERM_CMD" },
        { description: "order matters: re-allow a single command", call: `allowed({ enabled: true, commands: ["+@read", "-@dangerous", "+keys"], keys: ["*"] }, { name: "keys", categories: ["keyspace", "read", "slow", "dangerous"] }, [])`, expected: "OK" },
        { description: "key pattern enforced", call: `allowed({ enabled: true, commands: ["+@read", "+@write"], keys: ["cache:*"] }, { name: "set", categories: ["write", "string"] }, ["session:1"])`, expected: "NOPERM_KEY" },
        { description: "allowed read", call: `allowed({ enabled: true, commands: ["+@read"], keys: ["cache:*", "stats:??"] }, { name: "mget", categories: ["read", "string"] }, ["cache:a", "stats:q1"])`, expected: "OK" },
        { description: "default deny", call: `allowed({ enabled: true, commands: ["+@read"], keys: ["*"] }, { name: "set", categories: ["write", "string"] }, ["x"])`, expected: "NOPERM_CMD", hidden: true },
        { description: "disabled user", call: `allowed({ enabled: false, commands: ["+@all"], keys: ["*"] }, { name: "get", categories: ["read"] }, ["x"])`, expected: "DISABLED", hidden: true },
        { description: "? matches exactly one character", call: `allowed({ enabled: true, commands: ["+@read"], keys: ["stats:??"] }, { name: "get", categories: ["read"] }, ["stats:q10"])`, expected: "NOPERM_KEY", hidden: true },
      ],
      solution: `function globMatch(p, s) {
  if (p === "") return s === "";
  if (p[0] === "*") return globMatch(p.slice(1), s) || (s !== "" && globMatch(p, s.slice(1)));
  return s !== "" && (p[0] === "?" || p[0] === s[0]) && globMatch(p.slice(1), s.slice(1));
}

function allowed(user, command, keys) {
  if (!user.enabled) return "DISABLED";
  let ok = false;
  for (const rule of user.commands) {
    const target = rule.slice(1);
    const matches = target.startsWith("@")
      ? target === "@all" || command.categories.includes(target.slice(1))
      : target === command.name;
    if (matches) ok = rule[0] === "+";
  }
  if (!ok) return "NOPERM_CMD";
  for (const key of keys) {
    if (!user.keys.some((p) => globMatch(p, key))) return "NOPERM_KEY";
  }
  return "OK";
}`,
      explanation: "Redis ACL rules are applied left to right, so `+@read -@dangerous +keys` ends up allowing `KEYS` (the explicit `+keys` comes last), while `+@all -@dangerous` denies it. Commands are checked before keys, and every key argument must match some pattern. Real Redis also distinguishes read and write key patterns and supports selectors, but the order-dependent core is the same.",
    },
    {
      kind: "self-check",
      id: "sec-runbook",
      title: "Write a hardening and on-call runbook",
      difficulty: "hard",
      language: "text",
      prompt: "You inherit a Redis 7.2 primary with one replica, used by three services (web sessions, a BullMQ worker, an analytics job). It listens on 0.0.0.0 with `requirepass` shared by all services, has no monitoring, and last week a deploy ran `KEYS *` and caused a 4-second outage. Write (1) a hardening plan with concrete config and ACL users, (2) the dashboards and alerts you would add, (3) an on-call runbook for \"Redis latency high\", and (4) an upgrade plan to a current Redis 8 or Valkey 8 release.",
      requirements: [
        "Concrete config directives and ACL rules per service",
        "Alert list with thresholds",
        "Step-by-step latency runbook and an ordered upgrade plan",
      ],
      hints: [
        "One ACL user per service; think about which categories BullMQ needs (lists, sorted sets, streams, scripting).",
        "Persistence status and rejected connections are cheap, high-value alerts.",
        "Upgrade replicas first, then fail over.",
      ],
      checklist: [
        "bind restricted to private interfaces, protected mode on, firewall limited to app subnets, TLS considered",
        "default user disabled; separate users for sessions, worker, analytics with key prefixes and -@dangerous (analytics read-only via %R~ or +@read only)",
        "Alerts with thresholds for memory, evictions, rejected connections, persistence status, replication link, p99 latency",
        "Runbook uses SLOWLOG GET, LATENCY DOCTOR, INFO commandstats/latencystats, CLIENT LIST with client names, and host checks (swap, THP, fork)",
        "KEYS prevented through ACL (-@dangerous) and replaced by SCAN in tooling",
        "Upgrade plan: read release notes and licence terms, test RDB load, upgrade replica first, fail over, upgrade old primary, rollback plan",
      ],
      solution: `1. Hardening
  bind 10.0.1.10 127.0.0.1 ; protected-mode yes ; security group: app subnets only
  TLS: tls-port 6379, port 0, tls-replication yes (if cross-AZ or untrusted network)
  aclfile /etc/redis/users.acl:
    user default off
    user admin on >... ~* &* +@all
    user sessions on >... ~sess:* -@all +@read +@write +@string +@hash +@keyspace -@dangerous
    user worker on >... ~bull:* -@all +@read +@write +@list +@sortedset +@stream +@hash +@string +@scripting +@connection -@dangerous
    user analytics on >... %R~sess:* %R~stats:* -@all +@read +@connection -@dangerous
    user exporter on >... -@all +info +ping +config|get +client|list +slowlog|get +latency|latest
  replica: masteruser replicator / masterauth (user with +psync +replconf +ping)
  Roll out: create users, deploy services with new credentials one by one,
  watch ACL LOG for denials, then disable default.
  slowlog-log-slower-than 5000, slowlog-max-len 1000, latency-monitor-threshold 50,
  maxmemory-clients 5%, lazyfree-lazy-user-del yes.

2. Dashboards and alerts (redis_exporter + Prometheus)
  memory used/maxmemory > 85% for 10m (warn), > 95% for 5m (page)
  evicted_keys rate > 0 (this instance holds queues: should never evict)
  rejected_connections increase > 0
  rdb_last_bgsave_status / aof_last_write_status != ok  (page)
  master_link_status down on replica for 1m (page)
  p99 latency (latencystats) > 5 ms for 5m
  connected_clients > 80% of maxclients
  Dashboard: ops/s, CPU, memory, hit ratio, clients, slowlog count, fork time.

3. Runbook: "Redis latency high"
  a) Confirm: app p99 vs INFO latencystats vs redis-cli --latency (network?)
  b) SLOWLOG GET 20: slow commands + client name -> owning service
  c) LATENCY LATEST / LATENCY DOCTOR: fork, aof-fsync, expire-cycle?
  d) INFO commandstats: usec_per_call jumps; INFO persistence: bgsave running?
  e) CLIENT LIST: large omem/qbuf, many blocked clients, unnamed clients
  f) Host: swap usage, CPU steal, THP enabled, disk latency
  g) Mitigate: kill offending client (CLIENT KILL ID n), roll back deploy,
     move BGSAVE to replica; follow-up ticket for root cause.

4. Upgrade (7.2 -> Redis 8.x or Valkey 8.x)
  Read release notes: changed defaults, removed configs, licence
  (Redis 8: RSALv2/SSPLv1/AGPLv3 choice; Valkey: BSD).
  Restore last RDB into the new version in staging, run the test suite.
  Upgrade the replica, let it full-sync, verify offsets.
  FAILOVER (or SENTINEL FAILOVER) to the upgraded replica during low traffic.
  Upgrade the old primary, re-attach as replica.
  Rollback: older versions cannot load newer RDB formats, so keep the
  pre-upgrade RDB and the old binary until the new version is proven.`,
      explanation: "A good plan removes the shared credential, makes the KEYS incident impossible rather than merely discouraged, gives on-call engineers a fixed sequence of commands to find the culprit, and treats upgrades as a failover exercise. Note the order constraints: create users before disabling `default`, and upgrade replicas before primaries.",
    },
  ],

  quiz: [
    {
      id: "sec-protected-mode",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does protected mode do?",
      options: [
        "Encrypts traffic with TLS",
        "Refuses non-loopback connections when Redis listens on all interfaces and the default user has no password",
        "Blocks the FLUSHALL command",
        "Prevents replicas from accepting writes",
      ],
      answer: 1,
      optionNotes: ["TLS is configured separately with tls-port.", null, "That is an ACL concern.", "That is replica-read-only."],
      explanation: "Protected mode is a safety net against accidentally exposing an unauthenticated server.",
    },
    {
      id: "sec-acl-order",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "A user is created with `ACL SETUSER ops on >pw ~* -@all +@read -@dangerous +keys`. What happens when it runs `KEYS user:*` and `FLUSHALL`?",
      options: [
        "Both allowed",
        "KEYS allowed, FLUSHALL denied",
        "KEYS denied, FLUSHALL allowed",
        "Both denied",
      ],
      answer: 1,
      optionNotes: ["FLUSHALL is a write and dangerous command; nothing re-allows it.", null, "Rules apply left to right; the final +keys re-allows KEYS.", "The explicit +keys comes after -@dangerous."],
      explanation: "ACL rules are evaluated in order. `-@dangerous` removes KEYS, then `+keys` adds it back. FLUSHALL was never allowed (`-@all`, and it is not in @read).",
    },
    {
      id: "sec-slowlog-units",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "`slowlog-log-slower-than 10000` means:",
      options: ["10 seconds", "10 milliseconds", "10000 commands", "10 microseconds"],
      answer: 1,
      explanation: "The value is in microseconds: 10000 µs = 10 ms (the default). Setting it to 0 logs every command; a negative value disables the slow log.",
    },
    {
      id: "sec-keys-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A cleanup job runs `await redis.keys(\"tmp:*\")` every minute against a 40-million-key instance. What is the problem and the fix?",
      options: [
        "KEYS is fine but should use a pipeline",
        "KEYS blocks the event loop while scanning every key; use SCAN with MATCH and COUNT (and UNLINK) instead",
        "KEYS is only a problem in Cluster",
        "KEYS returns stale data; use WAIT first",
      ],
      answer: 1,
      explanation: "KEYS is O(N) over the whole keyspace in a single blocking call. SCAN iterates incrementally; better still, give temporary keys a TTL so no cleanup job is needed.",
    },
    {
      id: "sec-misconf",
      format: "boolean",
      category: "scenario",
      difficulty: "medium",
      prompt: "With default settings, if background RDB saves start failing (for example, the disk is full), Redis keeps accepting writes and only logs a warning.",
      answer: false,
      explanation: "`stop-writes-on-bgsave-error yes` is the default: Redis rejects writes with a `MISCONF` error after a failed BGSAVE until a save succeeds. Alerting on `rdb_last_bgsave_status` catches this before users do.",
    },
    {
      id: "sec-upgrade-order",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "In a rolling upgrade of a primary with replicas, which nodes do you upgrade first: the primary or the replicas?",
      accepted: ["replicas", "the replicas", "replica", "replicas first"],
      explanation: "A replica may run a newer version than its primary, but a newer primary's replication stream or RDB format may not be readable by older replicas. Upgrade replicas, fail over, then upgrade the old primary.",
    },
  ],

  recap: [
    "Redis trusts its network: keep it private, keep protected mode on, and use TLS across untrusted links.",
    "ACL users per service with `-@all` plus needed categories, key patterns and channels; rules apply in order; disable `default`.",
    "Redis 7 protected configs block CONFIG SET of dir/dbfilename and DEBUG/MODULE by default; patch promptly for CVEs.",
    "Alert on memory, evictions, rejected connections, persistence status, replication link and p99 latency from INFO.",
    "SLOWLOG, LATENCY DOCTOR, commandstats and named clients find the culprit; avoid KEYS and MONITOR; upgrade replicas first.",
  ],

  flashcards: [
    { id: "fc-acl-default-user", kind: "concept", front: "What does `requirepass` do in Redis 6+?", back: "Sets the password of the `default` user, which still has all permissions. Prefer per-service ACL users and `user default off`." },
    { id: "fc-acl-order", kind: "syntax", front: "Allow all commands except dangerous ones, but still allow INFO", back: "`+@all -@dangerous +info`: rules apply left to right, so the last matching rule wins." },
    { id: "fc-slowlog", kind: "definition", front: "SLOWLOG", back: "Bounded log of commands whose execution exceeded `slowlog-log-slower-than` µs (default 10000), with args and client. `SLOWLOG GET n`." },
    { id: "fc-misconf", kind: "mistake", front: "`MISCONF Redis is configured to save RDB snapshots, but it's currently unable to persist to disk`", back: "A BGSAVE failed (disk full, permissions, fork failure) and `stop-writes-on-bgsave-error yes` blocks writes. Fix the cause; alert on `rdb_last_bgsave_status`." },
    { id: "fc-protected-configs", kind: "concept", front: "Redis 7 protected configs", back: "`enable-protected-configs`, `enable-debug-command`, `enable-module-command` default to `no`, blocking runtime changes to dir/dbfilename and DEBUG/MODULE LOAD." },
  ],

  references: [
    { label: "Redis security", url: "https://redis.io/docs/latest/operate/oss_and_stack/management/security/" },
    { label: "Redis ACL", url: "https://redis.io/docs/latest/operate/oss_and_stack/management/security/acl/" },
    { label: "Redis TLS", url: "https://redis.io/docs/latest/operate/oss_and_stack/management/security/encryption/" },
    { label: "SLOWLOG GET", url: "https://redis.io/docs/latest/commands/slowlog-get/" },
    { label: "Latency monitoring", url: "https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/latency-monitor/" },
    { label: "Prometheus redis_exporter", url: "https://github.com/oliver006/redis_exporter" },
    { label: "Valkey security", url: "https://valkey.io/topics/security/" },
  ],
};

export default securityAndOperations;
