import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 3: Images, layers and the build cache                               */
/* -------------------------------------------------------------------------- */

const imagesLayersCache: Lesson = {
  slug: "images-layers-build-cache",
  title: "Images, Layers and the Build Cache",
  level: "beginner",
  minutes: 35,
  summary: "How an image is stored (manifest, config, content-addressed layers), how layers are shared, and the exact rules that decide when a build step is cached or rebuilt.",
  objectives: [
    "Describe an image as a manifest, a config and an ordered list of content-addressed layers",
    "Explain which Dockerfile instructions create filesystem layers",
    "Predict cache hits and misses for each instruction given a set of changed files",
    "Order Dockerfile instructions so that dependency installation is cached across code changes",
  ],
  keyConcepts: ["Image manifest", "Image config", "Layer", "Digest (SHA-256)", "Content addressing", "Build cache", "Cache invalidation", "Instruction ordering"],

  what: `A Docker **image** is not one big file. It is:

- a **manifest**: a small JSON document listing the image's parts by digest;
- a **config**: JSON with the default command, environment, user, working directory, exposed ports and the history of how it was built;
- an ordered list of **layers**: compressed tar archives, each containing the filesystem *changes* made by one build step.

Every part is identified by the **SHA-256 digest** of its content (\`sha256:3f1c…\`). This is called **content addressing**: identical content always has the same digest, so it is stored and downloaded once.

The **build cache** is the builder's memory of previous steps. If a step's inputs have not changed, the builder reuses the layer it produced last time instead of running the step again.`,

  why: `Layers and caching are what make Docker practical at scale:

- **Fast builds.** A well-ordered Dockerfile rebuilds in seconds after a code change because the slow dependency-install step is cached. A badly ordered one reinstalls every dependency on every commit, adding minutes to each CI run.
- **Fast deploys.** When you push a new version, only the layers that changed are uploaded and pulled. A 900 MB image whose code layer changed by 2 MB costs 2 MB of transfer.
- **Less disk.** Fifty services built on the same base image store that base once per host.

Understanding the exact cache rules is the difference between a 30-second and a 10-minute pipeline.`,

  how: `**Layers.** The builder executes the Dockerfile top to bottom. Instructions that change the filesystem (\`RUN\`, \`COPY\`, \`ADD\`) produce a new layer: the diff between the filesystem before and after the step. Instructions such as \`ENV\`, \`WORKDIR\`, \`CMD\`, \`EXPOSE\`, \`USER\` and \`LABEL\` only change the image **config** (WORKDIR may create an empty directory).

**Cache keys.** For each step, the builder computes a key from:

1. the cache key of the **previous step** (the parent),
2. the **instruction text** itself (\`RUN npm ci\`), including any build args it uses,
3. for \`COPY\`/\`ADD\`: a **checksum of the content** of the files being copied (modification times are ignored).

If a key matches an existing cache record, the step is skipped and its layer reused. Because every key includes its parent, **once one step misses, every step after it misses too**. The cache is a chain, not a set.

> [!NOTE]
> \`RUN\` steps are cached on their text, not on what they do. \`RUN apt-get update\` stays cached for months even though package lists change daily, unless something earlier in the chain changes or you build with \`--no-cache\`.`,

  subtopics: [
    {
      title: "Manifests, configs and digests",
      body: `\`docker buildx imagetools inspect --raw node:24-alpine\` shows a registry's view of an image. A multi-platform tag points to an **image index** (manifest list) with one manifest per platform (\`linux/amd64\`, \`linux/arm64\`, …). Each manifest lists a config digest and layer digests with sizes.

Two consequences matter in production:

- A **tag** (\`node:24-alpine\`) is a mutable pointer; a **digest** (\`node@sha256:…\`) is immutable. Pinning by digest guarantees you get identical bytes (see the Registries lesson).
- The **image ID** you see locally is the digest of the config, which changes whenever any layer or config field changes.`,
      code: {
        language: "bash",
        code: `$ docker image inspect my-api:1.4.0 --format '{{json .RootFS.Layers}}'
["sha256:a1b2…","sha256:c3d4…","sha256:e5f6…","sha256:0718…"]

$ docker history my-api:1.4.0
IMAGE          CREATED BY                                      SIZE
9c2e…          CMD ["node" "dist/server.js"]                   0B
<missing>      RUN /bin/sh -c npm run build                    4.1MB
<missing>      COPY . . # buildkit                             1.2MB
<missing>      RUN /bin/sh -c npm ci --omit=dev                88MB
<missing>      COPY package*.json ./ # buildkit                412kB
<missing>      WORKDIR /app                                    0B
<missing>      /bin/sh -c #(nop) ADD file:… in /               8.3MB`,
      },
    },
    {
      title: "Which instructions create layers",
      body: `| Instruction | Layer? | Cache key includes |
|---|---|---|
| \`FROM\` | Base layers | The resolved base image digest |
| \`RUN\` | Yes | Instruction text, build args used, parent |
| \`COPY\` / \`ADD\` | Yes | Content checksums of the source files, destination, flags, parent |
| \`WORKDIR\` | Empty dir only | Text, parent |
| \`ENV\`, \`ARG\`, \`LABEL\`, \`USER\`, \`EXPOSE\`, \`CMD\`, \`ENTRYPOINT\`, \`HEALTHCHECK\` | No (config only) | Text, parent |

Config-only steps are cheap, but they still sit in the chain: changing \`ENV APP_VERSION=1.2.3\` near the top invalidates every step below it. Put frequently changing metadata (version labels, build dates) **at the end** of the Dockerfile.`,
    },
    {
      title: "Ordering for cache efficiency",
      body: `The rule of thumb: **order instructions from least to most frequently changing.**

1. Base image and system packages (change rarely).
2. Dependency manifests (\`package.json\`, \`package-lock.json\`, \`requirements.txt\`, \`go.mod\`).
3. Dependency install (\`npm ci\`, \`pip install\`, \`go mod download\`).
4. Application source code (changes on every commit).
5. Build step and runtime config.

Copying only the manifests before installing means a source change invalidates steps 4–5 but leaves the expensive step 3 cached. Copying the whole context (\`COPY . .\`) before \`npm ci\` makes every commit reinstall every dependency.`,
    },
    {
      title: "Where the cache lives in CI",
      body: `The cache is stored by the **builder** (BuildKit) on the machine that ran the build. Ephemeral CI runners start empty, so without extra configuration every CI build is a cold build. Solutions:

- \`--cache-from\` / \`--cache-to\` with a **registry** cache (\`type=registry,ref=ghcr.io/org/app:buildcache,mode=max\`).
- The **GitHub Actions cache** backend (\`type=gha\`).
- A persistent remote builder shared by the team.

\`mode=max\` exports the cache for **every** stage, including intermediate stages of multi-stage builds; the default \`mode=min\` exports only the layers of the final image.`,
    },
  ],

  syntax: {
    body: "A cache-friendly Dockerfile for a Node.js service. Comments mark which file changes invalidate which steps.",
    code: {
      language: "dockerfile",
      filename: "Dockerfile",
      code: `FROM node:24-alpine                 # cache key: base image digest
WORKDIR /app
COPY package.json package-lock.json ./   # invalidated only when manifests change
RUN npm ci                           # the slow step: cached across code changes
COPY . .                             # invalidated by any source change
RUN npm run build
CMD ["node", "dist/server.js"]`,
    },
  },

  examples: [
    {
      id: "cache-output",
      title: "Reading BuildKit's cache output",
      level: "basic",
      language: "bash",
      code: `$ echo "// tweak" >> src/server.ts
$ docker build -t my-api .
 => [1/6] FROM docker.io/library/node:24-alpine@sha256:…     0.0s
 => CACHED [2/6] WORKDIR /app                                 0.0s
 => CACHED [3/6] COPY package.json package-lock.json ./       0.0s
 => CACHED [4/6] RUN npm ci                                   0.0s
 => [5/6] COPY . .                                            0.1s
 => [6/6] RUN npm run build                                   6.2s`,
      explanation: "Only `src/server.ts` changed. The manifest checksums are identical, so `npm ci` is `CACHED`. `COPY . .` sees a different content checksum and misses, and therefore `RUN npm run build`, whose parent changed, must run again.",
    },
    {
      id: "cache-chain-model",
      title: "Modelling the cache chain",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Simplified cache key: hash(parentKey + instruction + content of copied files)
function hash(text) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h.toString(16);
}

function build(steps, files, cache) {
  let parent = "";
  for (const step of steps) {
    const content = (step.copies ?? []).map((f) => f + "=" + files[f]).join(",");
    const key = hash(parent + "|" + step.text + "|" + content);
    console.log((cache.has(key) ? "CACHED " : "BUILD  ") + step.text);
    cache.add(key);
    parent = key;
  }
}

const steps = [
  { text: "FROM node:24-alpine" },
  { text: "COPY package.json ./", copies: ["package.json"] },
  { text: "RUN npm ci" },
  { text: "COPY src ./src", copies: ["src/app.js"] },
  { text: "RUN npm run build" },
];
const cache = new Set();
build(steps, { "package.json": "v1", "src/app.js": "a" }, cache);
console.log("--- after editing src/app.js");
build(steps, { "package.json": "v1", "src/app.js": "b" }, cache);`,
      expectedOutput: `BUILD  FROM node:24-alpine
BUILD  COPY package.json ./
BUILD  RUN npm ci
BUILD  COPY src ./src
BUILD  RUN npm run build
--- after editing src/app.js
CACHED FROM node:24-alpine
CACHED COPY package.json ./
CACHED RUN npm ci
BUILD  COPY src ./src
BUILD  RUN npm run build`,
      explanation: "Each key includes the parent's key, so a miss propagates down the chain. The first build is cold. After editing a source file, everything up to and including `npm ci` hits the cache; the COPY of `src` and every later step rebuilds.",
    },
    {
      id: "shared-layers",
      title: "Computing disk usage with shared layers",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Sizes in MB. Both services use the same base and runtime layers.
const images = {
  "orders:2.1": [["sha256:base", 8], ["sha256:node24", 120], ["sha256:orders-deps", 90], ["sha256:orders-src", 3]],
  "billing:5.0": [["sha256:base", 8], ["sha256:node24", 120], ["sha256:billing-deps", 70], ["sha256:billing-src", 2]],
};

let logical = 0;
const unique = new Map();
for (const [name, layers] of Object.entries(images)) {
  const size = layers.reduce((sum, [, mb]) => sum + mb, 0);
  console.log(name, size + " MB");
  logical += size;
  for (const [digest, mb] of layers) unique.set(digest, mb);
}
const onDisk = [...unique.values()].reduce((a, b) => a + b, 0);
console.log("sum of image sizes:", logical, "MB");
console.log("actually stored:", onDisk, "MB");`,
      expectedOutput: `orders:2.1 221 MB
billing:5.0 200 MB
sum of image sizes: 421 MB
actually stored: 293 MB`,
      explanation: "`docker images` reports each image's full size, but layers are stored once per digest. The two services share 128 MB of base and runtime layers. `docker system df -v` shows this as SHARED SIZE vs UNIQUE SIZE. Standardising on a few base images across a fleet saves disk and pull time on every node.",
    },
    {
      id: "apt-cache-trap",
      title: "Advanced: the stale apt-get update trap",
      level: "advanced",
      language: "dockerfile",
      code: `# WRONG: two layers. "RUN apt-get update" is cached forever on this builder.
# Weeks later someone adds a package to the second line; the cached, stale
# package index from layer 1 is reused and the install fails with 404 errors.
RUN apt-get update
RUN apt-get install -y curl

# RIGHT: update and install in one step, pinned and cleaned up in the same layer
RUN apt-get update \\
 && apt-get install -y --no-install-recommends curl=7.88.1-10+deb12u8 \\
 && rm -rf /var/lib/apt/lists/*`,
      explanation: "Because RUN is cached by its text, `apt-get update` alone never re-runs. Combining it with the install means any change to the package list changes the instruction text and re-runs the update too. Removing `/var/lib/apt/lists` in the same layer keeps ~20–40 MB of index files out of the image.",
    },
    {
      id: "ci-cache",
      title: "Real-world: persisting the build cache in CI",
      level: "real-world",
      language: "bash",
      code: `docker buildx build \\
  --cache-from type=registry,ref=ghcr.io/acme/orders:buildcache \\
  --cache-to   type=registry,ref=ghcr.io/acme/orders:buildcache,mode=max \\
  --tag ghcr.io/acme/orders:\${GIT_SHA} \\
  --push .

# In GitHub Actions with docker/build-push-action, the equivalent is:
#   cache-from: type=gha
#   cache-to: type=gha,mode=max`,
      explanation: "Each CI job starts with an empty builder. Importing the cache from a registry (or the GitHub Actions cache) lets the job reuse the dependency layers from the previous pipeline run. Teams typically see builds drop from several minutes to under one when only source code changed.",
    },
  ],

  visualization: {
    id: "docker-layers",
    caption: "Edit a file in the simulated build context and rebuild. Watch which instruction is the first cache miss and how every layer below it turns from CACHED to rebuilt. Then reorder the COPY instructions and compare.",
  },

  internals: `### BuildKit's cache in detail

BuildKit (the default builder since Docker Engine 23.0) converts the Dockerfile into a **low-level build graph (LLB)**, a DAG of operations. Each vertex has a **cache key** derived from its definition and its inputs' keys. For file operations, BuildKit computes a **content-based checksum** of the selected files (using file contents and relevant metadata such as mode, but not mtimes), so \`touch\`ing a file without changing it keeps the cache valid.

Cache records live in the builder's local store and are garbage-collected by size and age (\`docker buildx prune\`, \`docker builder prune\`). Exported caches (\`--cache-to\`) are written as an OCI artifact containing layer blobs and a cache manifest.

### Layer storage and transfer

- Layers are pushed as **gzip or zstd-compressed** tarballs. The digest in the manifest is of the *compressed* blob; the config's \`rootfs.diff_ids\` are digests of the *uncompressed* tar.
- On pull, the engine skips any layer whose digest already exists locally ("Already exists").
- Layer order matters: a layer's content is applied on top of all layers below it, so the same file bytes in different positions still produce different chains.

> [!WARNING]
> \`ADD https://…\` and \`RUN curl …\` look similar but cache differently. ADD with a URL checks the remote content; RUN is cached on its text only and will not notice that the remote file changed.`,

  mistakes: [
    {
      title: "Copying the whole context before installing dependencies",
      explanation: "Any source change invalidates the `COPY . .` step, and therefore the dependency install that follows it. Copy only the dependency manifests first.",
      wrong: { language: "dockerfile", code: `COPY . .\nRUN npm ci\nRUN npm run build` },
      right: { language: "dockerfile", code: `COPY package.json package-lock.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build` },
    },
    {
      title: "Putting frequently changing values near the top",
      explanation: "A build arg or label such as the commit SHA used early in the Dockerfile changes on every build and invalidates everything below it. Declare and use it as late as possible.",
      wrong: { language: "dockerfile", code: `FROM node:24-alpine\nARG GIT_SHA\nLABEL org.opencontainers.image.revision=$GIT_SHA\nCOPY package*.json ./\nRUN npm ci` },
      right: { language: "dockerfile", code: `FROM node:24-alpine\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nARG GIT_SHA\nLABEL org.opencontainers.image.revision=$GIT_SHA` },
    },
    {
      title: "Expecting RUN to notice external changes",
      explanation: "`RUN git clone …`, `RUN curl …` or `RUN apt-get update` are cached on their text. To refresh them, change an earlier input deliberately (for example, a pinned version arg) or build with `--no-cache` / `--no-cache-filter <stage>`.",
    },
  ],

  bestPractices: [
    "Order instructions from least to most frequently changing; copy dependency manifests before source code.",
    "Combine package index updates, installs and cleanup in a single RUN.",
    "Declare build args that change every build (commit SHA, build date) at the end of the stage that needs them.",
    "Persist the BuildKit cache in CI with a registry or `type=gha` backend, using `mode=max` for multi-stage builds.",
    "Standardise base images across services so layers are shared on every node.",
    "Run `docker system df` and `docker builder prune` periodically on long-lived builders.",
  ],

  interview: [
    {
      question: "How does Docker decide whether a build step can use the cache?",
      answer: "Each step's cache key combines the parent step's key, the instruction (including build args it uses) and, for COPY/ADD, a checksum of the copied files' content. If a matching record exists, the layer is reused. Since keys chain through parents, the first miss invalidates every later step.",
      level: "beginner",
    },
    {
      question: "Our CI Docker builds are always slow even though local rebuilds are fast. Why, and how do you fix it?",
      answer: "CI runners are ephemeral, so the builder's local cache is empty on every job. Export and import the cache: `--cache-to/--cache-from type=registry,…,mode=max` or `type=gha` in GitHub Actions, or use a persistent remote builder. Also check the Dockerfile ordering so dependency installs are not invalidated by source changes.",
      level: "intermediate",
    },
    {
      question: "What is the difference between an image's tag, image ID and digest?",
      answer: "A tag is a mutable, human-readable pointer in a repository. The digest is the SHA-256 of the manifest (or index) and identifies the exact image content in a registry; it is immutable. The local image ID is the digest of the image config. Pinning `name@sha256:…` guarantees identical content across pulls.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "cache-plan",
      title: "Predict cache hits for a build",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`buildPlan(steps, changedFiles, editedSteps = [])\` that returns an array with \`"CACHED"\` or \`"BUILD"\` for each step.

- A step may have a \`copies\` array of source patterns. A pattern \`"."\` matches every file; a pattern ending in \`/\` matches every file under that directory; any other pattern matches exactly one file path.
- A step **misses** if its index is in \`editedSteps\` (its instruction text changed) or if any changed file matches one of its \`copies\` patterns.
- Once a step misses, **every following step** is \`"BUILD"\`.`,
      requirements: ["Return one entry per step", "Support `.`, directory (`dir/`) and exact patterns", "Edited instruction text causes a miss", "A miss invalidates all later steps"],
      input: `buildPlan([{ instruction: "FROM node:24-alpine" }, { instruction: "COPY package.json ./", copies: ["package.json"] }, { instruction: "RUN npm ci" }, { instruction: "COPY . .", copies: ["."] }], ["src/app.ts"])`,
      expectedOutput: `["CACHED", "CACHED", "CACHED", "BUILD"]`,
      starter: `function buildPlan(steps, changedFiles, editedSteps = []) {
  return steps.map(() => "CACHED");
}
`,
      hints: [
        "Write a helper `matches(pattern, file)` for the three pattern kinds.",
        "Keep a boolean `invalidated` that becomes true at the first miss and never resets.",
        "A step misses when `editedSteps.includes(i)` or some `copies` pattern matches some changed file.",
      ],
      tests: [
        {
          description: "source change only rebuilds from COPY . .",
          call: `buildPlan([{ instruction: "FROM node:24-alpine" }, { instruction: "WORKDIR /app" }, { instruction: "COPY package.json package-lock.json ./", copies: ["package.json", "package-lock.json"] }, { instruction: "RUN npm ci" }, { instruction: "COPY . .", copies: ["."] }, { instruction: "RUN npm run build" }], ["src/app.ts"])`,
          expected: ["CACHED", "CACHED", "CACHED", "CACHED", "BUILD", "BUILD"],
        },
        {
          description: "lockfile change reinstalls dependencies",
          call: `buildPlan([{ instruction: "FROM node:24-alpine" }, { instruction: "WORKDIR /app" }, { instruction: "COPY package.json package-lock.json ./", copies: ["package.json", "package-lock.json"] }, { instruction: "RUN npm ci" }, { instruction: "COPY . .", copies: ["."] }, { instruction: "RUN npm run build" }], ["package-lock.json"])`,
          expected: ["CACHED", "CACHED", "BUILD", "BUILD", "BUILD", "BUILD"],
        },
        {
          description: "nothing changed: everything cached",
          call: `buildPlan([{ instruction: "FROM python:3.13-slim" }, { instruction: "COPY requirements.txt .", copies: ["requirements.txt"] }, { instruction: "RUN pip install -r requirements.txt" }], [])`,
          expected: ["CACHED", "CACHED", "CACHED"],
        },
        {
          description: "edited instruction invalidates the rest",
          call: `buildPlan([{ instruction: "FROM node:24-alpine" }, { instruction: "ENV NODE_ENV=production" }, { instruction: "RUN npm ci" }], [], [1])`,
          expected: ["CACHED", "BUILD", "BUILD"],
        },
        {
          description: "directory pattern matches nested files",
          call: `buildPlan([{ instruction: "FROM golang:1.24" }, { instruction: "COPY go.mod go.sum ./", copies: ["go.mod", "go.sum"] }, { instruction: "RUN go mod download" }, { instruction: "COPY cmd/ ./cmd/", copies: ["cmd/"] }, { instruction: "COPY internal/ ./internal/", copies: ["internal/"] }], ["internal/db/pool.go"])`,
          expected: ["CACHED", "CACHED", "CACHED", "CACHED", "BUILD"],
          hidden: true,
        },
        {
          description: "a file outside every pattern causes no miss",
          call: `buildPlan([{ instruction: "FROM node:24-alpine" }, { instruction: "COPY src/ ./src/", copies: ["src/"] }], ["docs/README.md"])`,
          expected: ["CACHED", "CACHED"],
          hidden: true,
        },
      ],
      solution: `function matches(pattern, file) {
  if (pattern === ".") return true;
  if (pattern.endsWith("/")) return file.startsWith(pattern);
  return file === pattern;
}

function buildPlan(steps, changedFiles, editedSteps = []) {
  let invalidated = false;
  return steps.map((step, i) => {
    if (!invalidated) {
      const sourcesChanged = (step.copies ?? []).some((p) =>
        changedFiles.some((f) => matches(p, f)),
      );
      if (editedSteps.includes(i) || sourcesChanged) invalidated = true;
    }
    return invalidated ? "BUILD" : "CACHED";
  });
}`,
      explanation: "This reproduces the two rules that matter: COPY steps miss when the content of their sources changes, and a miss propagates because every cache key contains its parent's key. Notice how ordering the manifests before `COPY . .` protects `npm ci` from ordinary source edits.",
    },
    {
      kind: "code",
      id: "disk-usage",
      title: "Image size from layers",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `diskUsage(images)` where `images` maps an image name to an array of layers `{ digest, size }` (size in MB). Return `{ logical, unique, shared }`: `logical` is the sum of every image's total size, `unique` is the total size of **distinct** digests (what is actually stored), and `shared` is `logical - unique`.",
      requirements: ["Sum sizes per image for `logical`", "Count each digest once for `unique`", "Compute `shared` as the difference"],
      input: `diskUsage({ a: [{ digest: "d1", size: 10 }, { digest: "d2", size: 5 }], b: [{ digest: "d1", size: 10 }] })`,
      expectedOutput: `{ logical: 25, unique: 15, shared: 10 }`,
      starter: `function diskUsage(images) {
  let logical = 0;
  let unique = 0;
  return { logical, unique, shared: logical - unique };
}
`,
      hints: ["Loop over `Object.values(images)` and every layer in each.", "Use a `Map` from digest to size to deduplicate.", "Sum the Map's values for `unique`."],
      tests: [
        { description: "two images sharing one layer", call: `diskUsage({ a: [{ digest: "d1", size: 10 }, { digest: "d2", size: 5 }], b: [{ digest: "d1", size: 10 }] })`, expected: { logical: 25, unique: 15, shared: 10 } },
        { description: "no images", call: `diskUsage({})`, expected: { logical: 0, unique: 0, shared: 0 } },
        { description: "no shared layers", call: `diskUsage({ x: [{ digest: "a", size: 3 }], y: [{ digest: "b", size: 4 }] })`, expected: { logical: 7, unique: 7, shared: 0 } },
        { description: "three services on one base", call: `diskUsage({ s1: [{ digest: "base", size: 80 }, { digest: "s1", size: 2 }], s2: [{ digest: "base", size: 80 }, { digest: "s2", size: 3 }], s3: [{ digest: "base", size: 80 }] })`, expected: { logical: 245, unique: 85, shared: 160 }, hidden: true },
      ],
      solution: `function diskUsage(images) {
  let logical = 0;
  const byDigest = new Map();
  for (const layers of Object.values(images)) {
    for (const { digest, size } of layers) {
      logical += size;
      byDigest.set(digest, size);
    }
  }
  let unique = 0;
  for (const size of byDigest.values()) unique += size;
  return { logical, unique, shared: logical - unique };
}`,
      explanation: "Layers are stored once per digest, so the real disk cost is the sum over distinct digests. This is why `docker images` totals overstate disk usage and why a common base image across services pays off.",
    },
  ],

  quiz: [
    {
      id: "q-cache-chain",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Step 3 of a 7-step Dockerfile misses the cache. What happens to steps 4–7?",
      options: ["They are cached if their own text is unchanged", "They all rebuild", "Only RUN steps rebuild", "Only COPY steps rebuild"],
      answer: 1,
      explanation: "Every cache key includes the parent's key. A new layer at step 3 gives step 4 a new parent, and so on down the chain.",
    },
    {
      id: "q-touch",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Running `touch package.json` (changing only its modification time) invalidates `COPY package.json ./` with BuildKit.",
      answer: false,
      explanation: "BuildKit checksums file content (and mode), not modification times. Unchanged content keeps the cache valid.",
    },
    {
      id: "q-order-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does every commit reinstall all dependencies with this Dockerfile?",
      code: { language: "dockerfile", code: `FROM python:3.13-slim\nWORKDIR /app\nCOPY . .\nRUN pip install -r requirements.txt\nCMD ["python", "main.py"]` },
      options: [
        "pip has no cache",
        "`COPY . .` includes source files, so any source change invalidates the pip install step below it",
        "WORKDIR invalidates the cache",
        "CMD must come before RUN",
      ],
      answer: 1,
      explanation: "Copy `requirements.txt` alone, run `pip install`, then copy the rest of the source.",
    },
    {
      id: "q-layers",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which instructions add a filesystem layer with content? (Select all that apply)",
      options: ["RUN", "COPY", "ENV", "ADD", "CMD"],
      answers: [0, 1, 3],
      explanation: "RUN, COPY and ADD change files. ENV and CMD only change the image config.",
    },
  ],

  recap: [
    "An image = manifest + config + ordered, content-addressed, compressed layers.",
    "RUN, COPY and ADD create layers; ENV, CMD, USER, LABEL and friends change only config.",
    "Cache key = parent key + instruction (+ build args used) + content checksum of copied files.",
    "The first miss invalidates every later step: order from least to most frequently changing.",
    "RUN is cached by its text, so it never notices external changes on its own.",
    "CI runners need an exported cache (registry or gha) to benefit from caching.",
  ],

  flashcards: [
    { id: "fc-digest", kind: "definition", front: "What is a content digest?", back: "The SHA-256 hash of a blob (layer, config or manifest). Identical content has the same digest; it is immutable." },
    { id: "fc-chain", kind: "concept", front: "Why does one cache miss rebuild every later step?", back: "Each step's cache key includes its parent's key, so a new parent means a new key for every descendant." },
    { id: "fc-order", kind: "mistake", front: "Fix: `COPY . .` then `RUN npm ci`", back: "Copy `package.json` + lockfile first, run `npm ci`, then `COPY . .`." },
    { id: "fc-modemax", kind: "syntax", front: "Export cache for all stages to a registry?", back: "`--cache-to type=registry,ref=<repo>:buildcache,mode=max`" },
  ],

  references: [
    { label: "Docker Docs: Build cache", url: "https://docs.docker.com/build/cache/" },
    { label: "Docker Docs: Cache invalidation", url: "https://docs.docker.com/build/cache/invalidation/" },
    { label: "Docker Docs: Cache storage backends", url: "https://docs.docker.com/build/cache/backends/" },
    { label: "OCI Image Specification", url: "https://github.com/opencontainers/image-spec/blob/main/spec.md" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 4: Dockerfile instructions and .dockerignore                         */
/* -------------------------------------------------------------------------- */

const dockerfileInstructions: Lesson = {
  slug: "dockerfile-instructions",
  title: "Dockerfile Instructions, CMD vs ENTRYPOINT and .dockerignore",
  level: "intermediate",
  minutes: 40,
  summary: "Every Dockerfile instruction you will use in practice, the exec-vs-shell form rules, how CMD and ENTRYPOINT combine, and how the build context and .dockerignore work.",
  objectives: [
    "Use FROM, RUN, COPY, ADD, WORKDIR, ENV, ARG, USER, EXPOSE, HEALTHCHECK, CMD and ENTRYPOINT correctly",
    "Explain exec form vs shell form and its effect on signals",
    "Predict the final command from ENTRYPOINT, CMD and `docker run` arguments",
    "Write a .dockerignore that keeps secrets and junk out of the build context",
  ],
  keyConcepts: ["Build context", "Exec form", "Shell form", "ENTRYPOINT", "CMD", "ARG vs ENV", "COPY vs ADD", "HEALTHCHECK", ".dockerignore"],

  what: `A **Dockerfile** is a text file of instructions that tells the builder how to assemble an image, starting from a base image and applying one instruction at a time.

\`docker build\` also takes a **build context**: the set of files (usually the current directory) the builder is allowed to read with \`COPY\` and \`ADD\`. A **\`.dockerignore\`** file in the context root excludes files from it, the same way \`.gitignore\` excludes files from Git.

The instructions fall into three groups: **filesystem** (\`FROM\`, \`RUN\`, \`COPY\`, \`ADD\`, \`WORKDIR\`), **build-time variables** (\`ARG\`) and **runtime configuration** stored in the image config (\`ENV\`, \`USER\`, \`EXPOSE\`, \`HEALTHCHECK\`, \`STOPSIGNAL\`, \`LABEL\`, \`ENTRYPOINT\`, \`CMD\`).`,

  why: `Most Dockerfile bugs come from a handful of subtle rules:

- A container that ignores \`docker stop\` because \`CMD\` used **shell form**.
- \`docker run myimage --verbose\` that replaces the whole command instead of adding a flag, because the author used \`CMD\` where \`ENTRYPOINT\` was needed.
- A \`.env\` file with production credentials baked into a public image because there was no \`.dockerignore\`.
- A secret passed as \`ARG\` that anyone can read with \`docker history\`.
- Builds that upload a 2 GB \`node_modules\` folder as context before every build.

Knowing the precise semantics of each instruction avoids all of these.`,

  how: `The builder parses the whole Dockerfile first, then executes instructions in order (BuildKit may run independent stages in parallel).

- \`RUN\` starts a temporary container from the current state, runs the command, and snapshots the filesystem diff as a layer.
- \`COPY\`/\`ADD\` read files from the build context (or another stage) and write them as a layer, after applying \`.dockerignore\`.
- Config instructions update the image's JSON config. At \`docker run\`, the runtime reads that config: \`Entrypoint\` + \`Cmd\` become the process argv, \`Env\` becomes the environment, \`User\` the UID, \`WorkingDir\` the cwd.

**Exec form** (\`["node", "server.js"]\`, a JSON array) runs the program directly. **Shell form** (\`node server.js\`) is wrapped as \`["/bin/sh", "-c", "node server.js"]\`, so the shell is PID 1 and variable expansion happens at runtime.

**ENTRYPOINT + CMD:** the final argv is \`ENTRYPOINT ++ CMD\`. Arguments passed to \`docker run IMAGE args…\` **replace CMD**. \`--entrypoint\` replaces ENTRYPOINT. A shell-form ENTRYPOINT ignores CMD and run arguments entirely.`,

  subtopics: [
    {
      title: "FROM, RUN, WORKDIR and the build context",
      body: `- \`FROM image[:tag|@digest] [AS name]\` starts a stage. \`FROM scratch\` starts from an empty filesystem.
- \`RUN\` executes at build time. Each RUN is a layer, so chain related commands with \`&&\` and clean up in the same step.
- \`WORKDIR /app\` sets (and creates) the working directory for later instructions and for the container. Prefer it over \`RUN cd /app\`, which only affects that one RUN.
- The **build context** is sent to the builder. BuildKit transfers only files that instructions actually reference, but anything not excluded by \`.dockerignore\` *can* end up in a layer via \`COPY . .\`.`,
    },
    {
      title: "COPY vs ADD",
      body: `\`COPY src dest\` copies files from the context or another stage. It supports \`--chown=user:group\`, \`--chmod=0755\`, \`--from=stage\` and \`--link\` (copy into an independent layer that survives base changes).

\`ADD\` does everything COPY does plus two "magic" behaviours: it **auto-extracts local tar archives** and it can **fetch URLs and Git repositories**. Because of the magic, prefer COPY unless you specifically want extraction. If you do download with ADD, pin the content: \`ADD --checksum=sha256:… https://…/tool.tar.gz /tmp/\`.`,
    },
    {
      title: "ARG vs ENV",
      body: `| | \`ARG\` | \`ENV\` |
|---|---|---|
| Available during build | Yes (after declaration) | Yes |
| Present in running container | No | Yes |
| Set from CLI | \`--build-arg NAME=value\` | \`docker run -e NAME=value\` (runtime) |
| Visible in \`docker history\` | Yes, when used by RUN | Yes, in config |

An \`ARG\` declared **before** \`FROM\` is only usable in \`FROM\` lines; redeclare it (\`ARG NODE_VERSION\`) inside the stage to use it there. Never pass secrets with ARG or ENV: both are recorded in image metadata. Use BuildKit secret mounts for build-time secrets (next lesson) and runtime injection for runtime secrets.`,
      code: {
        language: "dockerfile",
        code: `ARG NODE_VERSION=24
FROM node:\${NODE_VERSION}-alpine
ARG NODE_VERSION            # re-declare to use inside the stage
RUN echo "building with Node $NODE_VERSION"
ENV NODE_ENV=production     # persists into the running container`,
      },
    },
    {
      title: "ENTRYPOINT, CMD and exec vs shell form",
      body: `| Dockerfile | \`docker run img\` | \`docker run img --port 9000\` |
|---|---|---|
| \`CMD ["node", "app.js"]\` | \`node app.js\` | \`--port 9000\` (CMD replaced, fails) |
| \`ENTRYPOINT ["node", "app.js"]\` | \`node app.js\` | \`node app.js --port 9000\` |
| \`ENTRYPOINT ["node", "app.js"]\` + \`CMD ["--port", "8080"]\` | \`node app.js --port 8080\` | \`node app.js --port 9000\` |
| \`ENTRYPOINT node app.js\` (shell form) | \`/bin/sh -c "node app.js"\` | same: args ignored |

Use **ENTRYPOINT** for the executable that always runs and **CMD** for default arguments the user may override. Always use **exec form** for both, so your process is PID 1 and receives signals. If you need shell features (variable expansion), use a small entrypoint script that ends with \`exec "$@"\`.`,
    },
    {
      title: "USER, EXPOSE, HEALTHCHECK, LABEL and STOPSIGNAL",
      body: `- \`USER 10001:10001\` (or a named user created earlier) makes every later RUN and the container run unprivileged.
- \`EXPOSE 8080\` is **documentation only**; it does not publish the port. Publishing happens with \`-p\` at run time.
- \`HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -qO- http://localhost:8080/healthz || exit 1\` makes Docker mark the container \`healthy\`/\`unhealthy\`; Compose \`depends_on: condition: service_healthy\` uses it. Kubernetes ignores HEALTHCHECK and uses probes instead.
- \`LABEL org.opencontainers.image.source=https://github.com/acme/api\` adds standard OCI metadata.
- \`STOPSIGNAL SIGQUIT\` changes the signal \`docker stop\` sends (nginx uses SIGQUIT for graceful shutdown).`,
    },
    {
      title: ".dockerignore syntax",
      body: `Patterns are matched against paths relative to the context root, using Go \`filepath.Match\` rules plus \`**\`:

- \`node_modules\` excludes the top-level \`node_modules\` directory and everything in it (not \`src/node_modules\`).
- \`*.log\` matches top-level \`.log\` files only; \`**/*.log\` matches them at any depth.
- \`!README.md\` re-includes a file excluded by an earlier pattern. **The last matching line wins.**
- Lines starting with \`#\` are comments.

Since Docker Engine 23 / BuildKit, you can also use a Dockerfile-specific ignore file: \`api.Dockerfile.dockerignore\` next to \`api.Dockerfile\`.`,
      code: {
        language: "text",
        filename: ".dockerignore",
        code: `# dependencies and build output are recreated inside the image
node_modules
dist
coverage
# VCS and editor files
.git
.vscode
**/*.log
# secrets must never enter the context
.env
.env.*
!.env.example
# the Dockerfile itself is rarely needed in the image
Dockerfile*
compose*.yaml`,
      },
    },
  ],

  syntax: {
    body: "A complete single-stage Dockerfile showing every common instruction in a sensible order.",
    code: {
      language: "dockerfile",
      filename: "Dockerfile",
      code: `# syntax=docker/dockerfile:1
FROM node:24-alpine

LABEL org.opencontainers.image.source="https://github.com/acme/orders"
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --chown=node:node . .

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \\
  CMD wget -qO- http://127.0.0.1:3000/healthz || exit 1
STOPSIGNAL SIGTERM

ENTRYPOINT ["node"]
CMD ["server.js"]`,
    },
  },

  examples: [
    {
      id: "entrypoint-resolver",
      title: "Resolving the final command from ENTRYPOINT and CMD",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Shell form (a string) is wrapped in /bin/sh -c
const toArgv = (v) => (typeof v === "string" ? ["/bin/sh", "-c", v] : v ?? []);

function finalCommand({ entrypoint, cmd }, runArgs = []) {
  const cmdPart = runArgs.length ? runArgs : toArgv(cmd);
  if (typeof entrypoint === "string") return toArgv(entrypoint); // shell ENTRYPOINT ignores CMD/args
  return [...toArgv(entrypoint), ...cmdPart].join(" ");
}

const img = { entrypoint: ["node", "app.js"], cmd: ["--port", "8080"] };
console.log(finalCommand(img));
console.log(finalCommand(img, ["--port", "9000"]));
console.log(finalCommand({ cmd: ["node", "app.js"] }, ["sh"]));
console.log(finalCommand({ cmd: "node app.js" }));`,
      expectedOutput: `node app.js --port 8080
node app.js --port 9000
sh
/bin/sh -c node app.js`,
      explanation: "Run arguments replace CMD, never ENTRYPOINT. With only CMD, `docker run img sh` replaces the whole command, which is handy for debugging. Shell form becomes `/bin/sh -c …`, which means the shell, not node, is PID 1.",
    },
    {
      id: "exec-vs-shell",
      title: "Exec form vs shell form and signals",
      level: "intermediate",
      language: "dockerfile",
      code: `# Shell form: PID 1 is /bin/sh; SIGTERM from "docker stop" is not forwarded
CMD node server.js

# Exec form: PID 1 is node; it receives SIGTERM directly
CMD ["node", "server.js"]

# Need env expansion or setup? Use a script that exec's the real process
COPY docker-entrypoint.sh /usr/local/bin/
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "server.js"]

# docker-entrypoint.sh
#   #!/bin/sh
#   set -e
#   export DATABASE_URL="postgres://$DB_USER@$DB_HOST/$DB_NAME"
#   exec "$@"        # replace the shell with node, keeping PID 1`,
      explanation: "`exec \"$@\"` replaces the shell process with the CMD arguments, so node becomes PID 1 and receives signals. This is the pattern used by most official images (postgres, redis, node).",
    },
    {
      id: "arg-env-scope",
      title: "ARG scope across FROM",
      level: "intermediate",
      language: "dockerfile",
      code: `ARG PY_VERSION=3.13
FROM python:\${PY_VERSION}-slim
RUN echo "Python: $PY_VERSION"      # prints "Python: " (empty!)

# Fix: re-declare inside the stage (inherits the default/--build-arg value)
ARG PY_VERSION
RUN echo "Python: $PY_VERSION"      # prints "Python: 3.13"`,
      explanation: "An ARG declared before the first FROM is in the global scope, which is only visible to FROM lines. Each stage must re-declare the ARG to use it. This trips up many multi-stage builds.",
    },
    {
      id: "dockerignore-model",
      title: "Advanced: how .dockerignore's last-match-wins works",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A simplified matcher: exact names and directory prefixes, "*" and "!" negation.
function toRegExp(pattern) {
  const body = pattern.split("*").map((p) => p.replaceAll(".", "\\\\.")).join("[^/]*");
  return new RegExp("^" + body + "(/.*)?$");
}
function ignored(path, rules) {
  let result = false;
  for (const rule of rules) {
    const negate = rule.startsWith("!");
    const pattern = negate ? rule.slice(1) : rule;
    if (toRegExp(pattern).test(path)) result = !negate; // last match wins
  }
  return result;
}

const rules = [".env*", "!.env.example", "node_modules", "*.md", "!README.md"];
for (const p of [".env", ".env.production", ".env.example", "node_modules/x/index.js", "docs/a.md", "NOTES.md", "README.md"]) {
  console.log(p.padEnd(24), ignored(p, rules) ? "excluded" : "sent");
}`,
      expectedOutput: `.env                     excluded
.env.production          excluded
.env.example             sent
node_modules/x/index.js  excluded
docs/a.md                sent
NOTES.md                 excluded
README.md                sent`,
      explanation: "Every rule is evaluated and the last one that matches decides. `!.env.example` re-includes a safe template after `.env*` excluded it. `*.md` only matches top-level files, so `docs/a.md` is still sent; use `**/*.md` to match at any depth.",
    },
    {
      id: "production-dockerfile",
      title: "Real-world: a Python API Dockerfile with healthcheck and non-root user",
      level: "real-world",
      language: "dockerfile",
      code: `# syntax=docker/dockerfile:1
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \\
    PYTHONUNBUFFERED=1 \\
    PIP_NO_CACHE_DIR=1

RUN groupadd --system app && useradd --system --gid app --uid 10001 app
WORKDIR /srv

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY --chown=app:app src/ ./src/

USER app
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=2s --retries=3 \\
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/healthz')"

ENTRYPOINT ["gunicorn", "--bind", "0.0.0.0:8000", "--graceful-timeout", "20"]
CMD ["src.app:app"]`,
      explanation: "`PYTHONUNBUFFERED=1` makes logs appear immediately in `docker logs`. Dependencies install before the source copy for caching. A fixed UID (10001) makes volume permissions predictable across hosts. ENTRYPOINT fixes the server; CMD names the app module, which can be overridden for a different entry point without repeating gunicorn flags.",
    },
  ],

  internals: `### What the builder stores in the image config

\`docker image inspect --format '{{json .Config}}'\` shows the runtime config:

\`\`\`json
{
  "User": "node",
  "Env": ["PATH=/usr/local/sbin:…", "NODE_ENV=production"],
  "Entrypoint": ["node"],
  "Cmd": ["server.js"],
  "WorkingDir": "/app",
  "ExposedPorts": { "3000/tcp": {} },
  "Healthcheck": { "Test": ["CMD-SHELL", "wget -qO- http://127.0.0.1:3000/healthz || exit 1"], "Interval": 30000000000 },
  "StopSignal": "SIGTERM"
}
\`\`\`

At \`docker run\`, these become defaults for the OCI runtime spec. CLI flags (\`-e\`, \`-u\`, \`-w\`, \`--entrypoint\`, trailing args) override them field by field.

### Parser details

- A \`# syntax=docker/dockerfile:1\` line on the first line tells BuildKit to fetch the latest stable **Dockerfile frontend** image, so new syntax (heredocs, \`COPY --link\`, \`RUN --mount\`) works regardless of the installed Docker version.
- Instructions are case-insensitive, but upper case is the convention.
- Variable substitution (\`$VAR\`, \`\${VAR:-default}\`) in instructions is performed **by the builder** for ENV and ARG values; in shell-form RUN, \`$VAR\` is expanded by the shell inside the build container.

> [!NOTE]
> Overriding \`ENTRYPOINT\` with \`docker run --entrypoint\` also resets \`CMD\` to empty, so pass the arguments you need explicitly.`,

  mistakes: [
    {
      title: "Using shell-form CMD for the main process",
      explanation: "The shell becomes PID 1 and does not forward SIGTERM, so every deploy waits for the 10-second kill timeout and in-flight requests are cut off.",
      wrong: { language: "dockerfile", code: `CMD npm start` },
      right: { language: "dockerfile", code: `CMD ["node", "dist/server.js"]   # npm also adds a process that may not forward signals` },
    },
    {
      title: "Passing secrets with ARG or ENV",
      explanation: "Build args used in RUN are recorded in the image history and ENV values are stored in the config. Anyone who can pull the image can read them.",
      wrong: { language: "dockerfile", code: `ARG NPM_TOKEN\nRUN echo "//registry.npmjs.org/:_authToken=$NPM_TOKEN" > .npmrc && npm ci` },
      right: { language: "dockerfile", code: `RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci\n# docker build --secret id=npmrc,src=$HOME/.npmrc .` },
    },
    {
      title: "No .dockerignore",
      explanation: "Without it, `COPY . .` copies `.git`, local `node_modules` (built for your OS, not the image's), `.env` files and test artefacts into the image, making it larger, slower to build and a potential credential leak.",
    },
    {
      title: "Expecting EXPOSE to publish a port",
      explanation: "EXPOSE only records metadata. The container is reachable from the host only when you publish with `-p host:container` (or `-P` to publish all exposed ports to random host ports).",
    },
  ],

  bestPractices: [
    "Start every Dockerfile with `# syntax=docker/dockerfile:1` to get the current stable frontend.",
    "Use exec form for ENTRYPOINT and CMD; use ENTRYPOINT for the binary and CMD for default arguments.",
    "Prefer COPY over ADD; use `ADD --checksum` only when downloading a remote artefact.",
    "Commit a `.dockerignore` that excludes `.git`, dependencies, build output and every `.env*` file.",
    "Set `WORKDIR` instead of `RUN cd`, and a numeric non-root `USER` before CMD.",
    "Never put secrets in ARG, ENV or COPY; use secret mounts at build time and runtime injection.",
  ],

  interview: [
    {
      question: "What is the difference between CMD and ENTRYPOINT?",
      answer: "Both define what runs when the container starts. The final argv is ENTRYPOINT followed by CMD. Arguments to `docker run IMAGE …` replace CMD, while ENTRYPOINT is only replaced with `--entrypoint`. Use ENTRYPOINT for the fixed executable and CMD for overridable default arguments. Both should use exec (JSON array) form.",
      level: "beginner",
    },
    {
      question: "Why is exec form preferred over shell form?",
      answer: "Shell form wraps the command in `/bin/sh -c`, making the shell PID 1. Most shells do not forward SIGTERM to children, so `docker stop` waits for the timeout and SIGKILLs the app without a graceful shutdown. Exec form runs the binary directly as PID 1. Shell-form ENTRYPOINT also ignores CMD and run arguments.",
      level: "intermediate",
    },
    {
      question: "COPY or ADD: which should you use and why?",
      answer: "COPY, by default. ADD additionally auto-extracts local tar archives and fetches remote URLs or Git repos, which is surprising behaviour and, for URLs without `--checksum`, not reproducible. Use ADD only when you intentionally want extraction or a checksummed remote download.",
      level: "intermediate",
    },
    {
      question: "How do ARG values before FROM behave in a multi-stage Dockerfile?",
      answer: "ARGs declared before the first FROM are global and can only be used in FROM lines. To use the value inside a stage, redeclare `ARG NAME` (without a value) in that stage; it then inherits the global default or the `--build-arg` value.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "resolve-command",
      title: "Resolve the container's argv",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`resolveArgv(image, run = {})\` returning the final argv array Docker executes.

- \`image.entrypoint\` and \`image.cmd\` are either an array (exec form), a string (shell form → \`["/bin/sh", "-c", string]\`) or \`undefined\`.
- \`run.args\` (array): if non-empty, replaces CMD.
- \`run.entrypoint\` (string): replaces ENTRYPOINT with \`[run.entrypoint]\` **and clears the image CMD** (run args still apply).
- If the effective ENTRYPOINT is shell form, CMD and run args are ignored.
- Result is \`entrypoint ++ cmd\`.`,
      requirements: ["Handle exec and shell forms", "Run args replace CMD only", "`--entrypoint` clears the image CMD", "Shell-form ENTRYPOINT ignores CMD and args"],
      input: `resolveArgv({ entrypoint: ["node"], cmd: ["server.js"] }, { args: ["worker.js"] })`,
      expectedOutput: `["node", "worker.js"]`,
      starter: `function resolveArgv(image, run = {}) {
  return [...(image.entrypoint ?? []), ...(image.cmd ?? [])];
}
`,
      hints: [
        "Write `toArgv(v)` that wraps strings in `[\"/bin/sh\", \"-c\", v]` and returns `[]` for undefined.",
        "Compute the effective entrypoint and CMD first, considering `run.entrypoint` and `run.args`.",
        "Check for shell-form entrypoint (a string in the image) before concatenating.",
      ],
      tests: [
        { description: "ENTRYPOINT + CMD", call: `resolveArgv({ entrypoint: ["node"], cmd: ["server.js"] })`, expected: ["node", "server.js"] },
        { description: "run args replace CMD", call: `resolveArgv({ entrypoint: ["node"], cmd: ["server.js"] }, { args: ["worker.js"] })`, expected: ["node", "worker.js"] },
        { description: "shell-form CMD", call: `resolveArgv({ cmd: "python app.py" })`, expected: ["/bin/sh", "-c", "python app.py"] },
        { description: "CMD only, run args replace everything", call: `resolveArgv({ cmd: ["nginx", "-g", "daemon off;"] }, { args: ["sh"] })`, expected: ["sh"] },
        { description: "--entrypoint clears image CMD", call: `resolveArgv({ entrypoint: ["node"], cmd: ["server.js"] }, { entrypoint: "sh" })`, expected: ["sh"] },
        { description: "shell-form ENTRYPOINT ignores args", call: `resolveArgv({ entrypoint: "exec gunicorn app:app", cmd: ["--workers", "4"] }, { args: ["--debug"] })`, expected: ["/bin/sh", "-c", "exec gunicorn app:app"], hidden: true },
        { description: "--entrypoint with run args", call: `resolveArgv({ entrypoint: ["node"], cmd: ["server.js"] }, { entrypoint: "ls", args: ["-la", "/app"] })`, expected: ["ls", "-la", "/app"], hidden: true },
      ],
      solution: `function toArgv(value) {
  if (value === undefined) return [];
  return typeof value === "string" ? ["/bin/sh", "-c", value] : value;
}

function resolveArgv(image, run = {}) {
  const hasRunEntrypoint = typeof run.entrypoint === "string";
  const entrypointValue = hasRunEntrypoint ? [run.entrypoint] : image.entrypoint;
  const entrypoint = toArgv(entrypointValue);

  // Shell-form ENTRYPOINT from the image: CMD and args are ignored.
  if (typeof entrypointValue === "string") return entrypoint;

  const imageCmd = hasRunEntrypoint ? [] : toArgv(image.cmd);
  const cmd = run.args && run.args.length ? run.args : imageCmd;
  return [...entrypoint, ...cmd];
}`,
      explanation: "The rules mirror the Docker reference: run arguments override CMD, `--entrypoint` overrides ENTRYPOINT and resets CMD, and a shell-form ENTRYPOINT runs `/bin/sh -c` with a single string, so nothing can be appended to it. That last rule is the main reason to always use exec form.",
    },
    {
      kind: "code",
      id: "dockerignore-matcher",
      title: "Implement a .dockerignore matcher",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`isIgnored(path, lines)\` that returns whether a context-relative \`path\` (e.g. \`"src/app.ts"\`) is excluded by the \`.dockerignore\` \`lines\`.

Rules:
- Skip blank lines and lines starting with \`#\`. Trim whitespace; strip a leading or trailing \`/\` from patterns.
- \`!pattern\` re-includes. **The last matching line wins.**
- \`*\` matches any characters except \`/\`; \`?\` matches one character except \`/\`; \`**/\` matches zero or more directories; a trailing \`**\` matches anything.
- A pattern that matches a directory also matches everything inside it (\`node_modules\` matches \`node_modules/a/b.js\`).
- Patterns are anchored at the context root (\`*.log\` does not match \`logs/a.log\`).`,
      requirements: ["Ignore comments and blank lines", "Support `*`, `?`, `**/` and trailing `**`", "Directory patterns match their contents", "Negation with last-match-wins"],
      input: `isIgnored("README.md", ["*.md", "!README.md"])`,
      expectedOutput: "false",
      starter: `function isIgnored(path, lines) {
  return false;
}
`,
      hints: [
        "Convert each pattern to a RegExp: escape regex metacharacters, translate `**/`, `**`, `*` and `?`.",
        "Anchor with `^` and end with `(?:/.*)?$` so a directory pattern also matches its contents.",
        "Loop over all lines; when one matches, set `ignored = !negated`. Do not stop at the first match.",
      ],
      tests: [
        { description: "directory excludes its contents", call: `isIgnored("node_modules/express/index.js", ["node_modules"])`, expected: true },
        { description: "patterns are anchored at the root", call: `isIgnored("packages/web/node_modules/a.js", ["node_modules"])`, expected: false },
        { description: "*.log only matches the top level", call: `isIgnored("logs/debug.log", ["*.log"])`, expected: false },
        { description: "**/*.log matches at any depth", call: `isIgnored("logs/2026/debug.log", ["**/*.log"])`, expected: true },
        { description: "**/*.log also matches the top level", call: `isIgnored("debug.log", ["**/*.log"])`, expected: true },
        { description: "negation re-includes", call: `isIgnored("README.md", ["*.md", "!README.md"])`, expected: false },
        { description: "last match wins (order matters)", call: `isIgnored("README.md", ["!README.md", "*.md"])`, expected: true },
        { description: "comments and blanks are skipped", call: `isIgnored(".env.local", ["# secrets", "", ".env*"])`, expected: true, hidden: true },
        { description: "? matches one character", call: `[isIgnored("tmp1", ["tmp?"]), isIgnored("tmp12", ["tmp?"])]`, expected: [true, false], hidden: true },
        { description: "leading slash is stripped", call: `isIgnored("dist/main.js", ["/dist/"])`, expected: true, hidden: true },
      ],
      solution: `function globToRegExp(pattern) {
  const special = ".+^$()|[]{}\\\\";
  let re = "";
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === "*") {
      if (pattern[i + 1] === "*") {
        if (pattern[i + 2] === "/") {
          re += "(?:.*/)?"; // **/ : zero or more directories
          i += 2;
        } else {
          re += ".*";       // trailing ** : anything
          i += 1;
        }
      } else {
        re += "[^/]*";
      }
    } else if (c === "?") {
      re += "[^/]";
    } else {
      re += special.includes(c) ? "\\\\" + c : c;
    }
  }
  return new RegExp("^" + re + "(?:/.*)?$");
}

function isIgnored(path, lines) {
  let ignored = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const negate = line.startsWith("!");
    const pattern = (negate ? line.slice(1) : line).replace(/^\\/+/, "").replace(/\\/+$/, "");
    if (globToRegExp(pattern).test(path)) ignored = !negate;
  }
  return ignored;
}`,
      explanation: "Docker evaluates every line and the last match decides, which is what makes `!` exceptions work. The `(?:/.*)?$` suffix implements \"a matching directory excludes its contents\". Anchoring at `^` reproduces Docker's root-relative matching, which is why `**/` is needed to match at any depth.",
    },
    {
      kind: "self-check",
      id: "write-dockerfile",
      title: "Write a production Dockerfile for a Go service",
      difficulty: "medium",
      language: "dockerfile",
      prompt: "Write a single-stage Dockerfile (multi-stage comes next lesson) for a Go 1.24 HTTP service listening on port 8080 with module files `go.mod`/`go.sum` and source under `cmd/` and `internal/`. It must cache module downloads, run as a non-root user, expose and health-check the port, and shut down gracefully. Also write its `.dockerignore`.",
      requirements: ["Cache-friendly order", "Non-root user", "Exec-form ENTRYPOINT", "Healthcheck", ".dockerignore"],
      starter: `FROM golang:1.24
# your instructions here`,
      hints: ["Copy go.mod and go.sum, then `go mod download`, then the source.", "Create a user with a fixed UID and switch to it before ENTRYPOINT."],
      checklist: [
        "`COPY go.mod go.sum ./` and `RUN go mod download` appear before copying `cmd/` and `internal/`",
        "The binary is built with `RUN go build -o /usr/local/bin/server ./cmd/server` (or similar) after the source copy",
        "A `USER` with a non-zero UID is set before `ENTRYPOINT`",
        "`ENTRYPOINT` uses exec form, e.g. `[\"/usr/local/bin/server\"]`",
        "`EXPOSE 8080` and a `HEALTHCHECK` that hits a local endpoint are present",
        "`.dockerignore` excludes `.git`, `.env*` and local build artefacts",
      ],
      solution: `# syntax=docker/dockerfile:1
FROM golang:1.24
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY cmd/ ./cmd/
COPY internal/ ./internal/
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /usr/local/bin/server ./cmd/server
RUN useradd --system --uid 10001 app
USER 10001
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=2s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
ENTRYPOINT ["/usr/local/bin/server"]

# .dockerignore
# .git
# .env*
# bin/
# **/*_test.go
# Dockerfile*`,
      explanation: "Module downloads are cached unless `go.mod`/`go.sum` change. The non-root user and exec-form ENTRYPOINT give least privilege and correct signal handling. This image still contains the whole Go toolchain (~800 MB); the next lesson shrinks it to a few MB with a multi-stage build.",
    },
  ],

  quiz: [
    {
      id: "q-run-args",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What command runs for `docker run img --debug`?",
      code: { language: "dockerfile", code: `ENTRYPOINT ["python", "app.py"]\nCMD ["--port", "8000"]` },
      options: ["python app.py --port 8000 --debug", "python app.py --debug", "--debug", "python app.py --port 8000"],
      answer: 1,
      explanation: "Run arguments replace CMD and are appended to ENTRYPOINT.",
    },
    {
      id: "q-expose",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`EXPOSE 8080` makes the container reachable on host port 8080.",
      answer: false,
      explanation: "EXPOSE is metadata. Publishing requires `-p 8080:8080` (or `-P`).",
    },
    {
      id: "q-arg-history",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A teammate passes an API token with `--build-arg TOKEN=…` and uses it in a RUN. What is the risk?",
      options: ["None, build args are discarded", "The value is recorded in the image history/metadata and readable by anyone who pulls the image", "The build fails", "The token is encrypted in the layer"],
      answer: 1,
      explanation: "Build args used in RUN appear in `docker history` and provenance. Use `RUN --mount=type=secret` instead.",
    },
    {
      id: "q-ignore",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which .dockerignore pattern excludes `.log` files at **any** depth? (write the pattern)",
      accepted: ["**/*.log"],
      explanation: "Patterns are anchored at the context root, so `*.log` only matches top-level files. `**/` matches zero or more directories.",
    },
    {
      id: "q-add",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which behaviours does ADD have that COPY does not? (Select all that apply)",
      options: ["Auto-extracts local tar archives", "Downloads from URLs", "Supports --chown", "Can clone Git repositories"],
      answers: [0, 1, 3],
      explanation: "Both support `--chown`. Extraction, URL fetching and Git sources are ADD-only.",
    },
  ],

  recap: [
    "Build context + Dockerfile → image; `.dockerignore` controls what the context contains (last match wins).",
    "Exec form runs your binary as PID 1; shell form wraps it in `/bin/sh -c` and breaks signals.",
    "Final argv = ENTRYPOINT ++ CMD; run args replace CMD; `--entrypoint` replaces ENTRYPOINT and clears CMD.",
    "ARG is build-time only (and scoped per stage); ENV persists into containers; neither is safe for secrets.",
    "COPY by default; ADD only for extraction or checksummed downloads.",
    "EXPOSE documents, `-p` publishes; HEALTHCHECK drives Docker/Compose health status.",
  ],

  flashcards: [
    { id: "fc-exec", kind: "syntax", front: "Exec form of CMD?", back: "`CMD [\"node\", \"server.js\"]`: a JSON array, no shell, your binary is PID 1." },
    { id: "fc-ep-cmd", kind: "concept", front: "ENTRYPOINT vs CMD?", back: "ENTRYPOINT = fixed executable; CMD = default arguments that `docker run` args replace." },
    { id: "fc-argscope", kind: "mistake", front: "ARG before FROM is empty inside the stage. Why?", back: "Global ARGs are only visible to FROM. Redeclare `ARG NAME` inside the stage." },
    { id: "fc-ignore", kind: "concept", front: ".dockerignore precedence?", back: "Every line is evaluated; the last matching line wins, so `!exception` must come after the broader exclusion." },
  ],

  references: [
    { label: "Dockerfile reference", url: "https://docs.docker.com/reference/dockerfile/" },
    { label: "Docker Docs: Build context and .dockerignore", url: "https://docs.docker.com/build/concepts/context/" },
    { label: "Docker Docs: Dockerfile best practices", url: "https://docs.docker.com/build/building/best-practices/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 5: Multi-stage builds and BuildKit                                   */
/* -------------------------------------------------------------------------- */

const multiStageBuildkit: Lesson = {
  slug: "multi-stage-builds-and-buildkit",
  title: "Multi-Stage Builds and BuildKit Features",
  level: "intermediate",
  minutes: 40,
  summary: "Separate build-time tooling from the runtime image with multi-stage builds, and use BuildKit's cache mounts, secret mounts, parallel stages and multi-platform builds.",
  objectives: [
    "Write multi-stage Dockerfiles that ship only runtime artefacts",
    "Explain how BuildKit decides which stages to build and runs them in parallel",
    "Use cache mounts and secret mounts with `RUN --mount`",
    "Build multi-platform images with buildx",
  ],
  keyConcepts: ["Multi-stage build", "Build stage", "COPY --from", "--target", "BuildKit", "LLB", "Cache mount", "Secret mount", "buildx", "Multi-platform image"],

  what: `A **multi-stage build** is a Dockerfile with several \`FROM\` instructions. Each \`FROM\` starts a new **stage** with its own filesystem. Later stages can copy selected files from earlier ones with \`COPY --from=<stage>\`. Only the **final** stage (or the one selected with \`--target\`) becomes the image; everything else is discarded.

**BuildKit** is Docker's build engine (default since Docker Engine 23.0). It turns the Dockerfile into a dependency graph, builds independent parts in parallel, skips stages the target does not need, and adds features the legacy builder never had: \`RUN --mount\` for caches, secrets and SSH agents, heredocs, and multi-platform builds through \`docker buildx\`.`,

  why: `A compiled or bundled application needs heavy tooling to **build** (compilers, dev dependencies, headers) but almost none of it to **run**. A Go service built in \`golang:1.24\` ships ~800 MB of toolchain; the same binary in a minimal runtime image is ~10 MB.

Smaller runtime images mean:

- **Faster pulls and scale-out**: a node can start a new replica in seconds instead of downloading hundreds of MB.
- **Smaller attack surface**: no compiler, package manager or shell for an attacker to use, and far fewer CVEs reported by scanners.
- **No build secrets in the final image**: tokens used to fetch private dependencies stay in a discarded stage, or never touch a layer at all with secret mounts.

BuildKit's cache mounts and parallelism cut build times further, which compounds across every CI run.`,

  how: `BuildKit parses the Dockerfile into **LLB** (low-level build), a DAG where each node is an operation (pull image, run command, copy files). It then:

1. Starts from the **target** stage (the last one by default) and walks **backwards** through \`FROM <stage>\` and \`COPY --from=<stage>\` edges to find every stage it depends on. **Unreferenced stages are never built.** (The legacy builder built every stage up to the target.)
2. Schedules independent branches **in parallel**: a \`deps\` stage and an \`assets\` stage can build at the same time.
3. Solves each node, using cache keys as described in the cache lesson.

\`RUN --mount\` attaches extra filesystems **only for the duration of that RUN**, and they are not part of the resulting layer:

- \`type=cache,target=/root/.npm\`: a persistent directory reused across builds (package manager caches).
- \`type=secret,id=npmrc,target=/root/.npmrc\`: a file provided with \`--secret\`, never written to the image.
- \`type=ssh\`: forwards your SSH agent for cloning private repositories.
- \`type=bind,from=<stage>,source=…\`: read files from the context or another stage without copying them into a layer.`,

  subtopics: [
    {
      title: "Anatomy of a multi-stage build",
      body: `\`\`\`dockerfile
FROM node:24-alpine AS deps        # stage 1: production dependencies
FROM node:24-alpine AS build       # stage 2: compile TypeScript
FROM node:24-alpine AS runtime     # stage 3: final image
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
\`\`\`

- Name stages with \`AS\`; refer to them by name (indexes like \`--from=0\` break when you reorder).
- \`COPY --from\` can also take an **image**: \`COPY --from=busybox:1.36 /bin/wget /usr/local/bin/\`.
- A stage can start \`FROM\` an earlier stage to inherit its filesystem: \`FROM build AS test\`.
- \`docker build --target test .\` builds up to (and including) the \`test\` stage, which is handy for running tests in CI with the same Dockerfile.`,
    },
    {
      title: "Cache mounts vs layer cache",
      body: `The layer cache is all-or-nothing: if \`package-lock.json\` changes, \`RUN npm ci\` reruns from scratch and downloads every package again. A **cache mount** keeps the package manager's download cache between builds, so only new or changed packages are fetched:

\`\`\`dockerfile
RUN --mount=type=cache,target=/root/.npm npm ci
RUN --mount=type=cache,target=/root/.cache/pip pip install -r requirements.txt
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build go build ./...
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked apt-get update && apt-get install -y gcc
\`\`\`

Cache mount contents are **not** in the image and are local to the builder (they are not exported by \`--cache-to\`). They complement, not replace, the layer cache.`,
    },
    {
      title: "Build secrets and SSH",
      body: `Secret mounts expose a file or environment variable to one RUN step without recording it anywhere:

\`\`\`bash
docker build --secret id=npmrc,src=$HOME/.npmrc .
docker build --secret id=gh_token,env=GITHUB_TOKEN .
docker build --ssh default .            # forwards the local SSH agent
\`\`\`

\`\`\`dockerfile
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci
RUN --mount=type=secret,id=gh_token,env=GH_TOKEN ./fetch-private-assets.sh
RUN --mount=type=ssh git clone git@github.com:acme/private-lib.git
\`\`\`

Changing a secret's value does **not** invalidate the cache (secrets are not part of the cache key), which is intended: the output should not depend on the token.`,
    },
    {
      title: "Multi-platform builds with buildx",
      body: `Teams on Apple Silicon laptops deploying to amd64 servers (or to arm64 Graviton instances) need images for several platforms. \`docker buildx build --platform linux/amd64,linux/arm64 --push .\` produces an **image index** with one manifest per platform; each host pulls the matching one.

BuildKit can build foreign platforms via **QEMU emulation** (simple, slow) or **cross-compilation** (fast): run the build stage on the native platform with \`FROM --platform=$BUILDPLATFORM\` and pass \`TARGETOS\`/\`TARGETARCH\` to the compiler. Go and Rust cross-compile easily, which is why their multi-platform builds take seconds instead of minutes.`,
      code: {
        language: "dockerfile",
        code: `FROM --platform=$BUILDPLATFORM golang:1.24 AS build
ARG TARGETOS TARGETARCH
WORKDIR /src
COPY . .
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -o /out/server ./cmd/server

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/server /server
ENTRYPOINT ["/server"]`,
      },
    },
  ],

  syntax: {
    body: "A three-stage Node.js/TypeScript build with a cache mount, a secret mount and a minimal runtime stage.",
    code: {
      language: "dockerfile",
      filename: "Dockerfile",
      code: `# syntax=docker/dockerfile:1

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \\
    --mount=type=secret,id=npmrc,target=/root/.npmrc \\
    npm ci --omit=dev

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \\
    --mount=type=secret,id=npmrc,target=/root/.npmrc \\
    npm ci
COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps  --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
USER node
CMD ["node", "dist/server.js"]`,
    },
  },

  examples: [
    {
      id: "go-multistage",
      title: "From 850 MB to 12 MB: a Go multi-stage build",
      level: "basic",
      language: "dockerfile",
      code: `# syntax=docker/dockerfile:1
FROM golang:1.24 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/api /api
USER nonroot:nonroot
ENTRYPOINT ["/api"]

# $ docker images
# REPOSITORY  TAG     SIZE
# api         single  851MB   (golang base + toolchain + source)
# api         multi   12.4MB  (distroless static + binary)`,
      explanation: "The build stage keeps the compiler, module cache and source. The runtime stage copies one statically linked binary into a distroless base that contains only CA certificates, timezone data and a non-root user. `CGO_ENABLED=0` makes the binary independent of libc, so it runs without glibc in the runtime image.",
    },
    {
      id: "stage-graph",
      title: "Which stages does BuildKit build?",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Each stage: its base (FROM) and the stages it COPY --from's.
const stages = {
  base:    { from: "node:24-alpine", copyFrom: [] },
  deps:    { from: "base", copyFrom: [] },
  build:   { from: "base", copyFrom: ["deps"] },
  test:    { from: "build", copyFrom: [] },
  docs:    { from: "python:3.13", copyFrom: [] },
  runtime: { from: "node:24-alpine", copyFrom: ["deps", "build"] },
};

function needed(target, seen = new Set()) {
  if (!(target in stages) || seen.has(target)) return seen; // external image or visited
  seen.add(target);
  const { from, copyFrom } = stages[target];
  for (const dep of [from, ...copyFrom]) needed(dep, seen);
  return seen;
}

const order = Object.keys(stages);
const sorted = (set) => order.filter((s) => set.has(s)).join(", ");
console.log("--target runtime:", sorted(needed("runtime")));
console.log("--target test:   ", sorted(needed("test")));
console.log("never built for runtime:", order.filter((s) => !needed("runtime").has(s)).join(", "));`,
      expectedOutput: `--target runtime: base, deps, build, runtime
--target test:    base, deps, build, test
never built for runtime: test, docs`,
      explanation: "BuildKit walks dependencies backwards from the target, so `test` and `docs` are skipped when building `runtime`. The legacy builder would have built every stage that appears before the target in the file, including the slow test stage. `deps` and the `build` steps that do not depend on `deps` can also run in parallel.",
    },
    {
      id: "cache-mount-effect",
      title: "Intermediate: measuring a cache mount",
      level: "intermediate",
      language: "bash",
      code: `# Change one dependency version in package.json/package-lock.json, then rebuild.

# Without a cache mount: the npm ci layer is invalidated and every package is downloaded
 => [deps 4/4] RUN npm ci --omit=dev                         48.3s

# With RUN --mount=type=cache,target=/root/.npm: the layer still rebuilds,
# but npm finds 1,140 of 1,141 tarballs in its cache and downloads one
 => [deps 4/4] RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev   6.9s`,
      explanation: "The layer cache could not help because the lockfile changed. The cache mount persisted npm's download cache across builds, turning a full download into an incremental one. On ephemeral CI runners, cache mounts are empty unless you persist the builder's state, so combine them with registry layer caching.",
    },
    {
      id: "heredoc-and-test-stage",
      title: "Advanced: heredocs and a test stage in the same Dockerfile",
      level: "advanced",
      language: "dockerfile",
      code: `# syntax=docker/dockerfile:1
FROM python:3.13-slim AS base
WORKDIR /app
COPY requirements.txt .
RUN --mount=type=cache,target=/root/.cache/pip pip install -r requirements.txt
COPY src/ ./src/

FROM base AS test
COPY requirements-dev.txt tests/ ./
RUN --mount=type=cache,target=/root/.cache/pip <<EOF
set -e
pip install -r requirements-dev.txt
pytest -q
EOF

FROM base AS runtime
RUN useradd --uid 10001 app
USER 10001
CMD ["gunicorn", "src.app:app", "-b", "0.0.0.0:8000"]

# CI:   docker build --target test .        (fails the pipeline if pytest fails)
# Ship: docker build --target runtime -t api:1.9.0 .`,
      explanation: "Heredocs (Dockerfile syntax 1.4+) let one RUN contain a readable multi-line script. The test stage reuses everything from `base`, so tests run against exactly the dependencies that ship, while dev dependencies never reach the runtime image.",
    },
    {
      id: "ci-buildx",
      title: "Real-world: multi-platform build and push in CI",
      level: "real-world",
      language: "bash",
      code: `docker buildx create --use --name ci-builder
docker buildx build \\
  --platform linux/amd64,linux/arm64 \\
  --secret id=npmrc,src=$HOME/.npmrc \\
  --cache-from type=registry,ref=ghcr.io/acme/web:buildcache \\
  --cache-to   type=registry,ref=ghcr.io/acme/web:buildcache,mode=max \\
  --provenance=mode=max --sbom=true \\
  --tag ghcr.io/acme/web:1.12.0 \\
  --tag ghcr.io/acme/web:sha-\${GIT_SHA} \\
  --push .

docker buildx imagetools inspect ghcr.io/acme/web:1.12.0
# Manifests:
#   Platform: linux/amd64   Platform: linux/arm64   (+ attestation manifests)`,
      explanation: "One command builds both architectures, pushes an image index, attaches SBOM and SLSA provenance attestations, and reuses the registry cache. Kubernetes nodes of either architecture pull the right variant from the same tag.",
    },
  ],

  internals: `### BuildKit architecture

- **Frontend**: converts the Dockerfile into LLB. The \`# syntax=\` directive selects a frontend image (\`docker/dockerfile:1\`), which is why new Dockerfile features ship independently of Docker releases.
- **Solver**: walks the LLB DAG, computes cache keys, deduplicates identical vertices and executes ready vertices concurrently.
- **Workers**: execute operations with runc or containerd, using snapshotters (overlayfs) for filesystems.
- **Exporters**: write the result as a local image, push it to a registry (\`--push\`), write a tarball (\`--output type=tar\`) or plain files (\`--output type=local,dest=out\`).

### Why \`COPY --link\` helps

Without \`--link\`, a COPY layer is computed on top of the previous layers, so changing the base image invalidates it. With \`COPY --link\`, the copied files go into an **independent** layer that can be reused, and even **rebased** onto a new base image without rebuilding, which makes base-image security updates fast.

### Context transfer

BuildKit sends only the files that instructions reference and re-sends only files that changed since the previous build on the same builder. The legacy builder tarred the **entire** context (minus .dockerignore) before every build.

> [!NOTE]
> \`docker build\` is now an alias for \`docker buildx build\` in current Docker releases. Remote builders (Docker Build Cloud, Kubernetes driver) use the same BuildKit engine.`,

  mistakes: [
    {
      title: "Copying the whole build stage into the runtime stage",
      explanation: "`COPY --from=build /app /app` drags source code, dev dependencies and build caches into the final image, undoing the benefit of multi-stage. Copy only the artefacts the runtime needs.",
      wrong: { language: "dockerfile", code: `FROM node:24-alpine\nCOPY --from=build /app /app` },
      right: { language: "dockerfile", code: `FROM node:24-alpine\nCOPY --from=deps /app/node_modules /app/node_modules\nCOPY --from=build /app/dist /app/dist` },
    },
    {
      title: "Building a dynamically linked binary for a static runtime",
      explanation: "A Go binary built with cgo enabled, or a Rust binary linked against glibc, fails in `scratch`/`distroless/static` with a confusing `no such file or directory` (the missing file is the dynamic loader). Build statically (`CGO_ENABLED=0`, musl target) or use a base with the right libc (`distroless/base`).",
    },
    {
      title: "Referring to stages by index",
      explanation: "`COPY --from=0` breaks silently when someone adds a stage at the top. Name every stage with `AS` and refer to names.",
      wrong: { language: "dockerfile", code: `COPY --from=0 /out/app /app` },
      right: { language: "dockerfile", code: `COPY --from=build /out/app /app` },
    },
  ],

  bestPractices: [
    "Use a build stage with full tooling and a minimal runtime stage containing only artefacts.",
    "Name every stage and use `--target` to build test or debug variants from the same Dockerfile.",
    "Use `RUN --mount=type=cache` for package manager caches and `--mount=type=secret` for credentials.",
    "Cross-compile with `FROM --platform=$BUILDPLATFORM` and `TARGETOS`/`TARGETARCH` instead of emulating.",
    "Generate SBOM and provenance attestations at build time (`--sbom=true --provenance=mode=max`).",
  ],

  interview: [
    {
      question: "What problem do multi-stage builds solve?",
      answer: "They separate build-time requirements from runtime requirements in one Dockerfile. Compilers, dev dependencies and source stay in earlier stages; the final stage copies only the artefacts. This shrinks images, reduces the attack surface and CVE count, and keeps build secrets out of the shipped image.",
      level: "beginner",
    },
    {
      question: "How does BuildKit decide which stages to build?",
      answer: "It builds a DAG from the Dockerfile and walks backwards from the target stage through FROM-stage and COPY --from edges. Only stages reachable from the target are built, and independent branches run concurrently. The legacy builder built every stage sequentially up to the target.",
      level: "intermediate",
    },
    {
      question: "How do you use a private npm token during a build without leaking it?",
      answer: "Use a BuildKit secret mount: `RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci` and pass it with `docker build --secret id=npmrc,src=$HOME/.npmrc`. The file exists only during that RUN, is never written to a layer, and is not part of the cache key. ARG/ENV would leave it in the image metadata.",
      level: "intermediate",
    },
    {
      question: "How would you build an image for both amd64 and arm64 efficiently?",
      answer: "Use `docker buildx build --platform linux/amd64,linux/arm64 --push`, producing a multi-platform image index. For speed, run compile stages natively with `FROM --platform=$BUILDPLATFORM` and cross-compile using `TARGETOS`/`TARGETARCH`, falling back to QEMU emulation only for steps that cannot cross-compile.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "stages-to-build",
      title: "Compute the stages BuildKit builds",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `stagesToBuild(stages, target)`. `stages` is an array in Dockerfile order of `{ name, from, copyFrom }`, where `from` is a stage name or an external image, and `copyFrom` is an array of stage names or images. Return the names of the stages that must be built for `target`, **in Dockerfile order**. If `target` is omitted, use the last stage.",
      requirements: ["Follow both `from` and `copyFrom` edges", "Ignore external images", "Return names in Dockerfile order", "Default target is the last stage"],
      input: `stagesToBuild([{ name: "a", from: "alpine", copyFrom: [] }, { name: "b", from: "alpine", copyFrom: [] }, { name: "c", from: "a", copyFrom: [] }], "c")`,
      expectedOutput: `["a", "c"]`,
      starter: `function stagesToBuild(stages, target) {
  return stages.map((s) => s.name);
}
`,
      hints: [
        "Build a Map from stage name to stage for lookups.",
        "Do a depth-first search from the target, adding each visited stage name to a Set.",
        "Filter the original `stages` array by the Set to preserve Dockerfile order.",
      ],
      tests: [
        { description: "skips an unrelated stage", call: `stagesToBuild([{ name: "a", from: "alpine", copyFrom: [] }, { name: "b", from: "alpine", copyFrom: [] }, { name: "c", from: "a", copyFrom: [] }], "c")`, expected: ["a", "c"] },
        { description: "follows COPY --from edges", call: `stagesToBuild([{ name: "deps", from: "node:24", copyFrom: [] }, { name: "build", from: "node:24", copyFrom: [] }, { name: "test", from: "build", copyFrom: [] }, { name: "runtime", from: "node:24-alpine", copyFrom: ["deps", "build"] }])`, expected: ["deps", "build", "runtime"] },
        { description: "external image in copyFrom is ignored", call: `stagesToBuild([{ name: "build", from: "golang:1.24", copyFrom: [] }, { name: "final", from: "scratch", copyFrom: ["build", "busybox:1.36"] }], "final")`, expected: ["build", "final"] },
        { description: "target in the middle", call: `stagesToBuild([{ name: "base", from: "python:3.13", copyFrom: [] }, { name: "test", from: "base", copyFrom: [] }, { name: "runtime", from: "base", copyFrom: [] }], "test")`, expected: ["base", "test"], hidden: true },
        { description: "transitive chain", call: `stagesToBuild([{ name: "a", from: "x", copyFrom: [] }, { name: "b", from: "a", copyFrom: [] }, { name: "c", from: "y", copyFrom: ["b"] }, { name: "d", from: "y", copyFrom: [] }], "c")`, expected: ["a", "b", "c"], hidden: true },
      ],
      solution: `function stagesToBuild(stages, target) {
  const byName = new Map(stages.map((s) => [s.name, s]));
  const goal = target ?? stages[stages.length - 1].name;
  const needed = new Set();

  function visit(name) {
    const stage = byName.get(name);
    if (!stage || needed.has(name)) return; // external image or already visited
    needed.add(name);
    visit(stage.from);
    for (const dep of stage.copyFrom) visit(dep);
  }

  visit(goal);
  return stages.filter((s) => needed.has(s.name)).map((s) => s.name);
}`,
      explanation: "This is the reachability walk BuildKit performs on its LLB graph. Anything not reachable from the target (like a test or docs stage) costs nothing. The real solver also runs independent reachable stages concurrently.",
    },
    {
      kind: "self-check",
      id: "multistage-node",
      title: "Convert a single-stage Node.js Dockerfile to multi-stage",
      difficulty: "hard",
      language: "dockerfile",
      prompt: `This Dockerfile produces a 1.1 GB image containing TypeScript, dev dependencies, tests and a private npm token:

\`\`\`dockerfile
FROM node:24
ARG NPM_TOKEN
WORKDIR /app
COPY . .
RUN echo "//registry.npmjs.org/:_authToken=$NPM_TOKEN" > .npmrc && npm install
RUN npm run build
CMD npm start
\`\`\`

Rewrite it as a multi-stage build that ships only production dependencies and \`dist/\`, uses a secret mount instead of the build arg, caches npm downloads, runs as non-root, and starts \`node dist/server.js\` with correct signal handling.`,
      requirements: ["At least a deps/build stage and a runtime stage", "Secret mount instead of ARG", "Cache mount for npm", "Non-root, exec-form CMD"],
      hints: ["You need two installs: full deps for building, production-only deps for runtime.", "Copy `package*.json` before installing so source changes do not reinstall."],
      checklist: [
        "No `ARG NPM_TOKEN` and no `.npmrc` written by RUN; a `--mount=type=secret` provides it",
        "`npm ci` (not `npm install`) is used with the lockfile copied first",
        "A cache mount targets `/root/.npm`",
        "The runtime stage copies only `node_modules` (production) and `dist/`",
        "The runtime stage uses a slim or alpine base, sets `USER node` (or another non-root user) and `CMD [\"node\", \"dist/server.js\"]`",
        "Building it with `docker build --secret id=npmrc,src=$HOME/.npmrc .` works and `docker history` shows no token",
      ],
      solution: `# syntax=docker/dockerfile:1
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \\
    --mount=type=secret,id=npmrc,target=/root/.npmrc \\
    npm ci --omit=dev

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \\
    --mount=type=secret,id=npmrc,target=/root/.npmrc \\
    npm ci
COPY . .
RUN npm run build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
USER node
CMD ["node", "dist/server.js"]`,
      explanation: "Dev dependencies and TypeScript exist only in the build stage; the runtime gets production `node_modules` and compiled output. The npm token never reaches a layer or history. Typical results: ~1.1 GB → ~180 MB, with npm downloads cached across lockfile changes.",
    },
  ],

  quiz: [
    {
      id: "q-final-stage",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In a multi-stage Dockerfile built without `--target`, which stage becomes the image?",
      options: ["The first stage", "The last stage", "The largest stage", "All stages merged"],
      answer: 1,
      explanation: "The last stage is the default target. Earlier stages contribute only what is copied from them.",
    },
    {
      id: "q-secret-layer",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A file provided via `RUN --mount=type=secret` is written into that RUN's image layer.",
      answer: false,
      explanation: "Mounts exist only while the RUN executes and are excluded from the layer snapshot.",
    },
    {
      id: "q-skip",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A Dockerfile has stages `build`, `lint`, `runtime`. `runtime` copies from `build` only. What does BuildKit do with `lint` when building the default target?",
      options: ["Builds it first", "Builds it in parallel", "Skips it entirely", "Fails the build"],
      answer: 2,
      explanation: "`lint` is not reachable from `runtime`, so BuildKit never builds it. Build it explicitly with `--target lint` in CI.",
    },
    {
      id: "q-nosuchfile",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A Go binary copied into `FROM scratch` fails with `exec /app: no such file or directory`, though `/app` exists. Likely cause?",
      options: ["Wrong file permissions", "The binary is dynamically linked and the loader/libc is missing", "scratch images cannot run binaries", "ENTRYPOINT must be shell form"],
      answer: 1,
      explanation: "The missing file is the dynamic loader (e.g. `/lib64/ld-linux-x86-64.so.2`). Build with `CGO_ENABLED=0` or use a base image that provides libc.",
    },
    {
      id: "q-mounts",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are valid `RUN --mount` types? (Select all that apply)",
      options: ["cache", "secret", "ssh", "volume"],
      answers: [0, 1, 2],
      explanation: "BuildKit supports bind, cache, tmpfs, secret and ssh mounts. `volume` is a runtime concept, not a build mount.",
    },
  ],

  recap: [
    "Multi-stage builds keep tooling in build stages and ship only artefacts in the final stage.",
    "BuildKit builds only stages reachable from the target, in parallel where possible.",
    "`--target` builds test or debug stages from the same Dockerfile.",
    "Cache mounts keep package-manager caches across builds; secret and ssh mounts keep credentials out of layers.",
    "buildx produces multi-platform image indexes; cross-compile with $BUILDPLATFORM for speed.",
  ],

  flashcards: [
    { id: "fc-copyfrom", kind: "syntax", front: "Copy an artefact from a previous stage?", back: "`COPY --from=build /out/app /app` (name stages with `AS build`)." },
    { id: "fc-cachemount", kind: "syntax", front: "Persist npm's download cache across builds?", back: "`RUN --mount=type=cache,target=/root/.npm npm ci`" },
    { id: "fc-secret", kind: "concept", front: "Why use secret mounts over ARG?", back: "Secret mounts are never written to layers, history or cache keys; ARG values used in RUN are recorded in image metadata." },
    { id: "fc-skip", kind: "concept", front: "Does BuildKit build every stage?", back: "No. Only stages reachable from the target through FROM and COPY --from." },
  ],

  references: [
    { label: "Docker Docs: Multi-stage builds", url: "https://docs.docker.com/build/building/multi-stage/" },
    { label: "Docker Docs: BuildKit", url: "https://docs.docker.com/build/buildkit/" },
    { label: "Docker Docs: Build secrets", url: "https://docs.docker.com/build/building/secrets/" },
    { label: "Docker Docs: Multi-platform builds", url: "https://docs.docker.com/build/building/multi-platform/" },
    { label: "Dockerfile reference: RUN --mount", url: "https://docs.docker.com/reference/dockerfile/#run---mount" },
  ],
};

const imagesAndDockerfiles: Module = {
  slug: "images-and-dockerfiles",
  title: "Images and Dockerfiles",
  level: "intermediate",
  introduction: `This module is about building images well. You will learn how images are stored as content-addressed layers, the exact rules of the build cache, every Dockerfile instruction you need in practice (including the ENTRYPOINT/CMD rules and .dockerignore), and how multi-stage builds and BuildKit features turn a 1 GB image with leaked secrets into a small, fast, safe one.`,
  objectives: [
    "Explain image manifests, configs, layers and digests",
    "Predict build cache behaviour and order Dockerfiles for maximum reuse",
    "Use every common Dockerfile instruction correctly, including exec form and .dockerignore",
    "Write multi-stage Dockerfiles using BuildKit cache and secret mounts",
  ],
  lessons: [imagesLayersCache, dockerfileInstructions, multiStageBuildkit],
  quiz: [
    {
      id: "m2-cache-key",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which inputs are part of a COPY step's cache key? (Select all that apply)",
      options: ["The parent step's cache key", "The content of the copied files", "The files' modification times", "The instruction's source/destination and flags"],
      answers: [0, 1, 3],
      explanation: "BuildKit checksums content and relevant metadata like mode, not mtimes.",
    },
    {
      id: "m2-entrypoint",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "`ENTRYPOINT [\"redis-server\"]` and `CMD [\"--port\", \"6379\"]`. What runs for `docker run img --port 7000`?",
      options: ["redis-server --port 6379 --port 7000", "redis-server --port 7000", "--port 7000", "redis-server"],
      answer: 1,
      explanation: "Run arguments replace CMD and are appended to ENTRYPOINT.",
    },
    {
      id: "m2-size",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An image has a 600 MB layer from `RUN wget big.tar.gz` followed by `RUN rm big.tar.gz`. What is the simplest way to remove those 600 MB from the image?",
      options: ["Add `docker image prune`", "Download, use and delete the file in the same RUN, or in a build stage", "Use ADD instead of COPY", "Add the file to .dockerignore"],
      answer: 1,
      explanation: "A later deletion is only a whiteout. Do it in one layer, or keep it in a discarded build stage.",
    },
    {
      id: "m2-ignore-secret",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Without a .dockerignore, `COPY . .` can copy a local `.env` file into the image.",
      answer: true,
      explanation: "Everything in the context is eligible for COPY. Exclude `.env*` explicitly.",
    },
    {
      id: "m2-ci",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "CI builds on fresh runners always take 6 minutes; locally a code change rebuilds in 20 seconds. What is the most effective first fix?",
      options: ["Use a bigger base image", "Export/import the BuildKit cache (`--cache-to/--cache-from` with registry or gha, mode=max)", "Add more RUN instructions", "Disable BuildKit"],
      answer: 1,
      explanation: "Fresh runners have no cache. Persisting the layer cache lets CI reuse dependency layers just like your laptop does.",
    },
  ],
  assignment: {
    title: "Optimise a real service's Dockerfile",
    brief: "Take an existing service (yours or an open-source Node.js, Python or Go app), measure its current image and build times, then rewrite its Dockerfile using everything from this module and report the before/after numbers.",
    requirements: [
      "Record the original image size (`docker images`), layer list (`docker history`) and cold/warm build times",
      "Add a `.dockerignore` that excludes VCS data, dependencies, build output and `.env*`",
      "Reorder instructions so a source-only change does not reinstall dependencies",
      "Convert to a multi-stage build with a minimal runtime stage, exec-form ENTRYPOINT/CMD and a non-root user",
      "Use a cache mount for the package manager and a secret mount for any private registry credential",
    ],
    acceptanceCriteria: [
      "Final image is at least 50% smaller than the original",
      "A source-only change shows `CACHED` for the dependency install step",
      "`docker history` shows no credentials and `docker stop` completes in under 2 seconds",
      "A short write-up explains each change and its measured effect",
    ],
    stretchGoals: ["Add a `test` stage and build it with `--target test`", "Produce a linux/amd64 + linux/arm64 image with buildx"],
  },
  summary: [
    "Images are manifests + configs + content-addressed layers; tags are mutable, digests are not.",
    "Cache keys chain: order instructions from least to most frequently changing.",
    "Exec form, ENTRYPOINT for the binary, CMD for defaults, and a strict .dockerignore.",
    "Multi-stage builds and BuildKit mounts produce small images with no build-time secrets.",
  ],
};

export default imagesAndDockerfiles;
