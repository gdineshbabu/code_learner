import type { Project } from "@/types/content";

const bookingPlatform: Project = {
  slug: "booking-platform",
  title: "Full-Stack Booking Platform",
  difficulty: "hard",
  tier: "advanced",
  summary:
    "Build a Next.js + PostgreSQL appointment booking platform with availability calculation, race-free reservations, holds that expire via Redis, and an admin calendar.",
  description: `Booking systems are a classic source of subtle bugs: two customers grab the same slot at the same millisecond, time zones shift a 9:00 appointment to 10:00, and a "pending" reservation blocks a slot forever because the user closed the tab. This project makes you solve all three properly.

You will build a platform where **providers** (a hair salon, a tutor, a meeting room) publish weekly availability and services with durations, and **customers** browse open slots, place a short-lived **hold**, and confirm the booking. The heart of the project is the database: an exclusion constraint in PostgreSQL makes double booking *impossible* rather than merely unlikely, and Redis keeps temporary holds with a TTL.

> [!NOTE]
> Everything runs locally with Docker Compose (PostgreSQL + Redis). Payments are simulated with a mock "pay" step — no Stripe account needed. Emails are written to a local Mailpit inbox.`,
  technologies: ["Next.js (App Router)", "TypeScript", "PostgreSQL", "Prisma or Drizzle", "Redis", "Zod", "Docker Compose", "Playwright", "Mailpit"],
  courses: ["nextjs", "react", "typescript", "postgresql", "database-design", "rest-apis", "redis", "docker"],
  objectives: [
    "Model providers, services, availability rules and bookings in a normalized relational schema",
    "Prevent double booking at the database level with a GiST exclusion constraint on time ranges",
    "Store all timestamps in UTC and convert correctly at the edges using IANA time zones",
    "Implement short-lived slot holds with Redis TTLs and handle expiry gracefully",
    "Design a REST API with idempotent booking creation and clear error codes (409 for conflicts)",
    "Write integration tests that prove concurrent requests cannot both succeed",
  ],
  features: [
    "Provider onboarding: business profile, time zone, services (name, duration, price, buffer time)",
    "Weekly availability rules plus date-specific exceptions (holidays, extra hours)",
    "Slot finder: list open slots for a service and date range in the customer's local time",
    "Hold a slot for 10 minutes while the customer fills in details; countdown shown in the UI",
    "Confirm booking via mock payment; idempotent so double-clicks never create two bookings",
    "Customer self-service: view, reschedule and cancel bookings with a cancellation policy",
    "Provider calendar view (day/week) with bookings, holds and blocked time",
    "Confirmation and reminder emails delivered to a local Mailpit inbox",
  ],
  steps: [
    {
      title: "Set up the stack with Docker Compose",
      detail: `Create a Next.js app and a \`docker-compose.yml\` with PostgreSQL 16, Redis 7 and Mailpit. Keep connection strings in \`.env.local\` and validate them at startup with Zod so a missing variable fails fast.

\`\`\`yaml
services:
  db:
    image: postgres:16
    environment: { POSTGRES_PASSWORD: dev, POSTGRES_DB: booking }
    ports: ["5432:5432"]
  redis:
    image: redis:7
    ports: ["6379:6379"]
  mail:
    image: axllent/mailpit
    ports: ["1025:1025", "8025:8025"]
\`\`\`

> [!TIP]
> Add an \`npm run db:reset\` script that drops, migrates and seeds. You will run it dozens of times.`,
    },
    {
      title: "Design the data model",
      detail: `Core tables: \`providers\` (with \`time_zone text\`), \`services\` (\`duration_minutes\`, \`buffer_minutes\`, \`price_cents\`), \`availability_rules\` (\`weekday\`, \`start_time\`, \`end_time\` in the provider's local time), \`availability_exceptions\` (\`date\`, \`is_closed\`, optional hours), \`customers\` and \`bookings\`.

Store a booking's interval as a \`tstzrange\` so PostgreSQL can reason about overlap:

\`\`\`sql
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES providers(id),
  service_id uuid NOT NULL REFERENCES services(id),
  customer_id uuid NOT NULL REFERENCES customers(id),
  during tstzrange NOT NULL,
  status text NOT NULL CHECK (status IN ('confirmed','cancelled')),
  idempotency_key text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  EXCLUDE USING gist (provider_id WITH =, during WITH &&) WHERE (status = 'confirmed')
);
\`\`\`

The exclusion constraint is the single most important line of the project: two confirmed bookings for the same provider can never overlap, no matter how many servers race.`,
    },
    {
      title: "Compute available slots",
      detail: `Write a pure function \`computeSlots({ rules, exceptions, bookings, holds, service, range, timeZone })\` that returns UTC start times. Algorithm:

1. For each date in the range, take the rules for that weekday (or the exception for that date).
2. Convert the local opening window to UTC **for that specific date** (DST changes the offset!). Use \`date-fns-tz\` or \`Temporal\` polyfill.
3. Step through the window in increments of the service duration (or a 15-minute grid).
4. Drop slots that overlap a confirmed booking or an active hold, including buffer time.
5. Drop slots in the past and those beyond the booking horizon (e.g. 60 days).

\`\`\`ts
const overlaps = (a: Interval, b: Interval) => a.start < b.end && b.start < a.end;
\`\`\`

> [!WARNING]
> Never compute slots with a fixed UTC offset. A salon in Europe/Berlin opening at 09:00 is 08:00 UTC in winter and 07:00 UTC in summer.`,
    },
    {
      title: "Implement holds with Redis",
      detail: `When a customer picks a slot, create a hold: \`SET hold:{providerId}:{startIso} {holdId} NX EX 600\`. \`NX\` means only one customer gets the hold; \`EX 600\` makes it disappear after 10 minutes without any cleanup job.

Also add the hold to a per-provider sorted set (\`ZADD holds:{providerId} <expiresAtMs> <startIso>\`) so the slot finder can list holds quickly; remove expired members with \`ZREMRANGEBYSCORE\` before reading.

The hold is an optimisation for UX, not the source of truth — the exclusion constraint still guards the final insert.`,
    },
    {
      title: "Build the booking REST API",
      detail: `Route handlers under \`app/api\`:

| Method | Path | Purpose |
|---|---|---|
| GET | \`/api/providers/:id/slots?serviceId&from&to\` | open slots |
| POST | \`/api/holds\` | create a hold → 201 or 409 |
| POST | \`/api/bookings\` | confirm (requires \`Idempotency-Key\` header) |
| PATCH | \`/api/bookings/:id\` | reschedule |
| DELETE | \`/api/bookings/:id\` | cancel |

Validate every body with Zod. On insert, catch PostgreSQL error code \`23P01\` (exclusion violation) and return **409 Conflict** with a helpful message. For idempotency, if the key already exists return the original booking with 200 instead of creating a new one.`,
    },
    {
      title: "Build the customer booking flow",
      detail: `Pages: provider profile → service picker → date picker with slot grid → details form → mock payment → confirmation. Fetch slots in a Server Component, but make the slot grid a Client Component so it can re-fetch when the date changes.

Show the hold countdown with a \`useEffect\` interval based on the server-provided \`expiresAt\` (not a client-side 10:00 timer, which drifts). When the hold expires, disable the confirm button and offer to pick again.

Display times in the **customer's** time zone (\`Intl.DateTimeFormat().resolvedOptions().timeZone\`) and label it clearly.`,
    },
    {
      title: "Build the provider dashboard and calendar",
      detail: `A protected area (simple session auth is fine; reuse your auth-app work) with: services CRUD, weekly availability editor, exceptions, and a week calendar. Render the calendar with CSS Grid: 7 columns, rows per 15 minutes, bookings positioned with \`grid-row: start / span n\`.

Rescheduling from the dashboard must go through the same API (and therefore the same constraint) as customers.`,
    },
    {
      title: "Emails, reminders and cancellation policy",
      detail: `Send a confirmation email via Nodemailer to Mailpit (\`localhost:1025\`). For reminders, run a small worker script (\`npm run worker\`) that every minute selects bookings starting in 24h that have no \`reminder_sent_at\` and sends them — use \`UPDATE ... RETURNING\` with \`FOR UPDATE SKIP LOCKED\` so two workers never send the same reminder.

Cancellation policy: free cancellation until 24h before; after that, mark as \`late_cancel\`. Encode it as a pure function and test it.`,
    },
    {
      title: "Prove it is race-free",
      detail: `Write an integration test that fires 20 concurrent \`POST /api/bookings\` for the same slot with different customers and asserts exactly **one** 201 and nineteen 409s. Run it against the real Docker PostgreSQL, not a mock.

\`\`\`ts
const results = await Promise.all(customers.map((c) => book(slot, c)));
expect(results.filter((r) => r.status === 201)).toHaveLength(1);
\`\`\``,
    },
  ],
  starter: `### Folder structure

\`\`\`text
booking-platform/
├── docker-compose.yml
├── prisma/ (or drizzle/)      # schema + migrations + seed
├── src/
│   ├── app/
│   │   ├── (customer)/p/[providerSlug]/...   # booking flow
│   │   ├── (provider)/dashboard/...          # calendar, services, availability
│   │   └── api/                              # route handlers
│   ├── lib/
│   │   ├── slots.ts          # pure slot computation
│   │   ├── holds.ts          # Redis hold helpers
│   │   ├── bookings.ts       # booking service (transactions, idempotency)
│   │   ├── policy.ts         # cancellation rules
│   │   └── env.ts            # Zod-validated env
│   └── worker/reminders.ts
└── tests/ (unit, integration, e2e)
\`\`\`

### Commands

\`\`\`bash
npx create-next-app@latest booking-platform --ts --app --eslint
docker compose up -d
npm install zod ioredis date-fns date-fns-tz nodemailer
npm install -D vitest @playwright/test
npx prisma migrate dev   # or drizzle-kit migrate
\`\`\`

### Libraries

- **Prisma/Drizzle** — typed queries and migrations; use a raw SQL migration for the exclusion constraint (ORMs do not model it).
- **ioredis** — Redis client with good TypeScript support.
- **date-fns-tz** — reliable IANA time-zone conversion.
- **Zod** — runtime validation of request bodies and env vars.
- **Mailpit** — local SMTP inbox with a web UI at \`localhost:8025\`.`,
  acceptanceCriteria: [
    "20 concurrent booking requests for one slot produce exactly one confirmed booking",
    "Slots are correct across a DST change for a provider in Europe/Berlin or America/New_York",
    "A hold blocks the slot for other customers and the slot reappears automatically after 10 minutes",
    "Retrying `POST /api/bookings` with the same Idempotency-Key returns the same booking, never a duplicate",
    "Overlap conflicts return HTTP 409 with a JSON error body, validation errors return 400",
    "Customers see times in their own time zone with the zone name displayed",
    "Cancelling a confirmed booking frees the slot immediately",
    "Confirmation emails appear in the Mailpit inbox",
  ],
  testing: [
    "Unit tests for `computeSlots`: buffers, exceptions, past slots, DST transition days, overlapping holds",
    "Unit tests for the cancellation policy function at boundary times (exactly 24h, 23h59m)",
    "Integration tests against Docker PostgreSQL/Redis: concurrency test, idempotency, 409 mapping",
    "Integration test that the reminder worker sends each reminder exactly once with two workers running",
    "Playwright e2e: customer books a slot end-to-end; second browser sees the slot disappear",
    "Seed script used by tests so every run starts from a known state",
  ],
  architecture: `A single Next.js app serves both UI and API; PostgreSQL is the source of truth and Redis holds ephemeral state.

\`\`\`text
 Browser (customer / provider)
        │ HTTPS
        ▼
 ┌─────────────────────── Next.js ───────────────────────┐
 │ Server Components ── lib/slots.ts ── lib/bookings.ts  │
 │ Route handlers /api/*  (Zod validation, 409 mapping)  │
 └───────┬───────────────────────────┬───────────────────┘
         │ SQL (transactions)        │ SET NX EX / ZADD
         ▼                           ▼
   PostgreSQL                     Redis
   (bookings + EXCLUDE)          (holds with TTL)
         ▲
         │ SKIP LOCKED
   worker/reminders.ts ──SMTP──▶ Mailpit
\`\`\`

| Table | Key columns |
|---|---|
| providers | id, slug, name, time_zone |
| services | id, provider_id, duration_minutes, buffer_minutes, price_cents |
| availability_rules | provider_id, weekday, start_time, end_time |
| availability_exceptions | provider_id, date, is_closed, start_time, end_time |
| bookings | id, provider_id, service_id, customer_id, during (tstzrange), status, idempotency_key |

**Booking flow:** slots (read) → hold (Redis NX) → confirm (Postgres insert guarded by EXCLUDE) → release hold → email.`,
  challenges: [
    "Support multi-resource bookings (a service needing both a staff member and a room) in one transaction",
    "Add recurring bookings (weekly tutoring) with conflict reporting per occurrence",
    "Implement a waitlist that notifies the next customer when a booking is cancelled",
    "Export bookings as an iCalendar (.ics) feed that calendar apps can subscribe to",
    "Cache slot results in Redis and invalidate precisely when bookings or rules change",
  ],
  estimatedHours: 45,
};

export default bookingPlatform;
