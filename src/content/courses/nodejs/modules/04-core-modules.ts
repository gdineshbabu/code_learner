import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: File system                                                        */
/* -------------------------------------------------------------------------- */

const fileSystem: Lesson = {
  slug: "file-system",
  title: "The File System Module (node:fs)",
  level: "intermediate",
  minutes: 35,
  summary: "Read, write, list and watch files with node:fs: the sync, callback and promise APIs, error codes, atomic writes, directory traversal and when to switch to streams.",
  objectives: [
    "Choose between the synchronous, callback and promise-based fs APIs",
    "Handle fs errors by `error.code` (ENOENT, EEXIST, EACCES, EMFILE)",
    "Write files safely with flags and the write-then-rename pattern",
    "Traverse directories and know when to use streams instead of readFile",
  ],
  keyConcepts: ["fs/promises", "File descriptors and FileHandle", "Flags (r, w, a, wx)", "Error codes", "Atomic rename", "TOCTOU", "readdir recursive", "fs.watch"],

  what: `\`node:fs\` is Node's interface to the operating system's file system: reading and writing files, creating directories, inspecting metadata (\`stat\`), changing permissions, watching for changes, and opening file descriptors.

Almost every function exists in **three styles**:

| Style | Import | Example | Runs on |
|---|---|---|---|
| Promise | \`node:fs/promises\` | \`await readFile(p, "utf8")\` | thread pool |
| Callback | \`node:fs\` | \`readFile(p, "utf8", (err, data) => …)\` | thread pool |
| Synchronous | \`node:fs\` | \`readFileSync(p, "utf8")\` | main thread (blocks) |

For large files, \`fs.createReadStream\` / \`createWriteStream\` process data in chunks (see the *Streams* lesson).`,

  why: `Files are everywhere in backend work: configuration, uploads, logs, generated reports, caches, static assets and CLI tooling. Getting file handling wrong causes real incidents:

- \`readFileSync\` in a request handler blocks every other request.
- Reading a 2 GB log with \`readFile\` exhausts memory (and fails beyond the ~2 GiB Buffer limit).
- A crash halfway through \`writeFile\` leaves a **truncated config file**, and the service cannot restart.
- Checking \`existsSync\` before opening creates a race condition (another process can delete the file in between).
- Opening thousands of files at once hits the OS file-descriptor limit (\`EMFILE: too many open files\`).`,

  how: `An async call such as \`readFile(path)\` goes through these steps:

1. Node validates arguments in JavaScript and calls the C++ binding.
2. A libuv request is queued on the **thread pool**; a worker thread calls \`open()\`, \`fstat()\` (to size the buffer), \`read()\` in a loop, and \`close()\`.
3. The completion is delivered in the poll phase; the promise resolves with a \`Buffer\`, or a string if you passed an encoding.

Errors are \`Error\` objects with a \`code\` (\`ENOENT\`), \`errno\`, \`syscall\` (\`open\`) and \`path\`. Always branch on \`err.code\`, never on the message text.

Writes use **flags**: \`"w"\` (create or truncate, the default for \`writeFile\`), \`"a"\` (append), \`"wx"\` (create, fail with \`EEXIST\` if it exists: an atomic "create if absent"), \`"r+"\` (read/write, must exist). \`writeFile\` resolves when the data has been handed to the OS, not necessarily when it is on disk; call \`filehandle.sync()\` (fsync) when durability matters.

**Atomic replacement**: write to a temporary file in the same directory, then \`rename()\` it over the target. On POSIX file systems \`rename\` within one file system is atomic, so readers see either the old or the new file, never a half-written one.`,

  subtopics: [
    {
      title: "The promise API and FileHandle",
      body: `\`node:fs/promises\` is the modern default. It works naturally with \`async\`/\`await\`, \`try/catch\` and \`AbortSignal\` (\`readFile(p, { signal })\`). \`open()\` returns a \`FileHandle\` with methods like \`read\`, \`write\`, \`stat\`, \`readLines()\` and \`close()\`. Always close handles in \`finally\` (or use \`await using\` with explicit resource management where supported), otherwise descriptors leak until garbage collection.`,
      code: {
        language: "javascript",
        code: `import { open } from "node:fs/promises";

const file = await open("./access.log");
try {
  let errors = 0;
  for await (const line of file.readLines()) {
    if (line.includes(" 500 ")) errors++;
  }
  console.log("500 responses:", errors);
} finally {
  await file.close();
}`,
      },
    },
    {
      title: "Error codes you must handle",
      body: `| Code | Meaning | Typical handling |
|---|---|---|
| \`ENOENT\` | No such file or directory | Return 404, use defaults, create it |
| \`EEXIST\` | Already exists (\`wx\`, \`mkdir\` without \`recursive\`) | Treat as success or pick another name |
| \`EACCES\` / \`EPERM\` | Permission denied | Fail loudly; check user/container permissions |
| \`EISDIR\` / \`ENOTDIR\` | Path is (not) a directory | Validate input |
| \`EMFILE\` | Too many open files (process fd limit) | Limit concurrency; raise \`ulimit -n\` |
| \`ENOSPC\` | Disk full | Alert; stop writing |

Avoid **check-then-act** (TOCTOU): instead of \`if (existsSync(p)) readFile(p)\`, just call \`readFile\` and handle \`ENOENT\`.`,
    },
    {
      title: "Directories: mkdir, readdir, rm, cp, glob",
      body: `- \`mkdir(dir, { recursive: true })\` creates parent folders and does not fail if the directory exists.
- \`readdir(dir, { withFileTypes: true })\` returns \`Dirent\` objects (\`isFile()\`, \`isDirectory()\`) without an extra \`stat\` per entry; \`{ recursive: true }\` lists a whole tree (Node 20+).
- \`rm(path, { recursive: true, force: true })\` is \`rm -rf\`; \`cp(src, dest, { recursive: true })\` copies trees.
- \`fs.glob("src/**/*.ts")\` (Node 22+) matches files by pattern without a dependency.
- \`stat\` returns size, timestamps (\`mtimeMs\`) and mode; \`lstat\` does not follow symlinks.`,
    },
    {
      title: "Watching files",
      body: `\`fs.watch(path, { recursive })\` uses OS notification APIs (inotify on Linux, FSEvents on macOS, ReadDirectoryChangesW on Windows), so it does **not** use the thread pool. Events can be duplicated or coalesced and file names may be missing on some platforms, so debounce and re-\`stat\` instead of trusting each event. \`fs.watchFile\` polls with \`stat\` and is slower but works on network file systems. \`node --watch\` is built on these APIs.`,
    },
    {
      title: "readFile vs streams",
      body: `\`readFile\` loads the entire file into memory. That is fine for configuration and small assets. For large or unbounded files (logs, uploads, exports), use streams: \`createReadStream(path)\` reads in 64 KiB chunks and \`pipeline()\` applies backpressure, so memory stays constant regardless of file size.`,
    },
  ],

  syntax: {
    body: "The most common operations with the promise API:",
    code: {
      language: "javascript",
      code: `import { readFile, writeFile, appendFile, mkdir, readdir, stat, rm, rename } from "node:fs/promises";

const text = await readFile("config.json", "utf8");       // string (Buffer without encoding)
await writeFile("out/report.txt", "hello\\n");              // create or truncate
await writeFile("lock", String(process.pid), { flag: "wx" }); // fail if it exists
await appendFile("app.log", "started\\n");
await mkdir("out/images", { recursive: true });
const entries = await readdir("out", { withFileTypes: true });
const { size, mtimeMs } = await stat("config.json");
await rename("out/report.txt.tmp", "out/report.txt");      // atomic replace
await rm("tmp", { recursive: true, force: true });`,
    },
  },

  examples: [
    {
      id: "error-code-handling",
      title: "Branching on error codes (modelled)",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A fake readFile that fails like Node does, so the pattern runs anywhere.
const disk = { "/app/config.json": '{"port":8080}' };
async function readFile(path) {
  if (!(path in disk)) {
    const err = new Error(\`ENOENT: no such file or directory, open '\${path}'\`);
    err.code = "ENOENT";
    err.syscall = "open";
    err.path = path;
    throw err;
  }
  return disk[path];
}

async function loadConfig(path) {
  try {
    return JSON.parse(await readFile(path));
  } catch (err) {
    if (err.code === "ENOENT") return { port: 3000 }; // missing file: use defaults
    throw err;                                        // anything else is a real problem
  }
}

console.log(await loadConfig("/app/config.json"));
console.log(await loadConfig("/app/missing.json"));`,
      expectedOutput: `{ port: 8080 }
{ port: 3000 }`,
      explanation: "Real Node errors carry `code`, `syscall` and `path`. Handling only the specific code you expect (`ENOENT`) and re-throwing the rest prevents hiding permission errors or corrupted JSON behind a silent default.",
    },
    {
      id: "walk-tree",
      title: "Recursive directory traversal (modelled with an object tree)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Directories are objects, files are sizes in bytes.
const tree = {
  src: { "index.js": 1200, lib: { "db.js": 800, "cache.js": 400 } },
  "package.json": 300,
  node_modules: { express: { "index.js": 5000 } },
};

function* walk(dir, prefix = "") {
  for (const [name, entry] of Object.entries(dir)) {
    const path = prefix ? prefix + "/" + name : name;
    if (typeof entry === "object") {
      if (name === "node_modules") continue; // skip like a real tool would
      yield* walk(entry, path);
    } else {
      yield { path, size: entry };
    }
  }
}

for (const file of walk(tree)) console.log(file.path, file.size);`,
      expectedOutput: `src/index.js 1200
src/lib/db.js 800
src/lib/cache.js 400
package.json 300`,
      explanation: "A generator yields files lazily, so callers can stop early and memory stays small. In Node the same shape is written with `readdir(dir, { withFileTypes: true })` and `entry.isDirectory()`, or simply `readdir(dir, { recursive: true })` / `fs.glob` when you do not need to prune folders.",
    },
    {
      id: "atomic-write",
      title: "Advanced: atomic, durable JSON writes",
      level: "advanced",
      language: "javascript",
      filename: "atomic-write.mjs",
      code: `import { open, rename, rm } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

export async function writeJsonAtomic(file, data) {
  const tmp = path.join(path.dirname(file), \`.\${path.basename(file)}.\${randomUUID()}.tmp\`);
  const handle = await open(tmp, "wx");          // fail if the temp name exists
  try {
    await handle.writeFile(JSON.stringify(data, null, 2));
    await handle.sync();                         // flush to disk (fsync)
  } finally {
    await handle.close();
  }
  try {
    await rename(tmp, file);                     // atomic replace on POSIX
  } catch (err) {
    await rm(tmp, { force: true });
    throw err;
  }
}

await writeJsonAtomic("./state.json", { version: 2 });
console.log("saved");
// saved`,
      explanation: "Writing directly to `state.json` truncates it first; a crash mid-write leaves a broken file. Writing a temp file in the **same directory** (rename across file systems is not atomic and fails with `EXDEV`), syncing it, then renaming guarantees readers see the old or the new version. Libraries such as `write-file-atomic` implement this pattern.",
    },
    {
      id: "count-lines-stream",
      title: "Real-world: counting lines in a large log without loading it",
      level: "real-world",
      language: "javascript",
      filename: "count-errors.mjs",
      code: `import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

const rl = createInterface({ input: createReadStream("/var/log/app.log"), crlfDelay: Infinity });

let total = 0, errors = 0;
for await (const line of rl) {
  total++;
  if (line.includes('"level":"error"')) errors++;
}
console.log(\`\${errors} errors in \${total} lines\`);
// For a 3 GB log: "1834 errors in 12000000 lines", with memory usage flat at a few MB.`,
      explanation: "`readFile` on a multi-gigabyte file would allocate the whole file (and fail above the Buffer size limit). Streaming through `readline` processes 64 KiB at a time, so memory is constant and the event loop stays responsive between chunks.",
    },
  ],

  internals: `### Why fs uses the thread pool

POSIX \`read()\` on a regular file blocks until the data is available; epoll/kqueue always report regular files as "ready", so readiness-based I/O does not help. libuv therefore runs each fs operation as a work item on its thread pool (default 4 threads). \`readFile\` is implemented as several pool round-trips (open, fstat, read chunks, close), which is why many concurrent \`readFile\` calls compete with crypto and DNS lookups.

### File descriptors

Every open file, socket and pipe uses a **file descriptor** (an integer index into the process's table). Linux defaults to a soft limit of 1024 in many environments (containers often set higher). \`EMFILE\` means you hit that limit; bounded concurrency is the fix, not retry loops. \`FileHandle\` objects that are garbage-collected without \`close()\` are closed automatically with a warning, which is a sign of a leak.

### Caching and durability

The kernel's **page cache** serves repeated reads from memory and buffers writes. \`writeFile\` resolving means the kernel has the data, not the disk; a power loss can still lose it. \`fsync\` (\`handle.sync()\`) forces it to storage. Databases and atomic-write libraries also fsync the **directory** after rename to persist the new directory entry.`,

  mistakes: [
    {
      title: "Checking existence before acting (TOCTOU race)",
      explanation: "Between `existsSync` and `readFile`, another process can create or delete the file. Act directly and handle the error code; for exclusive creation use the `wx` flag.",
      wrong: { language: "javascript", code: `if (!fs.existsSync(lock)) {\n  fs.writeFileSync(lock, pid); // two processes can both get here\n}` },
      right: { language: "javascript", code: `try {\n  await writeFile(lock, pid, { flag: "wx" }); // atomic create-if-absent\n} catch (err) {\n  if (err.code !== "EEXIST") throw err;\n  console.log("already locked");\n}` },
    },
    {
      title: "Resolving paths relative to the working directory",
      explanation: "Relative paths in fs calls are resolved against `process.cwd()`, which depends on where the process was started, not where the file lives. Build paths from `import.meta.dirname` (ESM) or `__dirname` (CJS).",
      wrong: { language: "javascript", code: `await readFile("./templates/email.html"); // breaks when started from another folder` },
      right: { language: "javascript", code: `await readFile(path.join(import.meta.dirname, "templates", "email.html"));` },
    },
    {
      title: "Reading huge files with readFile",
      explanation: "`readFile` buffers everything in memory. Use `createReadStream`, `FileHandle.readLines()` or `readline` for files of unknown or large size.",
    },
    {
      title: "Unbounded parallel file operations",
      explanation: "`Promise.all(paths.map(readFile))` with 50,000 paths opens too many descriptors (`EMFILE`) and floods the thread pool. Process with a concurrency limit.",
    },
  ],

  bestPractices: [
    "Use `node:fs/promises` in application code; keep `*Sync` calls for startup and CLI scripts.",
    "Handle errors by `err.code`, and re-throw codes you do not expect.",
    "Write important files atomically (temp file + `rename`), and fsync when durability matters.",
    "Build paths from `import.meta.dirname`, never from the current working directory.",
    "Stream large files; bound concurrency of bulk file operations.",
    "Never pass unsanitised user input as a path (see path traversal in the next lesson).",
  ],

  interview: [
    {
      question: "What is the difference between fs.readFile, fs.readFileSync and fs.promises.readFile?",
      answer: "All three read an entire file. readFileSync blocks the main thread until done and returns the data. readFile (callback) and fs.promises.readFile run the system calls on libuv's thread pool and deliver the result via callback or promise, leaving the event loop free. The promise API integrates with async/await and AbortSignal and is the recommended style.",
      level: "beginner",
    },
    {
      question: "How do you safely update a configuration file so that a crash never leaves it corrupted?",
      answer: "Write the new contents to a temporary file in the same directory (using the wx flag), fsync it, close it, then rename it over the original. rename within one file system is atomic on POSIX, so readers see either the old or the new file. Optionally fsync the directory to persist the rename.",
      level: "intermediate",
    },
    {
      question: "What does EMFILE mean and how do you fix it?",
      answer: "The process has reached its open file descriptor limit (files, sockets and pipes all count). Fix the cause by limiting concurrent file operations, closing handles in finally blocks and reusing connections; raising the limit (ulimit -n, container settings) only buys headroom.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "summarize-tree",
      title: "Summarise a directory tree",
      difficulty: "easy",
      language: "javascript",
      prompt: "A directory tree is modelled as an object: keys are names, values are either a number (a file's size in bytes) or another object (a subdirectory). Write `summarize(tree)` returning `{ files, dirs, bytes }`, counting all nested files and subdirectories (not counting the root itself).",
      requirements: ["Recurse into subdirectories", "Count files and directories separately", "Sum file sizes"],
      input: `summarize({ a: 10, src: { b: 20, lib: { c: 30 } } })`,
      expectedOutput: `{ files: 3, dirs: 2, bytes: 60 }`,
      starter: `function summarize(tree) {
  let files = 0, dirs = 0, bytes = 0;
  for (const value of Object.values(tree)) {
    if (typeof value === "number") {
      files++;
      bytes += value;
    }
  }
  return { files, dirs, bytes };
}
`,
      hints: [
        "When a value is an object, it is a directory: count it and recurse.",
        "Add the nested summary's counts to your running totals.",
      ],
      tests: [
        { description: "nested tree", call: `summarize({ a: 10, src: { b: 20, lib: { c: 30 } } })`, expected: { files: 3, dirs: 2, bytes: 60 } },
        { description: "empty directory", call: `summarize({})`, expected: { files: 0, dirs: 0, bytes: 0 } },
        { description: "empty subdirectories count as dirs", call: `summarize({ logs: {}, tmp: { cache: {} } })`, expected: { files: 0, dirs: 3, bytes: 0 } },
        { description: "zero-byte files count", call: `summarize({ ".keep": 0, a: { ".keep": 0 } })`, expected: { files: 2, dirs: 1, bytes: 0 }, hidden: true },
      ],
      solution: `function summarize(tree) {
  let files = 0, dirs = 0, bytes = 0;
  for (const value of Object.values(tree)) {
    if (typeof value === "number") {
      files++;
      bytes += value;
    } else {
      dirs++;
      const sub = summarize(value);
      files += sub.files;
      dirs += sub.dirs;
      bytes += sub.bytes;
    }
  }
  return { files, dirs, bytes };
}`,
      explanation: "Directory traversal is naturally recursive: each subdirectory contributes its own totals. In Node you would replace `Object.values` with `readdir(dir, { withFileTypes: true })` and `typeof value === \"number\"` with `dirent.isFile()`, then `stat` files for sizes, ideally with bounded concurrency.",
    },
    {
      kind: "code",
      id: "atomic-write-mock",
      title: "Atomic write against an injected fs",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`async function writeAtomic(fs, path, data)\` using an injected promise-based \`fs\` object with \`writeFile(path, data)\`, \`rename(from, to)\` and \`unlink(path)\`.

1. Write \`data\` to \`path + ".tmp"\`.
2. Rename the temp file to \`path\`.
3. If **either** step fails, try to \`unlink\` the temp file (ignore errors from unlink) and re-throw the original error.`,
      requirements: ["Never write directly to the target path", "Clean up the temp file on failure", "Re-throw the original error"],
      starter: `async function writeAtomic(fs, path, data) {
  await fs.writeFile(path, data);
}
`,
      hints: [
        "Wrap both steps in one `try` block.",
        "In `catch (err)`, call `await fs.unlink(tmp).catch(() => {})` and then `throw err`.",
      ],
      tests: [
        {
          description: "writes temp then renames",
          call: `(async () => { const ops = []; const fs = { writeFile: async (p) => ops.push("write " + p), rename: async (a, b) => ops.push("rename " + a + " -> " + b), unlink: async (p) => ops.push("unlink " + p) }; await writeAtomic(fs, "/data/state.json", "{}"); return ops; })()`,
          expected: ["write /data/state.json.tmp", "rename /data/state.json.tmp -> /data/state.json"],
        },
        {
          description: "rename failure cleans up and re-throws",
          call: `(async () => { const ops = []; const fs = { writeFile: async (p) => ops.push("write " + p), rename: async () => { throw new Error("EXDEV"); }, unlink: async (p) => ops.push("unlink " + p) }; try { await writeAtomic(fs, "/s.json", "{}"); } catch (e) { ops.push("error " + e.message); } return ops; })()`,
          expected: ["write /s.json.tmp", "unlink /s.json.tmp", "error EXDEV"],
        },
        {
          description: "unlink errors do not hide the original error",
          call: `(async () => { const fs = { writeFile: async () => { throw new Error("ENOSPC"); }, rename: async () => {}, unlink: async () => { throw new Error("ENOENT"); } }; try { await writeAtomic(fs, "/s.json", "{}"); return "no error"; } catch (e) { return e.message; } })()`,
          expected: "ENOSPC",
          hidden: true,
        },
      ],
      solution: `async function writeAtomic(fs, path, data) {
  const tmp = path + ".tmp";
  try {
    await fs.writeFile(tmp, data);
    await fs.rename(tmp, path);
  } catch (err) {
    await fs.unlink(tmp).catch(() => {}); // best-effort cleanup
    throw err;
  }
}`,
      explanation: "The target is only ever touched by `rename`, which replaces it atomically. Injecting `fs` makes the failure paths easy to test (disk full, cross-device rename) without a real disk. Production versions also use a unique temp name (to allow concurrent writers) and fsync before renaming.",
    },
  ],

  quiz: [
    {
      id: "q-wx",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does the `wx` flag do in `writeFile(path, data, { flag: \"wx\" })`?",
      options: ["Write and execute", "Create the file, failing with EEXIST if it already exists", "Append to the file", "Write only if the file exists"],
      answer: 1,
      explanation: "`x` makes creation exclusive: the open fails if the path exists. It is an atomic way to claim a file name (e.g. a lock file).",
    },
    {
      id: "q-relative",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`readFile(\"./templates/a.html\")` works with `node src/server.js` from the project root but fails with ENOENT under a process manager. Why?",
      options: ["The process manager blocks fs access", "Relative paths resolve against process.cwd(), which differs", "templates must be in node_modules", "readFile requires absolute paths"],
      answer: 1,
      explanation: "Relative fs paths are resolved against the current working directory, not the module's location. Use `import.meta.dirname`.",
    },
    {
      id: "q-watch-pool",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "`fs.watch` uses libuv's thread pool to detect changes.",
      answer: false,
      explanation: "`fs.watch` uses OS notification APIs (inotify, FSEvents, ReadDirectoryChangesW). `fs.watchFile` polls with stat calls.",
    },
    {
      id: "q-enoent",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which `err.code` does Node use when a file does not exist?",
      accepted: ["ENOENT"],
      explanation: "ENOENT (\"error: no entry\") comes from the POSIX errno of the failing system call.",
    },
  ],

  recap: [
    "fs has promise, callback and sync APIs; async ones run on the thread pool, sync ones block.",
    "Handle errors by `err.code`; avoid existence checks before acting (TOCTOU).",
    "Use flags (`wx`, `a`) for atomic create and append; use temp file + rename for atomic replace.",
    "Resolve paths from `import.meta.dirname`, not the working directory.",
    "Stream large files; bound concurrency to avoid EMFILE and pool saturation.",
  ],

  flashcards: [
    { id: "fc-fs-styles", kind: "definition", front: "Three fs API styles?", back: "Promise (`node:fs/promises`), callback (`fs.readFile(p, cb)`) and synchronous (`fs.readFileSync`)." },
    { id: "fc-atomic", kind: "concept", front: "How do you replace a file atomically?", back: "Write a temp file in the same directory, fsync, then `rename` it over the target." },
    { id: "fc-emfile", kind: "mistake", front: "`EMFILE: too many open files` means?", back: "The process hit its file-descriptor limit; limit concurrency and close handles." },
    { id: "fc-toctou", kind: "interview", front: "What is a TOCTOU bug?", back: "Time-of-check to time-of-use: state changes between checking (exists) and acting (open). Act directly and handle errors instead." },
  ],

  references: [
    { label: "Node.js API: File system", url: "https://nodejs.org/api/fs.html" },
    { label: "Node.js API: Common system errors", url: "https://nodejs.org/api/errors.html#common-system-errors" },
    { label: "Node.js Learn: Working with files", url: "https://nodejs.org/en/learn/manipulating-files/nodejs-file-paths" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: path and os                                                       */
/* -------------------------------------------------------------------------- */

const pathAndOs: Lesson = {
  slug: "path-and-os",
  title: "The path and os Modules",
  level: "beginner",
  minutes: 30,
  summary: "Build file paths portably with node:path, prevent path traversal, convert file URLs, and read system information with node:os for sizing and diagnostics.",
  objectives: [
    "Use join, resolve, normalize, relative, parse and basename correctly",
    "Explain the difference between path.join and path.resolve",
    "Prevent path traversal when combining user input with a base directory",
    "Read CPU, memory, platform and network information with node:os",
  ],
  keyConcepts: ["path.join vs path.resolve", "normalize", "POSIX vs win32", "File URLs", "Path traversal", "os.availableParallelism", "os.totalmem / freemem", "os.EOL"],

  what: `**\`node:path\`** is a pure string-manipulation module for file paths. It never touches the disk. It knows the separator rules of the current platform (\`/\` on POSIX, \`\\\` on Windows) and offers \`path.posix\` and \`path.win32\` for explicit behaviour.

**\`node:os\`** exposes information about the operating system and machine: platform and architecture, CPU count, total and free memory, home and temp directories, hostname, network interfaces, load averages, uptime, the end-of-line marker and signal constants.`,

  why: `Concatenating paths with \`+\` breaks on Windows, produces double slashes, and, worst of all, lets attackers escape a directory: a download endpoint serving \`"/srv/files/" + req.query.name\` happily serves \`../../etc/passwd\`. Path traversal is a top web vulnerability, and \`path.resolve\` + a prefix check is the standard defence.

\`os\` is how a service sizes itself (how many workers? \`os.availableParallelism()\`), reports diagnostics (memory, load, hostname in logs and health checks) and writes portable files (\`os.EOL\`, \`os.tmpdir()\`).`,

  how: `**path.join(...segments)** concatenates the segments with the platform separator and **normalizes** the result: removes empty and \`.\` segments, resolves \`..\` against the previous segment, collapses duplicate separators. It returns a relative path if the first segment is relative.

**path.resolve(...segments)** processes segments **right to left** until it has an absolute path, prepending \`process.cwd()\` if none of them is absolute. It always returns a normalized absolute path without a trailing slash. An absolute segment in the middle *resets* everything before it, which is why \`resolve("/srv/files", "/etc/passwd")\` returns \`/etc/passwd\`.

**path.normalize(p)** applies the cleanup rules to a single string; it keeps a trailing separator.

\`os\` functions call into libuv (\`uv_cpu_info\`, \`uv_get_total_memory\`, \`uv_os_homedir\`…) and return fresh values on each call; they do not use the thread pool and are cheap enough for health checks.`,

  subtopics: [
    {
      title: "Path functions at a glance",
      body: `| Call | Result (POSIX) |
|---|---|
| \`path.join("/srv", "app", "../logs", "a.log")\` | \`/srv/logs/a.log\` |
| \`path.resolve("public", "img")\` (cwd \`/app\`) | \`/app/public/img\` |
| \`path.normalize("/a//b/./c/..")\` | \`/a/b\` |
| \`path.dirname("/a/b/c.txt")\` | \`/a/b\` |
| \`path.basename("/a/b/c.txt", ".txt")\` | \`c\` |
| \`path.extname("archive.tar.gz")\` | \`.gz\` |
| \`path.relative("/a/b", "/a/c/d")\` | \`../c/d\` |
| \`path.isAbsolute("./x")\` | \`false\` |
| \`path.parse("/home/u/file.txt")\` | \`{ root: '/', dir: '/home/u', base: 'file.txt', ext: '.txt', name: 'file' }\` |
| \`path.sep\` / \`path.delimiter\` | \`/\` / \`:\` (Windows: \`\\\` / \`;\`) |`,
    },
    {
      title: "File URLs and import.meta",
      body: `ES modules identify files by URL (\`import.meta.url\` is \`file:///app/src/server.js\`). Convert with \`fileURLToPath\` / \`pathToFileURL\` from \`node:url\`; never strip \`file://\` by hand, because percent-encoding (\`%20\`) and Windows drive letters need proper handling. In Node 20.11+ \`import.meta.dirname\` and \`import.meta.filename\` give paths directly. Most fs functions also accept \`URL\` objects.`,
      code: {
        language: "javascript",
        code: `import { fileURLToPath, pathToFileURL } from "node:url";
fileURLToPath("file:///Users/ada/My%20Docs/a.txt"); // '/Users/ada/My Docs/a.txt'
pathToFileURL("/tmp/a b.txt").href;                // 'file:///tmp/a%20b.txt'
new URL("./data.json", import.meta.url);            // file URL next to this module`,
      },
    },
    {
      title: "Preventing path traversal",
      body: `To serve a user-supplied file name from a base directory:

1. \`resolve\` the base and the user path together.
2. Check that the result is **inside** the base: \`target.startsWith(base + path.sep)\` (the separator matters: \`/srv/files-secret\` starts with \`/srv/files\`). Alternatively compute \`path.relative(base, target)\` and reject results that start with \`..\` or are absolute.
3. Reject NUL bytes and, for uploads, generate your own file names rather than trusting the client's.

Node 24's permission model (\`--permission --allow-fs-read=/srv/files\`) adds a second, process-wide layer of defence.`,
      code: {
        language: "javascript",
        code: `import path from "node:path";
const BASE = path.resolve("/srv/files");

function safePath(userInput) {
  const target = path.resolve(BASE, userInput);
  if (target !== BASE && !target.startsWith(BASE + path.sep)) {
    throw Object.assign(new Error("Forbidden path"), { status: 403 });
  }
  return target;
}
safePath("report.pdf");        // '/srv/files/report.pdf'
safePath("../../etc/passwd");  // throws Forbidden path`,
      },
    },
    {
      title: "The os module for sizing and diagnostics",
      body: `- \`os.availableParallelism()\` (Node 18.14+): number of CPUs the process may use; prefer it over \`os.cpus().length\`, which can be misleading and is expensive. Note that container CPU *quotas* (cgroups) are not reflected in either value, so read limits from your orchestrator when sizing worker counts.
- \`os.totalmem()\`, \`os.freemem()\`: bytes. \`os.loadavg()\`: 1/5/15-minute load (always \`[0, 0, 0]\` on Windows).
- \`os.platform()\` (\`'linux'\`, \`'darwin'\`, \`'win32'\`), \`os.arch()\` (\`'x64'\`, \`'arm64'\`), \`os.release()\`, \`os.machine()\`.
- \`os.homedir()\`, \`os.tmpdir()\`, \`os.hostname()\`, \`os.userInfo()\`, \`os.networkInterfaces()\`, \`os.uptime()\` (seconds).
- \`os.EOL\` (\`\\n\` or \`\\r\\n\`), \`os.constants.signals.SIGTERM\` (15).`,
      code: {
        language: "javascript",
        code: `import os from "node:os";
console.log({
  platform: os.platform(),            // 'linux'
  arch: os.arch(),                    // 'x64'
  cpus: os.availableParallelism(),    // 8
  totalMemGiB: (os.totalmem() / 1024 ** 3).toFixed(1), // '15.6'
  load1m: os.loadavg()[0].toFixed(2), // '0.42'
  host: os.hostname(),                // 'api-7d9f8c-x2k4p'
});`,
      },
    },
  ],

  syntax: {
    body: "Import styles and the platform-specific variants:",
    code: {
      language: "javascript",
      code: `import path from "node:path";
import { join, resolve, basename } from "node:path";
import os from "node:os";

path.posix.join("a", "b");   // 'a/b' on every platform
path.win32.join("a", "b");   // 'a\\\\b' on every platform
const configDir = join(os.homedir(), ".config", "my-cli");
const scratch = join(os.tmpdir(), "my-cli-" + process.pid);`,
    },
  },

  examples: [
    {
      id: "join-vs-resolve",
      title: "join vs resolve, modelled step by step",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A tiny POSIX normalize, enough to see what join and resolve do.
function normalize(p) {
  const absolute = p.startsWith("/");
  const out = [];
  for (const seg of p.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      if (out.length && out[out.length - 1] !== "..") out.pop();
      else if (!absolute) out.push("..");
    } else out.push(seg);
  }
  return (absolute ? "/" : "") + (out.join("/") || (absolute ? "" : "."));
}
const join = (...parts) => normalize(parts.filter(Boolean).join("/"));
function resolve(cwd, ...parts) {
  let result = "";
  for (let i = parts.length - 1; i >= 0 && !result.startsWith("/"); i--) {
    result = parts[i] + (result ? "/" + result : "");
  }
  if (!result.startsWith("/")) result = cwd + "/" + result;
  return normalize(result);
}

console.log(join("/srv/files", "../../etc/passwd"));
console.log(join("uploads", "2025", "..", "avatar.png"));
console.log(resolve("/app", "public", "img"));
console.log(resolve("/app", "/srv/files", "/etc/passwd"));`,
      expectedOutput: `/etc/passwd
uploads/avatar.png
/app/public/img
/etc/passwd`,
      explanation: "`join` simply concatenates and normalizes, so `..` segments from user input climb out of the base directory. `resolve` works right to left and stops at the first absolute segment, so an absolute user input discards the base entirely. Neither function is a security check; that is why the traversal guard compares the result to the base.",
    },
    {
      id: "format-system-info",
      title: "Formatting os values for a health endpoint",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Values as os.totalmem(), os.freemem(), os.uptime() and os.loadavg() might return them.
const sample = { totalmem: 17179869184, freemem: 4294967296, uptime: 273785, loadavg: [1.536, 0.98, 0.7], cpus: 8 };

function formatBytes(bytes) {
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  let i = 0;
  while (bytes >= 1024 && i < units.length - 1) { bytes /= 1024; i++; }
  return bytes.toFixed(1) + " " + units[i];
}

function formatUptime(seconds) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return \`\${d}d \${h}h \${m}m\`;
}

console.log("memory:", formatBytes(sample.freemem), "free of", formatBytes(sample.totalmem));
console.log("uptime:", formatUptime(sample.uptime));
console.log("load per CPU:", (sample.loadavg[0] / sample.cpus).toFixed(2));`,
      expectedOutput: `memory: 4.0 GiB free of 16.0 GiB
uptime: 3d 4h 3m
load per CPU: 0.19`,
      explanation: "`os` returns raw numbers (bytes, seconds). Health endpoints and logs need human-readable values; load average is most useful divided by the CPU count (above 1.0 means work is queueing). Note that `freemem` on Linux excludes reclaimable page cache, so low free memory is not necessarily a problem.",
    },
    {
      id: "static-file-guard",
      title: "Real-world: a traversal-safe static file handler",
      level: "real-world",
      language: "javascript",
      filename: "static.mjs",
      code: `import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";

const ROOT = path.join(import.meta.dirname, "public");
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png" };

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  const target = path.resolve(ROOT, "." + decodeURIComponent(pathname));
  if (!target.startsWith(ROOT + path.sep)) {
    res.writeHead(403).end("Forbidden");
    return;
  }
  try {
    const info = await stat(target);
    if (!info.isFile()) throw Object.assign(new Error(), { code: "ENOENT" });
    res.writeHead(200, { "Content-Type": TYPES[path.extname(target)] ?? "application/octet-stream", "Content-Length": info.size });
    createReadStream(target).pipe(res);
  } catch (err) {
    res.writeHead(err.code === "ENOENT" ? 404 : 500).end();
  }
}).listen(8080);

// $ curl -i http://localhost:8080/index.html          -> 200 OK
// $ curl -i --path-as-is http://localhost:8080/../../etc/passwd -> 403 Forbidden
// $ curl -i http://localhost:8080/%2e%2e/%2e%2e/etc/passwd     -> 403 Forbidden`,
      explanation: "The handler decodes the URL path (so encoded `%2e%2e` becomes `..`), resolves it under `ROOT` with a leading `.` (so an absolute-looking path stays relative), and rejects anything that escapes. `extname` picks the Content-Type, `stat` provides Content-Length, and the file is streamed. Frameworks' static middleware implement the same checks.",
    },
  ],

  internals: `### path is pure JavaScript

\`lib/path.js\` contains two complete implementations, \`posix\` and \`win32\`, and exports the one matching \`process.platform\`. No system calls are involved, so \`path\` cannot tell whether a path exists or is a symlink. Use \`fs.realpath\` to resolve symlinks when security depends on the *real* location (a symlink inside your base directory can point outside it).

Windows paths add complexity that the win32 implementation handles: drive letters (\`C:\\\`), UNC paths (\`\\\\server\\share\`), both \`/\` and \`\\\` accepted as separators, case-insensitivity and reserved names such as \`CON\` and \`NUL\`.

### os calls into libuv

\`os.cpus()\` calls \`uv_cpu_info\`, which reads \`/proc/stat\` and \`/proc/cpuinfo\` on Linux; it allocates per-CPU objects, so avoid calling it in hot paths. \`os.availableParallelism()\` calls \`uv_available_parallelism\`, which respects CPU affinity masks (e.g. \`taskset\`). Memory values come from \`sysinfo\`/\`/proc/meminfo\` (Linux) or \`sysctl\` (macOS) and describe the **host or VM**, not the container's cgroup limit; use \`process.constrainedMemory()\` (Node 19.6+) to read the cgroup memory limit.`,

  mistakes: [
    {
      title: "Building paths with string concatenation",
      explanation: "Manual concatenation produces wrong separators on Windows, double slashes, and no normalization. Use `path.join`.",
      wrong: { language: "javascript", code: `const file = baseDir + "/" + name + ".json";` },
      right: { language: "javascript", code: `const file = path.join(baseDir, \`\${name}.json\`);` },
    },
    {
      title: "Treating path.join as a security boundary",
      explanation: "`path.join(base, userInput)` normalizes `..` segments and can escape `base`. Always resolve and verify the result is inside the base directory.",
      wrong: { language: "javascript", code: `res.sendFile(path.join(UPLOADS, req.params.name));` },
      right: { language: "javascript", code: `const target = path.resolve(UPLOADS, req.params.name);\nif (!target.startsWith(UPLOADS + path.sep)) return res.status(403).end();\nres.sendFile(target);` },
    },
    {
      title: "Sizing workers with os.cpus().length inside containers",
      explanation: "Inside a container limited to 2 CPUs on a 64-core host, `os.cpus().length` returns 64. Starting 64 workers causes CPU throttling and memory pressure. Configure worker counts explicitly (environment variable) or use `os.availableParallelism()` together with orchestrator limits.",
    },
    {
      title: "Stripping file:// from import.meta.url manually",
      explanation: "`import.meta.url.replace(\"file://\", \"\")` breaks on paths with spaces (percent-encoded) and on Windows. Use `fileURLToPath` or `import.meta.dirname`.",
    },
  ],

  bestPractices: [
    "Always build paths with `path.join`/`path.resolve`, never with `+`.",
    "Guard user-influenced paths: resolve, then check the base-directory prefix (with the separator); consider `fs.realpath` for symlinks.",
    "Use `path.posix` for URL-like or archive paths that must use `/` on every platform.",
    "Use `import.meta.dirname` or `fileURLToPath` instead of hand-parsing file URLs.",
    "Make worker counts configurable; use `os.availableParallelism()` only as a default.",
    "Include `os.hostname()` and memory/load metrics in logs and health checks for diagnostics.",
  ],

  interview: [
    {
      question: "What is the difference between path.join and path.resolve?",
      answer: "join concatenates all segments with the platform separator and normalizes the result; it can return a relative path. resolve processes segments from right to left until it forms an absolute path, prepending process.cwd() if needed, and always returns an absolute normalized path. An absolute segment in resolve discards all segments before it.",
      level: "beginner",
    },
    {
      question: "How do you prevent path traversal when serving user-requested files?",
      answer: "Resolve the requested path against an absolute base directory, then verify that the result equals the base or starts with base + path.sep (or that path.relative(base, target) does not start with '..' and is not absolute). Decode URL encoding first, reject NUL bytes, consider symlinks via fs.realpath, and prefer server-generated file names for uploads. The permission model can add a process-wide allow-list.",
      level: "intermediate",
    },
    {
      question: "How would you decide how many worker processes or threads to start?",
      answer: "Start from os.availableParallelism(), but be aware that container CPU quotas are not reflected in it, so take the actual CPU limit from configuration or the orchestrator. Make the count configurable, leave headroom for the main thread, GC and libuv's pool, and validate with load tests.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "posix-normalize-join",
      title: "Implement POSIX path.normalize and path.join",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`normalize(p)\` and \`join(...segments)\` with Node's POSIX semantics:
- Remove empty and \`.\` segments; collapse repeated slashes.
- \`..\` removes the previous segment; at the start of a **relative** path it is kept; at the root of an **absolute** path it is dropped.
- An empty result is \`"."\` for relative paths and \`"/"\` for absolute ones.
- A trailing slash in the input is preserved (e.g. \`"a/b/"\` → \`"a/b/"\`, \`"./"\` → \`"./"\`).
- \`join\` ignores empty-string segments, joins the rest with \`/\`, and normalizes; \`join()\` with nothing left returns \`"."\`.`,
      requirements: ["Match Node's results for the listed rules", "join delegates to normalize"],
      input: `join("/a", "b", "../c")`,
      expectedOutput: `"/a/c"`,
      starter: `function normalize(p) {
  return p.replace(/\\/+/g, "/");
}

function join(...segments) {
  return normalize(segments.join("/"));
}
`,
      hints: [
        "Split on `/`, then iterate with a stack of output segments.",
        "For `..`: pop if the stack is non-empty and its top is not `..`; else push `..` only if the path is relative.",
        "Compute `isAbsolute` and `hasTrailingSlash` before splitting, and reapply them at the end.",
      ],
      tests: [
        { description: "join resolves ..", call: `join("/a", "b", "../c")`, expected: "/a/c" },
        { description: "relative .. kept at the start", call: `normalize("a/../../b")`, expected: "../b" },
        { description: "absolute .. dropped at root", call: `normalize("/../x")`, expected: "/x" },
        { description: "dots and duplicate slashes", call: `normalize("./a/./b//c/")`, expected: "a/b/c/" },
        { description: "empty results", call: `[normalize(""), normalize("/"), normalize("a/.."), join("", "")]`, expected: [".", "/", ".", "."] },
        { description: "trailing slash on dot", call: `[normalize("./"), join("a", "", "b/")]`, expected: ["./", "a/b/"], hidden: true },
      ],
      solution: `function normalize(p) {
  if (p === "") return ".";
  const isAbsolute = p.startsWith("/");
  const trailing = p.endsWith("/");
  const out = [];
  for (const seg of p.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      if (out.length > 0 && out[out.length - 1] !== "..") out.pop();
      else if (!isAbsolute) out.push("..");
    } else {
      out.push(seg);
    }
  }
  let result = out.join("/");
  if (result === "" && !isAbsolute) result = ".";
  if (result !== "" && trailing) result += "/";
  return (isAbsolute ? "/" : "") + result;
}

function join(...segments) {
  const parts = segments.filter((s) => s !== "");
  if (parts.length === 0) return ".";
  return normalize(parts.join("/"));
}`,
      explanation: "A stack models the directory you are \"in\" as segments are applied. Relative paths can climb above their starting point, so leading `..` must be preserved; absolute paths cannot go above `/`, so extra `..` are discarded. This mirrors `normalizeString` in Node's `lib/path.js`, including the trailing-slash behaviour.",
    },
    {
      kind: "code",
      id: "safe-resolve",
      title: "Reject path traversal",
      difficulty: "medium",
      language: "javascript",
      prompt: "Using POSIX rules, write `safeResolve(base, userPath)` that returns the absolute normalized path of `userPath` inside the absolute directory `base`, or `null` if the result would be outside `base` (or if `userPath` contains a NUL byte `\\0`). An absolute `userPath` must be treated as relative to `base` (strip leading slashes). A provided `normalize(p)` helper is **not** available: write your own segment logic.",
      requirements: ["Treat user input as relative to base", "Return null when escaping base", "Return null for NUL bytes", "Returning base itself is allowed"],
      input: `safeResolve("/srv/files", "reports/../q1.pdf")`,
      expectedOutput: `"/srv/files/q1.pdf"`,
      starter: `function safeResolve(base, userPath) {
  return base + "/" + userPath;
}
`,
      hints: [
        "Split `base` into segments, then apply each segment of `userPath` with stack logic.",
        "If a `..` would pop one of the base's own segments, the path escapes: return null.",
        "Alternatively, normalize the full path and check `result === base || result.startsWith(base + \"/\")`.",
      ],
      tests: [
        { description: "normal file", call: `safeResolve("/srv/files", "reports/q1.pdf")`, expected: "/srv/files/reports/q1.pdf" },
        { description: "dot-dot inside base is fine", call: `safeResolve("/srv/files", "reports/../q1.pdf")`, expected: "/srv/files/q1.pdf" },
        { description: "escaping base", call: `safeResolve("/srv/files", "../../etc/passwd")`, expected: null },
        { description: "absolute input stays inside", call: `safeResolve("/srv/files", "/etc/passwd")`, expected: "/srv/files/etc/passwd" },
        { description: "sibling prefix trick", call: `safeResolve("/srv/files", "../files-secret/key")`, expected: null, hidden: true },
        { description: "NUL byte and base itself", call: `[safeResolve("/srv/files", "a.txt\\u0000.png"), safeResolve("/srv/files", ".")]`, expected: [null, "/srv/files"], hidden: true },
      ],
      solution: `function safeResolve(base, userPath) {
  if (userPath.includes("\\0")) return null;
  const baseSegs = base.split("/").filter(Boolean);
  const out = [...baseSegs];
  for (const seg of userPath.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      if (out.length <= baseSegs.length) return null; // would leave base
      out.pop();
    } else {
      out.push(seg);
    }
  }
  return "/" + out.join("/");
}`,
      explanation: "Starting from the base segments and refusing any `..` that would remove one of them guarantees the result stays inside. The sibling test shows why a naive `startsWith(base)` check is wrong: `/srv/files-secret` starts with `/srv/files`. In Node you would use `path.resolve(base, \".\" + path.sep + userPath)` and compare with `base + path.sep`, plus `fs.realpath` if symlinks are possible.",
    },
  ],

  quiz: [
    {
      id: "q-join-output",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What does `path.join(\"/srv\", \"app\", \"..\", \"logs\")` return on Linux?",
      options: ["/srv/app/../logs", "/srv/logs", "/logs", "srv/logs"],
      answer: 1,
      explanation: "join normalizes the result, so `app/..` cancels out.",
    },
    {
      id: "q-resolve-abs",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does `path.resolve(\"/srv/files\", \"/etc/passwd\")` return?",
      options: ["/srv/files/etc/passwd", "/etc/passwd", "An error", "/srv/files"],
      answer: 1,
      explanation: "resolve works right to left and stops at the first absolute segment; earlier segments are discarded.",
    },
    {
      id: "q-traversal-check",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "Which check correctly confirms that `target` (already resolved) is inside `BASE = \"/srv/files\"`?",
      options: [
        "`target.startsWith(BASE)`",
        "`target === BASE || target.startsWith(BASE + path.sep)`",
        "`!target.includes(\"..\")`",
        "`path.isAbsolute(target)`",
      ],
      answer: 1,
      optionNotes: ["`/srv/files-secret/x` passes this check.", null, "A resolved path never contains `..`, so this always passes.", "Every resolved path is absolute."],
      explanation: "The separator after BASE prevents sibling directories with the same prefix from passing.",
    },
    {
      id: "q-ext",
      format: "text",
      category: "output",
      difficulty: "easy",
      prompt: "What does `path.extname(\"backup.tar.gz\")` return?",
      accepted: [".gz", "'.gz'", "\".gz\""],
      explanation: "extname returns the portion from the last `.` of the last segment.",
    },
    {
      id: "q-os-cpus",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Inside a container with a 2-CPU quota on a 32-core host, `os.cpus().length` returns 2.",
      answer: false,
      explanation: "It reports the host's CPUs (32). CPU quotas are enforced by cgroups and are not visible through os.cpus().",
    },
  ],

  recap: [
    "`path` is pure string manipulation using platform rules; `path.posix` and `path.win32` force a style.",
    "join = concatenate + normalize; resolve = right-to-left until absolute, based on cwd.",
    "Neither join nor resolve prevents traversal: resolve, then check the base prefix with the separator.",
    "Convert file URLs with `fileURLToPath`, or use `import.meta.dirname`.",
    "`os` gives platform, CPU, memory, load, host and directory info; host values ignore container limits.",
  ],

  flashcards: [
    { id: "fc-join-resolve", kind: "concept", front: "path.join vs path.resolve?", back: "join: concatenate + normalize (may be relative). resolve: right-to-left until absolute, prefixing cwd; always absolute." },
    { id: "fc-traversal", kind: "interview", front: "Safe check that a resolved path is inside BASE?", back: "`target === BASE || target.startsWith(BASE + path.sep)`" },
    { id: "fc-parallel", kind: "syntax", front: "Preferred way to get a default worker count?", back: "`os.availableParallelism()` (but container quotas are not reflected)." },
    { id: "fc-url", kind: "mistake", front: "How to turn `import.meta.url` into a path?", back: "`fileURLToPath(import.meta.url)` or simply `import.meta.filename` / `import.meta.dirname`." },
  ],

  references: [
    { label: "Node.js API: Path", url: "https://nodejs.org/api/path.html" },
    { label: "Node.js API: OS", url: "https://nodejs.org/api/os.html" },
    { label: "OWASP: Path Traversal", url: "https://owasp.org/www-community/attacks/Path_Traversal" },
  ],
};

const coreModules: Module = {
  slug: "core-modules",
  title: "Core Modules: fs, path and os",
  level: "intermediate",
  introduction: `Node's built-in modules give JavaScript access to the machine it runs on. This module covers the three you will use in almost every project: \`node:fs\` for files and directories (including error handling, atomic writes and streaming large files), \`node:path\` for portable and traversal-safe path handling, and \`node:os\` for system information used in sizing and diagnostics.`,
  objectives: [
    "Read, write and traverse files with the promise-based fs API and correct error handling",
    "Write files atomically and avoid race conditions and descriptor exhaustion",
    "Build portable paths and defend against path traversal",
    "Use os information for diagnostics and sizing, knowing its container caveats",
  ],
  lessons: [fileSystem, pathAndOs],
  quiz: [
    {
      id: "m-core-sync",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Where is `fs.readFileSync` acceptable in a web service?",
      options: ["In every request handler", "At startup, e.g. loading a certificate or config once", "Inside setInterval callbacks", "Nowhere; it throws in servers"],
      answer: 1,
      explanation: "Synchronous fs calls block the event loop; that is harmless once at startup but harmful per request.",
    },
    {
      id: "m-core-atomic",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why must the temporary file for an atomic write be in the same directory (file system) as the target?",
      options: ["Permissions are inherited", "rename is only atomic within one file system; across devices it fails with EXDEV", "Node requires it", "It is faster to write there"],
      answer: 1,
      explanation: "A cross-device rename is not a rename at all; the OS refuses it with EXDEV.",
    },
    {
      id: "m-core-traversal",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`path.join(base, userInput)` guarantees the result stays inside `base`.",
      answer: false,
      explanation: "`..` segments in user input escape the base after normalization. You must verify the resolved result.",
    },
    {
      id: "m-core-enoent",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A function catches every error from `readFile` and returns default settings. In production, a permissions change silently resets all settings to defaults. What should it do instead?",
      options: ["Use readFileSync", "Return defaults only for ENOENT and re-throw other errors", "Retry forever", "Use fs.existsSync first"],
      answer: 1,
      explanation: "Handle the specific error you expect; EACCES should surface as a failure, not be swallowed.",
    },
  ],
  assignment: {
    title: "Build a file-backed key-value store CLI",
    brief: "Create a CLI `kv` that stores JSON data in a file under the user's config directory: `kv set <key> <value>`, `kv get <key>`, `kv list`, `kv export <file>`.",
    requirements: [
      "Store data at `path.join(os.homedir(), \".config\", \"kv\", \"store.json\")`, creating directories with `mkdir({ recursive: true })`",
      "Use `node:fs/promises`; a missing store file (ENOENT) means an empty store, other errors are reported with a non-zero exit code",
      "Write the store atomically (temp file + rename)",
      "`kv export <file>` must refuse paths outside the current working directory (traversal check)",
      "Parse arguments with `util.parseArgs`",
    ],
    acceptanceCriteria: [
      "Killing the process during a write never leaves a corrupted store.json",
      "`kv export ../../etc/x` exits with an error message and code 1",
      "Works on macOS/Linux and Windows path styles (uses `path`, never string concatenation)",
      "`kv list` prints keys sorted alphabetically",
    ],
    stretchGoals: ["Add `kv watch` using `fs.watch` with debouncing to print changes made by other processes"],
  },
  summary: [
    "fs offers promise, callback and sync APIs; prefer promises and handle errors by code.",
    "Use atomic patterns (wx flag, temp + rename) and stream large files.",
    "path.join/resolve build portable paths but are not security checks; verify the base prefix.",
    "os provides diagnostics and sizing info, but reports host values rather than container limits.",
  ],
};

export default coreModules;
