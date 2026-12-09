import type { Lesson } from "@/types/content";

const debouncingAndThrottling: Lesson = {
  slug: "debouncing-and-throttling",
  title: "Debouncing and Throttling: Rate-Limiting Work from High-Frequency Events",
  level: "intermediate",
  minutes: 40,
  summary: "Control how often expensive work runs in response to bursts of events: debounce with leading/trailing edges and maxWait, throttle with timers or requestAnimationFrame, and choose the right one for each situation.",
  objectives: [
    "Explain the difference between debouncing and throttling using a timeline of events",
    "Implement debounce with trailing/leading edges, cancel, flush and maxWait",
    "Implement time-based and requestAnimationFrame-based throttling",
    "Choose between debounce, throttle, rAF and passive listeners for a given UI problem",
  ],
  keyConcepts: ["Debounce", "Throttle", "Leading edge", "Trailing edge", "maxWait", "flush and cancel", "requestAnimationFrame", "Passive listeners"],

  what: `Browsers and servers deliver some events **far more often than you need to react**: \`input\` fires on every keystroke, \`scroll\` and \`pointermove\` can fire dozens of times per frame on high-refresh displays, \`resize\` fires continuously while a window is dragged, and a websocket can push hundreds of messages a second.

**Debouncing** waits until the events *stop* for a quiet period and then runs the work once ("run after the user pauses typing for 300 ms"). **Throttling** lets the work run *at most once per interval* while events keep coming ("update the scroll position indicator at most every 100 ms"). Both are small higher-order functions that wrap your handler and keep a timer in a closure. Module 6 introduced minimal versions; this lesson builds production-grade variants and focuses on choosing correctly.`,

  why: `Without rate limiting, a search box sends a request per keystroke (typing "javascript" = 10 requests, 9 of them wasted and possibly arriving out of order), a scroll handler that reads layout can drop frames, and an auto-save hammers the server. Each wasted call costs CPU on the main thread, battery on phones, money on metered APIs and, worst of all, responsiveness: work triggered by an event delays the next frame and the next input, which shows up as poor **Interaction to Next Paint (INP)**.

Debounce and throttle cut that work by one or two orders of magnitude with a few lines of code, which makes them one of the highest-value performance techniques in front-end development.`,

  how: `Both wrappers intercept calls to your function and decide, based on time, whether to forward them:

1. **Debounce** stores a pending timer. Each call clears it and schedules a new one \`wait\` ms in the future, remembering the latest arguments. Only when \`wait\` ms pass with no new calls does the timer fire and run the function (the *trailing edge*). A *leading* option runs on the first call of a burst instead; \`maxWait\` guarantees a run at least every \`maxWait\` ms even if the burst never pauses.
2. **Throttle** remembers when it last ran. A call within the interval is dropped (or, with a trailing option, saved so the last call runs when the interval ends). Throttle is equivalent to a debounce whose \`maxWait\` equals its \`wait\`.
3. **rAF throttling** uses \`requestAnimationFrame\` instead of a fixed interval: it coalesces any number of events into one update per rendered frame, perfectly aligned with the browser's rendering.`,

  subtopics: [
    {
      title: "Debounce: run after the burst ends",
      body: `Use debounce when only the **final state** matters: search-as-you-type, validating a field after the user pauses, auto-saving a draft, recalculating layout after a window resize ends. The trailing call receives the *latest* arguments, which is exactly what you want ("search for what the user finally typed").

Typical waits: 150–300 ms for typing, 500–1000 ms for auto-save. Too short and you still fire mid-word; too long and the UI feels sluggish.`,
    },
    {
      title: "Leading edge, trailing edge and maxWait",
      body: `- **Trailing (default):** run once after the quiet period. Delay = \`wait\`.
- **Leading:** run immediately on the first call, then ignore calls until a quiet period has passed. Good for buttons ("prevent double submit") where instant feedback matters.
- **Both:** run immediately *and* once more at the end if there were further calls.
- **maxWait:** with a continuous stream (holding a key, dragging) a pure debounce may *never* fire. \`maxWait\` forces a run at least every \`maxWait\` ms. Lodash's \`throttle\` is literally \`debounce(fn, wait, { leading: true, trailing: true, maxWait: wait })\`.`,
    },
    {
      title: "Throttle: run at a steady maximum rate",
      body: `Use throttle when **intermediate states matter** but not every one of them: updating a progress bar while scrolling, sending cursor positions in a collaborative editor, infinite-scroll checks, analytics for scroll depth. A throttled handler keeps the UI feeling live during the burst, whereas a debounced one would show nothing until the user stops.

Always include a trailing call if the final position matters (otherwise the last scroll position may never be processed).`,
    },
    {
      title: "requestAnimationFrame throttling for visual updates",
      body: `For anything that changes what is painted (moving an element with the pointer, parallax, sticky header shadows), throttle to **one update per frame** with \`requestAnimationFrame\`. It adapts to 60, 120 or 144 Hz displays, pauses in background tabs and runs right before style and layout, so reads and writes happen at the cheapest moment. Combine it with **passive listeners** (\`{ passive: true }\`) for \`scroll\`, \`touchstart\` and \`wheel\`, which tell the browser you will not call \`preventDefault()\` so scrolling is never blocked by your JavaScript.`,
      code: {
        language: "javascript",
        code: `function rafThrottle(fn) {
  let frame = 0;
  let lastArgs;
  const throttled = (...args) => {
    lastArgs = args;
    if (frame) return;                       // an update is already scheduled
    frame = requestAnimationFrame(() => {
      frame = 0;
      fn(...lastArgs);
    });
  };
  throttled.cancel = () => cancelAnimationFrame(frame);
  return throttled;
}

window.addEventListener("pointermove", rafThrottle((e) => {
  cursor.style.transform = \`translate(\${e.clientX}px, \${e.clientY}px)\`;
}), { passive: true });`,
      },
    },
    {
      title: "Cancel, flush and cleanup",
      body: `Production wrappers expose \`cancel()\` (drop the pending call, e.g. when a component unmounts or the form is reset) and \`flush()\` (run the pending call *now*, e.g. save the draft immediately on \`pagehide\` instead of losing it). Forgetting to cancel on unmount is a classic leak and bug source: the timer fires later and touches state or DOM that no longer exists.

Debouncing does **not** solve out-of-order responses. A debounced search can still have two requests in flight; combine it with \`AbortController\` (Module 12) to cancel the previous request.`,
    },
  ],

  syntax: {
    body: "A full-featured debounce with leading/trailing edges, maxWait, cancel and flush, the same contract as lodash's:",
    code: {
      language: "javascript",
      code: `function debounce(fn, wait, { leading = false, trailing = true, maxWait } = {}) {
  let timer = null, lastArgs, lastThis, lastCall = 0, lastInvoke = 0, result;

  const invoke = (time) => {
    lastInvoke = time;
    const args = lastArgs, ctx = lastThis;
    lastArgs = lastThis = undefined;
    result = fn.apply(ctx, args);
    return result;
  };
  const remaining = (time) => {
    const sinceCall = time - lastCall;
    const left = wait - sinceCall;
    return maxWait === undefined ? left : Math.min(left, maxWait - (time - lastInvoke));
  };
  const shouldInvoke = (time) =>
    lastCall === 0 || time - lastCall >= wait || (maxWait !== undefined && time - lastInvoke >= maxWait);

  const timerExpired = () => {
    const time = Date.now();
    if (shouldInvoke(time)) {
      timer = null;
      if (trailing && lastArgs) invoke(time);
      lastArgs = lastThis = undefined;
      return;
    }
    timer = setTimeout(timerExpired, remaining(time));
  };

  function debounced(...args) {
    const time = Date.now();
    const isInvoking = shouldInvoke(time);
    lastArgs = args; lastThis = this; lastCall = time;
    if (isInvoking && timer === null) {
      lastInvoke = time;
      timer = setTimeout(timerExpired, wait);
      return leading ? invoke(time) : result;
    }
    if (timer === null) timer = setTimeout(timerExpired, wait);
    return result;
  }
  debounced.cancel = () => { clearTimeout(timer); timer = null; lastArgs = lastThis = undefined; lastCall = lastInvoke = 0; };
  debounced.flush = () => (timer !== null && lastArgs ? (clearTimeout(timer), timer = null, invoke(Date.now())) : result);
  return debounced;
}`,
    },
  },

  examples: [
    {
      id: "dt-counting",
      title: "Counting calls: raw vs debounced vs throttled",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A tiny fake clock so the timeline is deterministic.
function createClock() {
  let now = 0;
  const timers = [];
  return {
    now: () => now,
    setTimeout(fn, ms) { const t = { at: now + ms, fn, live: true }; timers.push(t); return t; },
    clearTimeout(t) { if (t) t.live = false; },
    advance(ms) {
      const end = now + ms;
      for (;;) {
        const due = timers.filter((t) => t.live && t.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!due) break;
        now = due.at; due.live = false; due.fn();
      }
      now = end;
    },
  };
}

function debounce(fn, wait, clock) {
  let timer;
  return (...args) => {
    clock.clearTimeout(timer);
    timer = clock.setTimeout(() => fn(...args), wait);
  };
}

function throttle(fn, wait, clock) {
  let last = -Infinity;
  return (...args) => {
    if (clock.now() - last >= wait) { last = clock.now(); fn(...args); }
  };
}

const clock = createClock();
const calls = { raw: [], debounced: [], throttled: [] };
const onRaw = (t) => calls.raw.push(t);
const onDebounced = debounce((t) => calls.debounced.push(t), 100, clock);
const onThrottled = throttle((t) => calls.throttled.push(t), 100, clock);

// A burst: one event every 20 ms for 300 ms.
for (let t = 0; t <= 300; t += 20) {
  clock.advance(t - clock.now());
  onRaw(t); onDebounced(t); onThrottled(t);
}
clock.advance(500);

console.log("raw:", calls.raw.length);
console.log("debounced:", calls.debounced);
console.log("throttled:", calls.throttled);`,
      expectedOutput: `raw: 16
debounced: [ 300 ]
throttled: [ 0, 100, 200, 300 ]`,
      explanation: "16 events arrive in 300 ms. The debounced handler runs once, with the last value, 100 ms after the burst ends. The throttled handler runs at most once per 100 ms *during* the burst. Injecting a fake clock makes timing logic testable without real waiting, a technique worth using in your own tests (Vitest and Jest offer `vi.useFakeTimers()`/`jest.useFakeTimers()`).",
    },
    {
      id: "dt-real-timers",
      title: "Debounce with real timers and the latest arguments",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function debounce(fn, wait) {
  let timer;
  const debounced = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
  debounced.cancel = () => clearTimeout(timer);
  return debounced;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const search = debounce((q) => console.log("search:", q), 40);

for (const q of ["j", "ja", "jav", "java"]) {
  search(q);           // typing quickly: each call resets the timer
  await sleep(5);
}
await sleep(80);       // user pauses: one search runs

search("javas");
search.cancel();       // e.g. the component unmounted
await sleep(80);
console.log("done");`,
      expectedOutput: `search: java
done`,
      explanation: "Only the last query of the burst is searched. After `cancel()` the pending call is dropped entirely, which is what you want when the input is cleared or the view is destroyed; otherwise the callback would run against state that no longer exists.",
    },
    {
      id: "dt-throttle-trailing",
      title: "Throttle with a trailing call so the final value is never lost",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function throttle(fn, wait, now) {
  let last = -Infinity, timer = null, pendingArgs = null;
  return function throttled(...args) {
    const t = now();
    const remaining = wait - (t - last);
    if (remaining <= 0) {
      last = t;
      fn(...args);
    } else {
      pendingArgs = args;                     // remember the newest call
      timer ??= setTimeout(() => {
        last = now(); timer = null;
        fn(...pendingArgs);
      }, remaining);
    }
  };
}

let clock = 0;
const now = () => clock;
const seen = [];
const onScroll = throttle((y) => seen.push(y), 100, now);

// Scroll events at t = 0, 30, 60, 90 with positions 0, 120, 240, 360.
[0, 120, 240, 360].forEach((y, i) => { clock = i * 30; onScroll(y); });
clock = 100;
await new Promise((r) => setTimeout(r, 120)); // let the trailing timer fire
console.log(seen);`,
      expectedOutput: `[ 0, 360 ]`,
      explanation: "The first event runs immediately (leading edge). The next three are inside the window, so only the newest arguments are kept and run once when the window ends. Without the trailing call, a scroll-position indicator would stay stuck at `0` after the user stopped at `360`.",
    },
    {
      id: "dt-search-real-world",
      title: "Real-world: debounced, cancellable search box",
      level: "real-world",
      language: "javascript",
      code: `const input = document.querySelector("#search");
const results = document.querySelector("#results");
let controller = null;

const runSearch = debounce(async (query) => {
  controller?.abort();                               // cancel the previous request
  if (query.trim().length < 2) { results.replaceChildren(); return; }
  controller = new AbortController();
  try {
    const res = await fetch("/api/search?q=" + encodeURIComponent(query), { signal: controller.signal });
    if (!res.ok) throw new Error("HTTP " + res.status);
    render(await res.json());
  } catch (err) {
    if (err.name !== "AbortError") showError(err);
  }
}, 250);

input.addEventListener("input", (e) => runSearch(e.target.value));
input.form.addEventListener("submit", (e) => { e.preventDefault(); runSearch.flush(); });
window.addEventListener("pagehide", () => runSearch.cancel());`,
      explanation: "Debounce removes wasted requests while typing; AbortController removes stale responses when two requests overlap; `flush()` makes pressing Enter search immediately; `cancel()` drops pending work when the page goes away. Typing \"javascript\" at normal speed now sends one or two requests instead of ten, and the results always match the text in the box.",
    },
  ],

  visualization: {
    id: "js-debounce-throttle",
    caption: "Fire a burst of events and compare the three lanes. Notice that the debounced lane fires once after the burst ends (and never during a long burst), while the throttled lane fires at a steady rate. Try a long continuous burst to see why debounce needs `maxWait` for streams.",
  },

  internals: `### Timers are closures plus host timers
A debounced function is a closure holding \`timer\`, \`lastArgs\` and timestamps (see Module 6). \`setTimeout\` registers a task with the host; \`clearTimeout\` removes it. Calling a debounced function 1,000 times creates and clears 1,000 timers, which is cheap (microseconds each) compared with the work it saves.

### Timer clamping and background tabs
Browsers clamp nested timers to at least 4 ms after five levels of nesting and throttle timers in background tabs (to about once per second, and more aggressively for long-hidden tabs). \`requestAnimationFrame\` stops entirely in background tabs. This is usually desirable, but never rely on a debounced callback running "on time" for correctness; use \`flush()\` on \`visibilitychange\`/\`pagehide\` for data that must be saved.

### Why rAF is the right throttle for visuals
Each frame the browser runs: tasks → microtasks → \`requestAnimationFrame\` callbacks → style → layout → paint → composite. A rAF-throttled handler runs exactly once, right before style and layout, so DOM writes are batched into the frame that will display them. A 16 ms \`setTimeout\` throttle drifts relative to the display and can produce two updates in one frame and none in the next (visible jank).

### Passive listeners
For \`touchstart\`, \`touchmove\` and \`wheel\`, the compositor normally has to wait for your listener to finish in case it calls \`preventDefault()\`. \`{ passive: true }\` removes that wait, so scrolling stays smooth even while the main thread is busy. Modern browsers default document-level touch and wheel listeners to passive.`,

  mistakes: [
    {
      title: "Creating a new debounced function on every event",
      explanation: "Each wrapper has its own timer, so wrapping inside the listener debounces nothing: every event schedules its own call. Create the debounced function once and reuse it.",
      wrong: { language: "javascript", code: `input.addEventListener("input", (e) => {\n  debounce(() => search(e.target.value), 300)(); // new timer every time\n});` },
      right: { language: "javascript", code: `const debouncedSearch = debounce(search, 300);\ninput.addEventListener("input", (e) => debouncedSearch(e.target.value));` },
    },
    {
      title: "Debouncing a continuous stream without maxWait",
      explanation: "While the user keeps dragging or scrolling, a plain debounce never fires, so the UI shows nothing until they stop. Use throttle (or debounce with `maxWait`) when intermediate updates matter.",
      wrong: { language: "javascript", code: `window.addEventListener("scroll", debounce(updateProgressBar, 100));` },
      right: { language: "javascript", code: `window.addEventListener("scroll", throttle(updateProgressBar, 100), { passive: true });` },
    },
    {
      title: "Not cancelling on teardown",
      explanation: "A pending timer outlives the component and later updates state or DOM that is gone (in React this shows up as updates on unmounted components or stale data). Call `cancel()` in your cleanup.",
      wrong: { language: "javascript", code: `useEffect(() => {\n  const save = debounce(saveDraft, 1000);\n  editor.on("change", save);\n  return () => editor.off("change", save);\n}, []);` },
      right: { language: "javascript", code: `useEffect(() => {\n  const save = debounce(saveDraft, 1000);\n  editor.on("change", save);\n  return () => { editor.off("change", save); save.flush(); };\n}, []);` },
    },
    {
      title: "Assuming debounce prevents race conditions",
      explanation: "Debounce reduces the number of requests but two can still overlap, and the slower, older one can win. Cancel previous requests with AbortController or ignore stale responses with a request id.",
    },
  ],

  bestPractices: [
    "Debounce when only the final value matters (search, validation, auto-save); throttle when intermediate updates matter (scroll, drag, progress).",
    "Use `requestAnimationFrame` to throttle anything that changes what is painted, and mark scroll/touch/wheel listeners `{ passive: true }`.",
    "Create the wrapper once, outside the event handler, and expose `cancel`/`flush` for cleanup and explicit submits.",
    "Add `maxWait` (or use throttle) for streams that may never pause.",
    "Combine debounced network calls with AbortController so stale responses cannot overwrite fresh ones.",
    "Inject the clock (or use fake timers) to unit-test timing logic deterministically.",
    "Prefer a well-tested implementation (lodash-es `debounce`/`throttle`) for complex option combinations, and import only those functions to keep bundles small.",
  ],

  interview: [
    {
      question: "Explain the difference between debounce and throttle with a concrete example of each.",
      answer: "Debounce delays execution until calls stop for `wait` ms, so a burst produces one call with the latest arguments: ideal for search-as-you-type. Throttle guarantees execution at most once per interval during the burst: ideal for updating a scroll indicator. Over a 1-second scroll with a 100 ms setting, debounce runs once (after the scroll ends) and throttle about ten times.",
      level: "beginner",
    },
    {
      question: "How would you implement throttle in terms of debounce?",
      answer: "Throttle is a debounce with `leading: true`, `trailing: true` and `maxWait` equal to `wait`. The leading option runs the first call immediately, `maxWait` forces a run at least every interval during a continuous stream, and trailing runs the last call after the stream ends. This is exactly how lodash implements `throttle`.",
      level: "advanced",
    },
    {
      question: "Why use requestAnimationFrame instead of a 16 ms throttle for pointer-driven animations?",
      answer: "rAF callbacks run once per actual display frame, just before style and layout, at the display's real refresh rate, and pause in background tabs. A 16 ms timer is not synchronised with the display: on a 120 Hz screen it wastes half the frames, and on any screen it can drift, sometimes producing two updates per frame and sometimes none, which looks like jank.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "dt-ex-debounce-leading",
      title: "Debounce with a leading option",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `debounce(fn, wait, { leading = false } = {}, clock)` where `clock` provides `now()`, `setTimeout(fn, ms)` and `clearTimeout(id)`. With `leading: false` it behaves as a normal trailing debounce (runs once with the latest arguments after `wait` ms of quiet). With `leading: true` it runs immediately on the first call of a burst and **not** at the end; a new burst may start once `wait` ms have passed since the last call. The test helper `simulate(times, wait, opts)` (provided) calls the debounced function at the given times with the time as argument and returns the list of arguments `fn` received.",
      requirements: ["Trailing mode runs once per burst with the latest argument", "Leading mode runs on the first call of each burst only", "A burst ends after `wait` ms without calls"],
      input: `simulate([0, 50, 100, 400], 200, { leading: true })`,
      expectedOutput: `[ 0, 400 ]`,
      starter: `function debounce(fn, wait, { leading = false } = {}, clock) {
  return (...args) => fn(...args);
}

// ---- test helper (keep) ----
function simulate(times, wait, opts) {
  let now = 0; const timers = []; const out = [];
  const clock = {
    now: () => now,
    setTimeout(f, ms) { const t = { at: now + ms, f, live: true }; timers.push(t); return t; },
    clearTimeout(t) { if (t) t.live = false; },
  };
  const run = (until) => {
    for (;;) {
      const due = timers.filter((t) => t.live && t.at <= until).sort((a, b) => a.at - b.at)[0];
      if (!due) break; now = due.at; due.live = false; due.f();
    }
    now = until;
  };
  const d = debounce((x) => out.push(x), wait, opts, clock);
  for (const t of times) { run(t); d(t); }
  run(times[times.length - 1] + wait * 10);
  return out;
}
`,
      hints: [
        "Keep a `timer` in the closure. In both modes, each call clears it and schedules a new timer for `wait` ms.",
        "For leading mode, run `fn` only when no timer is pending (`timer === null`), and have the timer callback just reset `timer = null`.",
        "For trailing mode, store the latest args and call `fn` with them inside the timer callback.",
      ],
      tests: [
        { description: "trailing: one call per burst", call: `simulate([0, 50, 100], 200, {})`, expected: [100] },
        { description: "trailing: two bursts", call: `simulate([0, 50, 400, 450], 200, {})`, expected: [50, 450] },
        { description: "leading: first call of each burst", call: `simulate([0, 50, 100, 400], 200, { leading: true })`, expected: [0, 400] },
        { description: "leading: continuous burst runs once", call: `simulate([0, 150, 300, 450], 200, { leading: true })`, expected: [0] },
        { description: "trailing: single call", call: `simulate([10], 100, {})`, expected: [10], hidden: true },
      ],
      solution: `function debounce(fn, wait, { leading = false } = {}, clock) {
  let timer = null;
  let lastArgs;
  return (...args) => {
    lastArgs = args;
    const shouldRunNow = leading && timer === null;
    clock.clearTimeout(timer);
    timer = clock.setTimeout(() => {
      timer = null;
      if (!leading) fn(...lastArgs);
    }, wait);
    if (shouldRunNow) fn(...args);
  };
}

// ---- test helper (keep) ----
function simulate(times, wait, opts) {
  let now = 0; const timers = []; const out = [];
  const clock = {
    now: () => now,
    setTimeout(f, ms) { const t = { at: now + ms, f, live: true }; timers.push(t); return t; },
    clearTimeout(t) { if (t) t.live = false; },
  };
  const run = (until) => {
    for (;;) {
      const due = timers.filter((t) => t.live && t.at <= until).sort((a, b) => a.at - b.at)[0];
      if (!due) break; now = due.at; due.live = false; due.f();
    }
    now = until;
  };
  const d = debounce((x) => out.push(x), wait, opts, clock);
  for (const t of times) { run(t); d(t); }
  run(times[times.length - 1] + wait * 10);
  return out;
}`,
      explanation: "The pending timer marks \"we are inside a burst\". Every call extends the burst by rescheduling the timer. In leading mode the function runs only when no burst is active, and the timer merely ends the burst; in trailing mode the timer runs the function with the newest arguments. In the continuous case every call arrives before the timer expires, so leading mode runs once.",
    },
    {
      kind: "code",
      id: "dt-ex-throttle-schedule",
      title: "Predict which events a throttle lets through",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `throttledTimes(times, wait)` that receives sorted event timestamps (ms) and returns the timestamps a **leading-edge** throttle would run on: the first event runs, and any later event runs only if at least `wait` ms have passed since the last *run*.",
      requirements: ["Return a new array", "Measure from the last run, not the last event", "Handle an empty array"],
      input: `throttledTimes([0, 30, 60, 90, 120, 250], 100)`,
      expectedOutput: `[ 0, 120, 250 ]`,
      starter: `function throttledTimes(times, wait) {
  return times;
}
`,
      hints: ["Keep `lastRun` starting at `-Infinity`.", "For each `t`, if `t - lastRun >= wait`, push it and set `lastRun = t`."],
      tests: [
        { description: "basic", call: `throttledTimes([0, 30, 60, 90, 120, 250], 100)`, expected: [0, 120, 250] },
        { description: "empty", call: `throttledTimes([], 100)`, expected: [] },
        { description: "exact boundary runs", call: `throttledTimes([0, 100, 199, 200], 100)`, expected: [0, 100, 200] },
        { description: "sparse events all run", call: `throttledTimes([5, 500, 1000], 100)`, expected: [5, 500, 1000], hidden: true },
      ],
      solution: `function throttledTimes(times, wait) {
  const runs = [];
  let lastRun = -Infinity;
  for (const t of times) {
    if (t - lastRun >= wait) {
      runs.push(t);
      lastRun = t;
    }
  }
  return runs;
}`,
      explanation: "A throttle is a gate keyed on the time of the last execution. Measuring from the last *event* instead would turn it into a debounce-like gate that can starve during continuous streams (90 → 120 is only 30 ms apart, but 120 is 120 ms after the last run at 0, so it passes).",
    },
  ],

  quiz: [
    {
      id: "dt-q-choose-search",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A search box calls an API with the current input. Which technique fits best?",
      options: ["Throttle to 1 call per second", "Debounce by ~250 ms", "requestAnimationFrame", "No rate limiting; the API is fast"],
      answer: 1,
      explanation: "Only the final query matters, so wait for the user to pause. Throttling would still send requests for partial words.",
    },
    {
      id: "dt-q-choose-scroll",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A reading-progress bar at the top of an article must update smoothly as the user scrolls. Which technique fits best?",
      options: ["Debounce by 200 ms", "requestAnimationFrame-throttled handler on a passive scroll listener", "setInterval every 1 ms", "Debounce with leading: true"],
      answer: 1,
      explanation: "A visual update should happen at most once per frame, right before rendering. A debounce would not update until scrolling stops.",
      optionNotes: ["The bar would freeze while scrolling and jump at the end.", null, "Wasteful and not synchronised with frames; browsers clamp it anyway.", "Updates once at the start of the scroll, then nothing until a pause."],
    },
    {
      id: "dt-q-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A trailing debounce with `wait = 100` receives calls at t = 0, 50, 120 and 300 (each with its time as argument). When and with what does it run?",
      options: ["t=220 with 120, and t=400 with 300", "t=100 with 0, t=220 with 120, t=400 with 300", "Once at t=400 with 300", "t=150 with 50 and t=400 with 300"],
      answer: 0,
      explanation: "0 and 50 and 120 are each less than 100 ms apart, so they form one burst ending 100 ms after 120. The call at 300 starts a new burst that fires at 400.",
    },
    {
      id: "dt-q-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does this never reduce the number of `save` calls?",
      code: { language: "javascript", code: `editor.addEventListener("input", () => {\n  const debouncedSave = debounce(save, 500);\n  debouncedSave();\n});` },
      options: ["`debounce` must be awaited", "A new debounced function, with its own timer, is created on every event", "`input` events cannot be debounced", "500 ms is too long"],
      answer: 1,
      explanation: "The timer lives in the closure of each wrapper. Creating the wrapper per event means no call ever cancels another. Create it once outside the listener.",
    },
    {
      id: "dt-q-maxwait",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "A debounce with `leading: true`, `trailing: true` and `maxWait` equal to `wait` behaves like a throttle.",
      answer: true,
      explanation: "maxWait forces a run every `wait` ms during a continuous stream, leading runs the first call and trailing the last: that is throttle's contract (and lodash's implementation).",
    },
    {
      id: "dt-q-passive",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete: `window.addEventListener(\"touchmove\", onMove, { ____: true })` tells the browser the listener will never call `preventDefault()`, so scrolling is not blocked.",
      accepted: ["passive"],
      explanation: "Passive listeners let the compositor scroll immediately without waiting for JavaScript.",
    },
  ],

  recap: [
    "Debounce runs once after a burst ends (latest arguments); throttle runs at most once per interval during the burst.",
    "Leading/trailing edges and `maxWait` tune the behaviour; throttle = debounce with `maxWait = wait`.",
    "Use requestAnimationFrame for visual updates and passive listeners for scroll, touch and wheel.",
    "Create wrappers once, and `cancel`/`flush` them on teardown and explicit submits.",
    "Rate limiting does not fix races: pair network calls with AbortController.",
  ],

  flashcards: [
    { id: "dt-fc-debounce", kind: "definition", front: "Debounce", back: "Delay a function until calls have stopped for `wait` ms; a burst produces one call with the latest arguments." },
    { id: "dt-fc-throttle", kind: "definition", front: "Throttle", back: "Run a function at most once per `wait` ms while calls keep coming (usually with leading and trailing calls)." },
    { id: "dt-fc-maxwait", kind: "concept", front: "Why does debounce need `maxWait` for continuous streams?", back: "Without it, a stream that never pauses never triggers the trailing call, so the UI never updates." },
    { id: "dt-fc-raf", kind: "concept", front: "Best way to throttle a DOM-writing pointermove handler?", back: "requestAnimationFrame: one update per frame, just before style and layout, paused in background tabs." },
    { id: "dt-fc-new-wrapper", kind: "mistake", front: "Debounced function created inside the event listener", back: "Each event gets its own timer, so nothing is debounced. Create the wrapper once." },
  ],

  references: [
    { label: "MDN: Debounce (glossary)", url: "https://developer.mozilla.org/en-US/docs/Glossary/Debounce" },
    { label: "MDN: Throttle (glossary)", url: "https://developer.mozilla.org/en-US/docs/Glossary/Throttle" },
    { label: "MDN: Window.requestAnimationFrame()", url: "https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame" },
    { label: "MDN: addEventListener() passive option", url: "https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener#passive" },
    { label: "web.dev: Interaction to Next Paint (INP)", url: "https://web.dev/articles/inp" },
  ],
};

export default debouncingAndThrottling;
