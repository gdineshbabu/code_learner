import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: LLM API fundamentals                                             */
/* -------------------------------------------------------------------------- */

const llmApiFundamentals: Lesson = {
  slug: "llm-api-fundamentals",
  title: "LLM API Fundamentals: Requests, Responses, Errors, Retries and Cost",
  level: "intermediate",
  minutes: 40,
  summary: "Learn the shared shape of hosted LLM APIs (Anthropic Messages, OpenAI Responses and Chat Completions), how to read responses and stop reasons, and how to handle rate limits, retries, timeouts and token costs.",
  objectives: [
    "Describe the request and response shapes of the Anthropic Messages API and OpenAI's Responses and Chat Completions APIs",
    "Read stop reasons and usage fields and act on them correctly",
    "Implement retries with exponential backoff and jitter for retryable errors only",
    "Account for token usage and estimate cost per request and per feature",
    "Choose a model by measuring quality, latency and cost rather than by name",
  ],
  keyConcepts: ["HTTP JSON API", "API key authentication", "SDK", "Content blocks", "Stop reason", "Token usage", "Rate limits (429)", "Exponential backoff with jitter", "Timeouts", "Cost accounting", "Model selection"],

  what: `Hosted LLMs are used through **HTTP APIs**. Your code sends a JSON request describing the model, the instructions, the conversation and generation settings; the provider runs the model on its hardware and returns JSON with the generated content, **why** generation stopped, and how many **tokens** were used.

The main providers' APIs look different on the surface but share the same core:

- **Anthropic Messages API** (\`POST /v1/messages\`): \`model\`, \`max_tokens\`, optional \`system\`, and \`messages\`. The response has a \`content\` array of typed blocks, a \`stop_reason\` and \`usage\`.
- **OpenAI Responses API** (\`POST /v1/responses\`): \`model\`, \`instructions\`, \`input\`; the response has an \`output\` array of items, \`status\` and \`usage\`. It can chain turns server-side with \`previous_response_id\`.
- **OpenAI Chat Completions API** (\`POST /v1/chat/completions\`): the older, widely copied format with \`messages\` in and \`choices[0].message\` plus \`finish_reason\` out. Many other providers and local servers expose a Chat-Completions-compatible endpoint.

Official **SDKs** (TypeScript, Python and others) wrap these endpoints, add types, retries and streaming helpers.`,

  why: `Calling an LLM looks like one line of code, but production traffic exposes everything a demo hides:

- **Rate limits and overload.** Providers limit requests and tokens per minute and return \`429\` (or overload errors such as \`529\`/\`503\`) under load. Without retries, a traffic spike becomes user-facing errors; with naive retries, it becomes a retry storm.
- **Truncation.** If \`max_tokens\` is too small, output stops mid-sentence with a stop reason of \`max_tokens\` / \`length\`. Code that ignores the stop reason ships truncated JSON.
- **Cost.** You pay per input and output token. A chatbot that resends a long history, or an agent that loops, can cost far more than expected without per-request accounting.
- **Latency.** Long outputs take seconds; timeouts and streaming (next lesson) must be designed in.
- **Portability.** Models change frequently. Code that isolates provider shapes behind an adapter can switch models or providers without a rewrite.`,

  how: `A request/response cycle works like this:

1. **Authenticate.** Send an API key from an environment variable or secret manager (never from client-side code). Anthropic uses an \`x-api-key\` header plus an \`anthropic-version\` header; OpenAI uses \`Authorization: Bearer …\`. SDKs read the key from the environment by default.
2. **Build the request.** Choose a model, set the output limit (\`max_tokens\` / \`max_output_tokens\`), add instructions and messages, optionally tools and output-format settings.
3. **Provider side.** The request is tokenised, queued, run through the model (prefill of the input, then token-by-token decoding), and the output is detokenised.
4. **Read the response.** Collect text from the content blocks / output items. Check the **stop reason** before trusting the content. Record **usage** (input, output and cached tokens).
5. **Handle failure.** Retry transient errors (429, 500, 502, 503, 504, 529, network timeouts) with exponential backoff and jitter, honouring any \`retry-after\` header. Do not retry client errors such as 400 (invalid request), 401 (bad key) or 403.

| Concept | Anthropic Messages | OpenAI Chat Completions | OpenAI Responses |
|---|---|---|---|
| Output text | \`content[]\` blocks with \`type: "text"\` | \`choices[0].message.content\` | \`output[]\` message items (SDK helper \`output_text\`) |
| Why it stopped | \`stop_reason\`: \`end_turn\`, \`max_tokens\`, \`stop_sequence\`, \`tool_use\`, … | \`finish_reason\`: \`stop\`, \`length\`, \`tool_calls\`, \`content_filter\` | \`status\` (\`completed\`, \`incomplete\` with a reason) |
| Token usage | \`usage.input_tokens\`, \`usage.output_tokens\` (+ cache fields) | \`usage.prompt_tokens\`, \`usage.completion_tokens\` | \`usage.input_tokens\`, \`usage.output_tokens\` |`,

  subtopics: [
    {
      title: "Anthropic Messages API: request and response shape",
      body: `A minimal request has \`model\`, \`max_tokens\` (required: the hard cap on generated tokens) and \`messages\`. The response's \`content\` is an **array of blocks**, because a single reply can contain text, tool calls (\`tool_use\`), and on models with thinking enabled, \`thinking\` blocks. Always iterate and narrow by \`type\` rather than reading \`content[0].text\`.

Common \`stop_reason\` values: \`end_turn\` (finished naturally), \`max_tokens\` (hit the cap: output is truncated), \`stop_sequence\` (one of your stop strings appeared), \`tool_use\` (the model wants you to run a tool, module 7), and on newer models \`pause_turn\` and \`refusal\`. Model identifiers and per-model features change frequently; query the provider's models endpoint or docs rather than hard-coding assumptions.`,
      code: {
        language: "json",
        code: `{
  "id": "msg_01XYZ",
  "type": "message",
  "role": "assistant",
  "model": "<model-id>",
  "content": [
    { "type": "text", "text": "A DNS resolver translates domain names into IP addresses." }
  ],
  "stop_reason": "end_turn",
  "stop_sequence": null,
  "usage": {
    "input_tokens": 21,
    "output_tokens": 14,
    "cache_creation_input_tokens": 0,
    "cache_read_input_tokens": 0
  }
}`,
      },
    },
    {
      title: "OpenAI API concepts: Responses and Chat Completions",
      body: `OpenAI offers two text-generation APIs:

- **Chat Completions** takes \`messages\` (roles \`system\`/\`developer\`, \`user\`, \`assistant\`, \`tool\`) and returns \`choices\`, normally one, each with a \`message\` and a \`finish_reason\`. Its format became a de facto standard, so many other providers and local inference servers accept "OpenAI-compatible" Chat Completions requests.
- **Responses** is the newer, more general API. You send \`input\` (a string or a list of items) plus optional \`instructions\`; the response's \`output\` is a list of **items** (messages, function calls, reasoning items, built-in tool calls). It supports server-side conversation state via \`previous_response_id\` and built-in tools.

Conceptually both are the same as Anthropic's API: instructions + conversation in, content + stop information + usage out. Writing a thin adapter that normalises \`{ text, stopReason, usage }\` from each shape keeps the rest of your application provider-neutral.`,
      code: {
        language: "python",
        code: `from openai import OpenAI

client = OpenAI()  # reads OPENAI_API_KEY from the environment

# Responses API
resp = client.responses.create(
    model="<model-id>",
    instructions="You are a concise assistant.",
    input="Explain DNS in one sentence.",
)
print(resp.output_text)        # SDK convenience: concatenated text output
print(resp.usage.input_tokens, resp.usage.output_tokens)

# Chat Completions API
chat = client.chat.completions.create(
    model="<model-id>",
    messages=[
        {"role": "developer", "content": "You are a concise assistant."},
        {"role": "user", "content": "Explain DNS in one sentence."},
    ],
)
print(chat.choices[0].message.content, chat.choices[0].finish_reason)`,
      },
    },
    {
      title: "Authentication and keys",
      body: `API keys identify your organisation and are billed against it. Rules that prevent the most common incidents:

- Load keys from environment variables or a secret manager; SDKs read \`ANTHROPIC_API_KEY\` / \`OPENAI_API_KEY\` automatically.
- **Never ship a key to the browser or a mobile app.** Anyone can extract it. Call the LLM from your backend and expose your own authenticated endpoint.
- Use separate keys per environment and service so you can rotate one without an outage, and set spend limits where the provider supports them.
- Do not log full request headers.`,
    },
    {
      title: "Rate limits, retries, backoff and timeouts",
      body: `Providers enforce limits such as requests per minute and input/output tokens per minute, and return **429** when exceeded. Under heavy load they may return overload or 5xx errors. The standard client strategy:

1. Retry only **retryable** errors: 408, 409 (where documented), 429, 5xx, provider overload codes (e.g. 529) and network failures.
2. Wait with **exponential backoff**: \`base × 2^attempt\`, capped at a maximum.
3. Add **jitter** (randomise the wait) so thousands of clients that failed together do not retry in lockstep.
4. Honour the \`retry-after\` header when present.
5. Cap the number of attempts and the total time; surface a clear error afterwards.

Official SDKs already retry a few times with backoff by default (configurable via options such as \`maxRetries\`/\`max_retries\`) and have generous default timeouts. Know those defaults so you do not stack your own retry loop on top and multiply attempts. Long non-streaming requests can hit HTTP timeouts; stream long generations instead.`,
    },
    {
      title: "Token usage, cost accounting and model selection",
      body: `Cost is roughly \`input_tokens × input_price + output_tokens × output_price\`, with prices quoted per million tokens and different for every model. Output tokens are typically several times more expensive than input tokens; cached input is usually much cheaper; batch APIs are often discounted. Prices change, so keep them in configuration, not in code.

Record \`usage\` from **every** response, tagged by feature, user and model. That lets you answer "what does one support conversation cost?" and catch runaway loops early.

**Model selection** is an engineering decision: larger models are usually more capable but slower and more expensive; smaller ones are cheaper and faster. Pick by running your evaluation set (module 10) on candidate models and comparing quality, latency and cost per *completed task*, not per request. Model names and line-ups change frequently, so keep the model ID in configuration.`,
    },
  ],

  syntax: {
    body: "A non-streaming request with the official Anthropic TypeScript SDK (non-runnable here: it needs network access and a key). The SDK reads the key from the environment and retries transient errors by default.",
    code: {
      language: "typescript",
      code: `import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic(); // reads ANTHROPIC_API_KEY

const response = await client.messages.create({
  model: process.env.LLM_MODEL!, // keep model IDs in config: they change often
  max_tokens: 1024,
  system: "You are a concise assistant.",
  messages: [{ role: "user", content: "Explain DNS in one sentence." }],
});

if (response.stop_reason === "max_tokens") {
  console.warn("Output was truncated");
}
for (const block of response.content) {
  if (block.type === "text") console.log(block.text);
}
console.log(response.usage.input_tokens, response.usage.output_tokens);
// Errors: catch typed classes, e.g. Anthropic.RateLimitError (429 after SDK retries)`,
    },
  },

  examples: [
    {
      id: "api-read-response",
      title: "Reading content blocks and the stop reason",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// A response in the Anthropic Messages API shape (as returned by the API).
const response = {
  id: "msg_01",
  type: "message",
  role: "assistant",
  content: [
    { type: "text", text: "Step 1: open Settings." },
    { type: "text", text: " Step 2: click Rotate key" },
  ],
  stop_reason: "max_tokens",
  usage: { input_tokens: 42, output_tokens: 16 },
};

function readResponse(res) {
  const text = res.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
  return { text: text, truncated: res.stop_reason === "max_tokens", usage: res.usage };
}

const result = readResponse(response);
console.log(result.text);
console.log("truncated:", result.truncated);
console.log(result.usage);`,
      expectedOutput: `Step 1: open Settings. Step 2: click Rotate key
truncated: true
{ input_tokens: 42, output_tokens: 16 }`,
      explanation: "Content is an array of typed blocks, so the robust approach is to filter by `type` and join. The stop reason tells you the answer was cut off by `max_tokens`: showing it as complete, or parsing it as JSON, would be a bug. Raise the limit, continue the generation, or tell the user.",
    },
    {
      id: "api-normalise",
      title: "Normalising three response shapes",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const anthropic = {
  content: [{ type: "text", text: "Paris" }],
  stop_reason: "end_turn",
  usage: { input_tokens: 12, output_tokens: 2 },
};
const chatCompletions = {
  choices: [{ index: 0, message: { role: "assistant", content: "Paris" }, finish_reason: "stop" }],
  usage: { prompt_tokens: 14, completion_tokens: 2, total_tokens: 16 },
};
const responsesApi = {
  status: "completed",
  output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: "Paris" }] }],
  usage: { input_tokens: 13, output_tokens: 2, total_tokens: 15 },
};

function normalise(provider, r) {
  if (provider === "anthropic") {
    const text = r.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    return { text, done: r.stop_reason === "end_turn", inTok: r.usage.input_tokens, outTok: r.usage.output_tokens };
  }
  if (provider === "chat") {
    const c = r.choices[0];
    return { text: c.message.content, done: c.finish_reason === "stop", inTok: r.usage.prompt_tokens, outTok: r.usage.completion_tokens };
  }
  const text = r.output
    .filter((item) => item.type === "message")
    .flatMap((item) => item.content)
    .filter((part) => part.type === "output_text")
    .map((part) => part.text)
    .join("");
  return { text, done: r.status === "completed", inTok: r.usage.input_tokens, outTok: r.usage.output_tokens };
}

console.log(normalise("anthropic", anthropic));
console.log(normalise("chat", chatCompletions));
console.log(normalise("responses", responsesApi));`,
      expectedOutput: `{ text: 'Paris', done: true, inTok: 12, outTok: 2 }
{ text: 'Paris', done: true, inTok: 14, outTok: 2 }
{ text: 'Paris', done: true, inTok: 13, outTok: 2 }`,
      explanation: "The three APIs report the same facts under different names. A tiny adapter layer gives the rest of the application one shape, which makes switching models or providers a configuration change. Token counts differ slightly because each provider's tokenizer and chat template differ.",
    },
    {
      id: "api-retry",
      title: "Retry with exponential backoff and jitter",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const RETRYABLE = new Set([408, 429, 500, 502, 503, 504, 529]);

async function withRetry(call, opts) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await call();
    } catch (err) {
      const retryable = RETRYABLE.has(err.status);
      if (!retryable || attempt >= opts.maxRetries) throw err;
      const exp = Math.min(opts.maxMs, opts.baseMs * 2 ** attempt);
      // "Full jitter": wait a random time between 0 and the exponential cap.
      const delay = err.retryAfterMs ?? Math.round(exp * opts.random());
      opts.log("attempt " + (attempt + 1) + " failed with " + err.status + ", waiting " + delay + "ms");
      await opts.sleep(delay);
    }
  }
}

// Fake client: fails with 429, then 529, then succeeds.
function makeFlakyClient(statuses) {
  let calls = 0;
  return async () => {
    const status = statuses[calls++];
    if (status) {
      const err = new Error("HTTP " + status);
      err.status = status;
      throw err;
    }
    return "ok after " + calls + " calls";
  };
}

const opts = {
  maxRetries: 4, baseMs: 500, maxMs: 8000,
  random: () => 0.5,          // deterministic for the demo; use Math.random in production
  sleep: async () => {},       // do not actually wait in the demo
  log: console.log,
};

console.log(await withRetry(makeFlakyClient([429, 529]), opts));

try {
  await withRetry(makeFlakyClient([400]), opts);
} catch (err) {
  console.log("not retried:", err.message);
}`,
      expectedOutput: `attempt 1 failed with 429, waiting 250ms
attempt 2 failed with 529, waiting 500ms
ok after 3 calls
not retried: HTTP 400`,
      explanation: "Transient errors are retried with growing waits; a 400 means the request itself is wrong, so retrying would just fail again (and cost money). Injecting `random` and `sleep` makes the logic testable. Remember that official SDKs already retry by default: add your own loop only around operations the SDK does not retry, or configure the SDK instead.",
    },
    {
      id: "api-cost",
      title: "Real-world: per-feature usage and cost accounting",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// ILLUSTRATIVE prices in USD per million tokens. Real prices differ per model
// and change over time: load them from configuration.
const PRICES = {
  "large-model": { input: 5, output: 25, cachedInput: 0.5 },
  "small-model": { input: 1, output: 5, cachedInput: 0.1 },
};

function costOf(model, usage) {
  const p = PRICES[model];
  const cached = usage.cache_read_input_tokens || 0;
  return (
    (usage.input_tokens * p.input + cached * p.cachedInput + usage.output_tokens * p.output) / 1_000_000
  );
}

const ledger = new Map();
function record(feature, model, usage) {
  const entry = ledger.get(feature) || { requests: 0, cost: 0 };
  entry.requests += 1;
  entry.cost += costOf(model, usage);
  ledger.set(feature, entry);
}

record("support-chat", "large-model", { input_tokens: 2000, output_tokens: 400, cache_read_input_tokens: 6000 });
record("support-chat", "large-model", { input_tokens: 2500, output_tokens: 600, cache_read_input_tokens: 6000 });
record("ticket-tagging", "small-model", { input_tokens: 800, output_tokens: 5 });

for (const [feature, e] of ledger) {
  console.log(feature + ": " + e.requests + " requests, $" + e.cost.toFixed(4) + ", $" + (e.cost / e.requests).toFixed(4) + "/request");
}`,
      expectedOutput: `support-chat: 2 requests, $0.0535, $0.0267/request
ticket-tagging: 1 requests, $0.0008, $0.0008/request`,
      explanation: "Tagging usage by feature turns a single monthly bill into actionable numbers: the chat feature costs about 30 times more per request than tagging, mostly because of output tokens. Cached input tokens are billed at a fraction of the normal input price, which is why caching long system prompts pays off.",
    },
  ],

  internals: `### What happens between your request and the response

1. **Gateway.** The provider authenticates the key, checks rate limits for your organisation (requests and tokens per minute) and may reject immediately with 429.
2. **Tokenisation and templating.** System prompt, tools and messages are serialised with the model's chat template and tokenised. This is why reported input tokens exceed the visible text: role markers and tool definitions count too.
3. **Scheduling.** Requests are batched with others onto accelerators. Under load, queues grow and you see higher latency or overload errors.
4. **Prefill.** All input tokens are processed in parallel to build the KV cache (module 3). Cost and time scale with input length; a cached prefix skips part of this.
5. **Decode.** Output tokens are generated one at a time, each requiring a forward pass. This is why output tokens cost more and why long answers take longer: latency ≈ time-to-first-token + output_tokens × per-token time.
6. **Stop.** Generation ends at an end-of-turn token, a stop sequence, a tool call, or \`max_tokens\`; the reason is reported back.

### Why jitter matters

If 10,000 clients hit a rate limit at the same instant and all retry after exactly 1s, 2s, 4s…, they collide again at every step (a *thundering herd*). Randomising each wait spreads retries over the interval so the provider's capacity is used smoothly.

> [!NOTE]
> Request fields, stop-reason values and model capabilities evolve. Prefer SDK types and the provider's API reference over memorised shapes, and pin SDK versions so upgrades are deliberate.`,

  mistakes: [
    {
      title: "Ignoring the stop reason",
      explanation: "A response with `stop_reason: \"max_tokens\"` (or `finish_reason: \"length\"`) is truncated. Treating it as complete produces cut-off answers and invalid JSON.",
      wrong: { language: "javascript", code: `const data = JSON.parse(response.content[0].text);` },
      right: { language: "javascript", code: `if (response.stop_reason === "max_tokens") throw new Error("Truncated output");
const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
const data = JSON.parse(text);` },
    },
    {
      title: "Retrying every error, immediately",
      explanation: "Retrying 400/401 errors never succeeds, and retrying 429s without delay worsens the overload. Retry only transient errors, with capped exponential backoff and jitter, and respect `retry-after`.",
      wrong: { language: "javascript", code: `while (true) {
  try { return await callModel(); } catch { /* try again right away */ }
}` },
      right: { language: "javascript", code: `return withRetry(callModel, { maxRetries: 4, baseMs: 500, maxMs: 8000, random: Math.random, sleep });` },
    },
    {
      title: "Calling the API from the browser with a secret key",
      explanation: "Keys embedded in front-end bundles are public. Proxy through your backend, which authenticates the user, enforces quotas and holds the key.",
    },
    {
      title: "Hard-coding model names and prices",
      explanation: "Model IDs and prices change frequently. Hard-coded values silently go stale; keep them in configuration and re-evaluate when updating.",
    },
  ],

  bestPractices: [
    "Call LLM APIs only from the backend, with keys from a secret store and separate keys per environment.",
    "Always check the stop reason before using content; handle truncation and refusals explicitly.",
    "Use the SDK's built-in retries and timeouts, tuned deliberately; add jitter and respect `retry-after` in any custom retry logic.",
    "Record usage from every response, tagged by feature, model and user, and alert on unusual spend.",
    "Keep model IDs and prices in configuration and choose models by running your evaluation set.",
    "Normalise provider responses behind an adapter so switching providers or models is cheap.",
    "Set a sensible `max_tokens` for each use case: low for classification, high (with streaming) for long generation.",
  ],

  interview: [
    {
      question: "How would you handle rate limiting when calling an LLM API at scale?",
      answer: "Client side: retry 429/5xx/overload errors with capped exponential backoff plus jitter, honour `retry-after`, and cap attempts. System side: put requests through a queue with concurrency limits sized to the token-per-minute quota, prioritise interactive traffic over batch work, use batch APIs for offline jobs, cache repeated prompts and results, and monitor usage against limits. Non-retryable errors like 400 should fail fast.",
      level: "intermediate",
    },
    {
      question: "Why are output tokens usually more expensive and slower than input tokens?",
      answer: "Input tokens are processed in parallel in a single prefill pass, which uses accelerators efficiently. Output tokens are generated sequentially, one forward pass each, reading the growing KV cache; that is memory-bandwidth bound and cannot be parallelised within a sequence. More compute time per token means higher price and latency.",
      level: "advanced",
    },
    {
      question: "What does `stop_reason: \"max_tokens\"` mean and how should an application react?",
      answer: "Generation hit the `max_tokens` cap, so the output is incomplete. Depending on the use case: raise the limit (and stream long outputs), ask the model to continue by sending the partial answer back, shorten the requested output, or report an error. Structured data from a truncated response must never be parsed as if complete.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "api-ex-extract",
      title: "Extract text and detect truncation",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `extractText(response)` for an Anthropic-style response. Return `{ text, complete }` where `text` is the concatenation of all blocks with `type === \"text\"` (other block types are skipped) and `complete` is `true` only when `stop_reason` is `\"end_turn\"` or `\"stop_sequence\"`.",
      requirements: ["Skip non-text blocks", "Concatenate text without separators", "Compute `complete` from the stop reason"],
      input: `extractText({ content: [{ type: "text", text: "Hi" }], stop_reason: "end_turn" })`,
      expectedOutput: `{ text: "Hi", complete: true }`,
      starter: `function extractText(response) {
  return { text: response.content[0].text, complete: true };
}
`,
      hints: [
        "Use `filter` on `response.content` to keep only text blocks.",
        "`map(b => b.text).join(\"\")` builds the text.",
        "`[\"end_turn\", \"stop_sequence\"].includes(response.stop_reason)` gives `complete`.",
      ],
      tests: [
        { description: "single text block", call: `extractText({ content: [{ type: "text", text: "Hi" }], stop_reason: "end_turn" })`, expected: { text: "Hi", complete: true } },
        { description: "skips tool_use blocks", call: `extractText({ content: [{ type: "text", text: "Checking. " }, { type: "tool_use", id: "t1", name: "x", input: {} }], stop_reason: "tool_use" })`, expected: { text: "Checking. ", complete: false } },
        { description: "truncated", call: `extractText({ content: [{ type: "text", text: "A" }, { type: "text", text: "B" }], stop_reason: "max_tokens" })`, expected: { text: "AB", complete: false } },
        { description: "empty content", call: `extractText({ content: [], stop_reason: "end_turn" })`, expected: { text: "", complete: true }, hidden: true },
      ],
      solution: `function extractText(response) {
  const text = response.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("");
  const complete = ["end_turn", "stop_sequence"].includes(response.stop_reason);
  return { text, complete };
}`,
      explanation: "Responses can contain several block types and several text blocks, so indexing `content[0]` breaks on tool calls, empty replies and thinking blocks. Treating only natural stops as complete makes truncation and tool requests visible to the caller.",
    },
    {
      kind: "code",
      id: "api-ex-backoff",
      title: "Compute a backoff schedule",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `backoffSchedule(retries, baseMs, maxMs, jitter)` that returns an array of `retries` wait times. Wait `i` (starting at 0) is `min(maxMs, baseMs * 2 ** i)` multiplied by `jitter(i)` and rounded with `Math.round`. `jitter` is a function returning a number in [0, 1]; injecting it keeps the function testable.",
      requirements: ["Return exactly `retries` values", "Cap each exponential value at `maxMs` before applying jitter", "Round each value"],
      input: "backoffSchedule(4, 100, 500, () => 1)",
      expectedOutput: "[100, 200, 400, 500]",
      starter: `function backoffSchedule(retries, baseMs, maxMs, jitter) {
  return [];
}
`,
      hints: [
        "Loop `i` from 0 to `retries - 1`.",
        "Compute `const cap = Math.min(maxMs, baseMs * 2 ** i)`.",
        "Push `Math.round(cap * jitter(i))`.",
      ],
      tests: [
        { description: "no jitter, capped", call: "backoffSchedule(4, 100, 500, () => 1)", expected: [100, 200, 400, 500] },
        { description: "half jitter", call: "backoffSchedule(3, 1000, 10000, () => 0.5)", expected: [500, 1000, 2000] },
        { description: "zero retries", call: "backoffSchedule(0, 100, 1000, () => 1)", expected: [] },
        { description: "jitter receives the index", call: "backoffSchedule(3, 100, 1000, (i) => [0.1, 0.25, 1][i])", expected: [10, 50, 400], hidden: true },
      ],
      solution: `function backoffSchedule(retries, baseMs, maxMs, jitter) {
  const waits = [];
  for (let i = 0; i < retries; i++) {
    const cap = Math.min(maxMs, baseMs * 2 ** i);
    waits.push(Math.round(cap * jitter(i)));
  }
  return waits;
}`,
      explanation: "Exponential growth backs off quickly from an overloaded service, the cap bounds the worst-case wait, and multiplying by a random factor (full jitter) de-synchronises clients that failed at the same moment.",
    },
    {
      kind: "code",
      id: "api-ex-retry",
      title: "Implement a retry wrapper",
      difficulty: "hard",
      language: "javascript",
      prompt: "Write `async function withRetry(fn, { retries, sleep })`. Call `fn()`; if it throws an error whose `status` is 429, 500, 502, 503, 504 or 529, call `await sleep(attempt)` (attempt = 0, 1, 2, …) and try again, up to `retries` retries in total. Rethrow immediately for any other status. If all retries fail, rethrow the last error. Return `fn`'s result on success.",
      requirements: ["Retry only the listed statuses", "Respect the `retries` limit (total calls = retries + 1 at most)", "Await `sleep(attempt)` between attempts", "Rethrow the original error object"],
      input: "withRetry(fnThatFailsTwiceWith429, { retries: 3, sleep: async () => {} })",
      expectedOutput: "The result of the third call",
      starter: `async function withRetry(fn, { retries, sleep }) {
  return fn();
}
`,
      hints: [
        "Use a `for (let attempt = 0; ; attempt++)` loop with `try { return await fn(); } catch (err) { ... }`.",
        "Inside `catch`, decide whether to rethrow: not retryable, or `attempt >= retries`.",
        "Otherwise `await sleep(attempt)` and let the loop continue.",
      ],
      tests: [
        { description: "succeeds after two 429s", call: `(async () => { let n = 0; const r = await withRetry(async () => { n++; if (n < 3) { const e = new Error("rate"); e.status = 429; throw e; } return "ok"; }, { retries: 3, sleep: async () => {} }); return [r, n]; })()`, expected: ["ok", 3] },
        { description: "400 is not retried", call: `(async () => { let n = 0; try { await withRetry(async () => { n++; const e = new Error("bad"); e.status = 400; throw e; }, { retries: 3, sleep: async () => {} }); } catch (e) { return [e.message, n]; } })()`, expected: ["bad", 1] },
        { description: "gives up after retries", call: `(async () => { let n = 0; try { await withRetry(async () => { n++; const e = new Error("busy " + n); e.status = 529; throw e; }, { retries: 2, sleep: async () => {} }); } catch (e) { return [e.message, n]; } })()`, expected: ["busy 3", 3] },
        { description: "sleep gets attempt numbers", call: `(async () => { const seen = []; let n = 0; await withRetry(async () => { n++; if (n < 3) { const e = new Error("x"); e.status = 503; throw e; } return 1; }, { retries: 5, sleep: async (a) => { seen.push(a); } }); return seen; })()`, expected: [0, 1], hidden: true },
      ],
      solution: `async function withRetry(fn, { retries, sleep }) {
  const retryable = new Set([429, 500, 502, 503, 504, 529]);
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (!retryable.has(err.status) || attempt >= retries) throw err;
      await sleep(attempt);
    }
  }
}`,
      explanation: "`return await fn()` inside `try` is essential: without `await`, a rejected promise would escape the `try` block. The loop exits either by returning a result or by rethrowing, either because the error is not transient or because the retry budget is exhausted. Passing `sleep` in lets you plug in real backoff in production and a no-op in tests.",
    },
  ],

  quiz: [
    {
      id: "api-q-max-tokens",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In the Anthropic Messages API, what does `max_tokens` control?",
      options: ["The size of the context window", "The maximum number of tokens the model may generate in this response", "The number of input tokens allowed", "The number of retries"],
      answer: 1,
      optionNotes: ["The context window is a property of the model.", null, "Input size is limited by the context window, not `max_tokens`.", "Retries are a client setting."],
      explanation: "`max_tokens` is the hard cap on output tokens. When reached, generation stops with `stop_reason: \"max_tokens\"`.",
    },
    {
      id: "api-q-retry",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which HTTP responses should a client normally retry with backoff? (Select all that apply)",
      options: ["429 Too Many Requests", "400 Bad Request", "503 Service Unavailable", "401 Unauthorized", "529 Overloaded (provider-specific)"],
      answers: [0, 2, 4],
      optionNotes: [null, "The request is invalid; it will fail again.", null, "The key is wrong or missing; retrying will not fix it.", null],
      explanation: "Rate limits, transient server errors and overload are temporary. Client errors indicate a problem with the request itself.",
    },
    {
      id: "api-q-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this code log?",
      code: { language: "javascript", code: `const res = { content: [{ type: "thinking", thinking: "" }, { type: "text", text: "42" }], stop_reason: "end_turn" };\nconsole.log(res.content[0].text);` },
      options: ["42", "undefined", "\"\"", "TypeError"],
      answer: 1,
      optionNotes: ["The first block is a thinking block, not the text block.", null, "The thinking block has no `text` property at all.", "Reading a missing property returns undefined; it does not throw."],
      explanation: "Responses can contain several block types. Indexing `content[0]` assumes the first block is text; filter by `type` instead.",
    },
    {
      id: "api-q-chat-finish",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In the OpenAI Chat Completions API, the `finish_reason` value that means the output hit the token limit is ____.",
      accepted: ["length", "\"length\""],
      explanation: "`length` is the Chat Completions equivalent of Anthropic's `max_tokens` stop reason.",
    },
    {
      id: "api-q-browser",
      format: "boolean",
      category: "scenario",
      difficulty: "easy",
      prompt: "It is acceptable to embed your LLM provider API key in a React front end if the bundle is minified.",
      answer: false,
      explanation: "Minification does not hide strings. Anyone can extract the key and spend against your account. Call the API from a backend.",
    },
    {
      id: "api-q-cost",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A support bot's cost doubled after adding a long product manual to every request, but answer quality did not change. What is the best first step?",
      options: ["Switch to the most expensive model", "Put the manual in a stable, cacheable prefix (or retrieve only relevant sections) and measure cached-token usage", "Increase `max_tokens`", "Retry requests more aggressively"],
      answer: 1,
      optionNotes: ["That increases cost further.", null, "Output length is not the problem.", "Retries add cost without addressing input size."],
      explanation: "The cost comes from input tokens. Caching a stable prefix makes repeated input much cheaper, and retrieval (module 8) sends only the relevant parts.",
    },
  ],

  recap: [
    "LLM APIs take model + instructions + messages + limits and return content, a stop reason and token usage.",
    "Anthropic Messages: `system`, `messages`, `max_tokens` in; `content` blocks, `stop_reason`, `usage` out.",
    "OpenAI Chat Completions: `messages` in, `choices[0].message` + `finish_reason` out; Responses: `instructions` + `input` in, `output` items out.",
    "Retry only transient errors, with capped exponential backoff, jitter and `retry-after`; SDKs already retry by default.",
    "Record usage per request and feature; output tokens and long inputs dominate cost.",
    "Keep keys server-side, and keep model IDs and prices in configuration because they change frequently.",
  ],

  flashcards: [
    { id: "api-fc-stop", kind: "definition", front: "What does `stop_reason: \"max_tokens\"` mean?", back: "Generation hit the output cap; the content is truncated." },
    { id: "api-fc-jitter", kind: "concept", front: "Why add jitter to exponential backoff?", back: "To spread retries from many clients over time and avoid synchronized retry storms (thundering herd)." },
    { id: "api-fc-shapes", kind: "syntax", front: "Where is the text in a Chat Completions response?", back: "`choices[0].message.content`, with `choices[0].finish_reason` explaining why it stopped." },
    { id: "api-fc-cost", kind: "interview", front: "Why are output tokens priced higher than input tokens?", back: "Input is processed in one parallel prefill pass; each output token needs its own sequential forward pass." },
    { id: "api-fc-key", kind: "mistake", front: "Where should an LLM API key live?", back: "In a backend secret store or environment variable, never in client-side code." },
  ],

  references: [
    { label: "Anthropic: Messages API reference", url: "https://docs.anthropic.com/en/api/messages" },
    { label: "Anthropic: Errors and rate limits", url: "https://docs.anthropic.com/en/api/errors" },
    { label: "OpenAI: Responses API reference", url: "https://platform.openai.com/docs/api-reference/responses" },
    { label: "OpenAI: Chat Completions API reference", url: "https://platform.openai.com/docs/api-reference/chat" },
    { label: "AWS Architecture Blog: Exponential backoff and jitter", url: "https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Streaming responses                                              */
/* -------------------------------------------------------------------------- */

const streamingResponses: Lesson = {
  slug: "streaming-responses",
  title: "Streaming Responses: Server-Sent Events, Deltas and Cancellation",
  level: "intermediate",
  minutes: 40,
  summary: "Stream tokens as they are generated: the SSE wire format, provider event types, a parser that survives arbitrary chunk boundaries, accumulation of deltas, and cancellation.",
  objectives: [
    "Explain why streaming improves perceived latency (time to first token)",
    "Read the Server-Sent Events wire format and split a byte stream into events",
    "Handle Anthropic and OpenAI streaming event types and accumulate deltas",
    "Write a parser that is correct when events are split across network chunks",
    "Cancel a stream with AbortController and handle errors mid-stream",
  ],
  keyConcepts: ["Time to first token (TTFT)", "Server-Sent Events (SSE)", "Event and data fields", "Delta events", "Chunk boundaries", "Accumulator", "Async iteration", "AbortController", "Mid-stream errors"],

  what: `**Streaming** means receiving a model's output incrementally, token by token (or a few tokens at a time), instead of waiting for the complete response. LLM APIs implement it with **Server-Sent Events (SSE)**: a long-lived HTTP response with \`Content-Type: text/event-stream\` whose body is a sequence of small text events.

Each event carries a JSON payload describing a piece of progress: "a message started", "here are the next few characters", "a tool call's JSON grew by these bytes", "the message ended because of X". Your code parses the events and **accumulates** the deltas into the final message, while showing partial text to the user as it arrives.`,

  why: `Generating a long answer can take tens of seconds, because output tokens are produced one at a time. Without streaming, the user stares at a spinner for the whole time. With streaming:

- **Perceived latency drops** to the *time to first token* (TTFT), often well under a second or two.
- **Users can stop** a bad answer early, saving output tokens.
- **Long generations avoid HTTP timeouts**, because data flows continuously (SDKs often require or recommend streaming for very large \`max_tokens\`).
- **Pipelines can start early**: text-to-speech, UI rendering or the next processing step can begin before generation finishes.

The cost is complexity: you must parse a stream correctly, handle errors that arrive *after* an HTTP 200, and reassemble structured data such as tool-call arguments.`,

  how: `The SSE format is line-based UTF-8 text:

- An event is a group of lines terminated by a **blank line** (\`\\n\\n\`).
- \`event: <name>\` sets the event type; \`data: <payload>\` carries the data (multiple \`data:\` lines are joined with newlines); lines starting with \`:\` are comments (often used as keep-alives).
- The network delivers the body in **arbitrary chunks**: one chunk may contain half an event, or three events and a fragment of a fourth. A correct parser buffers text and only emits an event once its terminating blank line arrives.

Provider event sequences:

- **Anthropic Messages** (\`stream: true\`): \`message_start\` → for each content block: \`content_block_start\`, many \`content_block_delta\` (with \`text_delta\` for text or \`input_json_delta\` for tool input), \`content_block_stop\` → \`message_delta\` (final \`stop_reason\` and output usage) → \`message_stop\`. \`ping\` events may appear anywhere, and an \`error\` event (e.g. \`overloaded_error\`) can arrive mid-stream.
- **OpenAI Chat Completions** (\`stream: true\`): unnamed \`data:\` events, each a chunk with \`choices[0].delta\` (\`content\` or partial \`tool_calls\`) and a \`finish_reason\` on the last chunk, followed by the sentinel \`data: [DONE]\`.
- **OpenAI Responses** (\`stream: true\`): typed semantic events such as \`response.created\`, \`response.output_text.delta\` (with a \`delta\` string), \`response.output_text.done\` and \`response.completed\`.`,

  subtopics: [
    {
      title: "Time to first token and why streaming feels faster",
      body: `Total latency for a response is roughly **TTFT + (output tokens × time per output token)**. TTFT includes network time, queueing and the *prefill* pass over the whole input (longer prompts mean higher TTFT). Streaming does not make generation faster, and total tokens and cost are unchanged; it lets the user see progress after TTFT instead of after the last token. For chat interfaces streaming is the default choice; for background jobs that need the complete result (classification, extraction) a non-streaming request is simpler.`,
    },
    {
      title: "The SSE wire format",
      body: `SSE is a W3C/WHATWG standard also used by the browser \`EventSource\` API. LLM APIs, however, are usually called with \`POST\` and auth headers, which \`EventSource\` does not support, so clients read the response body as a stream (\`fetch\` + \`ReadableStream\`) and parse SSE themselves, or let the SDK do it.

\`\`\`text
event: content_block_delta
data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Hello"}}

event: content_block_delta
data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":" world"}}

\`\`\`

Parsing rules worth remembering: split on blank lines, strip one optional space after the colon, join multiple \`data:\` lines with \`\\n\`, ignore comment lines, and keep the unfinished tail of the buffer for the next chunk. Streams may also use \`\\r\\n\` line endings.`,
    },
    {
      title: "Anthropic streaming events",
      body: `A streamed Messages API response reproduces, event by event, the same structure as a non-streamed one:

| Event | Meaning |
|---|---|
| \`message_start\` | Message object with empty \`content\` and initial \`usage\` (input tokens) |
| \`content_block_start\` | A new block at \`index\` begins (\`text\`, \`tool_use\`, \`thinking\`, …) |
| \`content_block_delta\` | Incremental data: \`text_delta\` (\`text\`), \`input_json_delta\` (\`partial_json\`), \`thinking_delta\` |
| \`content_block_stop\` | Block at \`index\` is complete |
| \`message_delta\` | Top-level changes: \`stop_reason\`, cumulative output \`usage\` |
| \`message_stop\` | Stream finished |
| \`ping\` / \`error\` | Keep-alive / error payload (e.g. \`overloaded_error\`) |

Tool-call arguments arrive as **partial JSON strings** that are only valid once the block stops: concatenate \`partial_json\` per block index and parse at \`content_block_stop\`. SDK helpers (\`client.messages.stream(...)\` with \`finalMessage()\`) do this accumulation for you.`,
    },
    {
      title: "OpenAI streaming: Chat Completions chunks and Responses events",
      body: `With Chat Completions, each \`data:\` line contains a \`chat.completion.chunk\` object. The first chunk usually carries \`delta.role\`, later ones \`delta.content\` fragments, tool calls arrive as \`delta.tool_calls\` entries with an \`index\` and argument fragments, and the final chunk has \`finish_reason\`. The stream ends with the literal \`data: [DONE]\`, which is **not JSON**: check for it before calling \`JSON.parse\`. Usage is only included if requested (via \`stream_options: { include_usage: true }\`).

The Responses API emits named, typed events instead (\`response.output_text.delta\`, \`response.function_call_arguments.delta\`, \`response.completed\`, \`error\`), which are easier to dispatch on by \`type\`.`,
    },
    {
      title: "Cancellation and error handling",
      body: `Users close tabs and click "Stop". Pass an \`AbortSignal\` to the request (\`fetch(url, { signal })\` or the SDK's request options) and call \`controller.abort()\`; the connection is closed and the provider stops generating soon after. You are generally billed for tokens produced up to that point.

Errors can arrive **mid-stream**, after a 200 status, as an \`error\` event or a dropped connection. Decide what the UI shows (partial answer + error notice), and do not blindly retry a half-delivered stream without discarding the partial output, or users see duplicated text. For server-to-browser relays (Next.js route handlers, Express), forward the stream and propagate the client's disconnect to the upstream request so you stop paying for tokens nobody will read.`,
    },
  ],

  syntax: {
    body: "Streaming with official SDKs (TypeScript, non-runnable). Both SDKs parse SSE for you and expose typed events; use helpers to get the final assembled message.",
    code: {
      language: "typescript",
      code: `import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";

// Anthropic: event helpers + final message
const anthropic = new Anthropic();
const stream = anthropic.messages.stream({
  model: process.env.ANTHROPIC_MODEL!,
  max_tokens: 4096,
  messages: [{ role: "user", content: "Write a haiku about latency." }],
});
stream.on("text", (delta) => process.stdout.write(delta));
const message = await stream.finalMessage(); // assembled content, stop_reason, usage

// OpenAI Responses: async iteration over typed events
const openai = new OpenAI();
const controller = new AbortController();
const events = await openai.responses.create(
  { model: process.env.OPENAI_MODEL!, input: "Write a haiku about latency.", stream: true },
  { signal: controller.signal },
);
for await (const event of events) {
  if (event.type === "response.output_text.delta") process.stdout.write(event.delta);
  if (event.type === "response.completed") console.log("\\n", event.response.usage);
}`,
    },
  },

  examples: [
    {
      id: "st-parse-sse",
      title: "Parsing a complete SSE body",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function parseSSE(text) {
  const events = [];
  for (const block of text.split("\\n\\n")) {
    if (block.trim() === "") continue;
    let event = "message";
    const data = [];
    for (const line of block.split("\\n")) {
      if (line.startsWith(":")) continue;               // comment / keep-alive
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
    }
    if (data.length) events.push({ event, data: data.join("\\n") });
  }
  return events;
}

const body =
  "event: message_start\\ndata: {\\"type\\":\\"message_start\\"}\\n\\n" +
  ": keep-alive\\n\\n" +
  "event: content_block_delta\\ndata: {\\"delta\\":{\\"type\\":\\"text_delta\\",\\"text\\":\\"Hi\\"}}\\n\\n" +
  "event: message_stop\\ndata: {\\"type\\":\\"message_stop\\"}\\n\\n";

for (const e of parseSSE(body)) {
  console.log(e.event, "->", e.data);
}`,
      expectedOutput: `message_start -> {"type":"message_start"}
content_block_delta -> {"delta":{"type":"text_delta","text":"Hi"}}
message_stop -> {"type":"message_stop"}`,
      explanation: "Events are separated by blank lines; within an event, `event:` names it and `data:` carries the payload. The comment-only block (`: keep-alive`) has no data lines, so it is skipped. This parser assumes the whole body is available, which is never true on a real network; the next example fixes that.",
    },
    {
      id: "st-chunked-parser",
      title: "A parser that survives arbitrary chunk boundaries",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function createSSEParser(onEvent) {
  let buffer = "";
  return {
    push(chunk) {
      buffer += chunk.replace(/\\r\\n/g, "\\n");
      let end;
      while ((end = buffer.indexOf("\\n\\n")) !== -1) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);           // keep the unfinished tail
        let event = "message";
        const data = [];
        for (const line of block.split("\\n")) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
        }
        if (data.length) onEvent({ event, data: data.join("\\n") });
      }
    },
  };
}

// Build an Anthropic-style stream, then cut it into awkward 7-character chunks.
const words = ["Streaming", " keeps", " users", " engaged."];
let wire = "event: message_start\\ndata: {\\"type\\":\\"message_start\\"}\\n\\n";
for (const w of words) {
  const payload = { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: w } };
  wire += "event: content_block_delta\\ndata: " + JSON.stringify(payload) + "\\n\\n";
}
wire += "event: message_stop\\ndata: {\\"type\\":\\"message_stop\\"}\\n\\n";

let text = "";
let count = 0;
const parser = createSSEParser((e) => {
  count++;
  const payload = JSON.parse(e.data);
  if (payload.type === "content_block_delta" && payload.delta.type === "text_delta") {
    text += payload.delta.text;
  }
});
for (let i = 0; i < wire.length; i += 7) parser.push(wire.slice(i, i + 7));

console.log("events:", count);
console.log("text:", text);`,
      expectedOutput: `events: 6
text: Streaming keeps users engaged.`,
      explanation: "The network does not respect event boundaries. Buffering and only processing complete blocks (terminated by a blank line) makes the parser correct for any chunking, including chunks that split a JSON payload or the `\\n\\n` delimiter itself. Calling `JSON.parse` on a partial chunk is the classic streaming bug.",
    },
    {
      id: "st-accumulate",
      title: "Accumulating text and tool-call JSON from Anthropic events",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Already-parsed events in the order the Messages API sends them.
const events = [
  { type: "message_start", message: { usage: { input_tokens: 310, output_tokens: 1 } } },
  { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
  { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "Let me check" } },
  { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: " the weather." } },
  { type: "content_block_stop", index: 0 },
  { type: "ping" },
  { type: "content_block_start", index: 1, content_block: { type: "tool_use", id: "toolu_1", name: "get_weather", input: {} } },
  { type: "content_block_delta", index: 1, delta: { type: "input_json_delta", partial_json: "{\\"city\\": \\"Par" } },
  { type: "content_block_delta", index: 1, delta: { type: "input_json_delta", partial_json: "is\\"}" } },
  { type: "content_block_stop", index: 1 },
  { type: "message_delta", delta: { stop_reason: "tool_use" }, usage: { output_tokens: 45 } },
  { type: "message_stop" },
];

function accumulate(events) {
  const msg = { content: [], stop_reason: null, usage: {} };
  const partialJson = {};
  for (const e of events) {
    if (e.type === "message_start") msg.usage = { ...e.message.usage };
    else if (e.type === "content_block_start") {
      msg.content[e.index] = { ...e.content_block };
      if (e.content_block.type === "tool_use") partialJson[e.index] = "";
    } else if (e.type === "content_block_delta") {
      if (e.delta.type === "text_delta") msg.content[e.index].text += e.delta.text;
      if (e.delta.type === "input_json_delta") partialJson[e.index] += e.delta.partial_json;
    } else if (e.type === "content_block_stop" && e.index in partialJson) {
      msg.content[e.index].input = JSON.parse(partialJson[e.index]); // only now is it valid JSON
    } else if (e.type === "message_delta") {
      msg.stop_reason = e.delta.stop_reason;
      msg.usage.output_tokens = e.usage.output_tokens;
    } else if (e.type === "error") {
      throw new Error(e.error.type + ": " + e.error.message);
    }
  }
  return msg;
}

const message = accumulate(events);
console.log(message.content[0].text);
console.log(message.content[1].name, message.content[1].input);
console.log(message.stop_reason, message.usage);`,
      expectedOutput: `Let me check the weather.
get_weather { city: 'Paris' }
tool_use { input_tokens: 310, output_tokens: 45 }`,
      explanation: "Deltas are applied to the block at their `index`. Tool input arrives as fragments of a JSON string (`{\"city\": \"Par` is not valid JSON), so it is concatenated and parsed only at `content_block_stop`. `message_delta` supplies the final stop reason and output token count. This is what SDK helpers such as `finalMessage()` do internally.",
    },
    {
      id: "st-cancel",
      title: "Real-world: an async-generator stream with cancellation",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Simulated model stream: yields one token per tick until aborted.
async function* fakeTokenStream(tokens, signal) {
  for (const token of tokens) {
    if (signal.aborted) return;                       // provider stops generating
    await new Promise((resolve) => setTimeout(resolve, 0));
    yield token;
  }
}

async function render(tokens, stopAfter) {
  const controller = new AbortController();
  let shown = "";
  let received = 0;
  for await (const token of fakeTokenStream(tokens, controller.signal)) {
    shown += token;
    received++;
    if (received === stopAfter) controller.abort();   // user clicked "Stop"
  }
  return { shown, received, aborted: controller.signal.aborted };
}

const tokens = ["The", " answer", " is", " long", " and", " wrong", "..."];
console.log(await render(tokens, Infinity));
console.log(await render(tokens, 3));`,
      expectedOutput: `{ shown: 'The answer is long and wrong...', received: 7, aborted: false }
{ shown: 'The answer is', received: 3, aborted: true }`,
      explanation: "`for await` consumes an async iterator, exactly how SDK streams are consumed. Aborting stops the producer after the current token, so no further output is generated or paid for. In a real app the signal is passed to `fetch` or the SDK, and a server relay should abort the upstream request when the browser disconnects.",
    },
  ],

  internals: `### Why the provider can stream at all

Decoding is inherently sequential: the model produces token *t*, appends it to the KV cache, and runs another forward pass for token *t+1*. Each token therefore exists as soon as it is sampled, and the server can detokenise it and flush it to the HTTP connection immediately. Some servers batch a few tokens per event, and a single token may correspond to part of a UTF-8 character or a whole word, which is why deltas are strings of varying length.

### Byte-level details

- Network chunks are **bytes**, not characters. A multi-byte UTF-8 character (e.g. an emoji) can be split across chunks. Decode with a streaming decoder (\`new TextDecoder()\` with \`decode(chunk, { stream: true })\`) before splitting into lines.
- Proxies and load balancers can **buffer** responses and destroy streaming. Disable buffering on the relay (for example \`X-Accel-Buffering: no\` for nginx) and avoid compression middleware that waits for the full body.
- Idle connections may be closed by intermediaries. Providers send \`ping\` events or SSE comments to keep connections alive.

### Fine-grained tool argument streaming

Tool-call arguments are generated token by token like any text, so they stream as partial JSON. Some providers can stream arguments before validating them against the schema, which means partial (or, if the stream ends early, incomplete) JSON must be parsed defensively and validated before executing the tool.`,

  mistakes: [
    {
      title: "Calling JSON.parse on each network chunk",
      explanation: "Chunks do not align with events. Parsing a raw chunk throws on half-received payloads, and splitting on single newlines breaks multi-line data. Buffer until a blank line terminates the event.",
      wrong: { language: "javascript", code: `for await (const chunk of body) {
  const event = JSON.parse(chunk.toString().replace("data: ", ""));
}` },
      right: { language: "javascript", code: `const decoder = new TextDecoder();
const parser = createSSEParser(handleEvent);
for await (const chunk of body) parser.push(decoder.decode(chunk, { stream: true }));` },
    },
    {
      title: "Parsing the [DONE] sentinel as JSON",
      explanation: "Chat Completions streams end with `data: [DONE]`, which is not JSON. Check for it first.",
      wrong: { language: "javascript", code: `const chunk = JSON.parse(event.data); // throws on [DONE]` },
      right: { language: "javascript", code: `if (event.data === "[DONE]") return finish();
const chunk = JSON.parse(event.data);` },
    },
    {
      title: "Executing a tool call before its arguments are complete",
      explanation: "`input_json_delta` / argument deltas are fragments. Wait for the block-stop (or `done`) event, parse, validate, and only then execute.",
    },
    {
      title: "Ignoring mid-stream errors",
      explanation: "A stream can fail after HTTP 200 with an `error` event or a dropped connection. Surface a partial-result state in the UI rather than presenting partial text as a complete answer.",
    },
  ],

  bestPractices: [
    "Stream user-facing chat responses; use non-streaming calls for short background tasks where simplicity wins.",
    "Use SDK streaming helpers where possible; if you parse SSE yourself, buffer to blank lines and decode bytes with a streaming TextDecoder.",
    "Dispatch on event type and apply deltas by block index; parse tool JSON only when the block completes.",
    "Wire an AbortSignal from the UI to the upstream request so 'Stop' really stops generation.",
    "Treat `error` events and dropped connections as first-class states in the UI.",
    "Disable proxy buffering and compression on streaming relays and keep connections alive.",
    "Record usage from the final events (`message_delta`, `response.completed`, or include_usage chunks) just like non-streamed calls.",
  ],

  interview: [
    {
      question: "Does streaming reduce the cost or total latency of an LLM call?",
      answer: "No. The same tokens are generated and billed, and the total generation time is about the same. Streaming reduces perceived latency: users see output after the time to first token instead of after the last token. It also enables early cancellation, which can save output tokens, and avoids HTTP timeouts on long generations.",
      level: "beginner",
    },
    {
      question: "How would you implement a robust SSE parser for an LLM stream?",
      answer: "Decode bytes with a streaming UTF-8 decoder, normalise CRLF, append to a buffer, and repeatedly extract complete events ending in a blank line, keeping the remaining partial text for the next chunk. Within an event, read `event:` and join `data:` lines, skip comments, check for sentinels like `[DONE]` before JSON parsing, then dispatch by event type. Test it by feeding the same stream split at every possible position.",
      level: "intermediate",
    },
    {
      question: "How do streamed tool calls differ from streamed text?",
      answer: "Text deltas are useful immediately; tool-call arguments arrive as fragments of a JSON string that is only valid once complete. The client must accumulate fragments per block/tool-call index, parse at the block-stop or done event, validate against the schema, and only then run the tool. Partial JSON parsers can show progress, but execution must wait for the complete arguments.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "st-ex-parse",
      title: "Parse a complete SSE body",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `parseSSE(text)` that splits a complete SSE body into events. Return an array of `{ event, data }` objects. Events are separated by a blank line (`\\n\\n`). `event:` sets the name (default `\"message\"`), each `data:` line contributes its value (strip one leading space) and multiple data lines are joined with `\\n`. Skip lines starting with `:` and skip events that have no data lines.",
      requirements: ["Split events on blank lines", "Default the event name to `message`", "Join multiple data lines with a newline", "Ignore comments and data-less events"],
      input: `parseSSE("event: ping\\ndata: {}\\n\\ndata: [DONE]\\n\\n")`,
      expectedOutput: `[{ event: "ping", data: "{}" }, { event: "message", data: "[DONE]" }]`,
      starter: `function parseSSE(text) {
  return [];
}
`,
      hints: [
        "`text.split(\"\\n\\n\")` gives one block per event (plus possibly an empty string at the end).",
        "For each block, loop over `block.split(\"\\n\")` and check `startsWith(\"event:\")`, `startsWith(\"data:\")` and `startsWith(\":\")`.",
        "`line.slice(5).replace(/^ /, \"\")` strips the `data:` prefix and one optional space.",
      ],
      tests: [
        { description: "named and unnamed events", call: `parseSSE("event: ping\\ndata: {}\\n\\ndata: [DONE]\\n\\n")`, expected: [{ event: "ping", data: "{}" }, { event: "message", data: "[DONE]" }] },
        { description: "multi-line data", call: `parseSSE("data: line1\\ndata: line2\\n\\n")`, expected: [{ event: "message", data: "line1\nline2" }] },
        { description: "comments are skipped", call: `parseSSE(": keep-alive\\n\\nevent: x\\ndata:no-space\\n\\n")`, expected: [{ event: "x", data: "no-space" }] },
        { description: "empty body", call: `parseSSE("")`, expected: [], hidden: true },
      ],
      solution: `function parseSSE(text) {
  const events = [];
  for (const block of text.split("\\n\\n")) {
    let event = "message";
    const data = [];
    for (const line of block.split("\\n")) {
      if (line.startsWith(":")) continue;
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
    }
    if (data.length > 0) events.push({ event, data: data.join("\\n") });
  }
  return events;
}`,
      explanation: "This is the core of SSE parsing: blank-line framing, named events and multi-line data. Skipping events without data handles keep-alive comments. The next exercise makes it work on a stream that arrives in pieces.",
    },
    {
      kind: "code",
      id: "st-ex-incremental",
      title: "Incremental parser and text accumulator",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`streamText(chunks)\` that receives an **array of string chunks** (arbitrary pieces of an Anthropic-style SSE stream) and returns \`{ text, stopReason }\`:

- Buffer chunks and process an event only once its terminating \`\\n\\n\` has arrived.
- For each event, \`JSON.parse\` the data. For \`content_block_delta\` with \`delta.type === "text_delta"\`, append \`delta.text\`. For \`message_delta\`, record \`delta.stop_reason\`. For \`error\`, throw \`new Error(payload.error.message)\`.
- Ignore other event types.`,
      requirements: ["Work for any chunk boundaries", "Only parse complete events", "Accumulate text deltas in order", "Capture the stop reason", "Throw on error events"],
      input: "streamText(['data: {\"type\":\"content_block_delta\",\"delta\":{\"type\":\"text_delta\",\"text\":\"Hi\"}}\\n', '\\n'])",
      expectedOutput: `{ text: "Hi", stopReason: null }`,
      starter: `function streamText(chunks) {
  let text = "";
  for (const chunk of chunks) {
    const payload = JSON.parse(chunk.replace("data: ", ""));
    if (payload.type === "content_block_delta") text += payload.delta.text;
  }
  return { text, stopReason: null };
}
`,
      hints: [
        "Keep a `buffer` string. After appending each chunk, loop while `buffer.indexOf(\"\\n\\n\")` is not -1.",
        "Slice out the complete block, keep the rest in the buffer, and extract the `data:` line(s) from the block.",
        "Dispatch on `payload.type` and remember that `message_delta` carries `delta.stop_reason`.",
      ],
      tests: [
        { description: "event split across two chunks", call: `streamText(['data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Hi"}}\\n', '\\n'])`, expected: { text: "Hi", stopReason: null } },
        { description: "full sequence with named events, chunked every 5 chars", call: `(() => { const ev = (o) => "event: " + o.type + "\\ndata: " + JSON.stringify(o) + "\\n\\n"; const wire = ev({ type: "message_start" }) + ev({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "Hello" } }) + ev({ type: "ping" }) + ev({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: ", world" } }) + ev({ type: "message_delta", delta: { stop_reason: "end_turn" } }) + ev({ type: "message_stop" }); const chunks = []; for (let i = 0; i < wire.length; i += 5) chunks.push(wire.slice(i, i + 5)); return streamText(chunks); })()`, expected: { text: "Hello, world", stopReason: "end_turn" } },
        { description: "error event throws", call: `(() => { try { streamText(['event: error\\ndata: {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}\\n\\n']); return "no error"; } catch (e) { return e.message; } })()`, expected: "Overloaded" },
        { description: "single-character chunks", call: `(() => { const wire = 'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"ok"}}\\n\\ndata: {"type":"message_delta","delta":{"stop_reason":"max_tokens"}}\\n\\n'; return streamText(wire.split("")); })()`, expected: { text: "ok", stopReason: "max_tokens" }, hidden: true },
      ],
      solution: `function streamText(chunks) {
  let buffer = "";
  let text = "";
  let stopReason = null;
  for (const chunk of chunks) {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf("\\n\\n")) !== -1) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const data = block
        .split("\\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).replace(/^ /, ""))
        .join("\\n");
      if (!data) continue;
      const payload = JSON.parse(data);
      if (payload.type === "content_block_delta" && payload.delta.type === "text_delta") {
        text += payload.delta.text;
      } else if (payload.type === "message_delta") {
        stopReason = payload.delta.stop_reason;
      } else if (payload.type === "error") {
        throw new Error(payload.error.message);
      }
    }
  }
  return { text, stopReason };
}`,
      explanation: "The buffer decouples network framing from event framing: whatever the chunk sizes, an event is parsed exactly once, when complete. Dispatching on the payload's `type` (rather than the `event:` line) works because Anthropic includes the type in every data payload. The single-character test is the strongest check that no boundary assumption remains.",
    },
  ],

  quiz: [
    {
      id: "st-q-ttft",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does streaming primarily improve?",
      options: ["The price per token", "Perceived latency: users see output after the time to first token", "The model's accuracy", "The size of the context window"],
      answer: 1,
      optionNotes: ["The same tokens are billed.", null, "Generation is identical with or without streaming.", "Unrelated."],
      explanation: "Streaming delivers tokens as they are generated, so the wait before anything appears is the TTFT rather than the full generation time.",
    },
    {
      id: "st-q-delimiter",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In SSE, what terminates an event? (Describe it in two words.)",
      accepted: ["blank line", "empty line", "a blank line", "an empty line", "double newline"],
      explanation: "An event ends with an empty line, i.e. two consecutive newlines (`\\n\\n`).",
    },
    {
      id: "st-q-order",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In an Anthropic stream, which event carries the final `stop_reason`?",
      options: ["message_start", "content_block_stop", "message_delta", "ping"],
      answer: 2,
      optionNotes: ["At message_start the stop reason is still null.", "That only closes one content block.", null, "Ping is a keep-alive with no payload of interest."],
      explanation: "`message_delta` carries top-level changes including `stop_reason` and the cumulative output token usage; `message_stop` then ends the stream.",
    },
    {
      id: "st-q-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A streaming client works locally but intermittently throws `SyntaxError: Unexpected end of JSON input` in production. What is the most likely cause?",
      options: ["The model produced invalid text", "It parses each network chunk as a complete event, and production chunks split events", "The API key is wrong", "Temperature is too high"],
      answer: 1,
      optionNotes: ["Text deltas are wrapped in valid JSON by the provider.", null, "Auth errors fail before streaming begins.", "Sampling settings do not affect the wire format."],
      explanation: "Chunk boundaries depend on the network. Locally, chunks may happen to align with events; through proxies they do not. Buffer until a blank line.",
    },
    {
      id: "st-q-done",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "In OpenAI Chat Completions streaming, the final `data: [DONE]` line contains a JSON object that should be parsed.",
      answer: false,
      explanation: "`[DONE]` is a plain sentinel string, not JSON. Check for it before calling `JSON.parse`.",
    },
    {
      id: "st-q-multi",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Your Next.js route relays an LLM stream to the browser. Users report the text appears all at once at the end. Which could cause this? (Select all that apply)",
      options: ["A reverse proxy buffering the response", "Compression middleware waiting for the full body", "Using `for await` over the SDK stream", "The route awaiting the final message before returning a response"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Iterating with `for await` is the normal way to consume a stream incrementally.", null],
      explanation: "Anything that collects the whole body (proxy buffering, compression, awaiting the final message) defeats streaming. The relay must forward chunks as they arrive.",
    },
  ],

  recap: [
    "Streaming reduces perceived latency to the time to first token; tokens, cost and total time are unchanged.",
    "SSE events are `event:`/`data:` lines terminated by a blank line; network chunks do not align with events.",
    "Anthropic: message_start → content_block_start/delta/stop → message_delta (stop_reason, usage) → message_stop, plus ping and error.",
    "OpenAI Chat Completions streams `delta` chunks ending with `data: [DONE]`; the Responses API streams typed events like `response.output_text.delta`.",
    "Accumulate deltas per block index; parse tool-call JSON only when the block is complete.",
    "Use AbortController for cancellation and handle errors that arrive after HTTP 200.",
  ],

  flashcards: [
    { id: "st-fc-sse", kind: "definition", front: "What is Server-Sent Events (SSE)?", back: "A text/event-stream HTTP response made of `event:`/`data:` lines, each event terminated by a blank line." },
    { id: "st-fc-ttft", kind: "concept", front: "What is TTFT?", back: "Time to first token: network + queueing + prefill of the input before the first output token arrives." },
    { id: "st-fc-json", kind: "mistake", front: "Why must streamed tool arguments not be parsed per delta?", back: "Each delta is a fragment of a JSON string; it is only valid once the block or call completes." },
    { id: "st-fc-abort", kind: "syntax", front: "How do you cancel a streaming request in JavaScript?", back: "Create an `AbortController`, pass `controller.signal` to fetch/SDK options, and call `controller.abort()`." },
    { id: "st-fc-events", kind: "interview", front: "List the Anthropic streaming event types.", back: "message_start, content_block_start, content_block_delta, content_block_stop, message_delta, message_stop, plus ping and error." },
  ],

  references: [
    { label: "Anthropic: Streaming messages", url: "https://docs.anthropic.com/en/docs/build-with-claude/streaming" },
    { label: "OpenAI: Streaming API responses", url: "https://platform.openai.com/docs/guides/streaming-responses" },
    { label: "WHATWG HTML: Server-sent events", url: "https://html.spec.whatwg.org/multipage/server-sent-events.html" },
    { label: "MDN: AbortController", url: "https://developer.mozilla.org/en-US/docs/Web/API/AbortController" },
    { label: "MDN: TextDecoder.decode (stream option)", url: "https://developer.mozilla.org/en-US/docs/Web/API/TextDecoder/decode" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: Structured outputs                                               */
/* -------------------------------------------------------------------------- */

const structuredOutputs: Lesson = {
  slug: "structured-outputs",
  title: "Structured Outputs: JSON Schemas, Constrained Decoding and Validation",
  level: "intermediate",
  minutes: 40,
  summary: "Get machine-readable output from LLMs: JSON mode vs schema-constrained decoding, provider features for structured outputs, and the validate-and-repair loop your code still needs.",
  objectives: [
    "Distinguish prompt-only JSON, JSON mode and schema-constrained structured outputs",
    "Explain how constrained decoding masks invalid tokens during sampling",
    "Request structured output from Anthropic and OpenAI APIs",
    "Validate model output against a JSON Schema in code",
    "Build a parse → validate → retry-with-feedback loop",
  ],
  keyConcepts: ["JSON Schema", "JSON mode", "Constrained decoding", "Grammar", "Strict mode", "additionalProperties", "Validation", "Repair loop", "Refusals and truncation"],

  what: `**Structured outputs** are model responses that follow a predefined, machine-readable format, almost always JSON that matches a **JSON Schema**. Instead of "write a summary", you ask for \`{ "title": string, "sentiment": "positive" | "negative" | "neutral", "tags": string[] }\` and your program consumes the result directly.

There are three levels of guarantee:

1. **Prompt-only**: you describe the format in the prompt. Usually works; sometimes produces extra prose, code fences, missing fields or invalid JSON.
2. **JSON mode**: the API guarantees syntactically valid JSON, but not that it matches your schema.
3. **Schema-constrained structured outputs**: the API constrains generation so the output conforms to your schema (within the subset of JSON Schema the provider supports).`,

  why: `Most LLM features in real products are not chat; they are **data transformations**: extract fields from an invoice, classify a ticket, produce arguments for a function, generate test data. Downstream code needs:

- **Parseable output**: a single stray sentence before the JSON breaks \`JSON.parse\`.
- **The right fields and types**: a missing \`amount\` or a string where a number was expected causes runtime errors far from the LLM call.
- **Closed vocabularies**: a sentiment of "Positive!" instead of \`positive\` silently breaks analytics.

Schema-constrained decoding removes most format failures, but your code must still handle **refusals**, **truncation** (\`max_tokens\`), and **semantically wrong** values that are perfectly valid JSON (a well-formed invoice total that is simply incorrect).`,

  how: `**Constrained decoding** works at the sampling step (module 4). At each step the model produces logits for every token in its vocabulary. A constraint engine, compiled from your schema into a grammar or state machine, tracks where in the JSON structure generation currently is and **masks out** every token that could not lead to valid output (setting its probability to zero) before sampling. After \`{"sentiment": "\` only tokens that continue one of the allowed enum strings remain possible. The model can therefore never emit an invalid structure, but *which* valid value it picks is still the model's judgement.

How you request it:

- **Anthropic Messages API**: structured outputs via an output-format setting with a JSON schema (\`output_config.format\` of type \`json_schema\` at the time of writing), and **strict tool use** (\`strict: true\` on a tool definition) to guarantee tool inputs match \`input_schema\`. A long-standing pattern is to define a single "tool" whose \`input_schema\` is the desired output shape.
- **OpenAI Chat Completions**: \`response_format: { type: "json_schema", json_schema: { name, schema, strict: true } }\` (or \`{ type: "json_object" }\` for JSON mode).
- **OpenAI Responses**: \`text: { format: { type: "json_schema", name, schema, strict: true } }\`.

Strict modes typically require \`additionalProperties: false\` and every property listed in \`required\` (optional fields are modelled as nullable), and support only a subset of JSON Schema keywords. Check each provider's documentation for the supported subset, because it evolves.`,

  subtopics: [
    {
      title: "JSON mode vs schema-constrained outputs",
      body: `**JSON mode** guarantees the output parses as JSON. It does not guarantee keys, types or enum values, so you still validate everything. **Schema-constrained outputs** additionally guarantee conformance to your schema (within the supported subset). Prefer schema constraints wherever available; fall back to JSON mode plus validation; use prompt-only JSON only with models that offer neither, and always with validation and retries.

| Approach | Valid JSON | Matches schema | Correct values |
|---|---|---|---|
| Prompt only | usually | usually | not guaranteed |
| JSON mode | yes | no | not guaranteed |
| Schema-constrained | yes | yes (supported subset) | not guaranteed |

The last column never changes: constraints control *form*, not *truth*.`,
    },
    {
      title: "Designing schemas for LLMs",
      body: `Schemas are part of the prompt: names and \`description\` fields guide the model. Good practices:

- Use **descriptive property names** and add \`description\` where meaning is not obvious (\`"amount_cents": integer, "Total including tax, in cents"\`).
- Use **enums** for closed vocabularies and \`null\` for "unknown" instead of letting the model invent a value.
- Keep nesting shallow and arrays bounded where possible; very large or deeply recursive schemas can be slower or unsupported.
- If you want reasoning, put a \`reasoning\` (or \`analysis\`) field **before** the answer fields: generation is left to right, so the model writes the reasoning first and the answer can condition on it.
- Set \`additionalProperties: false\` so the output has exactly the keys you expect.`,
      code: {
        language: "json",
        code: `{
  "type": "object",
  "properties": {
    "category": { "type": "string", "enum": ["billing", "bug", "how-to", "other"] },
    "priority": { "type": "integer", "description": "1 = urgent, 4 = low" },
    "order_id": { "type": ["string", "null"], "description": "Order ID if present, else null" },
    "summary": { "type": "string", "description": "One sentence for the on-call engineer" }
  },
  "required": ["category", "priority", "order_id", "summary"],
  "additionalProperties": false
}`,
      },
    },
    {
      title: "Provider request shapes",
      body: `The same schema can be sent to different APIs. The field names below are accurate at the time of writing; providers occasionally rename or promote these settings, so confirm against current documentation. Model identifiers are placeholders because model names change frequently.`,
      code: {
        language: "typescript",
        code: `// Anthropic Messages API: JSON-schema output format
await anthropic.messages.create({
  model: "<model-id>",
  max_tokens: 1024,
  messages: [{ role: "user", content: "Triage this ticket: ..." }],
  output_config: { format: { type: "json_schema", schema: ticketSchema } },
});

// Anthropic: strict tool use (tool input guaranteed to match input_schema)
const tools = [{ name: "record_ticket", description: "Record a triaged ticket",
  input_schema: ticketSchema, strict: true }];

// OpenAI Chat Completions
await openai.chat.completions.create({
  model: "<model-id>",
  messages: [{ role: "user", content: "Triage this ticket: ..." }],
  response_format: { type: "json_schema", json_schema: { name: "ticket", schema: ticketSchema, strict: true } },
});

// OpenAI Responses
await openai.responses.create({
  model: "<model-id>",
  input: "Triage this ticket: ...",
  text: { format: { type: "json_schema", name: "ticket", schema: ticketSchema, strict: true } },
});`,
      },
    },
    {
      title: "Validate anyway: refusals, truncation and semantics",
      body: `Even with constrained decoding, check the result:

- **Stop reason.** If output hit \`max_tokens\`, the JSON is incomplete. If the model refused (a \`refusal\` stop reason, or a refusal field in OpenAI's response), there is no valid object at all.
- **Schema validation in code.** Use a validator (Ajv in JavaScript, Pydantic in Python, Zod in TypeScript) at the boundary. It protects against provider changes, unsupported keywords that were silently ignored, and the prompt-only fallback path.
- **Business rules.** A schema cannot express "\`end_date\` is after \`start_date\`" or "\`order_id\` exists in our database". Check these in code.

When validation fails, a common pattern is **retry with feedback**: send the validation errors back to the model ("Your previous output was invalid: \`priority\` must be an integer") and ask again, with a small attempt limit.`,
    },
    {
      title: "Structured outputs and tool calling",
      body: `Tool (function) calling, covered in module 7, is structured output applied to actions: the model emits a tool name plus arguments that must match the tool's input schema. Strict tool schemas give the same guarantees as structured outputs. Choose **structured outputs** when you want the model's *answer* in a fixed shape, and **tools** when the model should decide *whether and which* action to take.`,
    },
  ],

  syntax: {
    body: "Validating at the boundary with Zod in TypeScript (non-runnable here because imports are not supported in the sandbox). The same schema can be converted to JSON Schema for the request.",
    code: {
      language: "typescript",
      code: `import { z } from "zod";

const Ticket = z.object({
  category: z.enum(["billing", "bug", "how-to", "other"]),
  priority: z.number().int().min(1).max(4),
  order_id: z.string().nullable(),
  summary: z.string().min(1),
}).strict();

type Ticket = z.infer<typeof Ticket>;

function parseTicket(raw: string): Ticket {
  const result = Ticket.safeParse(JSON.parse(raw));
  if (!result.success) {
    throw new Error("Invalid ticket: " + result.error.issues.map((i) => i.path.join(".") + " " + i.message).join("; "));
  }
  return result.data;
}`,
    },
  },

  examples: [
    {
      id: "so-extract-json",
      title: "Extracting JSON from a prompt-only response",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Without structured outputs, models often wrap JSON in prose or code fences.
function extractJson(text) {
  const fence = text.match(/\\\`\\\`\\\`(?:json)?\\s*([\\s\\S]*?)\\\`\\\`\\\`/);
  const candidate = fence ? fence[1] : text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  try {
    return { ok: true, value: JSON.parse(candidate) };
  } catch (err) {
    return { ok: false, error: "not valid JSON" };
  }
}

const replies = [
  '{"category": "bug", "priority": 2}',
  'Sure! Here is the result:\\n\\\`\\\`\\\`json\\n{"category": "billing", "priority": 1}\\n\\\`\\\`\\\`',
  'The category is {"category": "how-to", "priority": 3} I think.',
  '{"category": "bug", "priority": 2',
];
for (const r of replies) console.log(extractJson(r));`,
      expectedOutput: `{ ok: true, value: { category: 'bug', priority: 2 } }
{ ok: true, value: { category: 'billing', priority: 1 } }
{ ok: true, value: { category: 'how-to', priority: 3 } }
{ ok: false, error: 'not valid JSON' }`,
      explanation: "Heuristics like stripping code fences rescue many prompt-only replies, but the last case (truncated JSON, typical of hitting `max_tokens`) cannot be fixed by parsing tricks. This fragility is why schema-constrained outputs and stop-reason checks exist.",
    },
    {
      id: "so-validator",
      title: "A minimal JSON Schema validator",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function typeOf(v) {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  if (typeof v === "number" && Number.isInteger(v)) return "integer";
  return typeof v;
}

function validate(schema, value, path = "$") {
  const errors = [];
  const allowed = [].concat(schema.type || []);
  const actual = typeOf(value);
  const typeOk = allowed.length === 0 || allowed.includes(actual) || (actual === "integer" && allowed.includes("number"));
  if (!typeOk) return [path + ": expected " + allowed.join(" or ") + ", got " + actual];
  if (schema.enum && !schema.enum.includes(value)) errors.push(path + ": must be one of " + schema.enum.join(", "));
  if (actual === "object") {
    for (const key of schema.required || []) if (!(key in value)) errors.push(path + "." + key + ": is required");
    for (const [key, sub] of Object.entries(schema.properties || {})) {
      if (key in value) errors.push(...validate(sub, value[key], path + "." + key));
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) if (!(key in (schema.properties || {}))) errors.push(path + "." + key + ": is not allowed");
    }
  }
  if (actual === "array" && schema.items) {
    value.forEach((item, i) => errors.push(...validate(schema.items, item, path + "[" + i + "]")));
  }
  return errors;
}

const schema = {
  type: "object",
  properties: {
    category: { type: "string", enum: ["billing", "bug", "how-to"] },
    priority: { type: "integer" },
    tags: { type: "array", items: { type: "string" } },
  },
  required: ["category", "priority", "tags"],
  additionalProperties: false,
};

console.log(validate(schema, { category: "bug", priority: 2, tags: ["ios"] }));
console.log(validate(schema, { category: "Bug!", priority: "high", tags: ["ios", 7], urgent: true }));`,
      expectedOutput: `[]
[ '$.category: must be one of billing, bug, how-to', '$.priority: expected integer, got string', '$.tags[1]: expected string, got integer', '$.urgent: is not allowed' ]`,
      explanation: "Validation produces precise, path-addressed errors, which are useful both for logging and as feedback to the model in a retry. Production code should use a mature validator (Ajv, Zod, Pydantic) that supports the full JSON Schema specification; this one implements just enough (type, enum, required, properties, additionalProperties, items) to show the mechanics.",
    },
    {
      id: "so-constrained",
      title: "Simulating constrained decoding with a token mask",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// The "model" prefers some tokens, but a constraint masks anything that
// cannot continue one of the allowed enum values.
const allowed = ["positive", "negative", "neutral"];
const vocab = ["pos", "itive", "neg", "ative", "neu", "tral", "Positive!", "great", "<end>"];

// Fake model preferences (higher = more likely). It "wants" to say Positive!.
const logits = { "Positive!": 5, great: 4, pos: 3, neg: 1, neu: 1, itive: 2, ative: 2, tral: 2, "<end>": 1 };

function nextToken(prefix) {
  const candidates = vocab.filter((tok) => {
    if (tok === "<end>") return allowed.includes(prefix);
    return allowed.some((value) => value.startsWith(prefix + tok));
  });
  // Greedy choice among the tokens that survive the mask.
  candidates.sort((a, b) => logits[b] - logits[a]);
  return { choice: candidates[0], masked: vocab.length - candidates.length };
}

let out = "";
for (;;) {
  const { choice, masked } = nextToken(out);
  console.log("prefix=" + JSON.stringify(out) + " masked=" + masked + " pick=" + choice);
  if (choice === "<end>") break;
  out += choice;
}
console.log("result:", out);`,
      expectedOutput: `prefix="" masked=6 pick=pos
prefix="pos" masked=8 pick=itive
prefix="positive" masked=8 pick=<end>
result: positive`,
      explanation: "Unconstrained, this model would emit `Positive!`. With the mask, invalid tokens get zero probability, so the output must be one of the enum values. The model still chooses *which* valid value (here `positive`, because `pos` scored highest among the survivors). Real engines compile a JSON Schema into a grammar and apply the same masking over a vocabulary of ~100k+ tokens efficiently.",
    },
    {
      id: "so-retry-loop",
      title: "Real-world: parse, validate and retry with feedback",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Minimal validator for this example: required keys + simple types.
function check(obj) {
  const errors = [];
  if (typeof obj.name !== "string") errors.push("name must be a string");
  if (!Number.isInteger(obj.quantity)) errors.push("quantity must be an integer");
  return errors;
}

// Fake model: the first attempt returns quantity as a string; when the
// prompt contains validation feedback it corrects itself.
async function fakeModel(prompt) {
  if (prompt.includes("quantity must be an integer")) {
    return { stop_reason: "end_turn", text: '{"name": "USB-C cable", "quantity": 3}' };
  }
  return { stop_reason: "end_turn", text: '{"name": "USB-C cable", "quantity": "three"}' };
}

async function generateStructured(basePrompt, maxAttempts) {
  let prompt = basePrompt;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = await fakeModel(prompt);
    if (res.stop_reason === "max_tokens") throw new Error("truncated output");
    let data;
    try {
      data = JSON.parse(res.text);
    } catch {
      prompt = basePrompt + "\\nYour previous output was not valid JSON. Return only JSON.";
      continue;
    }
    const errors = check(data);
    console.log("attempt " + attempt + ": " + (errors.length ? errors.join("; ") : "valid"));
    if (errors.length === 0) return data;
    prompt = basePrompt + "\\nYour previous output was invalid: " + errors.join("; ") + ". Fix it.";
  }
  throw new Error("no valid output after " + maxAttempts + " attempts");
}

console.log(await generateStructured("Extract the order line as JSON with name and quantity: three USB-C cables", 3));`,
      expectedOutput: `attempt 1: quantity must be an integer
attempt 2: valid
{ name: 'USB-C cable', quantity: 3 }`,
      explanation: "This loop is the safety net around any LLM that returns structured data: check the stop reason, parse, validate, and on failure retry with specific error messages, bounded by an attempt limit. With schema-constrained outputs the retry path is rarely taken, but semantic checks (business rules) still use the same pattern.",
    },
  ],

  internals: `### From schema to token mask

1. **Compile.** The provider converts the JSON Schema into a formal grammar (for example a context-free grammar or a finite-state machine). This can take noticeable time for a new, large schema, so providers cache compiled grammars; the first request with a new schema may be slower.
2. **Track state.** During decoding, the engine tracks the parser state: inside an object, expecting a key, inside a string, which enum values are still possible, and so on.
3. **Mask logits.** Before sampling each token, tokens that cannot extend the current partial output to a valid document get their logits set to −∞. Softmax then gives them probability 0.
4. **Sample as usual** among the remaining tokens (temperature and top-p still apply where the model supports them).

A subtlety is that tokens do not align with JSON syntax: a single token might be \`"},\` or part of a key. Engines precompute, for each grammar state, which vocabulary entries are valid, which is the expensive part of making this fast.

### Why validity is not correctness

Masking only removes structurally impossible continuations. If the model's probability mass was mostly on invalid tokens (it "wanted" to write prose), forcing it into the schema can produce valid-but-low-quality values. Clear instructions plus a schema work better than a schema alone, and refusals or truncation still produce no usable object.

> [!NOTE]
> Open-source inference servers and libraries (for example grammar-based sampling in llama.cpp, or libraries such as Outlines and XGrammar) implement the same technique, so structured outputs are available for self-hosted models too.`,

  mistakes: [
    {
      title: "Trusting the output because JSON mode is on",
      explanation: "JSON mode guarantees parseable JSON, not your schema. Keys can be missing or misspelled and enum values can be wrong. Validate every response.",
      wrong: { language: "javascript", code: `const ticket = JSON.parse(res.text);
db.insert({ category: ticket.category, priority: ticket.priority });` },
      right: { language: "javascript", code: `const ticket = JSON.parse(res.text);
const errors = validate(ticketSchema, ticket);
if (errors.length) throw new Error("Invalid ticket: " + errors.join("; "));
db.insert(ticket);` },
    },
    {
      title: "Ignoring truncation and refusals",
      explanation: "If generation stops at `max_tokens` the JSON is incomplete; if the model refuses there may be no JSON at all. Check the stop reason (and refusal fields) before parsing.",
    },
    {
      title: "Letting the model invent values for unknown fields",
      explanation: "If the schema requires `order_id` as a string, the model must produce *some* string even when none exists, and it may fabricate one. Make it nullable and tell the model to use null when the information is absent.",
      wrong: { language: "json", code: `{ "order_id": { "type": "string" } }` },
      right: { language: "json", code: `{ "order_id": { "type": ["string", "null"], "description": "null if no order ID appears in the text" } }` },
    },
    {
      title: "Putting the answer before the reasoning",
      explanation: "Generation is left to right. If `answer` precedes `reasoning` in the schema, the answer is committed before any reasoning is written. Order fields so reasoning (if you want it) comes first.",
    },
    {
      title: "Assuming every JSON Schema keyword is supported",
      explanation: "Strict modes support a subset of JSON Schema. Unsupported keywords may be rejected or ignored. Check the provider's list and keep enforcing complex constraints in your own validator.",
    },
  ],

  bestPractices: [
    "Prefer schema-constrained structured outputs or strict tool schemas over prompt-only JSON.",
    "Design schemas for the model: descriptive names, descriptions, enums, nullable fields for unknowns, `additionalProperties: false`.",
    "Always check the stop reason and refusal signals before parsing.",
    "Validate at the boundary with a real validator (Ajv, Zod, Pydantic) and enforce business rules in code.",
    "On validation failure, retry with specific error feedback and a small attempt limit; log failures for prompt and schema improvements.",
    "Keep one source of truth for each schema (e.g. Zod or Pydantic) and generate the JSON Schema sent to the API from it.",
    "Version schemas alongside prompts and evaluate both together.",
  ],

  interview: [
    {
      question: "What is the difference between JSON mode and structured outputs with a schema?",
      answer: "JSON mode only guarantees that the output is syntactically valid JSON. Schema-based structured outputs constrain decoding so the output also conforms to a supplied JSON Schema (required keys, types, enums, no extra properties) within the provider's supported subset. Neither guarantees the values are correct, so application-level validation and business-rule checks are still needed.",
      level: "beginner",
    },
    {
      question: "How does constrained decoding work internally?",
      answer: "The schema is compiled into a grammar or state machine. At each decoding step the engine knows the current parse state and computes which vocabulary tokens could continue a valid document. All other tokens have their logits set to negative infinity before softmax and sampling, so they can never be chosen. The difficulty is efficiency: tokens span JSON syntax boundaries, so engines precompute valid-token sets per grammar state and cache compiled grammars.",
      level: "advanced",
    },
    {
      question: "You need to extract invoices into a database. How do you make it reliable?",
      answer: "Define a schema with descriptive fields, nullable fields for optional data and enums for closed sets; request schema-constrained output (or strict tool input); check stop reason and refusals; validate with a schema library; apply business rules (totals add up, dates valid, supplier exists); on failure retry with error feedback a limited number of times, then route to human review. Track validation-failure rates and evaluate extraction accuracy on a labelled set.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "so-ex-validate",
      title: "Write a small JSON Schema validator",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`validate(schema, value)\` that returns an array of error strings (empty when valid). Support:

- \`type\`: one of \`"object"\`, \`"array"\`, \`"string"\`, \`"number"\`, \`"integer"\`, \`"boolean"\`, \`"null"\` (arrays and null are not objects; an integer also satisfies \`"number"\`). On a type mismatch, return only \`"<path>: expected <type>"\` for that value.
- \`enum\`: \`"<path>: must be one of <values joined by ', '>"\`.
- For objects: \`required\` (\`"<path>.<key>: is required"\`, in the order listed), then \`properties\` (validate present keys recursively in the order the schema lists them), then \`additionalProperties: false\` (\`"<path>.<key>: is not allowed"\`, in the object's key order).
- For arrays: \`items\`, validated for each element with path \`<path>[i]\`.

The root path is \`$\`.`,
      requirements: ["Implement the type rules exactly", "Produce errors in the specified order and format", "Recurse into properties and items with correct paths"],
      input: `validate({ type: "object", properties: { n: { type: "integer" } }, required: ["n"] }, { n: 1.5 })`,
      expectedOutput: `["$.n: expected integer"]`,
      starter: `function validate(schema, value, path = "$") {
  return [];
}
`,
      hints: [
        "Write a helper that returns the JSON type of a value: check `null` and `Array.isArray` before `typeof`, and use `Number.isInteger` to detect integers.",
        "Type check first and return early on mismatch. For objects, run the three checks in order and spread recursive results into your errors array.",
        "Use a default parameter `path = \"$\"` and build child paths with `path + \".\" + key` and `path + \"[\" + i + \"]\"`.",
      ],
      tests: [
        { description: "valid object", call: `validate({ type: "object", properties: { a: { type: "string" } }, required: ["a"] }, { a: "x" })`, expected: [] },
        { description: "integer vs number", call: `validate({ type: "object", properties: { n: { type: "integer" }, m: { type: "number" } } }, { n: 1.5, m: 2 })`, expected: ["$.n: expected integer"] },
        { description: "required, enum, extra keys", call: `validate({ type: "object", properties: { c: { type: "string", enum: ["a", "b"] }, d: { type: "boolean" } }, required: ["c", "d"], additionalProperties: false }, { c: "z", e: 1 })`, expected: ["$.d: is required", "$.c: must be one of a, b", "$.e: is not allowed"] },
        { description: "array items", call: `validate({ type: "array", items: { type: "number" } }, [1, "2", 3])`, expected: ["$[1]: expected number"] },
        { description: "null and arrays are not objects", call: `[validate({ type: "object" }, null), validate({ type: "object" }, [])]`, expected: [["$: expected object"], ["$: expected object"]] },
        { description: "nested paths", call: `validate({ type: "object", properties: { items: { type: "array", items: { type: "object", properties: { qty: { type: "integer" } }, required: ["qty"] } } } }, { items: [{ qty: 1 }, {}] })`, expected: ["$.items[1].qty: is required"], hidden: true },
      ],
      solution: `function jsonType(v) {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  if (typeof v === "number" && Number.isInteger(v)) return "integer";
  return typeof v;
}

function validate(schema, value, path = "$") {
  const errors = [];
  if (schema.type) {
    const actual = jsonType(value);
    const ok = actual === schema.type || (schema.type === "number" && actual === "integer");
    if (!ok) return [path + ": expected " + schema.type];
  }
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(path + ": must be one of " + schema.enum.join(", "));
  }
  const t = jsonType(value);
  if (t === "object") {
    for (const key of schema.required || []) {
      if (!(key in value)) errors.push(path + "." + key + ": is required");
    }
    const props = schema.properties || {};
    for (const key of Object.keys(props)) {
      if (key in value) errors.push(...validate(props[key], value[key], path + "." + key));
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!(key in props)) errors.push(path + "." + key + ": is not allowed");
      }
    }
  }
  if (t === "array" && schema.items) {
    value.forEach((item, i) => errors.push(...validate(schema.items, item, path + "[" + i + "]")));
  }
  return errors;
}`,
      explanation: "The validator mirrors JSON Schema semantics for the most common keywords. Returning early on a type mismatch avoids cascades of meaningless errors, and path-qualified messages are exactly what you send back to a model in a repair prompt or log for debugging. In production use a complete, well-tested validator such as Ajv.",
    },
    {
      kind: "code",
      id: "so-ex-strict",
      title: "Check a schema is strict-mode compatible",
      difficulty: "medium",
      language: "javascript",
      prompt: "Many strict structured-output modes require that **every object schema** (including nested ones inside `properties` and `items`) has `additionalProperties: false` and lists **all** of its property names in `required`. Write `strictProblems(schema, path = \"$\")` that returns an array of problems: `\"<path>: additionalProperties must be false\"` and `\"<path>: <key> must be required\"` (for each property missing from `required`, in property order). Check the object's own rules before recursing into its properties (in order), then `items`.",
      requirements: ["Detect object schemas by `type === \"object\"`", "Report additionalProperties before missing required keys", "Recurse into properties (`<path>.<key>`) and items (`<path>[]`)"],
      input: `strictProblems({ type: "object", properties: { a: { type: "string" } } })`,
      expectedOutput: `["$: additionalProperties must be false", "$: a must be required"]`,
      starter: `function strictProblems(schema, path = "$") {
  return [];
}
`,
      hints: [
        "Start with `const problems = []` and handle `schema.type === \"object\"` first.",
        "`const required = schema.required || []` and loop over `Object.keys(schema.properties || {})`.",
        "Recurse with `strictProblems(sub, path + \".\" + key)` and `strictProblems(schema.items, path + \"[]\")`.",
      ],
      tests: [
        { description: "non-strict root", call: `strictProblems({ type: "object", properties: { a: { type: "string" } } })`, expected: ["$: additionalProperties must be false", "$: a must be required"] },
        { description: "strict schema has no problems", call: `strictProblems({ type: "object", properties: { a: { type: "string" }, b: { type: ["string", "null"] } }, required: ["a", "b"], additionalProperties: false })`, expected: [] },
        { description: "nested object in array items", call: `strictProblems({ type: "object", properties: { lines: { type: "array", items: { type: "object", properties: { qty: { type: "integer" } }, additionalProperties: false } } }, required: ["lines"], additionalProperties: false })`, expected: ["$.lines[]: qty must be required"] },
        { description: "non-object schema", call: `strictProblems({ type: "string" })`, expected: [], hidden: true },
      ],
      solution: `function strictProblems(schema, path = "$") {
  const problems = [];
  if (schema.type === "object") {
    if (schema.additionalProperties !== false) {
      problems.push(path + ": additionalProperties must be false");
    }
    const required = schema.required || [];
    const props = schema.properties || {};
    for (const key of Object.keys(props)) {
      if (!required.includes(key)) problems.push(path + ": " + key + " must be required");
    }
    for (const key of Object.keys(props)) {
      problems.push(...strictProblems(props[key], path + "." + key));
    }
  }
  if (schema.items) problems.push(...strictProblems(schema.items, path + "[]"));
  return problems;
}`,
      explanation: "Strict modes need a closed, fully specified shape so the grammar knows exactly which keys must appear. Optional data is expressed as a required-but-nullable field instead. A linter like this, run in CI over your schemas, catches problems before the API rejects a request in production.",
    },
  ],

  quiz: [
    {
      id: "so-q-json-mode",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does JSON mode guarantee?",
      options: ["The output matches your schema", "The output is syntactically valid JSON", "The values are factually correct", "The output contains no extra keys"],
      answer: 1,
      optionNotes: ["That requires schema-constrained outputs.", null, "No output mode guarantees correctness.", "Extra keys are allowed in JSON mode."],
      explanation: "JSON mode ensures parseable JSON only. Schema conformance needs structured outputs with a schema, and correctness always needs validation.",
    },
    {
      id: "so-q-mechanism",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "How does constrained decoding prevent invalid output?",
      options: ["It retries until the output parses", "It masks tokens that cannot lead to valid output before sampling each token", "It post-processes the text to fix syntax", "It fine-tunes the model on the schema"],
      answer: 1,
      optionNotes: ["Retries are a client-side pattern, not constrained decoding.", null, "Nothing is repaired afterwards; invalid tokens are never generated.", "No training happens at request time."],
      explanation: "Invalid continuations get probability zero at every step, so the generated sequence always stays within the grammar.",
    },
    {
      id: "so-q-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this code log?",
      code: { language: "javascript", code: `const text = '{"total": 12.5, "currency": "EUR"';\ntry {\n  console.log(JSON.parse(text).total);\n} catch (e) {\n  console.log("parse failed");\n}` },
      options: ["12.5", "undefined", "parse failed", "EUR"],
      answer: 2,
      optionNotes: ["The closing brace is missing, so parsing fails before `total` is read.", "JSON.parse throws rather than returning a partial object.", null, "Nothing is read; parsing throws."],
      explanation: "The JSON is truncated (as happens when `max_tokens` is reached). `JSON.parse` throws, which is why the stop reason must be checked first.",
    },
    {
      id: "so-q-nullable",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "An extraction schema requires `phone: string`. For emails with no phone number, the database fills with numbers like `555-0100` that appear nowhere in the emails. What is the fix?",
      options: ["Raise the temperature", "Make `phone` nullable and instruct the model to use null when absent", "Remove the schema", "Increase max_tokens"],
      answer: 1,
      optionNotes: ["More randomness makes fabrication worse.", null, "Removing the schema loses structural guarantees.", "Output length is not the problem."],
      explanation: "A required string forces the model to produce some string. Allowing null gives it a valid way to express 'unknown' instead of fabricating.",
    },
    {
      id: "so-q-validate",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "When using schema-constrained structured outputs, you can skip validating the result in your application code.",
      answer: false,
      explanation: "Refusals, truncation, unsupported schema keywords, provider changes and business rules all still require checks in code.",
    },
    {
      id: "so-q-multi",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which schema design choices make LLM structured output more reliable? (Select all that apply)",
      options: ["Enums for closed vocabularies", "`additionalProperties: false`", "A `reasoning` field placed after the `answer` field", "Descriptions on ambiguous fields", "Nullable fields for information that may be absent"],
      answers: [0, 1, 3, 4],
      optionNotes: [null, null, "Reasoning written after the answer cannot influence it; put it first if you want it.", null, null],
      explanation: "Closed vocabularies, closed objects, descriptions and nullable fields all reduce ambiguity. Field order matters because generation is left to right.",
    },
  ],

  recap: [
    "Structured outputs return machine-readable data, usually JSON matching a JSON Schema.",
    "Prompt-only JSON is fragile; JSON mode guarantees syntax; schema-constrained outputs guarantee the schema (supported subset).",
    "Constrained decoding masks tokens that cannot lead to valid output before each sampling step.",
    "Anthropic: JSON-schema output format and strict tools; OpenAI: `response_format` (Chat Completions) and `text.format` (Responses).",
    "Design schemas for models: enums, descriptions, nullable unknowns, `additionalProperties: false`, reasoning before answers.",
    "Always check stop reasons, validate in code, enforce business rules and retry with feedback.",
  ],

  flashcards: [
    { id: "so-fc-cd", kind: "definition", front: "What is constrained decoding?", back: "Masking, at every generation step, all tokens that cannot continue a valid output according to a grammar compiled from a schema." },
    { id: "so-fc-modes", kind: "concept", front: "JSON mode vs structured outputs?", back: "JSON mode: valid JSON only. Structured outputs: valid JSON that also conforms to your JSON Schema." },
    { id: "so-fc-null", kind: "mistake", front: "Why make optional fields nullable instead of required strings?", back: "A required string forces the model to output some value, encouraging fabrication; null expresses 'unknown'." },
    { id: "so-fc-openai", kind: "syntax", front: "How do you request a JSON schema in OpenAI Chat Completions?", back: "`response_format: { type: \"json_schema\", json_schema: { name, schema, strict: true } }`." },
    { id: "so-fc-validate", kind: "interview", front: "Name three reasons to validate even with schema-constrained outputs.", back: "Refusals/truncation, unsupported keywords or provider changes, and business rules a schema cannot express." },
  ],

  references: [
    { label: "Anthropic: Structured outputs", url: "https://docs.anthropic.com/en/docs/build-with-claude/structured-outputs" },
    { label: "OpenAI: Structured Outputs guide", url: "https://platform.openai.com/docs/guides/structured-outputs" },
    { label: "JSON Schema: Getting started", url: "https://json-schema.org/learn/getting-started-step-by-step" },
    { label: "Ajv JSON Schema validator", url: "https://ajv.js.org/" },
    { label: "Zod documentation", url: "https://zod.dev/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const llmApis: Module = {
  slug: "llm-apis",
  title: "LLM APIs: Requests, Streaming and Structured Outputs",
  level: "intermediate",
  introduction: `This module moves from prompts to the HTTP APIs that run them. You will learn the request and response shapes of the Anthropic Messages API and OpenAI's Responses and Chat Completions APIs, how to handle stop reasons, rate limits, retries and costs, how streaming works at the Server-Sent Events level, and how to get reliable machine-readable output with JSON schemas and constrained decoding. Every mechanism is simulated in runnable JavaScript; real API calls are shown as non-runnable snippets because they need network access and keys.`,
  objectives: [
    "Call LLM APIs correctly and read content, stop reasons and usage",
    "Handle rate limits and transient errors with backoff, jitter and sensible retry policies",
    "Parse and accumulate streamed responses robustly and support cancellation",
    "Produce and validate structured outputs with JSON Schema",
    "Track token usage and cost per feature and choose models by measurement",
  ],
  lessons: [llmApiFundamentals, streamingResponses, structuredOutputs],
  quiz: [
    {
      id: "m6-q-stop",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A JSON extraction endpoint occasionally fails to parse model output, and those responses all have `stop_reason: \"max_tokens\"`. What should you do?",
      options: ["Retry the same request unchanged in a loop", "Raise `max_tokens` (or shorten the requested output) and treat `max_tokens` stops as failures", "Lower the temperature", "Switch to JSON mode only"],
      answer: 1,
      optionNotes: ["The same limit will truncate again.", null, "Temperature does not change output length limits.", "JSON mode does not help if output is cut off."],
      explanation: "The output is truncated. Give it enough room, request less, and never parse a truncated response as complete.",
    },
    {
      id: "m6-q-shapes",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about provider APIs are correct? (Select all that apply)",
      options: [
        "Anthropic's Messages API returns content as an array of typed blocks",
        "OpenAI Chat Completions returns the text in `choices[0].message.content`",
        "The OpenAI Responses API can chain turns with `previous_response_id`",
        "All providers put the system prompt in the same field",
      ],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Anthropic uses a top-level `system`, Chat Completions a system/developer message, Responses `instructions`."],
      explanation: "The core concepts are shared but field names differ, which is why an adapter layer is useful.",
    },
    {
      id: "m6-q-sse",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A network chunk from an SSE stream always contains exactly one complete event.",
      answer: false,
      explanation: "Chunks are arbitrary: they can contain partial events or several events. Parsers must buffer until a blank line.",
    },
    {
      id: "m6-q-retry",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why add random jitter to retry delays?",
      options: ["To make retries faster", "To prevent many clients from retrying in sync and overloading the service again", "To reduce token usage", "Because providers require it"],
      answer: 1,
      explanation: "Synchronised retries create load spikes (thundering herd). Jitter spreads them out.",
    },
    {
      id: "m6-q-structured",
      format: "single",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statement about schema-constrained structured outputs is true?",
      options: [
        "They guarantee factually correct values",
        "They guarantee the output conforms to the (supported subset of the) schema, unless generation is refused or truncated",
        "They work by retrying until validation passes",
        "They make validation in application code unnecessary",
      ],
      answer: 1,
      explanation: "Constrained decoding guarantees form, not truth, and refusals or truncation still need handling, so application-side validation remains essential.",
    },
  ],
  assignment: {
    title: "Build a provider-neutral LLM client with streaming and structured output",
    brief: "Implement a small TypeScript/JavaScript client library that works against fake providers locally (and optionally real APIs) and encapsulates the production concerns from this module.",
    requirements: [
      "Adapters that turn a neutral `{ system, messages, maxTokens }` request into Anthropic Messages and OpenAI Chat Completions request bodies, and normalise both response shapes to `{ text, stopReason, usage }`",
      "A retry wrapper with capped exponential backoff, jitter, `retry-after` support and a retryable-status allowlist",
      "An incremental SSE parser plus accumulators for Anthropic events and Chat Completions chunks (including `[DONE]`)",
      "A `generateStructured(schema, prompt)` function that checks the stop reason, validates against a JSON Schema and retries with error feedback",
      "A usage ledger that records tokens and illustrative cost per feature",
    ],
    acceptanceCriteria: [
      "Unit tests feed the SSE parser the same stream split at every possible position and get identical results",
      "A 400 error is not retried; a sequence of 429, 503, success succeeds on the third call",
      "Truncated (`max_tokens`) responses are reported as errors, never parsed as complete",
      "Invalid structured output triggers at most N retries with validation messages included in the follow-up prompt",
    ],
    stretchGoals: [
      "Add an AbortController-based cancel function and verify no further events are processed after abort",
      "Add a Responses API adapter and a streaming accumulator for `response.output_text.delta` events",
    ],
  },
  summary: [
    "All major LLM APIs share a core: instructions + messages + limits in; content, stop reason and usage out.",
    "Production calls need stop-reason checks, retries with backoff and jitter, key hygiene and usage accounting.",
    "Streaming uses SSE; robust clients buffer to event boundaries, accumulate deltas by index and support cancellation.",
    "Structured outputs use constrained decoding to guarantee schema conformance, but validation and business rules still live in your code.",
  ],
};

export default llmApis;
