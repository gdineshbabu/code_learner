import type { Project } from "@/types/content";

const weatherDashboard: Project = {
  slug: "weather-dashboard",
  title: "Weather Dashboard",
  difficulty: "easy",
  tier: "beginner",
  summary:
    "Build a responsive weather dashboard with city search, current conditions, a 5-day forecast and unit toggle — powered by a local mock API, so no API key is needed.",
  description: `A weather dashboard is the classic \"fetch data and show it\" project. It teaches you the full lifecycle of async UI: **loading, success, empty and error states**, debounced search, caching and responsive layout.

To keep everything offline and free, you will **not** call a real weather service. Instead you build a tiny mock API: a JSON dataset of ~15 cities served by a local endpoint that adds artificial latency and occasional failures. Your UI code talks to it through a \`WeatherClient\` interface — exactly the same pattern you would use to swap in a real provider later.

> [!NOTE]
> Mocking the backend is not a shortcut, it is a professional practice. Frontend teams routinely build against mock servers (MSW, json-server) before the real API exists, and it makes failure states easy to reproduce.`,
  technologies: ["HTML", "CSS (Grid, Flexbox, custom properties)", "TypeScript", "Vite", "MSW (Mock Service Worker)", "Vitest"],
  courses: ["javascript", "typescript", "html", "css", "rest-apis"],
  objectives: [
    "Fetch data with `fetch` + `async/await` and handle loading, error and empty states explicitly",
    "Design a typed API client behind an interface so the data source can be swapped",
    "Mock an HTTP API locally with MSW, including latency and error simulation",
    "Debounce user input and cancel stale requests with `AbortController`",
    "Build a responsive card/grid layout with CSS Grid and media queries",
    "Cache responses in memory with a time-to-live",
  ],
  features: [
    "City search box with debounced suggestions (300 ms) from the mock `/api/cities?q=` endpoint",
    "Current conditions card: temperature, feels-like, humidity, wind, condition icon and local time",
    "5-day forecast row with min/max temperatures and condition per day",
    "°C / °F toggle that converts on the client and is remembered in `localStorage`",
    "Recent searches (last 5) shown as quick-select chips",
    "Skeleton loaders while fetching, and a retry button on error",
    "Mock server randomly fails ~10% of requests and adds 300–900 ms latency",
    "Responsive: single column on phones, 2–3 column grid on wider screens",
  ],
  steps: [
    {
      title: "Create the mock dataset",
      detail: `Write \`src/mocks/data.ts\` with a typed dataset. Keep it realistic but small:

\`\`\`ts
export type Condition = "clear" | "clouds" | "rain" | "snow" | "storm" | "fog";
export interface CityWeather {
  id: string; name: string; country: string; timezone: string;
  current: { tempC: number; feelsLikeC: number; humidity: number; windKph: number; condition: Condition };
  forecast: { date: string; minC: number; maxC: number; condition: Condition }[];
}
export const CITIES: CityWeather[] = [
  { id: "london", name: "London", country: "GB", timezone: "Europe/London",
    current: { tempC: 11, feelsLikeC: 9, humidity: 81, windKph: 19, condition: "rain" },
    forecast: [/* 5 days */] },
  // ...14 more
];
\`\`\`

Store temperatures in **Celsius only**. Unit conversion is a presentation concern and belongs in the UI.`,
    },
    {
      title: "Serve it with MSW",
      detail: `\`\`\`bash
npm install -D msw
npx msw init public/ --save
\`\`\`

\`\`\`ts
// src/mocks/handlers.ts
import { http, HttpResponse, delay } from "msw";
export const handlers = [
  http.get("/api/cities", async ({ request }) => {
    const q = new URL(request.url).searchParams.get("q")?.toLowerCase() ?? "";
    await delay(300);
    return HttpResponse.json(CITIES.filter((c) => c.name.toLowerCase().includes(q)).map(({ id, name, country }) => ({ id, name, country })));
  }),
  http.get("/api/weather/:id", async ({ params }) => {
    await delay(300 + Math.random() * 600);
    if (Math.random() < 0.1) return HttpResponse.json({ error: "Upstream timeout" }, { status: 503 });
    const city = CITIES.find((c) => c.id === params.id);
    return city ? HttpResponse.json(city) : HttpResponse.json({ error: "Not found" }, { status: 404 });
  }),
];
\`\`\`

Start the worker in \`main.ts\` only in development, before rendering. The same handlers are reused by \`msw/node\` in tests.`,
    },
    {
      title: "Write a typed API client",
      detail: `Define an interface and one implementation:

\`\`\`ts
export interface WeatherClient {
  searchCities(q: string, signal?: AbortSignal): Promise<CitySummary[]>;
  getWeather(id: string, signal?: AbortSignal): Promise<CityWeather>;
}

export class HttpWeatherClient implements WeatherClient {
  async getWeather(id: string, signal?: AbortSignal) {
    const res = await fetch(\`/api/weather/\${encodeURIComponent(id)}\`, { signal });
    if (!res.ok) throw new ApiError(res.status, (await res.json()).error ?? res.statusText);
    return (await res.json()) as CityWeather;
  }
  // searchCities ...
}
\`\`\`

> [!WARNING]
> \`fetch\` only rejects on network failure. A 404 or 503 still *resolves* — you must check \`res.ok\` yourself.`,
    },
    {
      title: "Debounced search with cancellation",
      detail: `Typing \"Lon\" fires three keystrokes; you want one request, and if the user keeps typing, the old request must not overwrite newer results.

\`\`\`ts
let timer: number | undefined;
let controller: AbortController | undefined;
input.addEventListener("input", () => {
  clearTimeout(timer);
  timer = window.setTimeout(async () => {
    controller?.abort();
    controller = new AbortController();
    try { renderSuggestions(await client.searchCities(input.value, controller.signal)); }
    catch (e) { if ((e as Error).name !== "AbortError") renderSearchError(e); }
  }, 300);
});
\`\`\`

Render suggestions as a listbox (\`role="listbox"\` / \`role="option"\`) with arrow-key navigation.`,
    },
    {
      title: "Model UI state explicitly",
      detail: `Use a discriminated union so impossible combinations cannot exist:

\`\`\`ts
type WeatherState =
  | { status: "idle" }
  | { status: "loading"; cityId: string }
  | { status: "success"; data: CityWeather }
  | { status: "error"; cityId: string; message: string };
\`\`\`

\`render(state)\` switches on \`status\`: skeleton cards for \`loading\`, the dashboard for \`success\`, a message plus **Retry** button for \`error\`, and a friendly prompt for \`idle\`.`,
    },
    {
      title: "Add a TTL cache and recent searches",
      detail: `Wrap the client in a caching decorator that implements the same interface:

\`\`\`ts
export function withCache(inner: WeatherClient, ttlMs = 5 * 60_000): WeatherClient {
  const cache = new Map<string, { at: number; value: CityWeather }>();
  return {
    searchCities: inner.searchCities.bind(inner),
    async getWeather(id, signal) {
      const hit = cache.get(id);
      if (hit && Date.now() - hit.at < ttlMs) return hit.value;
      const value = await inner.getWeather(id, signal);
      cache.set(id, { at: Date.now(), value });
      return value;
    },
  };
}
\`\`\`

Store recent city ids in \`localStorage\` (deduplicated, newest first, max 5).`,
    },
    {
      title: "Build the responsive layout",
      detail: `Use CSS Grid with named areas so the layout changes without touching HTML:

\`\`\`css
.dashboard { display: grid; gap: 1rem; grid-template-areas: "search" "current" "forecast" "details"; }
@media (min-width: 48rem) {
  .dashboard { grid-template-columns: 2fr 1fr; grid-template-areas: "search search" "current details" "forecast forecast"; }
}
.forecast { display: grid; grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr)); gap: 0.75rem; }
\`\`\`

Format local times with \`Intl.DateTimeFormat(undefined, { timeZone: city.timezone, hour: "2-digit", minute: "2-digit" })\` and day names with \`{ weekday: "short" }\`.`,
    },
    {
      title: "Unit toggle and formatting",
      detail: `Write pure helpers and test them:

\`\`\`ts
export const toF = (c: number) => Math.round((c * 9) / 5 + 32);
export const formatTemp = (c: number, unit: "C" | "F") => (unit === "C" ? \`\${Math.round(c)}°C\` : \`\${toF(c)}°F\`);
\`\`\`

The toggle is a pair of radio buttons styled as a segmented control (accessible by default). Changing unit re-renders from the cached data — no new request.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
weather-dashboard/
├── index.html
├── public/mockServiceWorker.js   # generated by msw init
├── src/
│   ├── main.ts                   # starts MSW in dev, boots the app
│   ├── api/
│   │   ├── client.ts             # WeatherClient interface + HttpWeatherClient
│   │   └── cache.ts              # withCache decorator
│   ├── mocks/
│   │   ├── data.ts
│   │   ├── handlers.ts
│   │   └── browser.ts
│   ├── ui/
│   │   ├── search.ts
│   │   ├── render.ts
│   │   └── format.ts
│   └── styles.css
└── tests/
    ├── format.test.ts
    └── client.test.ts            # uses msw/node setupServer
\`\`\`

### Commands

\`\`\`bash
npm create vite@latest weather-dashboard -- --template vanilla-ts
cd weather-dashboard && npm install
npm install -D msw vitest
npx msw init public/ --save
npm run dev
\`\`\`

### Libraries

- **MSW** — intercepts \`fetch\` at the network layer, so your app code is identical to production code. No API key, no internet.
- **Vitest** — tests pure helpers and the client against the same MSW handlers.
- No UI framework required; React is a fine optional choice if you already know it.`,
  acceptanceCriteria: [
    "The app runs fully offline; no real weather API or key is used anywhere",
    "Typing quickly in search sends at most one request per 300 ms pause, and stale responses never overwrite newer ones",
    "Every fetch shows a skeleton while loading, and a 503 from the mock shows an error with a working Retry button",
    "Searching for a city that does not exist shows an empty state, not an error",
    "Switching °C/°F updates all temperatures instantly without a network request and persists across reloads",
    "Re-selecting a city within 5 minutes is served from cache (no network request in DevTools)",
    "Layout is single-column below 768px and multi-column above, with no horizontal scrolling at 320px wide",
    "Suggestions list is keyboard navigable (arrow keys + Enter)",
  ],
  testing: [
    "Unit tests for `toF`, `formatTemp` and date formatting (fixed timezone input)",
    "Client tests using `setupServer` from `msw/node`: success, 404, 503 and aborted requests",
    "Cache tests with fake timers (`vi.useFakeTimers()`): hit within TTL, miss after TTL",
    "A test that the debounced search calls the client once for rapid input (fake timers)",
    "Manual check in DevTools: throttle network to Slow 3G and verify skeletons and cancellation",
  ],
  architecture: `UI code depends only on the \`WeatherClient\` interface; the data source is pluggable.

\`\`\`text
 ┌──────────── Browser ───────────────────────────────────────┐
 │  search.ts ──debounce──▶ WeatherClient (interface)          │
 │  render.ts ◀── state ──        │                            │
 │                       withCache(HttpWeatherClient)          │
 │                                │ fetch('/api/...')          │
 │                     ┌──────────▼──────────┐                 │
 │                     │ MSW service worker  │  (dev + tests)  │
 │                     │ handlers + data.ts  │                 │
 │                     └─────────────────────┘                 │
 └─────────────────────────────────────────────────────────────┘
\`\`\`

| Endpoint (mock) | Response |
|---|---|
| \`GET /api/cities?q=lon\` | \`[{ id, name, country }]\` |
| \`GET /api/weather/:id\` | \`CityWeather\` or \`{ error }\` with 404/503 |`,
  challenges: [
    "Add an hourly temperature chart drawn with an inline SVG `<polyline>` (no chart library)",
    "Make it an installable PWA with a service worker that serves the last viewed city offline",
    "Add geolocation (\"use my location\") that picks the nearest mock city by haversine distance",
    "Write a `json-server` or Express version of the mock API and switch implementations via an env variable",
    "Add a side-by-side comparison of up to 3 cities",
  ],
  estimatedHours: 10,
};

export default weatherDashboard;
