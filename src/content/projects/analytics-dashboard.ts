import type { Project } from "@/types/content";

const analyticsDashboard: Project = {
  slug: "analytics-dashboard",
  title: "Product Analytics Dashboard",
  difficulty: "hard",
  tier: "advanced",
  summary:
    "Build a privacy-friendly product analytics system: a tracking snippet, an ingestion API, PostgreSQL rollups and a fast interactive dashboard with funnels and retention.",
  description: `Analytics dashboards look like a frontend problem but are really a **data** problem: millions of small events must be ingested quickly, aggregated efficiently and queried interactively. In this project you build a mini Plausible/PostHog: a small JavaScript tracking snippet, an ingestion API that batches events into PostgreSQL, scheduled rollup tables, and a Next.js dashboard with time-series charts, top pages, a conversion funnel and a cohort retention grid.

You will generate realistic synthetic data (hundreds of thousands of events) with a seed script so performance problems become visible — and then fix them with the right indexes, partitioning, pre-aggregation and caching.

> [!NOTE]
> No third-party analytics service is used. A local event generator simulates traffic; Redis is optional for caching dashboard queries.`,
  technologies: ["Next.js (App Router)", "TypeScript", "Node.js", "PostgreSQL (partitioning, window functions)", "Redis", "Recharts", "Zod", "Docker Compose", "Vitest", "k6 (optional)"],
  courses: ["nextjs", "react", "nodejs", "postgresql", "database-design", "redis", "rest-apis", "javascript"],
  objectives: [
    "Design an append-only event schema and ingestion pipeline that handles bursts",
    "Write analytical SQL: time bucketing, window functions, funnels and cohort retention",
    "Use table partitioning and rollup tables to keep queries fast as data grows",
    "Read EXPLAIN ANALYZE plans and choose indexes based on evidence",
    "Build an interactive dashboard with URL-driven filters and accessible charts",
    "Respect privacy: no cookies, anonymised visitor ids, IP addresses never stored",
  ],
  features: [
    "Tracking snippet (< 2 KB) that sends pageviews and custom events with `navigator.sendBeacon`",
    "Ingestion endpoint with validation, batching and per-site API keys",
    "Overview cards: visitors, pageviews, bounce rate, average session duration, with change vs previous period",
    "Time-series chart with hour/day/week granularity and date range picker",
    "Breakdowns: top pages, referrers, countries (from mock data), devices, browsers",
    "Funnel builder: define ordered steps and see conversion and drop-off per step",
    "Weekly cohort retention table with colour-scaled cells",
    "All filters encoded in the URL so any view can be shared or bookmarked",
  ],
  steps: [
    {
      title: "Design the event schema",
      detail: `Use one wide, append-only table partitioned by month:

\`\`\`sql
CREATE TABLE events (
  site_id     int         NOT NULL,
  ts          timestamptz NOT NULL,
  name        text        NOT NULL,   -- 'pageview' or custom
  visitor_id  text        NOT NULL,   -- daily-rotating hash, see below
  session_id  text        NOT NULL,
  path        text, referrer text, country text, device text, browser text,
  props       jsonb
) PARTITION BY RANGE (ts);
CREATE TABLE events_2026_12 PARTITION OF events
  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');
CREATE INDEX ON events (site_id, ts);
\`\`\`

Visitor id = \`sha256(daily_salt + site_id + ip + user_agent)\`. Rotating the salt daily means you can count unique visitors per day without storing personal data.`,
    },
    {
      title: "Write the tracking snippet",
      detail: `Keep it tiny and dependency-free. Send a pageview on load and on client-side route changes (patch \`history.pushState\` and listen to \`popstate\`). Prefer \`navigator.sendBeacon\` because it survives page unload.

\`\`\`js
(function () {
  const endpoint = document.currentScript.dataset.api;
  const site = document.currentScript.dataset.site;
  function send(name, props) {
    const body = JSON.stringify({ site, name, url: location.href, referrer: document.referrer, props });
    navigator.sendBeacon?.(endpoint, body) || fetch(endpoint, { method: "POST", body, keepalive: true });
  }
  window.track = send;
  send("pageview");
})();
\`\`\`

Respect \`navigator.doNotTrack === "1"\` if you choose to.`,
    },
    {
      title: "Build the ingestion API",
      detail: `A route handler (or a separate small Node service) that validates with Zod, enriches (parse user agent into device/browser, derive session id: same visitor with a gap < 30 min = same session), and **buffers** events in memory, flushing every second or every 500 events with a multi-row insert (or \`COPY\`).

Respond with 202 Accepted immediately — the client does not need to wait for the database. Discuss the trade-off: an in-memory buffer can lose up to one second of events if the process crashes; for stronger guarantees push to a Redis Stream first.`,
    },
    {
      title: "Generate realistic synthetic data",
      detail: `Write \`scripts/seed-events.ts\` that simulates 90 days of traffic for 3 sites: daily and weekly seasonality, a power-law distribution of page popularity, 60% returning visitors, and funnels with realistic drop-off (e.g. 100% → 40% → 12% → 4%).

Aim for at least **1 million rows**. Without volume, every query is fast and you learn nothing about indexing.`,
    },
    {
      title: "Write the analytical queries",
      detail: `Time series with zero-filled buckets:

\`\`\`sql
SELECT b.bucket, count(e.*) AS pageviews, count(DISTINCT e.visitor_id) AS visitors
FROM generate_series(date_trunc('day', $2::timestamptz), $3, interval '1 day') AS b(bucket)
LEFT JOIN events e ON e.site_id = $1 AND e.name = 'pageview'
  AND e.ts >= b.bucket AND e.ts < b.bucket + interval '1 day'
GROUP BY b.bucket ORDER BY b.bucket;
\`\`\`

Funnel: for each session find the first timestamp of step 1, then step 2 after it, and so on (use \`min(ts) FILTER (WHERE ...)\` per session, or a lateral join per step). Retention: assign each visitor a cohort week (\`min(date_trunc('week', ts))\`), then count distinct visitors per cohort and week offset.

Keep every query in its own file under \`src/queries/\` with a unit-tested TypeScript wrapper.`,
    },
    {
      title: "Make it fast: rollups, indexes and caching",
      detail: `Run \`EXPLAIN (ANALYZE, BUFFERS)\` on each query and record timings before optimising. Then:

- Create a \`daily_page_stats\` rollup (\`site_id\`, \`day\`, \`path\`, \`pageviews\`, \`visitors\`) refreshed every 5 minutes by a worker using \`INSERT ... ON CONFLICT DO UPDATE\` for the current day only.
- Query rollups for ranges longer than 2 days and raw events only for "today".
- Cache dashboard responses in Redis for 60 s keyed by the full filter set.

> [!TIP]
> Write your before/after numbers into the README. Being able to say "p95 dropped from 2.3 s to 40 ms because..." is the real skill this project teaches.`,
    },
    {
      title: "Build the dashboard UI",
      detail: `Store filters in the URL (\`?site=1&from=2026-11-01&to=2026-11-30&granularity=day&path=/pricing\`) and read them with \`searchParams\` in a Server Component, so data fetching happens on the server and views are shareable.

Use Recharts for the time series and bar charts; render the retention grid as an HTML \`<table>\` with background colour proportional to the percentage (and the number visible as text for accessibility). Wrap each card in its own \`<Suspense>\` boundary so slow widgets stream in without blocking fast ones.`,
    },
    {
      title: "Load test and document",
      detail: `Use k6 (or autocannon) to send 1,000 events/second to the ingestion endpoint for 60 seconds and verify no errors and stable memory. Document the architecture, the privacy model and the performance results in the README.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
analytics-dashboard/
├── docker-compose.yml           # postgres, redis
├── public/tracker.js            # the snippet
├── db/migrations/               # partitions, rollups, indexes
├── scripts/seed-events.ts
├── src/
│   ├── app/
│   │   ├── api/collect/route.ts         # ingestion
│   │   └── sites/[siteId]/page.tsx       # dashboard
│   ├── ingest/buffer.ts, enrich.ts, session.ts
│   ├── queries/timeseries.ts, breakdown.ts, funnel.ts, retention.ts
│   ├── worker/rollups.ts
│   └── components/charts/
└── loadtest/collect.js          # k6 script
\`\`\`

### Commands

\`\`\`bash
npx create-next-app@latest analytics-dashboard --ts --app
npm install pg ioredis zod recharts ua-parser-js date-fns
npm install -D vitest tsx
docker compose up -d && npm run db:migrate && npx tsx scripts/seed-events.ts
\`\`\`

### Libraries

- **pg** — raw SQL is the right tool for analytical queries.
- **Recharts** — declarative React charts; fine for this scale.
- **ua-parser-js** — derives device and browser from the user agent.
- **k6** — free, scriptable load testing (run via Docker: \`grafana/k6\`).`,
  acceptanceCriteria: [
    "The tracker sends pageviews on initial load and on client-side navigation, and custom events via `window.track`",
    "Ingestion sustains 1,000 events/second locally without errors",
    "No raw IP address or cookie is stored anywhere",
    "Dashboard overview for a 30-day range on 1M+ events loads in under 500 ms (warm cache) and under 2 s (cold)",
    "Time series has no missing buckets (days with zero traffic show 0)",
    "Funnel conversion numbers match a hand-calculated fixture dataset",
    "Changing any filter updates the URL, and reloading the URL restores the same view",
  ],
  testing: [
    "Unit tests for session derivation (30-minute gap rule), user-agent enrichment and visitor hashing",
    "SQL tests against a small fixture dataset with known answers for time series, funnel and retention",
    "Integration test of the ingestion buffer: flush on size, flush on interval, flush on shutdown",
    "Performance check recorded with EXPLAIN ANALYZE before and after adding rollups",
    "Load test with k6 at 1,000 req/s; record p95 latency and error rate",
    "Playwright smoke test: open dashboard, change date range and filter, verify URL and chart update",
  ],
  architecture: `\`\`\`text
 Website + tracker.js
        │ sendBeacon (JSON)
        ▼
 /api/collect ── validate ── enrich (UA, session, visitor hash)
        │
        ▼ in-memory buffer (flush 1s / 500 events)
 PostgreSQL events (partitioned by month)
        │                          ▲
        │ worker every 5 min       │ "today" queries
        ▼                          │
 rollup tables (daily_page_stats, daily_site_stats)
        │
        ▼
 Dashboard (Server Components) ── Redis cache (60 s, key = filters)
\`\`\`

| Query | Source | Technique |
|---|---|---|
| Overview & time series | rollups + today's raw events | \`generate_series\` zero-fill |
| Top pages/referrers | rollups | \`GROUP BY\` + \`LIMIT\` |
| Funnel | raw events | per-session ordered step matching |
| Retention | raw events (weekly) | cohort week × week offset |`,
  challenges: [
    "Replace the in-memory buffer with Redis Streams and a consumer group for at-least-once delivery",
    "Add a real-time \"visitors in the last 5 minutes\" counter using Server-Sent Events",
    "Run the same queries on ClickHouse (Docker) and compare performance with PostgreSQL",
    "Add anomaly detection: flag days whose traffic deviates more than 3 standard deviations",
    "Build a public, read-only shared dashboard link with an expiring signed token",
  ],
  estimatedHours: 40,
};

export default analyticsDashboard;
