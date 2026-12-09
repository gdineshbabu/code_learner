import type { Lesson } from "@/types/content";

const hierarchiesAndTrees: Lesson = {
  slug: "hierarchies-and-trees",
  title: "Hierarchies and Trees: Adjacency Lists, Closure Tables, Materialised Paths and Nested Sets",
  level: "advanced",
  minutes: 45,
  summary: "Store and query trees (categories, org charts, threaded comments, folders) with the four classic relational encodings, and choose between them by read/write pattern.",
  objectives: [
    "Model a tree with an adjacency list and query it with a recursive CTE",
    "Build and maintain a closure table for fast subtree and ancestor queries",
    "Use materialised paths (text or ltree) and understand nested sets and their write cost",
    "Prevent cycles and choose an encoding from the workload's read/write mix",
  ],
  keyConcepts: ["Adjacency list", "Recursive CTE", "Closure table", "Materialised path", "ltree", "Nested sets", "Cycle detection", "Subtree query", "Ancestor query"],

  what: `A **hierarchy** (or tree) is data where each item has at most one parent and any number of children: product categories, an org chart, folders, threaded comments, bill-of-materials parts, geographic regions (country → region → city).

Relational tables are flat, so a tree must be **encoded**. There are four classic encodings:

1. **Adjacency list:** each row stores \`parent_id\`. Simple and normalised; queries need recursion.
2. **Closure table:** a separate table stores *every* ancestor–descendant pair with its depth. Queries are plain joins; writes touch many rows.
3. **Materialised path:** each row stores its full path from the root (\`'1.4.9'\`). Subtree queries are prefix matches.
4. **Nested sets:** each row stores \`lft\`/\`rgt\` numbers from a depth-first walk. Subtree queries are range checks; inserts renumber half the tree.

A **graph** (a node may have several parents, like "product is in several categories" or a DAG of task dependencies) needs an edge table instead; most techniques here generalise to it.`,

  why: `Trees show up in almost every product, and the naive implementations fail in predictable ways:

- An app that loads a category tree with **one query per level** (the N+1 problem, in tree form) does 6 round trips for a 6-level tree and thousands for a comment thread.
- Fetching "all products in *Electronics* including subcategories" is impossible with a single non-recursive join on \`parent_id\`, so teams copy a \`root_category\` column everywhere and it drifts.
- A bad \`UPDATE\` that sets a node's parent to one of its own descendants creates a **cycle**: recursive queries then loop until they hit a limit and pages time out.
- Nested sets chosen for fast reads can make a single insert rewrite half the table under lock.

Choosing the encoding deliberately, based on how often the tree is read, written and moved, avoids all of these.`,

  how: `Each encoding trades **write simplicity** against **read simplicity**:

- **Adjacency list** writes one row per change. Reading a subtree uses \`WITH RECURSIVE\`: the *anchor* query selects the start node, the *recursive* part joins children onto the rows found so far, and PostgreSQL repeats until no new rows appear (a breadth-first working-table loop).
- **Closure table** stores the transitive closure. Inserting a leaf adds one row per ancestor (copy the parent's ancestor rows with \`depth + 1\`, plus a self-row). Reading a subtree is \`WHERE ancestor = X\`, indexed and non-recursive. Moving a subtree deletes and re-inserts the cross-pairs.
- **Materialised path** stores the ancestor chain as a string or \`ltree\`. Subtree = \`path LIKE '1.4.%'\` (or \`path <@ '1.4'\` with ltree and a GiST index). Moving a subtree rewrites the path prefix of every descendant.
- **Nested sets** number nodes during a depth-first traversal; a node's descendants are exactly the nodes whose \`lft\` lies between its \`lft\` and \`rgt\`. Inserting shifts every \`lft\`/\`rgt\` to the right of the insertion point.

Many production schemas **combine** them: \`parent_id\` as the source of truth (easy to constrain with a foreign key) plus a closure table or path maintained by triggers or the application for fast reads.`,

  subtopics: [
    {
      title: "Adjacency list + recursive CTE (the default)",
      body: `Store \`parent_id REFERENCES same_table(id)\`. The foreign key guarantees parents exist; \`ON DELETE\` decides what happens to children (\`RESTRICT\` for categories, \`CASCADE\` for comment threads).

A recursive CTE walks the tree in one statement. Carry extra columns through the recursion to compute **depth**, **path** (for ordering and breadcrumbs) or aggregated values. Index \`parent_id\`: every recursion step looks up children by it.

This is the right default for most trees: they are usually small (hundreds to tens of thousands of nodes), shallow (under 10 levels), and PostgreSQL's recursive CTEs are fast enough. Switch to another encoding when profiling shows recursive queries on large trees are a bottleneck.`,
      code: {
        language: "sql",
        code: `WITH RECURSIVE subtree AS (
  SELECT id, name, parent_id, 0 AS depth
  FROM categories WHERE id = 1                -- anchor: start node
  UNION ALL
  SELECT c.id, c.name, c.parent_id, s.depth + 1
  FROM categories c
  JOIN subtree s ON c.parent_id = s.id        -- recursive step: children
)
SELECT * FROM subtree;`,
      },
    },
    {
      title: "Closure table",
      body: `A closure table \`category_tree(ancestor_id, descendant_id, depth)\` contains one row for every ancestor/descendant pair, including each node with itself at depth 0. A 3-level path A → B → C produces (A,A,0), (A,B,1), (A,C,2), (B,B,0), (B,C,1), (C,C,0).

- **Subtree of X:** \`WHERE ancestor_id = X\`.
- **Ancestors (breadcrumb) of Y:** \`WHERE descendant_id = Y ORDER BY depth DESC\`.
- **Direct children:** \`WHERE ancestor_id = X AND depth = 1\`.

Size is O(n × average depth), usually modest. It also works for DAGs (multiple parents), which path and nested-set encodings cannot represent. The cost is write complexity: inserts, deletes and moves must keep the table exactly in sync, ideally in the same transaction (or a trigger) as the \`parent_id\` change.`,
      code: {
        language: "sql",
        code: `-- Insert leaf :new under :parent
INSERT INTO category_tree (ancestor_id, descendant_id, depth)
SELECT ancestor_id, :new, depth + 1 FROM category_tree WHERE descendant_id = :parent
UNION ALL
SELECT :new, :new, 0;`,
      },
    },
    {
      title: "Materialised path and ltree",
      body: `Store the ids from the root down to the node: \`path = '1.2.7'\`. Subtree queries become prefix matches (\`path LIKE '1.2.%'\`, which can use a B-tree index created with \`text_pattern_ops\` or the C collation), depth is the number of separators, and sorting by path gives a depth-first display order.

PostgreSQL ships the **\`ltree\`** extension, a dedicated label-path type with operators such as \`<@\` (is descendant of), \`@>\` (is ancestor of), \`nlevel()\` and pattern queries (\`lquery\`), all indexable with GiST. It is the cleanest way to use paths in PostgreSQL.

Paths are compact and fast to read, but **moving** a node rewrites the path of every descendant, and nothing stops a path from disagreeing with \`parent_id\` unless you derive one from the other. Use ids, not names, in paths so renames do not cascade.`,
      code: {
        language: "sql",
        code: `CREATE EXTENSION IF NOT EXISTS ltree;
CREATE TABLE folder (id bigint PRIMARY KEY, name text NOT NULL, path ltree NOT NULL);
CREATE INDEX folder_path_gist ON folder USING gist (path);
SELECT * FROM folder WHERE path <@ '1.4';     -- subtree of node 4`,
      },
    },
    {
      title: "Nested sets",
      body: `Walk the tree depth-first and number each node on entry (\`lft\`) and exit (\`rgt\`). For \`Electronics(1,6) → Computers(2,3), Audio(4,5)\`, a node's descendants are those with \`lft BETWEEN parent.lft AND parent.rgt\`; leaf nodes have \`rgt = lft + 1\`; subtree size is \`(rgt - lft - 1) / 2\`.

Reads are excellent (a single range scan), but **every insert or move renumbers all nodes to its right**, which on a large table means a big UPDATE that locks many rows and bloats the table. Nested sets made sense in databases without recursive queries; today they fit only read-mostly trees that change rarely (a published taxonomy rebuilt in a batch job).`,
    },
    {
      title: "Preventing cycles",
      body: `A foreign key cannot stop \`UPDATE category SET parent_id = <its own grandchild>\`. Defences, from cheapest to strongest:

- \`CHECK (parent_id <> id)\` stops the one-node cycle only.
- In queries, use the SQL-standard **\`CYCLE\` clause** (PostgreSQL 14+) or track a visited-id array so a corrupt tree cannot cause an infinite loop.
- Enforce acyclicity on write with a **trigger** that walks the new parent's ancestors and raises if it finds the node itself. With a closure table the check is one lookup: the move is illegal if \`(node, new_parent)\` already exists as \`(ancestor, descendant)\`.
- Serialise moves (for example \`SELECT ... FOR UPDATE\` on the moved node or an advisory lock): two concurrent moves can each be legal alone but create a cycle together.`,
    },
  ],

  syntax: {
    body: "Adjacency list with a safe recursive query (depth, path and cycle protection):",
    code: {
      language: "sql",
      code: `CREATE TABLE category (
  id        bigint PRIMARY KEY,
  parent_id bigint REFERENCES category(id) ON DELETE RESTRICT,
  name      text NOT NULL,
  CHECK (parent_id <> id)
);
CREATE INDEX category_parent_idx ON category (parent_id);

WITH RECURSIVE tree AS (
  SELECT id, parent_id, name, 1 AS depth, name AS path
  FROM category WHERE parent_id IS NULL
  UNION ALL
  SELECT c.id, c.parent_id, c.name, t.depth + 1, t.path || ' > ' || c.name
  FROM category c JOIN tree t ON c.parent_id = t.id
) CYCLE id SET is_cycle USING visited     -- PostgreSQL 14+
SELECT path, depth FROM tree WHERE NOT is_cycle ORDER BY path;`,
    },
  },

  examples: [
    {
      id: "breadcrumbs",
      title: "Breadcrumbs: walking up an adjacency list",
      level: "basic",
      language: "sql",
      runnable: true,
      code: `-- Ancestors of 'Kitchen', from the root down (categories.parent_id is an adjacency list)
WITH RECURSIVE up AS (
  SELECT id, name, parent_id, 0 AS hops FROM categories WHERE name = 'Kitchen'
  UNION ALL
  SELECT c.id, c.name, c.parent_id, up.hops + 1
  FROM categories c JOIN up ON c.id = up.parent_id
)
SELECT string_agg(name, ' > ' ORDER BY hops DESC) AS breadcrumb FROM up;`,
      explanation: "The anchor selects the start node; each recursive step joins the *parent* of the rows found so far. Recursion stops at the root, whose `parent_id` is NULL and matches nothing. Ordering by `hops DESC` puts the root first: `Home > Kitchen`.",
    },
    {
      id: "subtree-products",
      title: "Products in a category and all its subcategories",
      level: "intermediate",
      language: "sql",
      runnable: true,
      code: `WITH RECURSIVE sub AS (
  SELECT id FROM categories WHERE name = 'Electronics'
  UNION ALL
  SELECT c.id FROM categories c JOIN sub ON c.parent_id = sub.id
)
SELECT p.name, p.price
FROM products p
WHERE p.category_id IN (SELECT id FROM sub)
ORDER BY p.price DESC
LIMIT 5;`,
      explanation: "The classic tree query: expand the subtree once, then use it as a set of ids. No product row stores its root category, so moving `Audio` under another parent is a one-row update and this query stays correct.",
    },
    {
      id: "closure-table",
      title: "Build and query a closure table",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `CREATE TABLE category_tree (
  ancestor_id   integer NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  descendant_id integer NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  depth         integer NOT NULL CHECK (depth >= 0),
  PRIMARY KEY (ancestor_id, descendant_id)
);
CREATE INDEX ON category_tree (descendant_id);

-- Populate from the adjacency list once
INSERT INTO category_tree
WITH RECURSIVE pairs AS (
  SELECT id AS ancestor_id, id AS descendant_id, 0 AS depth FROM categories
  UNION ALL
  SELECT p.ancestor_id, c.id, p.depth + 1
  FROM pairs p JOIN categories c ON c.parent_id = p.descendant_id
)
SELECT * FROM pairs;

-- Add a new leaf 'Headphones' under Audio (id 3): one row per ancestor + self
INSERT INTO categories (id, name, parent_id) VALUES (7, 'Headphones', 3);
INSERT INTO category_tree (ancestor_id, descendant_id, depth)
SELECT ancestor_id, 7, depth + 1 FROM category_tree WHERE descendant_id = 3
UNION ALL SELECT 7, 7, 0;

-- Subtree of Electronics without recursion
SELECT c.name, t.depth
FROM category_tree t JOIN categories c ON c.id = t.descendant_id
WHERE t.ancestor_id = 1
ORDER BY t.depth, c.name;`,
      explanation: "The recursive CTE runs once to seed the closure; after that, reads are ordinary indexed joins. Inserting a leaf copies the parent's ancestor rows with `depth + 1` plus a self-row, so `Headphones` appears at depth 2 under Electronics. `ON DELETE CASCADE` removes pairs when a category is deleted.",
    },
    {
      id: "materialised-path",
      title: "Materialised path with a plain text column",
      level: "advanced",
      language: "sql",
      runnable: true,
      code: `ALTER TABLE categories ADD COLUMN path text;

WITH RECURSIVE p AS (
  SELECT id, id::text AS path FROM categories WHERE parent_id IS NULL
  UNION ALL
  SELECT c.id, p.path || '.' || c.id FROM categories c JOIN p ON c.parent_id = p.id
)
UPDATE categories SET path = p.path FROM p WHERE categories.id = p.id;

CREATE INDEX categories_path_idx ON categories (path text_pattern_ops);

SELECT name, path,
       length(path) - length(replace(path, '.', '')) AS depth
FROM categories
WHERE path = '1' OR path LIKE '1.%'      -- subtree of Electronics
ORDER BY path;`,
      explanation: "The path is computed once from `parent_id`. Subtree queries are prefix matches that can use a `text_pattern_ops` B-tree index, and depth is the count of separators. The `path = '1' OR path LIKE '1.%'` form avoids the bug where `LIKE '1%'` would also match node `12`. In PostgreSQL the `ltree` extension offers the same idea with proper operators and GiST indexing.",
    },
    {
      id: "cycle-trigger",
      title: "Real world: a trigger that rejects cycles",
      level: "real-world",
      language: "sql",
      runnable: true,
      code: `CREATE FUNCTION prevent_category_cycle() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.parent_id IS NULL THEN RETURN NEW; END IF;
  IF EXISTS (
    WITH RECURSIVE up AS (
      SELECT id, parent_id FROM categories WHERE id = NEW.parent_id
      UNION
      SELECT c.id, c.parent_id FROM categories c JOIN up ON c.id = up.parent_id
    )
    SELECT 1 FROM up WHERE id = NEW.id
  ) THEN
    RAISE EXCEPTION 'moving % under % would create a cycle', NEW.id, NEW.parent_id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER categories_no_cycle
BEFORE UPDATE OF parent_id ON categories
FOR EACH ROW EXECUTE FUNCTION prevent_category_cycle();

CREATE FUNCTION try_sql(stmt text) RETURNS text LANGUAGE plpgsql AS $q$
BEGIN EXECUTE stmt; RETURN 'ok';
EXCEPTION WHEN others THEN RETURN SQLSTATE || ' ' || SQLERRM; END $q$;

SELECT try_sql('UPDATE categories SET parent_id = 2 WHERE id = 1') AS electronics_under_computers,
       try_sql('UPDATE categories SET parent_id = 4 WHERE id = 3') AS audio_under_home;`,
      explanation: "Before a parent change, the trigger walks *up* from the new parent. If it meets the node being moved, the new parent is one of its descendants and the move would create a cycle, so it raises `23514`. Moving Audio under Home is legal. `UNION` (not `UNION ALL`) makes the walk itself terminate even if the data were already corrupt. Concurrent moves still need serialising (row locks or an advisory lock).",
    },
  ],

  internals: `PostgreSQL evaluates \`WITH RECURSIVE\` with a **working table**: it runs the anchor query, puts the rows in the working table and the result, then repeatedly runs the recursive term against *only the rows produced in the previous iteration* until an iteration produces nothing. With \`UNION\` (instead of \`UNION ALL\`) it also discards rows already seen, which stops cycles at the cost of hashing every row.

Each iteration is a join between the working table and the base table, so an index on \`parent_id\` (for top-down walks) or the primary key (for bottom-up walks) turns every step into index lookups. The planner cannot estimate how many iterations will run and guesses row counts, which is one reason very large recursive queries can get poor plans.

A closure table replaces recursion with a single index range scan on \`(ancestor_id, …)\`, trading storage (n × depth rows) and write amplification for predictable reads. \`ltree\` stores paths in a compact binary form and its GiST operator class supports ancestor/descendant operators, so subtree queries become index scans. Nested sets turn subtree queries into B-tree range scans on \`lft\`, but insertions update O(n) rows, and every updated row is a new tuple version under MVCC (dead tuples, index updates, WAL).`,

  mistakes: [
    {
      title: "Loading a tree level by level from the application",
      explanation: "Querying children in a loop (one query per node or per level) causes N+1 round trips. Fetch the whole subtree with one recursive CTE (or a closure-table join) and assemble the tree in memory.",
      wrong: { language: "javascript", code: `async function load(id) {
  const children = await db.query("SELECT * FROM category WHERE parent_id = $1", [id]);
  for (const c of children.rows) c.children = await load(c.id);  // one query per node
  return children.rows;
}` },
      right: { language: "sql", code: `WITH RECURSIVE t AS (
  SELECT * FROM category WHERE id = $1
  UNION ALL
  SELECT c.* FROM category c JOIN t ON c.parent_id = t.id
)
SELECT * FROM t;  -- one round trip; build the nested structure in the app` },
    },
    {
      title: "Prefix-matching paths without a separator",
      explanation: "`path LIKE '1%'` also matches `'12.4'` and `'15'`. Match the node itself plus `prefix || '.%'`, or use ltree's `<@`, which understands labels.",
      wrong: { language: "sql", code: "SELECT * FROM category WHERE path LIKE '1%';" },
      right: { language: "sql", code: "SELECT * FROM category WHERE path = '1' OR path LIKE '1.%';" },
    },
    {
      title: "Trusting parent_id updates not to create cycles",
      explanation: "Foreign keys only check that the parent exists. An admin UI that lets users drag a folder into its own subfolder will create a cycle that breaks every recursive query. Validate moves in the database (trigger or closure-table check) and serialise concurrent moves.",
    },
    {
      title: "Picking nested sets for a frequently edited tree",
      explanation: "Nested sets make reads elegant but every insert renumbers a large part of the table. For comment threads, folders or org charts that change constantly, use an adjacency list (optionally with a closure table).",
    },
  ],

  bestPractices: [
    "Default to an adjacency list with an indexed `parent_id` foreign key; add a derived structure (closure table, ltree path) only when reads demand it.",
    "Keep exactly one **source of truth** (usually `parent_id`) and derive the others in the same transaction or by trigger, so they cannot disagree.",
    "Use ids rather than names in materialised paths so renaming a node touches one row.",
    "Protect recursive queries with `CYCLE`, `UNION` or a depth limit, and prevent cycles on write.",
    "Use an edge table (or closure table) when a node can have several parents; tree encodings assume a single parent.",
    "Choose ON DELETE behaviour per tree: RESTRICT for taxonomies, CASCADE for comment threads, or reparent children explicitly.",
  ],

  interview: [
    {
      question: "How would you store threaded comments so a whole thread loads in one query?",
      answer: "Store `parent_id` on each comment (adjacency list) plus `post_id` on every comment. Loading a thread is then `WHERE post_id = $1` without recursion, and the tree is built in memory from `parent_id`. If you need subtree operations (collapse a branch, count replies under a comment), add a materialised path or a closure table. Sorting by a path of zero-padded ids or timestamps gives depth-first display order directly.",
      level: "intermediate",
    },
    {
      question: "Compare adjacency list, closure table, materialised path and nested sets.",
      answer: "Adjacency list: one column, trivial writes and moves, FK-enforced, needs recursion for subtrees. Closure table: O(n·depth) extra rows, non-recursive indexed reads for ancestors and descendants, supports DAGs, writes and moves touch many rows. Materialised path: compact, fast prefix reads and natural ordering, moves rewrite all descendant paths, must be kept consistent with `parent_id`. Nested sets: fastest range reads, but inserts and moves renumber much of the table, so only for read-mostly trees.",
      level: "advanced",
    },
    {
      question: "How do you move a subtree in a closure table?",
      answer: "Inside one transaction: (1) check that the new parent is not inside the subtree (`(node, new_parent)` must not exist as ancestor/descendant); (2) delete every pair whose descendant is in the subtree and whose ancestor is outside it; (3) insert the cross product of the new parent's ancestors and the subtree's nodes, with `depth = a.depth + s.depth + 1`. Update `parent_id` in the same transaction.",
      level: "expert",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "reports-under-cto",
      title: "Everyone who reports to the CTO",
      difficulty: "medium",
      language: "sql",
      prompt: `\`employees.manager_id\` is an adjacency list. Return every employee **below** Omar Haddad (id 2), directly or indirectly, with their depth below him (direct reports have depth 1).

Return columns \`name\` and \`depth\`, ordered by \`depth\`, then \`name\`. Do not include Omar himself.`,
      requirements: ["Use WITH RECURSIVE", "Start from Omar's direct reports or from Omar himself", "Order by depth, then name"],
      starter: `SELECT name, 1 AS depth
FROM employees
WHERE manager_id = 2
ORDER BY depth, name;`,
      hints: [
        "The starter only finds direct reports. You need to repeat the step for their reports.",
        "Anchor: employees with `manager_id = 2` at depth 1. Recursive term: join `employees e ON e.manager_id = r.id` with `r.depth + 1`.",
      ],
      tests: [
        { description: "all four reports with depth", orderMatters: true, expected: [{ name: "Priya Nair", depth: 1 }, { name: "Lucas Weber", depth: 2 }, { name: "Sofia Alvarez", depth: 2 }, { name: "Tom Becker", depth: 2 }] },
        { description: "indirect reports are included", hidden: true, orderMatters: true, expected: [{ name: "Priya Nair", depth: 1 }, { name: "Lucas Weber", depth: 2 }, { name: "Sofia Alvarez", depth: 2 }, { name: "Tom Becker", depth: 2 }] },
      ],
      solution: `WITH RECURSIVE reports AS (
  SELECT id, name, 1 AS depth FROM employees WHERE manager_id = 2
  UNION ALL
  SELECT e.id, e.name, r.depth + 1
  FROM employees e JOIN reports r ON e.manager_id = r.id
)
SELECT name, depth FROM reports ORDER BY depth, name;`,
      explanation: "The anchor yields Priya (depth 1). The recursive step finds employees managed by anyone already in `reports`, adding one to the depth, so Lucas, Sofia and Tom appear at depth 2. The next iteration finds nobody and recursion stops.",
    },
    {
      kind: "code",
      id: "products-per-root",
      title: "Count products per top-level category",
      difficulty: "hard",
      language: "sql",
      prompt: `Products are attached to leaf or intermediate categories. Report how many products fall under each **root** category (a category with \`parent_id IS NULL\`), including products in any subcategory.

Return \`root\` (the root category name) and \`products\` (count), ordered by \`root\`.`,
      requirements: ["Carry the root id or name through the recursion", "Include products attached directly to the root", "Order by root name"],
      starter: `SELECT c.name AS root, count(p.id) AS products
FROM categories c
LEFT JOIN products p ON p.category_id = c.id
WHERE c.parent_id IS NULL
GROUP BY c.name
ORDER BY root;`,
      hints: [
        "The starter counts only products attached directly to the roots, so Electronics shows 0.",
        "Start the recursion at roots with `id AS root_id, name AS root`, and carry `root` unchanged into every descendant row.",
        "Then join products on `category_id = tree.id` and group by `root`.",
      ],
      tests: [
        { description: "counts include subcategories", orderMatters: true, expected: [{ root: "Books", products: 3 }, { root: "Electronics", products: 8 }, { root: "Home", products: 4 }] },
        { description: "every product is counted exactly once", hidden: true, orderMatters: true, expected: [{ root: "Books", products: 3 }, { root: "Electronics", products: 8 }, { root: "Home", products: 4 }] },
      ],
      solution: `WITH RECURSIVE tree AS (
  SELECT id, name AS root FROM categories WHERE parent_id IS NULL
  UNION ALL
  SELECT c.id, t.root FROM categories c JOIN tree t ON c.parent_id = t.id
)
SELECT t.root, count(p.id) AS products
FROM tree t
LEFT JOIN products p ON p.category_id = t.id
GROUP BY t.root
ORDER BY t.root;`,
      explanation: "Carrying the root's name through the recursion labels every category with the root it belongs to. Joining products to that labelled set and grouping by root counts Computers + Audio products under Electronics (8), Home + Kitchen under Home (4), and Books (3). `count(p.id)` ignores the NULLs produced by categories without products.",
    },
    {
      kind: "self-check",
      id: "folder-tree-design",
      title: "Design a folder tree for a document app",
      difficulty: "expert",
      language: "sql",
      prompt: `A document app has folders nested to any depth (typically under 15 levels, up to 2 million folders per large customer). Users frequently open a folder and see its breadcrumb, search "within this folder and subfolders", and occasionally drag a folder to a new parent.

Design the schema (DDL) and the SQL for: breadcrumb, subtree search, and move.`,
      requirements: ["Pick an encoding (or combination) and justify it against the workload", "Show DDL with keys, foreign keys and indexes", "Show the move operation and how it stays consistent and cycle-free"],
      hints: [
        "Subtree search across millions of rows is the hot read; moves are rare.",
        "`parent_id` as the source of truth plus a closure table (or ltree path) for reads is a common combination.",
        "For the move, check the new parent is not a descendant, then rewrite the closure rows or path prefixes in one transaction.",
      ],
      checklist: [
        "`folder` has `parent_id` referencing `folder(id)` and an index on it",
        "A derived structure (closure table with PK (ancestor_id, descendant_id) and an index on descendant_id, or an ltree path with a GiST index) supports subtree search without recursion",
        "Breadcrumb query returns ancestors ordered root-first",
        "Move runs in a single transaction, rejects moving a folder under its own descendant, and updates both parent_id and the derived structure",
        "Concurrent moves are serialised (row lock or advisory lock)",
      ],
      solution: `CREATE TABLE folder (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id bigint NOT NULL,
  parent_id bigint REFERENCES folder(id) ON DELETE CASCADE,
  name      text NOT NULL,
  UNIQUE (parent_id, name)
);
CREATE INDEX ON folder (parent_id);

CREATE TABLE folder_tree (
  ancestor_id   bigint NOT NULL REFERENCES folder(id) ON DELETE CASCADE,
  descendant_id bigint NOT NULL REFERENCES folder(id) ON DELETE CASCADE,
  depth         int    NOT NULL,
  PRIMARY KEY (ancestor_id, descendant_id)
);
CREATE INDEX ON folder_tree (descendant_id, depth);

-- Breadcrumb
SELECT f.id, f.name FROM folder_tree t JOIN folder f ON f.id = t.ancestor_id
WHERE t.descendant_id = $1 ORDER BY t.depth DESC;

-- Search in subtree
SELECT d.* FROM document d
JOIN folder_tree t ON t.descendant_id = d.folder_id
WHERE t.ancestor_id = $1 AND d.title ILIKE '%' || $2 || '%';

-- Move $node under $new_parent
BEGIN;
SELECT pg_advisory_xact_lock(hashtext('folder-move'));
-- reject cycles
SELECT 1 FROM folder_tree WHERE ancestor_id = $node AND descendant_id = $new_parent; -- must return no row
DELETE FROM folder_tree
WHERE descendant_id IN (SELECT descendant_id FROM folder_tree WHERE ancestor_id = $node)
  AND ancestor_id NOT IN (SELECT descendant_id FROM folder_tree WHERE ancestor_id = $node);
INSERT INTO folder_tree (ancestor_id, descendant_id, depth)
SELECT a.ancestor_id, s.descendant_id, a.depth + s.depth + 1
FROM folder_tree a CROSS JOIN folder_tree s
WHERE a.descendant_id = $new_parent AND s.ancestor_id = $node;
UPDATE folder SET parent_id = $new_parent WHERE id = $node;
COMMIT;`,
      explanation: "`parent_id` stays the FK-enforced source of truth; the closure table makes the hot reads (breadcrumb, subtree search) single indexed joins at a storage cost of rows × depth. The rare move is a bounded set of deletes and inserts in one transaction, guarded against cycles with a single closure lookup and serialised with an advisory lock. An ltree path with a GiST index is an equally valid answer if justified.",
    },
  ],

  quiz: [
    {
      id: "q-recursive-stop",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "When does a `WITH RECURSIVE` query stop iterating?",
      options: ["After a fixed 100 iterations", "When an iteration of the recursive term produces no new rows", "When the anchor query returns no rows", "When it reaches a row with a NULL parent"],
      answer: 1,
      optionNotes: ["There is no built-in iteration limit; that is why cycles loop forever.", null, "The anchor runs only once.", "NULL parents simply match nothing in the join, which leads to an empty iteration; the rule is the empty iteration."],
      explanation: "The recursive term runs against the previous iteration's rows; when it yields nothing, evaluation ends.",
    },
    {
      id: "q-closure-rows",
      format: "text",
      category: "output",
      difficulty: "medium",
      prompt: "A closure table (including self-rows at depth 0) stores a single chain A → B → C → D. How many rows does it contain?",
      accepted: ["10", "ten"],
      explanation: "Self-rows: 4. Depth 1: AB, BC, CD (3). Depth 2: AC, BD (2). Depth 3: AD (1). Total 4 + 3 + 2 + 1 = 10.",
    },
    {
      id: "q-path-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Paths are stored as `'1.4.9'`. What is wrong with `WHERE path LIKE '1%'` for \"subtree of node 1\"?",
      options: ["Nothing", "It also matches nodes whose path starts with 12, 15, 100 …", "LIKE cannot use indexes", "It excludes node 1 itself"],
      answer: 1,
      explanation: "Without the separator, any path beginning with the digit 1 matches. Use `path = '1' OR path LIKE '1.%'`, or ltree's `<@`.",
    },
    {
      id: "q-encoding-choice",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A product can belong to several categories, and categories can appear under several parent categories. Which encoding still works?",
      options: ["Nested sets", "Materialised path", "Closure table / edge table", "A single parent_id column"],
      answer: 2,
      explanation: "With multiple parents the structure is a DAG, not a tree. Nested sets, single paths and a single `parent_id` assume one parent; an edge table (with a closure table for fast reachability) handles DAGs.",
    },
    {
      id: "q-fk-cycles",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A self-referencing foreign key on `parent_id` prevents cycles in the tree.",
      answer: false,
      explanation: "The FK only checks that the parent row exists. Cycle prevention needs a trigger, a closure-table check, or application logic with serialisation.",
    },
  ],

  recap: [
    "Adjacency list (`parent_id`) + recursive CTE is the simple, normalised default.",
    "Closure tables store every ancestor/descendant pair: fast non-recursive reads, more complex writes, works for DAGs.",
    "Materialised paths (text or `ltree`) give fast prefix reads but moves rewrite descendants; nested sets are for read-mostly trees only.",
    "Keep one source of truth and derive the rest in the same transaction.",
    "Foreign keys do not prevent cycles: guard writes and protect recursive queries with `CYCLE`/`UNION`.",
  ],

  flashcards: [
    { id: "fc-adjacency", kind: "definition", front: "Adjacency list?", back: "Each row stores its parent's id (`parent_id`). Simple writes; subtree reads need recursion." },
    { id: "fc-closure", kind: "definition", front: "Closure table?", back: "Table of every (ancestor, descendant, depth) pair, including self-pairs. Subtree = `WHERE ancestor_id = X`." },
    { id: "fc-ltree", kind: "syntax", front: "ltree subtree query?", back: "`WHERE path <@ '1.4'` with a GiST index on `path`." },
    { id: "fc-nested", kind: "mistake", front: "Main drawback of nested sets?", back: "Inserting or moving a node renumbers `lft`/`rgt` for a large part of the table." },
    { id: "fc-cycle", kind: "syntax", front: "Stop a recursive CTE looping on corrupt data (PG 14+)?", back: "`... ) CYCLE id SET is_cycle USING path` and filter `WHERE NOT is_cycle`." },
  ],

  references: [
    { label: "PostgreSQL: WITH Queries (Recursive CTEs, CYCLE clause)", url: "https://www.postgresql.org/docs/current/queries-with.html" },
    { label: "PostgreSQL: ltree", url: "https://www.postgresql.org/docs/current/ltree.html" },
    { label: "PostgreSQL: Pattern Matching (LIKE)", url: "https://www.postgresql.org/docs/current/functions-matching.html" },
  ],
};

export default hierarchiesAndTrees;
