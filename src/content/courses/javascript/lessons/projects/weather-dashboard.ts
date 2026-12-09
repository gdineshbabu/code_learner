import type { Lesson } from "@/types/content";

const weatherDashboard: Lesson = {
  slug: "project-weather-dashboard",
  title: "Project: Weather Dashboard with a Mock API",
  level: "intermediate",
  minutes: 70,
  summary: "Build a weather dashboard against a mock API with realistic latency: unit conversion, hourly-to-daily aggregation, loading/error states, caching and stale-response protection.",
  objectives: [
    "Build a mock API that behaves like a real one: latency, failures and JSON-shaped data",
    "Convert and format temperatures with correct rounding and Intl formatting",
    "Aggregate hourly readings into daily min/max/average summaries",
    "Model loading, success and error as explicit states",
    "Ignore out-of-order responses when the user switches city quickly",
  ],
  keyConcepts: ["Mock API", "Simulated latency", "Unit conversion", "Group by", "Aggregation", "Status state machine", "Race conditions", "Latest-request-wins", "Response cache"],

  what: `A dashboard that shows the current conditions and a 3-day outlook for a chosen city. The data comes from a **mock API** that you write yourself, so the project works offline and in tests, yet behaves like a real HTTP service.

Requirements:

- Pick a city from a list; show a loading indicator while data loads.
- Show current temperature and condition, plus a **daily summary** (min / max / average and the most common condition) computed from **hourly** readings.
- Toggle between °C and °F without refetching.
- Show a friendly error with a *Retry* button if the API fails.
- Switching cities quickly must never show the wrong city's data.
- Revisiting a city shows cached data instantly.`,

  why: `Almost every frontend talks to an API that is slow, sometimes fails and returns data in a shape that is not quite what the UI needs. This project practises the three skills that separate a demo from a product:

1. **Transforming data**: the API returns raw hourly Celsius readings; the UI needs formatted daily summaries in the user's unit.
2. **Handling time**: requests take time and can finish out of order. A naive implementation shows Rome's weather under the heading "Oslo" if the Oslo response arrives last.
3. **Honest UI states**: users must always know whether they are looking at loading, fresh, cached or failed data.

Building against a mock first is also how professional teams work when the backend is not ready yet, and it makes the async logic deterministic in tests.`,

  how: `Three layers, each testable on its own:

\`\`\`text
 mockApi.fetchForecast(city)   →  raw JSON { city, current, hourly: [{ time, tempC, condition }] }
          │ (promise, 10–500 ms, may reject)
 weatherStore.load(city)        →  state { status: "idle" | "loading" | "success" | "error", city, data, error }
          │ (subscribers notified)
 view.render(state, unit)       →  DOM; uses pure helpers: formatTemp, dailySummary
\`\`\`

- **The mock API** wraps static data in a promise that resolves after \`setTimeout\` and rejects for unknown cities, exactly like \`fetch\` + \`response.json()\` would.
- **The store** owns async state: it sets \`loading\`, awaits the API, and writes \`success\` or \`error\`. It tags each request with an incrementing id and drops responses that are not from the latest request.
- **Pure helpers** convert units and aggregate data. The selected unit is view state; switching it only re-renders.`,

  subtopics: [
    {
      title: "Step 1: A realistic mock API",
      body: `Return deep copies of fixture data (\`structuredClone\`) so callers cannot mutate your "server". Add latency with \`await new Promise((r) => setTimeout(r, ms))\` and reject with an \`Error\` for unknown cities. Making the delay a parameter lets tests run instantly and lets you reproduce race conditions by giving two cities different delays.

> [!TIP]
> Keep the mock's response shape identical to the real API's (same field names, same units). Swapping the mock for \`fetch\` later should change one file.`,
    },
    {
      title: "Step 2: Units and formatting",
      body: `Store temperatures in **one canonical unit** (Celsius, as delivered) and convert at render time: \`F = C × 9/5 + 32\`. Round for display only. \`Intl.NumberFormat\` with \`style: "unit"\` produces locale-aware strings like \`21.5°C\`, and \`maximumFractionDigits\` controls rounding. Converting the stored data back and forth on every toggle accumulates rounding error.`,
    },
    {
      title: "Step 3: Aggregating hourly readings into days",
      body: `Group readings by calendar day, then reduce each group to \`{ date, min, max, avg, condition }\`. Use the date part of the API's local ISO timestamp (\`time.slice(0, 10)\`) rather than \`new Date(time).getDate()\`, which would re-interpret the time in the **viewer's** timezone and can shift readings into the wrong day for a city in another timezone. The most common condition is a frequency count with a \`Map\`.`,
    },
    {
      title: "Step 4: Explicit loading/success/error states",
      body: `Represent request status as a single field (\`status\`) instead of several booleans (\`isLoading\`, \`hasError\`) that can contradict each other. Each status maps to exactly one view: spinner, data, or error with *Retry*. When retrying, go back to \`loading\` so the user sees that something is happening.`,
    },
    {
      title: "Step 5: Stale responses and caching",
      body: `If the user clicks Oslo (slow) then Rome (fast), the Rome response arrives first and the Oslo response arrives *later*, overwriting the screen with the wrong city. Fix it with **latest-request-wins**: increment a \`requestId\` for each load and ignore any response whose id is no longer current. (In a real app you would also abort the old \`fetch\` with \`AbortController\`, which saves bandwidth; the id check is still needed because an abort can race with a response that already arrived.)

Cache successful responses per city in a \`Map\` so revisiting a city is instant. In production you would also store a timestamp and refetch after a TTL; the async dashboard project builds that *stale-while-revalidate* cache.`,
    },
  ],

  syntax: {
    body: "Core helpers and the store's public interface:",
    code: {
      language: "javascript",
      code: `toFahrenheit(celsius)                 // → number
formatTemp(celsius, "C" | "F")         // → "21.5°C"
dailySummary(hourly)                   // → [{ date, min, max, avg, condition }]
const store = createWeatherStore(fetchForecast);
await store.load("Oslo");
store.getState();                      // { status, city, data, error }`,
    },
  },

  examples: [
    {
      id: "weather-units",
      title: "Converting and formatting temperatures",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const toFahrenheit = (c) => (c * 9) / 5 + 32;

function formatTemp(celsius, unit) {
  const value = unit === "F" ? toFahrenheit(celsius) : celsius;
  const rounded = Math.round(value * 10) / 10;
  return (Object.is(rounded, -0) ? 0 : rounded) + "°" + unit;
}

console.log(formatTemp(21.456, "C"));
console.log(formatTemp(21.456, "F"));
console.log(formatTemp(-40, "F"));
console.log(formatTemp(-0.04, "C"));

// Locale-aware alternative
const fmt = new Intl.NumberFormat("en-US", { style: "unit", unit: "fahrenheit", maximumFractionDigits: 1 });
console.log(fmt.format(toFahrenheit(21.456)));`,
      expectedOutput: `21.5°C
70.6°F
-40°F
0°C
70.6°F`,
      explanation: "Data stays in Celsius; conversion and rounding happen only when producing a display string. Rounding `-0.04` gives `-0`, which would print as `-0°C` in some formatting paths, so it is normalised. `Intl.NumberFormat` with `style: \"unit\"` handles the unit symbol and locale-specific number formatting for you.",
    },
    {
      id: "weather-aggregate",
      title: "Hourly readings → daily summaries",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const hourly = [
  { time: "2026-03-01T06:00", tempC: 2.1, condition: "cloudy" },
  { time: "2026-03-01T12:00", tempC: 7.4, condition: "sunny" },
  { time: "2026-03-01T18:00", tempC: 4.0, condition: "cloudy" },
  { time: "2026-03-02T06:00", tempC: -1.5, condition: "snow" },
  { time: "2026-03-02T12:00", tempC: 1.0, condition: "snow" },
];

function dailySummary(readings) {
  const byDay = new Map();
  for (const r of readings) {
    const date = r.time.slice(0, 10);
    if (!byDay.has(date)) byDay.set(date, []);
    byDay.get(date).push(r);
  }
  return [...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([date, rs]) => {
    const temps = rs.map((r) => r.tempC);
    const counts = new Map();
    for (const r of rs) counts.set(r.condition, (counts.get(r.condition) ?? 0) + 1);
    const condition = [...counts].reduce((best, cur) => (cur[1] > best[1] ? cur : best))[0];
    const avg = Math.round((temps.reduce((s, t) => s + t, 0) / temps.length) * 10) / 10;
    return { date, min: Math.min(...temps), max: Math.max(...temps), avg, condition };
  });
}

for (const day of dailySummary(hourly)) console.log(day);`,
      expectedOutput: `{ date: '2026-03-01', min: 2.1, max: 7.4, avg: 4.5, condition: 'cloudy' }
{ date: '2026-03-02', min: -1.5, max: 1, avg: -0.2, condition: 'snow' }`,
      explanation: "A `Map` groups readings by the date part of the timestamp, preserving insertion order; sorting the entries makes the output independent of API ordering. The most frequent condition is found by counting, then reducing to the entry with the highest count (strict `>` keeps the first one on ties). Average is rounded once, at the end; note that `Math.round` rounds halves towards +∞, so day two's mean of -0.25 becomes -0.2.",
    },
    {
      id: "weather-states",
      title: "A mock API and the loading → success/error states",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const FIXTURES = { Oslo: { city: "Oslo", current: { tempC: 3, condition: "snow" } } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchForecast(city, delay = 20) {
  await sleep(delay);
  if (!FIXTURES[city]) throw new Error("Unknown city: " + city);
  return structuredClone(FIXTURES[city]);
}

let state = { status: "idle", city: null, data: null, error: null };
const setState = (patch) => {
  state = { ...state, ...patch };
  console.log([state.status, state.city, state.error].filter(Boolean).join(" "));
};

async function load(city) {
  setState({ status: "loading", city, data: null, error: null });
  try {
    setState({ status: "success", data: await fetchForecast(city) });
  } catch (err) {
    setState({ status: "error", error: err.message });
  }
}

await load("Oslo");
await load("Atlantis");
console.log(state.data);`,
      expectedOutput: `loading Oslo
success Oslo
loading Atlantis
error Atlantis Unknown city: Atlantis
null`,
      explanation: "The mock behaves like a network call: it is asynchronous, takes time and can reject. The store moves through exactly one status at a time, so the view never shows a spinner and an error simultaneously. `structuredClone` prevents callers from mutating the fixture objects, just as a real server returns fresh JSON each time.",
    },
    {
      id: "weather-race",
      title: "Out-of-order responses and latest-request-wins",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const DELAYS = { Oslo: 40, Rome: 10 };
const fetchForecast = (city) =>
  new Promise((resolve) => setTimeout(() => resolve({ city, tempC: city === "Oslo" ? 3 : 17 }), DELAYS[city]));

// Naive: last response to ARRIVE wins
let naive = null;
const naiveLoad = async (city) => { naive = await fetchForecast(city); };

// Safe: last request to START wins
let safe = null;
let latestId = 0;
async function safeLoad(city) {
  const id = ++latestId;
  const data = await fetchForecast(city);
  if (id !== latestId) return; // a newer request superseded this one
  safe = data;
}

// User clicks Oslo, then quickly Rome
await Promise.all([naiveLoad("Oslo"), naiveLoad("Rome")]);
await Promise.all([safeLoad("Oslo"), safeLoad("Rome")]);
console.log("naive shows:", naive.city);
console.log("safe shows:", safe.city);`,
      expectedOutput: `naive shows: Oslo
safe shows: Rome`,
      explanation: "The user's last choice was Rome, but the slow Oslo response arrives 30 ms later and the naive version overwrites the screen with it. The safe version captures the request id in a closure and discards any response that is no longer the latest. This bug appears constantly in search boxes, tabs and dropdowns backed by APIs.",
    },
    {
      id: "weather-dom",
      title: "Real-world: rendering the store",
      level: "real-world",
      language: "javascript",
      code: `import { createWeatherStore } from "./store.js";
import { fetchForecast } from "./mock-api.js";   // later: a real fetch-based client
import { formatTemp, dailySummary } from "./format.js";

const store = createWeatherStore(fetchForecast);
const panel = document.querySelector("#weather");
let unit = "C";

function render() {
  const { status, city, data, error } = store.getState();
  panel.setAttribute("aria-busy", String(status === "loading"));
  if (status === "loading") return void (panel.textContent = "Loading " + city + "…");
  if (status === "error") {
    panel.innerHTML = '<p class="error"></p><button id="retry">Retry</button>';
    panel.querySelector(".error").textContent = error;   // never inject API text as HTML
    return;
  }
  if (status !== "success") return;
  const rows = dailySummary(data.hourly).map(
    (d) => "<li>" + d.date + ": " + formatTemp(d.min, unit) + " / " + formatTemp(d.max, unit) + "</li>",
  );
  panel.innerHTML = "<h2></h2><ul>" + rows.join("") + "</ul>";
  panel.querySelector("h2").textContent = city + " " + formatTemp(data.current.tempC, unit);
}

store.subscribe(render);
document.querySelector("#city").addEventListener("change", (e) => store.load(e.target.value));
document.querySelector("#unit").addEventListener("change", (e) => { unit = e.target.value; render(); }); // no refetch
panel.addEventListener("click", (e) => { if (e.target.id === "retry") store.load(store.getState().city); });`,
      explanation: "Browser-only code. Observable behaviour: choosing a city shows \"Loading Oslo…\" for the mock's latency, then the summary; toggling °F re-renders instantly without a network round-trip; selecting an unknown city shows the error and a Retry button; rapidly switching cities always ends on the last selection. Rows are built from numbers and dates produced by our own helpers, while API-provided text (city names, error messages) is inserted with `textContent`.",
    },
  ],

  internals: `### Why responses arrive out of order

Each \`fetch\` is an independent network request. The browser may reuse or open connections, the server may process them on different workers, and caches may answer one instantly. There is **no ordering guarantee** between independent promises: they settle when their underlying operation completes, and their \`then\` callbacks are queued as microtasks at that moment. "Latest-request-wins" restores the ordering that the user intended.

### Timezones and grouping

\`new Date("2026-03-01T23:00")\` (no offset) is parsed as **local time** of the machine running the code, while \`new Date("2026-03-01T23:00Z")\` is UTC. Grouping with \`getDate()\` therefore depends on the viewer's timezone. Weather APIs usually return timestamps in the *location's* local time (with a separate \`utc_offset\`), so slicing the date string keeps readings on the day they belong to for that city.

### Mock latency and the event loop

The mock's \`setTimeout\` schedules a macrotask; when it fires, \`resolve\` queues the awaiting code as a microtask. That is the same path a real \`fetch\` takes (network completion → task → promise resolution), so ordering bugs you can reproduce with the mock are real bugs.`,

  mistakes: [
    {
      title: "Several booleans for request status",
      explanation: "`isLoading`, `isError` and `data` set independently can produce impossible combinations, such as an error message next to a spinner, or stale data shown as fresh. A single `status` field makes invalid states unrepresentable.",
      wrong: { language: "javascript", code: `isLoading = true;
try { data = await api(city); } catch (e) { isError = true; } // forgot to reset isLoading and old error` },
      right: { language: "javascript", code: `setState({ status: "loading", city, data: null, error: null });
try { setState({ status: "success", data: await api(city) }); }
catch (e) { setState({ status: "error", error: e.message }); }` },
    },
    {
      title: "Writing every response to the screen",
      explanation: "Without a request id (or abort), a slow earlier response overwrites a fast later one, and the UI shows data for a city the user no longer selected.",
    },
    {
      title: "Converting stored data when the unit changes",
      explanation: "Mutating the dataset from °C to °F and back rounds twice and drifts (21.4 → 70.5 → 21.4…, eventually off by 0.1). Keep data canonical and convert at render time.",
    },
    {
      title: "Grouping by `new Date(time).getDate()`",
      explanation: "The result depends on the timezone of the viewer's machine, not of the city. Users in another timezone see readings on the wrong day.",
    },
  ],

  bestPractices: [
    "Mirror the real API's response shape in the mock so swapping it changes one module.",
    "Inject the API function into the store (`createWeatherStore(fetchForecast)`) so tests can pass fakes with controlled delays and failures.",
    "Model request status as a single discriminated field and render one view per status.",
    "Guard against stale responses with a request id, and abort superseded requests when using `fetch`.",
    "Keep data in canonical units; format with `Intl.NumberFormat` at render time.",
    "Insert API-provided strings with `textContent`, never as HTML.",
  ],

  interview: [
    {
      question: "A user switches between two tabs quickly and sees data for the wrong tab. What is happening and how do you fix it?",
      answer: "Two requests are in flight and the earlier one resolved last, overwriting the newer result. Fix it with latest-request-wins: tag each request with an incrementing id (or keep a reference to the current request) and ignore responses that are not current. Additionally cancel the old request with `AbortController` to save bandwidth. Libraries such as TanStack Query and SWR do this automatically via query keys.",
      level: "intermediate",
    },
    {
      question: "Why build against a mock API?",
      answer: "It decouples frontend work from backend availability, makes tests deterministic (controlled latency and failures), allows reproducing edge cases such as slow or failing responses on demand, and works offline. The key is to keep the mock's contract identical to the real API so it can be swapped without touching UI code.",
      level: "beginner",
    },
    {
      question: "How would you represent loading state for a component that fetches data?",
      answer: "As a discriminated union: `{ status: \"idle\" } | { status: \"loading\" } | { status: \"success\", data } | { status: \"error\", error }`. It prevents contradictory combinations of booleans and maps each state to exactly one UI. Optionally add `isRefreshing` when showing cached data while revalidating.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "weather-ex-format",
      title: "Format temperatures in either unit",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `formatTemp(celsius, unit)` where `unit` is `\"C\"` or `\"F\"`. Convert to Fahrenheit when needed (`F = C × 9/5 + 32`), round to **one decimal** with `Math.round(x * 10) / 10`, avoid printing `-0`, and return the number followed by `°` and the unit, e.g. `\"21.5°C\"`, `\"32°F\"`.",
      requirements: ["One decimal place at most", "No trailing `.0` (use the number's default string form)", "`-0` displays as `0`"],
      input: `formatTemp(21.456, "C")`,
      expectedOutput: `"21.5°C"`,
      starter: `function formatTemp(celsius, unit) {
  return celsius + "°" + unit;
}
`,
      hints: ["Compute the value in the requested unit first, then round.", "`Object.is(x, -0)` detects negative zero."],
      tests: [
        { description: "rounds Celsius", call: `formatTemp(21.456, "C")`, expected: "21.5°C" },
        { description: "freezing point in F", call: `formatTemp(0, "F")`, expected: "32°F" },
        { description: "converts and rounds F", call: `formatTemp(21.456, "F")`, expected: "70.6°F" },
        { description: "-40 is the same in both units", call: `formatTemp(-40, "F")`, expected: "-40°F", hidden: true },
        { description: "no negative zero", call: `formatTemp(-0.04, "C")`, expected: "0°C", hidden: true },
      ],
      solution: `function formatTemp(celsius, unit) {
  const value = unit === "F" ? (celsius * 9) / 5 + 32 : celsius;
  const rounded = Math.round(value * 10) / 10;
  return (Object.is(rounded, -0) ? 0 : rounded) + "°" + unit;
}`,
      explanation: "Converting before rounding avoids compounding rounding error. `Math.round(-0.4)` is `-0`, and while `String(-0)` is \"0\", explicitly normalising makes the intent clear and protects you if you later switch to a formatter that prints the sign.",
    },
    {
      kind: "code",
      id: "weather-ex-daily",
      title: "Aggregate hourly readings into daily summaries",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`dailySummary(hourly)\`. Each reading is \`{ time: "YYYY-MM-DDTHH:mm", tempC, condition }\`. Return one object per calendar day, **sorted by date ascending**:

\`{ date, min, max, avg, condition }\`

- \`date\` is the first 10 characters of \`time\`
- \`avg\` is the mean rounded to one decimal (\`Math.round(x * 10) / 10\`)
- \`condition\` is the most frequent condition that day; on a tie, the one that appeared **first** that day.`,
      requirements: ["Group by the date string", "Sort days ascending", "Most frequent condition with first-seen tie-break", "Empty input returns []"],
      input: "see tests",
      expectedOutput: `[{ date: "2026-03-01", min: 2, max: 8, avg: 5, condition: "sunny" }]`,
      starter: `function dailySummary(hourly) {
  return [];
}
`,
      hints: [
        "Use a `Map` from date string to an array of readings.",
        "Count conditions in a `Map` in insertion order; keep the first entry with the highest count.",
        "Sort the grouped entries with `localeCompare` on the date string (ISO dates sort lexicographically).",
      ],
      tests: [
        { description: "single day", call: `dailySummary([{ time: "2026-03-01T06:00", tempC: 2, condition: "sunny" }, { time: "2026-03-01T12:00", tempC: 8, condition: "sunny" }, { time: "2026-03-01T18:00", tempC: 5, condition: "rain" }])`, expected: [{ date: "2026-03-01", min: 2, max: 8, avg: 5, condition: "sunny" }] },
        { description: "two days, unsorted input", call: `dailySummary([{ time: "2026-03-02T06:00", tempC: -1, condition: "snow" }, { time: "2026-03-01T06:00", tempC: 4, condition: "rain" }, { time: "2026-03-02T12:00", tempC: 2, condition: "snow" }]).map((d) => [d.date, d.avg])`, expected: [["2026-03-01", 4], ["2026-03-02", 0.5]] },
        { description: "empty input", call: `dailySummary([])`, expected: [] },
        { description: "tie goes to the first condition seen", call: `dailySummary([{ time: "2026-03-01T06:00", tempC: 1, condition: "fog" }, { time: "2026-03-01T09:00", tempC: 1, condition: "sunny" }, { time: "2026-03-01T12:00", tempC: 1, condition: "sunny" }, { time: "2026-03-01T15:00", tempC: 1, condition: "fog" }])[0].condition`, expected: "fog", hidden: true },
        { description: "average rounds to one decimal", call: `dailySummary([{ time: "2026-01-01T00:00", tempC: 1, condition: "a" }, { time: "2026-01-01T01:00", tempC: 1, condition: "a" }, { time: "2026-01-01T02:00", tempC: 2, condition: "a" }])[0].avg`, expected: 1.3, hidden: true },
      ],
      solution: `function dailySummary(hourly) {
  const byDay = new Map();
  for (const reading of hourly) {
    const date = reading.time.slice(0, 10);
    if (!byDay.has(date)) byDay.set(date, []);
    byDay.get(date).push(reading);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, readings]) => {
      const temps = readings.map((r) => r.tempC);
      const counts = new Map();
      for (const r of readings) counts.set(r.condition, (counts.get(r.condition) ?? 0) + 1);
      let condition = null;
      let best = 0;
      for (const [name, count] of counts) {
        if (count > best) { best = count; condition = name; }
      }
      const avg = Math.round((temps.reduce((sum, t) => sum + t, 0) / temps.length) * 10) / 10;
      return { date, min: Math.min(...temps), max: Math.max(...temps), avg, condition };
    });
}`,
      explanation: "Grouping, then reducing each group, is the general shape of most dashboard aggregations (it is `GROUP BY` in SQL). `Map` preserves insertion order, so iterating the counts and only replacing on a strictly higher count gives the first-seen tie-break. ISO date strings sort correctly as plain strings.",
    },
    {
      kind: "code",
      id: "weather-ex-store",
      title: "A weather store with caching and stale-response protection",
      difficulty: "hard",
      language: "javascript",
      prompt: `Implement \`createWeatherStore(fetchForecast)\` returning \`{ load(city), getState() }\`.

- Initial state: \`{ status: "idle", city: null, data: null, error: null }\`.
- \`load(city)\` returns a promise that resolves (never rejects) when this load is finished.
- If \`city\` is in the cache: set \`{ status: "success", city, data: cached, error: null }\` **synchronously** and do not call the API.
- Otherwise set \`{ status: "loading", city, data: null, error: null }\` synchronously, then await \`fetchForecast(city)\`. On success cache the data and set \`success\`; on failure set \`{ status: "error", city, data: null, error: err.message }\`.
- If another \`load\` was started meanwhile, the older result (success **or** failure) must not change the state.`,
      requirements: ["Synchronous loading/cached state", "Never rejects", "Cache per city", "Latest-request-wins for both success and error"],
      input: "see tests",
      expectedOutput: `{ status: "success", city: "Oslo", data: {...}, error: null }`,
      starter: `function createWeatherStore(fetchForecast) {
  let state = { status: "idle", city: null, data: null, error: null };
  return {
    getState: () => state,
    async load(city) {
      // set loading, await fetchForecast(city), set success or error
    },
  };
}
`,
      hints: [
        "Keep `let requestId = 0` in the closure; each load does `const id = ++requestId`.",
        "After the await (in both try and catch) return early if `id !== requestId`.",
        "Use a `Map` for the cache and check it before setting `loading`. A cache hit should also bump `requestId` so older in-flight requests are ignored.",
      ],
      tests: [
        { description: "loading then success", call: `(async () => { const store = createWeatherStore(async (c) => ({ city: c, tempC: 5 })); const p = store.load("Oslo"); const during = store.getState().status; await p; return [during, store.getState()]; })()`, expected: ["loading", { status: "success", city: "Oslo", data: { city: "Oslo", tempC: 5 }, error: null }] },
        { description: "failure becomes error state", call: `(async () => { const store = createWeatherStore(async () => { throw new Error("City not found"); }); await store.load("Atlantis"); return store.getState(); })()`, expected: { status: "error", city: "Atlantis", data: null, error: "City not found" } },
        { description: "slow earlier response is ignored", call: `(async () => { const delays = { Oslo: 30, Rome: 5 }; const api = (c) => new Promise((r) => setTimeout(() => r({ city: c }), delays[c])); const store = createWeatherStore(api); await Promise.all([store.load("Oslo"), store.load("Rome")]); return [store.getState().city, store.getState().data.city]; })()`, expected: ["Rome", "Rome"] },
        { description: "cache hit is synchronous and skips the API", call: `(async () => { let calls = 0; const store = createWeatherStore(async (c) => { calls++; return { city: c }; }); await store.load("Oslo"); await store.load("Rome"); store.load("Oslo"); return [calls, store.getState().status, store.getState().city]; })()`, expected: [2, "success", "Oslo"] },
        { description: "stale failure does not overwrite newer success", call: `(async () => { const api = (c) => new Promise((res, rej) => setTimeout(() => (c === "Oslo" ? rej(new Error("boom")) : res({ city: c })), c === "Oslo" ? 30 : 5)); const store = createWeatherStore(api); await Promise.all([store.load("Oslo"), store.load("Rome")]); return store.getState(); })()`, expected: { status: "success", city: "Rome", data: { city: "Rome" }, error: null }, hidden: true },
        { description: "load never rejects", call: `(async () => { const store = createWeatherStore(() => Promise.reject(new Error("down"))); try { await store.load("X"); return "resolved"; } catch { return "rejected"; } })()`, expected: "resolved", hidden: true },
      ],
      solution: `function createWeatherStore(fetchForecast) {
  let state = { status: "idle", city: null, data: null, error: null };
  let requestId = 0;
  const cache = new Map();

  return {
    getState: () => state,
    async load(city) {
      const id = ++requestId;
      if (cache.has(city)) {
        state = { status: "success", city, data: cache.get(city), error: null };
        return;
      }
      state = { status: "loading", city, data: null, error: null };
      try {
        const data = await fetchForecast(city);
        cache.set(city, data);
        if (id !== requestId) return;
        state = { status: "success", city, data, error: null };
      } catch (err) {
        if (id !== requestId) return;
        state = { status: "error", city, data: null, error: err.message };
      }
    },
  };
}`,
      explanation: "Everything before the first `await` in an async function runs synchronously, so the cached and loading states are visible immediately after calling `load`. Each call captures its own `id`; after the await, comparing it with the shared `requestId` tells whether a newer load started. Successful responses are cached even when stale (they are still correct data for that city); only the visible state is protected. Catching inside `load` guarantees the returned promise never rejects, so UI event handlers do not produce unhandled rejections.",
    },
  ],

  quiz: [
    {
      id: "weather-q-race",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Oslo takes 40 ms and Rome 10 ms. What does `shown` contain at the end?",
      code: { language: "javascript", code: `let shown;
const api = (c, ms) => new Promise((r) => setTimeout(() => r(c), ms));
const load = async (c, ms) => { shown = await api(c, ms); };
load("Oslo", 40);
load("Rome", 10);
await new Promise((r) => setTimeout(r, 60));` },
      options: ["\"Oslo\"", "\"Rome\"", "undefined", "It depends on which load was called last"],
      answer: 0,
      optionNotes: [null, "Rome resolves first, but Oslo resolves later and overwrites it.", "Both requests finish within 60 ms.", "Call order does not matter here; arrival order does."],
      explanation: "Without a guard, the last response to *arrive* wins. Oslo arrives last, so the UI shows Oslo even though the user picked Rome last.",
    },
    {
      id: "weather-q-status",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Modelling status as `{ isLoading, isError }` booleans can represent impossible states such as loading and error at the same time.",
      answer: true,
      explanation: "Two independent booleans give four combinations, one of which is meaningless. A single `status` field with four values makes invalid states unrepresentable.",
    },
    {
      id: "weather-q-units",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "What is the best way to support a °C/°F toggle?",
      options: ["Refetch from the API with a `units` parameter", "Convert the stored dataset in place on every toggle", "Keep data in Celsius and convert while rendering", "Store both units for every reading from the start"],
      answer: 2,
      optionNotes: ["Works, but adds latency and network traffic for a pure presentation change.", "Repeated in-place conversion accumulates rounding error.", null, "Doubles the data and creates two sources of truth."],
      explanation: "Unit choice is presentation. Keeping one canonical unit and converting at render time is instant and loses no precision.",
    },
    {
      id: "weather-q-mock",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which properties make a mock API useful for developing async UI? (Select all that apply)",
      options: ["Configurable latency", "Ability to fail on demand", "Same response shape as the real API", "Synchronous return values for simplicity"],
      answers: [0, 1, 2],
      explanation: "A synchronous mock hides every timing bug: loading states never render and races never happen. The mock must be asynchronous like the real thing.",
    },
    {
      id: "weather-q-clone",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which global function deep-copies fixture data so callers cannot mutate the mock's stored objects?",
      accepted: ["structuredClone", "structuredClone()"],
      explanation: "`structuredClone(value)` produces a deep copy using the structured clone algorithm, the same one used by `postMessage`.",
    },
  ],

  recap: [
    "A good mock is asynchronous, can fail, and matches the real API's shape.",
    "Keep data canonical (Celsius) and convert/round only for display.",
    "Group by date string, then reduce each group to min/max/avg/most-common.",
    "One `status` field (idle/loading/success/error) instead of several booleans.",
    "Latest-request-wins: tag requests with an id and ignore stale results; cache per city.",
  ],

  flashcards: [
    { id: "weather-fc-stale", kind: "concept", front: "What is a stale response?", back: "A response to a request that has since been superseded by a newer one. It must not update the UI." },
    { id: "weather-fc-status", kind: "definition", front: "Why use a single `status` field for async state?", back: "It makes impossible combinations (loading + error) unrepresentable and maps each state to one view." },
    { id: "weather-fc-f", kind: "syntax", front: "Celsius to Fahrenheit?", back: "`F = C * 9 / 5 + 32`" },
    { id: "weather-fc-tz", kind: "mistake", front: "Why not group readings with `new Date(time).getDate()`?", back: "It uses the viewer's timezone, so readings can land on the wrong day for the city." },
  ],

  references: [
    { label: "MDN: Intl.NumberFormat (unit style)", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat" },
    { label: "MDN: structuredClone()", url: "https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone" },
    { label: "MDN: Using promises", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises" },
    { label: "MDN: Date.parse() — date-time string format", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/parse" },
  ],
};

export default weatherDashboard;
