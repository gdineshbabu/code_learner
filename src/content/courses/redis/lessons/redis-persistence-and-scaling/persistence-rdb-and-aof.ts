import type { Lesson } from "@/types/content";

const persistenceRdbAndAof: Lesson = {
  slug: "persistence-rdb-and-aof",
  title: "Persistence: RDB Snapshots, the Append-Only File and Hybrid Mode",
  level: "intermediate",
  minutes: 40,
  summary: "How Redis survives restarts: fork-based RDB snapshots with copy-on-write, the multi-part append-only file and its fsync policies, RDB-preamble hybrid files, and how to choose, back up and restore each mode.",
  objectives: [
    "Explain how BGSAVE uses fork() and copy-on-write to snapshot a live dataset",
    "Compare the durability window of appendfsync always, everysec and no",
    "Describe the Redis 7 multi-part AOF layout (base, incr, manifest) and how rewrites compact it",
    "Choose a persistence configuration for a pure cache, a session store and a primary data store",
    "Back up and restore RDB and AOF files safely and predict what Redis loads on restart",
  ],
  keyConcepts: ["RDB snapshot", "BGSAVE", "fork() and copy-on-write", "Append-only file (AOF)", "appendfsync", "Multi-part AOF", "AOF rewrite", "RDB preamble (hybrid)", "Durability window", "redis-check-aof"],

  what: `Redis keeps its dataset in RAM, so without persistence a restart, crash or reboot empties it. Redis offers two persistence mechanisms that can be used alone or together:

- **RDB (Redis Database) snapshots**: a compact binary dump of the whole dataset at a point in time, written to \`dump.rdb\`. Snapshots are taken periodically (\`save\` rules) or on demand (\`BGSAVE\`).
- **AOF (Append-Only File)**: a log of every write command, appended as it executes. On restart Redis replays the log to rebuild the dataset. Since Redis 7.0 the AOF is a **directory** of files: a base file, one or more incremental files and a manifest.

With **hybrid persistence** (\`aof-use-rdb-preamble yes\`, the default), the AOF base file is itself an RDB snapshot, and only the changes since the last rewrite are stored as commands. You can also disable both, which is a perfectly valid choice for a pure cache.`,

  why: `Persistence decides **how much data you lose** and **how long you are down** after a failure, and it has real costs while the server is healthy:

- A session store that loses every session on restart logs out all users at once and floods the login service.
- A queue or rate-limit store that silently loses the last few seconds of writes may double-process jobs or let abusive clients through.
- A cache that reloads a 40 GB snapshot on every restart can take minutes to come back, when starting empty and warming up might have been faster.
- Snapshots and rewrites \`fork()\` the process; on a big, write-heavy instance this costs latency spikes and extra memory that can trigger the OOM killer.

Knowing the mechanics lets you pick the cheapest configuration that meets your actual recovery requirement, instead of enabling everything "to be safe" or nothing "because it's just a cache".`,

  how: `**RDB.** When a \`save <seconds> <changes>\` rule matches (Redis 7 default: \`save 3600 1 300 100 60 10000\`) or you call \`BGSAVE\`, Redis calls \`fork()\`. The child process shares the parent's memory pages via **copy-on-write** (COW): it walks the keyspace it sees (frozen at the fork instant) and writes it to a temp file, then atomically renames it to \`dump.rdb\`. The parent keeps serving clients; each page the parent modifies is copied by the kernel, so memory grows with the write rate during the snapshot.

**AOF.** After each write command executes, Redis appends its RESP encoding to an in-memory AOF buffer. Before replying to clients in the next event-loop iteration, the buffer is \`write()\`n to the current incremental file. \`fsync()\`, which forces data from the OS page cache to disk, happens according to \`appendfsync\`: on every write batch (\`always\`), once per second in a background thread (\`everysec\`), or whenever the OS decides (\`no\`).

**Rewrite.** The log grows forever, so Redis periodically rewrites it (\`BGREWRITEAOF\`, or automatically via \`auto-aof-rewrite-percentage\` / \`auto-aof-rewrite-min-size\`). A forked child writes a new **base** file representing the current dataset (an RDB preamble by default); meanwhile the parent starts a **new incremental file**. When the child finishes, the manifest is updated atomically to point at the new base plus the new incr file, and the old files are deleted.

**Restart.** If AOF is enabled, Redis loads the AOF (it is the more complete source) and ignores \`dump.rdb\`; otherwise it loads \`dump.rdb\` if present.`,

  subtopics: [
    {
      title: "RDB snapshots: fork, copy-on-write and their costs",
      body: `RDB files are compact (values are serialised in their encoded form and optionally LZF-compressed) and load quickly, which makes them ideal for **backups**, **replica bootstrapping** and **fast restarts**. Their weakness is the **durability window**: everything written after the last successful snapshot is lost on a crash. With \`save 60 10000\` that could be up to a minute of writes, or much more if writes are below the threshold.

Costs to plan for:

- **fork() latency.** The kernel copies the page table, roughly proportional to the dataset size. On a 25 GB instance this can stall the main thread for hundreds of milliseconds on some virtualised hosts. \`INFO stats\` reports \`latest_fork_usec\`.
- **COW memory.** In the worst case (every page modified during the snapshot) memory use approaches **2x**. \`INFO persistence\` shows \`rdb_last_cow_size\` after each save. Disable **Transparent Huge Pages**: with 2 MB pages, one small write copies a whole 2 MB page.
- **Overcommit.** Set \`vm.overcommit_memory = 1\` on Linux so the fork is not refused when the kernel thinks there is not enough memory for a full copy.
- **Failure handling.** With \`stop-writes-on-bgsave-error yes\` (default), Redis rejects writes with a \`MISCONF\` error after a failed background save, so you notice a full disk instead of silently losing persistence.

\`SAVE\` (without BG) snapshots on the main thread and blocks every client; use it only on a server you are shutting down. \`SHUTDOWN\` performs a final save automatically when save points are configured (or with \`SHUTDOWN SAVE\`).`,
      code: {
        language: "bash",
        code: `# redis.conf
save 3600 1 300 100 60 10000   # snapshot if >=1 change in 1h, >=100 in 5m, >=10000 in 1m
dbfilename dump.rdb
dir /var/lib/redis
rdbcompression yes
rdbchecksum yes
stop-writes-on-bgsave-error yes

# On demand, and inspecting the result
127.0.0.1:6379> BGSAVE
Background saving started
127.0.0.1:6379> INFO persistence
rdb_changes_since_last_save:0
rdb_bgsave_in_progress:0
rdb_last_save_time:1765180800
rdb_last_bgsave_status:ok
rdb_last_cow_size:8421376`,
      },
    },
    {
      title: "AOF and the three fsync policies",
      body: `\`write()\` only hands bytes to the operating system's page cache. A **process crash** (Redis killed, segfault) does not lose them, because the kernel still flushes the page cache. A **machine crash** or power loss loses anything not yet \`fsync()\`ed. That is what \`appendfsync\` controls:

| Policy | When fsync happens | Worst-case loss on power failure | Cost |
|---|---|---|---|
| \`always\` | After every event-loop write batch, before replies are sent | Effectively none for acknowledged writes | Each batch waits for the disk; throughput drops to what the disk can fsync |
| \`everysec\` (default) | Once per second in a background thread | About 1 second (up to 2 if the disk is slow and Redis delays the write) | Negligible on healthy disks |
| \`no\` | When the OS flushes (often every ~30 s on Linux) | Tens of seconds | Lowest |

\`everysec\` is the recommended balance. If the background fsync takes longer than 2 seconds (an overloaded disk), Redis delays further writes and logs "Asynchronous AOF fsync is taking too long", which shows up as latency; \`INFO persistence\` counts this in \`aof_delayed_fsync\`.

AOF is enabled with \`appendonly yes\`. Since Redis 7.0 files live in \`appenddirname\` (default \`appendonlydir\`).`,
      code: {
        language: "text",
        code: `appendonlydir/
  appendonly.aof.3.base.rdb      <- snapshot of the data at the last rewrite (RDB preamble)
  appendonly.aof.5.incr.aof      <- commands written since that rewrite, as RESP
  appendonly.aof.manifest        <- which files make up the AOF, in order

# appendonly.aof.manifest
file appendonly.aof.3.base.rdb seq 3 type b
file appendonly.aof.5.incr.aof seq 5 type i`,
      },
    },
    {
      title: "AOF rewrite, multi-part AOF and hybrid persistence",
      body: `Replaying a log of a hundred million \`INCR counter\` commands to rebuild one integer is wasteful. A **rewrite** produces the shortest representation of the current dataset.

Before Redis 7, the parent buffered all writes made during a rewrite in memory and appended them to the new file at the end, doubling the work and using extra memory. Redis 7's **multi-part AOF** removed that: when a rewrite starts, the parent simply opens a new incr file; the child writes a new base file from its forked snapshot; at the end the manifest is swapped to \`new base + new incr\` and old files are marked history and deleted.

With \`aof-use-rdb-preamble yes\` (default since Redis 5), the base is written in RDB format (\`.base.rdb\`), so restarts load the bulk of the data at RDB speed and replay only the recent commands. This hybrid gives near-AOF durability with near-RDB load time.

Automatic rewrites trigger when the AOF has grown by \`auto-aof-rewrite-percentage\` (default 100%) since the last rewrite **and** is larger than \`auto-aof-rewrite-min-size\` (default 64 MB). Only one fork-based job (BGSAVE or rewrite) runs at a time.`,
    },
    {
      title: "Choosing a mode: cache, session store, primary store",
      body: `| Use case | Recommendation | Reason |
|---|---|---|
| Pure cache (data can be rebuilt from the database) | No persistence (\`save ""\`, \`appendonly no\`), or RDB only for faster warm restarts | Persistence costs fork memory and I/O for data you can recompute; a cold start is acceptable |
| Sessions, rate limits, feature flags | RDB + AOF \`everysec\` (hybrid) | Losing ~1 s is fine; losing everything is not |
| Queues, primary data you cannot rebuild | AOF \`everysec\` or \`always\`, plus replicas, plus off-host RDB backups | Minimise loss, survive machine loss, keep point-in-time backups |

Persistence only protects against **restarts on the same disk**. Machine loss needs **replication** (next lesson) and off-host backups. And note that a replica's persistence does not help if the primary restarts empty with persistence disabled and the replica then copies the empty dataset: if you disable persistence on a primary, also disable automatic restarts or failover-protect it.`,
    },
    {
      title: "Backups, restore and restart behaviour",
      body: `**RDB backups are easy**: the file is written to a temp file and renamed atomically, so copying \`dump.rdb\` at any time gives a complete snapshot. A typical cron job keeps hourly snapshots for 48 hours and daily ones for a month, and ships them off the host (object storage), encrypted.

**AOF backups (Redis 7+)** must capture a consistent set of files: temporarily disable automatic rewrites (\`CONFIG SET auto-aof-rewrite-percentage 0\`), check \`aof_rewrite_in_progress:0\` in \`INFO persistence\`, copy the whole \`appendonlydir\`, then restore the setting.

**What loads on restart:** with \`appendonly yes\` Redis loads the AOF manifest and ignores \`dump.rdb\`. To switch a running RDB-only server to AOF without losing data, use \`CONFIG SET appendonly yes\` (Redis builds the AOF from the live dataset) and then persist the setting in \`redis.conf\` (\`CONFIG REWRITE\`). Simply editing the config file and restarting has historically started with an empty dataset, because an (empty) AOF took precedence over the RDB.

**Truncated or corrupt files:** a crash can leave a partial last command. With \`aof-load-truncated yes\` (default), Redis discards the incomplete tail and starts, logging a warning. Corruption in the middle stops the load; \`redis-check-aof --fix\` truncates at the first bad command (back up the file first, since everything after it is dropped). \`redis-check-rdb\` validates snapshots.`,
      code: {
        language: "bash",
        code: `# Switch a live server from RDB-only to hybrid AOF without data loss
redis-cli CONFIG SET appendonly yes
redis-cli INFO persistence | grep aof_rewrite_in_progress   # wait for 0
redis-cli CONFIG REWRITE                                     # persist the change

# Restore: stop Redis, put the files back, start it
systemctl stop redis
cp /backups/2026-12-08T03/dump.rdb /var/lib/redis/dump.rdb
chown redis:redis /var/lib/redis/dump.rdb
systemctl start redis       # (with appendonly no; or restore appendonlydir/ instead)`,
      },
    },
  ],

  syntax: {
    body: "The persistence-related directives in `redis.conf` (values shown are typical for a session store) and the commands that operate on them:",
    code: {
      language: "bash",
      code: `# ---- RDB ----
save 3600 1 300 100 60 10000
dbfilename dump.rdb
dir /var/lib/redis

# ---- AOF ----
appendonly yes
appenddirname "appendonlydir"
appendfsync everysec              # always | everysec | no
aof-use-rdb-preamble yes          # hybrid base file
auto-aof-rewrite-percentage 100
auto-aof-rewrite-min-size 64mb
aof-load-truncated yes
no-appendfsync-on-rewrite no      # 'yes' skips fsync during rewrites: lower latency, larger loss window

# ---- Commands ----
BGSAVE                  # fork and write dump.rdb
BGREWRITEAOF            # fork and compact the AOF
LASTSAVE                # unix time of the last successful save
INFO persistence        # status, COW size, rewrite/fsync state
CONFIG SET appendonly yes`,
    },
  },

  examples: [
    {
      id: "fsync-loss-window",
      title: "Simulating the durability window of each fsync policy",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Writes arrive at these times (ms). The machine loses power at t = 2650 ms.
const writes = [100, 400, 900, 1200, 1700, 2100, 2500, 2600];
const crashAt = 2650;

// Return the time of the last fsync at or before the crash for a policy.
function lastFsync(policy) {
  if (policy === "always") return Math.max(...writes.filter((t) => t <= crashAt));
  if (policy === "everysec") return Math.floor(crashAt / 1000) * 1000; // background fsync each second
  if (policy === "no") return 0; // OS has not flushed yet (it may wait ~30 s)
}

for (const policy of ["always", "everysec", "no"]) {
  const synced = lastFsync(policy);
  const lost = writes.filter((t) => t > synced && t <= crashAt);
  console.log(policy.padEnd(8), "lost", lost.length, "writes:", lost.join(", ") || "none");
}`,
      expectedOutput: `always   lost 0 writes: none
everysec lost 3 writes: 2100, 2500, 2600
no       lost 8 writes: 100, 400, 900, 1200, 1700, 2100, 2500, 2600`,
      explanation: "With `always`, every acknowledged write was fsynced before the reply. With `everysec`, the writes after the last one-second fsync (here at 2000 ms) are lost. With `no`, everything still in the OS page cache disappears. A plain process crash (kill -9) would lose nothing in all three cases, because the kernel still owns the written pages; only power loss or a kernel crash exposes the window.",
    },
    {
      id: "cow-simulation",
      title: "Copy-on-write: what a forked snapshot sees",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Model memory as pages. fork() shares them; the first write to a shared page copies it.
function fork(pages) {
  const shared = pages.map((data) => ({ data }));     // physical pages
  const parent = shared.slice();                      // page tables point at the same pages
  const child = shared.slice();
  let copied = 0;
  return {
    parentWrite(i, value) {
      if (parent[i] === child[i]) { parent[i] = { data: parent[i].data }; copied++; } // COW copy
      parent[i].data = value;
    },
    childSnapshot: () => child.map((p) => p.data),
    parentView: () => parent.map((p) => p.data),
    copiedPages: () => copied,
  };
}

const mem = fork(["a=1", "b=2", "c=3", "d=4"]);
mem.parentWrite(1, "b=20");   // clients keep writing during BGSAVE
mem.parentWrite(1, "b=21");   // same page again: no second copy
mem.parentWrite(3, "d=40");

console.log("snapshot:", mem.childSnapshot().join(" "));
console.log("live:    ", mem.parentView().join(" "));
console.log("pages copied:", mem.copiedPages(), "of", 4);`,
      expectedOutput: `snapshot: a=1 b=2 c=3 d=4
live:     a=1 b=21 c=3 d=40
pages copied: 2 of 4`,
      explanation: "The child (writing `dump.rdb`) sees memory exactly as it was at the fork, while the parent keeps serving writes. Only pages touched by the parent are duplicated, and each only once. The extra memory used by a snapshot is therefore proportional to how many distinct pages are written during it, which is why write-heavy instances and huge pages (THP) make BGSAVE expensive.",
    },
    {
      id: "aof-rewrite-compaction",
      title: "Why AOF rewrites shrink the log",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// An append-only log of commands as executed
const log = [
  ["SET", "views", "0"],
  ["INCR", "views"], ["INCR", "views"], ["INCR", "views"],
  ["SET", "tmp", "x"], ["DEL", "tmp"],
  ["RPUSH", "jobs", "a"], ["RPUSH", "jobs", "b"], ["LPOP", "jobs"],
];

// Replay into a dataset (what Redis does on restart)
function replay(commands) {
  const db = new Map();
  for (const [cmd, key, arg] of commands) {
    if (cmd === "SET") db.set(key, arg);
    else if (cmd === "INCR") db.set(key, String(Number(db.get(key) ?? 0) + 1));
    else if (cmd === "DEL") db.delete(key);
    else if (cmd === "RPUSH") db.set(key, [...(db.get(key) ?? []), arg]);
    else if (cmd === "LPOP") db.set(key, (db.get(key) ?? []).slice(1));
  }
  return db;
}

// Rewrite: emit the minimal commands that recreate the current state
function rewrite(db) {
  const out = [];
  for (const [key, value] of db) {
    if (Array.isArray(value)) { if (value.length) out.push(["RPUSH", key, ...value]); }
    else out.push(["SET", key, value]);
  }
  return out;
}

const compacted = rewrite(replay(log));
console.log(log.length, "commands ->", compacted.length);
console.log(compacted.map((c) => c.join(" ")).join(" | "));
console.log("same state:", JSON.stringify([...replay(compacted)]) === JSON.stringify([...replay(log)]));`,
      expectedOutput: `9 commands -> 2
SET views 3 | RPUSH jobs b
same state: true`,
      explanation: "The log records *history*; a rewrite records only *current state*. Redis does this from a forked child's view of memory, not by reading the old file. With the RDB preamble the new base is written in binary RDB format instead of commands, which is even smaller and faster to load.",
    },
    {
      id: "persistence-configs",
      title: "Real-world configurations for three roles",
      level: "real-world",
      language: "bash",
      code: `# 1) Pure cache in front of PostgreSQL: no persistence, eviction on
save ""
appendonly no
maxmemory 6gb
maxmemory-policy allkeys-lfu

# 2) Session + rate-limit store: hybrid persistence, lose at most ~1 s
save 3600 1 300 100 60 10000
appendonly yes
appendfsync everysec
aof-use-rdb-preamble yes
maxmemory-policy volatile-lru        # only keys with TTLs may be evicted

# 3) Job queue (BullMQ) as source of truth: never evict, fsync every second,
#    replicas + Sentinel for machine loss, hourly RDB copied off-host
appendonly yes
appendfsync everysec
maxmemory-policy noeviction
min-replicas-to-write 1
min-replicas-max-lag 10`,
      explanation: "Persistence is a per-role decision. Mixing a cache and a queue in one instance forces the stricter (more expensive) settings on both and makes eviction dangerous for the queue, which is why many teams run separate instances per role. BullMQ explicitly requires `maxmemory-policy noeviction`.",
    },
  ],

  internals: `**Fork mechanics.** \`BGSAVE\` and \`BGREWRITEAOF\` both call \`fork()\`. Linux duplicates the page table (not the pages) and marks shared pages read-only; a write by either process triggers a page fault and the kernel copies that 4 KB page. Redis reduces COW damage by not rehashing its dictionaries while a child exists (\`dict_can_resize\` is disabled), and it reports the child's private memory as \`rdb_last_cow_size\` / \`aof_last_cow_size\`.

**AOF write path.** Commands are propagated into \`server.aof_buf\` after execution (with expirations converted to absolute \`PEXPIREAT\` so replays are deterministic). In \`beforeSleep()\`, before the event loop sends replies, \`flushAppendOnlyFile()\` writes the buffer. With \`always\`, it fsyncs right there, so no client sees a reply for a write that is not on disk. With \`everysec\`, an fsync job is queued to a **bio** background thread; if the previous fsync is still running for over 2 seconds, Redis blocks the write to bound the loss window.

**Loading.** On startup Redis reads the manifest, loads the base file (detecting the \`REDIS\` magic bytes of an RDB preamble), then replays each incr file through a fake client, exactly as if the commands were arriving from the network. While loading, the server replies \`-LOADING Redis is loading the dataset in memory\` to most commands, which clients should treat as retryable.`,

  mistakes: [
    {
      title: "Assuming AOF everysec means zero data loss",
      explanation: "With `everysec`, an acknowledged write can still be lost if the machine loses power within roughly the next second. If a lost write is unacceptable (payments, unique job ids), either use `appendfsync always` (and measure the throughput cost) or keep the source of truth in a database with synchronous commit and treat Redis as derived state.",
    },
    {
      title: "Enabling AOF by editing redis.conf and restarting",
      explanation: "Historically, restarting with `appendonly yes` when no AOF exists starts from an empty AOF and ignores `dump.rdb`, so the dataset appears to vanish. Use the online path, which builds the AOF from memory first.",
      wrong: {
        language: "bash",
        code: `sed -i 's/appendonly no/appendonly yes/' /etc/redis/redis.conf
systemctl restart redis      # may start with an empty dataset`,
      },
      right: {
        language: "bash",
        code: `redis-cli CONFIG SET appendonly yes      # writes AOF from the live data
redis-cli INFO persistence | grep aof_rewrite_in_progress   # wait for 0
redis-cli CONFIG REWRITE                  # now persist it in redis.conf`,
      },
    },
    {
      title: "Ignoring fork memory when sizing maxmemory",
      explanation: "Setting `maxmemory` to 90% of RAM on a write-heavy instance with persistence leaves no room for copy-on-write pages during BGSAVE or AOF rewrite, and the kernel OOM killer terminates Redis. Leave headroom (commonly 25–50% depending on write rate), set `vm.overcommit_memory = 1`, disable Transparent Huge Pages and watch `rdb_last_cow_size`.",
    },
    {
      title: "Persisting a cache that you never need to reload",
      explanation: "Default `save` rules are active on many packaged installs. For a large, rebuildable cache, every snapshot forks the process and writes gigabytes for no benefit, and restarts take longer while the stale snapshot loads. Disable persistence explicitly for pure caches (`save \"\"`, `appendonly no`).",
    },
  ],

  bestPractices: [
    "Decide persistence per role: none for rebuildable caches, hybrid AOF `everysec` for session/limit stores, AOF plus replicas plus off-host backups for data you cannot rebuild.",
    "Keep `aof-use-rdb-preamble yes` so restarts load the bulk of the data at RDB speed.",
    "Leave memory headroom for copy-on-write, set `vm.overcommit_memory = 1` and disable Transparent Huge Pages on Redis hosts.",
    "Ship RDB snapshots off the host on a schedule, encrypt them, and **test restores** regularly by loading a backup into a scratch instance.",
    "Alert on `rdb_last_bgsave_status`, `aof_last_write_status`, `aof_delayed_fsync` and `latest_fork_usec` from `INFO`.",
    "Put AOF and RDB on fast local disks (SSD/NVMe); network block storage with high fsync latency makes `everysec` stall.",
  ],

  interview: [
    {
      question: "How does Redis take a snapshot of a live dataset without stopping writes?",
      answer: "`BGSAVE` forks the process. The child inherits the parent's memory through copy-on-write page tables, so it sees a frozen, consistent view of the dataset at the fork instant and serialises it to a temp RDB file, which is renamed atomically at the end. The parent keeps serving clients; pages it modifies are copied by the kernel. The costs are fork latency (copying the page table) and extra memory proportional to the pages written during the snapshot.",
      level: "intermediate",
    },
    {
      question: "Compare RDB and AOF. Which would you use for a session store?",
      answer: "RDB is a compact point-in-time snapshot: fast to load, good for backups, but loses everything since the last snapshot. AOF logs every write and fsyncs per policy, so with `everysec` you lose about a second at most, at the cost of larger files and periodic rewrites. For sessions I would use both via hybrid mode: AOF `everysec` with an RDB preamble, so durability is about one second and restarts load quickly, plus a replica for machine failure.",
      level: "intermediate",
    },
    {
      question: "What changed in AOF in Redis 7?",
      answer: "Multi-part AOF. The AOF became a directory with a base file (RDB or AOF format), incremental files and a manifest. During a rewrite the parent writes new commands to a fresh incr file instead of buffering them in memory and copying them into the new file at the end, which removed the rewrite buffer memory and the final blocking copy. The manifest swap makes switching to the new base atomic.",
      level: "advanced",
    },
    {
      question: "A Redis instance restarts after power loss and some keys written just before the outage are missing even though AOF was on. Why?",
      answer: "Most likely `appendfsync everysec` (or `no`): those writes had been written to the OS page cache and acknowledged, but not yet fsynced. Power loss drops the page cache. Only `always` guarantees acknowledged writes are on disk. Also check `aof-load-truncated`: a torn final command is discarded on load.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "durable-writes",
      title: "Which writes survive a power failure?",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `survivingWrites(writes, fsyncTimes, crashAt)`. `writes` is an array of `{ key, t }` (t = time in ms the write was written to the AOF), `fsyncTimes` is a sorted array of times when an fsync completed, and `crashAt` is when power was lost. A write is durable if some fsync completed at a time `>= write.t` and `<= crashAt`. Return the keys of durable writes in their original order.",
      requirements: [
        "Only fsyncs at or before `crashAt` count",
        "A write at exactly the fsync time is durable",
        "Return keys in the order of `writes`",
      ],
      input: `survivingWrites([{ key: "a", t: 100 }, { key: "b", t: 1500 }], [1000, 2000], 1800)`,
      expectedOutput: `[ 'a' ]`,
      starter: `function survivingWrites(writes, fsyncTimes, crashAt) {
  // Find the last fsync that completed before the crash.
  return writes.map((w) => w.key);
}
`,
      hints: [
        "Only one number matters: the time of the last fsync that happened at or before the crash.",
        "Filter `fsyncTimes` to those `<= crashAt` and take the maximum (or -Infinity if none).",
        "Then keep writes with `t <= lastFsync`.",
      ],
      tests: [
        { description: "basic window", call: `survivingWrites([{ key: "a", t: 100 }, { key: "b", t: 1500 }], [1000, 2000], 1800)`, expected: ["a"] },
        { description: "write at fsync instant is durable", call: `survivingWrites([{ key: "x", t: 1000 }, { key: "y", t: 1001 }], [1000], 5000)`, expected: ["x"] },
        { description: "no fsync before crash", call: `survivingWrites([{ key: "a", t: 1 }], [10], 5)`, expected: [] },
        { description: "everything synced", call: `survivingWrites([{ key: "a", t: 1 }, { key: "b", t: 2 }], [1, 2, 3], 3)`, expected: ["a", "b"], hidden: true },
      ],
      solution: `function survivingWrites(writes, fsyncTimes, crashAt) {
  let last = -Infinity;
  for (const t of fsyncTimes) if (t <= crashAt && t > last) last = t;
  return writes.filter((w) => w.t <= last).map((w) => w.key);
}`,
      explanation: "An fsync makes everything written before it durable, so the only thing that matters is the most recent fsync before the crash. This is exactly the reasoning behind the `everysec` loss window: everything after the last background fsync is at risk.",
    },
    {
      kind: "code",
      id: "aof-rewriter",
      title: "Write a tiny AOF rewriter",
      difficulty: "medium",
      language: "javascript",
      prompt: "Implement `rewriteAof(log)` for a log of string commands: `[\"SET\", key, value]`, `[\"INCRBY\", key, n]` (n is a number; a missing key counts as 0) and `[\"DEL\", key]`. Return the minimal log that recreates the final state: one `[\"SET\", key, value]` per existing key, with values as strings, **ordered by key name** so the output is deterministic.",
      requirements: [
        "Replay the log into a Map",
        "INCRBY on a missing key starts from 0; results are stored as strings",
        "DEL removes the key; deleted keys do not appear in the output",
        "Output is sorted by key",
      ],
      input: `rewriteAof([["SET","a","1"],["INCRBY","a",4],["SET","b","x"],["DEL","b"]])`,
      expectedOutput: `[ [ 'SET', 'a', '5' ] ]`,
      starter: `function rewriteAof(log) {
  // Replay, then emit one SET per surviving key.
  return log;
}
`,
      hints: [
        "First build the final state, then generate commands from the state, never from the log.",
        "`String(Number(db.get(key) ?? 0) + n)` handles INCRBY on missing keys.",
        "`[...db.keys()].sort()` gives deterministic output.",
      ],
      tests: [
        { description: "increments collapse", call: `rewriteAof([["SET","a","1"],["INCRBY","a",4],["SET","b","x"],["DEL","b"]])`, expected: [["SET", "a", "5"]] },
        { description: "incr on missing key", call: `rewriteAof([["INCRBY","n",3],["INCRBY","n",-1]])`, expected: [["SET", "n", "2"]] },
        { description: "sorted output", call: `rewriteAof([["SET","z","1"],["SET","m","2"],["SET","z","3"]])`, expected: [["SET", "m", "2"], ["SET", "z", "3"]] },
        { description: "empty after deletes", call: `rewriteAof([["SET","a","1"],["DEL","a"]])`, expected: [], hidden: true },
      ],
      solution: `function rewriteAof(log) {
  const db = new Map();
  for (const [cmd, key, arg] of log) {
    if (cmd === "SET") db.set(key, arg);
    else if (cmd === "INCRBY") db.set(key, String(Number(db.get(key) ?? 0) + arg));
    else if (cmd === "DEL") db.delete(key);
  }
  return [...db.keys()].sort().map((k) => ["SET", k, db.get(k)]);
}`,
      explanation: "A rewrite discards history and keeps only state, so its size depends on the dataset, not on how many writes happened. Real Redis also emits TTLs (`PEXPIREAT`) and uses bulk commands (one `RPUSH` with many elements), or writes an RDB preamble instead of commands.",
    },
    {
      kind: "self-check",
      id: "persistence-plan",
      title: "Write a persistence plan for three instances",
      difficulty: "hard",
      language: "bash",
      prompt: "Your company runs three Redis roles: (1) a 30 GB product cache rebuilt from PostgreSQL, (2) a 2 GB session store, (3) a BullMQ job queue that is the only record of pending emails. Write the persistence-related `redis.conf` lines for each, plus a backup and restore procedure for the queue, and state the worst-case data loss for each on (a) process crash and (b) machine power loss.",
      requirements: [
        "One config block per role",
        "A backup procedure that produces a consistent copy",
        "Loss estimates for process crash and power loss",
      ],
      hints: [
        "A process crash keeps the OS page cache; power loss does not.",
        "The cache can start empty; think about whether persisting 30 GB buys you anything.",
        "For AOF backups in Redis 7+, copy the whole appendonlydir while rewrites are disabled.",
      ],
      checklist: [
        "The cache disables RDB and AOF (or justifies RDB for warm restarts) and accepts total loss",
        "The session store uses AOF everysec with an RDB preamble; loss ≈ 0 on process crash, ≈ 1 s on power loss",
        "The queue uses noeviction plus AOF (everysec or always, with the trade-off stated) and replicas for machine loss",
        "The backup disables auto rewrites, checks aof_rewrite_in_progress:0, copies appendonlydir, re-enables rewrites and ships the copy off-host",
        "The restore procedure stops Redis before replacing files and verifies the dataset (DBSIZE, sample keys) after start",
      ],
      solution: `# (1) Product cache
save ""
appendonly no
maxmemory-policy allkeys-lfu
# loss: everything on both process crash and power loss (acceptable: rebuilt from PostgreSQL)

# (2) Session store
save 3600 1 300 100 60 10000
appendonly yes
appendfsync everysec
aof-use-rdb-preamble yes
# loss: ~0 on process crash (page cache survives), up to ~1-2 s on power loss

# (3) Job queue
appendonly yes
appendfsync everysec          # or 'always' if losing one enqueued email is unacceptable, after load testing
aof-use-rdb-preamble yes
maxmemory-policy noeviction
min-replicas-to-write 1
min-replicas-max-lag 10
# loss: ~0 on process crash, up to ~1-2 s on power loss (0 with 'always'); machine loss covered by a replica

# Backup (queue), hourly:
redis-cli CONFIG SET auto-aof-rewrite-percentage 0
until redis-cli INFO persistence | grep -q 'aof_rewrite_in_progress:0'; do sleep 1; done
tar czf /backup/queue-$(date +%FT%H).tgz -C /var/lib/redis appendonlydir
redis-cli CONFIG SET auto-aof-rewrite-percentage 100
aws s3 cp /backup/queue-*.tgz s3://backups/redis/ --sse aws:kms

# Restore:
systemctl stop redis
rm -rf /var/lib/redis/appendonlydir && tar xzf queue-2026-12-08T03.tgz -C /var/lib/redis
chown -R redis:redis /var/lib/redis/appendonlydir
systemctl start redis && redis-cli DBSIZE`,
      explanation: "Each role gets the cheapest configuration that meets its recovery requirement. The key distinctions are process crash versus power loss (the page cache), rebuildable versus irreplaceable data, and the fact that disk persistence alone never protects against losing the machine.",
    },
  ],

  quiz: [
    {
      id: "fsync-default",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the default `appendfsync` policy, and roughly how much acknowledged data can it lose on power failure?",
      options: ["always, none", "everysec, about one second", "no, about 30 seconds", "everysec, nothing"],
      answer: 1,
      explanation: "`everysec` fsyncs once per second in a background thread, so the last ~1 s (up to ~2 s if the disk is slow) can be lost on power failure.",
    },
    {
      id: "restart-precedence",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "When both `dump.rdb` and an AOF exist and `appendonly yes` is set, Redis loads the RDB file on restart because it is faster.",
      answer: false,
      explanation: "With AOF enabled, Redis loads the AOF because it is the more complete record. Hybrid mode gets RDB-like speed by storing the AOF base itself in RDB format.",
    },
    {
      id: "cow-scenario",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A 20 GB Redis instance on a 32 GB host is killed by the OOM killer every night during BGSAVE. Writes are heavy. What is the most likely cause?",
      options: [
        "RDB compression uses too much CPU",
        "Copy-on-write duplicates pages modified during the snapshot, pushing memory past what the host has",
        "The RDB file is written into RAM before going to disk",
        "BGSAVE loads the old dump.rdb back into memory",
      ],
      answer: 1,
      optionNotes: ["CPU is not memory.", null, "The child streams to a temp file on disk.", "It never reads the old file."],
      explanation: "Each modified page is copied while the child exists. With heavy writes (and especially with THP enabled) COW memory can approach the dataset size. Leave headroom, disable THP, and watch `rdb_last_cow_size`.",
    },
    {
      id: "multi-part-files",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which file types make up a Redis 7 multi-part AOF?",
      options: ["A base file", "One or more incremental files", "A manifest", "A replication backlog file"],
      answers: [0, 1, 2],
      explanation: "The manifest lists the base file (often RDB format) and the incr files written since the last rewrite. The replication backlog lives only in memory.",
    },
    {
      id: "rewrite-cmd",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which command triggers an AOF rewrite manually?",
      accepted: ["BGREWRITEAOF"],
      explanation: "`BGREWRITEAOF` forks a child that writes a new base file representing the current dataset.",
    },
  ],

  recap: [
    "RDB = forked point-in-time snapshot: compact and fast to load, loses writes since the last snapshot.",
    "AOF = log of writes; `appendfsync` sets the power-loss window: always (≈0), everysec (≈1 s), no (OS-dependent).",
    "Redis 7 multi-part AOF: base + incr files + manifest; rewrites compact history into state without a rewrite buffer.",
    "Hybrid (`aof-use-rdb-preamble yes`) gives AOF durability with RDB load speed; AOF is preferred on restart when enabled.",
    "Forks cost latency and copy-on-write memory: leave headroom, disable THP, set overcommit, and test your backups.",
  ],

  flashcards: [
    { id: "fc-rdb", kind: "definition", front: "RDB snapshot", back: "A binary point-in-time dump of the dataset written by a forked child (`BGSAVE` or `save` rules) to `dump.rdb`." },
    { id: "fc-everysec", kind: "concept", front: "What does `appendfsync everysec` risk?", back: "About one second of acknowledged writes on power loss or kernel crash. Process crashes lose nothing, because the OS page cache survives." },
    { id: "fc-cow", kind: "concept", front: "Why does BGSAVE use extra memory?", back: "Copy-on-write: every page the parent modifies while the child is saving is duplicated by the kernel." },
    { id: "fc-hybrid", kind: "syntax", front: "Directive that makes the AOF base file an RDB snapshot", back: "`aof-use-rdb-preamble yes` (default since Redis 5)." },
    { id: "fc-enable-aof", kind: "mistake", front: "Safe way to turn on AOF for a running server", back: "`CONFIG SET appendonly yes`, wait for the rewrite to finish, then `CONFIG REWRITE`. Do not just edit the file and restart." },
  ],

  references: [
    { label: "Redis persistence (RDB and AOF)", url: "https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/" },
    { label: "Redis configuration file reference", url: "https://redis.io/docs/latest/operate/oss_and_stack/management/config-file/" },
    { label: "Diagnosing latency issues (fork, THP, fsync)", url: "https://redis.io/docs/latest/operate/oss_and_stack/management/optimization/latency/" },
    { label: "INFO command", url: "https://redis.io/docs/latest/commands/info/" },
  ],
};

export default persistenceRdbAndAof;
