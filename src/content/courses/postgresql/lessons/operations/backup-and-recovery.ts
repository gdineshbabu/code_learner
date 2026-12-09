import type { Lesson } from "@/types/content";

const backupAndRecovery: Lesson = {
  slug: "backup-and-recovery",
  title: "Backup and Recovery: pg_dump, Base Backups and Point-in-Time Recovery",
  level: "advanced",
  minutes: 45,
  summary: "Protect data with logical dumps, physical base backups and continuous WAL archiving, and restore to any moment with point-in-time recovery.",
  objectives: [
    "Choose between logical (pg_dump) and physical (pg_basebackup + WAL) backups",
    "Explain how WAL archiving enables point-in-time recovery and how a restore proceeds",
    "Define RPO and RTO and design a backup policy that meets them",
    "Verify backups by restoring them regularly",
  ],
  keyConcepts: ["Logical backup", "pg_dump / pg_restore", "pg_dumpall --globals-only", "Physical backup", "pg_basebackup", "WAL archiving", "Point-in-time recovery (PITR)", "recovery_target_time", "Incremental backup (PG 17)", "RPO / RTO"],

  what: `PostgreSQL offers two families of backup:

- **Logical backups** (\`pg_dump\`, \`pg_dumpall\`) export SQL definitions and data from a consistent snapshot. They are portable across major versions and architectures and can restore a single table, but restoring means re-inserting every row and rebuilding every index.
- **Physical backups** (\`pg_basebackup\` or tools such as pgBackRest, Barman and WAL-G) copy the data directory files. Combined with an archive of the **write-ahead log (WAL)**, they allow **point-in-time recovery (PITR)**: restore the files, then replay WAL up to any chosen moment, for example one second before someone ran \`DROP TABLE orders\`.

**Recovery** is the process of turning a backup back into a running database, and it is the only part that actually matters.`,

  why: `Replication does not protect against mistakes: a \`DELETE\` without WHERE is replicated to every standby within milliseconds. Disks fail, cloud volumes get deleted, ransomware encrypts servers, and migrations corrupt data. A backup strategy answers two business questions:

- **RPO (recovery point objective):** how much data may be lost? Nightly dumps mean up to 24 hours; continuous WAL archiving brings it down to seconds.
- **RTO (recovery time objective):** how long may the restore take? Replaying a 2 TB dump can take a day; restoring a physical backup and replaying WAL is usually much faster.

Untested backups are a classic cause of permanent data loss: teams discover during an incident that dumps were empty, encrypted with a lost key, or missing the WAL needed to reach consistency.`,

  how: `**Logical:** \`pg_dump\` opens a transaction at REPEATABLE READ (with a shared snapshot for parallel workers), so the dump is a consistent picture of one moment even while the application keeps writing. It reads every table with \`COPY\` and writes schema plus data in one of four formats. \`pg_restore\` replays it: create tables, load data, then build indexes and constraints.

**Physical + PITR:**

1. \`archive_mode = on\` and an \`archive_command\` (or since PostgreSQL 15 an \`archive_library\`) copy each completed 16 MB WAL segment to safe storage.
2. \`pg_basebackup\` copies the data directory while the server runs. The copy is *inconsistent* on its own (files change during the copy), so it records the WAL position where the backup started and ends.
3. To restore, you put the base backup in place, configure \`restore_command\` to fetch archived WAL and create a \`recovery.signal\` file. PostgreSQL replays WAL from the backup's start point; once it passes the backup's end point the data is consistent, and it continues until the **recovery target** (a time, LSN, transaction id or named restore point), then promotes to a new timeline.`,

  subtopics: [
    {
      title: "pg_dump formats and pg_restore",
      body: `| Format | Flag | Restore with | Notes |
|---|---|---|---|
| Plain SQL | \`-Fp\` (default) | \`psql -f\` | Human-readable; no selective or parallel restore |
| Custom | \`-Fc\` | \`pg_restore\` | Compressed, selective restore (\`-t\`, \`-n\`, \`-L\` list) |
| Directory | \`-Fd\` | \`pg_restore\` | One file per table; **parallel dump and restore** with \`-j\` |
| Tar | \`-Ft\` | \`pg_restore\` | Like directory, packed in a tar archive |

\`pg_dump\` covers **one database** and does not include cluster-wide objects: roles, their passwords and tablespaces. Dump those with \`pg_dumpall --globals-only\`. Always restore with the \`pg_restore\` of the *target* version; dumps from older servers restore into newer ones, which is why logical dump/restore is one way to perform a major-version upgrade (\`pg_upgrade\` is usually faster).`,
      code: {
        language: "bash",
        code: `# Consistent, compressed, parallel dump of one database
pg_dump --format=directory --jobs=4 --file=/backups/shop_2025-01-15 \\
  --dbname="postgres://backup@db.internal/shop"

# Roles and tablespaces are cluster-wide: dump them separately
pg_dumpall --globals-only --file=/backups/globals.sql

# Restore into a fresh database, 4 parallel jobs, stop on first error
createdb shop_restored
pg_restore --jobs=4 --exit-on-error --no-owner \\
  --dbname=shop_restored /backups/shop_2025-01-15

# Restore just one table from the same dump
pg_restore --dbname=shop_restored --table=orders --data-only /backups/shop_2025-01-15`,
      },
    },
    {
      title: "Continuous archiving and base backups",
      body: `WAL is PostgreSQL's redo log: every change is written there first. Archiving every completed WAL segment, plus periodic base backups, lets you rebuild any moment between the oldest base backup and the newest archived segment. The \`archive_command\` must return success **only** when the file is durably stored; PostgreSQL keeps (and retries) segments until archiving succeeds, so a broken archive fills the primary's disk. Monitor \`pg_stat_archiver\` (\`failed_count\`, \`last_failed_time\`).

\`archive_timeout\` forces a segment switch after a period of low activity, bounding the RPO on a quiet database.

**PostgreSQL 17** added native **incremental backups**: with \`summarize_wal = on\`, \`pg_basebackup --incremental=<previous backup_manifest>\` copies only blocks changed since the earlier backup, and \`pg_combinebackup\` merges a full backup and its incrementals into a restorable data directory.`,
      code: {
        language: "bash",
        filename: "postgresql.conf",
        code: `wal_level = replica              # default; enough for archiving and physical replicas
archive_mode = on
archive_command = 'test ! -f /mnt/wal_archive/%f && cp %p /mnt/wal_archive/%f'
archive_timeout = 60             # switch segments at least every 60 s
summarize_wal = on               # PG 17+: enables incremental base backups

# Full base backup (tar, compressed, with progress); WAL streamed alongside
pg_basebackup -h db.internal -U replicator -D /backups/base_2025-01-15 \\
  --format=tar --gzip --wal-method=stream --checkpoint=fast --progress

# PG 17 incremental backup relative to the previous one, then combine on restore
pg_basebackup -D /backups/incr_2025-01-16 --incremental=/backups/base_2025-01-15/backup_manifest
pg_combinebackup /backups/base_2025-01-15 /backups/incr_2025-01-16 -o /restore/data`,
      },
    },
    {
      title: "Point-in-time recovery step by step",
      body: `1. Stop PostgreSQL on the restore host (never restore over the running production data directory).
2. Lay down the base backup taken **before** the target time.
3. Set \`restore_command\` and a recovery target in \`postgresql.conf\` (since PostgreSQL 12 there is no \`recovery.conf\`), and create an empty \`recovery.signal\` file in the data directory.
4. Start the server. It replays archived WAL until it reaches the target, then pauses or promotes according to \`recovery_target_action\`.
5. Check the data, then promote. The server starts a **new timeline** (e.g. timeline 2), so its new WAL cannot be confused with the old history.

The usual production pattern for "someone deleted rows" is to recover to a **separate** instance just before the mistake and copy the lost rows back, rather than rewinding the whole production database and losing everything written since.`,
      code: {
        language: "bash",
        filename: "postgresql.conf on the restore host",
        code: `restore_command = 'cp /mnt/wal_archive/%f %p'
recovery_target_time = '2025-01-15 14:31:59+00'   # just before the bad DELETE
recovery_target_inclusive = false
recovery_target_action = 'pause'                   # inspect before promoting

# then:
touch $PGDATA/recovery.signal
pg_ctl -D $PGDATA start
# ... verify with psql, then:
psql -c "SELECT pg_wal_replay_resume();"           # ends recovery and promotes`,
      },
    },
    {
      title: "Designing and verifying a backup policy",
      body: `A practical policy for a production OLTP database:

- Physical base backups weekly (full) and daily (incremental), plus continuous WAL archiving: RPO of about a minute, PITR window of 2–4 weeks.
- A logical \`pg_dump\` nightly or weekly for portability, single-table restores and as a second, independent mechanism.
- Copies in a **different region and account** with immutable/object-lock storage, so one compromised credential cannot delete both production and backups.
- **Automated restore tests**: regularly restore the latest backup into a scratch instance, run \`pg_verifybackup\` on base backups, and execute sanity queries (row counts, newest \`created_at\`). Track the measured restore time against the RTO.

Managed services (Amazon RDS/Aurora, Cloud SQL, Azure Database for PostgreSQL) automate base backups and WAL archiving and expose PITR as a button or API call; the restore-testing and RTO responsibilities remain yours.`,
    },
  ],

  syntax: {
    body: "The key commands and settings:",
    code: {
      language: "bash",
      code: `pg_dump    -Fc|-Fd|-Fp|-Ft [-j N] [-t table] [-n schema] -f OUT  DBNAME
pg_dumpall --globals-only -f globals.sql
pg_restore [-j N] [--clean --if-exists] [-t table] [--data-only|--schema-only] -d DBNAME DUMP

pg_basebackup -D DIR [--format=tar] [--wal-method=stream] [--incremental=MANIFEST]
pg_combinebackup FULL INCR1 [INCR2 ...] -o OUTDIR      # PG 17+
pg_verifybackup DIR

# postgresql.conf
archive_mode = on | archive_command = '...' | restore_command = '...'
recovery_target_time | recovery_target_lsn | recovery_target_xid | recovery_target_name
recovery_target_action = pause | promote | shutdown`,
    },
  },

  examples: [
    {
      id: "wal-position",
      title: "Where is the WAL right now?",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `SELECT pg_current_wal_lsn()::text                  AS current_lsn,
       pg_walfile_name(pg_current_wal_lsn())        AS current_wal_file,
       current_setting('wal_segment_size')          AS segment_size,
       current_setting('archive_mode')              AS archive_mode;`,
      explanation: "The LSN (log sequence number) is a byte position in the WAL stream; `pg_walfile_name` maps it to the 24-hex-digit segment file name (timeline, then position) that the archiver copies. In this in-browser engine archiving is off; on a production primary `archive_mode` should be `on`, and `pg_stat_archiver.last_archived_wal` should trail the current file by at most a segment or two.",
    },
    {
      id: "restore-point",
      title: "Named restore points before risky operations",
      level: "intermediate",
      language: "sql",
      code: `-- Before running a risky migration on production:
SELECT pg_create_restore_point('before_migration_2025_01_15');

-- If it goes wrong, recover a copy to exactly that point:
--   recovery_target_name = 'before_migration_2025_01_15'

-- Monitor the archiver
SELECT archived_count, last_archived_wal, last_archived_time,
       failed_count, last_failed_wal, last_failed_time
FROM pg_stat_archiver;`,
      explanation: "A restore point writes a named marker into the WAL, so a later PITR can stop at it precisely instead of guessing a timestamp. `pg_stat_archiver` is the first thing to check when the WAL directory grows: an increasing `failed_count` means segments are piling up on the primary.",
    },
    {
      id: "choose-backup",
      title: "Which base backup can reach the target time?",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const backups = [
  { label: "full-mon", start: "2025-01-13T02:00:00Z", end: "2025-01-13T02:40:00Z" },
  { label: "full-wed", start: "2025-01-15T02:00:00Z", end: "2025-01-15T02:45:00Z" },
  { label: "full-fri", start: "2025-01-17T02:00:00Z", end: "2025-01-17T02:50:00Z" },
];

function baseBackupFor(target) {
  const t = Date.parse(target);
  // A base backup is only consistent once WAL has been replayed past its end point.
  const usable = backups.filter((b) => Date.parse(b.end) <= t);
  return usable.length ? usable.at(-1).label : null;
}

console.log(baseBackupFor("2025-01-15T14:31:59Z"));
console.log(baseBackupFor("2025-01-15T02:30:00Z"));
console.log(baseBackupFor("2025-01-12T23:00:00Z"));`,
      expectedOutput: `full-wed
full-mon
null`,
      explanation: "For 14:31 on Wednesday the newest usable backup is Wednesday's: least WAL to replay, shortest restore. A target of 02:30 on Wednesday falls *inside* Wednesday's backup window, so that backup cannot be used (it is not consistent until 02:45); Monday's backup plus two days of WAL is needed. Before Monday's backup finished there is nothing to restore from, which is why the oldest base backup defines the start of your PITR window.",
    },
    {
      id: "logical-vs-physical",
      title: "Real-world: recovering a dropped table with minimal downtime",
      level: "real-world",
      language: "bash",
      code: `# 14:32 — someone ran DROP TABLE invoices on production. Production keeps running.

# 1. Restore the latest base backup to a scratch host and recover to 14:31:59
pgbackrest --stanza=shop --type=time --target="2025-01-15 14:31:59+00" \\
  --target-action=promote --pg1-path=/scratch/pgdata restore
pg_ctl -D /scratch/pgdata -o "-p 5433" start

# 2. Export just the lost table from the recovered copy
pg_dump -p 5433 -d shop --table=invoices --format=custom -f /tmp/invoices.dump

# 3. Recreate it in production (schema + data)
pg_restore -d "postgres://admin@prod/shop" /tmp/invoices.dump`,
      explanation: "Rewinding production to 14:31 would discard every order placed since. Recovering a side copy and transplanting the lost table keeps all other recent writes. Tools like pgBackRest wrap restore_command, parallel restore, retention and verification; the underlying mechanism is the same base backup plus WAL replay.",
    },
  ],

  internals: `### Why a hot copy of the data directory can be made consistent

While \`pg_basebackup\` copies files, pages are being modified, so some copied pages are torn or stale. PostgreSQL makes this safe with **full-page writes**: the first change to each page after a checkpoint writes the whole page image into WAL. Base backups start with a checkpoint, record the start LSN in \`backup_label\`, and require WAL up to the end LSN. During recovery every page is overwritten by its full-page image and subsequent WAL records, so the final state is consistent regardless of what the copy captured.

### Timelines

Each time a server finishes archive recovery and promotes, it increments the **timeline ID** (the first 8 hex digits of WAL file names) and writes a \`.history\` file listing where it branched. This lets you perform several PITR attempts from the same archive without the new WAL overwriting the old history, and lets standbys follow a promoted primary (\`recovery_target_timeline = 'latest'\`).

### Logical dumps and MVCC

\`pg_dump\` reads from a single MVCC snapshot, so it never blocks writers and never sees half-committed transactions. It takes \`ACCESS SHARE\` locks on each table, which only conflict with DDL such as \`DROP\` or \`ALTER TABLE\`. A long dump keeps an old snapshot open, which holds back VACUUM on the primary; dumping from a standby avoids that, with \`hot_standby_feedback\` trade-offs.`,

  mistakes: [
    {
      title: "Treating replicas as backups",
      explanation: "A streaming replica applies `DROP TABLE` or a bad `UPDATE` within milliseconds. Replication protects against hardware failure, not against logical errors or malicious deletion. You still need backups with a retention window; a delayed standby (`recovery_min_apply_delay`) is at most a complement.",
    },
    {
      title: "Forgetting roles and globals",
      explanation: "`pg_dump` dumps one database and no roles. Restoring onto a new cluster then fails with `role \"app_rw\" does not exist` on every GRANT and ownership statement.",
      wrong: { language: "bash", code: "pg_dump -Fc -f shop.dump shop" },
      right: { language: "bash", code: "pg_dumpall --globals-only -f globals.sql\npg_dump -Fc -f shop.dump shop\n# restore: psql -f globals.sql, then pg_restore" },
    },
    {
      title: "An archive_command that lies",
      explanation: "If `archive_command` returns 0 before the file is durably stored (or on a full disk), PostgreSQL deletes the local segment and the archive has a hole: PITR past that point becomes impossible. Use a tool that fsyncs and verifies (pgBackRest, WAL-G, Barman) and never overwrite existing files.",
      wrong: { language: "bash", code: "archive_command = 'cp %p /mnt/archive/%f || true'" },
      right: { language: "bash", code: "archive_command = 'pgbackrest --stanza=shop archive-push %p'" },
    },
    {
      title: "Never testing a restore",
      explanation: "Backups are only proven by restores. Many outages turn into data loss because the dump job had been failing silently for months or the encryption key was lost. Automate a restore into a scratch instance and alert on failure.",
    },
  ],

  bestPractices: [
    "Derive the backup design from explicit RPO and RTO targets agreed with the business.",
    "Combine physical base backups with continuous WAL archiving for PITR; add periodic logical dumps as an independent second copy.",
    "Store backups off-host, in another region and account, with immutable retention.",
    "Dump roles with `pg_dumpall --globals-only` alongside every `pg_dump`.",
    "Use a dedicated tool (pgBackRest, Barman, WAL-G) or your managed service's PITR rather than hand-written scripts.",
    "Automate restore tests and measure restore duration; alert on archiver failures via `pg_stat_archiver`.",
  ],

  interview: [
    {
      question: "Explain point-in-time recovery in PostgreSQL.",
      answer: "With continuous WAL archiving enabled, every WAL segment is copied to an archive. A base backup provides a starting copy of the data files and records the WAL range needed to make it consistent. To recover, you restore the base backup, set `restore_command` and a recovery target (time, LSN, xid or named restore point), create `recovery.signal` and start the server; it replays WAL up to the target and then promotes onto a new timeline. You can reach any moment between the oldest base backup's end and the newest archived WAL.",
      level: "advanced",
    },
    {
      question: "pg_dump or pg_basebackup: when do you use which?",
      answer: "pg_dump is logical: portable across versions and platforms, selective (one table or schema), good for migrations, development copies and as an independent second backup, but slow to restore for large databases and only as fresh as the last run. pg_basebackup is physical: copies the whole cluster quickly, restores fast, and together with WAL archiving supports PITR with an RPO of seconds, but only to the same major version and architecture. Production systems typically use physical + WAL as the primary mechanism and logical dumps as a complement.",
      level: "intermediate",
    },
    {
      question: "Someone deleted 10,000 rows in production an hour ago. How do you recover them without losing the last hour of writes?",
      answer: "Do not rewind production. Restore a base backup to a separate instance and run PITR to just before the DELETE (using the statement time from logs, or a restore point). Then export the deleted rows from the recovered instance (`pg_dump --table` or `COPY` of the matching rows) and insert them back into production, resolving conflicts with rows changed since. Afterwards, add guardrails: least-privilege roles, reviewed scripts and transactions with row-count checks.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "pitr-plan",
      title: "Plan a point-in-time restore",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`planRestore(backups, archivedUntil, target)\`.

- \`backups\` is an array of \`{ label, end }\` (ISO timestamps, in any order). A backup is usable for a target only if \`end <= target\`.
- \`archivedUntil\` is the ISO time of the newest archived WAL. Recovery is impossible if \`target > archivedUntil\`.
- Return \`{ backup, replaySeconds }\` for the usable backup with the **latest** end (least WAL to replay), where \`replaySeconds\` is \`(target - end) / 1000\`.
- Return \`null\` if no backup is usable or the WAL archive does not reach the target.`,
      requirements: ["Do not assume the array is sorted", "Compare times with Date.parse", "Return null for impossible restores"],
      starter: `function planRestore(backups, archivedUntil, target) {
  return null;
}
`,
      hints: [
        "Convert everything with `Date.parse` first, and check the archive bound before looking at backups.",
        "Filter backups with `end <= target`, then keep the one with the greatest end (reduce or sort).",
        "`replaySeconds: (t - Date.parse(best.end)) / 1000`",
      ],
      tests: [
        {
          description: "picks the newest usable backup",
          call: `planRestore([{label:"b2",end:"2025-01-15T02:45:00Z"},{label:"b1",end:"2025-01-13T02:40:00Z"},{label:"b3",end:"2025-01-17T02:50:00Z"}], "2025-01-18T00:00:00Z", "2025-01-15T03:00:00Z")`,
          expected: { backup: "b2", replaySeconds: 900 },
        },
        {
          description: "a target inside a backup window falls back to the previous backup",
          call: `planRestore([{label:"b1",end:"2025-01-13T02:40:00Z"},{label:"b2",end:"2025-01-15T02:45:00Z"}], "2025-01-18T00:00:00Z", "2025-01-15T02:30:00Z")`,
          expected: { backup: "b1", replaySeconds: 172200 },
        },
        {
          description: "WAL archive does not reach the target",
          call: `planRestore([{label:"b1",end:"2025-01-13T02:40:00Z"}], "2025-01-14T00:00:00Z", "2025-01-15T00:00:00Z")`,
          expected: null,
        },
        {
          description: "no backup old enough",
          call: `planRestore([{label:"b1",end:"2025-01-13T02:40:00Z"}], "2025-01-14T00:00:00Z", "2025-01-12T00:00:00Z")`,
          expected: null,
          hidden: true,
        },
      ],
      solution: `function planRestore(backups, archivedUntil, target) {
  const t = Date.parse(target);
  if (t > Date.parse(archivedUntil)) return null;
  let best = null;
  for (const b of backups) {
    const end = Date.parse(b.end);
    if (end <= t && (best === null || end > Date.parse(best.end))) best = b;
  }
  if (best === null) return null;
  return { backup: best.label, replaySeconds: (t - Date.parse(best.end)) / 1000 };
}`,
      explanation: "This is the decision every PITR tool makes: the newest base backup that is already consistent at the target minimises WAL replay (and therefore RTO), and the WAL archive must be continuous up to the target. Real tools also check that the archive has no gaps between the backup's start LSN and the target.",
    },
    {
      kind: "self-check",
      id: "backup-policy",
      title: "Write a backup policy for a shop database",
      difficulty: "hard",
      language: "bash",
      prompt: "The shop database is 300 GB, the business accepts losing at most 5 minutes of orders (RPO) and needs the database back within 2 hours (RTO). Write the backup and recovery policy: settings, tools and schedule, retention, storage location, and how you prove it works. Include the postgresql.conf lines and the commands of a restore drill.",
      requirements: ["Meets RPO 5 min and RTO 2 h", "Covers logical errors (bad DELETE), not just server loss", "Includes verification"],
      hints: [
        "Nightly dumps alone give an RPO of up to 24 hours: what makes RPO minutes?",
        "Combine base backups + WAL archiving (archive_timeout ≤ 300), off-site copies, and a scheduled restore drill that measures duration.",
      ],
      checklist: [
        "archive_mode = on with a reliable archive tool and archive_timeout of at most 300 seconds",
        "Scheduled full (and optionally incremental) base backups with a stated retention window",
        "Backups stored off-host in another region/account with immutable retention",
        "Roles/globals backed up (pg_dumpall --globals-only or included in the physical backup)",
        "A restore drill that performs PITR to a scratch host, verifies data and records the restore time against the 2 h RTO",
        "Monitoring of pg_stat_archiver failures and backup job status",
      ],
      solution: `# postgresql.conf (primary)
wal_level = replica
archive_mode = on
archive_command = 'pgbackrest --stanza=shop archive-push %p'
archive_timeout = 120            # worst-case RPO ≈ 2 min on a quiet system
summarize_wal = on               # PG 17 incremental backups

# Schedule (pgBackRest repo in another region, object lock enabled)
#   Sunday 01:00   full backup         pgbackrest --stanza=shop --type=full backup
#   Mon–Sat 01:00  incremental backup  pgbackrest --stanza=shop --type=incr backup
#   Retention: 4 full backups (≈ 4 weeks of PITR), WAL kept for those backups
#   Weekly logical dump for portability: pg_dumpall --globals-only + pg_dump -Fd -j 4

# Monitoring
#   alert if pg_stat_archiver.failed_count increases or last_archived_time > 10 min old
#   alert if the nightly backup job fails or the repo has no backup newer than 26 h

# Monthly restore drill (automated)
pgbackrest --stanza=shop --type=time --target="<yesterday 12:00 UTC>" \\
  --target-action=promote --pg1-path=/drill/pgdata restore
pg_ctl -D /drill/pgdata -o "-p 5433" start
psql -p 5433 -d shop -c "SELECT count(*), max(ordered_at) FROM orders;"
# record wall-clock duration; must be < 2 h (a 300 GB restore with parallel jobs ≈ 30–60 min)`,
      explanation: "WAL archiving with a short archive_timeout meets the 5-minute RPO; base backups taken daily limit the WAL to replay, keeping the restore well under 2 hours. PITR to a side instance handles logical errors. Off-site immutable storage covers region loss and compromised credentials, and only a timed, automated restore drill proves the RTO.",
    },
  ],

  quiz: [
    {
      id: "q-br-replica",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A streaming replica in another data center is a sufficient backup strategy.",
      answer: false,
      explanation: "Replicas replay every change, including accidental deletes and drops. You still need backups that can return to a point before the mistake.",
    },
    {
      id: "q-br-globals",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A team restores `pg_dump -Fc shop` onto a new cluster and every GRANT fails with `role \"app_rw\" does not exist`. What was missing?",
      options: ["The --clean flag", "A dump of roles with `pg_dumpall --globals-only`", "Parallel restore with -j", "Running VACUUM before the dump"],
      answer: 1,
      explanation: "Roles and tablespaces are cluster-wide objects that pg_dump does not include.",
    },
    {
      id: "q-br-pitr",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are required for point-in-time recovery to 14:31 today?",
      options: ["A base backup that finished before 14:31", "Archived WAL continuous from that backup's start up to 14:31", "A pg_dump taken after 14:31", "A recovery target and restore_command on the restore host"],
      answers: [0, 1, 3],
      explanation: "PITR replays WAL on top of a physical base backup. A logical dump cannot be combined with WAL replay.",
    },
    {
      id: "q-br-rpo",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "The only backup is a nightly pg_dump at 01:00. The server's disk dies at 18:00. What is the data loss?",
      options: ["None", "Up to a few seconds", "About 17 hours of changes", "Only uncommitted transactions"],
      answer: 2,
      explanation: "Without WAL archiving, the RPO equals the time since the last dump.",
    },
    {
      id: "q-br-signal",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "Since PostgreSQL 12, which file must you create in the data directory to make the server start in targeted archive recovery? (file name)",
      accepted: ["recovery.signal"],
      explanation: "`recovery.signal` triggers archive recovery (`standby.signal` starts a standby). Recovery settings live in postgresql.conf; recovery.conf no longer exists.",
    },
  ],

  recap: [
    "Logical backups (pg_dump/pg_restore) are portable and selective; physical backups (pg_basebackup) are fast and enable PITR.",
    "PITR = base backup + continuous WAL archive + recovery target; promotion creates a new timeline.",
    "pg_dump does not include roles: also run pg_dumpall --globals-only.",
    "PostgreSQL 17 adds native incremental base backups with summarize_wal and pg_combinebackup.",
    "Replicas are not backups; only regular, timed restore tests prove RPO and RTO.",
  ],

  flashcards: [
    { id: "fc-br-rpo-rto", kind: "definition", front: "RPO vs RTO", back: "RPO: maximum acceptable data loss (time). RTO: maximum acceptable time to restore service." },
    { id: "fc-br-pitr", kind: "concept", front: "What makes PITR possible?", back: "A physical base backup plus an unbroken archive of WAL segments, replayed up to a recovery target." },
    { id: "fc-br-dump-fd", kind: "syntax", front: "Parallel dump and restore", back: "`pg_dump -Fd -j 4 -f dir db` and `pg_restore -j 4 -d db dir`" },
    { id: "fc-br-globals", kind: "mistake", front: "What does pg_dump not include?", back: "Cluster-wide objects: roles (and passwords) and tablespaces. Use `pg_dumpall --globals-only`." },
    { id: "fc-br-incr", kind: "concept", front: "PostgreSQL 17 incremental backups", back: "`summarize_wal = on`, then `pg_basebackup --incremental=<manifest>`; restore by merging with `pg_combinebackup`." },
  ],

  references: [
    { label: "PostgreSQL: Backup and Restore", url: "https://www.postgresql.org/docs/current/backup.html" },
    { label: "PostgreSQL: Continuous Archiving and PITR", url: "https://www.postgresql.org/docs/current/continuous-archiving.html" },
    { label: "PostgreSQL: pg_dump", url: "https://www.postgresql.org/docs/current/app-pgdump.html" },
    { label: "PostgreSQL: pg_basebackup", url: "https://www.postgresql.org/docs/current/app-pgbasebackup.html" },
    { label: "pgBackRest User Guide", url: "https://pgbackrest.org/user-guide.html" },
  ],
};

export default backupAndRecovery;
