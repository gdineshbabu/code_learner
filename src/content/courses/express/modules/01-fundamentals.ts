import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: App setup and routing                                            */
/* -------------------------------------------------------------------------- */

const appSetupAndRouting: Lesson = {
  slug: "app-setup-and-routing",
  title: "App Setup and Routing: Methods, Paths, Params and Routers",
  level: "beginner",
  minutes: 30,
  summary: "Create an Express 5 application, map HTTP methods and paths to handlers, read route parameters and split routes into mountable routers.",
  objectives: [
    "Create an Express app and start an HTTP server with app.listen",
    "Define routes for each HTTP method and explain first-match ordering",
    "Use Express 5 path syntax: named params, named wildcards and optional segments",
    "Organise routes with express.Router, app.route and router.param",
  ],
  keyConcepts: ["Application object", "Route = method + path + handler", "Route parameters", "First match wins", "path-to-regexp v8", "express.Router", "Mounting"],

  what: `**Express** is a minimal web framework for Node.js. An Express **application** is a function \`(req, res)\` that Node's \`http\` module can call for every incoming request, plus a registry of **routes** and **middleware**.

A **route** is the combination of an HTTP **method** (\`GET\`, \`POST\`, …), a **path pattern** (\`/users/:id\`) and one or more **handlers**. When a request arrives, Express walks its list of routes in the order they were registered and runs the first handlers whose method and path match.

Express 5 (the current major version, \`latest\` on npm since March 2025) keeps this model from Express 4 but modernises path matching and async error handling.`,

  why: `Node's built-in \`http\` module gives you a single callback per request. Without a framework you end up writing the same code over and over:

- Parsing \`req.url\` and branching on method and path with long \`if/else\` chains.
- Extracting IDs from paths like \`/orders/42/items/7\` by hand.
- Splitting a large API into files without a way to "mount" a group of routes under a prefix.

Express solves exactly these problems with a small, stable API. Because so many Node frameworks (Koa, Fastify's compatibility layer, NestJS's default adapter) copy its request/response model, routing in Express is transferable knowledge.`,

  how: `1. \`express()\` returns an **app function**. \`app.listen(port)\` is a shortcut for \`http.createServer(app).listen(port)\`.
2. Each \`app.get/post/put/patch/delete(path, ...handlers)\` call compiles the path string into a **regular expression** (using the \`path-to-regexp\` library, version 8 in Express 5) and appends a *layer* to the app's internal **router stack**.
3. For each request, the router iterates the stack **in registration order**. A layer matches when its regex matches \`req.path\` *and* its method matches (\`app.all\` matches every method).
4. Named segments captured by the regex are decoded and put on \`req.params\`.
5. The handler either sends a response or calls \`next()\` to let the router continue searching. If nothing matches, Express's final handler responds with **404 Cannot GET /path**.

A **Router** is a mini-app with its own stack. Mounting it with \`app.use("/api/users", usersRouter)\` strips the prefix before the router matches, so the router's paths are written relative to the mount point.`,

  subtopics: [
    {
      title: "Creating the app and starting the server",
      body: `\`app.listen()\` creates an \`http.Server\` and returns it. Keep that return value: you need it for graceful shutdown and tests (see *Production readiness*). In Express 5 the listen callback receives an error argument if the server fails to start (for example \`EADDRINUSE\`), instead of the error being thrown asynchronously.

For HTTPS or HTTP/2 termination you normally put a reverse proxy in front, or pass the app to \`https.createServer(options, app)\`, because the app is just a request listener.`,
      code: {
        language: "javascript",
        filename: "server.js",
        code: `import express from "express";

const app = express();

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

const server = app.listen(3000, (error) => {
  if (error) throw error; // Express 5 passes startup errors here
  console.log("Listening on http://localhost:3000");
});`,
      },
    },
    {
      title: "Route methods and first-match ordering",
      body: `Routes are tried **top to bottom**. A specific route must therefore be registered *before* a generic one that would also match it. \`GET /users/me\` registered after \`GET /users/:id\` will never run, because \`:id\` happily matches the string \`"me"\`.

\`app.all(path, handler)\` matches every method and is useful for a path-level guard. \`HEAD\` requests are automatically served by your \`GET\` handler with the body stripped, and Express answers \`OPTIONS\` with an \`Allow\` header listing the methods defined for that path.`,
    },
    {
      title: "Express 5 path syntax",
      body: `Express 5 upgraded to **path-to-regexp v8**, which removed regex-like features from string paths to fix ReDoS vulnerabilities and ambiguous matching:

| Pattern | Matches | Notes |
|---|---|---|
| \`/users/:id\` | \`/users/42\` | \`req.params.id === "42"\` (always a string) |
| \`/files/*splat\` | \`/files/a/b.txt\` | Wildcards must be **named**; \`req.params.splat\` is an array \`["a", "b.txt"]\` |
| \`/{*splat}\` | \`/\` and everything else | Braces make the wildcard optional so the root also matches |
| \`/posts{/:format}\` | \`/posts\` and \`/posts/json\` | Braces mark an optional group (replaces \`:format?\`) |
| \`/:file.:ext\` | \`/report.pdf\` | Literal characters between params |

The characters \`( ) [ ] ? + !\` are reserved in string paths. Before Express 5 you could write \`/:id(\\\\d+)\` or \`/*\`; now you pass a real \`RegExp\` if you need regex matching, or validate the parameter in the handler.`,
    },
    {
      title: "Query strings are not part of the path",
      body: `Routing only looks at the **path**. \`GET /search?q=express\` matches \`app.get("/search")\`; the query string is parsed separately into \`req.query\`. Express 5 changed the default \`query parser\` setting from \`"extended"\` (the \`qs\` library, which builds nested objects from \`a[b]=c\`) to \`"simple"\` (Node's \`querystring\`), which only produces strings and arrays of strings. Opt back in with \`app.set("query parser", "extended")\` only if you need nested query objects, and validate them (see *Validation with Zod*).`,
    },
    {
      title: "express.Router, app.route and router.param",
      body: `\`express.Router()\` creates an isolated stack of routes and middleware that you mount under a prefix. Each feature (users, orders, auth) gets its own router file, which keeps \`app.js\` short.

\`router.route("/:id")\` lets you chain \`.get().put().delete()\` for one path without repeating it. \`router.param("id", fn)\` runs \`fn(req, res, next, value)\` once per request whenever a route with \`:id\` matches, which is a good place to load the record and 404 early. Use \`express.Router({ mergeParams: true })\` when a nested router needs params from its parent mount path (\`/users/:userId/posts\`).`,
      code: {
        language: "javascript",
        filename: "routes/users.js",
        code: `import { Router } from "express";

export const users = Router();

users.param("id", async (req, res, next, id) => {
  const user = await db.users.findById(id);
  if (!user) return res.status(404).json({ error: "User not found" });
  req.user = user;
  next();
});

users.route("/")
  .get(listUsers)
  .post(createUser);

users.route("/:id")
  .get((req, res) => res.json(req.user))
  .delete(deleteUser);

// app.js
// app.use("/api/users", users);`,
      },
    },
  ],

  syntax: {
    body: "The general shape is `app.METHOD(path, ...handlers)` where each handler is `(req, res, next) => {}`. Routers use the same API and are mounted with `app.use(prefix, router)`.",
    code: {
      language: "javascript",
      code: `app.get(path, handler);            // GET
app.post(path, handler);           // POST
app.put(path, handler);            // PUT
app.patch(path, handler);          // PATCH
app.delete(path, handler);         // DELETE
app.all(path, handler);            // any method

app.get("/users/:id", (req, res) => res.json({ id: req.params.id }));
app.get("/files/*splat", (req, res) => res.send(req.params.splat.join("/")));
app.get("/posts{/:format}", (req, res) => res.send(req.params.format ?? "html"));

const router = express.Router();
router.get("/", handler);
app.use("/api/items", router);     // router sees "/" for "/api/items"`,
    },
  },

  examples: [
    {
      id: "minimal-api",
      title: "A minimal JSON API (server code)",
      level: "basic",
      language: "javascript",
      code: `import express from "express";

const app = express();
app.use(express.json()); // parse JSON bodies into req.body

const todos = [{ id: 1, title: "Learn routing", done: false }];

app.get("/todos", (req, res) => {
  res.json(todos);
});

app.get("/todos/:id", (req, res) => {
  const todo = todos.find((t) => t.id === Number(req.params.id));
  if (!todo) return res.status(404).json({ error: "Not found" });
  res.json(todo);
});

app.post("/todos", (req, res) => {
  const todo = { id: todos.length + 1, title: req.body.title, done: false };
  todos.push(todo);
  res.status(201).json(todo);
});

app.listen(3000);`,
      explanation: "`GET /todos/1` returns the first task as JSON, `GET /todos/99` returns 404, and `POST /todos` with `{\"title\":\"x\"}` returns 201 with the new task. Note `Number(req.params.id)`: route params are **always strings**, so comparing with `===` against a number without converting would never match.",
    },
    {
      id: "matcher-model",
      title: "How Express turns a path into a matcher",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A simplified model of what path-to-regexp does for ":param" segments.
function compile(pattern) {
  const keys = [];
  const source = pattern
    .split("/")
    .map((segment) => {
      if (segment.startsWith(":")) {
        keys.push(segment.slice(1));
        return "([^/]+)"; // one segment, no slashes
      }
      return segment.replace(/[.]/g, "\\\\.");
    })
    .join("/");
  const regex = new RegExp("^" + source + "/?$", "i");
  return (path) => {
    const m = regex.exec(path);
    if (!m) return null;
    const params = {};
    keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
    return params;
  };
}

const match = compile("/users/:userId/posts/:postId");
console.log(match("/users/7/posts/42"));
console.log(match("/users/7/posts/42/")); // trailing slash tolerated (non-strict)
console.log(match("/users/7"));
console.log(match("/users/caf%C3%A9/posts/1"));`,
      expectedOutput: `{ userId: '7', postId: '42' }
{ userId: '7', postId: '42' }
null
{ userId: 'café', postId: '1' }`,
      explanation: "Each `:name` becomes a capture group that matches one path segment. Captured values are URL-decoded and stored as strings. By default Express routing is **case-insensitive** and **non-strict** (a trailing slash is allowed); both can be changed with `app.set('case sensitive routing', true)` and `app.set('strict routing', true)`.",
    },
    {
      id: "first-match",
      title: "First match wins: ordering bugs",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A tiny router that mimics Express's ordered stack.
const stack = [];
const get = (pattern, name) => {
  const re = new RegExp("^" + pattern.replace(/:(\\w+)/g, "(?<$1>[^/]+)") + "$");
  stack.push({ re, name });
};
const dispatch = (path) => {
  for (const layer of stack) {
    const m = layer.re.exec(path);
    if (m) return layer.name + " " + JSON.stringify(m.groups ?? {});
  }
  return "404";
};

get("/users/:id", "getUser");
get("/users/me", "getCurrentUser"); // registered too late
console.log(dispatch("/users/me"));
console.log(dispatch("/users/42"));

stack.length = 0;
get("/users/me", "getCurrentUser"); // specific first
get("/users/:id", "getUser");
console.log(dispatch("/users/me"));`,
      expectedOutput: `getUser {"id":"me"}
getUser {"id":"42"}
getCurrentUser {}`,
      explanation: "The router stops at the first layer that matches (unless the handler calls `next()`). Registering the generic `/users/:id` first shadows `/users/me`. Always register literal paths before parameterised ones that could also match them.",
    },
    {
      id: "splat-and-optional",
      title: "Named wildcards and optional segments (Express 5)",
      level: "advanced",
      language: "javascript",
      code: `// Express 5 (path-to-regexp v8)
app.get("/files/*splat", (req, res) => {
  // GET /files/reports/2026/q1.pdf
  console.log(req.params.splat);       // [ 'reports', '2026', 'q1.pdf' ]
  res.sendFile(req.params.splat.join("/"), { root: "uploads" });
});

app.get("/posts{/:format}", (req, res) => {
  // GET /posts       -> format undefined
  // GET /posts/json  -> format 'json'
  res.send(req.params.format ?? "html");
});

// Express 4 equivalents that now THROW at startup in Express 5:
// app.get("/files/*", ...)          -> "Missing parameter name"
// app.get("/posts/:format?", ...)   -> "Unexpected ? "
// app.get("/user/:id(\\\\d+)", ...) -> "Unexpected ( "`,
      explanation: "Express 5 rejects ambiguous patterns when the route is registered, so upgrade bugs show up at startup rather than in production traffic. Wildcards return an **array** of segments, which is safer than a joined string because you can validate each segment (for example rejecting `..`).",
    },
    {
      id: "feature-routers",
      title: "Real-world: feature routers with nested params",
      level: "real-world",
      language: "javascript",
      code: `// routes/index.js
import { Router } from "express";
import { users } from "./users.js";
import { posts } from "./posts.js";

export const api = Router();
api.use("/users", users);
api.use("/users/:userId/posts", posts);

// routes/posts.js
export const posts = Router({ mergeParams: true });

posts.get("/", async (req, res) => {
  // req.params.userId comes from the parent mount path
  const items = await postService.listByAuthor(req.params.userId);
  res.json(items);
});

// app.js
app.use("/api/v1", api);
// GET /api/v1/users/7/posts  -> posts router sees path "/" with userId "7"`,
      explanation: "Routers compose: the app mounts `api` at `/api/v1`, which mounts feature routers. Each level strips its prefix (`req.baseUrl` records what was stripped). Without `mergeParams: true`, the posts router would not see `userId`, because params belong to the layer that captured them.",
    },
  ],

  visualization: {
    id: "http-request-lifecycle",
    caption: "Follow a request from the TCP connection through Node's HTTP parser into the Express router. Notice that routing happens only after the request line and headers are parsed, and that the first matching route handles the request.",
  },

  internals: `### Layers and the router stack

Internally (in the \`router\` package Express 5 depends on), every \`app.use\` and \`app.METHOD\` call creates a **Layer** holding a compiled matcher and a handler. \`app.get(path, h)\` actually creates a Layer whose handler is a **Route** object, and the Route has its own small stack of method-specific handlers. This is why \`app.route(path).get().post()\` is cheaper: one Layer, one regex test.

On each request the router:

1. Computes \`req.path\` (URL without query string) once.
2. Loops over layers from index 0. For each, it runs the regex; on a match it sets \`req.params\` and calls the handler with a \`next\` function bound to *the next index*.
3. For mounted routers, it **trims** the mount prefix from \`req.url\`, sets \`req.baseUrl\`, and restores the original URL when the sub-router calls \`next()\` to leave.

Matching is linear in the number of layers. For typical apps (tens to hundreds of routes) this is negligible compared with I/O; if you have thousands of routes, group them in routers so whole prefixes are skipped with a single test.

### Why Express 5 changed path syntax

path-to-regexp v0.1 (Express 4) translated patterns like \`/:a-:b\` or \`/*\` into regexes that could backtrack catastrophically (ReDoS, CVE-2024-45296). Version 8 removed optional \`?\`, repeat \`+\`/\`*\` modifiers and inline regex groups, and requires names for wildcards, so every pattern compiles to a linear-time regex.`,

  mistakes: [
    {
      title: "Registering a generic param route before a literal route",
      explanation: "`/users/:id` matches `/users/me`, so a later `/users/me` route is unreachable.",
      wrong: { language: "javascript", code: `app.get("/users/:id", getUser);\napp.get("/users/me", getCurrentUser); // never runs` },
      right: { language: "javascript", code: `app.get("/users/me", getCurrentUser);\napp.get("/users/:id", getUser);` },
    },
    {
      title: "Using Express 4 wildcard and optional syntax in Express 5",
      explanation: "Unnamed `*`, `:param?` and inline regex throw `TypeError` from path-to-regexp when the route is registered.",
      wrong: { language: "javascript", code: `app.get("*", spaFallback);\napp.get("/docs/:page?", showDoc);` },
      right: { language: "javascript", code: `app.get("/{*splat}", spaFallback);\napp.get("/docs{/:page}", showDoc);` },
    },
    {
      title: "Treating route params as numbers",
      explanation: "`req.params` values are strings. Comparing `req.params.id === 1` is always false. Convert and validate explicitly.",
      wrong: { language: "javascript", code: `const item = items.find((i) => i.id === req.params.id); // id is a number in data` },
      right: { language: "javascript", code: `const id = Number.parseInt(req.params.id, 10);\nif (!Number.isInteger(id)) return res.status(400).json({ error: "id must be an integer" });\nconst item = items.find((i) => i.id === id);` },
    },
    {
      title: "Forgetting mergeParams on nested routers",
      explanation: "A router mounted at `/users/:userId/posts` does not see `userId` unless created with `Router({ mergeParams: true })`.",
    },
  ],

  bestPractices: [
    "Export the `app` from one module and call `listen` in another (`server.js`), so tests can import the app without opening a port.",
    "Group routes by feature in `Router` instances and mount them under a versioned prefix such as `/api/v1`.",
    "Register literal routes before parameterised ones, and keep a final 404 handler after all routes (see *Error handling*).",
    "Validate and convert every route param and query value at the edge instead of trusting the string.",
    "Use `router.param` or a small loader middleware to fetch a resource once and 404 early, rather than repeating lookups in each handler.",
  ],

  interview: [
    {
      question: "How does Express decide which handler runs for a request?",
      answer: "It iterates its router stack in registration order. Each layer has a compiled path regex and (for routes) a method set. The first layer whose path and method match runs; it may end the response or call `next()` to continue to the next matching layer. If no layer sends a response, the final handler returns 404.",
      level: "beginner",
    },
    {
      question: "What changed about route paths between Express 4 and Express 5?",
      answer: "Express 5 uses path-to-regexp v8. Wildcards must be named (`/*splat`) and produce arrays, optional parts use braces (`{/:id}`) instead of `?`, and inline regex like `:id(\\\\d+)` and the characters `()[]?+!` are no longer allowed in strings. The goal was to remove ReDoS-prone patterns and ambiguity.",
      level: "intermediate",
    },
    {
      question: "What is the difference between app.use('/api', router) and app.get('/api', handler)?",
      answer: "`app.use` matches the prefix and any path beneath it, for every method, and strips the prefix before calling the router or middleware. `app.get` matches only GET (and HEAD) requests whose full path equals `/api` (modulo trailing slash and case settings).",
      level: "intermediate",
    },
    {
      question: "Why separate the app from the call to listen()?",
      answer: "The app is a plain request listener. Exporting it without listening allows tests (supertest) to bind it to an ephemeral port, lets you wrap it in HTTPS or HTTP/2 servers, and lets the entrypoint own process concerns like signals and graceful shutdown.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "route-matcher",
      title: "Build an Express-style route matcher",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`matchRoute(pattern, path)\` that supports two Express 5 features:

- \`:name\` segments, which match exactly one non-empty segment and are URL-decoded.
- A final \`*name\` segment, which matches **one or more** remaining segments and returns them as an **array**.

Return an object of params on a match or \`null\` otherwise. Ignore a single trailing slash on \`path\`. Literal segments compare case-insensitively.`,
      requirements: ["Return null when segment counts don't fit", "Decode params with decodeURIComponent", "Wildcard value is an array of the remaining segments"],
      input: `matchRoute("/files/*splat", "/files/a/b.txt")`,
      expectedOutput: `{ splat: ["a", "b.txt"] }`,
      starter: `function matchRoute(pattern, path) {
  // Split both into segments and walk them together.
  return null;
}
`,
      hints: [
        "Split on '/' after removing the leading slash and a trailing slash from the path.",
        "Loop over pattern segments; for ':x' take one path segment, for '*x' take all the rest (at least one).",
        "After the loop, the match only succeeds if every path segment was consumed.",
      ],
      tests: [
        { description: "single param", call: `matchRoute("/users/:id", "/users/42")`, expected: { id: "42" } },
        { description: "two params", call: `matchRoute("/users/:userId/posts/:postId", "/users/7/posts/9")`, expected: { userId: "7", postId: "9" } },
        { description: "no match on extra segment", call: `matchRoute("/users/:id", "/users/42/edit")`, expected: null },
        { description: "wildcard returns array", call: `matchRoute("/files/*splat", "/files/a/b.txt")`, expected: { splat: ["a", "b.txt"] } },
        { description: "wildcard needs at least one segment", call: `matchRoute("/files/*splat", "/files")`, expected: null },
        { description: "trailing slash, decoding and case-insensitive literals", call: `matchRoute("/Tags/:name", "/tags/node%20js/")`, expected: { name: "node js" }, hidden: true },
      ],
      solution: `function matchRoute(pattern, path) {
  const split = (s) => s.replace(/^\\//, "").replace(/\\/$/, "").split("/").filter((x, i, arr) => !(x === "" && arr.length === 1));
  const p = split(pattern);
  const s = split(path);
  const params = {};
  let i = 0;
  for (let j = 0; j < p.length; j++) {
    const seg = p[j];
    if (seg.startsWith("*")) {
      const rest = s.slice(i);
      if (rest.length === 0) return null;
      params[seg.slice(1)] = rest.map(decodeURIComponent);
      i = s.length;
      continue;
    }
    if (i >= s.length) return null;
    if (seg.startsWith(":")) {
      if (s[i] === "") return null;
      params[seg.slice(1)] = decodeURIComponent(s[i]);
    } else if (seg.toLowerCase() !== s[i].toLowerCase()) {
      return null;
    }
    i++;
  }
  return i === s.length ? params : null;
}`,
      explanation: "The matcher consumes path segments in lockstep with pattern segments. A wildcard swallows the remainder (and must swallow at least one, like `*splat` in Express 5). The final check `i === s.length` rejects paths with leftover segments, which is what makes `/users/:id` not match `/users/42/edit`.",
    },
    {
      kind: "self-check",
      id: "design-routers",
      title: "Design the router tree for a blog API",
      difficulty: "easy",
      language: "javascript",
      prompt: "Sketch the Express 5 routers for a blog API with users, posts per user, comments per post, and a catch-all that serves a single-page app's `index.html` for non-API GET requests. Write the `app.use` mounts and one route per router.",
      requirements: ["Feature routers mounted under /api/v1", "Nested routers use mergeParams", "SPA fallback uses Express 5 wildcard syntax and is registered last"],
      hints: ["Comments live under /users/:userId/posts/:postId/comments or under /posts/:postId/comments; pick one and justify.", "The fallback should be `app.get('/{*splat}', ...)` after `express.static`."],
      checklist: [
        "`app.use(\"/api/v1/users\", usersRouter)` and a posts router mounted with a `:userId` parameter",
        "`Router({ mergeParams: true })` on every router that reads a parent param",
        "Literal routes such as `/users/me` registered before `/users/:id`",
        "SPA fallback `app.get(\"/{*splat}\", ...)` placed after API routers and static files",
      ],
      solution: `const api = Router();
api.use("/users", users);                         // /api/v1/users, /api/v1/users/:id
api.use("/users/:userId/posts", posts);           // posts = Router({ mergeParams: true })
api.use("/posts/:postId/comments", comments);     // comments = Router({ mergeParams: true })
app.use("/api/v1", api);
app.use(express.static("public"));
app.get("/{*splat}", (req, res) => res.sendFile("index.html", { root: "public" }));`,
      explanation: "Shallow nesting (comments under posts, not under users and posts) keeps URLs short while preserving ownership. `mergeParams` exposes parent params to child routers. The SPA fallback is last so it never shadows API routes or static assets.",
    },
  ],

  quiz: [
    {
      id: "q-order",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "Which handler responds to `GET /products/new`?",
      code: { language: "javascript", code: `app.get("/products/:id", (req, res) => res.send("show " + req.params.id));\napp.get("/products/new", (req, res) => res.send("form"));` },
      options: ["`form`", "`show new`", "404", "Both run"],
      answer: 1,
      optionNotes: ["The literal route is registered second and never reached.", null, "A route does match.", "The first handler sends a response and does not call next()."],
      explanation: "Express tries routes in registration order. `:id` matches `new`, so the first handler sends `show new`.",
    },
    {
      id: "q-splat",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In Express 5, what is `req.params.splat` for route `/assets/*splat` and request `/assets/img/logo.png`?",
      options: ["`'img/logo.png'`", "`['img', 'logo.png']`", "`'logo.png'`", "The route throws at startup"],
      answer: 1,
      explanation: "Named wildcards in path-to-regexp v8 capture one or more segments and Express 5 exposes them as an array of decoded segments.",
    },
    {
      id: "q-optional",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the Express 5 path so that both `/reports` and `/reports/2026` match with an optional `year` param: `/reports____`",
      accepted: ["{/:year}"],
      explanation: "Braces mark an optional group in Express 5: `/reports{/:year}`. The Express 4 form `/reports/:year?` throws.",
    },
    {
      id: "q-query-routing",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`app.get(\"/search\")` matches a request for `/search?q=node&page=2`.",
      answer: true,
      explanation: "Routing uses only the path. The query string is parsed into `req.query`.",
    },
    {
      id: "q-mergeparams",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A router mounted with `app.use(\"/teams/:teamId/members\", members)` logs `undefined` for `req.params.teamId`. What is the fix?",
      options: ["Use `app.get` instead of `app.use`", "Create the router with `Router({ mergeParams: true })`", "Read `req.query.teamId`", "Move the mount below the router definition"],
      answer: 1,
      explanation: "Params captured by the mount path belong to the parent layer. `mergeParams: true` makes them visible inside the child router.",
    },
    {
      id: "q-use-vs-get",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about `app.use(\"/api\", fn)` are true? (Select all that apply)",
      options: ["It runs for POST /api/users", "It runs for GET /apiary", "Inside fn, req.url has the /api prefix removed", "It only runs for GET requests"],
      answers: [0, 2],
      explanation: "`app.use` matches the prefix on segment boundaries for every method and strips it from `req.url` (recorded in `req.baseUrl`). `/apiary` is not under the `/api` segment.",
    },
  ],

  recap: [
    "An Express app is a request listener plus an ordered stack of layers; `app.listen` wraps it in `http.createServer`.",
    "Routes match method + path; the first matching layer handles the request unless it calls `next()`.",
    "Route params are decoded strings on `req.params`; convert and validate them.",
    "Express 5 path syntax: named wildcards (`*splat` → array), optional groups with braces, no inline regex.",
    "Routers group routes by feature and are mounted under prefixes; use `mergeParams` for nested params.",
  ],

  flashcards: [
    { id: "fc-route", kind: "definition", front: "What three things make up an Express route?", back: "An HTTP method, a path pattern and one or more handler functions." },
    { id: "fc-wildcard", kind: "syntax", front: "Express 5 catch-all route that also matches `/`?", back: "`app.get(\"/{*splat}\", handler)`; `req.params.splat` is an array (or undefined at root)." },
    { id: "fc-order", kind: "mistake", front: "Why does `/users/me` never run?", back: "It was registered after `/users/:id`, which matches first." },
    { id: "fc-merge", kind: "concept", front: "What does `Router({ mergeParams: true })` do?", back: "Makes params captured by the parent mount path (e.g. `:userId`) available in the child router's `req.params`." },
    { id: "fc-listen", kind: "interview", front: "What does `app.listen` return?", back: "The underlying `http.Server`, which you need for graceful shutdown and connection management." },
  ],

  references: [
    { label: "Express: Routing guide", url: "https://expressjs.com/en/guide/routing.html" },
    { label: "Express: Migrating to Express 5", url: "https://expressjs.com/en/guide/migrating-5.html" },
    { label: "Express 5 API reference", url: "https://expressjs.com/en/5x/api.html" },
    { label: "path-to-regexp", url: "https://github.com/pillarjs/path-to-regexp" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Request and response                                             */
/* -------------------------------------------------------------------------- */

const requestAndResponse: Lesson = {
  slug: "request-and-response",
  title: "The Request and Response API",
  level: "beginner",
  minutes: 30,
  summary: "Read everything a client sends through req, build responses with res, and avoid the classic 'headers already sent' bug.",
  objectives: [
    "Read params, query, body, headers and connection details from req",
    "Send JSON, text, files, redirects and status-only responses with res",
    "Explain why a request must receive exactly one response",
    "Use res.locals and content negotiation with res.format",
  ],
  keyConcepts: ["req.params / req.query / req.body", "req.get()", "res.status().json()", "res.send / sendStatus / redirect", "Headers already sent", "res.locals", "res.format"],

  what: `Every Express handler receives two objects:

- **\`req\`** extends Node's \`http.IncomingMessage\`. It is a **readable stream** of the request body plus parsed helpers: \`req.params\`, \`req.query\`, \`req.body\` (after a body parser), \`req.get(header)\`, \`req.ip\`, \`req.path\`, \`req.originalUrl\`.
- **\`res\`** extends \`http.ServerResponse\`. It is a **writable stream** plus helpers that set headers and serialise data: \`res.status()\`, \`res.json()\`, \`res.send()\`, \`res.set()\`, \`res.redirect()\`, \`res.sendFile()\`, \`res.cookie()\`.

The helpers are thin conveniences: under the hood everything ends in \`res.writeHead()\` and \`res.end()\` from Node's HTTP module.`,

  why: `Most production bugs in request handling come from misunderstanding these two objects:

- Reading \`req.body\` without a body parser (it is \`undefined\` in Express 5).
- Trusting \`req.query.page\` to be a number when it is a string, an array, or missing.
- Calling \`res.json()\` twice, or after an \`await\` that raced with a timeout, which crashes with \`ERR_HTTP_HEADERS_SENT\`.
- Returning the wrong status code because \`res.send()\` defaulted to 200.

Knowing exactly what each property contains and what each method does to headers and the stream prevents these bugs.`,

  how: `When Node's HTTP parser has read the request line and headers, it emits \`request\` with raw \`req\`/\`res\` objects. Express sets their prototypes to its own \`request\` and \`response\` objects, which add getters such as \`req.query\` and methods such as \`res.json\`.

- **Getters are lazy.** \`req.query\` parses \`req.url\` when accessed; \`req.ip\` consults the \`trust proxy\` setting and \`X-Forwarded-For\`.
- **The body is a stream.** Nothing is read until a middleware such as \`express.json()\` consumes it and assigns \`req.body\`.
- **Responses have two phases.** Headers are buffered until the first write. \`res.json(obj)\` sets \`Content-Type: application/json; charset=utf-8\`, serialises with \`JSON.stringify\`, computes \`Content-Length\` and an \`ETag\`, then calls \`res.end()\`. After headers are flushed, \`res.headersSent\` is \`true\` and setting headers again throws.`,

  subtopics: [
    {
      title: "Reading the request",
      body: `| Property | Source | Type |
|---|---|---|
| \`req.params\` | Route pattern captures | Object of strings |
| \`req.query\` | Query string (getter, read-only in Express 5) | Strings / arrays of strings by default |
| \`req.body\` | Body parser middleware | \`undefined\` until parsed |
| \`req.get("content-type")\` | Headers (case-insensitive) | String or undefined |
| \`req.method\`, \`req.path\`, \`req.originalUrl\`, \`req.baseUrl\` | Request line / mount | Strings |
| \`req.ip\`, \`req.ips\`, \`req.protocol\`, \`req.secure\`, \`req.hostname\` | Socket + proxy headers | Depend on \`trust proxy\` |
| \`req.cookies\` | \`cookie-parser\` middleware | Object |

In Express 5 \`req.query\` is a getter: assigning \`req.query = ...\` throws in strict mode, so validation middleware should put the parsed result elsewhere (for example \`req.validated\` or \`res.locals.query\`).`,
    },
    {
      title: "Sending a response",
      body: `- \`res.status(code)\` sets the status and returns \`res\` for chaining. Express 5 throws if the code is not an integer between 100 and 999.
- \`res.json(value)\` sends JSON. \`res.send(value)\` picks the type: strings become \`text/html\`, Buffers \`application/octet-stream\`, objects JSON.
- \`res.sendStatus(204)\` sets the status and sends its reason phrase (an empty body for 204/304).
- \`res.redirect(301, "/new")\` sets \`Location\`. Express 5 removed the magic \`"back"\` value; use \`req.get("Referrer") || "/"\`.
- \`res.set(name, value)\`, \`res.append()\`, \`res.type("csv")\`, \`res.vary("Accept")\` manage headers.
- \`res.sendFile(path, { root })\` streams a file with correct \`Content-Type\`, \`ETag\` and range support.
- \`res.cookie(name, value, options)\` / \`res.clearCookie(name)\` set \`Set-Cookie\`.`,
    },
    {
      title: "Exactly one response per request",
      body: `HTTP/1.1 sends one status line and one header block per response. Once \`res.json()\` runs, the response is finished. A second call throws \`Error [ERR_HTTP_HEADERS_SENT]: Cannot set headers after they are sent to the client\`.

The usual cause is a missing \`return\` after an early response, or a callback and a promise both responding. The opposite bug, **never responding**, leaves the client hanging until a timeout. Every code path must end in exactly one of: send a response, call \`next()\`, or call \`next(err)\`.`,
      code: {
        language: "javascript",
        code: `app.get("/orders/:id", async (req, res) => {
  const order = await orders.find(req.params.id);
  if (!order) {
    return res.status(404).json({ error: "Order not found" }); // return!
  }
  res.json(order);
});`,
      },
    },
    {
      title: "res.locals and content negotiation",
      body: `\`res.locals\` is an object scoped to **one request**, used to pass data from earlier middleware (the authenticated user, a request ID) to later handlers and templates. Unlike attaching ad-hoc properties to \`req\`, it is designed for this and is automatically available in \`res.render\`.

\`res.format({...})\` inspects the \`Accept\` header and calls the matching function, setting \`Vary: Accept\`. If nothing matches it responds **406 Not Acceptable** (unless you provide \`default\`). Content negotiation is covered in depth in the REST APIs course.`,
      code: {
        language: "javascript",
        code: `app.get("/report", (req, res) => {
  res.format({
    "application/json": () => res.json(report),
    "text/csv": () => res.type("csv").send(toCsv(report)),
    default: () => res.status(406).send("Not Acceptable"),
  });
});`,
      },
    },
  ],

  syntax: {
    body: "Most response helpers return `res`, so `status` chains into a send method. Send exactly once and `return` when responding early.",
    code: {
      language: "javascript",
      code: `req.params.id            // "42"
req.query.page           // "2" | ["2", "3"] | undefined
req.body                 // parsed by express.json(); undefined otherwise
req.get("authorization") // header lookup, case-insensitive

res.status(201).set("Location", "/items/42").json(item);
res.sendStatus(204);
res.redirect(303, "/orders/42");
res.type("text/plain").send("ok");
res.locals.user = user;  // per-request data for later middleware`,
    },
  },

  examples: [
    {
      id: "echo-request",
      title: "Echo what the client sent (server code)",
      level: "basic",
      language: "javascript",
      code: `app.use(express.json());

app.post("/echo/:kind", (req, res) => {
  res.json({
    method: req.method,
    path: req.path,
    params: req.params,
    query: req.query,
    body: req.body,
    contentType: req.get("content-type"),
  });
});

// curl -X POST 'localhost:3000/echo/test?tag=a&tag=b' \\
//   -H 'content-type: application/json' -d '{"n":1}'
// {"method":"POST","path":"/echo/test","params":{"kind":"test"},
//  "query":{"tag":["a","b"]},"body":{"n":1},"contentType":"application/json"}`,
      explanation: "Repeated query keys become arrays; single keys are strings. If the client omitted the `content-type: application/json` header, `express.json()` would skip the body and `req.body` would be `undefined`, a common source of confusion.",
    },
    {
      id: "response-model",
      title: "Modelling res: chaining and headersSent",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function createRes() {
  const res = {
    statusCode: 200,
    headers: {},
    headersSent: false,
    body: undefined,
    status(code) {
      if (!Number.isInteger(code) || code < 100 || code > 999) {
        throw new RangeError("Invalid status code: " + code);
      }
      this.statusCode = code;
      return this;
    },
    set(name, value) {
      if (this.headersSent) throw new Error("ERR_HTTP_HEADERS_SENT");
      this.headers[name.toLowerCase()] = value;
      return this;
    },
    json(value) {
      this.set("Content-Type", "application/json; charset=utf-8");
      this.body = JSON.stringify(value);
      this.headersSent = true;
      return this;
    },
  };
  return res;
}

const res = createRes();
res.status(201).json({ id: 1 });
console.log(res.statusCode, res.headers["content-type"], res.body);

try {
  res.json({ again: true });
} catch (err) {
  console.log("second send:", err.message);
}

try {
  createRes().status("200");
} catch (err) {
  console.log(err.message);
}`,
      expectedOutput: `201 application/json; charset=utf-8 {"id":1}
second send: ERR_HTTP_HEADERS_SENT
Invalid status code: 200`,
      explanation: "`status` returns `this`, which is why `res.status(201).json(...)` chains. Once the response is sent, headers are frozen, so a second `json` fails. Express 5 also validates status codes: passing a string such as `\"200\"` throws instead of silently sending a malformed status line.",
    },
    {
      id: "query-shapes",
      title: "req.query can be a string, an array or missing",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Express 5's default "simple" query parser behaves like this:
function parseQuery(qs) {
  const out = {};
  for (const [k, v] of new URLSearchParams(qs)) {
    if (k in out) out[k] = [].concat(out[k], v);
    else out[k] = v;
  }
  return out;
}

function pageFrom(query) {
  const raw = Array.isArray(query.page) ? query.page[0] : query.page;
  const n = Number.parseInt(raw ?? "1", 10);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

console.log(parseQuery("page=2&sort=name"));
console.log(parseQuery("tag=a&tag=b"));
console.log(pageFrom(parseQuery("page=3")));
console.log(pageFrom(parseQuery("page=3&page=9")));
console.log(pageFrom(parseQuery("page=abc")));
console.log(pageFrom(parseQuery("")));`,
      expectedOutput: `{ page: '2', sort: 'name' }
{ tag: [ 'a', 'b' ] }
3
3
1
1`,
      explanation: "A client controls the query string, so every value may be absent, repeated or malformed. Normalising at the edge (or with a schema, see *Validation with Zod*) prevents crashes such as calling `.toLowerCase()` on an array.",
    },
    {
      id: "early-return",
      title: "Advanced: avoiding double responses in async code",
      level: "advanced",
      language: "javascript",
      code: `// BUG: both the timeout and the query can respond
app.get("/slow", async (req, res) => {
  const timer = setTimeout(() => res.status(503).json({ error: "timeout" }), 2000);
  const data = await slowQuery();      // finishes after 3s
  res.json(data);                      // ERR_HTTP_HEADERS_SENT
});

// FIX: guard with res.headersSent and cancel the losing branch
app.get("/slow", async (req, res) => {
  const ac = new AbortController();
  const timer = setTimeout(() => {
    ac.abort();
    if (!res.headersSent) res.status(503).json({ error: "timeout" });
  }, 2000);
  try {
    const data = await slowQuery({ signal: ac.signal });
    if (!res.headersSent) res.json(data);
  } finally {
    clearTimeout(timer);
  }
});`,
      explanation: "Whenever two asynchronous paths can both respond, decide who wins and cancel the other. `res.headersSent` is the authoritative flag; an `AbortSignal` also stops the losing work so it does not keep using a database connection.",
    },
    {
      id: "file-download",
      title: "Real-world: CSV export with headers and streaming",
      level: "real-world",
      language: "javascript",
      code: `app.get("/reports/:id.csv", async (req, res) => {
  const report = await reports.find(req.params.id);
  if (!report) return res.sendStatus(404);

  res.status(200);
  res.type("text/csv");
  res.attachment(\`report-\${report.id}.csv\`); // Content-Disposition: attachment
  res.set("Cache-Control", "private, max-age=0, no-cache");

  res.write("id,amount\\n");
  for await (const row of reports.rows(report.id)) {
    res.write(\`\${row.id},\${row.amount}\\n\`);  // streamed, low memory
  }
  res.end();
});`,
      explanation: "`res` is a writable stream, so large exports can be streamed row by row instead of buffered. Headers are sent on the first `write`, which is why they are all set beforehand. For true back-pressure handling, pipe a Readable with `stream.pipeline(source, res)`.",
    },
  ],

  internals: `### Prototype swapping

Express does not wrap Node's objects. In its \`init\` middleware it calls \`Object.setPrototypeOf(req, app.request)\` and \`Object.setPrototypeOf(res, app.response)\`, where \`app.request\` inherits from Express's \`request\` object, which inherits from \`http.IncomingMessage.prototype\`. That is why every Node API (\`req.on("data")\`, \`res.writeHead\`) still works, and why you can extend \`app.response\` to add helpers for one app only.

### What res.json actually does

1. Serialises with \`JSON.stringify(value, app.get("json replacer"), app.get("json spaces"))\` and escapes \`<\`, \`>\`, \`&\` if \`json escape\` is enabled.
2. Sets \`Content-Type\` if not already set.
3. Calls \`res.send(body)\`, which computes \`Content-Length\`, generates a weak \`ETag\` (configurable with \`app.set("etag")\`), and checks \`req.fresh\` against \`If-None-Match\`/\`If-Modified-Since\`. If fresh, it answers **304** with no body.
4. For \`HEAD\` requests it ends without writing the body.

### The body stream

\`req\` is a \`Readable\`. Body parsers read it to the end (respecting a \`limit\`, 100kb by default for \`express.json()\`), decode by \`charset\`, parse, and set \`req.body\`. A stream can only be consumed once, so two parsers cannot both read the raw body; use the \`verify\` option of \`express.json()\` when you also need raw bytes (for webhook signatures).`,

  mistakes: [
    {
      title: "Missing return after an early response",
      explanation: "Execution continues after `res.status(404).json(...)`, so the next `res.json` throws `ERR_HTTP_HEADERS_SENT`.",
      wrong: { language: "javascript", code: `if (!user) res.status(404).json({ error: "Not found" });\nres.json(user);` },
      right: { language: "javascript", code: `if (!user) return res.status(404).json({ error: "Not found" });\nres.json(user);` },
    },
    {
      title: "Reading req.body without a body parser",
      explanation: "Express 5 leaves `req.body` as `undefined` when no parser ran (Express 4 initialised it to `{}`), so destructuring it throws a TypeError.",
      wrong: { language: "javascript", code: `app.post("/login", (req, res) => {\n  const { email } = req.body; // TypeError in Express 5\n});` },
      right: { language: "javascript", code: `app.use(express.json());\napp.post("/login", (req, res) => {\n  const { email } = req.body ?? {};\n});` },
    },
    {
      title: "Using removed Express 4 signatures",
      explanation: "Express 5 removed `res.send(status)`, `res.json(obj, status)`, `res.redirect('back')`, `req.param()` and `app.del`. Use `res.sendStatus`, `res.status().json()`, `req.get('Referrer')`, explicit `req.params`/`req.query`/`req.body` and `app.delete`.",
      wrong: { language: "javascript", code: `res.send(404);\nres.json({ ok: false }, 400);\nres.redirect("back");` },
      right: { language: "javascript", code: `res.sendStatus(404);\nres.status(400).json({ ok: false });\nres.redirect(req.get("Referrer") || "/");` },
    },
    {
      title: "Assigning to req.query in middleware",
      explanation: "`req.query` is a getter in Express 5; assigning a sanitised object to it throws (or is silently ignored). Store validated data in `res.locals` or a new property.",
    },
  ],

  bestPractices: [
    "Always `return` when sending an early response, and make every branch end in one response or one `next` call.",
    "Prefer `res.status(code).json(body)` for APIs so status and content type are explicit.",
    "Treat everything on `req` as untrusted input: normalise types and validate before use.",
    "Use `res.locals` for per-request data shared between middleware and handlers.",
    "Stream large responses (`res.write` or `stream.pipeline`) instead of building them in memory.",
  ],

  interview: [
    {
      question: "What is the difference between res.send, res.json and res.end?",
      answer: "`res.end` is Node's raw method: it finishes the response with optional data and sets no headers. `res.send` is Express's general helper: it picks a Content-Type from the value, sets Content-Length and ETag, handles freshness (304) and HEAD. `res.json` serialises to JSON with the app's JSON settings, sets `application/json`, then calls `res.send`.",
      level: "beginner",
    },
    {
      question: "What causes ERR_HTTP_HEADERS_SENT and how do you prevent it?",
      answer: "It is thrown when code tries to set headers or send after the response headers were already flushed, typically a second `res.json` due to a missing `return`, or two async paths racing. Prevent it with early returns, a single exit per branch, and `res.headersSent` checks where races are unavoidable (timeouts).",
      level: "intermediate",
    },
    {
      question: "Why might req.ip return the load balancer's address?",
      answer: "`req.ip` is the socket's remote address unless `trust proxy` is configured. Behind a proxy you must set `app.set('trust proxy', ...)` to the number of hops or the proxy's addresses so Express reads the client IP from `X-Forwarded-For`. Trusting it blindly lets clients spoof their IP.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "safe-responder",
      title: "One response only",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`createResponse()\` returning an object with \`status(code)\`, \`json(value)\` and a \`log\` array.

- \`status\` validates the code is an integer 100–999 (else throw \`RangeError\`) and returns the object for chaining.
- \`json\` records \`{ status, body }\` in \`log\` the **first** time; any later call throws \`Error("headers already sent")\`.
- Default status is 200.`,
      requirements: ["status() is chainable", "json() only succeeds once", "Invalid codes throw RangeError"],
      input: `const r = createResponse(); r.status(201).json({ id: 1 }); r.log`,
      expectedOutput: `[{ status: 201, body: { id: 1 } }]`,
      starter: `function createResponse() {
  return {
    log: [],
    status(code) {
      return this;
    },
    json(value) {
      this.log.push({ status: 200, body: value });
      return this;
    },
  };
}
`,
      hints: [
        "Keep `statusCode` and a `sent` flag on the object.",
        "In `json`, check the flag first and throw if it is already true.",
        "Use `Number.isInteger(code) && code >= 100 && code <= 999` for validation.",
      ],
      tests: [
        { description: "chained status and json", call: `(() => { const r = createResponse(); r.status(201).json({ id: 1 }); return r.log; })()`, expected: [{ status: 201, body: { id: 1 } }] },
        { description: "default status 200", call: `(() => { const r = createResponse(); r.json("ok"); return r.log[0].status; })()`, expected: 200 },
        { description: "second json throws", call: `(() => { const r = createResponse(); r.json(1); try { r.json(2); return "no error"; } catch (e) { return e.message; } })()`, expected: "headers already sent" },
        { description: "invalid code throws RangeError", call: `(() => { try { createResponse().status(42); return "no error"; } catch (e) { return e.name; } })()`, expected: "RangeError", hidden: true },
      ],
      solution: `function createResponse() {
  return {
    log: [],
    statusCode: 200,
    sent: false,
    status(code) {
      if (!Number.isInteger(code) || code < 100 || code > 999) {
        throw new RangeError("Invalid status code: " + code);
      }
      this.statusCode = code;
      return this;
    },
    json(value) {
      if (this.sent) throw new Error("headers already sent");
      this.sent = true;
      this.log.push({ status: this.statusCode, body: value });
      return this;
    },
  };
}`,
      explanation: "This mirrors Express 5: `status` validates and returns `this`, and a response can be finalised once. The `sent` flag plays the role of `res.headersSent`.",
    },
    {
      kind: "code",
      id: "pick-format",
      title: "Mini res.format",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`pickFormat(accept, handlers)\` where \`accept\` is an Accept header string (e.g. \`"text/csv, application/json;q=0.5"\`) and \`handlers\` maps media types to functions. Return the **result of calling** the handler for the best match, honouring \`q\` values (default 1, ignore \`q=0\`), with ties going to the order in the header. \`*/*\` matches the first handler key. If nothing matches, return \`"406"\`. A missing/empty header behaves like \`*/*\`.`,
      requirements: ["Parse q-values", "Ignore q=0", "Support */*", "Return '406' when nothing matches"],
      input: `pickFormat("text/csv;q=0.4, application/json", { "text/csv": () => "csv", "application/json": () => "json" })`,
      expectedOutput: `"json"`,
      starter: `function pickFormat(accept, handlers) {
  return "406";
}
`,
      hints: [
        "Split on commas, then split each part on ';' to get the type and parameters.",
        "Sort by q descending; use a stable sort so header order breaks ties.",
        "For each candidate, if it is '*/*' use the first handler key; otherwise check handlers[type].",
      ],
      tests: [
        { description: "higher q wins", call: `pickFormat("text/csv;q=0.4, application/json", { "text/csv": () => "csv", "application/json": () => "json" })`, expected: "json" },
        { description: "header order breaks ties", call: `pickFormat("text/csv, application/json", { "application/json": () => "json", "text/csv": () => "csv" })`, expected: "csv" },
        { description: "wildcard picks first handler", call: `pickFormat("*/*", { "application/json": () => "json", "text/csv": () => "csv" })`, expected: "json" },
        { description: "nothing acceptable", call: `pickFormat("image/png", { "application/json": () => "json" })`, expected: "406" },
        { description: "q=0 excludes a type", call: `pickFormat("application/json;q=0, text/csv;q=0.1", { "application/json": () => "json", "text/csv": () => "csv" })`, expected: "csv", hidden: true },
        { description: "empty header acts like */*", call: `pickFormat("", { "text/csv": () => "csv" })`, expected: "csv", hidden: true },
      ],
      solution: `function pickFormat(accept, handlers) {
  const keys = Object.keys(handlers);
  const header = accept && accept.trim() ? accept : "*/*";
  const candidates = header.split(",").map((part, index) => {
    const [type, ...params] = part.trim().split(";").map((s) => s.trim());
    const qParam = params.find((p) => p.startsWith("q="));
    const q = qParam ? Number(qParam.slice(2)) : 1;
    return { type: type.toLowerCase(), q, index };
  });
  candidates.sort((a, b) => b.q - a.q || a.index - b.index);
  for (const c of candidates) {
    if (c.q <= 0) continue;
    if (c.type === "*/*" && keys.length) return handlers[keys[0]]();
    if (handlers[c.type]) return handlers[c.type]();
  }
  return "406";
}`,
      explanation: "Content negotiation ranks the client's preferences by quality value, then by position. `q=0` means \"not acceptable\". Real Express uses the `accepts`/`negotiator` packages, which also handle `text/*` ranges and parameter specificity.",
    },
  ],

  quiz: [
    {
      id: "q-body-undefined",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "In Express 5, `req.body` is `undefined` inside a POST handler. The client sends valid JSON. What is the most likely cause?",
      options: ["Express 5 removed req.body", "No `express.json()` middleware ran before the route, or the client omitted `Content-Type: application/json`", "POST bodies are in req.query", "The route must be async"],
      answer: 1,
      explanation: "Bodies are streams that a parser must consume. `express.json()` only parses requests whose Content-Type matches `application/json`.",
    },
    {
      id: "q-chain",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "What status code does the client receive?",
      code: { language: "javascript", code: `app.get("/x", (req, res) => {\n  res.status(202);\n  res.json({ queued: true });\n});` },
      options: ["200", "202", "204", "500"],
      answer: 1,
      explanation: "`res.status` sets the code used by the subsequent send. Chaining is optional.",
    },
    {
      id: "q-headers-sent",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "After `res.json()` has run, `res.set('X-Extra', '1')` still adds the header to the response.",
      answer: false,
      explanation: "Headers are flushed when the response is sent. Setting a header afterwards throws `ERR_HTTP_HEADERS_SENT`.",
    },
    {
      id: "q-query-type",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A client calls `/items?limit=10&limit=20`. With Express 5 defaults, what is `req.query.limit`?",
      options: ["`10`", "`'20'`", "`['10', '20']`", "`undefined`"],
      answer: 2,
      explanation: "Repeated keys produce an array of strings. Never assume query values are single strings or numbers.",
    },
    {
      id: "q-removed",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these no longer work in Express 5? (Select all that apply)",
      options: ["`res.send(404)`", "`res.redirect('back')`", "`res.sendStatus(404)`", "`req.param('id')`"],
      answers: [0, 1, 3],
      explanation: "Express 5 removed the numeric `res.send`, the magic `'back'` redirect and `req.param()`. `res.sendStatus` remains.",
    },
    {
      id: "q-locals",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which `res` property holds request-scoped data for later middleware and templates? (res.____)",
      accepted: ["locals", "res.locals"],
      explanation: "`res.locals` lives for one request and is merged into the data passed to `res.render`.",
    },
  ],

  recap: [
    "`req` and `res` are Node's IncomingMessage/ServerResponse with Express helpers added via prototypes.",
    "Params and query values are strings (query values may be arrays); `req.body` needs a body parser.",
    "`res.status().json()` is the standard API response; `sendStatus`, `redirect`, `sendFile` cover other cases.",
    "Each request gets exactly one response: return after early responses and guard async races with `res.headersSent`.",
    "Express 5 removed several legacy signatures and made `req.query` a read-only getter.",
  ],

  flashcards: [
    { id: "fc-req-body", kind: "concept", front: "Why is `req.body` undefined?", back: "No body parser (e.g. `express.json()`) ran, or the request's Content-Type did not match the parser." },
    { id: "fc-headers-sent", kind: "mistake", front: "`ERR_HTTP_HEADERS_SENT` usually means…", back: "Two code paths tried to respond. Add `return` to early responses or check `res.headersSent`." },
    { id: "fc-sendstatus", kind: "syntax", front: "Express 5 replacement for `res.send(204)`?", back: "`res.sendStatus(204)`" },
    { id: "fc-locals", kind: "definition", front: "What is `res.locals`?", back: "A per-request object for sharing data between middleware, handlers and views." },
  ],

  references: [
    { label: "Express 5 API: Request", url: "https://expressjs.com/en/5x/api.html#req" },
    { label: "Express 5 API: Response", url: "https://expressjs.com/en/5x/api.html#res" },
    { label: "Node.js http.ServerResponse", url: "https://nodejs.org/api/http.html#class-httpserverresponse" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const fundamentals: Module = {
  slug: "fundamentals",
  title: "Express Fundamentals: Apps, Routing and the Request/Response API",
  level: "beginner",
  introduction: "This module builds the mental model every later Express topic relies on: an app is an ordered stack of layers, routes match a method and a path, and handlers read from `req` and write exactly one response to `res`. All examples target Express 5 and call out what changed from Express 4.",
  objectives: [
    "Create an Express 5 application and start a server",
    "Define and order routes, including params, wildcards and optional segments",
    "Organise routes into mountable routers",
    "Read request data and send correct responses",
  ],
  lessons: [appSetupAndRouting, requestAndResponse],
  quiz: [
    {
      id: "m1-listen",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is `app.listen(3000)` shorthand for?",
      options: ["`express.start(3000)`", "`http.createServer(app).listen(3000)`", "`new Server(app, 3000)`", "`app.use(3000)`"],
      answer: 1,
      explanation: "The Express app is a request listener; `listen` creates an `http.Server` with it and returns the server.",
    },
    {
      id: "m1-express5-path",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After upgrading to Express 5, the app crashes at startup with a path-to-regexp error on `app.get('*', handler)`. What is the fix?",
      options: ["Downgrade Node.js", "Use `app.get('/{*splat}', handler)`", "Use `app.all('*')`", "Wrap the handler in try/catch"],
      answer: 1,
      explanation: "Wildcards must be named in Express 5; braces make it optional so `/` also matches.",
    },
    {
      id: "m1-params-type",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`req.params.id` for `/items/5` is the number 5.",
      answer: false,
      explanation: "Route params are always strings (`'5'`). Convert them explicitly.",
    },
    {
      id: "m1-one-response",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A handler sometimes logs `ERR_HTTP_HEADERS_SENT` under load, only when the database is slow. What is the most likely cause?",
      options: ["The JSON is too large", "A timeout path and the normal path both send a response", "Express cannot handle concurrent requests", "Missing express.json()"],
      answer: 1,
      explanation: "Only slow requests trigger both the timeout response and the late success response. Guard with `res.headersSent` and cancel the losing branch.",
    },
    {
      id: "m1-router-strip",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With `app.use('/api', router)` and `router.get('/users', h)`, what is `req.baseUrl` and `req.path` inside `h` for `GET /api/users`?",
      options: ["`''` and `/api/users`", "`/api` and `/users`", "`/api/users` and `/`", "`/users` and `/api`"],
      answer: 1,
      explanation: "The mount prefix moves into `req.baseUrl` and the router matches the remainder; `req.originalUrl` still holds the full URL.",
    },
  ],
  assignment: {
    title: "Notes API skeleton",
    brief: "Build an in-memory notes API with Express 5 that demonstrates correct routing and response handling.",
    requirements: [
      "`GET /api/v1/notes` lists notes, supporting `?tag=` (string or repeated) filtering",
      "`GET /api/v1/notes/:id`, `POST /api/v1/notes`, `PATCH /api/v1/notes/:id`, `DELETE /api/v1/notes/:id` in a dedicated router",
      "`GET /api/v1/notes/export{/:format}` returns JSON by default and CSV when format is `csv`",
      "Every early response uses `return`; unknown IDs return 404 JSON",
    ],
    acceptanceCriteria: [
      "`POST` returns 201 with a `Location` header pointing at the new note",
      "`DELETE` returns 204 with an empty body",
      "The export route is reachable and is not shadowed by `/:id`",
      "No `ERR_HTTP_HEADERS_SENT` appears in logs when exercising all routes",
    ],
    stretchGoals: ["Use `router.param('id')` to load notes once", "Support `Accept: text/csv` via `res.format` as an alternative to the path segment"],
  },
  summary: [
    "Express apps are ordered stacks of layers; routes match method + path, first match wins.",
    "Express 5 path syntax requires named wildcards and braces for optional segments.",
    "Routers group routes and are mounted under prefixes; mergeParams exposes parent params.",
    "`req` is untrusted input; `res` must produce exactly one response per request.",
  ],
};

export default fundamentals;
