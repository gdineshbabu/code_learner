import type { Project } from "@/types/content";

const realtimeChat: Project = {
  slug: "realtime-chat",
  title: "Real-Time Chat",
  difficulty: "hard",
  tier: "advanced",
  summary:
    "Build a Slack-style chat with WebSockets, rooms, presence, typing indicators and message history, scaled across multiple Node.js instances with Redis pub/sub.",
  description: `Real-time apps break many assumptions of request/response web development: connections are long-lived, the server pushes data, messages can arrive out of order, and clients disconnect at the worst moment. In this project you build a chat application with channels, direct messages, presence and typing indicators, then make it work across **two or more server instances** behind a load balancer.

The backend is Node.js with a WebSocket server (Socket.IO or \`ws\`), PostgreSQL for durable message history, and Redis for pub/sub fan-out and presence. The frontend is React. You will deal with authentication on a socket handshake, optimistic UI with server acknowledgements, cursor-based pagination of history and reconnection that does not lose or duplicate messages.

> [!NOTE]
> Everything runs locally via Docker Compose: two chat server containers, Nginx as a load balancer, PostgreSQL and Redis.`,
  technologies: ["Node.js", "TypeScript", "Socket.IO (or ws)", "React", "PostgreSQL", "Redis pub/sub", "Nginx", "Docker Compose", "Vitest", "Playwright"],
  courses: ["nodejs", "express", "react", "typescript", "postgresql", "redis", "docker", "system-design"],
  objectives: [
    "Explain how WebSockets upgrade an HTTP connection and keep it open",
    "Authenticate socket connections and authorise room membership on every event",
    "Fan out messages across multiple server instances with Redis pub/sub",
    "Track presence and typing state with TTL-based keys that self-heal after crashes",
    "Implement optimistic UI with client-generated ids and server acknowledgements",
    "Paginate chat history efficiently with keyset (cursor) pagination",
  ],
  features: [
    "Sign up / log in (JWT in an httpOnly cookie) and reuse it for the socket handshake",
    "Public channels, private channels and 1:1 direct messages",
    "Send, edit and delete messages; edits show \"(edited)\"",
    "Online/offline presence and \"Alice is typing…\" indicators",
    "Infinite scroll for history using cursor pagination",
    "Unread counts per channel and a last-read marker",
    "Automatic reconnection that fetches missed messages without duplicates",
    "Rate limiting: max 10 messages per 10 seconds per user",
  ],
  steps: [
    {
      title: "Set up the monorepo and infrastructure",
      detail: `Use npm workspaces with \`apps/server\` (Node + Express + Socket.IO), \`apps/web\` (React via Vite) and \`packages/shared\` (TypeScript event types and Zod schemas shared by both sides).

\`\`\`bash
npm init -y && npm pkg set workspaces='["apps/*","packages/*"]'
docker compose up -d db redis
\`\`\`

Defining event payloads once in \`packages/shared\` gives you end-to-end type safety:

\`\`\`ts
export interface ServerToClient {
  "message:new": (m: Message) => void;
  "typing": (p: { channelId: string; userId: string; isTyping: boolean }) => void;
}
export interface ClientToServer {
  "message:send": (p: SendPayload, ack: (r: Ack) => void) => void;
}
\`\`\``,
    },
    {
      title: "Model channels, memberships and messages",
      detail: `Tables: \`users\`, \`channels\` (\`kind\`: public | private | dm), \`channel_members\` (\`channel_id\`, \`user_id\`, \`last_read_message_id\`), \`messages\` (\`id bigserial\`, \`channel_id\`, \`author_id\`, \`body\`, \`client_id uuid\`, \`created_at\`, \`edited_at\`, \`deleted_at\`).

Add \`UNIQUE (author_id, client_id)\` so a retried send never inserts twice, and an index for history queries:

\`\`\`sql
CREATE INDEX messages_channel_id_id ON messages (channel_id, id DESC);
\`\`\`

A monotonically increasing \`id\` is a perfect pagination cursor and ordering key within a channel.`,
    },
    {
      title: "Authenticate the socket handshake",
      detail: `The browser sends cookies with the WebSocket upgrade request. In a Socket.IO middleware, parse the cookie, verify the JWT and attach the user to \`socket.data\`. Reject the connection otherwise.

\`\`\`ts
io.use(async (socket, next) => {
  const token = parseCookie(socket.handshake.headers.cookie ?? "").session;
  try { socket.data.user = await verifyJwt(token); next(); }
  catch { next(new Error("unauthorized")); }
});
\`\`\`

> [!WARNING]
> Authenticating the connection is not enough. On **every** \`message:send\` and \`channel:join\`, check that the user is a member of that channel — otherwise anyone can post into private channels by guessing ids.`,
    },
    {
      title: "Send messages with acknowledgements and optimistic UI",
      detail: `Client: generate a \`clientId\` (\`crypto.randomUUID()\`), render the message immediately as "sending", emit with an ack callback. Server: validate with Zod, insert (\`ON CONFLICT (author_id, client_id) DO NOTHING RETURNING *\`), broadcast to the room, and ack with the stored message.

When the ack arrives, the client replaces the pending message (matched by \`clientId\`) with the server version. If no ack arrives within 5 seconds, mark it failed with a "retry" button — retrying is safe because of the unique constraint.`,
    },
    {
      title: "Scale out with the Redis adapter",
      detail: `With two server instances, a user connected to server A will not see messages emitted on server B. Add \`@socket.io/redis-adapter\`: every \`io.to(room).emit\` is published to Redis and re-emitted by all instances.

Put Nginx in front with WebSocket upgrade headers. If you allow the long-polling fallback, enable sticky sessions (\`ip_hash\`); with \`transports: ["websocket"]\` only, stickiness is not required.

\`\`\`text
location /socket.io/ {
  proxy_pass http://chat_upstream;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
}
\`\`\``,
    },
    {
      title: "Presence and typing indicators",
      detail: `Presence: on connect, \`SADD presence:{userId} {socketId}\` plus a heartbeat key \`SET online:{userId} 1 EX 60\` refreshed every 30 seconds. A user is online while the key exists — if a server crashes, the key simply expires. Broadcast changes only on transitions (first socket connects / last socket disconnects).

Typing: throttle client emits to once every 2 seconds and auto-clear on the receiving side after 5 seconds without an update. Never persist typing state in PostgreSQL.`,
    },
    {
      title: "History, pagination and reconnection",
      detail: `Expose \`GET /api/channels/:id/messages?before=<id>&limit=50\` using keyset pagination:

\`\`\`sql
SELECT * FROM messages
WHERE channel_id = $1 AND ($2::bigint IS NULL OR id < $2)
ORDER BY id DESC LIMIT 50;
\`\`\`

On reconnect, the client asks for messages **after** the highest id it has (\`?after=<id>\`) for each open channel and merges them by id, which removes duplicates. In React, use an \`IntersectionObserver\` sentinel at the top of the list to load older pages, and preserve scroll position when prepending.`,
    },
    {
      title: "Unread counts, rate limiting and polish",
      detail: `Unread count = messages with \`id > last_read_message_id\` in that channel. Update \`last_read_message_id\` when the channel is visible and the user scrolls to the bottom (debounced).

Rate limiting with a Redis fixed window: \`INCR rl:{userId}:{epochSeconds/10}\` + \`EXPIRE 10\`; reject with an error ack above 10. Sanitize output — render message bodies as text, never via \`dangerouslySetInnerHTML\`.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
realtime-chat/
├── docker-compose.yml        # db, redis, server x2, nginx
├── nginx.conf
├── packages/shared/src/      # event types, Zod schemas
├── apps/server/src/
│   ├── http/                 # Express routes: auth, history
│   ├── socket/               # handlers: messages, presence, typing
│   ├── db/                   # queries + migrations
│   └── index.ts
└── apps/web/src/
    ├── socket.ts             # typed client, reconnection
    ├── hooks/useChannel.ts
    └── components/           # ChannelList, MessageList, Composer
\`\`\`

### Commands

\`\`\`bash
npm install socket.io socket.io-client @socket.io/redis-adapter ioredis pg zod jsonwebtoken express
npm install -D vitest @playwright/test tsx
docker compose up --build
\`\`\`

### Libraries

- **Socket.IO** — rooms, acknowledgements and reconnection out of the box (use \`ws\` if you want to implement those yourself).
- **@socket.io/redis-adapter** — cross-instance broadcast via Redis pub/sub.
- **pg** — plain SQL keeps pagination queries explicit.
- **Zod** — validates every incoming socket payload; never trust the client.`,
  acceptanceCriteria: [
    "Two users connected to different server instances exchange messages in under 500 ms locally",
    "A user who is not a member cannot read or post to a private channel (verified by a test)",
    "Resending a message with the same clientId never creates a duplicate",
    "Killing a server container: clients reconnect to the other instance and see all messages sent meanwhile",
    "Presence turns offline within 60 seconds after a client disappears without a clean disconnect",
    "Scrolling up loads older history 50 messages at a time without jumping the scroll position",
    "Sending more than 10 messages in 10 seconds returns a rate-limit error to the sender only",
  ],
  testing: [
    "Unit tests for reducers that merge messages by id and replace optimistic messages by clientId",
    "Integration tests using `socket.io-client` against a real server: auth rejection, membership checks, ack flow",
    "Multi-instance integration test: client A on port 3001, client B on 3002, message delivered via Redis",
    "Pagination tests with 500 seeded messages: no gaps, no duplicates",
    "Playwright e2e with two browser contexts chatting, including typing indicator visibility",
  ],
  architecture: `\`\`\`text
  React client ──ws──▶ Nginx (upgrade) ──▶ chat-server-1 ─┐
  React client ──ws──▶        │        ──▶ chat-server-2 ─┤
                              │                           │
                 REST /api (history, auth)                │
                                                          ▼
                               Redis: pub/sub adapter, presence keys, rate limits
                                                          │
                               PostgreSQL: users, channels, members, messages
\`\`\`

| Concern | Where it lives | Why |
|---|---|---|
| Message history | PostgreSQL | durable, queryable, paginated |
| Cross-instance fan-out | Redis pub/sub | instances are stateless |
| Presence / typing | Redis keys with TTL | ephemeral, self-healing |
| Rate limits | Redis INCR + EXPIRE | shared across instances |

**Send flow:** client emits \`message:send\` with clientId → server validates and checks membership → insert (idempotent) → \`io.to(channel).emit\` → Redis adapter → all instances → all sockets in the room → ack to sender.`,
  challenges: [
    "Add threaded replies and emoji reactions with live counts",
    "Upload images to a local MinIO bucket using pre-signed URLs",
    "Add full-text message search with PostgreSQL `tsvector` and highlighting",
    "Replace pub/sub with Redis Streams so instances can replay missed events after a restart",
    "Implement end-to-end encrypted direct messages with the Web Crypto API",
  ],
  estimatedHours: 40,
};

export default realtimeChat;
