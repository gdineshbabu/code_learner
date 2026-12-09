import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 8: Volumes, bind mounts and tmpfs                                   */
/* -------------------------------------------------------------------------- */

const volumesBindMounts: Lesson = {
  slug: "volumes-and-bind-mounts",
  title: "Persisting Data: Volumes, Bind Mounts and tmpfs",
  level: "intermediate",
  minutes: 35,
  summary: "Keep data alive beyond a container's lifetime with named volumes, share host files with bind mounts, keep secrets and scratch data in memory with tmpfs, and avoid the permission and shadowing traps.",
  objectives: [
    "Choose between named volumes, bind mounts, anonymous volumes and tmpfs",
    "Use `--mount` and `-v` syntax correctly, including read-only mounts",
    "Predict what a container sees when a mount covers a directory that exists in the image",
    "Diagnose and fix UID/permission problems with mounted data, and back up volumes",
  ],
  keyConcepts: ["Named volume", "Anonymous volume", "Bind mount", "tmpfs mount", "Mount shadowing", "Volume initialisation", "UID mismatch", "Volume driver", "Backup and restore"],

  what: `A container's writable layer disappears with the container and is slow for heavy writes. **Mounts** attach storage that lives **outside** the container's layered filesystem:

- **Named volume** (\`-v pgdata:/var/lib/postgresql/data\`): storage created and managed by Docker (under \`/var/lib/docker/volumes/\` on Linux). It survives container removal and can be attached to new containers.
- **Anonymous volume** (\`-v /data\` or a Dockerfile \`VOLUME\`): like a named volume but with a random name, easy to orphan.
- **Bind mount** (\`-v "$PWD/src":/app/src\`): an existing host file or directory mapped into the container. Changes are visible instantly on both sides.
- **tmpfs mount** (\`--tmpfs /tmp\`): an in-memory filesystem that never touches disk and vanishes when the container stops.`,

  why: `Stateful software has to keep data across container replacements: a database upgrade from \`postgres:17.1\` to \`postgres:17.2\` is "remove the old container, start a new one with the same volume". Without a volume, every upgrade would wipe the database.

Bind mounts power the **local development loop**: edit code on the host, and the container running \`nodemon\`, \`uvicorn --reload\` or Vite sees the change immediately without rebuilding the image.

tmpfs mounts let **read-only** containers still have a writable \`/tmp\`, and keep sensitive scratch data out of disk and image layers.

Getting mounts wrong causes some of the most painful container incidents: lost data because it lived in the writable layer, \`Permission denied\` from a UID mismatch, or a bind mount that silently **hides** the \`node_modules\` the image installed.`,

  how: `At container start, Docker asks the runtime to **mount** each source onto its target path inside the container's mount namespace, on top of the OverlayFS root:

1. **Named volume**: if it does not exist, Docker creates it with the configured **volume driver** (\`local\` by default, which is a plain directory). If the volume is **empty** and the image has files at the target path, Docker **copies the image's files into the volume** first (volume initialisation).
2. **Bind mount**: the host path is bind-mounted as is. No copying ever happens: whatever is on the host **shadows** (hides) the image's content at that path.
3. **tmpfs**: a fresh RAM-backed filesystem, optionally size-limited, counted against the container's memory cgroup.

A mount always wins over the image content at the same path, and a mount at a deeper path wins over a mount at a parent path. That is what allows the "bind-mount the code, but keep the image's \`node_modules\`" trick with an extra volume at \`/app/node_modules\`.`,

  subtopics: [
    {
      title: "Choosing a mount type",
      body: `| | Named volume | Bind mount | tmpfs |
|---|---|---|---|
| Managed by | Docker | You (host path) | Kernel memory |
| Survives \`docker rm\` | Yes | Yes (it's the host) | No |
| Pre-populated from image | Yes, if empty | Never | Never |
| Portable across hosts | Yes (with a driver) | No (path must exist) | n/a |
| Typical use | Databases, uploads, caches | Dev source code, config files | \`/tmp\`, secrets, caches in read-only containers |
| Performance on Docker Desktop | Fast (inside the VM) | Slower (crosses the VM boundary) | Fastest |

Use **named volumes for data Docker should own** and **bind mounts for files you own and edit**. Avoid anonymous volumes in production; they accumulate (\`docker volume ls -f dangling=true\`).`,
    },
    {
      title: "`--mount` vs `-v` syntax",
      body: `Both work; \`--mount\` is explicit and fails loudly.

\`\`\`bash
# -v / --volume: source:target[:options]
docker run -v pgdata:/var/lib/postgresql/data postgres:17
docker run -v "$PWD/config":/etc/app:ro my-app

# --mount: key=value pairs
docker run --mount type=volume,source=pgdata,target=/var/lib/postgresql/data postgres:17
docker run --mount type=bind,source="$PWD/config",target=/etc/app,readonly my-app
docker run --mount type=tmpfs,target=/tmp,tmpfs-size=64m my-app
\`\`\`

Key difference: with \`-v\`, a **missing host path is silently created as an empty root-owned directory**; with \`--mount type=bind\`, a missing path is an **error**. The \`-v\` behaviour causes the classic bug where a typo in a config path starts the app with an empty config directory. Source strings starting with \`/\`, \`.\` or \`~\` are bind mounts; a plain name is a named volume.`,
    },
    {
      title: "Permissions and UIDs",
      body: `Files on mounts keep their **numeric** owner. If the image runs as UID 10001 but the bind-mounted host directory belongs to UID 1000, the app gets \`EACCES\`. Fixes, in order of preference:

1. Make the container run with the UID that owns the data: \`docker run --user "$(id -u):$(id -g)"\` for dev bind mounts.
2. For named volumes, create the target directory in the image with the right owner **before** the volume is first used; initialisation copies ownership too.
3. Fix ownership once with a short-lived root container: \`docker run --rm -v data:/data alpine chown -R 10001:10001 /data\`.

On SELinux hosts (Fedora, RHEL), bind mounts need a label: \`:z\` (shared) or \`:Z\` (private to this container), or access is denied even with correct UIDs.`,
    },
    {
      title: "Backup, restore and volume drivers",
      body: `A local volume is just a directory, but you should not copy it while a database is writing to it. Use the application's own tools (\`pg_dump\`, \`mysqldump\`, Redis \`BGSAVE\`) for consistent backups, or stop the container first and archive the volume with a throwaway container:

\`\`\`bash
docker run --rm -v pgdata:/data:ro -v "$PWD":/backup alpine \\
  tar czf /backup/pgdata-2026-12-08.tgz -C /data .
\`\`\`

**Volume drivers** plug in other storage: NFS/CIFS via the local driver's options, or vendor plugins for cloud block storage. In orchestrated environments this role is taken by Kubernetes PersistentVolumes and CSI drivers.`,
    },
  ],

  syntax: {
    body: "Common volume commands and the three mount types on one container.",
    code: {
      language: "bash",
      code: `docker volume create pgdata
docker volume ls
docker volume inspect pgdata          # Mountpoint: /var/lib/docker/volumes/pgdata/_data
docker volume rm pgdata               # fails while a container uses it
docker volume prune                   # remove unused volumes (careful: anonymous AND named in older versions)

docker run -d --name db \\
  --mount type=volume,source=pgdata,target=/var/lib/postgresql/data \\
  --mount type=bind,source="$PWD/init.sql",target=/docker-entrypoint-initdb.d/init.sql,readonly \\
  --mount type=tmpfs,target=/run/postgresql \\
  -e POSTGRES_PASSWORD_FILE=/run/secrets/pgpass \\
  postgres:17`,
    },
  },

  examples: [
    {
      id: "volume-survives",
      title: "Data survives container replacement",
      level: "basic",
      language: "bash",
      code: `$ docker run -d --name db -e POSTGRES_PASSWORD=dev -v pgdata:/var/lib/postgresql/data postgres:17.1
$ docker exec db psql -U postgres -c "CREATE TABLE notes(id int); INSERT INTO notes VALUES (1);"

# Upgrade: replace the container, keep the volume
$ docker rm -f db
$ docker run -d --name db -e POSTGRES_PASSWORD=dev -v pgdata:/var/lib/postgresql/data postgres:17.2
$ docker exec db psql -U postgres -c "SELECT * FROM notes;"
 id
----
  1`,
      explanation: "The table lives in the `pgdata` volume, not in the container. Removing the container deletes only its writable layer. This is how stateful containers are upgraded: same volume, new image. (Minor versions share the on-disk format; a major upgrade such as 16 → 17 still needs `pg_upgrade` or dump/restore.)",
    },
    {
      id: "mount-resolution",
      title: "What the container sees: shadowing and initialisation",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Image content at /app (from COPY + RUN npm ci)
const image = { "/app": ["package.json", "server.js", "node_modules"], "/app/node_modules": ["express"] };

function view(path, mounts, volumes) {
  // the mount whose target is the path or its closest parent wins
  const m = mounts
    .filter((x) => path === x.target || path.startsWith(x.target + "/"))
    .sort((a, b) => b.target.length - a.target.length)[0];
  if (!m) return image[path] ?? [];
  if (m.target !== path) return "ENOENT: not in the host directory bind-mounted at " + m.target;
  if (m.type === "bind") return m.hostFiles;                       // always shadows the image
  if (m.type === "tmpfs") return [];
  const vol = volumes[m.source] ?? (volumes[m.source] = []);
  if (vol.length === 0) vol.push(...(image[path] ?? []));          // empty volume: copy image content
  return vol;
}

const volumes = {};
const mounts = [
  { type: "bind", target: "/app", hostFiles: ["package.json", "server.js", "README.md"] },
  { type: "volume", source: "deps", target: "/app/node_modules" },
];
console.log("/app              ->", view("/app", mounts, volumes));
console.log("/app/node_modules ->", view("/app/node_modules", mounts, volumes));
console.log("without the deps volume ->", view("/app/node_modules", mounts.slice(0, 1), {}));`,
      expectedOutput: `/app              -> [ 'package.json', 'server.js', 'README.md' ]
/app/node_modules -> [ 'express' ]
without the deps volume -> ENOENT: not in the host directory bind-mounted at /app`,
      explanation: "The bind mount replaces the image's `/app` with the host directory (note: no `node_modules` there). The extra named volume at `/app/node_modules` is empty on first use, so Docker initialises it from the image's `express` install. Without that extra volume, `/app/node_modules` is looked up *inside the bind mount* (the closest mounted parent), where it does not exist: the famous `Cannot find module 'express'` error.",
    },
    {
      id: "dev-loop",
      title: "Intermediate: a hot-reload development container",
      level: "intermediate",
      language: "bash",
      code: `docker run --rm -it \\
  --name web-dev \\
  -p 5173:5173 \\
  --mount type=bind,source="$PWD",target=/app \\
  --mount type=volume,source=web-node-modules,target=/app/node_modules \\
  --user "$(id -u):$(id -g)" \\
  -w /app \\
  node:24-alpine \\
  sh -c "npm ci && npm run dev -- --host 0.0.0.0"`,
      explanation: "Source code is bind-mounted for instant reloads; `node_modules` lives in a named volume so Linux-compiled native modules never collide with the macOS/Windows ones on the host, and installs are fast on Docker Desktop. Running as your own UID means files the container creates (lockfile updates, generated code) are owned by you on the host. `--host 0.0.0.0` is needed because a dev server bound to 127.0.0.1 inside the container is unreachable through the published port.",
    },
    {
      id: "readonly-tmpfs",
      title: "Advanced: a read-only container with writable scratch space",
      level: "advanced",
      language: "bash",
      code: `docker run -d --name api \\
  --read-only \\
  --mount type=tmpfs,target=/tmp,tmpfs-size=67108864,tmpfs-mode=1777 \\
  --mount type=tmpfs,target=/app/.cache,tmpfs-size=33554432 \\
  --mount type=volume,source=uploads,target=/app/uploads \\
  ghcr.io/acme/api:2.4.1

$ docker exec api sh -c 'echo x > /app/server.js'
sh: can't create /app/server.js: Read-only file system
$ docker exec api sh -c 'echo x > /tmp/ok && echo written'
written`,
      explanation: "With `--read-only`, an attacker who gets code execution cannot modify the application or drop binaries in its filesystem. Only explicitly mounted paths are writable: in-memory tmpfs for temporary files (size-limited and charged to the memory cgroup) and a volume for real data.",
    },
    {
      id: "backup-restore",
      title: "Real-world: backing up and migrating a volume to another host",
      level: "real-world",
      language: "bash",
      code: `# 1. Consistent logical backup from the running database
docker exec db pg_dump -U postgres -Fc appdb > appdb-2026-12-08.dump

# 2. Or a cold, file-level copy of the whole volume
docker stop db
docker run --rm -v pgdata:/data:ro -v "$PWD":/backup alpine \\
  tar czf /backup/pgdata.tgz -C /data .
docker start db

# 3. Restore on another host into a fresh volume
docker volume create pgdata
docker run --rm -v pgdata:/data -v "$PWD":/backup alpine \\
  sh -c "tar xzf /backup/pgdata.tgz -C /data"
docker run -d --name db -v pgdata:/var/lib/postgresql/data postgres:17.2`,
      explanation: "Logical dumps are consistent while the database runs and portable across versions; file-level copies require the database to be stopped (or a filesystem snapshot) but restore faster. Using a throwaway Alpine container to tar the volume works the same on every OS, including Docker Desktop where the volume lives inside a VM.",
    },
  ],

  internals: `### Where volumes live

With the \`local\` driver, a volume is a directory: \`/var/lib/docker/volumes/<name>/_data\`. Docker records metadata (driver, labels, options) and a reference count of containers using it. \`docker volume rm\` refuses while the count is non-zero.

### How a mount is applied

runc receives the mounts in the OCI spec (\`mounts: [{destination, source, type, options}]\`) and, inside the container's new mount namespace, performs \`mount --bind\` (bind mounts and local volumes are both bind mounts at the kernel level) or \`mount -t tmpfs\` **after** setting up the OverlayFS root and **before** \`pivot_root\`. Mount **propagation** (\`rprivate\` by default) controls whether mounts created later on the host appear in the container.

### Volume initialisation details

Copy-up from the image happens only for **named or anonymous volumes**, only when the volume is **empty**, and only the first time. Ownership and permissions are copied too. Set \`volume-nocopy\` (\`--mount ...,volume-nocopy\`) to disable it. Kubernetes volumes do **not** do this; an \`emptyDir\` is always empty, which surprises people moving from Compose.

> [!NOTE]
> On Docker Desktop, bind mounts go through a file-sharing layer (VirtioFS on macOS) between your OS and the Linux VM. It is much faster than older implementations but still slower than a named volume for directories with tens of thousands of small files, which is why \`node_modules\` belongs in a volume.`,

  mistakes: [
    {
      title: "Bind-mounting the project over the image's node_modules",
      explanation: "Mounting the host project at `/app` hides the `node_modules` installed in the image. The app then fails with `Cannot find module`, or loads host-built native modules compiled for the wrong OS.",
      wrong: { language: "bash", code: `docker run -v "$PWD":/app my-node-app` },
      right: { language: "bash", code: `docker run -v "$PWD":/app -v node_modules:/app/node_modules my-node-app` },
    },
    {
      title: "A typo in a -v host path",
      explanation: "`-v` creates missing host paths as empty root-owned directories, so the container starts with an empty config and fails in confusing ways. `--mount type=bind` errors instead.",
      wrong: { language: "bash", code: `docker run -v /etc/myap/config:/etc/app my-app   # typo: myap → empty dir created` },
      right: { language: "bash", code: `docker run --mount type=bind,source=/etc/myapp/config,target=/etc/app,readonly my-app` },
    },
    {
      title: "Running `docker volume prune` or `docker compose down -v` casually",
      explanation: "Both delete volumes, including databases. Label important volumes, use `docker compose down` without `-v`, and keep backups. Since Docker 23, `volume prune` removes only anonymous volumes unless you pass `--all`.",
    },
    {
      title: "Copying a live database's files as a backup",
      explanation: "File-level copies of a running database can be internally inconsistent. Use the database's dump/backup tooling or stop the container (or snapshot the filesystem) first.",
    },
  ],

  bestPractices: [
    "Use named volumes for anything you cannot regenerate; never rely on the container's writable layer.",
    "Prefer `--mount` for explicitness; mount configuration files read-only.",
    "In development, bind-mount source code but keep dependency directories in named volumes.",
    "Align UIDs between the container user and mounted data; pre-create volume target directories with correct ownership in the image.",
    "Use tmpfs for `/tmp` in read-only containers and for sensitive scratch data.",
    "Back up volumes with application-consistent tools and test restores regularly.",
  ],

  interview: [
    {
      question: "What is the difference between a volume and a bind mount?",
      answer: "A named volume is storage managed by Docker (created, located and optionally backed by a driver), portable across hosts and initialised from the image's content when empty. A bind mount maps an existing host path into the container; it depends on the host's directory layout, is never initialised from the image and hides whatever the image had at that path.",
      level: "beginner",
    },
    {
      question: "A container running as UID 10001 gets `Permission denied` writing to a bind-mounted directory. How do you fix it?",
      answer: "File permissions are checked against numeric UIDs. Either run the container with the UID/GID that owns the host directory (`--user $(id -u):$(id -g)`), change the directory's ownership to 10001, or use a named volume whose target directory is created with the right owner in the image. On SELinux hosts also add `:z`/`:Z`.",
      level: "intermediate",
    },
    {
      question: "Why does a database container keep its data across `docker rm` with a volume, and what still needs care when upgrading?",
      answer: "The data directory is a volume mounted over the container's filesystem, so removing the container deletes only its writable layer. When upgrading, minor versions reuse the on-disk format, but major versions of databases such as PostgreSQL require `pg_upgrade` or dump/restore. Always back up before replacing the container.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-volume-flag",
      title: "Parse a `-v` flag",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`parseVolume(spec)\` that converts a \`-v\` value into a mount object \`{ type, source, target, readOnly }\`:

- One part (\`"/data"\`): an **anonymous volume**: \`type: "volume"\`, \`source: null\`.
- Two or three parts \`source:target[:options]\`. If \`source\` starts with \`/\`, \`.\` or \`~\`, it is a \`"bind"\`; otherwise it is a named \`"volume"\`.
- Options are comma-separated; \`ro\` sets \`readOnly: true\` (\`rw\` or anything else leaves it false).
- Throw an \`Error\` with message \`"invalid target"\` if the target does not start with \`/\`.`,
      requirements: ["Detect anonymous, named and bind mounts", "Parse the ro option", "Validate the target is absolute"],
      input: `parseVolume("pgdata:/var/lib/postgresql/data:ro")`,
      expectedOutput: `{ type: "volume", source: "pgdata", target: "/var/lib/postgresql/data", readOnly: true }`,
      starter: `function parseVolume(spec) {
  const [source, target] = spec.split(":");
  return { type: "volume", source, target, readOnly: false };
}
`,
      hints: [
        "Split on `:` and branch on the number of parts.",
        "Use `/^[/.~]/.test(source)` to recognise a host path.",
        "`options.split(\",\").includes(\"ro\")` handles `ro,z` style options.",
      ],
      tests: [
        { description: "named volume, read-only", call: `parseVolume("pgdata:/var/lib/postgresql/data:ro")`, expected: { type: "volume", source: "pgdata", target: "/var/lib/postgresql/data", readOnly: true } },
        { description: "relative bind mount", call: `parseVolume("./src:/app/src")`, expected: { type: "bind", source: "./src", target: "/app/src", readOnly: false } },
        { description: "anonymous volume", call: `parseVolume("/data")`, expected: { type: "volume", source: null, target: "/data", readOnly: false } },
        { description: "absolute bind with ro,z", call: `parseVolume("/etc/app:/config:ro,z")`, expected: { type: "bind", source: "/etc/app", target: "/config", readOnly: true } },
        { description: "home-relative bind, rw", call: `parseVolume("~/.aws:/root/.aws:rw")`, expected: { type: "bind", source: "~/.aws", target: "/root/.aws", readOnly: false }, hidden: true },
        { description: "relative target is rejected", call: `(() => { try { parseVolume("data:app"); return "no error"; } catch (e) { return e.message; } })()`, expected: "invalid target", hidden: true },
      ],
      solution: `function parseVolume(spec) {
  const parts = spec.split(":");
  let source = null;
  let target;
  let options = "";

  if (parts.length === 1) {
    target = parts[0];
  } else {
    [source, target, options = ""] = parts;
  }
  if (!target || !target.startsWith("/")) throw new Error("invalid target");

  const type = source !== null && /^[/.~]/.test(source) ? "bind" : "volume";
  const readOnly = options.split(",").includes("ro");
  return { type, source, target, readOnly };
}`,
      explanation: "Docker distinguishes bind mounts from named volumes purely by the shape of the source: a path-like string is a host path, a bare name is a volume. That is why `-v data:/data` and `-v ./data:/data` behave completely differently. (Windows paths like `C:\\data` add extra parsing rules that Docker handles separately.)",
    },
    {
      kind: "code",
      id: "initial-contents",
      title: "Predict a mount's initial contents",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`initialContents(mount, imageFiles)\` that returns the array of files a container sees at the mount target when it starts. \`mount\` is \`{ type, existing }\`:

- \`"volume"\`: if \`existing\` (the volume's current files) is empty, the image's files are copied in, so return \`imageFiles\`; otherwise return \`existing\`.
- \`"bind"\`: always return \`existing\` (the host directory's files), even if empty.
- \`"tmpfs"\`: always return \`[]\`.`,
      requirements: ["Volume initialisation only when empty", "Bind mounts always shadow the image", "tmpfs starts empty"],
      input: `initialContents({ type: "volume", existing: [] }, ["nginx.conf"])`,
      expectedOutput: `["nginx.conf"]`,
      starter: `function initialContents(mount, imageFiles) {
  return mount.existing;
}
`,
      hints: ["Use a switch on `mount.type`.", "Only the volume case looks at `imageFiles`, and only when `existing.length === 0`."],
      tests: [
        { description: "empty volume is initialised from the image", call: `initialContents({ type: "volume", existing: [] }, ["nginx.conf"])`, expected: ["nginx.conf"] },
        { description: "non-empty volume keeps its data", call: `initialContents({ type: "volume", existing: ["custom.conf"] }, ["nginx.conf"])`, expected: ["custom.conf"] },
        { description: "empty bind mount hides the image", call: `initialContents({ type: "bind", existing: [] }, ["nginx.conf"])`, expected: [] },
        { description: "tmpfs is always empty", call: `initialContents({ type: "tmpfs", existing: ["x"] }, ["y"])`, expected: [], hidden: true },
      ],
      solution: `function initialContents(mount, imageFiles) {
  switch (mount.type) {
    case "volume":
      return mount.existing.length === 0 ? imageFiles : mount.existing;
    case "bind":
      return mount.existing;
    case "tmpfs":
      return [];
    default:
      throw new Error("unknown mount type " + mount.type);
  }
}`,
      explanation: "This one rule explains many surprises: mounting an empty named volume at `/etc/nginx` keeps the default config (copied in), while bind-mounting an empty host directory there removes it and nginx fails to start.",
    },
  ],

  quiz: [
    {
      id: "q-survive",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which storage survives `docker rm` of the container that used it?",
      options: ["The container's writable layer", "A tmpfs mount", "A named volume", "None of them"],
      answer: 2,
      explanation: "Named volumes are independent objects with their own lifecycle. tmpfs and the writable layer go away.",
    },
    {
      id: "q-init",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Bind-mounting an empty host directory to `/usr/share/nginx/html` copies nginx's default index.html into the host directory.",
      answer: false,
      explanation: "Bind mounts are never initialised from the image. Only empty named/anonymous volumes are.",
    },
    {
      id: "q-module",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "`docker run -v \"$PWD\":/app node-app` fails with `Error: Cannot find module 'express'`, but the image ran fine without the mount. Why?",
      options: ["express is not installed in the image", "The bind mount hides the image's /app/node_modules", "Node cannot read bind mounts", "The mount is read-only"],
      answer: 1,
      explanation: "The host directory replaces `/app`, including `node_modules`. Add a volume at `/app/node_modules` or install on the host.",
    },
    {
      id: "q-tmpfs",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about tmpfs mounts are true? (Select all that apply)",
      options: ["Data is stored in memory", "Usage counts against the container's memory limit", "Data persists after the container stops", "Useful for writable /tmp in a --read-only container"],
      answers: [0, 1, 3],
      explanation: "tmpfs is RAM-backed, charged to the memory cgroup, and discarded when the container stops.",
    },
  ],

  recap: [
    "Named volumes: Docker-managed, survive containers, initialised from the image when empty.",
    "Bind mounts: host paths, instant two-way changes, always shadow the image's content.",
    "tmpfs: in-memory, size-limited, gone when the container stops.",
    "`-v` silently creates missing host paths; `--mount` fails loudly.",
    "Permissions are numeric UIDs; align container user and data ownership.",
    "Back up with application-consistent tools; test restores.",
  ],

  flashcards: [
    { id: "fc-volbind", kind: "concept", front: "Volume vs bind mount?", back: "Volume: Docker-managed, portable, pre-populated if empty. Bind: host path, no pre-population, hides image content." },
    { id: "fc-nm", kind: "mistake", front: "Bind-mounted project, `Cannot find module`?", back: "The mount hides the image's node_modules. Add `-v node_modules:/app/node_modules`." },
    { id: "fc-mountsyntax", kind: "syntax", front: "Read-only bind mount with --mount?", back: "`--mount type=bind,source=/host/path,target=/container/path,readonly`" },
    { id: "fc-uid", kind: "concept", front: "Why `Permission denied` on a mount?", back: "Ownership is checked by numeric UID/GID; the container user does not own the mounted files (or SELinux labels are missing)." },
  ],

  references: [
    { label: "Docker Docs: Storage overview", url: "https://docs.docker.com/engine/storage/" },
    { label: "Docker Docs: Volumes", url: "https://docs.docker.com/engine/storage/volumes/" },
    { label: "Docker Docs: Bind mounts", url: "https://docs.docker.com/engine/storage/bind-mounts/" },
    { label: "Docker Docs: tmpfs mounts", url: "https://docs.docker.com/engine/storage/tmpfs/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 9: Container networking                                             */
/* -------------------------------------------------------------------------- */

const containerNetworking: Lesson = {
  slug: "container-networking",
  title: "Container Networking: Bridges, DNS, Host Mode and Port Publishing",
  level: "intermediate",
  minutes: 40,
  summary: "How containers get IP addresses, how they find each other by name on user-defined networks, how published ports reach them from outside, and when to use host or none networking.",
  objectives: [
    "Explain the default bridge, user-defined bridges, host and none network drivers",
    "Use Docker's embedded DNS to connect containers by name",
    "Publish ports safely, including binding to localhost only",
    "Trace a packet from the host to a container through NAT rules, and debug connectivity",
  ],
  keyConcepts: ["Bridge network", "veth pair", "User-defined network", "Embedded DNS (127.0.0.11)", "Network alias", "Port publishing", "DNAT", "Host networking", "host.docker.internal", "Overlay network"],

  what: `Every container gets its own **network namespace** (its own interfaces, routing table and ports). Docker connects those namespaces using **network drivers**:

- **bridge** (default): containers on a host share a virtual switch (a Linux bridge), each with a private IP such as \`172.18.0.5\`. Outbound traffic is NATed through the host.
- **user-defined bridge**: a bridge you create with \`docker network create\`. It adds **automatic DNS**: containers reach each other by **name**.
- **host**: no isolation; the container uses the host's network stack directly.
- **none**: only a loopback interface.
- **overlay** (Swarm) and **macvlan/ipvlan**: multi-host and "container looks like a physical device on the LAN" scenarios.

**Port publishing** (\`-p 8080:80\`) makes a container port reachable from outside the host.`,

  why: `Real applications are several processes that must talk: an API to its database and cache, a reverse proxy to the API. Networking decides:

- **Discovery**: how the API finds the database without hard-coding an IP that changes every restart (answer: DNS names on a user-defined network).
- **Isolation**: the database should not be reachable from the internet or from unrelated containers (answer: separate networks, publish only what must be public).
- **Exposure**: which ports are reachable from the outside world, and on which interface. A Redis published with \`-p 6379:6379\` on a cloud VM is reachable from the internet, and Docker's iptables rules can bypass host firewalls like \`ufw\`.

Misunderstanding these rules causes both "my containers cannot talk to each other" bugs and serious security exposures.`,

  how: `When a container joins a bridge network, Docker:

1. Creates a **veth pair** (a virtual cable). One end goes into the container as \`eth0\`; the other is attached to the bridge (\`docker0\` for the default network, \`br-<id>\` for user-defined ones).
2. Assigns an IP from the network's subnet and sets the default route to the bridge's gateway IP.
3. Configures the container's \`/etc/resolv.conf\`. On **user-defined** networks, it points to Docker's **embedded DNS server at 127.0.0.11**, which answers queries for container names, service names and aliases on the same network and forwards everything else to the host's resolvers.
4. Adds **iptables/nftables** rules: \`MASQUERADE\` (source NAT) for outbound traffic, and for each published port a \`DNAT\` rule that rewrites \`host:8080\` to \`172.18.0.5:80\`. A userland proxy (\`docker-proxy\`) handles some cases such as connections from localhost.

Containers on the same network communicate directly through the bridge. Containers on different networks cannot, unless one is connected to both.`,

  subtopics: [
    {
      title: "Default bridge vs user-defined bridge",
      body: `| | Default \`bridge\` (docker0) | User-defined bridge |
|---|---|---|
| Name resolution between containers | **No** (only legacy \`--link\`) | **Yes**, via embedded DNS |
| Isolation | All unattached containers share it | Only containers you attach |
| Connect/disconnect live | No | \`docker network connect/disconnect\` |
| Configurable subnet, options | Daemon-wide only | Per network |

Always create a user-defined network for multi-container apps. Docker Compose does this automatically: each project gets a \`<project>_default\` network and every service is resolvable by its service name.`,
      code: {
        language: "bash",
        code: `docker network create shop
docker run -d --name db --network shop -e POSTGRES_PASSWORD=dev postgres:17
docker run -d --name api --network shop -e DATABASE_URL=postgres://postgres:dev@db:5432/postgres my-api
docker exec api getent hosts db      # 172.19.0.2  db`,
      },
    },
    {
      title: "Port publishing",
      body: `\`-p [host_ip:]host_port:container_port[/proto]\`:

- \`-p 8080:80\` publishes on **all host interfaces** (0.0.0.0 and ::). On a server, that usually means the internet.
- \`-p 127.0.0.1:8080:80\` publishes on localhost only: the right default for databases and admin UIs on a dev machine or a host behind a reverse proxy.
- \`-p 80\` picks a random free host port (\`docker port <name>\` shows it); \`-P\` does that for every \`EXPOSE\`d port.
- \`-p 5353:53/udp\` for UDP.

Containers on the same network **do not need published ports** to talk to each other; they use the container port directly (\`db:5432\`). Publish only what must be reached from outside Docker.

> [!WARNING]
> Docker inserts its NAT rules before the rules that tools like \`ufw\` or \`firewalld\` manage, so a published port can be reachable even though the host firewall says "deny". Bind to 127.0.0.1, use the \`DOCKER-USER\` chain, or put a cloud firewall/security group in front.`,
    },
    {
      title: "Host and none networking",
      body: `\`--network host\` puts the container in the **host's** network namespace: no NAT, no port mapping (\`-p\` is ignored), the app binds directly to host ports. Use it for maximum network performance or for tools that must see host interfaces (monitoring agents, some VPN or multicast software). Downsides: port conflicts with the host and other containers, and no network isolation. On Docker Desktop, host networking applies to the Linux VM; recent Docker Desktop versions offer it as an opt-in feature.

\`--network none\` gives only \`lo\`: useful for batch jobs that must not have network access (processing untrusted files, offline builds).`,
    },
    {
      title: "Reaching the host and other hosts",
      body: `- From a container to a service on the **host**: \`host.docker.internal\` works out of the box on Docker Desktop; on Linux add \`--add-host=host.docker.internal:host-gateway\`. The service must listen on an interface reachable from the bridge (not only 127.0.0.1 of the host).
- Across **multiple hosts**: overlay networks (Swarm) encapsulate container traffic in VXLAN between hosts; in Kubernetes, the CNI plugin plays this role.
- **IPv6** is off by default for bridge networks; enable it per network with \`--ipv6\`.`,
    },
  ],

  syntax: {
    body: "Network lifecycle commands and run flags.",
    code: {
      language: "bash",
      code: `docker network ls
docker network create --driver bridge --subnet 10.30.0.0/24 backend
docker network inspect backend          # subnet, gateway, attached containers
docker network connect backend web      # attach a running container
docker network disconnect backend web

docker run -d --name cache --network backend --network-alias redis redis:7.4
docker run -d --name web --network backend -p 127.0.0.1:8080:3000 my-web
docker run --rm --network container:web nicolaka/netshoot ss -ltn   # share web's namespace
docker port web                          # 3000/tcp -> 127.0.0.1:8080`,
    },
  },

  examples: [
    {
      id: "default-bridge-dns",
      title: "Name resolution: default bridge vs user-defined",
      level: "basic",
      language: "bash",
      code: `# Default bridge: no DNS between containers
$ docker run -d --name redis1 redis:7.4
$ docker run --rm alpine ping -c1 redis1
ping: bad address 'redis1'

# User-defined bridge: names resolve via 127.0.0.11
$ docker network create app
$ docker run -d --name redis2 --network app redis:7.4
$ docker run --rm --network app alpine ping -c1 redis2
PING redis2 (172.20.0.2): 56 data bytes
64 bytes from 172.20.0.2: seq=0 ttl=64 time=0.091 ms`,
      explanation: "This is the most common Docker networking surprise. The embedded DNS server only serves user-defined networks. Never hard-code container IPs; they change on every restart.",
    },
    {
      id: "reachability-model",
      title: "Modelling who can reach whom",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const containers = {
  proxy: { networks: ["frontend"], publish: ["0.0.0.0:443->443"] },
  api:   { networks: ["frontend", "backend"], publish: [] },
  db:    { networks: ["backend"], publish: ["127.0.0.1:5432->5432"] },
  batch: { networks: ["bridge"], publish: [] }, // default bridge: no DNS
};

function canResolve(from, to) {
  const shared = containers[from].networks.filter(
    (n) => n !== "bridge" && containers[to].networks.includes(n),
  );
  return shared.length > 0 ? "yes via " + shared[0] : "no";
}

for (const [a, b] of [["proxy", "api"], ["api", "db"], ["proxy", "db"], ["batch", "db"]]) {
  console.log(\`\${a} -> \${b}: \${canResolve(a, b)}\`);
}
const internet = Object.entries(containers)
  .filter(([, c]) => c.publish.some((p) => p.startsWith("0.0.0.0")))
  .map(([name]) => name);
console.log("reachable from the internet:", internet);`,
      expectedOutput: `proxy -> api: yes via frontend
api -> db: yes via backend
proxy -> db: no
batch -> db: no
reachable from the internet: [ 'proxy' ]`,
      explanation: "Network segmentation in one picture: the proxy can only reach the API, the API bridges both networks, and the database is reachable only from the API (plus localhost on the host for an admin tool). Only the proxy is published on all interfaces. This is the same topology you will express with `networks:` in Compose.",
    },
    {
      id: "publish-localhost",
      title: "Intermediate: localhost-only publishing and the firewall trap",
      level: "intermediate",
      language: "bash",
      code: `# On a cloud VM with ufw "deny incoming" enabled:
$ docker run -d -p 6379:6379 redis:7.4
$ nmap -p 6379 <public-ip>          # from another machine
6379/tcp open  redis                # reachable! Docker's DNAT bypassed ufw

$ docker rm -f $(docker ps -q --filter ancestor=redis:7.4)
$ docker run -d -p 127.0.0.1:6379:6379 redis:7.4
$ nmap -p 6379 <public-ip>
6379/tcp closed`,
      explanation: "Published ports are implemented with NAT rules that are evaluated before ufw's INPUT rules. Unauthenticated Redis and MongoDB instances exposed this way are regularly compromised. Bind to 127.0.0.1 unless the service is meant to be public, and filter in the `DOCKER-USER` chain or at the cloud firewall.",
    },
    {
      id: "aliases",
      title: "Advanced: network aliases and DNS round-robin",
      level: "advanced",
      language: "bash",
      code: `docker network create search
docker run -d --name es1 --network search --network-alias elasticsearch my-es
docker run -d --name es2 --network search --network-alias elasticsearch my-es

$ docker run --rm --network search alpine nslookup elasticsearch
Name:   elasticsearch
Address: 172.21.0.2
Name:   elasticsearch
Address: 172.21.0.3`,
      explanation: "Several containers can share an alias; the embedded DNS returns all their IPs (in rotating order). Clients that resolve per connection get crude load balancing. Compose uses the same mechanism when you scale a service (`docker compose up --scale api=3`): the service name resolves to every replica.",
    },
    {
      id: "debug-connectivity",
      title: "Real-world: debugging \"connection refused\" between containers",
      level: "real-world",
      language: "bash",
      code: `# Symptom: api logs "connect ECONNREFUSED 172.22.0.3:5432"

# 1. Are they on a common network?
docker inspect -f '{{json .NetworkSettings.Networks}}' api db | jq 'keys'

# 2. Does the name resolve from the api's namespace?
docker run --rm --network container:api nicolaka/netshoot dig +short db

# 3. Is the target listening, and on which address?
docker run --rm --network container:db nicolaka/netshoot ss -ltnp
#   LISTEN 0 244 127.0.0.1:5432  ← listening on loopback only: unreachable from other containers

# 4. Fix: make the server listen on all interfaces inside its namespace
#    (postgres: listen_addresses='*'; node: app.listen(5432, "0.0.0.0"))`,
      explanation: "\"Connection refused\" means the packet arrived but nothing listened on that address and port. Inside a container, binding to 127.0.0.1 makes a service reachable only from that same container. Servers in containers should bind to 0.0.0.0 and rely on networks and publishing rules for isolation.",
    },
  ],

  internals: `### The packet path for \`-p 8080:80\`

\`\`\`text
client → host eth0:8080
  → nat PREROUTING → DOCKER chain: DNAT to 172.18.0.5:80
  → routing: destination is on br-1a2b (the bridge)
  → filter FORWARD → DOCKER-USER (your rules) → DOCKER (accept published)
  → bridge → veth → container eth0:80 → nginx
reply → container → bridge → conntrack reverses the DNAT → client
\`\`\`

Outbound traffic from containers takes the reverse path with \`MASQUERADE\` in \`nat POSTROUTING\`, so remote servers see the host's IP. Connections from the host to its own published port (\`curl localhost:8080\`) do not pass PREROUTING, which is one reason the \`docker-proxy\` userland process exists.

Recent Docker Engine releases add an optional nftables backend instead of iptables; the logical flow is the same.

### The embedded DNS server

Inside each container on a user-defined network, \`/etc/resolv.conf\` contains \`nameserver 127.0.0.11\`. The DNS server runs inside dockerd, but iptables rules in the container's namespace redirect port 53 on 127.0.0.11 to a random port where dockerd listens. It answers from Docker's own records (container names, aliases, Compose service names) and forwards other queries to the resolvers in the host's \`resolv.conf\` (filtered so that a host loopback resolver like \`127.0.0.53\` is replaced with public fallbacks).

> [!NOTE]
> Kubernetes does not use any of this. Pods get IPs from the CNI plugin, Services get virtual IPs implemented by kube-proxy, and CoreDNS provides names. The concepts (namespaces, veth, NAT, DNS-based discovery) carry over directly.`,

  mistakes: [
    {
      title: "Relying on container IP addresses",
      explanation: "IPs are assigned from the subnet at start-up and change when containers restart or are recreated. Use names on a user-defined network.",
      wrong: { language: "bash", code: `-e DATABASE_HOST=172.17.0.3` },
      right: { language: "bash", code: `--network shop -e DATABASE_HOST=db` },
    },
    {
      title: "Binding the server to localhost inside the container",
      explanation: "A dev server that listens on 127.0.0.1 inside the container is unreachable through published ports and from other containers. Listen on 0.0.0.0 (all interfaces of the container's namespace).",
      wrong: { language: "javascript", code: `app.listen(3000, "127.0.0.1");` },
      right: { language: "javascript", code: `app.listen(3000, "0.0.0.0");` },
    },
    {
      title: "Publishing internal services on all interfaces",
      explanation: "`-p 5432:5432` on a server exposes the database to every network the host is on, and Docker's NAT can bypass the host firewall. Publish only public entry points; use `127.0.0.1:` for local access, or no publishing at all for container-to-container traffic.",
    },
    {
      title: "Using `localhost` to reach another container",
      explanation: "`localhost` inside a container is that container's own loopback. Use the other container's name on a shared network (or `host.docker.internal` for the host).",
    },
  ],

  bestPractices: [
    "Create user-defined networks for every multi-container application and refer to containers by name.",
    "Segment networks (frontend/backend) so data stores are reachable only by the services that need them.",
    "Publish only public entry points; bind everything else to 127.0.0.1 or do not publish at all.",
    "Make servers inside containers listen on 0.0.0.0.",
    "Filter traffic in the `DOCKER-USER` chain or at the cloud firewall, not only with ufw/firewalld.",
    "Debug with a tools container sharing the target's network namespace (`--network container:<name>`).",
  ],

  interview: [
    {
      question: "Why can containers on a user-defined network resolve each other by name but not on the default bridge?",
      answer: "On user-defined networks Docker configures containers to use its embedded DNS server (127.0.0.11), which knows container names, aliases and service names on that network. The default bridge predates that feature and only supports the legacy `--link` mechanism; Docker keeps its behaviour for backward compatibility.",
      level: "beginner",
    },
    {
      question: "Explain how `-p 8080:80` works at the packet level.",
      answer: "Docker adds a DNAT rule in the nat table's DOCKER chain that rewrites packets arriving at host port 8080 to the container's IP and port 80. The kernel routes the packet onto the bridge, through the veth pair into the container's namespace. Conntrack remembers the translation so replies are rewritten back. Outbound container traffic is source-NATed (MASQUERADE) to the host IP.",
      level: "intermediate",
    },
    {
      question: "A port published by Docker is reachable from the internet although ufw denies it. Why, and how do you fix it?",
      answer: "Docker programs NAT and FORWARD rules that are evaluated before the INPUT chain ufw manages, so published traffic never hits ufw's rules. Fix by binding the port to 127.0.0.1 or a private interface, adding filters in the DOCKER-USER chain, or using a cloud firewall/security group in front of the host.",
      level: "advanced",
    },
    {
      question: "When would you use `--network host`?",
      answer: "When network performance or direct access to host interfaces matters more than isolation: high-throughput proxies, monitoring agents, software using multicast or many dynamic ports. Trade-offs are no port mapping, possible port conflicts and no network isolation from the host.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "port-conflicts",
      title: "Detect port publishing conflicts",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`findConflicts(specs)\`. Each spec is a \`-p\` value: \`[hostIp:]hostPort:containerPort[/proto]\` (proto defaults to \`tcp\`, hostIp defaults to \`0.0.0.0\`). Two specs **conflict** if they use the same host port and protocol and their host IPs overlap (equal, or either is \`0.0.0.0\`). Return an array of \`[i, j]\` index pairs (i < j) of conflicting specs, sorted by \`i\` then \`j\`.`,
      requirements: ["Parse optional host IP and protocol", "0.0.0.0 overlaps every IP", "TCP and UDP on the same port do not conflict", "Return sorted index pairs"],
      input: `findConflicts(["8080:80", "127.0.0.1:8080:3000", "8081:80"])`,
      expectedOutput: "[[0, 1]]",
      starter: `function findConflicts(specs) {
  return [];
}
`,
      hints: [
        "Split off `/proto` first, then split the rest on `:`. Three parts means an IP is present.",
        "Write `overlaps(ipA, ipB)` returning true if equal or either is `0.0.0.0`.",
        "Compare every pair with two nested loops (j starts at i + 1).",
      ],
      tests: [
        { description: "wildcard overlaps localhost", call: `findConflicts(["8080:80", "127.0.0.1:8080:3000", "8081:80"])`, expected: [[0, 1]] },
        { description: "different IPs do not conflict", call: `findConflicts(["127.0.0.1:5432:5432", "10.0.0.5:5432:5432"])`, expected: [] },
        { description: "tcp and udp can share a port", call: `findConflicts(["53:53/udp", "53:53/tcp", "53:5353"])`, expected: [[1, 2]] },
        { description: "three-way conflict", call: `findConflicts(["80:80", "80:8080", "0.0.0.0:80:9000"])`, expected: [[0, 1], [0, 2], [1, 2]], hidden: true },
        { description: "no specs", call: `findConflicts([])`, expected: [], hidden: true },
      ],
      solution: `function parse(spec) {
  const [mapping, proto = "tcp"] = spec.split("/");
  const parts = mapping.split(":");
  const ip = parts.length === 3 ? parts[0] : "0.0.0.0";
  const hostPort = Number(parts.length === 3 ? parts[1] : parts[0]);
  return { ip, hostPort, proto };
}

function overlaps(a, b) {
  return a === b || a === "0.0.0.0" || b === "0.0.0.0";
}

function findConflicts(specs) {
  const parsed = specs.map(parse);
  const result = [];
  for (let i = 0; i < parsed.length; i++) {
    for (let j = i + 1; j < parsed.length; j++) {
      const a = parsed[i];
      const b = parsed[j];
      if (a.hostPort === b.hostPort && a.proto === b.proto && overlaps(a.ip, b.ip)) {
        result.push([i, j]);
      }
    }
  }
  return result;
}`,
      explanation: "This mirrors the kernel's socket rules: a listener on 0.0.0.0:8080 claims port 8080 on every address, so nothing else can bind 127.0.0.1:8080/tcp. Docker reports this as `Bind for 0.0.0.0:8080 failed: port is already allocated`. TCP and UDP port spaces are independent.",
    },
    {
      kind: "code",
      id: "dns-reachability",
      title: "Which names can a container resolve?",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`resolvableNames(containers, from)\`. \`containers\` maps a container name to \`{ networks: string[], aliases?: string[] }\`. Return the **sorted, de-duplicated** list of names (container names and aliases) that \`from\` can resolve through Docker's embedded DNS:

- Only **user-defined** networks provide DNS: ignore the network named \`"bridge"\`.
- A container can resolve another container (and its aliases) if they share at least one user-defined network.
- A container can always resolve its own name and aliases if it is on at least one user-defined network.`,
      requirements: ["Ignore the default `bridge` network", "Include aliases", "Sort and de-duplicate the result", "Return [] for a container only on the default bridge"],
      input: `resolvableNames({ api: { networks: ["app"] }, db: { networks: ["app"], aliases: ["postgres"] } }, "api")`,
      expectedOutput: `["api", "db", "postgres"]`,
      starter: `function resolvableNames(containers, from) {
  return Object.keys(containers);
}
`,
      hints: [
        "Compute the user-defined networks of `from` first; if there are none, return [].",
        "For each container sharing one of those networks, add its name and aliases to a Set.",
        "Return `[...set].sort()`.",
      ],
      tests: [
        { description: "shared network with alias", call: `resolvableNames({ api: { networks: ["app"] }, db: { networks: ["app"], aliases: ["postgres"] } }, "api")`, expected: ["api", "db", "postgres"] },
        { description: "default bridge has no DNS", call: `resolvableNames({ a: { networks: ["bridge"] }, b: { networks: ["bridge"] } }, "a")`, expected: [] },
        { description: "segmented networks", call: `resolvableNames({ proxy: { networks: ["front"] }, api: { networks: ["front", "back"] }, db: { networks: ["back"] } }, "proxy")`, expected: ["api", "proxy"] },
        { description: "multi-homed container sees both sides", call: `resolvableNames({ proxy: { networks: ["front"] }, api: { networks: ["front", "back"] }, db: { networks: ["back"] } }, "api")`, expected: ["api", "db", "proxy"], hidden: true },
        { description: "shared alias appears once", call: `resolvableNames({ c: { networks: ["n"] }, es1: { networks: ["n"], aliases: ["search"] }, es2: { networks: ["n"], aliases: ["search"] } }, "c")`, expected: ["c", "es1", "es2", "search"], hidden: true },
      ],
      solution: `function resolvableNames(containers, from) {
  const mine = containers[from].networks.filter((n) => n !== "bridge");
  if (mine.length === 0) return [];
  const names = new Set();
  for (const [name, c] of Object.entries(containers)) {
    const shares = c.networks.some((n) => n !== "bridge" && mine.includes(n));
    if (shares) {
      names.add(name);
      for (const alias of c.aliases ?? []) names.add(alias);
    }
  }
  return [...names].sort();
}`,
      explanation: "The embedded DNS server scopes records per network. This is what makes network segmentation meaningful: a proxy on the frontend network cannot even look up the database's address, let alone connect to it.",
    },
    {
      kind: "self-check",
      id: "segment-networks",
      title: "Design a segmented network for a three-tier app",
      difficulty: "medium",
      language: "bash",
      prompt: "Write the `docker network` and `docker run` commands for: an nginx reverse proxy publicly serving port 443, a Node API on port 3000, a PostgreSQL 17 database with a named volume, and a Redis cache. Only the proxy may be reachable from outside; only the API may reach the database and cache; an admin must be able to connect to Postgres from the host machine only.",
      requirements: ["Two user-defined networks", "Correct publishing", "Name-based configuration", "Volume for Postgres"],
      hints: ["Make the API join both networks.", "Publish Postgres on 127.0.0.1 only for the admin."],
      checklist: [
        "Two networks are created, e.g. `frontend` and `backend`",
        "proxy is on `frontend` only and publishes `-p 443:443`",
        "api joins both networks (via `docker network connect` or a second `--network` flag on Docker 25+) and publishes nothing",
        "db and redis are on `backend` only; db uses `-v pgdata:/var/lib/postgresql/data`",
        "db is published as `-p 127.0.0.1:5432:5432` (or not published at all with `docker exec` for admin access)",
        "The API's configuration uses hostnames `db` and `redis`, never IP addresses",
      ],
      solution: `docker network create frontend
docker network create backend

docker run -d --name db --network backend \\
  -v pgdata:/var/lib/postgresql/data -e POSTGRES_PASSWORD_FILE=/run/secrets/pg \\
  -p 127.0.0.1:5432:5432 postgres:17
docker run -d --name redis --network backend redis:7.4

docker run -d --name api --network backend \\
  -e DATABASE_URL=postgres://app@db:5432/app -e REDIS_URL=redis://redis:6379 \\
  ghcr.io/acme/api:2.4.1
docker network connect frontend api

docker run -d --name proxy --network frontend -p 443:443 \\
  -v "$PWD/nginx.conf":/etc/nginx/nginx.conf:ro nginx:1.27   # proxy_pass http://api:3000;`,
      explanation: "The proxy cannot resolve or reach `db` because they share no network; the API is the only bridge between tiers. The database port is available to the host's loopback for admin tools but not to other machines. The next module expresses exactly this topology declaratively with Compose.",
    },
  ],

  quiz: [
    {
      id: "q-default-dns",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Containers on the default `bridge` network can reach each other by container name.",
      answer: false,
      explanation: "Embedded DNS only works on user-defined networks.",
    },
    {
      id: "q-localhost",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "An API container sets `REDIS_HOST=localhost`; Redis runs in another container on the same network. What happens?",
      options: ["It works: localhost means the Docker host", "Connection refused: localhost is the API container's own loopback", "Docker rewrites localhost to the Redis container", "DNS error"],
      answer: 1,
      explanation: "Each container has its own network namespace and loopback. Use `REDIS_HOST=redis` (the container or service name).",
    },
    {
      id: "q-publish",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which flag makes a container's port 5432 reachable only from the Docker host itself?",
      options: ["-p 5432:5432", "-p 127.0.0.1:5432:5432", "--expose 5432", "--network host"],
      answer: 1,
      explanation: "Binding the published port to 127.0.0.1 restricts it to the host's loopback interface.",
    },
    {
      id: "q-dns-ip",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Docker's embedded DNS server listens on which IP address inside containers?",
      accepted: ["127.0.0.11"],
      explanation: "`/etc/resolv.conf` in containers on user-defined networks contains `nameserver 127.0.0.11`.",
    },
    {
      id: "q-host-mode",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "With `--network host`, which statements are true? (Select all that apply)",
      options: ["`-p` mappings are ignored", "The app binds directly to host ports", "The container gets its own IP on docker0", "There is no network isolation from the host"],
      answers: [0, 1, 3],
      explanation: "Host mode shares the host's network namespace: no separate IP, no NAT, no isolation.",
    },
  ],

  recap: [
    "Each container has its own network namespace connected to a bridge with a veth pair.",
    "User-defined networks provide DNS (127.0.0.11) for names and aliases; the default bridge does not.",
    "`-p` creates DNAT rules; publish on 127.0.0.1 unless the service is public, and beware firewall bypass.",
    "Containers on a shared network talk on container ports with no publishing.",
    "Servers must listen on 0.0.0.0 inside containers; localhost means the container itself.",
    "Use host networking only when performance or host interface access outweighs isolation.",
  ],

  flashcards: [
    { id: "fc-udn", kind: "concept", front: "Why always create a user-defined network?", back: "Name-based DNS discovery, isolation from unrelated containers, and live connect/disconnect." },
    { id: "fc-pub", kind: "syntax", front: "Publish container port 80 on host port 8080, localhost only?", back: "`-p 127.0.0.1:8080:80`" },
    { id: "fc-refused", kind: "mistake", front: "Container-to-container \"connection refused\"?", back: "Often the target listens on 127.0.0.1 inside its container. Bind to 0.0.0.0." },
    { id: "fc-hostdi", kind: "syntax", front: "Reach a service on the Linux host from a container?", back: "`--add-host=host.docker.internal:host-gateway`, then connect to `host.docker.internal`." },
  ],

  references: [
    { label: "Docker Docs: Networking overview", url: "https://docs.docker.com/engine/network/" },
    { label: "Docker Docs: Bridge network driver", url: "https://docs.docker.com/engine/network/drivers/bridge/" },
    { label: "Docker Docs: Port publishing and mapping", url: "https://docs.docker.com/engine/network/port-publishing/" },
    { label: "Docker Docs: Packet filtering and firewalls", url: "https://docs.docker.com/engine/network/packet-filtering-firewalls/" },
  ],
};

const storageAndNetworking: Module = {
  slug: "storage-and-networking",
  title: "Storage and Networking",
  level: "intermediate",
  introduction: `Containers are disposable, but data and connections are not. This module covers how to keep data alive with volumes, bind mounts and tmpfs (and the shadowing and permission traps that come with them), and how containers find and reach each other and the outside world through bridges, embedded DNS and published ports.`,
  objectives: [
    "Choose the right mount type and predict what a container sees at a mounted path",
    "Fix UID and permission problems and back up volumes safely",
    "Connect containers by name on user-defined networks and segment tiers",
    "Publish ports safely and debug connectivity problems",
  ],
  lessons: [volumesBindMounts, containerNetworking],
  quiz: [
    {
      id: "m4-db",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "Where should a production PostgreSQL container store its data directory?",
      options: ["In the container's writable layer", "In a named volume (or a volume backed by durable storage)", "In a tmpfs mount", "In the image"],
      answer: 1,
      explanation: "Volumes outlive containers and avoid OverlayFS overhead. tmpfs is lost on stop; the writable layer is lost on removal.",
    },
    {
      id: "m4-shadow",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A deeper mount (e.g. `/app/node_modules`) takes precedence over a mount at its parent path (`/app`).",
      answer: true,
      explanation: "Mounts are stacked; the mount at the more specific path covers that subtree.",
    },
    {
      id: "m4-net",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "The proxy must reach the API, the API must reach the DB, and the proxy must NOT reach the DB. What is the minimal network layout?",
      options: ["One network for all three", "Two networks: proxy+api on one, api+db on the other", "Host networking for all", "Default bridge with --link"],
      answer: 1,
      explanation: "The API joins both networks; the proxy and DB share none.",
    },
    {
      id: "m4-ufw",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Where should you add host-level filtering rules that must apply to Docker-published ports?",
      options: ["ufw INPUT rules", "The DOCKER-USER iptables chain (or an external firewall)", "/etc/hosts", "The container's resolv.conf"],
      answer: 1,
      explanation: "Docker evaluates DOCKER-USER before its own forwarding rules and leaves it untouched across restarts.",
    },
  ],
  assignment: {
    title: "Run a stateful, segmented stack by hand",
    brief: "Without Compose, run a small web stack with plain `docker` commands: a reverse proxy, an API (any language) and PostgreSQL, with proper storage and network segmentation. Then prove data survives upgrades and that segmentation works.",
    requirements: [
      "Create `frontend` and `backend` user-defined networks; only the proxy publishes a port on all interfaces",
      "Run PostgreSQL with a named volume and publish it on 127.0.0.1 only",
      "Configure the API by service names, never IPs",
      "Replace the PostgreSQL container with a newer patch version and verify the data is still there",
      "Back up the volume with a throwaway container and restore it into a new volume",
    ],
    acceptanceCriteria: [
      "`curl` through the proxy returns data from the database",
      "From the proxy container, resolving `db` fails",
      "Data written before the upgrade is readable after it",
      "The restored volume starts a working database",
    ],
    stretchGoals: ["Add a DOCKER-USER rule that blocks a published port from a specific subnet", "Run the API with `--read-only` and tmpfs for `/tmp`"],
  },
  summary: [
    "Volumes for data Docker owns, bind mounts for files you edit, tmpfs for scratch and secrets.",
    "Mounts shadow image content; only empty volumes are initialised from the image.",
    "User-defined networks provide DNS-based discovery and isolation.",
    "Publish minimally, bind to localhost by default, and filter in DOCKER-USER or upstream.",
  ],
};

export default storageAndNetworking;
