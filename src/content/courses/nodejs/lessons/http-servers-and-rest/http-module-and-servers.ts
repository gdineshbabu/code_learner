import type { Lesson } from "@/types/content";

const httpModuleAndServers: Lesson = {
  slug: "http-module-and-servers",
  title: "The HTTP Module: Creating Servers and the Request/Response Lifecycle",
  level: "intermediate",
  minutes: 40,
  summary: "Build HTTP servers with node:http: createServer and listen, server events, IncomingMessage and ServerResponse as streams, headers and status codes, body parsing with limits, keep-alive and server timeouts.",
  objectives: [
    "Create and start an HTTP server with `node:http` and handle its lifecycle events",
    "Trace a request from TCP connection to `res.end()` and explain each step",
    "Read request bodies safely as streams, with size limits and content-type checks",
    "Configure keep-alive and server timeouts and close a server cleanly",
  ],
  keyConcepts: ["http.createServer", "server.listen", "IncomingMessage", "ServerResponse", "Headers and status", "Content-Length vs chunked", "Keep-alive", "headersTimeout / requestTimeout / keepAliveTimeout", "Body size limits", "server.close"],

  what: `\`node:http\` is Node's built-in HTTP/1.1 implementation. With it you can build **servers** (\`http.createServer\`) and **clients** (\`http.request\`, although \`fetch\` is now the usual client). Every web framework in the Node ecosystem, including Express, Fastify, Koa and NestJS, is a layer on top of this module.

A server is an \`EventEmitter\` that owns a listening TCP socket. For each HTTP request it emits a \`'request'\` event with two objects:

| Object | Class | Kind of stream | What you do with it |
|---|---|---|---|
| \`req\` | \`http.IncomingMessage\` | Readable | Read \`method\`, \`url\`, \`headers\`, then stream the body |
| \`res\` | \`http.ServerResponse\` | Writable | Set \`statusCode\` and headers, write the body, call \`end()\` |

There is also \`node:https\` (TLS), \`node:http2\` (HTTP/2 with multiplexed streams) and the global \`fetch\` (built on undici) for outgoing requests.`,

  why: `Frameworks hide \`node:http\`, but production bugs leak through the abstraction:

- A handler that never calls \`res.end()\` leaves the client hanging until a timeout fires.
- Reading \`req\` into a string without a limit lets one client send 2 GB and exhaust memory.
- Writing a header after the body has started throws \`ERR_HTTP_HEADERS_SENT\` and crashes naive code.
- Load balancers return sporadic **502** errors when Node's \`keepAliveTimeout\` is shorter than the balancer's idle timeout.
- Slow-loris clients that trickle headers one byte at a time tie up sockets unless \`headersTimeout\` is set.

Understanding the raw module lets you debug these problems in any framework, write tiny dependency-free services (health checks, webhooks, sidecars) and reason about performance.`,

  how: `1. \`http.createServer(handler)\` creates a \`Server\` and registers \`handler\` as a \`'request'\` listener. \`server.listen(port)\` asks the OS (through libuv) to bind and listen on a TCP socket.
2. When a client connects, libuv's poll phase accepts the connection and the server emits \`'connection'\` with a \`net.Socket\`.
3. Bytes arriving on the socket are fed to **llhttp**, a C HTTP parser. As soon as the request line and headers are parsed, Node creates \`req\` and \`res\` and emits \`'request'\`. **The body has not been read yet.**
4. Your handler runs. Body bytes flow into \`req\` as \`'data'\` chunks (Buffers) and \`'end'\` fires after the last one.
5. You set the status and headers. They are only *queued* until the first \`res.write()\` or \`res.end()\`, which sends the status line and headers, then the body.
6. If you called \`end(body)\` before anything was sent, Node sets \`Content-Length\` itself; if you streamed with \`write()\` and no length, HTTP/1.1 uses \`Transfer-Encoding: chunked\`.
7. \`res.end()\` finishes the response and \`res\` emits \`'finish'\`. With keep-alive (the HTTP/1.1 default) the socket stays open for the next request until \`keepAliveTimeout\` expires.`,

  subtopics: [
    {
      title: "Creating a server and listening",
      body: `\`createServer\` accepts an optional options object (\`requestTimeout\`, \`headersTimeout\`, \`keepAliveTimeout\`, \`maxHeaderSize\`, \`requireHostHeader\` …) and the request listener. \`listen(port, host?)\` is asynchronous: the server is ready when the \`'listening'\` event fires (or the callback runs). Pass port \`0\` to let the OS choose a free port, which is how tests avoid port collisions; read it back from \`server.address().port\`. Binding to \`"127.0.0.1"\` keeps the server local; omitting the host listens on all interfaces (\`::\` with IPv4 mapped, where available), which is what you want inside a container.`,
      code: {
        language: "javascript",
        filename: "server.mjs",
        code: `import http from "node:http";

const server = http.createServer((req, res) => {
  res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
  res.end("Hello from node:http\\n");
});

server.listen(0, "127.0.0.1", () => {
  const { port } = server.address();
  console.log(\`listening on http://127.0.0.1:\${port}\`);
});
// listening on http://127.0.0.1:53817   (port chosen by the OS)`,
      },
    },
    {
      title: "Server events",
      body: `| Event | When it fires | Typical use |
|---|---|---|
| \`'listening'\` | The socket is bound | Log the address, signal readiness |
| \`'request'\` | Headers of a request are parsed | Your handler |
| \`'connection'\` | A new TCP socket is accepted | Track sockets, metrics |
| \`'error'\` | Bind failed (\`EADDRINUSE\`, \`EACCES\`) | Exit with a clear message |
| \`'clientError'\` | Malformed request or a client socket error | Reply \`400\` and destroy the socket |
| \`'upgrade'\` | \`Connection: upgrade\` (WebSockets) | Hand the socket to a WebSocket library |
| \`'close'\` | \`server.close()\` finished | Final cleanup |

An unhandled \`'error'\` on the server crashes the process (like any EventEmitter), so always attach one in long-running services.`,
    },
    {
      title: "Reading the request: method, URL, headers, body",
      body: `\`req.method\` is upper-case (\`"GET"\`), \`req.url\` is only the **path and query** (\`"/users?page=2"\`), never the full URL. Parse it with \`new URL(req.url, "http://localhost")\` to get \`pathname\` and \`searchParams\`. \`req.headers\` is an object with **lower-cased** names (\`req.headers["content-type"]\`); duplicate headers are joined with \`, \` (except \`set-cookie\`, which is an array). \`req.rawHeaders\` keeps the original casing and order as a flat array. The body is a stream: iterate it with \`for await (const chunk of req)\` and always enforce a maximum size.`,
      code: {
        language: "javascript",
        code: `async function readJson(req, limit = 1_000_000) {
  if (!req.headers["content-type"]?.startsWith("application/json")) {
    throw Object.assign(new Error("Expected JSON"), { status: 415 });
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;                       // bytes, not characters
    if (size > limit) throw Object.assign(new Error("Body too large"), { status: 413 });
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}`,
      },
    },
    {
      title: "Writing the response: status, headers, body",
      body: `Set the status with \`res.statusCode = 201\` or \`res.writeHead(201, headers)\`; set headers with \`res.setHeader(name, value)\` and inspect them with \`getHeader\`, \`hasHeader\`, \`removeHeader\`. Headers are buffered until the first write, after which \`res.headersSent\` is \`true\` and changing them throws \`ERR_HTTP_HEADERS_SENT\`. \`res.write(chunk)\` returns \`false\` when the socket buffer is full (backpressure, wait for \`'drain'\`). \`res.end([data])\` must be called **exactly once** per response. When the client disconnects early, \`res\` emits \`'close'\` without \`'finish'\`; check \`res.writableFinished\` to tell the two apart.`,
    },
    {
      title: "Content-Length vs chunked transfer encoding",
      body: `HTTP/1.1 needs to know where a response body ends so the connection can be reused. There are two ways:

- **\`Content-Length: N\`**: the exact number of **bytes**. Node sets it automatically for \`res.end(body)\` when nothing was written before. If you set it yourself, use \`Buffer.byteLength(str)\`, not \`str.length\`, or multi-byte characters truncate the response.
- **\`Transfer-Encoding: chunked\`**: the body is sent in length-prefixed chunks terminated by a zero-length chunk. Node uses it automatically when you call \`res.write()\` without a \`Content-Length\`, which is what you want for streaming large or generated responses.`,
    },
    {
      title: "Keep-alive and server timeouts",
      body: `HTTP/1.1 connections are persistent by default: after a response the socket waits for another request. Node's server has several independent timers:

| Option | Default | Protects against |
|---|---|---|
| \`headersTimeout\` | 60 s | Clients that send headers too slowly (slow-loris) |
| \`requestTimeout\` | 300 s | Whole request (headers + body) taking too long |
| \`keepAliveTimeout\` | 5 s | Idle persistent connections holding sockets |
| \`timeout\` (\`server.setTimeout\`) | 0 (disabled) | Socket inactivity |

Behind a load balancer, set \`keepAliveTimeout\` **longer** than the balancer's idle timeout (for example 65 s vs the AWS ALB default of 60 s) and \`headersTimeout\` slightly above \`keepAliveTimeout\`; otherwise Node closes a socket at the same moment the balancer reuses it and the client sees a 502.`,
    },
    {
      title: "Closing a server",
      body: `\`server.close(cb)\` stops accepting **new** connections and calls \`cb\` once all existing ones have ended. Since Node 19 it also closes idle keep-alive sockets, but connections with in-flight requests keep it open. \`server.closeIdleConnections()\` and \`server.closeAllConnections()\` (Node 18.2+) give finer control: the latter forcefully destroys every socket, including busy ones. A complete graceful-shutdown sequence (SIGTERM, readiness probes, draining, deadlines) is covered in the production deployment lesson.`,
    },
  ],

  syntax: {
    body: "The core server API in one place (Node 24, ESM):",
    code: {
      language: "javascript",
      code: `import http from "node:http";

const server = http.createServer(
  { keepAliveTimeout: 65_000, headersTimeout: 66_000, requestTimeout: 30_000 },
  async (req, res) => {
    const url = new URL(req.url, "http://localhost");   // req.url is path + query only
    req.method;                     // "GET", "POST", ...
    req.headers["content-type"];    // lower-cased names
    for await (const chunk of req) { /* Buffer chunks of the body */ }

    res.statusCode = 200;                              // or res.writeHead(200, {...})
    res.setHeader("content-type", "application/json");
    res.write("{");                                    // headers are sent now
    res.end('"ok":true}');                             // exactly once
  },
);

server.on("error", (err) => { console.error(err.code); process.exit(1); });
server.listen(3000, () => console.log("ready"));
// later: server.close(() => console.log("closed"));`,
    },
  },

  examples: [
    {
      id: "fake-req-res-lifecycle",
      title: "The request/response lifecycle with a modelled res",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A minimal stand-in for http.ServerResponse that records what goes on the wire.
function createResponse() {
  const wire = [];
  const headers = {};
  return {
    statusCode: 200,
    headersSent: false,
    setHeader(name, value) {
      if (this.headersSent) throw new Error("ERR_HTTP_HEADERS_SENT");
      headers[name.toLowerCase()] = value;
    },
    flushHeaders() {
      if (this.headersSent) return;
      this.headersSent = true;
      wire.push("HTTP/1.1 " + this.statusCode);
      for (const [k, v] of Object.entries(headers)) wire.push(k + ": " + v);
      wire.push("");
    },
    write(chunk) { this.flushHeaders(); wire.push(chunk); },
    end(chunk) {
      if (chunk !== undefined && !this.headersSent) headers["content-length"] = new TextEncoder().encode(chunk).length;
      this.flushHeaders();
      if (chunk !== undefined) wire.push(chunk);
      wire.push("[end]");
    },
    wire,
  };
}

function handler(req, res) {
  const url = new URL(req.url, "http://localhost");
  if (req.method === "GET" && url.pathname === "/hello") {
    res.setHeader("Content-Type", "text/plain");
    res.end("Hi " + (url.searchParams.get("name") ?? "there"));
    return;
  }
  res.statusCode = 404;
  res.end("Not Found");
}

const res = createResponse();
handler({ method: "GET", url: "/hello?name=Ada", headers: {} }, res);
console.log(res.wire.join("\\n"));
try {
  res.setHeader("X-Late", "1");
} catch (err) {
  console.log("late header:", err.message);
}`,
      expectedOutput: `HTTP/1.1 200
content-type: text/plain
content-length: 6

Hi Ada
[end]
late header: ERR_HTTP_HEADERS_SENT`,
      explanation: "The real `ServerResponse` behaves the same way: headers are buffered until the first write or `end()`, `end(body)` lets Node compute `Content-Length` in bytes, and any header change afterwards throws `ERR_HTTP_HEADERS_SENT`. Note that `req.url` is just the path and query, so the handler builds a full `URL` with a dummy base.",
    },
    {
      id: "body-with-limit",
      title: "Reading a JSON body as a stream, with a size limit",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// req is any async iterable of byte chunks (Uint8Array), exactly like IncomingMessage.
async function readJsonBody(req, limit) {
  const type = req.headers["content-type"] ?? "";
  if (!type.startsWith("application/json")) throw new HttpError(415, "Unsupported Media Type");
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.byteLength;
    if (size > limit) throw new HttpError(413, "Payload Too Large");
    chunks.push(chunk);
  }
  const all = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) { all.set(c, offset); offset += c.byteLength; }
  try {
    return JSON.parse(new TextDecoder().decode(all));
  } catch {
    throw new HttpError(400, "Malformed JSON");
  }
}

function fakeRequest(contentType, ...parts) {
  const enc = new TextEncoder();
  return {
    headers: { "content-type": contentType },
    async *[Symbol.asyncIterator]() { for (const p of parts) yield enc.encode(p); },
  };
}

const cases = [
  fakeRequest("application/json", '{"name":', '"Ada"}'),
  fakeRequest("application/json", '{"name":"' + "x".repeat(100) + '"}'),
  fakeRequest("text/plain", "hello"),
  fakeRequest("application/json", "{oops"),
];
for (const req of cases) {
  try {
    console.log("ok", await readJsonBody(req, 64));
  } catch (err) {
    console.log(err.status, err.message);
  }
}`,
      expectedOutput: `ok { name: 'Ada' }
413 Payload Too Large
415 Unsupported Media Type
400 Malformed JSON`,
      explanation: "The body arrives in arbitrary chunks (the JSON here is split mid-object), so you must collect bytes, then decode and parse once at the end. Counting **bytes** and aborting as soon as the limit is exceeded protects memory; each failure maps to a specific status code the client can act on. In Node, `req` is an async iterable of Buffers, and `Buffer.concat` replaces the manual copy.",
    },
    {
      id: "real-json-server",
      title: "Advanced: a dependency-free JSON server (Node only)",
      level: "advanced",
      language: "javascript",
      filename: "json-server.mjs",
      code: `import http from "node:http";

const todos = new Map([[1, { id: 1, title: "Learn node:http", done: false }]]);
let nextId = 2;

function send(res, status, body) {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(json),
  });
  res.end(json);
}

async function readJson(req, limit = 100_000) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw Object.assign(new Error("Payload Too Large"), { status: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error("Malformed JSON"), { status: 400 }); }
}

const server = http.createServer({ requestTimeout: 10_000 }, async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  try {
    if (req.method === "GET" && pathname === "/todos") return send(res, 200, [...todos.values()]);
    if (req.method === "POST" && pathname === "/todos") {
      const { title } = await readJson(req);
      if (typeof title !== "string" || !title.trim()) return send(res, 422, { error: "title is required" });
      const todo = { id: nextId++, title, done: false };
      todos.set(todo.id, todo);
      res.setHeader("location", \`/todos/\${todo.id}\`);
      return send(res, 201, todo);
    }
    send(res, 404, { error: "Not Found" });
  } catch (err) {
    send(res, err.status ?? 500, { error: err.status ? err.message : "Internal Server Error" });
  }
});

server.on("clientError", (err, socket) => socket.end("HTTP/1.1 400 Bad Request\\r\\n\\r\\n"));
server.listen(3000, () => console.log("listening on 3000"));

// $ curl -s -i -X POST localhost:3000/todos -H 'content-type: application/json' -d '{"title":"Ship it"}'
// HTTP/1.1 201 Created
// location: /todos/2
// content-type: application/json; charset=utf-8
// content-length: 39
// Date: ...
// Connection: keep-alive
// Keep-Alive: timeout=5
//
// {"id":2,"title":"Ship it","done":false}`,
      explanation: "This is what a framework does for you: parse the URL, dispatch on method and path, read and limit the body, validate, set `Location` for created resources, and convert errors into responses. Note the `Keep-Alive: timeout=5` header: that is the default `keepAliveTimeout` of 5 seconds. The `'clientError'` handler answers malformed requests instead of silently dropping the socket.",
    },
    {
      id: "lb-timeouts",
      title: "Real-world: timeouts behind a load balancer and a clean close",
      level: "real-world",
      language: "javascript",
      filename: "server.mjs",
      code: `import http from "node:http";
import { app } from "./app.mjs";

const server = http.createServer(app);

// The load balancer keeps idle connections for 60 s. Node must outlive that,
// otherwise it closes a socket just as the balancer sends a request on it (502).
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;   // must be > keepAliveTimeout
server.requestTimeout = 30_000;   // whole request must arrive within 30 s

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") console.error("Port 8080 is already in use");
  else console.error(err);
  process.exit(1);
});

server.listen(8080, () => console.log("ready on :8080"));

process.once("SIGTERM", () => {
  console.log("SIGTERM: stop accepting connections");
  server.close(() => console.log("all connections closed"));
  // Do not wait forever for slow clients.
  setTimeout(() => server.closeAllConnections(), 10_000).unref();
});
// ready on :8080
// SIGTERM: stop accepting connections
// all connections closed`,
      explanation: "Mismatched keep-alive timeouts are a classic source of intermittent 502s that only appear under real traffic. `server.close()` lets in-flight requests finish while refusing new ones; `closeAllConnections()` after a deadline guarantees the process eventually exits. The `.unref()` stops that timer from keeping the process alive on its own.",
    },
  ],

  visualization: {
    id: "http-request-lifecycle",
    caption: "Step through a request: TCP accept, header parsing by llhttp, the `'request'` event, body chunks streaming into `req`, headers being flushed on the first write, and the socket returning to the keep-alive pool after `res.end()`.",
  },

  internals: `### From socket to 'request'

\`http.Server\` extends \`net.Server\`. Each accepted socket gets an **llhttp** parser instance (a C state machine generated from TypeScript, much faster than the older http_parser). The parser calls back into JavaScript when headers are complete (\`onHeadersComplete\`), for each body chunk (\`onBody\`) and at the end (\`onMessageComplete\`). Node builds \`IncomingMessage\` at header completion, so your handler runs *before* the body is read. That is what makes streaming uploads possible, and why body parsing is always asynchronous.

### Pipelining and ordering

On one keep-alive connection, requests are processed in order. If a client pipelines a second request, Node parses it but queues its \`res\` until the first response finishes, so responses stay in order.

### Writing and backpressure

\`ServerResponse\` (an \`OutgoingMessage\`) buffers the status line and headers in a string and sends them together with the first body chunk to save a packet. \`write()\` returns \`false\` when the socket's buffer exceeds its high-water mark; ignoring that while streaming large data grows memory without bound. \`pipeline(source, res)\` handles this for you.

### Limits

\`maxHeaderSize\` defaults to **16 KiB** (\`--max-http-header-size\` changes it); oversized headers produce \`431\` via \`'clientError'\`. There is **no** default body size limit: reading the body is entirely your code's responsibility, which is why frameworks' body parsers have a \`limit\` option (Express \`express.json()\` defaults to 100 kb).`,

  mistakes: [
    {
      title: "Forgetting to end the response on some code paths",
      explanation: "If any branch returns without calling `res.end()`, the client waits until a timeout. Make every branch end the response, typically with a final 404 fallback and a catch-all error path.",
      wrong: {
        language: "javascript",
        code: `http.createServer((req, res) => {
  if (req.url === "/health") res.end("ok");
  // every other URL hangs until the client times out
});`,
      },
      right: {
        language: "javascript",
        code: `http.createServer((req, res) => {
  if (req.url === "/health") return res.end("ok");
  res.statusCode = 404;
  res.end("Not Found");
});`,
      },
    },
    {
      title: "Reading the body without a size limit",
      explanation: "Concatenating chunks until `'end'` lets any client allocate unlimited memory. Count bytes and abort with 413 once a limit is exceeded.",
      wrong: { language: "javascript", code: `let body = "";\nreq.on("data", (c) => (body += c));\nreq.on("end", () => handle(JSON.parse(body)));` },
      right: { language: "javascript", code: `let size = 0; const chunks = [];\nfor await (const c of req) {\n  if ((size += c.length) > 1e6) { res.writeHead(413).end(); return; }\n  chunks.push(c);\n}\nhandle(JSON.parse(Buffer.concat(chunks).toString("utf8")));` },
    },
    {
      title: "Setting headers after the body has started",
      explanation: "Once `write()` or `end()` has been called, the headers are on the wire. Setting a header (for example in a logging step after `next()`) throws `ERR_HTTP_HEADERS_SENT`. Check `res.headersSent`, or set headers before writing.",
    },
    {
      title: "Using `string.length` for Content-Length",
      explanation: "`Content-Length` counts bytes. `\"café\".length` is 4 but it is 5 bytes in UTF-8, so the client truncates the body. Use `Buffer.byteLength(str)` or let `res.end(str)` compute it.",
      wrong: { language: "javascript", code: `res.setHeader("content-length", body.length);` },
      right: { language: "javascript", code: `res.setHeader("content-length", Buffer.byteLength(body));` },
    },
    {
      title: "keepAliveTimeout shorter than the load balancer's idle timeout",
      explanation: "Node's default of 5 s is shorter than most balancers' (ALB: 60 s). The balancer reuses a connection that Node is closing and returns 502. Set `keepAliveTimeout` above the balancer's value and `headersTimeout` above that.",
    },
  ],

  bestPractices: [
    "End every response exactly once; add a final 404 and a catch-all 500 path.",
    "Treat `req` as a stream: enforce a byte limit and check `Content-Type` before parsing.",
    "Parse `req.url` with `new URL(req.url, base)`; never split strings by hand.",
    "Always attach `'error'` (and `'clientError'`) handlers to the server.",
    "Tune `keepAliveTimeout`, `headersTimeout` and `requestTimeout` for your infrastructure.",
    "Use `pipeline()` when streaming files or upstream responses into `res`, so backpressure and client aborts are handled.",
    "Listen on port 0 in tests and read `server.address().port`.",
  ],

  interview: [
    {
      question: "When does Node emit the 'request' event, and has the body been received at that point?",
      answer: "As soon as llhttp has parsed the request line and all headers. The body has not been read yet: it streams into the IncomingMessage afterwards as 'data' chunks, ending with 'end'. That is why body parsing is asynchronous and why you can stream large uploads without buffering them.",
      level: "intermediate",
    },
    {
      question: "How does Node decide between Content-Length and chunked encoding?",
      answer: "If you set Content-Length, it is used. If you call res.end(data) before any data or headers were sent, Node computes Content-Length from the data's byte length. If you call res.write() without a Content-Length on an HTTP/1.1 connection, Node sends Transfer-Encoding: chunked so the body can be streamed without knowing its size.",
      level: "intermediate",
    },
    {
      question: "Your Node service behind an AWS ALB returns occasional 502s under load, with no errors in your logs. What would you check first?",
      answer: "The keep-alive timeouts. Node's default keepAliveTimeout is 5 s and the ALB idle timeout is 60 s, so Node closes idle sockets the balancer still considers usable; a request sent on a closing socket fails with a 502 that never reaches your handler. Set server.keepAliveTimeout above the balancer's timeout (e.g. 65 s) and headersTimeout slightly above that.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-request-head",
      title: "Parse a raw HTTP request head",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`parseRequestHead(raw)\` that parses the head of an HTTP/1.1 request (lines separated by \`\\r\\n\`, ending at the first blank line) and returns \`{ method, path, query, headers }\`:

- \`method\` and \`path\` come from the request line (\`GET /users?page=2 HTTP/1.1\`).
- \`query\` is an object of query parameters (use \`URLSearchParams\`).
- \`headers\` has **lower-cased** names and trimmed values. Duplicate headers are joined with \`", "\`, like Node does.`,
      requirements: ["Split the request line into method, target and version", "Lower-case header names and trim values", "Join duplicate headers with a comma and space", "Ignore everything after the blank line"],
      input: `parseRequestHead("GET /users?page=2 HTTP/1.1\\r\\nHost: api.test\\r\\nAccept: text/html\\r\\nAccept: application/json\\r\\n\\r\\n")`,
      expectedOutput: `{ method: 'GET', path: '/users', query: { page: '2' }, headers: { host: 'api.test', accept: 'text/html, application/json' } }`,
      starter: `function parseRequestHead(raw) {
  const lines = raw.split("\\r\\n");
  const [method, target] = lines[0].split(" ");
  const headers = {};
  for (const line of lines.slice(1)) {
    const [name, value] = line.split(":");
    headers[name] = value;
  }
  return { method, path: target, query: {}, headers };
}
`,
      hints: [
        "Stop reading header lines at the first empty line. Split each header on the *first* colon only (values like `Host: a:8080` contain colons).",
        "Use `new URL(target, \"http://x\")` to get `pathname`, and `Object.fromEntries(url.searchParams)` for the query.",
      ],
      tests: [
        {
          description: "basic request with query and duplicate header",
          call: `parseRequestHead("GET /users?page=2 HTTP/1.1\\r\\nHost: api.test\\r\\nAccept: text/html\\r\\nAccept: application/json\\r\\n\\r\\n")`,
          expected: { method: "GET", path: "/users", query: { page: "2" }, headers: { host: "api.test", accept: "text/html, application/json" } },
        },
        {
          description: "header values containing colons",
          call: `parseRequestHead("POST /login HTTP/1.1\\r\\nHost: localhost:3000\\r\\nContent-Type: application/json\\r\\n\\r\\n{\\"a\\":1}")`,
          expected: { method: "POST", path: "/login", query: {}, headers: { host: "localhost:3000", "content-type": "application/json" } },
        },
        {
          description: "encoded query values are decoded",
          call: `parseRequestHead("GET /search?q=node%20js&tag=a HTTP/1.1\\r\\nX-Trace:   abc  \\r\\n\\r\\n")`,
          expected: { method: "GET", path: "/search", query: { q: "node js", tag: "a" }, headers: { "x-trace": "abc" } },
          hidden: true,
        },
      ],
      solution: `function parseRequestHead(raw) {
  const head = raw.split("\\r\\n\\r\\n")[0];
  const [requestLine, ...headerLines] = head.split("\\r\\n");
  const [method, target] = requestLine.split(" ");
  const url = new URL(target, "http://x");
  const headers = {};
  for (const line of headerLines) {
    const i = line.indexOf(":");
    if (i === -1) continue;
    const name = line.slice(0, i).trim().toLowerCase();
    const value = line.slice(i + 1).trim();
    headers[name] = name in headers ? headers[name] + ", " + value : value;
  }
  return { method, path: url.pathname, query: Object.fromEntries(url.searchParams), headers };
}`,
      explanation: "This is a toy version of what llhttp does before Node creates `req`. Header names are case-insensitive, so normalising to lower case gives one lookup key; splitting on the first colon only keeps values like `localhost:3000` intact; and joining duplicates matches `req.headers`. Real parsers also enforce limits (header size, line length) and reject malformed input with 400.",
    },
    {
      kind: "code",
      id: "read-body-limit",
      title: "Read a request body with a byte limit",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`async function readBody(req, limit)\` where \`req\` is an async iterable of **string** chunks (each character is one byte in this exercise) with a \`headers\` object.

- If \`headers["content-length"]\` is present and greater than \`limit\`, reject immediately with an error whose \`status\` is \`413\`, **without reading** any chunk.
- Otherwise read chunks, and as soon as the total exceeds \`limit\`, reject with \`status\` \`413\`.
- Return the concatenated body.

Tests call \`readBody(...).then(b => b, e => e.status)\`.`,
      requirements: ["Check Content-Length before reading", "Stop reading as soon as the limit is exceeded", "Errors carry status 413"],
      starter: `async function readBody(req, limit) {
  let body = "";
  for await (const chunk of req) body += chunk;
  return body;
}
`,
      hints: [
        "`Number(req.headers[\"content-length\"])` gives the declared size; compare it with `limit` first.",
        "Keep a running total inside `for await` and `throw Object.assign(new Error(\"Payload Too Large\"), { status: 413 })` when it goes over.",
      ],
      tests: [
        {
          description: "small body is returned",
          call: `readBody({ headers: {}, async *[Symbol.asyncIterator]() { yield "ab"; yield "cd"; } }, 10).then(b => b, e => e.status)`,
          expected: "abcd",
        },
        {
          description: "streamed body over the limit is rejected",
          call: `readBody({ headers: {}, async *[Symbol.asyncIterator]() { yield "aaaa"; yield "bbbb"; } }, 6).then(b => b, e => e.status)`,
          expected: 413,
        },
        {
          description: "declared content-length over the limit is rejected without reading",
          call: `(() => { let read = 0; const req = { headers: { "content-length": "500" }, async *[Symbol.asyncIterator]() { read++; yield "x"; } }; return readBody(req, 100).then(b => b, e => [e.status, read]); })()`,
          expected: [413, 0],
        },
        {
          description: "stops consuming chunks after the limit",
          call: `(() => { let pulled = 0; const req = { headers: {}, async *[Symbol.asyncIterator]() { for (let i = 0; i < 100; i++) { pulled++; yield "xxxx"; } } }; return readBody(req, 10).then(b => b, e => [e.status, pulled]); })()`,
          expected: [413, 3],
          hidden: true,
        },
      ],
      solution: `async function readBody(req, limit) {
  const tooLarge = () => Object.assign(new Error("Payload Too Large"), { status: 413 });
  const declared = Number(req.headers["content-length"]);
  if (Number.isFinite(declared) && declared > limit) throw tooLarge();
  let body = "";
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw tooLarge();
    body += chunk;
  }
  return body;
}`,
      explanation: "Rejecting early on `Content-Length` saves bandwidth and work, but the header can lie or be absent (chunked uploads), so the running count is still required. Throwing inside `for await` calls the iterator's `return()`, which in Node destroys the request stream, so no more data is consumed. In a real server you would also respond 413 and let the connection close.",
    },
  ],

  quiz: [
    {
      id: "q-req-url",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "A client requests `https://api.example.com/users?page=2`. What is `req.url` in a `node:http` handler?",
      options: ["`https://api.example.com/users?page=2`", "`/users?page=2`", "`/users`", "`api.example.com/users`"],
      answer: 1,
      explanation: "`req.url` is the request target from the request line: path plus query string. Combine it with a base to build a `URL` object.",
      optionNotes: ["The scheme and host are not part of the request line (the host is in the Host header).", null, "The query string is included.", null],
    },
    {
      id: "q-headers-sent",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "What happens when this handler runs?",
      code: {
        language: "javascript",
        code: `(req, res) => {
  res.write("partial");
  res.setHeader("x-request-id", "abc");
  res.end();
}`,
      },
      options: ["The header is sent with the response", "`setHeader` throws ERR_HTTP_HEADERS_SENT", "The header is sent as a trailer", "Node buffers the body until end()"],
      answer: 1,
      explanation: "`write()` flushes the status line and headers. Any later attempt to change headers throws `ERR_HTTP_HEADERS_SENT`.",
    },
    {
      id: "q-body-before-request",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "By the time Node emits the `'request'` event, the entire request body has been received.",
      answer: false,
      explanation: "The event fires after the headers are parsed; the body streams into `req` afterwards.",
    },
    {
      id: "q-timeouts",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which settings help against slow clients that trickle data to hold connections open? (Select all that apply)",
      options: ["`headersTimeout`", "`requestTimeout`", "`maxHeaderSize`", "`keepAliveTimeout` set to 0 (disabled)"],
      answers: [0, 1],
      explanation: "`headersTimeout` bounds time to receive headers and `requestTimeout` bounds the whole request. `maxHeaderSize` limits size, not time; `keepAliveTimeout` of 0 disables the idle timeout, which makes things worse.",
    },
    {
      id: "q-content-length",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete: `res.setHeader(\"content-length\", Buffer.______(body))` to send the correct length of a UTF-8 string.",
      accepted: ["byteLength"],
      explanation: "`Buffer.byteLength` returns bytes, which is what Content-Length measures.",
    },
  ],

  recap: [
    "`http.createServer(handler)` + `listen()`; the server is an EventEmitter (`request`, `error`, `clientError`, `close`).",
    "`req` is a Readable (method, url, lower-cased headers, streamed body); `res` is a Writable (status, headers, body, end once).",
    "Headers are sent on the first write; afterwards they cannot change.",
    "`end(body)` sets Content-Length; streaming with `write()` uses chunked encoding.",
    "Enforce body limits yourself; Node has none by default.",
    "Tune keep-alive and timeouts for your load balancer; close servers with `server.close()`.",
  ],

  flashcards: [
    { id: "fc-req-res", kind: "definition", front: "Classes of `req` and `res` in a node:http server?", back: "`http.IncomingMessage` (Readable) and `http.ServerResponse` (Writable)." },
    { id: "fc-headers-sent", kind: "mistake", front: "`ERR_HTTP_HEADERS_SENT` means?", back: "You tried to set headers or status after the response started (after write/end, or a second end)." },
    { id: "fc-keepalive-lb", kind: "interview", front: "Rule for keepAliveTimeout behind a load balancer?", back: "Make it longer than the balancer's idle timeout, and headersTimeout longer than keepAliveTimeout." },
    { id: "fc-chunked", kind: "concept", front: "When does Node use Transfer-Encoding: chunked?", back: "When you stream with `res.write()` on HTTP/1.1 without setting Content-Length." },
    { id: "fc-port0", kind: "syntax", front: "How do you get a random free port?", back: "`server.listen(0)`, then `server.address().port`." },
  ],

  references: [
    { label: "Node.js API: HTTP", url: "https://nodejs.org/api/http.html" },
    { label: "Node.js Learn: Anatomy of an HTTP transaction", url: "https://nodejs.org/en/learn/http/anatomy-of-an-http-transaction" },
    { label: "MDN: HTTP overview", url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview" },
    { label: "RFC 9112: HTTP/1.1", url: "https://www.rfc-editor.org/rfc/rfc9112" },
  ],
};

export default httpModuleAndServers;
