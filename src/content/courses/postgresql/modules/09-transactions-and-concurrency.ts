import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Transactions and ACID                                             */
/* -------------------------------------------------------------------------- */

const transactionsAndAcid: Lesson = {
  slug: "transactions-and-acid",
  title: "Transactions and ACID: All or Nothing",
  level: "advanced",
  minutes: 40,
  summary: "Group statements into atomic units with BEGIN, COMMIT, ROLLBACK and SAVEPOINT, and see how PostgreSQL delivers atomicity, consistency, isolation and durability.",
  objectives: [
    "Use BEGIN, COMMIT, ROLLBACK and SAVEPOINT to control transaction boundaries",
    "Explain each ACID property and the PostgreSQL mechanism behind it",
    "Explain why an error aborts the whole transaction and how savepoints recover",
    "Use deferrable constraints and understand the synchronous_commit trade-off",
  ],
  keyConcepts: ["Transaction", "Autocommit", "Atomicity", "Consistency", "Isolation", "Durability", "WAL", "Commit log (CLOG)", "SAVEPOINT", "Aborted transaction state", "Deferrable constraints", "synchronous_commit"],

  what: `A **transaction** is a sequence of SQL statements that the database treats as **one indivisible unit of work**: either every change becomes permanent (\`COMMIT\`) or none does (\`ROLLBACK\`).

\`\`\`sql
BEGIN;
UPDATE accounts SET balance = balance - 30 WHERE id = 1;
UPDATE accounts SET balance = balance + 30 WHERE id = 2;
COMMIT;
\`\`\`

The guarantees a transaction gives are summarised by **ACID**: **A**tomicity (all or nothing), **C**onsistency (constraints hold before and after), **I**solation (concurrent transactions do not see each other's half-done work) and **D**urability (once committed, it survives a crash).

PostgreSQL runs every statement in a transaction. Without an explicit \`BEGIN\`, each statement is its own transaction that commits automatically (**autocommit**).`,

  why: `Business operations rarely consist of a single row change. Transferring money debits one account and credits another; placing an order inserts the order, inserts its items and decrements stock. If the process crashes, the network drops or a constraint fails halfway through, a database without transactions would be left with money that vanished or stock that was decremented for an order that does not exist.

Transactions move that failure handling into the database: application code does not need to write compensation logic for every partial failure. They also isolate concurrent users, so a report never reads an order whose items are only half inserted. Getting transaction boundaries right is one of the most important correctness decisions in any backend.`,

  how: `PostgreSQL implements each ACID property with a specific mechanism:

1. **Atomicity: transaction IDs and the commit log.** Every writing transaction gets a transaction ID (xid). Each new row version is stamped with the xid that created it. Rows are never overwritten in place; commit or abort is recorded as a status bit for that xid in the **commit log** (\`pg_xact\`, historically CLOG). Rolling back is therefore instant: the xid is marked aborted and its row versions simply become invisible.
2. **Consistency: constraints.** NOT NULL, CHECK, UNIQUE, foreign keys and triggers are checked at statement end (or at commit for deferred constraints). A violation raises an error and the transaction cannot commit.
3. **Isolation: MVCC snapshots and locks.** Each statement (or transaction, depending on the isolation level) reads from a snapshot of committed data; writers lock the rows they change. Covered in the next two lessons.
4. **Durability: the write-ahead log.** Before \`COMMIT\` returns, a commit record is written to the **WAL** and flushed to disk with \`fsync\`. Data pages themselves can be written later; after a crash, PostgreSQL replays the WAL from the last checkpoint.

When a statement inside a transaction fails, the transaction enters an **aborted** state: every further statement is rejected until \`ROLLBACK\` (or \`ROLLBACK TO SAVEPOINT\`).`,

  subtopics: [
    {
      title: "BEGIN, COMMIT, ROLLBACK and autocommit",
      body: `\`BEGIN\` (or \`START TRANSACTION\`) opens a transaction block; \`COMMIT\` makes its changes permanent and visible to others; \`ROLLBACK\` discards them. Outside a block, PostgreSQL wraps every statement in its own transaction: a single \`UPDATE\` that changes 1,000 rows is still atomic.

Client libraries often add their own layer: \`psql\` has \`\\set AUTOCOMMIT off\`, and drivers/ORMs expose \`transaction()\` helpers. With a connection pool you **must** run all statements of a transaction on the same connection; \`BEGIN\` on one pooled connection and \`COMMIT\` on another does nothing useful.

> [!NOTE]
> The playground runs your whole script in one call, and PostgreSQL treats a multi-statement call as one implicit transaction unless you use explicit \`BEGIN\`/\`COMMIT\`. An error anywhere stops the script.`,
      code: {
        language: "sql",
        runnable: true,
        code: `BEGIN;
UPDATE products SET stock = stock - 1 WHERE id = 4;
INSERT INTO orders (id, customer_id, status, ordered_at)
VALUES (21, 11, 'pending', '2024-10-01');
ROLLBACK;   -- neither change happened

SELECT (SELECT stock FROM products WHERE id = 4) AS mouse_stock,      -- still 150
       (SELECT count(*) FROM orders WHERE id = 21) AS order_21_exists; -- 0`,
      },
    },
    {
      title: "The four ACID properties in PostgreSQL",
      body: `| Property | Guarantee | Mechanism in PostgreSQL |
|---|---|---|
| Atomicity | All changes or none | xid stamped on row versions + commit status in \`pg_xact\` |
| Consistency | Every committed state satisfies constraints | Constraint checks, triggers, deferred checks at COMMIT |
| Isolation | Concurrent transactions behave as specified by the isolation level | MVCC snapshots, row locks, predicate locks (SERIALIZABLE) |
| Durability | Committed data survives crashes | WAL flushed with fsync at commit, crash recovery replay |

"Consistency" in ACID means *the database's rules hold*; it is not the same word as consistency in the CAP theorem (all replicas returning the same data).`,
    },
    {
      title: "Errors abort the transaction; savepoints recover",
      body: `After any error inside a block, PostgreSQL refuses further work:

\`\`\`text
ERROR:  current transaction is aborted, commands ignored until end of transaction block
\`\`\`

This is deliberate: the database cannot know which of your earlier statements still make sense. A **savepoint** marks a point you can return to without losing the whole transaction:

\`\`\`sql
SAVEPOINT before_optional_step;
-- ... something that may fail ...
ROLLBACK TO SAVEPOINT before_optional_step;  -- undo only this part
RELEASE SAVEPOINT before_optional_step;      -- forget the marker
\`\`\`

Internally a savepoint starts a **subtransaction** with its own xid. Some drivers (e.g. JDBC's autosave, psql's \`ON_ERROR_ROLLBACK\`) issue a savepoint before every statement; heavy subtransaction use has a performance cost (overflowing the per-backend subtransaction cache of 64 entries slows down snapshot checks).`,
    },
    {
      title: "Deferrable constraints",
      body: `By default constraints are checked at the end of each statement. Some valid end states cannot be reached one statement at a time: two rows that reference each other (a team and its captain), or swapping two unique values. Declare such constraints \`DEFERRABLE\` and defer them inside the transaction:

\`\`\`sql
ALTER TABLE teams ADD FOREIGN KEY (captain_id) REFERENCES players(id)
  DEFERRABLE INITIALLY IMMEDIATE;
BEGIN;
SET CONSTRAINTS ALL DEFERRED;   -- check at COMMIT instead
...
COMMIT;                         -- a violation here rolls everything back
\`\`\`

Only UNIQUE, PRIMARY KEY, foreign key and EXCLUDE constraints can be deferrable; NOT NULL and CHECK constraints are always immediate.`,
    },
    {
      title: "Durability and synchronous_commit",
      body: `With the default \`synchronous_commit = on\`, COMMIT waits until the WAL record is flushed to durable storage (and, with synchronous replication configured, acknowledged by a standby). Setting \`synchronous_commit = off\` for a session or transaction lets COMMIT return before the flush: much faster for many tiny transactions, at the risk of losing the last few hundred milliseconds of commits (up to 3 × \`wal_writer_delay\`) after an OS crash. The database never becomes corrupted; only recent commits may be lost.

\`\`\`sql
SET LOCAL synchronous_commit = off;  -- acceptable for, e.g., analytics events
\`\`\`

Never set \`fsync = off\` in production: that risks real corruption.`,
    },
  ],

  syntax: {
    body: "Transaction control statements:",
    code: {
      language: "sql",
      code: `BEGIN [ISOLATION LEVEL { READ COMMITTED | REPEATABLE READ | SERIALIZABLE }]
      [READ ONLY | READ WRITE];
SAVEPOINT name;
ROLLBACK TO [SAVEPOINT] name;
RELEASE [SAVEPOINT] name;
SET CONSTRAINTS { ALL | name, ... } { DEFERRED | IMMEDIATE };
SET LOCAL setting = value;    -- lasts until the end of the transaction
COMMIT;      -- or END
ROLLBACK;    -- or ABORT`,
    },
  },

  examples: [
    {
      id: "transfer",
      title: "A money transfer",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE accounts (
  id      integer PRIMARY KEY,
  owner   text NOT NULL,
  balance numeric(12,2) NOT NULL CHECK (balance >= 0)
);
INSERT INTO accounts VALUES (1, 'Ava', 100), (2, 'Ben', 50);

BEGIN;
UPDATE accounts SET balance = balance - 30 WHERE id = 1;
UPDATE accounts SET balance = balance + 30 WHERE id = 2;
COMMIT;

SELECT id, owner, balance FROM accounts ORDER BY id;`,
      explanation: "Both updates commit together: Ava ends with 70 and Ben with 80. Another session would never observe the intermediate state where 30 had left Ava's account but not yet arrived in Ben's, and a crash between the two updates would roll both back.",
    },
    {
      id: "atomic-failure",
      title: "A failed step undoes the earlier one",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE accounts (
  id integer PRIMARY KEY, owner text NOT NULL,
  balance numeric(12,2) NOT NULL CHECK (balance >= 0)
);
INSERT INTO accounts VALUES (1, 'Ava', 100), (2, 'Ben', 50);

-- Transfer 200 from Ava (who only has 100). The credit runs first and succeeds,
-- then the debit violates the CHECK. The block's subtransaction is rolled back.
DO $$
BEGIN
  UPDATE accounts SET balance = balance + 200 WHERE id = 2;
  UPDATE accounts SET balance = balance - 200 WHERE id = 1;
EXCEPTION WHEN check_violation THEN
  RAISE NOTICE 'transfer rejected: %', SQLERRM;
END $$;

SELECT id, owner, balance FROM accounts ORDER BY id;  -- unchanged: 100 and 50`,
      explanation: "A PL/pgSQL block with an EXCEPTION clause runs inside a subtransaction (an implicit savepoint). When the CHECK constraint fails, everything since the block started, including Ben's successful credit, is rolled back and the handler runs. Atomicity means you never have to undo the credit by hand.",
    },
    {
      id: "savepoint",
      title: "Partial rollback with a savepoint",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `BEGIN;
INSERT INTO orders (id, customer_id, status, ordered_at) VALUES (21, 11, 'pending', '2024-10-01');
INSERT INTO order_items VALUES (21, 12, 1, 37.99);

SAVEPOINT free_gift;
INSERT INTO order_items VALUES (21, 9, 1, 0.00);   -- optional promotion
ROLLBACK TO SAVEPOINT free_gift;                     -- promotion withdrawn

INSERT INTO order_items VALUES (21, 14, 1, 42.00);
COMMIT;

SELECT order_id, product_id, quantity, unit_price
FROM order_items WHERE order_id = 21 ORDER BY product_id;`,
      explanation: "Rolling back to the savepoint discards only the gift line. The order and the other two inserts (before and after the savepoint) commit. In application code, the same pattern lets you attempt an optional step, catch its error, roll back to the savepoint and continue.",
    },
    {
      id: "deferred",
      title: "Deferred constraints for circular references",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE teams (id int PRIMARY KEY, name text NOT NULL, captain_id int NOT NULL);
CREATE TABLE players (
  id int PRIMARY KEY, name text NOT NULL,
  team_id int NOT NULL REFERENCES teams(id) DEFERRABLE INITIALLY IMMEDIATE
);
ALTER TABLE teams ADD FOREIGN KEY (captain_id) REFERENCES players(id)
  DEFERRABLE INITIALLY IMMEDIATE;

BEGIN;
SET CONSTRAINTS ALL DEFERRED;
INSERT INTO teams   VALUES (1, 'Rockets', 10);  -- player 10 does not exist yet
INSERT INTO players VALUES (10, 'Ada', 1);
COMMIT;                                          -- both FKs checked here

SELECT t.name AS team, p.name AS captain
FROM teams t JOIN players p ON p.id = t.captain_id;`,
      explanation: "Each table requires a row in the other, so whichever is inserted first violates an immediate foreign key. Deferring the checks to COMMIT lets the transaction pass through a temporarily inconsistent state; consistency is still guaranteed at the transaction boundary, which is what ACID promises.",
    },
    {
      id: "checkout",
      title: "Real-world: an atomic checkout",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `BEGIN;
-- 1. Reserve stock; the CHECK (stock >= 0) aborts everything if we oversell
UPDATE products SET stock = stock - 2 WHERE id = 8;   -- Espresso Machine, stock 8

-- 2. Create the order and its line, capturing the price at purchase time
INSERT INTO orders (id, customer_id, status, ordered_at)
VALUES (21, 4, 'paid', '2024-10-02');
INSERT INTO order_items (order_id, product_id, quantity, unit_price)
SELECT 21, id, 2, price FROM products WHERE id = 8;
COMMIT;

SELECT p.stock, o.status, oi.quantity, oi.unit_price
FROM products p
JOIN order_items oi ON oi.product_id = p.id AND oi.order_id = 21
JOIN orders o ON o.id = oi.order_id;`,
      explanation: "Stock reservation, order creation and line creation succeed or fail together. If the quantity exceeded stock, the CHECK constraint would abort the transaction and no order would exist. Production code wraps this in a driver transaction and retries on serialization or deadlock errors (next lessons).",
    },
  ],

  visualization: {
    id: "db-transactions",
    caption: "Step through two transactions: watch which changes are visible to the other session before and after COMMIT, and what ROLLBACK discards. Notice that uncommitted work is never visible outside its own transaction.",
  },

  internals: `### Commit and abort are just status bits

A transaction gets an xid only when it first writes (read-only transactions use a cheap *virtual* xid). Every row version it creates has \`xmin = xid\`; every version it deletes or updates gets \`xmax = xid\`. At COMMIT PostgreSQL:

1. Writes a commit WAL record and, with \`synchronous_commit = on\`, flushes WAL up to that record (*group commit* batches concurrent flushes).
2. Sets the xid's status to *committed* in \`pg_xact\` (2 bits per transaction).
3. Releases locks and removes the xid from the shared list of running transactions (the *ProcArray*), making its effects visible to new snapshots.

ROLLBACK only marks the xid *aborted*. The dead row versions stay in the table until VACUUM removes them, which is why a huge aborted bulk load still leaves bloat.

### Hint bits

Looking up \`pg_xact\` for every row would be slow, so the first reader that learns a row's inserter committed sets a **hint bit** in the tuple header. That is why the first SELECT after a bulk load can write to disk.

### WAL and crash recovery

Changes are first appended to the WAL (16 MB segment files in \`pg_wal\`). Dirty data pages are flushed later by the background writer and at **checkpoints**. After a crash, recovery replays WAL from the last checkpoint's redo point; transactions without a commit record are treated as aborted.`,

  mistakes: [
    {
      title: "Running related writes in autocommit mode",
      explanation: "Without BEGIN, each statement commits on its own. A crash or error between the debit and the credit leaves money missing.",
      wrong: { language: "sql", code: `UPDATE accounts SET balance = balance - 30 WHERE id = 1;\n-- process crashes here\nUPDATE accounts SET balance = balance + 30 WHERE id = 2;` },
      right: { language: "sql", code: `BEGIN;\nUPDATE accounts SET balance = balance - 30 WHERE id = 1;\nUPDATE accounts SET balance = balance + 30 WHERE id = 2;\nCOMMIT;` },
    },
    {
      title: "Continuing after an error inside a transaction",
      explanation: "After an error, every statement fails with 'current transaction is aborted' until ROLLBACK. Code that catches the exception and keeps using the connection will fail repeatedly; roll back (or use a savepoint) first.",
      wrong: { language: "javascript", code: "await client.query(\"BEGIN\");\ntry { await client.query(insertA); } catch { /* ignore */ }\nawait client.query(insertB); // ERROR: current transaction is aborted" },
      right: { language: "javascript", code: "await client.query(\"BEGIN\");\nawait client.query(\"SAVEPOINT a\");\ntry { await client.query(insertA); }\ncatch { await client.query(\"ROLLBACK TO SAVEPOINT a\"); }\nawait client.query(insertB);\nawait client.query(\"COMMIT\");" },
    },
    {
      title: "Long-running transactions",
      explanation: "A transaction left open (e.g. 'idle in transaction' while the app calls an external API) holds locks and prevents VACUUM from removing dead rows anywhere in the database. Keep transactions short, never wait on user input or network calls inside them, and set `idle_in_transaction_session_timeout`.",
    },
    {
      title: "Splitting a transaction across pooled connections",
      explanation: "Each `pool.query()` call may use a different connection, so `pool.query('BEGIN')` followed by `pool.query('UPDATE …')` does not run the update in that transaction. Check out one client (`const c = await pool.connect()`) and use it for the whole transaction.",
    },
  ],

  bestPractices: [
    "Wrap every multi-statement business operation in one explicit transaction.",
    "Keep transactions short: do slow work (HTTP calls, file uploads) before BEGIN or after COMMIT.",
    "Always end a transaction with COMMIT or ROLLBACK, including in error paths (use try/finally).",
    "Let constraints enforce invariants so a violation aborts the transaction automatically.",
    "Use savepoints for optional steps, not as a substitute for validating input.",
    "Set `idle_in_transaction_session_timeout` to kill sessions that forget to commit.",
  ],

  interview: [
    {
      question: "Explain ACID and how PostgreSQL implements each property.",
      answer: "Atomicity: row versions are stamped with the transaction id and the commit/abort status lives in pg_xact, so abort simply makes the versions invisible. Consistency: constraints and triggers are checked per statement or at commit (deferred). Isolation: MVCC snapshots plus row locks, and predicate locks for SERIALIZABLE. Durability: the commit record is written to the WAL and fsynced before COMMIT returns; crash recovery replays WAL.",
      level: "intermediate",
    },
    {
      question: "What happens in PostgreSQL when a statement fails inside a transaction?",
      answer: "The transaction enters the aborted state: all subsequent statements fail with 'current transaction is aborted, commands ignored until end of transaction block' until ROLLBACK. If a savepoint was set before the failing statement, ROLLBACK TO SAVEPOINT restores a usable state and the transaction can continue.",
      level: "intermediate",
    },
    {
      question: "Why is ROLLBACK cheap in PostgreSQL while some databases need undo logs?",
      answer: "PostgreSQL never overwrites rows in place: updates create new row versions and old ones remain. Rolling back only flips the transaction's status to aborted in the commit log; readers then ignore its versions. The cost is paid later by VACUUM, which removes the dead versions.",
      level: "advanced",
    },
    {
      question: "When would you use synchronous_commit = off?",
      answer: "For high-volume, low-value writes (metrics, logs, analytics events) where losing the last fraction of a second of commits after an OS crash is acceptable. It removes the fsync wait from COMMIT but never causes corruption. It can be set per transaction with SET LOCAL, so critical transactions keep full durability.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "transfer-ex",
      title: "Transfer money atomically",
      difficulty: "easy",
      language: "sql",
      prompt: "The starter creates `accounts` with Ava (id 1, balance 100) and Ben (id 2, balance 50). Inside one explicit transaction, transfer **30** from Ava to Ben, commit, then return `id`, `owner` and `balance` for both accounts ordered by id.",
      requirements: ["Use BEGIN and COMMIT", "Two UPDATE statements", "Final SELECT of id, owner, balance ordered by id"],
      starter: `CREATE TABLE accounts (
  id      integer PRIMARY KEY,
  owner   text NOT NULL,
  balance numeric(12,2) NOT NULL CHECK (balance >= 0)
);
INSERT INTO accounts VALUES (1, 'Ava', 100), (2, 'Ben', 50);

-- your transaction here

SELECT id, owner, balance FROM accounts ORDER BY id;
`,
      hints: [
        "Start with `BEGIN;` and end with `COMMIT;`.",
        "`UPDATE accounts SET balance = balance - 30 WHERE id = 1;` then the matching credit for id 2.",
      ],
      tests: [
        { description: "Ava has 70 and Ben has 80", expected: [{ id: 1, owner: "Ava", balance: 70 }, { id: 2, owner: "Ben", balance: 80 }] },
        { description: "ordered by id", orderMatters: true, expected: [{ id: 1, owner: "Ava", balance: 70 }, { id: 2, owner: "Ben", balance: 80 }] },
      ],
      solution: `CREATE TABLE accounts (
  id      integer PRIMARY KEY,
  owner   text NOT NULL,
  balance numeric(12,2) NOT NULL CHECK (balance >= 0)
);
INSERT INTO accounts VALUES (1, 'Ava', 100), (2, 'Ben', 50);

BEGIN;
UPDATE accounts SET balance = balance - 30 WHERE id = 1;
UPDATE accounts SET balance = balance + 30 WHERE id = 2;
COMMIT;

SELECT id, owner, balance FROM accounts ORDER BY id;`,
      explanation: "The two updates form one unit: no other session can observe a state where the money has left Ava but not reached Ben, and a crash between them would roll both back. Total money (150) is preserved.",
    },
    {
      kind: "code",
      id: "savepoint-ex",
      title: "Undo only the optional step",
      difficulty: "medium",
      language: "sql",
      prompt: "In one transaction: create order **21** for customer 11 (status `'pending'`, ordered_at `'2024-10-01'`), add one *Clean Code* line (product 12, quantity 1, unit_price 37.99), then set a savepoint and add a free *Chef Knife* line (product 9, quantity 1, unit_price 0). The promotion is withdrawn: roll back to the savepoint, add a *Pragmatic Programmer* line (product 14, quantity 1, unit_price 42.00) and commit. Finally return `order_id`, `product_id`, `quantity`, `unit_price` for order 21 ordered by product_id.",
      requirements: ["One BEGIN … COMMIT block", "Use SAVEPOINT and ROLLBACK TO SAVEPOINT", "The knife line must not be in the result"],
      starter: `BEGIN;
INSERT INTO orders (id, customer_id, status, ordered_at) VALUES (21, 11, 'pending', '2024-10-01');
INSERT INTO order_items VALUES (21, 12, 1, 37.99);
INSERT INTO order_items VALUES (21, 9, 1, 0.00);
INSERT INTO order_items VALUES (21, 14, 1, 42.00);
COMMIT;

SELECT order_id, product_id, quantity, unit_price
FROM order_items WHERE order_id = 21 ORDER BY product_id;
`,
      hints: [
        "Put `SAVEPOINT promo;` immediately before the knife insert.",
        "After it, `ROLLBACK TO SAVEPOINT promo;` undoes only what happened since the savepoint.",
      ],
      tests: [
        {
          description: "two lines: Clean Code and The Pragmatic Programmer",
          expected: [
            { order_id: 21, product_id: 12, quantity: 1, unit_price: 37.99 },
            { order_id: 21, product_id: 14, quantity: 1, unit_price: 42 },
          ],
        },
        {
          description: "ordered by product_id",
          orderMatters: true,
          expected: [
            { order_id: 21, product_id: 12, quantity: 1, unit_price: 37.99 },
            { order_id: 21, product_id: 14, quantity: 1, unit_price: 42 },
          ],
        },
      ],
      solution: `BEGIN;
INSERT INTO orders (id, customer_id, status, ordered_at) VALUES (21, 11, 'pending', '2024-10-01');
INSERT INTO order_items VALUES (21, 12, 1, 37.99);
SAVEPOINT promo;
INSERT INTO order_items VALUES (21, 9, 1, 0.00);
ROLLBACK TO SAVEPOINT promo;
INSERT INTO order_items VALUES (21, 14, 1, 42.00);
COMMIT;

SELECT order_id, product_id, quantity, unit_price
FROM order_items WHERE order_id = 21 ORDER BY product_id;`,
      explanation: "The savepoint starts a subtransaction. Rolling back to it aborts only that subtransaction (the knife line), while the order and the other lines remain part of the outer transaction and commit together.",
    },
    {
      kind: "code",
      id: "deferred-ex",
      title: "Insert mutually dependent rows",
      difficulty: "hard",
      language: "sql",
      prompt: "The starter creates `teams` and `players` that reference each other through **deferrable** foreign keys, then tries to insert team 1 *Rockets* (captain 10) and player 10 *Ada* (team 1), which fails. Make the inserts succeed by deferring the constraint checks to commit time. Return `team` and `captain` names.",
      requirements: ["Keep both foreign keys", "Use a transaction with SET CONSTRAINTS ALL DEFERRED", "Final SELECT returns team and captain"],
      starter: `CREATE TABLE teams (id int PRIMARY KEY, name text NOT NULL, captain_id int NOT NULL);
CREATE TABLE players (
  id int PRIMARY KEY, name text NOT NULL,
  team_id int NOT NULL REFERENCES teams(id) DEFERRABLE INITIALLY IMMEDIATE
);
ALTER TABLE teams ADD FOREIGN KEY (captain_id) REFERENCES players(id)
  DEFERRABLE INITIALLY IMMEDIATE;

INSERT INTO teams   VALUES (1, 'Rockets', 10);   -- fails: player 10 missing
INSERT INTO players VALUES (10, 'Ada', 1);

SELECT t.name AS team, p.name AS captain
FROM teams t JOIN players p ON p.id = t.captain_id;
`,
      hints: [
        "Whichever row you insert first violates an immediate check, so reordering cannot help.",
        "Wrap the two inserts in `BEGIN; SET CONSTRAINTS ALL DEFERRED; … COMMIT;`.",
      ],
      tests: [
        { description: "Rockets captained by Ada", expected: [{ team: "Rockets", captain: "Ada" }] },
        { description: "exactly one row", orderMatters: true, expected: [{ team: "Rockets", captain: "Ada" }] },
      ],
      solution: `CREATE TABLE teams (id int PRIMARY KEY, name text NOT NULL, captain_id int NOT NULL);
CREATE TABLE players (
  id int PRIMARY KEY, name text NOT NULL,
  team_id int NOT NULL REFERENCES teams(id) DEFERRABLE INITIALLY IMMEDIATE
);
ALTER TABLE teams ADD FOREIGN KEY (captain_id) REFERENCES players(id)
  DEFERRABLE INITIALLY IMMEDIATE;

BEGIN;
SET CONSTRAINTS ALL DEFERRED;
INSERT INTO teams   VALUES (1, 'Rockets', 10);
INSERT INTO players VALUES (10, 'Ada', 1);
COMMIT;

SELECT t.name AS team, p.name AS captain
FROM teams t JOIN players p ON p.id = t.captain_id;`,
      explanation: "Deferred constraints are checked at COMMIT, when both rows exist. The database still guarantees consistency at the transaction boundary; it only tolerates the intermediate state inside the transaction. The constraints had to be declared DEFERRABLE for SET CONSTRAINTS to have any effect.",
    },
    {
      kind: "self-check",
      id: "acid-mapping",
      title: "Map failures to ACID properties",
      difficulty: "medium",
      language: "text",
      prompt: `For each incident, name the ACID property that protects against it and the PostgreSQL mechanism responsible:

1. The server loses power right after the app received "COMMIT OK".
2. An order insert succeeds but inserting its items fails on a foreign key.
3. A report sums balances while a transfer is half done.
4. A bug tries to set a product's stock to -5.`,
      requirements: ["Name one property per incident", "Name the mechanism"],
      hints: ["Which property is about surviving crashes?", "Which mechanism decides what another session can see?"],
      checklist: [
        "1 → Durability: commit record flushed to the WAL; replayed on recovery",
        "2 → Atomicity: the error aborts the transaction; the order's xid is marked aborted in pg_xact",
        "3 → Isolation: MVCC snapshot shows only committed data",
        "4 → Consistency: CHECK (stock >= 0) rejects the statement",
      ],
      solution: "1 Durability (WAL + fsync at commit, crash recovery). 2 Atomicity (abort marks the whole transaction's row versions invisible). 3 Isolation (MVCC snapshots: uncommitted changes are invisible to the report). 4 Consistency (CHECK constraint).",
      explanation: "Each ACID letter corresponds to a concrete mechanism. Knowing which one is responsible tells you where to look when something goes wrong, e.g. durability problems point to fsync, synchronous_commit or storage settings.",
    },
  ],

  quiz: [
    {
      id: "q-autocommit",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Outside an explicit BEGIN block, a single UPDATE that modifies 1,000 rows can leave 500 of them updated if it fails halfway.",
      answer: false,
      explanation: "Every statement runs in a transaction; in autocommit mode the statement is its own transaction and is atomic.",
    },
    {
      id: "q-aborted",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Inside a transaction, an INSERT fails with a unique violation. What happens to the next SELECT in the same transaction?",
      options: ["It runs normally", "It fails: current transaction is aborted", "It sees the failed row", "PostgreSQL automatically rolls back and starts a new transaction"],
      answer: 1,
      explanation: "After an error the transaction is in the aborted state until ROLLBACK or ROLLBACK TO SAVEPOINT.",
    },
    {
      id: "q-durability",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What must be on durable storage before COMMIT returns (with default settings)?",
      options: ["All modified data pages", "The WAL up to the transaction's commit record", "A full checkpoint", "A backup"],
      answer: 1,
      explanation: "Only the WAL needs to be flushed. Data pages are written later; recovery replays WAL to reconstruct them.",
    },
    {
      id: "q-deferrable",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which constraint types can be declared DEFERRABLE in PostgreSQL? (Select all that apply)",
      options: ["FOREIGN KEY", "UNIQUE", "CHECK", "NOT NULL"],
      answers: [0, 1],
      explanation: "UNIQUE, PRIMARY KEY, FOREIGN KEY and EXCLUDE constraints can be deferrable. CHECK and NOT NULL are always checked immediately.",
    },
    {
      id: "q-savepoint-kw",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete: `ROLLBACK TO ____ before_gift;`",
      accepted: ["SAVEPOINT"],
      explanation: "`ROLLBACK TO SAVEPOINT name` undoes work since the savepoint without ending the transaction (the keyword SAVEPOINT is optional).",
    },
  ],

  recap: [
    "A transaction is all-or-nothing; without BEGIN each statement is its own transaction.",
    "Atomicity: xid stamps + commit status in pg_xact. Durability: WAL flushed at COMMIT.",
    "Consistency: constraints checked per statement or at commit when deferred.",
    "Any error aborts the transaction; ROLLBACK or ROLLBACK TO SAVEPOINT to recover.",
    "Keep transactions short and on a single connection.",
  ],

  flashcards: [
    { id: "fc-acid", kind: "definition", front: "ACID", back: "Atomicity, Consistency, Isolation, Durability." },
    { id: "fc-wal", kind: "concept", front: "What makes a commit durable in PostgreSQL?", back: "The commit record is written to the WAL and flushed (fsync) before COMMIT returns." },
    { id: "fc-aborted", kind: "mistake", front: "'current transaction is aborted' means…", back: "An earlier statement in the transaction failed. Issue ROLLBACK (or ROLLBACK TO SAVEPOINT) before doing anything else." },
    { id: "fc-defer", kind: "syntax", front: "Check deferrable constraints at commit", back: "`BEGIN; SET CONSTRAINTS ALL DEFERRED; … COMMIT;`" },
  ],

  references: [
    { label: "PostgreSQL docs: Transactions tutorial", url: "https://www.postgresql.org/docs/current/tutorial-transactions.html" },
    { label: "PostgreSQL docs: Write-Ahead Logging", url: "https://www.postgresql.org/docs/current/wal-intro.html" },
    { label: "PostgreSQL docs: SET CONSTRAINTS", url: "https://www.postgresql.org/docs/current/sql-set-constraints.html" },
    { label: "PostgreSQL docs: Asynchronous Commit", url: "https://www.postgresql.org/docs/current/wal-async-commit.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Isolation levels and MVCC                                         */
/* -------------------------------------------------------------------------- */

const isolationAndMvcc: Lesson = {
  slug: "isolation-levels-and-mvcc",
  title: "Isolation Levels and MVCC",
  level: "advanced",
  minutes: 50,
  summary: "Understand concurrency anomalies, what READ COMMITTED, REPEATABLE READ and SERIALIZABLE guarantee in PostgreSQL, and the multiversion concurrency control machinery (xmin, xmax, snapshots, VACUUM) behind them.",
  objectives: [
    "Describe dirty reads, non-repeatable reads, phantoms, lost updates and write skew",
    "Choose an isolation level and handle serialization failures with retries",
    "Explain MVCC row versions, xmin/xmax and snapshot visibility rules",
    "Explain why VACUUM and freezing are required and what goes wrong without them",
  ],
  keyConcepts: ["Isolation level", "Dirty / non-repeatable / phantom read", "Lost update", "Write skew", "READ COMMITTED", "REPEATABLE READ", "SERIALIZABLE (SSI)", "SQLSTATE 40001", "MVCC", "xmin / xmax", "Snapshot", "Dead tuples", "VACUUM", "Freezing / wraparound"],

  what: `**Isolation** controls what a transaction can see of other transactions running at the same time. The SQL standard defines four **isolation levels** by the *anomalies* they forbid. PostgreSQL implements three distinct behaviours:

| Level | Dirty read | Non-repeatable read | Phantom read | Serialization anomaly |
|---|---|---|---|---|
| READ UNCOMMITTED (behaves as RC) | no | possible | possible | possible |
| **READ COMMITTED** (default) | no | possible | possible | possible |
| **REPEATABLE READ** | no | no | no (in PG) | possible |
| **SERIALIZABLE** | no | no | no | no |

PostgreSQL provides these guarantees with **MVCC (multiversion concurrency control)**: an UPDATE does not overwrite a row, it writes a **new version**. Each version records which transaction created it (\`xmin\`) and which deleted or replaced it (\`xmax\`). Each query reads through a **snapshot** that says which transactions' work it may see. Readers never block writers and writers never block readers.`,

  why: `Concurrency bugs are the hardest bugs in backend systems: they pass every test, then corrupt data under production load. Typical examples:

- Two requests read stock = 1 and both sell the last item (**lost update**).
- Two doctors each check "at least one other doctor is on call" and both go off call (**write skew**).
- A report reads the orders table twice and gets different totals (**non-repeatable read**).

Picking the right isolation level, or the right locking pattern, prevents these. Understanding MVCC also explains operational behaviour: why tables bloat, why long transactions are harmful, why VACUUM exists and why a database can shut down to prevent *transaction ID wraparound*.`,

  how: `**Snapshots.** A snapshot records: \`xmin\` (every xid below it had finished when the snapshot was taken), \`xmax\` (every xid at or above it had not started) and \`xip\` (the list of in-progress xids in between). A row version is visible to the snapshot when:

1. Its \`xmin\` transaction **committed** and is visible to the snapshot (below xmax, not in xip), or is the current transaction itself; and
2. Its \`xmax\` is empty, or belongs to a transaction that **aborted** or is **not visible** to the snapshot (still running, or started later).

**When snapshots are taken.**

- **READ COMMITTED:** a new snapshot at the start of **each statement**. Two SELECTs in one transaction can see different data.
- **REPEATABLE READ:** one snapshot at the first statement of the transaction, used throughout. If you try to update a row that a concurrent transaction changed after your snapshot, you get \`ERROR: could not serialize access due to concurrent update\` (SQLSTATE 40001).
- **SERIALIZABLE:** REPEATABLE READ plus **Serializable Snapshot Isolation (SSI)**: PostgreSQL tracks read/write dependencies between concurrent transactions with predicate locks (\`SIReadLock\`) and aborts one transaction if a dangerous cycle could make the outcome non-serializable.

**Writers.** Updating a row locks it. A second writer of the same row waits for the first to finish. In READ COMMITTED, after waiting it re-reads the *latest* committed version and re-checks its WHERE clause (EvalPlanQual); in REPEATABLE READ and SERIALIZABLE it fails with a serialization error instead.`,

  subtopics: [
    {
      title: "The anomalies",
      body: `- **Dirty read:** reading another transaction's uncommitted change. Impossible in PostgreSQL at any level.
- **Non-repeatable read:** reading the same row twice in one transaction and getting different values because someone committed in between.
- **Phantom read:** re-running a query with a WHERE clause returns *new* rows inserted and committed by another transaction.
- **Lost update:** two transactions read a value, both compute a new value from it and write; one write silently overwrites the other. Avoid with \`UPDATE … SET x = x - 1\` (atomic read-modify-write), \`SELECT … FOR UPDATE\`, optimistic version checks or REPEATABLE READ.
- **Write skew:** two transactions read overlapping data, then update *different* rows based on what they read, together breaking an invariant. Only SERIALIZABLE (or explicit locking) prevents it.
- **Serialization anomaly:** any outcome that could not have been produced by running the transactions one after another.`,
    },
    {
      title: "Isolation levels in PostgreSQL",
      body: `Set the level per transaction (it must be the first thing in the transaction):

\`\`\`sql
BEGIN ISOLATION LEVEL REPEATABLE READ;
-- or: BEGIN; SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
\`\`\`

**READ COMMITTED** (default) is right for most short OLTP transactions written with atomic UPDATEs and explicit locks where needed. **REPEATABLE READ** gives a stable view for reports and multi-query reads (pg_dump uses it). **SERIALIZABLE** lets you write transactions as if they ran alone; the price is that some will fail with SQLSTATE \`40001\` and **must be retried by the application**, plus some tracking overhead. Declaring a long read-only report \`SERIALIZABLE READ ONLY DEFERRABLE\` lets it wait for a safe snapshot and then run without any risk of failure.`,
      code: {
        language: "sql",
        runnable: true,
        code: `BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT current_setting('transaction_isolation') AS isolation,
       pg_current_snapshot()::text              AS snapshot,   -- xmin:xmax:xip_list
       (SELECT count(*) FROM orders)            AS orders_seen;
COMMIT;`,
      },
    },
    {
      title: "Retrying serialization failures",
      body: `Under REPEATABLE READ and SERIALIZABLE, PostgreSQL resolves conflicts by aborting a transaction with SQLSTATE **40001** (\`serialization_failure\`); deadlocks produce **40P01**. Both are safe to retry from the beginning of the transaction, because nothing was committed. Wrap transactions in a retry helper:

\`\`\`javascript
async function withRetry(pool, work, attempts = 5) {
  for (let i = 1; ; i++) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK");
      const retryable = err.code === "40001" || err.code === "40P01";
      if (!retryable || i === attempts) throw err;
      await new Promise((r) => setTimeout(r, 2 ** i * 10 + Math.random() * 10));
    } finally {
      client.release();
    }
  }
}
\`\`\`

The transaction body must be re-executed (re-reading data), not just the final statement, and must not have external side effects (sending emails) before COMMIT.`,
    },
    {
      title: "MVCC: xmin, xmax and row versions",
      body: `Every row has hidden **system columns** you can select explicitly: \`xmin\` (inserting xid), \`xmax\` (deleting/locking xid, or 0), \`ctid\` (physical location: page, item). An UPDATE marks the old version's \`xmax\` and inserts a new version with a new \`xmin\` and usually a new \`ctid\`. The old version stays on disk until no snapshot can need it.

A non-zero \`xmax\` does not always mean "deleted": it is also set by row *lockers* (\`SELECT … FOR UPDATE\`, foreign-key checks taking \`FOR KEY SHARE\`) and by transactions that later aborted. Visibility code checks the xmax transaction's status and lock bits to decide.`,
      code: {
        language: "sql",
        runnable: true,
        code: `BEGIN;
SELECT id, stock, ctid::text AS ctid, xmin::text AS xmin FROM products WHERE id = 3;
UPDATE products SET stock = stock - 1 WHERE id = 3;
-- New version: different ctid, xmin = this transaction's id
SELECT id, stock, ctid::text AS ctid, xmin::text AS xmin,
       pg_current_xact_id()::text AS my_xid
FROM products WHERE id = 3;
COMMIT;`,
      },
    },
    {
      title: "VACUUM, HOT updates and wraparound",
      body: `Old versions no longer visible to any snapshot are **dead tuples**. **VACUUM** removes them and records free space for reuse; **autovacuum** runs it automatically based on the number of changed rows. A long-running transaction holds back the "oldest xmin" horizon, so VACUUM cannot remove anything newer: bloat grows everywhere.

**HOT (heap-only tuple) updates:** when an UPDATE changes no indexed column and the new version fits on the same page, PostgreSQL skips creating new index entries and chains the versions within the page. Leaving free space (\`fillfactor\` < 100) and not over-indexing frequently updated columns increases HOT updates.

**Wraparound:** xids are 32-bit and compared modulo 2³², so after ~2 billion transactions old xids would appear to be "in the future". VACUUM **freezes** old rows (marks them visible to everyone) so their xmin no longer matters. If freezing falls too far behind, PostgreSQL warns and eventually refuses new xids until a VACUUM completes. Monitor \`age(datfrozenxid)\`.`,
    },
  ],

  syntax: {
    body: "Isolation and MVCC inspection syntax:",
    code: {
      language: "sql",
      code: `BEGIN ISOLATION LEVEL { READ COMMITTED | REPEATABLE READ | SERIALIZABLE } [READ ONLY] [DEFERRABLE];
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;          -- first statement in the transaction
SET default_transaction_isolation = 'repeatable read';  -- per session/role/database

SELECT xmin, xmax, ctid, * FROM t;       -- hidden system columns
SELECT pg_current_xact_id();             -- this transaction's xid (assigns one)
SELECT pg_current_snapshot();            -- e.g. 745:752:746,749  (xmin:xmax:xip)
SELECT pg_xact_status('745');            -- committed / aborted / in progress
VACUUM (VERBOSE, ANALYZE) orders;        -- not allowed inside a transaction block`,
    },
  },

  examples: [
    {
      id: "read-committed-timeline",
      title: "Non-repeatable read under READ COMMITTED (two sessions)",
      level: "basic",
      language: "sql",
      code: `-- Session A                                   -- Session B
BEGIN;
SELECT stock FROM products WHERE id = 8;  -- 8
                                                BEGIN;
                                                UPDATE products SET stock = 5 WHERE id = 8;
SELECT stock FROM products WHERE id = 8;  -- 8  (B not committed: no dirty read)
                                                COMMIT;
SELECT stock FROM products WHERE id = 8;  -- 5  (new statement, new snapshot)
COMMIT;`,
      explanation: "Session A never sees B's uncommitted value, but because READ COMMITTED takes a fresh snapshot per statement, A's third SELECT sees B's committed change: a non-repeatable read. Under REPEATABLE READ the third SELECT would still return 8. This needs two connections, so it is shown as a timeline; try it with two psql windows.",
    },
    {
      id: "own-changes",
      title: "A transaction sees its own changes immediately",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `BEGIN;
UPDATE products SET price = 41.00 WHERE id = 4;
SELECT id, name, price,
       xmin::text = pg_current_xact_id()::text AS written_by_me
FROM products
WHERE id IN (3, 4, 5)
ORDER BY id;
COMMIT;`,
      explanation: "The visibility rules treat the current transaction's own xid as visible, so the new price shows immediately inside the transaction. Only product 4's visible version has `xmin` equal to this transaction's id; the others were created by the seed transaction. Other sessions keep seeing the old version until COMMIT.",
    },
    {
      id: "lost-update",
      title: "Lost update and three fixes",
      level: "intermediate",
      language: "sql",
      code: `-- BUG: read-modify-write in the application (both sessions read stock = 8)
-- A: SELECT stock FROM products WHERE id = 8;      -- 8
-- B: SELECT stock FROM products WHERE id = 8;      -- 8
-- A: UPDATE products SET stock = 7 WHERE id = 8;   -- app computed 8 - 1
-- B: UPDATE products SET stock = 7 WHERE id = 8;   -- waits for A, then overwrites: 7, not 6

-- Fix 1: let the database do the arithmetic (atomic, re-evaluated on the latest row)
UPDATE products SET stock = stock - 1 WHERE id = 8 AND stock > 0;

-- Fix 2: pessimistic lock while deciding in the application
BEGIN;
SELECT stock FROM products WHERE id = 8 FOR UPDATE;   -- B blocks here until A commits
UPDATE products SET stock = 7 WHERE id = 8;
COMMIT;

-- Fix 3: REPEATABLE READ: B's UPDATE fails with 40001 and the app retries
BEGIN ISOLATION LEVEL REPEATABLE READ;`,
      explanation: "In READ COMMITTED, B's UPDATE waits for A's row lock, then applies its own (stale) value. Pushing the computation into the UPDATE makes PostgreSQL re-evaluate `stock - 1` against the committed version after waiting. FOR UPDATE serialises the read too. REPEATABLE READ detects the concurrent update and raises a serialization failure instead of silently losing it.",
    },
    {
      id: "write-skew",
      title: "Write skew and SERIALIZABLE",
      level: "advanced",
      language: "sql",
      code: `CREATE TABLE on_call (doctor text PRIMARY KEY, on_duty boolean NOT NULL);
INSERT INTO on_call VALUES ('alice', true), ('bob', true);
-- Rule: at least one doctor must stay on duty.

-- Session A (REPEATABLE READ)                  -- Session B (REPEATABLE READ)
BEGIN ISOLATION LEVEL REPEATABLE READ;          BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT count(*) FROM on_call WHERE on_duty; -- 2
                                                SELECT count(*) FROM on_call WHERE on_duty; -- 2
UPDATE on_call SET on_duty = false WHERE doctor = 'alice';
                                                UPDATE on_call SET on_duty = false WHERE doctor = 'bob';
COMMIT;                                         COMMIT;   -- both succeed: nobody on duty!

-- With BEGIN ISOLATION LEVEL SERIALIZABLE in both sessions, the second COMMIT fails:
-- ERROR: could not serialize access due to read/write dependencies among transactions`,
      explanation: "Each transaction updates a different row, so there is no write conflict and REPEATABLE READ allows both. Each read data the other changed, forming a dependency cycle no serial order could produce. SSI detects the cycle (via SIRead predicate locks) and aborts one transaction, which the application retries and then sees only one doctor on duty.",
    },
    {
      id: "inspect-snapshot",
      title: "Real-world: inspecting xids, snapshots and freeze age",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `BEGIN;
UPDATE customers SET tier = 'gold' WHERE id = 2;   -- forces an xid to be assigned
SELECT pg_current_xact_id()::text            AS my_xid,
       pg_current_snapshot()::text           AS snapshot,
       pg_xact_status(pg_current_xact_id())  AS my_status,
       (SELECT age(datfrozenxid) FROM pg_database
        WHERE datname = current_database())  AS db_xid_age;
COMMIT;`,
      explanation: "The snapshot prints as `xmin:xmax:xip`. In this single-session playground there are no other running transactions, so xip is empty. In production, `age(datfrozenxid)` per database (and `age(relfrozenxid)` per table) is a key monitoring metric: autovacuum forces anti-wraparound vacuums at `autovacuum_freeze_max_age` (200 million by default), and alerts should fire long before the 2-billion limit.",
    },
  ],

  visualization: {
    id: "db-transactions",
    caption: "Run two transactions side by side at different isolation levels and watch which row versions each snapshot can see. Compare READ COMMITTED (new snapshot per statement) with REPEATABLE READ (one snapshot per transaction).",
  },

  internals: `### Tuple header

Every heap tuple has a 23-byte header containing \`t_xmin\`, \`t_xmax\`, \`t_cid\` (command id within the transaction, so a statement does not see rows it inserted itself mid-scan), \`t_ctid\` (pointer to the newer version) and infomask bits (hint bits such as XMIN_COMMITTED, lock-only flags, HOT flags).

### Snapshot visibility (simplified HeapTupleSatisfiesMVCC)

\`\`\`text
visible(t) =
  xminVisible(t.xmin) and not (t.xmax set and not lockOnly and xmaxVisible(t.xmax))

xidVisible(x) = x == myXid
             or (x < snap.xmax and x not in snap.xip and committed(x))
\`\`\`

### Taking a snapshot

\`GetSnapshotData\` scans the ProcArray (the shared array of backends) to collect running xids. Since PostgreSQL 14 this was heavily optimised, which is one reason modern versions scale better with many connections.

### SSI

SERIALIZABLE adds SIRead locks on the tuples, pages or relations read, and tracks *rw-antidependencies* between concurrent transactions. A "dangerous structure" (two consecutive rw edges with a committed pivot) causes an abort. Predicate locks are promoted from tuple to page to relation granularity to bound memory (\`max_pred_locks_per_transaction\`), which can cause false-positive failures; good indexes keep predicate locks fine-grained.

### VACUUM

VACUUM scans pages (skipping all-visible ones via the **visibility map**), removes dead tuples and their index entries, updates the free space map and freezes old xmin values. \`VACUUM FULL\` rewrites the table to return space to the OS but takes an ACCESS EXCLUSIVE lock.`,

  mistakes: [
    {
      title: "Read-modify-write in application code",
      explanation: "Reading a value, computing in the app and writing it back loses concurrent updates under READ COMMITTED. Compute in SQL, lock the row, or use a version check.",
      wrong: { language: "javascript", code: "const { rows } = await c.query(\"SELECT stock FROM products WHERE id = $1\", [id]);\nawait c.query(\"UPDATE products SET stock = $1 WHERE id = $2\", [rows[0].stock - 1, id]);" },
      right: { language: "javascript", code: "await c.query(\n  \"UPDATE products SET stock = stock - 1 WHERE id = $1 AND stock > 0\",\n  [id],\n);" },
    },
    {
      title: "Using SERIALIZABLE without retries",
      explanation: "SERIALIZABLE guarantees correctness by aborting transactions. Without a retry loop, users see random 40001 errors under load. Retry the whole transaction, with backoff.",
    },
    {
      title: "Leaving transactions open",
      explanation: "An idle-in-transaction session (or a forgotten REPEATABLE READ report) keeps its snapshot's xmin alive, so VACUUM cannot clean any table, causing bloat and slower queries everywhere. Monitor `pg_stat_activity` for old `xact_start` and set timeouts.",
    },
    {
      title: "Setting the isolation level too late",
      explanation: "SET TRANSACTION ISOLATION LEVEL must run before any query in the transaction; afterwards PostgreSQL raises 'SET TRANSACTION ISOLATION LEVEL must be called before any query'. Put the level on the BEGIN statement.",
      wrong: { language: "sql", code: `BEGIN;\nSELECT count(*) FROM orders;\nSET TRANSACTION ISOLATION LEVEL REPEATABLE READ;  -- error` },
      right: { language: "sql", code: `BEGIN ISOLATION LEVEL REPEATABLE READ;\nSELECT count(*) FROM orders;` },
    },
  ],

  bestPractices: [
    "Stay on READ COMMITTED by default and use atomic UPDATEs or explicit row locks for read-modify-write.",
    "Use REPEATABLE READ (READ ONLY) for multi-query reports that need a consistent view.",
    "Use SERIALIZABLE for complex invariants spanning rows, together with a retry helper for 40001/40P01.",
    "Keep transactions short so snapshots do not hold back VACUUM.",
    "Monitor dead tuples (`pg_stat_user_tables.n_dead_tup`), autovacuum activity and `age(datfrozenxid)`.",
  ],

  interview: [
    {
      question: "How does MVCC let readers and writers avoid blocking each other?",
      answer: "Writers create new row versions instead of overwriting. Each version carries xmin/xmax. Readers use a snapshot of which transactions were committed when it was taken and simply pick the version visible to them, so they never wait for writers, and writers never wait for readers. Writers only block other writers of the same row.",
      level: "intermediate",
    },
    {
      question: "What is the difference between READ COMMITTED and REPEATABLE READ in PostgreSQL?",
      answer: "READ COMMITTED takes a new snapshot for every statement, so later statements see newly committed data; on a write conflict it waits and re-checks the row's latest version. REPEATABLE READ uses one snapshot for the whole transaction (no non-repeatable reads or phantoms in PG) and raises a serialization failure if it tries to modify a row changed by a concurrent committed transaction.",
      level: "intermediate",
    },
    {
      question: "What is write skew and which isolation level prevents it?",
      answer: "Two transactions read overlapping data and each updates a different row based on what it read, jointly violating an invariant (both on-call doctors go off duty). There is no write-write conflict, so snapshot isolation (REPEATABLE READ) allows it. SERIALIZABLE (SSI) detects the rw-dependency cycle and aborts one; alternatively lock the rows read with FOR UPDATE or materialise the conflict.",
      level: "advanced",
    },
    {
      question: "What is transaction ID wraparound and how is it prevented?",
      answer: "Xids are 32-bit and compared circularly, so a row's xmin from more than ~2 billion transactions ago would appear to be in the future and the row would vanish. VACUUM freezes old tuples (marking them visible to all) and advances relfrozenxid. Autovacuum triggers aggressive anti-wraparound vacuums; if they cannot keep up, PostgreSQL stops assigning xids to protect data.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "mvcc-visible",
      title: "Implement MVCC visibility",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`isVisible(tuple, snapshot, committed)\` following PostgreSQL's simplified rules.

- \`tuple\`: \`{ xmin, xmax }\`; \`xmax\` is \`0\` when the row was never deleted.
- \`snapshot\`: \`{ xmin, xmax, xip, current }\`: \`xip\` is the array of in-progress xids, \`current\` is the reader's own xid.
- \`committed\`: array of xids that have committed (any other finished xid aborted).

A transaction's effects are visible if it is the reader's own (\`current\`), or if it is below \`snapshot.xmax\`, not in \`xip\`, and committed. A tuple is visible if its inserter is visible and it has no deleter, or its deleter is not visible.`,
      requirements: ["Return a boolean", "Handle own-transaction changes", "Treat xids ≥ snapshot.xmax as invisible", "An aborted or in-progress deleter does not hide the row"],
      starter: `function isVisible(tuple, snapshot, committed) {
  // write a helper xidVisible(xid) first
  return true;
}
`,
      hints: [
        "Write `xidVisible(x)`: true if `x === snapshot.current`; false if `x >= snapshot.xmax` or `snapshot.xip.includes(x)`; otherwise `committed.includes(x)`.",
        "Then: if the inserter is not visible return false; if `tuple.xmax` is 0 return true.",
        "Otherwise return `!xidVisible(tuple.xmax)`.",
      ],
      tests: [
        { description: "committed insert before the snapshot is visible", call: "isVisible({ xmin: 100, xmax: 0 }, { xmin: 105, xmax: 110, xip: [], current: 108 }, [100])", expected: true },
        { description: "insert by an in-progress transaction is invisible", call: "isVisible({ xmin: 107, xmax: 0 }, { xmin: 105, xmax: 110, xip: [107], current: 108 }, [])", expected: false },
        { description: "insert by a transaction that started after the snapshot is invisible", call: "isVisible({ xmin: 112, xmax: 0 }, { xmin: 105, xmax: 110, xip: [], current: 108 }, [112])", expected: false },
        { description: "row deleted by a committed transaction is invisible", call: "isVisible({ xmin: 100, xmax: 103 }, { xmin: 105, xmax: 110, xip: [], current: 108 }, [100, 103])", expected: false },
        { description: "delete by an aborted transaction is ignored", call: "isVisible({ xmin: 100, xmax: 104 }, { xmin: 105, xmax: 110, xip: [], current: 108 }, [100])", expected: true },
        { description: "own insert is visible", call: "isVisible({ xmin: 108, xmax: 0 }, { xmin: 105, xmax: 110, xip: [107], current: 108 }, [])", expected: true, hidden: true },
        { description: "delete by an in-progress transaction does not hide the row", call: "isVisible({ xmin: 100, xmax: 107 }, { xmin: 105, xmax: 110, xip: [107], current: 108 }, [100])", expected: true, hidden: true },
        { description: "own delete hides the row", call: "isVisible({ xmin: 100, xmax: 108 }, { xmin: 105, xmax: 110, xip: [], current: 108 }, [100])", expected: false, hidden: true },
      ],
      solution: `function isVisible(tuple, snapshot, committed) {
  function xidVisible(x) {
    if (x === snapshot.current) return true;        // our own changes
    if (x >= snapshot.xmax) return false;           // started after the snapshot
    if (snapshot.xip.includes(x)) return false;     // still running at snapshot time
    return committed.includes(x);                   // finished: committed or aborted
  }
  if (!xidVisible(tuple.xmin)) return false;        // inserter not visible
  if (!tuple.xmax) return true;                     // never deleted
  return !xidVisible(tuple.xmax);                   // deleter not visible -> still visible
}`,
      explanation: "This mirrors HeapTupleSatisfiesMVCC without hint bits, command ids and lock-only xmax. The snapshot answers 'had this transaction committed when I looked?', and a version is visible exactly when its creation is visible and its deletion is not. Aborted xids are treated as never having happened, which is how ROLLBACK costs nothing.",
    },
    {
      kind: "code",
      id: "written-by-me",
      title: "Spot your own row versions",
      difficulty: "medium",
      language: "sql",
      prompt: "Inside one transaction, set the price of product **4** to `41.00`. Then return `id` and `changed_by_me` (true when the row's visible version was created by the current transaction: compare `xmin::text` with `pg_current_xact_id()::text`) for products 3, 4 and 5, ordered by id. Commit at the end.",
      requirements: ["Use BEGIN … COMMIT", "UPDATE product 4", "Compare xmin with pg_current_xact_id() as text"],
      starter: `BEGIN;
SELECT id, xmin::text = pg_current_xact_id()::text AS changed_by_me
FROM products
WHERE id IN (3, 4, 5)
ORDER BY id;
COMMIT;
`,
      hints: [
        "The UPDATE must run before the SELECT, inside the same transaction.",
        "`UPDATE products SET price = 41.00 WHERE id = 4;`",
      ],
      tests: [
        { description: "only product 4 was written by this transaction", orderMatters: true, expected: [{ id: 3, changed_by_me: false }, { id: 4, changed_by_me: true }, { id: 5, changed_by_me: false }] },
        { description: "three rows", expected: [{ id: 3, changed_by_me: false }, { id: 4, changed_by_me: true }, { id: 5, changed_by_me: false }] },
      ],
      solution: `BEGIN;
UPDATE products SET price = 41.00 WHERE id = 4;
SELECT id, xmin::text = pg_current_xact_id()::text AS changed_by_me
FROM products
WHERE id IN (3, 4, 5)
ORDER BY id;
COMMIT;`,
      explanation: "The UPDATE wrote a new version of product 4 stamped with this transaction's xid, and that is the version this transaction sees. Products 3 and 5 are still the versions created by the seed. Casting to text avoids comparing the 32-bit `xid` type with the 64-bit `xid8` returned by pg_current_xact_id().",
    },
    {
      kind: "self-check",
      id: "choose-isolation",
      title: "Name the anomaly, choose the fix",
      difficulty: "hard",
      language: "text",
      prompt: `For each scenario, name the anomaly and propose the lightest correct fix:

1. Two API calls each read a coupon's \`uses_left = 1\`, compute 0 in Node.js and write it back; the coupon is used twice.
2. A monthly report runs 12 queries and the totals do not add up because orders were inserted meanwhile.
3. A booking system checks that a room has no overlapping booking, then inserts one; two concurrent bookings for the same room both succeed.`,
      requirements: ["One anomaly name per scenario", "A concrete SQL-level fix for each"],
      hints: ["Does each transaction write the same row or different rows?", "Which level gives one snapshot for many queries?"],
      checklist: [
        "1 is a lost update: use `UPDATE coupons SET uses_left = uses_left - 1 WHERE id = $1 AND uses_left > 0` (or FOR UPDATE / version check)",
        "2 is non-repeatable reads/phantoms: run the report in `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY`",
        "3 is write skew / phantom insert: use SERIALIZABLE with retries, or an EXCLUDE constraint on (room, tsrange) so the database enforces non-overlap",
        "Retries are planned for any SERIALIZABLE / REPEATABLE READ solution",
      ],
      solution: "1 Lost update → atomic conditional UPDATE (check rowCount). 2 Inconsistent multi-statement read → REPEATABLE READ READ ONLY. 3 Write skew → EXCLUDE USING gist (room_id WITH =, during WITH &&) constraint, or SERIALIZABLE + retry loop.",
      explanation: "Prefer constraints and atomic statements, which work at any isolation level, and escalate to SERIALIZABLE when an invariant spans rows in ways constraints cannot express.",
    },
  ],

  quiz: [
    {
      id: "q-dirty",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In PostgreSQL, a transaction at READ UNCOMMITTED can read another transaction's uncommitted changes.",
      answer: false,
      explanation: "PostgreSQL treats READ UNCOMMITTED as READ COMMITTED. Dirty reads are impossible at every level.",
    },
    {
      id: "q-rc-snapshot",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "When does READ COMMITTED take a snapshot?",
      options: ["Once per transaction", "At the start of each statement", "Only at COMMIT", "Never: it reads the latest data per row"],
      answer: 1,
      explanation: "Each statement gets a fresh snapshot, which is why consecutive statements can see different committed data.",
    },
    {
      id: "q-40001",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your SERIALIZABLE transaction fails with SQLSTATE 40001. What should the application do?",
      options: ["Report a bug", "Retry the whole transaction", "Retry only the failing statement", "Switch to READ UNCOMMITTED"],
      answer: 1,
      explanation: "Serialization failures are expected under SERIALIZABLE; nothing was committed, so the entire transaction (including its reads) should be re-run.",
    },
    {
      id: "q-update-versions",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does an UPDATE physically do in PostgreSQL's heap?",
      options: [
        "Overwrites the row in place and logs the old value in an undo log",
        "Sets xmax on the old version and inserts a new version",
        "Deletes the row and compacts the page",
        "Writes the change only to the WAL",
      ],
      answer: 1,
      explanation: "MVCC keeps the old version (now with xmax set) for snapshots that still need it and writes a new version. VACUUM removes the old one later.",
    },
    {
      id: "q-writeskew",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Two transactions each read both on-call doctors and set a *different* doctor off duty. Which is the lowest PostgreSQL isolation level that prevents the invariant violation without explicit locks?",
      options: ["READ COMMITTED", "REPEATABLE READ", "SERIALIZABLE", "No level can prevent it"],
      answer: 2,
      explanation: "This is write skew. Snapshot isolation (REPEATABLE READ) allows it; SSI detects the dependency cycle.",
    },
    {
      id: "q-vacuum-blocker",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Dead tuples keep growing although autovacuum runs. Which could be the cause? (Select all that apply)",
      options: ["A session idle in transaction for hours", "A long REPEATABLE READ report", "An abandoned replication slot / prepared transaction", "Too many indexes on a read-only table"],
      answers: [0, 1, 2],
      explanation: "Anything holding an old xmin horizon (open transactions, old snapshots, replication slots, prepared transactions) prevents VACUUM from removing newer dead tuples. Indexes on a read-only table do not create dead tuples.",
    },
  ],

  recap: [
    "PostgreSQL has three real isolation levels; dirty reads never happen.",
    "READ COMMITTED: snapshot per statement. REPEATABLE READ: one snapshot, serialization errors on conflicts. SERIALIZABLE: SSI prevents all anomalies.",
    "Retry 40001 and 40P01 errors by re-running the whole transaction.",
    "MVCC: UPDATE = new version; xmin/xmax + snapshot decide visibility.",
    "VACUUM removes dead versions and freezes old xids; long transactions block it.",
  ],

  flashcards: [
    { id: "fc-mvcc", kind: "definition", front: "MVCC", back: "Multiversion concurrency control: writers create new row versions; readers see the versions visible to their snapshot." },
    { id: "fc-snapshot", kind: "concept", front: "What does a snapshot `745:752:746,749` mean?", back: "xids < 745 are finished; xids ≥ 752 had not started; 746 and 749 were in progress (invisible)." },
    { id: "fc-skew", kind: "interview", front: "Write skew", back: "Two transactions read overlapping data and update different rows, jointly breaking an invariant. Prevented by SERIALIZABLE or explicit locks." },
    { id: "fc-rr", kind: "syntax", front: "Start a repeatable-read transaction", back: "`BEGIN ISOLATION LEVEL REPEATABLE READ;`" },
    { id: "fc-wrap", kind: "mistake", front: "Why does a database ever stop accepting writes to prevent wraparound?", back: "VACUUM failed to freeze old xids for ~2 billion transactions (often because of long-open transactions or disabled autovacuum)." },
  ],

  references: [
    { label: "PostgreSQL docs: Transaction Isolation", url: "https://www.postgresql.org/docs/current/transaction-iso.html" },
    { label: "PostgreSQL docs: MVCC Introduction", url: "https://www.postgresql.org/docs/current/mvcc-intro.html" },
    { label: "PostgreSQL docs: Routine Vacuuming", url: "https://www.postgresql.org/docs/current/routine-vacuuming.html" },
    { label: "PostgreSQL docs: System Columns", url: "https://www.postgresql.org/docs/current/ddl-system-columns.html" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: Locks and deadlocks                                               */
/* -------------------------------------------------------------------------- */

const locksAndDeadlocks: Lesson = {
  slug: "locks-and-deadlocks",
  title: "Locks, Deadlocks and Concurrency Patterns",
  level: "advanced",
  minutes: 45,
  summary: "Use row locks (FOR UPDATE, SKIP LOCKED), understand table lock modes and DDL lock queues, use advisory locks, and detect, prevent and recover from deadlocks.",
  objectives: [
    "Choose the right row-level lock mode and use NOWAIT / SKIP LOCKED",
    "Explain table-level lock modes and why DDL can stall a busy table",
    "Inspect locks with pg_locks and pg_stat_activity",
    "Explain how deadlocks are detected and prevent them with consistent ordering and retries",
    "Implement optimistic concurrency control with a version column",
  ],
  keyConcepts: ["Row-level locks", "FOR UPDATE / FOR NO KEY UPDATE / FOR SHARE / FOR KEY SHARE", "NOWAIT", "SKIP LOCKED", "Table lock modes", "ACCESS EXCLUSIVE", "Lock queue", "lock_timeout", "Advisory locks", "pg_locks", "Deadlock", "Wait-for graph", "Optimistic concurrency"],

  what: `MVCC means readers do not block writers, but **writers still need locks** to avoid overwriting each other, and some operations need exclusive access to a whole table.

- **Row-level locks** are taken automatically by UPDATE and DELETE, or explicitly with \`SELECT … FOR UPDATE\` and its weaker variants. They block other *writers/lockers* of the same row, never plain readers.
- **Table-level locks** are taken by every statement: \`SELECT\` takes ACCESS SHARE, DML takes ROW EXCLUSIVE, and most \`ALTER TABLE\` forms take ACCESS EXCLUSIVE, which conflicts with everything.
- **Advisory locks** are application-defined locks on arbitrary numbers.

A **deadlock** happens when transactions wait for each other in a cycle: A holds row 1 and wants row 2, B holds row 2 and wants row 1. PostgreSQL detects the cycle and aborts one of them.`,

  why: `Locks are how you implement "only one worker processes this job", "reserve this seat", "do not let two requests withdraw the same balance". Used well, \`FOR UPDATE SKIP LOCKED\` turns a plain table into a reliable job queue.

Used badly, locks cause outages: an innocent \`ALTER TABLE ADD COLUMN\` waiting behind a long query blocks every subsequent query on the table, and the application's connection pool fills up within seconds. Deadlocks appear as random 40P01 errors under load. Knowing lock modes, how to inspect waits and how to order operations is essential for running PostgreSQL in production.`,

  how: `**Row locks** are not stored in a shared lock table: PostgreSQL writes the locking transaction's xid into the row's \`xmax\` with lock-mode bits. A transaction that wants a conflicting lock sees that xmax, then waits on the holder's **transaction id lock** (every transaction holds an exclusive lock on its own xid until it ends). This is why row locks are unlimited in number and why waiting shows up in \`pg_locks\` as a \`transactionid\` lock.

**Table locks** live in a shared-memory lock table with eight modes. Requests are queued **in order**: a request that conflicts with a *waiting* request also waits, so a pending ACCESS EXCLUSIVE lock blocks new readers.

**Deadlock detection.** A waiting backend sleeps for \`deadlock_timeout\` (default 1 s). If still waiting, it builds the **wait-for graph** (who waits for whom) and searches for a cycle that includes itself. If found, it aborts its own transaction with \`ERROR: deadlock detected\` (SQLSTATE 40P01), releasing its locks so the others proceed.`,

  subtopics: [
    {
      title: "Row-level lock modes",
      body: `| Clause | Blocks | Typical use |
|---|---|---|
| \`FOR UPDATE\` | All other row locks and UPDATE/DELETE | Read-then-modify, including key changes or delete |
| \`FOR NO KEY UPDATE\` | Same, except FOR KEY SHARE | Taken by ordinary UPDATEs that do not change key columns |
| \`FOR SHARE\` | Updates and exclusive locks; other FOR SHARE allowed | Ensure a row is not changed while you read it |
| \`FOR KEY SHARE\` | Only deletes and key changes | Taken by foreign-key checks on the referenced row |

The weak FK lock (FOR KEY SHARE) lets you insert orders for a customer while another transaction updates that customer's email. Add \`NOWAIT\` to fail immediately instead of waiting, or \`SKIP LOCKED\` to ignore rows already locked.`,
    },
    {
      title: "SKIP LOCKED job queues",
      body: `Many workers can poll one table safely:

\`\`\`sql
UPDATE jobs SET status = 'running', worker = $1
WHERE id IN (
  SELECT id FROM jobs
  WHERE status = 'queued'
  ORDER BY priority, id
  LIMIT 10
  FOR UPDATE SKIP LOCKED
)
RETURNING id, kind;
\`\`\`

Each worker locks a batch the others skip, so there is no double processing and no waiting. Combine with a partial index \`ON jobs (priority, id) WHERE status = 'queued'\`. Tools like pg-boss, graphile-worker, Que and Oban are built on this pattern.`,
      code: {
        language: "sql",
        runnable: true,
        code: `CREATE TABLE jobs (id int PRIMARY KEY, kind text NOT NULL,
  status text NOT NULL DEFAULT 'queued', priority int NOT NULL, worker text);
INSERT INTO jobs (id, kind, status, priority) VALUES
  (1, 'email', 'done', 1), (2, 'email', 'queued', 2), (3, 'report', 'queued', 1),
  (4, 'email', 'queued', 1), (5, 'resize', 'running', 1), (6, 'resize', 'queued', 3);

UPDATE jobs SET status = 'running', worker = 'worker-1'
WHERE id IN (SELECT id FROM jobs WHERE status = 'queued'
             ORDER BY priority, id LIMIT 2 FOR UPDATE SKIP LOCKED)
RETURNING id, kind, status, worker;`,
      },
    },
    {
      title: "Table-level locks and the DDL lock queue",
      body: `The modes you meet most often:

| Mode | Taken by | Conflicts with |
|---|---|---|
| ACCESS SHARE | SELECT | ACCESS EXCLUSIVE only |
| ROW EXCLUSIVE | INSERT, UPDATE, DELETE | SHARE and stronger |
| SHARE UPDATE EXCLUSIVE | VACUUM, ANALYZE, CREATE INDEX CONCURRENTLY | itself and stronger |
| SHARE | CREATE INDEX (non-concurrent) | writers |
| ACCESS EXCLUSIVE | most ALTER TABLE, DROP, TRUNCATE, VACUUM FULL | everything |

The outage pattern: a 10-minute analytics query holds ACCESS SHARE; a migration runs \`ALTER TABLE orders ADD COLUMN note text\` and **queues** for ACCESS EXCLUSIVE; every new SELECT on \`orders\` queues *behind the migration*. Defence: \`SET lock_timeout = '3s'\` in migrations and retry, so the DDL gives up instead of stalling the application.`,
      code: {
        language: "sql",
        runnable: true,
        code: `BEGIN;
UPDATE products SET stock = stock - 1 WHERE id = 4;
SELECT relation::regclass::text AS relation, mode, granted
FROM pg_locks
WHERE pid = pg_backend_pid() AND locktype = 'relation'
ORDER BY relation, mode;
COMMIT;`,
      },
    },
    {
      title: "Advisory locks",
      body: `Advisory locks lock an application-chosen bigint (or pair of ints) that means whatever you decide: "the nightly report", "tenant 42's billing run". The database does not associate them with any table.

- \`pg_advisory_lock(k)\` / \`pg_advisory_unlock(k)\`: session level, held until unlocked or disconnect.
- \`pg_advisory_xact_lock(k)\`: released automatically at transaction end (safer).
- \`pg_try_advisory_lock(k)\`: returns false instead of waiting.

Common uses: ensuring only one instance runs a cron job or a migration (many migration tools do this). Session-level advisory locks do not work through PgBouncer in transaction mode, because consecutive transactions may use different server connections.`,
      code: {
        language: "sql",
        runnable: true,
        code: `BEGIN;
SELECT pg_try_advisory_xact_lock(hashtext('nightly-report')) AS got_lock;
SELECT locktype, mode, granted FROM pg_locks
WHERE locktype = 'advisory' AND pid = pg_backend_pid();
COMMIT;  -- transaction-level advisory lock released here`,
      },
    },
    {
      title: "Deadlocks: cause, detection, prevention",
      body: `\`\`\`text
T1: UPDATE accounts SET ... WHERE id = 1;   -- locks row 1
T2: UPDATE accounts SET ... WHERE id = 2;   -- locks row 2
T1: UPDATE accounts SET ... WHERE id = 2;   -- waits for T2
T2: UPDATE accounts SET ... WHERE id = 1;   -- waits for T1  -> cycle
-- after deadlock_timeout: ERROR: deadlock detected (one of them is aborted)
\`\`\`

Prevention:

1. **Consistent lock ordering:** always lock rows in the same order (e.g. ascending id): \`SELECT … FROM accounts WHERE id IN (1, 2) ORDER BY id FOR UPDATE\` before updating.
2. **Short transactions** touching few rows.
3. **Lock up front** what you will modify, instead of escalating halfway.
4. **Retry** on 40P01: a deadlock victim can simply be re-run.

Deadlocks can also involve foreign-key checks, triggers and index locks, so log them (\`log_lock_waits = on\`) and read the server log, which prints both statements.`,
    },
    {
      title: "Optimistic concurrency with version columns",
      body: `Locks are *pessimistic*: they assume conflicts. For user-facing edits where a person may keep a form open for minutes, holding a lock is impossible. **Optimistic concurrency** stores a \`version\` (or \`updated_at\`) column, sends it to the client, and makes the update conditional:

\`\`\`sql
UPDATE documents
SET body = $1, version = version + 1
WHERE id = $2 AND version = $3      -- the version the user started from
RETURNING version;
\`\`\`

Zero rows updated means someone else saved first: show a conflict to the user instead of silently overwriting. ORMs implement this as "optimistic locking" (\`@Version\` in JPA, \`lock_version\` in Rails). HTTP APIs expose it with ETags and \`If-Match\`.`,
    },
  ],

  syntax: {
    body: "Locking syntax:",
    code: {
      language: "sql",
      code: `SELECT ... FROM t WHERE ...
  FOR { UPDATE | NO KEY UPDATE | SHARE | KEY SHARE } [OF t1, ...] [NOWAIT | SKIP LOCKED];

LOCK TABLE t IN ACCESS EXCLUSIVE MODE [NOWAIT];
SET lock_timeout = '3s';            -- give up waiting for a lock
SET deadlock_timeout = '1s';        -- wait before running deadlock detection

SELECT pg_advisory_xact_lock(42);   -- also: pg_try_advisory_lock, pg_advisory_unlock

SELECT pid, pg_blocking_pids(pid), wait_event_type, state, query
FROM pg_stat_activity WHERE wait_event_type = 'Lock';`,
    },
  },

  examples: [
    {
      id: "for-update",
      title: "Pessimistic locking with FOR UPDATE",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `BEGIN;
-- Lock the row: concurrent FOR UPDATE / UPDATE on product 8 now waits
SELECT id, name, stock FROM products WHERE id = 8 FOR UPDATE;

-- Decide in application code, then write
UPDATE products SET stock = stock - 1 WHERE id = 8;
COMMIT;

SELECT id, stock FROM products WHERE id = 8;`,
      explanation: "FOR UPDATE locks the row until COMMIT, so no other transaction can change or lock it between your read and your write: no lost update. Plain SELECTs from other sessions are not blocked; they keep reading the last committed version.",
    },
    {
      id: "deadlock-timeline",
      title: "A deadlock between two transfers",
      level: "intermediate",
      language: "sql",
      code: `-- Session A: transfer 1 -> 2                -- Session B: transfer 2 -> 1
BEGIN;                                         BEGIN;
UPDATE accounts SET balance = balance - 10
  WHERE id = 1;            -- locks row 1
                                               UPDATE accounts SET balance = balance - 10
                                                 WHERE id = 2;      -- locks row 2
UPDATE accounts SET balance = balance + 10
  WHERE id = 2;            -- waits for B
                                               UPDATE accounts SET balance = balance + 10
                                                 WHERE id = 1;      -- waits for A: cycle!
                                               -- ~1s later:
                                               -- ERROR: deadlock detected
                                               -- DETAIL: Process 812 waits for ShareLock on transaction 745;
                                               --         blocked by process 811. ...
COMMIT;  -- A proceeds once B is aborted`,
      explanation: "Each transaction holds the lock the other needs. After deadlock_timeout, the backend that runs the detector finds the cycle and aborts itself; the other continues. Fix: lock both rows in ascending id order first (`SELECT … WHERE id IN (1,2) ORDER BY id FOR UPDATE`) so both transfers request row 1 before row 2 and the second simply waits.",
    },
    {
      id: "ordered-locking",
      title: "Preventing deadlocks with ordered locking",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE accounts (id int PRIMARY KEY, balance numeric(12,2) NOT NULL CHECK (balance >= 0));
INSERT INTO accounts VALUES (1, 100), (2, 50);

-- Transfer 2 -> 1, but lock in ascending id order regardless of direction
BEGIN;
SELECT id FROM accounts WHERE id IN (2, 1) ORDER BY id FOR UPDATE;
UPDATE accounts SET balance = balance - 20 WHERE id = 2;
UPDATE accounts SET balance = balance + 20 WHERE id = 1;
COMMIT;

SELECT id, balance FROM accounts ORDER BY id;`,
      explanation: "Every transfer first locks all involved accounts sorted by id. Two concurrent transfers in opposite directions then both try to lock account 1 first; one waits for the other instead of forming a cycle. The rule generalises: acquire locks in a global, deterministic order.",
    },
    {
      id: "optimistic",
      title: "Optimistic concurrency with a version column",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE documents (id int PRIMARY KEY, body text NOT NULL, version int NOT NULL DEFAULT 1);
INSERT INTO documents VALUES (1, 'Draft', 1);

-- Alice and Bob both opened version 1. Alice saves first:
UPDATE documents SET body = 'Edited by Alice', version = version + 1
WHERE id = 1 AND version = 1
RETURNING id, version;

-- Bob saves with his stale version: 0 rows -> the app reports a conflict
UPDATE documents SET body = 'Edited by Bob', version = version + 1
WHERE id = 1 AND version = 1
RETURNING id, version;`,
      explanation: "The last statement returns no rows, which is how the application detects a conflict without holding any lock while the users were editing. Alice's version (2) is kept. Compare with a naive `UPDATE … WHERE id = 1`, where Bob would silently overwrite Alice's work.",
    },
    {
      id: "blocking-tree",
      title: "Real-world: who is blocking whom?",
      level: "real-world",
      language: "sql",
      code: `-- Run this in production when requests hang
SELECT a.pid,
       pg_blocking_pids(a.pid)            AS blocked_by,
       a.wait_event_type, a.wait_event,
       now() - a.xact_start               AS xact_age,
       a.state,
       left(a.query, 80)                  AS query
FROM pg_stat_activity a
WHERE a.datname = current_database()
  AND (cardinality(pg_blocking_pids(a.pid)) > 0
       OR a.pid IN (SELECT unnest(pg_blocking_pids(pid)) FROM pg_stat_activity))
ORDER BY xact_age DESC;

-- Last resort for the root blocker:
-- SELECT pg_cancel_backend(<pid>);     -- cancel its current query
-- SELECT pg_terminate_backend(<pid>);  -- kill the session (rolls back its transaction)`,
      explanation: "pg_blocking_pids returns the sessions a backend waits for, so this lists both the waiters and the root blockers, oldest transaction first. The root is often an 'idle in transaction' session or a migration waiting for ACCESS EXCLUSIVE. This requires several connections, so it is not runnable in the single-session playground.",
    },
  ],

  internals: `### Where locks live

- **Heavyweight lock table** (shared memory, sized by \`max_locks_per_transaction × max_connections\`): table, page, tuple (transient while queuing for a row), transactionid, virtualxid, advisory and object locks. Visible in \`pg_locks\`.
- **Row locks** are stored *in the tuple*: xmax = locker xid plus infomask bits for the mode. Multiple lockers (e.g. several FOR SHARE) are recorded as a **MultiXact** id, stored in \`pg_multixact\`; heavy FK traffic can make multixacts a vacuum concern too.
- **Fast-path locks:** weak relation locks (ACCESS SHARE, ROW SHARE, ROW EXCLUSIVE) on unshared tables are recorded in a per-backend array (16 slots, configurable since PG 18) instead of the shared table, which reduces contention.
- **Lightweight locks (LWLocks)** protect shared memory structures (buffer mapping, WAL insertion); they show up as \`wait_event_type = 'LWLock'\`, not in pg_locks.

### Waiting for a row

A backend that finds a row locked by xid X takes a tuple lock (to queue fairly) and then waits for ShareLock on transactionid X. When X ends, the waiter re-checks the row. That is why the deadlock DETAIL message mentions "waits for ShareLock on transaction 745".

### Deadlock detector

After \`deadlock_timeout\` the waiting backend locks the lock manager partitions, walks the wait-for graph (including "soft" edges from queue ordering) and either reorders the wait queue to resolve the conflict or aborts itself. Detection is deliberately lazy because most waits end quickly and the check is expensive.`,

  mistakes: [
    {
      title: "Running DDL on a hot table without lock_timeout",
      explanation: "The ALTER waits for ACCESS EXCLUSIVE behind long queries, and every new query queues behind it. Set a short lock_timeout and retry the migration.",
      wrong: { language: "sql", code: `ALTER TABLE orders ADD COLUMN note text;` },
      right: { language: "sql", code: `SET lock_timeout = '3s';\nALTER TABLE orders ADD COLUMN note text;  -- fails fast; retry later` },
    },
    {
      title: "Locking rows in inconsistent order",
      explanation: "Code paths that update the same rows in different orders (A then B vs B then A) eventually deadlock under load. Sort the keys and lock them up front.",
      wrong: { language: "sql", code: `UPDATE accounts SET balance = balance - 10 WHERE id = $from;\nUPDATE accounts SET balance = balance + 10 WHERE id = $to;` },
      right: { language: "sql", code: `SELECT id FROM accounts WHERE id IN ($from, $to) ORDER BY id FOR UPDATE;\nUPDATE accounts SET balance = balance - 10 WHERE id = $from;\nUPDATE accounts SET balance = balance + 10 WHERE id = $to;` },
    },
    {
      title: "Polling a queue with plain FOR UPDATE",
      explanation: "Without SKIP LOCKED, every worker tries to lock the same first row and the workers process jobs one at a time. With LIMIT but no lock at all, two workers grab the same job.",
    },
    {
      title: "Holding locks during slow external calls",
      explanation: "`SELECT … FOR UPDATE`, then calling a payment API for 3 seconds, then COMMIT holds the row lock (and a snapshot) the whole time. Mark the row 'processing' in a short transaction, call the API, then finalise in a second short transaction.",
    },
  ],

  bestPractices: [
    "Prefer atomic UPDATEs; use FOR UPDATE only when the decision must happen in application code.",
    "Lock rows in a consistent order (sorted primary keys) to avoid deadlocks.",
    "Retry transactions on 40P01 (deadlock) and 40001 (serialization failure).",
    "Use FOR UPDATE SKIP LOCKED for job queues and NOWAIT when waiting is pointless.",
    "Run migrations with `lock_timeout` and avoid long transactions during deploys.",
    "Enable `log_lock_waits` and monitor `pg_stat_activity` for blocked sessions.",
  ],

  interview: [
    {
      question: "How does PostgreSQL detect deadlocks?",
      answer: "When a backend has waited for a lock longer than deadlock_timeout (1s default), it builds the wait-for graph from the lock manager and checks for a cycle including itself. If one exists, it aborts its own transaction with 'deadlock detected' (40P01), releasing its locks. The application should retry that transaction.",
      level: "intermediate",
    },
    {
      question: "How would you build a job queue in PostgreSQL that supports many concurrent workers?",
      answer: "A jobs table with status and priority, a partial index on queued jobs, and workers claiming batches with `UPDATE … WHERE id IN (SELECT id … WHERE status = 'queued' ORDER BY priority, id LIMIT n FOR UPDATE SKIP LOCKED) RETURNING *`. SKIP LOCKED makes workers skip rows others have claimed. Add visibility timeouts for crashed workers and LISTEN/NOTIFY to wake workers.",
      level: "advanced",
    },
    {
      question: "Why can a simple ALTER TABLE take down an application?",
      answer: "Most ALTER TABLE forms need ACCESS EXCLUSIVE. If any long transaction holds even ACCESS SHARE, the ALTER waits, and because the lock queue is FIFO, every later query on that table waits behind the ALTER. Connection pools fill and requests time out. Use lock_timeout with retries, run during low traffic, and kill long-running transactions first.",
      level: "advanced",
    },
    {
      question: "Optimistic vs pessimistic concurrency control?",
      answer: "Pessimistic: lock data before modifying (FOR UPDATE), so conflicts wait; good for short, high-contention operations. Optimistic: no lock; the update checks a version column and fails if it changed, so the application handles the conflict; good for long user think-time and low contention.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "deadlock-detector",
      title: "Find a cycle in a wait-for graph",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`findDeadlock(edges)\`. Each edge \`[a, b]\` means "transaction a waits for transaction b". Return the transactions forming a cycle as an array in wait order (each waits for the next, the last waits for the first), **rotated so the smallest id comes first**. Return \`null\` if there is no cycle. If there are several cycles, return the one found by a depth-first search that starts from transactions in ascending id order.`,
      requirements: ["Return an array of ids or null", "Rotate the cycle so it starts with its smallest id", "Handle nodes with several outgoing edges"],
      starter: `function findDeadlock(edges) {
  return null;
}
`,
      hints: [
        "Build an adjacency map from the edges, then run a DFS that keeps the current path on a stack.",
        "Mark nodes 'in progress' while on the stack and 'done' after; reaching an in-progress node means you found a cycle: it is the part of the stack from that node to the end.",
        "Rotate the found cycle: find the index of the minimum and concatenate the two slices.",
      ],
      tests: [
        { description: "two transactions waiting for each other", call: "findDeadlock([[1, 2], [2, 1]])", expected: [1, 2] },
        { description: "three-way cycle", call: "findDeadlock([[2, 3], [3, 1], [1, 2]])", expected: [1, 2, 3] },
        { description: "a chain is not a deadlock", call: "findDeadlock([[1, 2], [2, 3]])", expected: null },
        { description: "cycle not involving the first node", call: "findDeadlock([[5, 3], [3, 4], [4, 3]])", expected: [3, 4], hidden: true },
        { description: "no edges", call: "findDeadlock([])", expected: null, hidden: true },
        { description: "branching waits", call: "findDeadlock([[1, 2], [1, 3], [3, 4], [4, 1]])", expected: [1, 3, 4], hidden: true },
      ],
      solution: `function findDeadlock(edges) {
  const graph = new Map();
  for (const [a, b] of edges) {
    if (!graph.has(a)) graph.set(a, []);
    graph.get(a).push(b);
  }
  const state = new Map();   // 1 = on the current path, 2 = fully explored
  const stack = [];

  function dfs(node) {
    state.set(node, 1);
    stack.push(node);
    for (const next of graph.get(node) || []) {
      if (state.get(next) === 1) return stack.slice(stack.indexOf(next)); // back edge
      if (!state.has(next)) {
        const cycle = dfs(next);
        if (cycle) return cycle;
      }
    }
    stack.pop();
    state.set(node, 2);
    return null;
  }

  const nodes = [...new Set(edges.flat())].sort((x, y) => x - y);
  for (const n of nodes) {
    if (state.has(n)) continue;
    const cycle = dfs(n);
    if (cycle) {
      const i = cycle.indexOf(Math.min(...cycle));
      return [...cycle.slice(i), ...cycle.slice(0, i)];
    }
  }
  return null;
}`,
      explanation: "A deadlock is a cycle in the wait-for graph. DFS with three colours finds one: a back edge to a node still on the current path closes a cycle, and the stack segment from that node is the cycle in wait order. PostgreSQL's detector does the same walk from the waiting backend after deadlock_timeout, then aborts one participant to break the cycle.",
    },
    {
      kind: "code",
      id: "claim-jobs",
      title: "Claim jobs with SKIP LOCKED",
      difficulty: "medium",
      language: "sql",
      prompt: "The starter creates a `jobs` table. Write a **single** UPDATE that claims the **two** queued jobs with the lowest `priority` (ties broken by `id`) for worker `'w1'`: set `status = 'running'` and `worker = 'w1'`, locking candidates with `FOR UPDATE SKIP LOCKED`. Return `id`, `kind`, `status`, `worker` with RETURNING.",
      requirements: ["One UPDATE with a subquery using FOR UPDATE SKIP LOCKED", "Order candidates by priority, id and LIMIT 2", "RETURNING id, kind, status, worker"],
      starter: `CREATE TABLE jobs (id int PRIMARY KEY, kind text NOT NULL,
  status text NOT NULL DEFAULT 'queued', priority int NOT NULL, worker text);
INSERT INTO jobs (id, kind, status, priority) VALUES
  (1, 'email', 'done', 1), (2, 'email', 'queued', 2), (3, 'report', 'queued', 1),
  (4, 'email', 'queued', 1), (5, 'resize', 'running', 1), (6, 'resize', 'queued', 3);

UPDATE jobs SET status = 'running', worker = 'w1'
WHERE status = 'queued'
RETURNING id, kind, status, worker;   -- claims every queued job
`,
      hints: [
        "Select the candidate ids in a subquery: `SELECT id FROM jobs WHERE status = 'queued' ORDER BY priority, id LIMIT 2 FOR UPDATE SKIP LOCKED`.",
        "Use it in the outer UPDATE: `WHERE id IN (…)`.",
      ],
      tests: [
        { description: "claims jobs 3 and 4", expected: [{ id: 3, kind: "report", status: "running", worker: "w1" }, { id: 4, kind: "email", status: "running", worker: "w1" }] },
        { description: "exactly two jobs claimed", expected: [{ id: 3, kind: "report", status: "running", worker: "w1" }, { id: 4, kind: "email", status: "running", worker: "w1" }], hidden: true },
      ],
      solution: `CREATE TABLE jobs (id int PRIMARY KEY, kind text NOT NULL,
  status text NOT NULL DEFAULT 'queued', priority int NOT NULL, worker text);
INSERT INTO jobs (id, kind, status, priority) VALUES
  (1, 'email', 'done', 1), (2, 'email', 'queued', 2), (3, 'report', 'queued', 1),
  (4, 'email', 'queued', 1), (5, 'resize', 'running', 1), (6, 'resize', 'queued', 3);

UPDATE jobs SET status = 'running', worker = 'w1'
WHERE id IN (
  SELECT id FROM jobs
  WHERE status = 'queued'
  ORDER BY priority, id
  LIMIT 2
  FOR UPDATE SKIP LOCKED
)
RETURNING id, kind, status, worker;`,
      explanation: "The subquery picks and locks the best two queued jobs; any job already locked by another worker's in-flight claim is skipped instead of waited on. Priority 1 queued jobs are 3 and 4 (job 5 is already running). The claim is atomic, so two workers can never take the same job.",
    },
    {
      kind: "code",
      id: "optimistic-ex",
      title: "Optimistic concurrency",
      difficulty: "medium",
      language: "sql",
      prompt: "The starter simulates two users who both loaded document 1 at **version 1** and then save. Rewrite both UPDATEs as **optimistic** updates so the stale second save changes nothing: each must only succeed if the version is still the one the user loaded, and must increment `version`. Keep the final SELECT.",
      requirements: ["Both UPDATEs check `version = 1`", "Successful update increments version", "Final row keeps Alice's text at version 2"],
      starter: `CREATE TABLE documents (id int PRIMARY KEY, body text NOT NULL, version int NOT NULL DEFAULT 1);
INSERT INTO documents VALUES (1, 'Draft', 1);

-- Alice saves (she loaded version 1)
UPDATE documents SET body = 'Edited by Alice' WHERE id = 1;
-- Bob saves (he also loaded version 1)
UPDATE documents SET body = 'Edited by Bob' WHERE id = 1;

SELECT id, body, version FROM documents;
`,
      hints: [
        "Add `AND version = 1` to both WHERE clauses.",
        "Add `version = version + 1` to both SET clauses; Bob's update then matches 0 rows.",
      ],
      tests: [
        { description: "Alice's save wins at version 2", expected: [{ id: 1, body: "Edited by Alice", version: 2 }] },
        { description: "Bob's stale save did not overwrite", orderMatters: true, expected: [{ id: 1, body: "Edited by Alice", version: 2 }] },
      ],
      solution: `CREATE TABLE documents (id int PRIMARY KEY, body text NOT NULL, version int NOT NULL DEFAULT 1);
INSERT INTO documents VALUES (1, 'Draft', 1);

UPDATE documents SET body = 'Edited by Alice', version = version + 1
WHERE id = 1 AND version = 1;

UPDATE documents SET body = 'Edited by Bob', version = version + 1
WHERE id = 1 AND version = 1;   -- 0 rows: conflict detected

SELECT id, body, version FROM documents;`,
      explanation: "The version check turns a silent lost update into a detectable conflict: Bob's UPDATE affects 0 rows because the version is now 2. The application checks the affected row count (or RETURNING) and asks Bob to reload and merge. No lock was held while the users were editing.",
    },
    {
      kind: "self-check",
      id: "fix-deadlock",
      title: "Diagnose a production deadlock",
      difficulty: "hard",
      language: "text",
      prompt: `The server log shows:

\`\`\`text
ERROR:  deadlock detected
DETAIL: Process 4021 waits for ShareLock on transaction 99812; blocked by process 4033.
        Process 4033 waits for ShareLock on transaction 99807; blocked by process 4021.
        Process 4021: UPDATE inventory SET qty = qty - 1 WHERE sku = 'B-200'
        Process 4033: UPDATE inventory SET qty = qty - 1 WHERE sku = 'A-100'
\`\`\`

The checkout code loops over cart items in the order the customer added them and updates inventory for each. Explain what happened and how to fix it.`,
      requirements: ["Describe the cycle", "Give a code-level fix", "Mention retries"],
      hints: ["What order did each process lock A-100 and B-200 in?", "What if every checkout locked SKUs in the same order?"],
      checklist: [
        "Process 4021 updated A-100 first then waited for B-200; 4033 updated B-200 first then waited for A-100: a cycle",
        "Fix: sort cart items by sku (or lock all with `SELECT … WHERE sku = ANY($1) ORDER BY sku FOR UPDATE`) before updating",
        "Keep the checkout transaction short (no external calls while holding locks)",
        "Wrap the transaction in a retry on SQLSTATE 40P01",
      ],
      solution: "The two checkouts contained the same two SKUs in opposite orders, so each held one row lock and waited for the other. Sorting the items by SKU (a global order) before updating, or locking them all up front in sorted order, makes the second checkout wait instead of deadlocking. Keep the retry on 40P01 as a safety net.",
      explanation: "Deadlocks are almost always caused by inconsistent lock acquisition order. The deadlock report gives both statements, which is enough to identify the conflicting code paths.",
    },
  ],

  quiz: [
    {
      id: "q-reader-blocked",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "While a transaction holds `SELECT … FOR UPDATE` on a row, a plain `SELECT` of that row from another session waits.",
      answer: false,
      explanation: "Plain reads use MVCC snapshots and never wait for row locks. Only other writers and lockers of that row wait.",
    },
    {
      id: "q-skip-locked",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Ten workers poll a jobs table. Which clause lets each worker claim different jobs without waiting on each other?",
      options: ["FOR SHARE", "FOR UPDATE NOWAIT", "FOR UPDATE SKIP LOCKED", "LOCK TABLE jobs"],
      answer: 2,
      explanation: "SKIP LOCKED ignores rows locked by other transactions. NOWAIT would raise an error instead; LOCK TABLE would serialise all workers.",
    },
    {
      id: "q-alter-lock",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which lock mode does `ALTER TABLE orders ADD COLUMN note text` need?",
      options: ["ACCESS SHARE", "ROW EXCLUSIVE", "SHARE UPDATE EXCLUSIVE", "ACCESS EXCLUSIVE"],
      answer: 3,
      explanation: "Adding a column takes ACCESS EXCLUSIVE (briefly, since PG 11 adds columns with defaults without rewriting), which conflicts with every other lock, including plain SELECTs.",
    },
    {
      id: "q-deadlock-code",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "What SQLSTATE code does PostgreSQL raise for a detected deadlock?",
      accepted: ["40P01"],
      explanation: "40P01 is deadlock_detected; 40001 is serialization_failure. Both are in class 40 (transaction rollback) and safe to retry.",
    },
    {
      id: "q-deadlock-prevent",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which measures reduce deadlocks? (Select all that apply)",
      options: ["Locking rows in a consistent order", "Keeping transactions short", "Increasing deadlock_timeout", "Locking everything needed at the start of the transaction"],
      answers: [0, 1, 3],
      explanation: "Consistent ordering, short transactions and up-front locking prevent cycles. deadlock_timeout only changes how long before a cycle is detected.",
    },
  ],

  recap: [
    "Row locks block writers/lockers only; they are stored in the tuple's xmax.",
    "FOR UPDATE / NO KEY UPDATE / SHARE / KEY SHARE, plus NOWAIT and SKIP LOCKED.",
    "ACCESS EXCLUSIVE (most ALTER TABLE) conflicts with everything; use lock_timeout for DDL.",
    "Deadlocks are wait-for cycles detected after deadlock_timeout; one transaction gets 40P01.",
    "Prevent deadlocks with consistent lock order; use version columns for optimistic concurrency.",
  ],

  flashcards: [
    { id: "fc-skip", kind: "syntax", front: "Claim queue rows without blocking other workers", back: "`SELECT … FOR UPDATE SKIP LOCKED` (usually inside `UPDATE … WHERE id IN (…) RETURNING`)." },
    { id: "fc-deadlock", kind: "definition", front: "Deadlock", back: "Two or more transactions waiting for each other's locks in a cycle; PostgreSQL aborts one (40P01)." },
    { id: "fc-ae", kind: "concept", front: "Why does a pending ALTER TABLE block SELECTs?", back: "Its ACCESS EXCLUSIVE request waits in the FIFO lock queue, and later requests conflict with it, so they queue behind it." },
    { id: "fc-optimistic", kind: "interview", front: "Optimistic locking in SQL", back: "`UPDATE … SET …, version = version + 1 WHERE id = $1 AND version = $2`; 0 rows means a concurrent change." },
    { id: "fc-order", kind: "mistake", front: "Most common cause of deadlocks", back: "Different code paths locking the same rows in different orders." },
  ],

  references: [
    { label: "PostgreSQL docs: Explicit Locking", url: "https://www.postgresql.org/docs/current/explicit-locking.html" },
    { label: "PostgreSQL docs: SELECT – The Locking Clause", url: "https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE" },
    { label: "PostgreSQL docs: pg_locks", url: "https://www.postgresql.org/docs/current/view-pg-locks.html" },
    { label: "PostgreSQL docs: Advisory Lock Functions", url: "https://www.postgresql.org/docs/current/functions-admin.html#FUNCTIONS-ADVISORY-LOCKS" },
  ],
};

const transactionsAndConcurrency: Module = {
  slug: "transactions-and-concurrency",
  title: "Transactions, Isolation, MVCC and Locking",
  level: "advanced",
  introduction: `Correctness under concurrency is where databases earn their keep. This module explains transactions and the ACID guarantees, the anomalies concurrent transactions can produce and how PostgreSQL's isolation levels prevent them, the MVCC machinery (row versions, xmin/xmax, snapshots, VACUUM) underneath, and finally locks, deadlocks and practical concurrency patterns such as SKIP LOCKED queues and optimistic version checks.`,
  objectives: [
    "Write correct multi-statement transactions with savepoints and deferred constraints",
    "Choose isolation levels and handle serialization failures",
    "Explain MVCC visibility and the role of VACUUM",
    "Prevent lost updates and deadlocks with locks, ordering and version columns",
  ],
  lessons: [transactionsAndAcid, isolationAndMvcc, locksAndDeadlocks],
  quiz: [
    {
      id: "m9-rollback-cost",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why is ROLLBACK of a large transaction nearly instant in PostgreSQL?",
      options: [
        "Changes are buffered in memory until COMMIT",
        "Its xid is marked aborted; its row versions simply become invisible",
        "PostgreSQL replays an undo log in the background",
        "Rollbacks are deferred to the next checkpoint",
      ],
      answer: 1,
      explanation: "MVCC never overwrites rows, so nothing needs to be undone; VACUUM later removes the dead versions.",
    },
    {
      id: "m9-lost-update",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Which statement is safe from lost updates under READ COMMITTED?",
      options: [
        "`UPDATE products SET stock = 7 WHERE id = 8` after reading 8 in the app",
        "`UPDATE products SET stock = stock - 1 WHERE id = 8 AND stock > 0`",
        "Two separate autocommitted statements: SELECT then UPDATE",
        "`SELECT stock FROM products WHERE id = 8` followed by an INSERT",
      ],
      answer: 1,
      explanation: "The atomic UPDATE re-evaluates `stock - 1` against the latest committed version after waiting for any concurrent writer.",
    },
    {
      id: "m9-serializable",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With SERIALIZABLE isolation, an application never needs to retry transactions.",
      answer: false,
      explanation: "SERIALIZABLE achieves correctness by aborting transactions with 40001; retries are mandatory.",
    },
    {
      id: "m9-deadlock",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Two transfer requests in opposite directions between the same accounts occasionally fail with 'deadlock detected'. Best fix?",
      options: ["Increase deadlock_timeout", "Use SERIALIZABLE", "Lock both accounts in ascending id order before updating", "Add an index on balance"],
      answer: 2,
      explanation: "A global lock order removes the cycle; the second transfer waits instead of deadlocking.",
    },
    {
      id: "m9-vacuum",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A table bloats steadily although autovacuum runs. `pg_stat_activity` shows a session 'idle in transaction' since yesterday. Why does it matter?",
      options: [
        "It holds an ACCESS EXCLUSIVE lock",
        "Its old snapshot holds back the xmin horizon, so VACUUM cannot remove dead tuples newer than it",
        "It disables autovacuum for the database",
        "It consumes all WAL",
      ],
      answer: 1,
      explanation: "Dead tuples may still be visible to that old snapshot, so VACUUM must keep them. Terminate the session and set idle_in_transaction_session_timeout.",
    },
  ],
  assignment: {
    title: "Concurrency-safe ticket booking",
    brief: "Design and implement the database side of a concert ticket booking flow that stays correct under heavy concurrency, then prove it with two-session experiments in psql.",
    requirements: [
      "Tables for events, seats (with a status and version column) and bookings, with appropriate constraints",
      "A booking transaction that reserves N seats atomically using `FOR UPDATE SKIP LOCKED` or ordered `FOR UPDATE`",
      "An optimistic-concurrency variant for seat edits by admins using the version column",
      "A retry wrapper (any language) that retries on SQLSTATE 40001 and 40P01 with backoff",
      "A written two-session experiment demonstrating a deadlock with naive ordering and its absence with sorted locking",
    ],
    acceptanceCriteria: [
      "No seat can be booked twice when two sessions run the booking transaction simultaneously",
      "The deadlock experiment log shows 40P01 before the fix and none after",
      "Each transaction is short: no external calls inside BEGIN … COMMIT",
      "You can explain which isolation level each transaction uses and why",
    ],
    stretchGoals: ["Rewrite the booking under SERIALIZABLE without explicit locks and measure the retry rate with pgbench"],
  },
  summary: [
    "Transactions are atomic and durable thanks to xid-stamped row versions, pg_xact and the WAL.",
    "Isolation levels differ in when snapshots are taken and how write conflicts are handled.",
    "MVCC keeps old row versions; VACUUM cleans them and freezes xids to prevent wraparound.",
    "Row and table locks, SKIP LOCKED, advisory locks and consistent lock ordering keep concurrent writers correct.",
  ],
};

export default transactionsAndConcurrency;
