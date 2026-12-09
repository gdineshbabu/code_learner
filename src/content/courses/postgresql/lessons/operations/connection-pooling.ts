import type { Lesson } from "@/types/content";

const connectionPooling: Lesson = {
  slug: "connection-pooling",
  title: "Connection Pooling: Application Pools, PgBouncer and Sizing",
  level: "advanced",
  minutes: 40,
  summary: "Reuse a small set of database connections across many requests, size pools from the database's capacity, and pick the right PgBouncer mode without breaking session features.",
  objectives: [
    "Explain why PostgreSQL connections are expensive and why more connections can mean less throughput",
    "Use an application-side pool correctly: acquire, release in finally, keep a transaction on one connection",
    "Size pools across many application instances against max_connections",
    "Choose between PgBouncer session, transaction and statement modes and know what each one breaks",
    "Diagnose pool exhaustion and idle-in-transaction sessions with pg_stat_activity and PgBouncer's SHOW POOLS",
  ],
  keyConcepts: ["Process-per-connection", "max_connections", "Connection pool", "Acquire / release", "Pool exhaustion", "PgBouncer", "Session pooling", "Transaction pooling", "Statement pooling", "idle in transaction", "Pool sizing"],

  what: `A **connection pool** keeps a set of open database connections and lends them out. Instead of each request opening a new connection (TCP handshake, TLS, authentication, a new server process) and closing it at the end, the request **acquires** an idle connection, runs its queries and **releases** it back for the next request.

Pools exist in two places:

- **Application-side pools** live inside each app process: \`pg.Pool\` in node-postgres, HikariCP in Java, SQLAlchemy's pool in Python, Prisma's built-in pool.
- **External poolers** sit between many clients and the database: **PgBouncer** (the most common), pgcat, Supavisor, or managed proxies such as Amazon RDS Proxy. Hundreds or thousands of client connections are multiplexed onto a few dozen real server connections.`,

  why: `PostgreSQL uses one operating-system **process per connection**. Each backend costs memory (a few MB at rest, much more once \`work_mem\` sorts and cached catalog data are involved), and opening one costs a fork plus authentication, often 5–50 ms with TLS. The default \`max_connections\` is 100.

Modern deployments multiply connections fast: 20 app replicas × a pool of 20 = 400 connections; serverless functions can open one per invocation. Past a point, more connections make the database **slower**: CPUs context-switch between hundreds of runnable backends, lock contention grows and memory runs out. A well-sized pool keeps the number of *active* connections near what the hardware can actually execute in parallel and queues the rest, which gives higher throughput and lower tail latency.`,

  how: `An application pool is a small state machine:

1. **acquire()**: if an idle connection exists, hand it out. Otherwise, if fewer than \`max\` connections are open, open a new one. Otherwise put the caller in a **FIFO wait queue**, failing after \`connectionTimeoutMillis\`.
2. The caller runs its queries. A transaction must use the **same** connection from \`BEGIN\` to \`COMMIT\`.
3. **release()**: if someone is waiting, hand the connection straight to the next waiter; otherwise mark it idle. Idle connections are closed after \`idleTimeoutMillis\`, and many pools also retire connections after a maximum lifetime.

**PgBouncer** speaks the PostgreSQL wire protocol, so clients connect to it as if it were the database. It assigns a server connection to a client according to its **pool_mode**: for the whole client session, for one transaction, or for one statement. Between assignments it can run \`server_reset_query\` (\`DISCARD ALL\` by default in session mode) so state does not leak between clients.`,

  subtopics: [
    {
      title: "Why connections are expensive",
      body: `When a client connects, the postmaster **forks** a backend process that authenticates the client and then serves only that connection until it disconnects. Costs to keep in mind:

- **Setup latency:** TCP + TLS + SCRAM authentication + backend start-up. Paying this per HTTP request often doubles the latency of a fast query.
- **Memory:** each backend has its own catalog and plan caches; every sort or hash can use up to \`work_mem\` (and several of them per query).
- **Contention:** every snapshot has to consider all active backends. PostgreSQL 14 made snapshots much cheaper with many *idle* connections, but hundreds of *active* backends still compete for CPU, locks and buffer mappings.

The rule of thumb: many idle connections are tolerable, many simultaneously active ones are not. Pools enforce that limit.`,
      code: {
        language: "sql",
        runnable: true,
        code: `-- The hard ceiling and the slots kept for superusers
SELECT current_setting('max_connections')                AS max_connections,
       current_setting('superuser_reserved_connections') AS reserved_for_superusers;`,
      },
    },
    {
      title: "Using an application pool correctly",
      body: `With node-postgres, \`pool.query()\` acquires a connection, runs **one** statement and releases it. For anything with several statements that must share a connection (transactions, \`SET LOCAL\`, temporary tables) use \`pool.connect()\` and **always release in \`finally\`**. A connection that is never released is a **leak**: after \`max\` leaks every later request waits for \`connectionTimeoutMillis\` and then fails.

Releasing a client that is still inside a failed transaction hands a broken connection to the next request; call \`ROLLBACK\` in the \`catch\` block, or pass an error to \`release(err)\` so the pool destroys that connection instead of reusing it.`,
      code: {
        language: "typescript",
        filename: "db.ts",
        code: `import { Pool } from "pg";

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,                        // per app instance
  idleTimeoutMillis: 30_000,      // close idle connections after 30 s
  connectionTimeoutMillis: 2_000, // fail fast instead of queueing forever
});

export async function transfer(from: number, to: number, cents: number) {
  const client = await pool.connect();          // one connection for the whole transaction
  try {
    await client.query("BEGIN");
    await client.query("UPDATE accounts SET balance = balance - $1 WHERE id = $2", [cents, from]);
    await client.query("UPDATE accounts SET balance = balance + $1 WHERE id = $2", [cents, to]);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();                           // always, even on error
  }
}`,
      },
    },
    {
      title: "Sizing pools across many instances",
      body: `The database sees the **sum** of all pools:

\`\`\`text
instances × pool max  +  admin/migration/monitoring connections  ≤  max_connections − reserved
\`\`\`

Start from what the database can execute in parallel, not from what the app would like. A widely used starting point (from HikariCP's guidance) is \`connections ≈ (CPU cores × 2) + effective disks\`, so a 16-core server is often saturated by 30–40 *active* connections. Divide that budget among instances, then load-test: if p99 latency improves when you *lower* the pool size, the pool was too big.

Autoscaling breaks naive sizing: 10 instances × 20 is fine, 40 instances × 20 is 800 connections. When the number of app processes is large or unpredictable (serverless, many microservices), put PgBouncer or a managed proxy in front so the server-side connection count stays fixed.`,
    },
    {
      title: "PgBouncer pool modes and what they break",
      body: `| pool_mode | Server connection held for | Multiplexing | Safe for session state? |
|---|---|---|---|
| \`session\` | the whole client connection | low | yes |
| \`transaction\` | one transaction | high | no |
| \`statement\` | one statement (multi-statement transactions refused) | highest | no |

**Transaction mode** is the usual choice for web apps because a client holds a server connection only while a transaction runs. The price is that anything tied to the *session* can land on a different server connection next time:

- \`SET\` (use \`SET LOCAL\` inside the transaction instead), session-level advisory locks (\`pg_advisory_lock\`; use \`pg_advisory_xact_lock\`), \`LISTEN\`, temporary tables kept across transactions and \`WITH HOLD\` cursors.
- **Prepared statements:** before PgBouncer 1.21 they broke in transaction mode. Since 1.21, setting \`max_prepared_statements\` makes PgBouncer track protocol-level prepared statements and re-prepare them on whichever server connection is used.

Keep a separate session-mode pool (or a direct connection) for migrations, \`LISTEN/NOTIFY\` consumers and long admin sessions.`,
      code: {
        language: "text",
        filename: "pgbouncer.ini",
        code: `[databases]
shop = host=10.0.1.5 port=5432 dbname=shop

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt

pool_mode = transaction
max_client_conn = 2000        ; client connections PgBouncer accepts
default_pool_size = 30        ; server connections per (database, user) pair
reserve_pool_size = 5         ; extra connections when clients wait too long
reserve_pool_timeout = 3
max_prepared_statements = 200 ; PgBouncer 1.21+: protocol-level prepared statements
server_idle_timeout = 600
query_wait_timeout = 30       ; fail clients that wait longer than this`,
      },
    },
    {
      title: "Diagnosing pool problems",
      body: `Symptoms of an exhausted pool are timeouts acquiring a connection while the database itself is mostly idle. Look at both sides:

- **PostgreSQL:** \`pg_stat_activity.state\` shows \`active\`, \`idle\` and **\`idle in transaction\`**. The last one is a connection that ran \`BEGIN\` and is now waiting on the application (a slow HTTP call inside a transaction, or a leak). It holds locks and blocks VACUUM. Set \`idle_in_transaction_session_timeout\` (for example \`60s\`) to kill such sessions.
- **PgBouncer:** connect to the admin console (\`psql -p 6432 pgbouncer\`) and run \`SHOW POOLS;\`. \`cl_waiting > 0\` together with a growing \`maxwait\` means clients are queueing for server connections. \`SHOW STATS;\` gives transactions and queries per second and average wait time.`,
      code: {
        language: "sql",
        code: `-- Who is connected and what are they doing?
SELECT state, count(*) AS connections,
       max(now() - state_change) AS longest_in_state
FROM pg_stat_activity
WHERE backend_type = 'client backend'
GROUP BY state
ORDER BY connections DESC;

-- Sessions stuck inside a transaction for more than 30 seconds
SELECT pid, usename, application_name, now() - xact_start AS xact_age, left(query, 60) AS last_query
FROM pg_stat_activity
WHERE state = 'idle in transaction' AND now() - xact_start > interval '30 seconds';`,
      },
    },
  ],

  syntax: {
    body: "The settings and commands you use most when working with pools:",
    code: {
      language: "text",
      code: `-- PostgreSQL (postgresql.conf / ALTER SYSTEM)
max_connections = 200
superuser_reserved_connections = 3
reserved_connections = 5                       -- PG 16+: slots for roles with pg_use_reserved_connections
idle_in_transaction_session_timeout = '60s'
idle_session_timeout = '0'                     -- usually left off behind a pooler

-- node-postgres
new Pool({ max, idleTimeoutMillis, connectionTimeoutMillis, maxLifetimeSeconds })
const client = await pool.connect(); try { ... } finally { client.release(); }

-- PgBouncer admin console (psql -p 6432 pgbouncer)
SHOW POOLS;  SHOW STATS;  SHOW CLIENTS;  SHOW SERVERS;  RELOAD;  PAUSE shop;  RESUME shop;`,
    },
  },

  examples: [
    {
      id: "pool-queueing-simulation",
      title: "Watch a pool of 2 serve 5 queries",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A miniature pool: at most 2 "connections", extra requests wait in a FIFO queue.
function createPool(max) {
  const idle = [];
  const waiting = [];
  let opened = 0;
  return {
    acquire() {
      if (idle.length) return Promise.resolve(idle.pop());
      if (opened < max) return Promise.resolve({ id: ++opened });
      return new Promise((resolve) => waiting.push(resolve));
    },
    release(conn) {
      const next = waiting.shift();
      if (next) next(conn); else idle.push(conn);
    },
  };
}

const pool = createPool(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function query(name, ms) {
  const conn = await pool.acquire();
  console.log(\`\${name} runs on connection \${conn.id}\`);
  await sleep(ms);
  pool.release(conn);
}

await Promise.all([query("q1", 30), query("q2", 10), query("q3", 10), query("q4", 10), query("q5", 10)]);
console.log("all done with 2 connections");`,
      expectedOutput: `q1 runs on connection 1
q2 runs on connection 2
q3 runs on connection 2
q4 runs on connection 2
q5 runs on connection 1
all done with 2 connections`,
      explanation: "Only two connections are ever opened. q3–q5 wait in the queue and each takes the connection that frees up first: q2 finishes after 10 ms and hands connection 2 to q3, q3 to q4, and q1 (30 ms) frees connection 1 just in time for q5. Five requests were served without opening five connections, which is exactly what a real pool does at much larger scale.",
    },
    {
      id: "pool-leak",
      title: "A leaked connection starves the pool",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function createPool(max, timeoutMs) {
  const idle = [], waiting = [];
  let opened = 0;
  return {
    acquire() {
      if (idle.length) return Promise.resolve(idle.pop());
      if (opened < max) return Promise.resolve({ id: ++opened });
      return new Promise((resolve, reject) => {
        const entry = { resolve, timer: setTimeout(() => {
          waiting.splice(waiting.indexOf(entry), 1);
          reject(new Error("timeout acquiring a connection"));
        }, timeoutMs) };
        waiting.push(entry);
      });
    },
    release(conn) {
      const next = waiting.shift();
      if (next) { clearTimeout(next.timer); next.resolve(conn); } else idle.push(conn);
    },
  };
}

const pool = createPool(2, 50);

async function buggyHandler() {
  const conn = await pool.acquire();
  if (Math.max(1, 2) === 2) return "early return";  // forgot to release!
  pool.release(conn);
}

async function safeHandler() {
  const conn = await pool.acquire();
  try { return \`served by \${conn.id}\`; }
  finally { pool.release(conn); }
}

await buggyHandler();
await buggyHandler();
try {
  console.log(await safeHandler());
} catch (err) {
  console.log("request failed:", err.message);
}`,
      expectedOutput: "request failed: timeout acquiring a connection",
      explanation: "Each buggy request returns before releasing, so after two of them the pool has no idle connections and cannot open more. The third request, even though its own code is correct, waits for the acquire timeout and fails. In production this looks like the database being \"down\" while it is idle. Always release in `finally` (or use a helper such as `withClient(fn)` that does it for you).",
    },
    {
      id: "pg-stat-activity-states",
      title: "Count connections by state",
      level: "intermediate",
      language: "sql",
      code: `SELECT coalesce(application_name, '') AS app, state, count(*)
FROM pg_stat_activity
WHERE backend_type = 'client backend'
GROUP BY 1, 2
ORDER BY 3 DESC;

--  app        | state               | count
--  api        | idle                |   180
--  api        | active              |    12
--  worker     | idle in transaction |     7   <- investigate these
--  psql       | active              |     1`,
      explanation: "Hundreds of `idle` connections from the API are pools holding connections for future requests. They are cheap but count against `max_connections`. The seven `idle in transaction` sessions are dangerous: they hold locks and snapshots, which block VACUUM from removing dead rows. Find the code path that opens a transaction and then waits on something slow.",
    },
    {
      id: "transaction-mode-pitfall",
      title: "Real-world: session state under PgBouncer transaction mode",
      level: "real-world",
      language: "sql",
      code: `-- Behind PgBouncer pool_mode = transaction, each statement below may run
-- on a DIFFERENT server connection:
SET statement_timeout = '2s';      -- applied to server connection A
SELECT slow_report();              -- may run on server connection B: no timeout!

-- Correct: scope the setting to one transaction, which stays on one connection
BEGIN;
SET LOCAL statement_timeout = '2s';
SELECT slow_report();
COMMIT;

-- Same idea for locks: transaction-scoped instead of session-scoped
BEGIN;
SELECT pg_advisory_xact_lock(42);  -- released automatically at COMMIT/ROLLBACK
-- ... do the exclusive work ...
COMMIT;`,
      explanation: "In transaction mode PgBouncer may give consecutive transactions (and autocommit statements) different server connections. A session-level `SET` silently changes some other client's connection, and the next statement may run without it. `SET LOCAL` and `pg_advisory_xact_lock` live exactly as long as the transaction, so they are safe. Settings you always need can also be fixed per role: `ALTER ROLE api SET statement_timeout = '2s'`.",
    },
  ],

  internals: `### What happens on connect

The **postmaster** listens on the port. For each new connection it forks a child backend, which performs authentication (SCRAM-SHA-256 by default since PostgreSQL 14), loads catalog caches lazily as queries touch tables, and registers itself in a shared-memory **ProcArray** slot. \`max_connections\` sizes that array and several other shared structures at server start, which is why changing it needs a restart.

### Why many active backends hurt

Every snapshot (taken per statement in READ COMMITTED) must determine which transactions are still running. PostgreSQL 14 reworked \`GetSnapshotData\` so its cost no longer grows with idle connections, but active backends still compete for CPU time slices, \`LWLock\`s on the buffer mapping and WAL insertion, and memory for \`work_mem\` operations. Throughput typically climbs until active connections reach a small multiple of CPU cores and then flattens or falls.

### How PgBouncer multiplexes

PgBouncer is a single-threaded, event-driven process (run several with \`so_reuseport\` to use more cores). It parses just enough of the wire protocol to see transaction boundaries: the \`ReadyForQuery\` message carries a status byte (\`I\` idle, \`T\` in transaction, \`E\` failed transaction). In transaction mode, when it sees \`I\` it returns the server connection to the pool. Because it never runs your SQL itself, it adds well under a millisecond of latency.`,

  mistakes: [
    {
      title: "Opening a new connection per request",
      explanation: "Creating a `Client` per HTTP request pays fork, TLS and authentication on every request and lets traffic spikes exceed `max_connections` (`FATAL: sorry, too many clients already`). Create one pool per process at start-up and share it.",
      wrong: {
        language: "typescript",
        code: `app.get("/orders", async (req, res) => {
  const client = new Client(process.env.DATABASE_URL);
  await client.connect();
  res.json((await client.query("SELECT * FROM orders LIMIT 20")).rows);
  await client.end();
});`,
      },
      right: {
        language: "typescript",
        code: `const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });

app.get("/orders", async (req, res) => {
  res.json((await pool.query("SELECT * FROM orders LIMIT 20")).rows);
});`,
      },
    },
    {
      title: "Running a transaction through pool.query()",
      explanation: "Each `pool.query()` call may use a different connection, so `BEGIN` runs on one connection and the UPDATE on another (in autocommit). Nothing is atomic, and the first connection goes back to the pool still inside an open transaction.",
      wrong: {
        language: "typescript",
        code: `await pool.query("BEGIN");
await pool.query("UPDATE accounts SET balance = balance - 100 WHERE id = 1");
await pool.query("COMMIT");`,
      },
      right: {
        language: "typescript",
        code: `const client = await pool.connect();
try {
  await client.query("BEGIN");
  await client.query("UPDATE accounts SET balance = balance - 100 WHERE id = 1");
  await client.query("COMMIT");
} catch (e) {
  await client.query("ROLLBACK");
  throw e;
} finally {
  client.release();
}`,
      },
    },
    {
      title: "Making the pool bigger to fix timeouts",
      explanation: "When requests time out waiting for a connection, raising `max` from 20 to 200 usually makes things worse: the database now runs 200 concurrent queries on 8 cores, every query slows down and connections are held even longer. Find out *why* connections are held: slow queries, leaks, or external calls inside transactions.",
    },
    {
      title: "Session features behind transaction pooling",
      explanation: "`SET`, `LISTEN`, session advisory locks, temporary tables across transactions and (before PgBouncer 1.21, or without `max_prepared_statements`) prepared statements misbehave in transaction mode because the next transaction may use a different server connection. Use transaction-scoped equivalents or a session-mode pool for those clients.",
    },
  ],

  bestPractices: [
    "Create one pool per application process at start-up and share it; never open a connection per request.",
    "Acquire as late and release as early as possible, always in `finally`; never make network calls to other services while holding a transaction open.",
    "Budget connections globally: instances × pool size plus admin connections must stay below `max_connections` minus reserved slots.",
    "Size for active work (a few times the CPU core count on the database), then tune with load tests that watch p99 latency.",
    "Put PgBouncer (transaction mode) or a managed proxy in front of PostgreSQL when the number of clients is large or elastic, such as serverless or autoscaled services.",
    "Set `idle_in_transaction_session_timeout` and a pool `connectionTimeoutMillis` so failures are fast and visible instead of piling up.",
    "Monitor `pg_stat_activity` states and PgBouncer `SHOW POOLS` (`cl_waiting`, `maxwait`) and alert on sustained waiting.",
  ],

  interview: [
    {
      question: "Why does PostgreSQL need connection pooling more than some other databases?",
      answer: "It uses a process per connection. Each connection costs a fork, authentication and several megabytes of memory, and many concurrently active backends contend for CPU and shared locks. So the number of connections must be kept small, while applications, especially autoscaled or serverless ones, want many. A pool (in the app, or PgBouncer in front) reuses a fixed set of server connections and queues excess demand instead of overloading the server.",
      level: "intermediate",
    },
    {
      question: "Compare PgBouncer's session, transaction and statement modes.",
      answer: "Session mode assigns a server connection for the whole client connection: fully compatible but little multiplexing. Transaction mode assigns one only for the duration of a transaction, giving high multiplexing, but session state such as SET, LISTEN, session advisory locks, temp tables and (without max_prepared_statements in 1.21+) prepared statements is not preserved between transactions. Statement mode returns the connection after every statement, so multi-statement transactions are not allowed; it is rarely used outside of autocommit-only workloads.",
      level: "advanced",
    },
    {
      question: "Your API returns 'timeout acquiring connection' errors under load, but database CPU is at 20%. How do you investigate?",
      answer: "Low database load with pool timeouts means connections are held but not doing work. Check pg_stat_activity for 'idle in transaction' sessions and their last query, and look in the code for transactions that make HTTP calls or await slow work. Check for leaks (acquire without release in finally) by comparing pool totals with active queries. Check that the pool size per instance matches the connection budget. Then fix the cause, add idle_in_transaction_session_timeout, and only then reconsider the pool size.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "build-a-pool",
      title: "Build a bounded connection pool",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`createPool(max)\`. It returns an object with:

- \`acquire()\`: returns a **promise** of a connection. Reuse an idle connection if there is one; otherwise, if fewer than \`max\` connections exist, create a new one \`{ id: n }\` with ids 1, 2, 3 …; otherwise wait until one is released.
- \`release(conn)\`: give the connection to the **oldest** waiting caller (FIFO), or mark it idle if nobody is waiting.
- \`stats()\`: returns \`{ total, idle, waiting }\`.

The pool must never create more than \`max\` connections.`,
      requirements: ["Never more than max connections", "Waiting callers are served in FIFO order", "Released connections are reused, not replaced", "stats() reports total, idle and waiting counts"],
      starter: `function createPool(max) {
  let nextId = 1;
  return {
    acquire() {
      // reuse idle connections, respect max, queue extra callers
      return Promise.resolve({ id: nextId++ });
    },
    release(conn) {
      // hand the connection to a waiter or mark it idle
    },
    stats() {
      return { total: nextId - 1, idle: 0, waiting: 0 };
    },
  };
}
`,
      hints: [
        "You need two arrays: idle connections and waiting callers. A waiting caller can be represented by the `resolve` function of the promise you returned.",
        "In `acquire`, check idle first, then whether `total < max`, and only then `return new Promise((resolve) => waiting.push(resolve))`.",
        "In `release`, `const next = waiting.shift(); if (next) next(conn); else idle.push(conn);` hands the connection over without it ever becoming idle.",
      ],
      tests: [
        {
          description: "creates connections up to max with ids 1 and 2",
          call: "(async () => { const p = createPool(2); const a = await p.acquire(); const b = await p.acquire(); return [a.id, b.id]; })()",
          expected: [1, 2],
        },
        {
          description: "a third caller waits until a connection is released, then reuses it",
          call: "(async () => { const p = createPool(2); const a = await p.acquire(); await p.acquire(); let got = false; const c = p.acquire().then((x) => { got = true; return x; }); await new Promise((r) => setTimeout(r, 5)); const before = got; p.release(a); const x = await c; return [before, x.id]; })()",
          expected: [false, 1],
        },
        {
          description: "stats() reports total, idle and waiting",
          call: "(async () => { const p = createPool(2); const a = await p.acquire(); await p.acquire(); p.acquire(); return p.stats(); })()",
          expected: { total: 2, idle: 0, waiting: 1 },
        },
        {
          description: "a released connection is reused instead of opening a new one",
          call: "(async () => { const p = createPool(3); const a = await p.acquire(); p.release(a); const b = await p.acquire(); return [b.id, p.stats()]; })()",
          expected: [1, { total: 1, idle: 0, waiting: 0 }],
          hidden: true,
        },
        {
          description: "waiters are served in FIFO order",
          call: "(async () => { const p = createPool(1); const a = await p.acquire(); const order = []; const w1 = p.acquire().then((c) => { order.push('first'); return c; }); const w2 = p.acquire().then((c) => { order.push('second'); return c; }); p.release(a); const c1 = await w1; p.release(c1); await w2; return order; })()",
          expected: ["first", "second"],
          hidden: true,
        },
      ],
      solution: `function createPool(max) {
  const idle = [];
  const waiting = [];
  let total = 0;
  return {
    acquire() {
      if (idle.length > 0) return Promise.resolve(idle.pop());
      if (total < max) {
        total += 1;
        return Promise.resolve({ id: total });
      }
      return new Promise((resolve) => waiting.push(resolve));
    },
    release(conn) {
      const next = waiting.shift();
      if (next) next(conn);
      else idle.push(conn);
    },
    stats() {
      return { total, idle: idle.length, waiting: waiting.length };
    },
  };
}`,
      explanation: "The pool tracks three things: how many connections exist, which are idle and who is waiting. Handing a released connection directly to the oldest waiter keeps the order fair and means the connection never sits idle while someone needs it. Real pools add an acquire timeout (reject and remove the waiter), validation of broken connections, idle timeouts and a maximum lifetime, but the core is exactly this.",
    },
    {
      kind: "self-check",
      id: "connection-budget",
      title: "Plan the connection budget for a growing service",
      difficulty: "hard",
      language: "text",
      prompt: "A PostgreSQL 17 primary has 16 vCPUs and `max_connections = 200`. The API runs 12 replicas (autoscaling to 40 at peak), each with `pg.Pool({ max: 20 })`. Background workers use 4 replicas with `max: 10`, and some workers use `LISTEN/NOTIFY`. Migrations and an admin dashboard need a few connections too. Under peak load you see `FATAL: sorry, too many clients already`. Write the new design: connection budget, pooler choice and modes, pool sizes and the PostgreSQL and pooler settings.",
      requirements: ["Show the arithmetic of the current and the new budget", "Handle autoscaling to 40 replicas", "Keep LISTEN/NOTIFY and migrations working"],
      hints: [
        "Current peak demand is 40 × 20 + 4 × 10 = 840 connections against 200. Raising max_connections to 1000 is not the answer for a 16-core server.",
        "Put PgBouncer in transaction mode in front of the API so server connections stay fixed (e.g. 40–50), and give LISTEN consumers and migrations a session-mode pool or a direct connection.",
      ],
      checklist: [
        "Calculates current peak demand (840) and shows why it exceeds max_connections",
        "Targets a server-side active connection count tied to CPU cores (roughly 30–60), not to client count",
        "Introduces PgBouncer (or a managed proxy) in transaction mode for the API, with max_client_conn large enough for every replica's pool",
        "Routes LISTEN/NOTIFY workers and migrations through session mode or a direct connection",
        "Uses SET LOCAL / role-level settings and pg_advisory_xact_lock instead of session state in transaction-mode clients",
        "Sets idle_in_transaction_session_timeout and pool acquire timeouts, and leaves headroom for superuser/admin connections",
      ],
      solution: `CURRENT
  API peak:     40 replicas x 20 = 800
  Workers:       4 replicas x 10 =  40
  Total demand: 840  >  max_connections 200  ->  "too many clients"

TARGET SERVER BUDGET (16 vCPU)
  ~40 connections doing work at once is plenty; keep max_connections = 200
  for headroom and do not raise it.

  pgbouncer (transaction mode) -> API          default_pool_size = 40
  pgbouncer (session mode)     -> LISTEN workers + migrations   pool_size = 15
  direct                        -> admin/monitoring/superuser   ~10
  reserved (superuser_reserved_connections = 3, reserved_connections = 5)
  Server total at worst: 40 + 15 + 10 + 8 = 73  (well below 200)

APPLICATION
  API pg.Pool max = 20 per replica, pointed at pgbouncer:6432 (transaction pool)
    -> 40 x 20 = 800 client connections, PgBouncer max_client_conn = 2000
  Workers pg.Pool max = 5, pointed at the session pool for LISTEN
  connectionTimeoutMillis = 2000, idleTimeoutMillis = 30000

PGBOUNCER (1.21+)
  [databases]
  shop     = host=db port=5432 dbname=shop pool_mode=transaction pool_size=40
  shop_sess = host=db port=5432 dbname=shop pool_mode=session    pool_size=15
  [pgbouncer]
  max_client_conn = 2000
  max_prepared_statements = 200
  reserve_pool_size = 5
  query_wait_timeout = 30

POSTGRESQL
  max_connections = 200
  idle_in_transaction_session_timeout = '60s'
  ALTER ROLE api SET statement_timeout = '5s';   -- instead of session SET

CODE RULES FOR TRANSACTION MODE
  SET LOCAL inside transactions, pg_advisory_xact_lock, no temp tables across transactions.

VERIFY
  Load test at 40 replicas; watch SHOW POOLS (cl_waiting, maxwait) and p99 latency;
  try default_pool_size 30 vs 50 and keep the one with the better p99.`,
      explanation: "The fix is to decouple client connections from server connections. Client demand scales with replicas, server capacity scales with CPU cores, so a pooler absorbs the difference and queues briefly instead of rejecting. Session-dependent clients keep a separate session-mode pool. Raising max_connections to fit 840 clients would only move the failure from connection errors to CPU and memory exhaustion.",
    },
  ],

  quiz: [
    {
      id: "q-pool-process",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does PostgreSQL create on the server for each new client connection?",
      options: ["A thread inside the postmaster", "A separate backend process forked by the postmaster", "Nothing until the first query arrives", "A new database cluster"],
      answer: 1,
      explanation: "PostgreSQL uses a process-per-connection model: the postmaster forks a dedicated backend for every connection. That is why connections are relatively expensive and why pooling matters.",
    },
    {
      id: "q-pool-transaction-query",
      format: "boolean",
      category: "bug",
      difficulty: "medium",
      prompt: "With node-postgres, `await pool.query('BEGIN'); await pool.query('UPDATE …'); await pool.query('COMMIT');` runs the UPDATE inside a transaction.",
      answer: false,
      explanation: "Each `pool.query()` may run on a different pooled connection, so BEGIN, UPDATE and COMMIT can land on three connections. Use `const client = await pool.connect()` and run all three on that client, releasing it in `finally`.",
    },
    {
      id: "q-pool-mode",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A service uses `LISTEN orders_changed` to receive notifications. Which PgBouncer pool_mode keeps it working?",
      options: ["statement", "transaction", "session", "Any mode works"],
      answer: 2,
      explanation: "LISTEN registers on the server connection for the rest of the session. Only session mode guarantees that the client keeps the same server connection.",
      optionNotes: ["The connection is returned after each statement, so notifications go to whichever client gets it next (or nobody).", "Between transactions the client may get a different server connection, losing the LISTEN registration.", null, "Only session mode keeps session state."],
    },
    {
      id: "q-pool-budget",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "8 app instances each use a pool with `max: 25`. How many server connections can they open in total if no external pooler is used? (number)",
      accepted: ["200"],
      explanation: "Without a pooler every app-side connection is a real server connection: 8 × 25 = 200, twice the default `max_connections` of 100, before admin and migration connections are counted.",
    },
    {
      id: "q-pool-transaction-safe",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which of these are safe to use through PgBouncer in transaction mode? (Select all that apply)",
      options: ["SET LOCAL inside a transaction", "Session-level SET statement_timeout", "pg_advisory_xact_lock", "LISTEN", "Role-level defaults with ALTER ROLE … SET"],
      answers: [0, 2, 4],
      explanation: "Anything scoped to a single transaction (SET LOCAL, transaction advisory locks) or applied by the server on every connection for that role (ALTER ROLE … SET) is safe. Session-level SET and LISTEN depend on keeping the same server connection.",
    },
    {
      id: "q-pool-idle-tx",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "pg_stat_activity shows dozens of sessions in state `idle in transaction` for minutes. What is the most likely cause?",
      options: ["The pool is too small", "Application code opens a transaction and then waits on something slow or forgets to commit/release", "autovacuum is running", "max_connections is too high"],
      answer: 1,
      explanation: "`idle in transaction` means BEGIN was issued and the server is waiting for the client's next command. Typical causes are HTTP calls inside transactions and leaked clients. Set `idle_in_transaction_session_timeout` as a safety net.",
    },
  ],

  recap: [
    "PostgreSQL forks a process per connection, so connections are costly and active ones should be few.",
    "Application pools reuse connections; transactions must stay on one client, released in `finally`.",
    "The database sees the sum of all pools: budget instances × pool size against max_connections.",
    "PgBouncer multiplexes many clients onto few server connections; transaction mode is the usual choice but breaks session state.",
    "Watch `idle in transaction`, `cl_waiting` and acquire timeouts; fix holders of connections before growing pools.",
  ],

  flashcards: [
    { id: "fc-pool-why", kind: "concept", front: "Why are PostgreSQL connections expensive?", back: "Process per connection: fork + TLS + auth on connect, per-backend memory, and contention when many backends are active." },
    { id: "fc-pool-modes", kind: "definition", front: "PgBouncer pool modes", back: "session (server conn per client session), transaction (per transaction, most common), statement (per statement, no multi-statement transactions)." },
    { id: "fc-pool-release", kind: "syntax", front: "node-postgres transaction skeleton", back: "`const c = await pool.connect(); try { BEGIN … COMMIT } catch { ROLLBACK; throw } finally { c.release() }`" },
    { id: "fc-pool-idle-tx", kind: "mistake", front: "What does `idle in transaction` indicate?", back: "A session that issued BEGIN and is waiting on the app: it holds locks and blocks VACUUM. Usually slow external calls inside a transaction or a leak." },
    { id: "fc-pool-budget", kind: "interview", front: "How do you size pools across replicas?", back: "instances × pool max + admin ≤ max_connections − reserved; target active connections near a few × CPU cores; use a pooler when clients are elastic." },
  ],

  references: [
    { label: "PostgreSQL: Connections and Authentication settings", url: "https://www.postgresql.org/docs/current/runtime-config-connection.html" },
    { label: "PostgreSQL: pg_stat_activity", url: "https://www.postgresql.org/docs/current/monitoring-stats.html#MONITORING-PG-STAT-ACTIVITY-VIEW" },
    { label: "PgBouncer configuration", url: "https://www.pgbouncer.org/config.html" },
    { label: "node-postgres: Pooling", url: "https://node-postgres.com/features/pooling" },
  ],
};

export default connectionPooling;
