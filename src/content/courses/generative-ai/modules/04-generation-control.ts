import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Sampling, temperature and top-p                                  */
/* -------------------------------------------------------------------------- */

const samplingTemperatureTopP: Lesson = {
  slug: "sampling-temperature-top-p",
  title: "Sampling: Temperature, Top-k and Top-p",
  level: "intermediate",
  minutes: 40,
  summary: "Turn a model's logits into an actual next token: softmax with temperature, greedy decoding, top-k and nucleus (top-p) sampling, penalties, stop sequences and why outputs are still not perfectly reproducible.",
  objectives: [
    "Explain how logits become a probability distribution over the vocabulary",
    "Predict the effect of temperature on that distribution and on output style",
    "Implement greedy, top-k and top-p (nucleus) selection",
    "Use a seeded pseudo-random generator to make sampling reproducible in tests",
    "Choose generation parameters (max tokens, stop sequences, penalties) for a given task",
    "Explain why identical requests can still produce different outputs",
  ],
  keyConcepts: ["Logits", "Softmax", "Temperature", "Greedy decoding", "Top-k", "Top-p / nucleus sampling", "Seeded PRNG", "Max tokens", "Stop sequences", "Frequency and presence penalties", "Non-determinism"],

  what: `At every step an LLM outputs a **logit** (an unbounded score) for each token in its vocabulary. The model does not choose a token; a separate **decoding** (sampling) step does, and you control it through request parameters:

- **Temperature** reshapes the distribution: low values make it sharper (more predictable), high values flatter (more varied).
- **Greedy decoding** always takes the most likely token.
- **Top-k** keeps only the k most likely tokens before sampling.
- **Top-p (nucleus)** keeps the smallest set of most-likely tokens whose probabilities add up to at least p.
- **Max tokens**, **stop sequences** and **frequency/presence penalties** limit length, end output at a marker, and discourage repetition.

These knobs do not make a model smarter; they decide how adventurous it is when choosing among the options it already considers plausible.`,

  why: `The same model can be a precise data extractor or a brainstorming partner depending on decoding:

- **Extraction, classification, code**: you want consistent, highest-likelihood answers. Low temperature reduces random variation and odd formatting.
- **Creative writing, ideation, synthetic data**: greedy decoding is repetitive and bland; sampling with moderate temperature produces diversity.
- **Cost and latency control**: \`max_tokens\` and stop sequences cap how much you pay for and wait for.
- **Testing and debugging**: knowing *where* randomness enters lets you build reproducible tests (fixed seeds in simulations, recorded responses for real APIs) and explains why a prompt that "worked yesterday" produced something else today.

Misunderstanding sampling leads to classic bugs: setting temperature to 0 and assuming outputs are guaranteed identical, or turning temperature up to "make the model more creative" and getting incoherent text.`,

  how: `For one decoding step:

1. **Logits** \`z\` arrive from the model's output head (module *Embeddings, Attention and Transformers*).
2. **Penalties** (optional) lower the logits of tokens already generated.
3. **Temperature**: divide every logit by \`T\`: \`z' = z / T\`. \`T < 1\` stretches differences, \`T > 1\` shrinks them. \`T → 0\` approaches greedy decoding.
4. **Softmax** converts \`z'\` into probabilities \`p\`.
5. **Truncation**: top-k keeps the k largest probabilities; top-p sorts tokens by probability and keeps the shortest prefix whose cumulative mass reaches p. Remaining probabilities are **renormalised** to sum to 1.
6. **Draw**: pick a uniform random number \`r ∈ [0, 1)\` and walk the cumulative distribution until it exceeds \`r\`.
7. **Append and check**: add the token to the output; stop if it is the end-of-sequence token, completes a **stop sequence**, or \`max_tokens\` is reached.

Steps 2–6 are cheap compared with the forward pass, which is why providers can expose them as simple request parameters.`,

  subtopics: [
    {
      title: "Logits and softmax",
      body: `Logits are raw scores, one per vocabulary token. Only their **differences** matter: adding the same constant to all logits does not change the probabilities. Softmax \`pᵢ = exp(zᵢ) / Σ exp(zⱼ)\` makes every probability positive and the total 1.

Because the vocabulary is large (often 100k+ tokens), the distribution has a long tail of tokens with tiny but non-zero probability. Most truncation methods exist to keep sampling away from that tail, where nonsense lives.`,
    },
    {
      title: "Temperature",
      body: `Dividing logits by \`T\` before softmax changes the **shape** but never the **order** of probabilities:

| Temperature | Effect | Typical use |
|---|---|---|
| 0 (or very low) | nearly always the top token | extraction, classification, deterministic-ish code |
| 0.3–0.8 | focused but some variation | assistants, summaries |
| ~1.0 | the model's raw distribution | general chat, default in many APIs |
| > 1.0 | flatter, more surprising, risk of incoherence | brainstorming, diverse samples |

Providers document their own ranges and defaults (some cap temperature at 1, others allow up to 2). Exactly \`T = 0\` is implemented as greedy (argmax) rather than a division by zero.`,
      code: {
        language: "javascript",
        code: `function softmaxWithTemperature(logits, T) {
  const scaled = logits.map((z) => z / T);
  const max = Math.max(...scaled);
  const exps = scaled.map((z) => Math.exp(z - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}`,
      },
    },
    {
      title: "Greedy, top-k and top-p (nucleus) sampling",
      body: `- **Greedy**: argmax at every step. Deterministic for a given model and input, but prone to repetitive loops and generic phrasing in long outputs.
- **Top-k**: keep the k most likely tokens. Simple, but a fixed k is too many when the model is confident (one sensible option) and too few when it is uncertain (many sensible options).
- **Top-p (nucleus)**: keep tokens in descending order until their cumulative probability reaches p (for example 0.9). The candidate set **adapts**: small when the model is confident, large when it is not.

Temperature is applied first, then truncation. A common recommendation in provider docs is to tune **either** temperature **or** top-p, not both at once, because their effects compound and become hard to reason about.`,
    },
    {
      title: "Seeds and pseudo-random numbers",
      body: `Sampling needs random numbers. A **pseudo-random number generator (PRNG)** produces a deterministic sequence from a **seed**: same seed, same sequence, same sampled tokens. The examples in this lesson use *mulberry32*, a tiny 32-bit PRNG, so their output is reproducible and testable.

Some APIs accept a \`seed\` parameter to make sampling *more* repeatable, typically documented as **best effort**.`,
      code: {
        language: "javascript",
        code: `function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; // [0, 1)
  };
}`,
      },
    },
    {
      title: "Max tokens and stop sequences",
      body: `- **Max tokens** (\`max_tokens\`, \`max_output_tokens\` or similar) caps the number of generated tokens. Hitting it cuts the answer mid-sentence and the API reports a stop reason such as \`"max_tokens"\` or \`"length"\`. Always check the stop reason; a truncated JSON object is invalid JSON.
- **Stop sequences** end generation as soon as the output would contain a given string (for example \`"\\n\\nUser:"\` or \`"</answer>"\`). The stop string itself is usually not included in the returned text.
- The model can also end naturally by emitting its **end-of-sequence** token (stop reason such as \`"end_turn"\` or \`"stop"\`).`,
    },
    {
      title: "Frequency and presence penalties",
      body: `Some APIs expose penalties that subtract from the logits of tokens that already appeared:

- **Presence penalty**: a flat amount for any token that has appeared at least once. Encourages new topics.
- **Frequency penalty**: an amount proportional to how many times the token appeared. Discourages verbatim repetition.

Formula used by several APIs: \`z'ᵢ = zᵢ − count(i) × frequency_penalty − (count(i) > 0 ? 1 : 0) × presence_penalty\`. Large penalties damage output that legitimately repeats words, such as code (\`const\`, \`return\`) or JSON keys. Not every provider offers them.`,
    },
    {
      title: "Why outputs are still not perfectly reproducible",
      body: `Even with temperature 0 or a fixed seed, identical requests can produce different text:

- **Floating-point non-associativity**: GPUs sum numbers in different orders depending on batch size and kernel choice, so logits can differ in the last bits. When two tokens are nearly tied, the argmax can flip, and every later token diverges.
- **Batching and load**: your request is batched with other users' requests, which changes the kernels used.
- **Model and infrastructure updates** behind the same model alias.
- **Hidden sampling defaults** and server-side features you do not control.

Design for variation: validate outputs, use structured outputs, pin model versions where offered, and evaluate on many samples rather than one.`,
    },
  ],

  syntax: {
    body: "Typical decoding parameters on a chat request. Parameter names, ranges and availability differ by provider and model; check the API reference for the model you use. Not runnable here (no network).",
    code: {
      language: "typescript",
      code: `// Anthropic Messages API style
await anthropic.messages.create({
  model: MODEL_ID,               // model names change frequently; read from config
  max_tokens: 512,               // required: hard cap on output tokens
  temperature: 0.2,              // lower = more focused
  stop_sequences: ["</answer>"],
  messages: [{ role: "user", content: "Summarise the ticket in one sentence." }],
});
// response.stop_reason: "end_turn" | "max_tokens" | "stop_sequence" | "tool_use" | ...

// OpenAI Chat Completions style
await openai.chat.completions.create({
  model: MODEL_ID,
  messages: [{ role: "user", content: "Suggest five product names." }],
  temperature: 1.0,
  top_p: 1,
  max_completion_tokens: 200,
  stop: ["\\n\\n"],
  frequency_penalty: 0.5,
  seed: 42,                      // best-effort reproducibility where supported
});
// choices[0].finish_reason: "stop" | "length" | "tool_calls" | ...`,
    },
  },

  examples: [
    {
      id: "temperature-effect",
      title: "Temperature reshapes the distribution but keeps the order",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const tokens = ["Paris", "Lyon", "France", "banana"];
const logits = [4.0, 2.0, 1.5, -1.0];

function softmaxWithTemperature(logits, T) {
  const scaled = logits.map((z) => z / T);
  const max = Math.max(...scaled);
  const exps = scaled.map((z) => Math.exp(z - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

for (const T of [0.5, 1.0, 2.0]) {
  const p = softmaxWithTemperature(logits, T);
  console.log("T=" + T.toFixed(1) + "  " + tokens.map((t, i) => t + "=" + p[i].toFixed(3)).join("  "));
}`,
      expectedOutput: `T=0.5  Paris=0.976  Lyon=0.018  France=0.007  banana=0.000
T=1.0  Paris=0.817  Lyon=0.111  France=0.067  banana=0.006
T=2.0  Paris=0.576  Lyon=0.212  France=0.165  banana=0.047`,
      explanation: "At T=0.5 the top token takes almost all the mass; at T=2.0 even *banana* gets a real chance. The ranking never changes, only how much probability the runners-up receive. This is why high temperatures produce more surprising text: tail tokens become reachable.",
    },
    {
      id: "greedy-topk-topp",
      title: "Greedy, top-k and top-p candidate sets",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function candidates(probs, { k = Infinity, p = 1 } = {}) {
  const sorted = probs.map((prob, id) => ({ id, prob })).sort((a, b) => b.prob - a.prob);
  const kept = [];
  let cumulative = 0;
  for (const c of sorted) {
    if (kept.length >= k || cumulative >= p) break;
    kept.push(c);
    cumulative += c.prob;
  }
  const total = kept.reduce((s, c) => s + c.prob, 0);
  return kept.map((c) => c.id + ":" + (c.prob / total).toFixed(2)); // renormalised
}

const confident = [0.85, 0.08, 0.04, 0.02, 0.01];
const uncertain = [0.25, 0.22, 0.2, 0.18, 0.15];

console.log("greedy      ", candidates(confident, { k: 1 }));
console.log("top-k=3     ", candidates(confident, { k: 3 }));
console.log("top-p=0.9   ", candidates(confident, { p: 0.9 }));
console.log("top-p=0.9 (uncertain)", candidates(uncertain, { p: 0.9 }));`,
      expectedOutput: `greedy       [ '0:1.00' ]
top-k=3      [ '0:0.88', '1:0.08', '2:0.04' ]
top-p=0.9    [ '0:0.91', '1:0.09' ]
top-p=0.9 (uncertain) [ '0:0.25', '1:0.22', '2:0.20', '3:0.18', '4:0.15' ]`,
      explanation: "Top-k always keeps 3 tokens, even when the model is confident and tokens 1 and 2 are near-noise. Top-p keeps only 2 tokens for the confident distribution but 5 for the uncertain one: the nucleus adapts to the model's confidence. Kept probabilities are renormalised so they sum to 1 before drawing.",
    },
    {
      id: "seeded-sampling",
      title: "Reproducible sampling with a seeded PRNG",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sample(probs, rand) {
  const r = rand();
  let cumulative = 0;
  for (let i = 0; i < probs.length; i++) {
    cumulative += probs[i];
    if (r < cumulative) return i;
  }
  return probs.length - 1; // guard against rounding
}

function softmaxT(logits, T) {
  const s = logits.map((z) => z / T);
  const m = Math.max(...s);
  const e = s.map((z) => Math.exp(z - m));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / sum);
}

const words = ["great", "good", "fine", "okay", "weird"];
const logits = [2.0, 1.5, 0.8, 0.3, -0.5];

function run(T, seed) {
  const rand = mulberry32(seed);
  const probs = softmaxT(logits, T);
  return Array.from({ length: 8 }, () => words[sample(probs, rand)]).join(" ");
}

console.log("T=0.2 seed=7 : " + run(0.2, 7));
console.log("T=1.5 seed=7 : " + run(1.5, 7));
console.log("T=1.5 seed=7 : " + run(1.5, 7) + "   (same seed, same output)");
console.log("T=1.5 seed=8 : " + run(1.5, 8));`,
      expectedOutput: `T=0.2 seed=7 : great great good great great great great great
T=1.5 seed=7 : great great weird fine good good good great
T=1.5 seed=7 : great great weird fine good good good great   (same seed, same output)
T=1.5 seed=8 : great good great fine good good okay great`,
      explanation: "Sampling walks the cumulative distribution with a random number. With a seeded PRNG the same seed always yields the same sequence, which makes simulations and unit tests deterministic. Low temperature collapses nearly every draw onto the top word; high temperature spreads draws across the vocabulary. Real APIs add GPU-level non-determinism on top, so a seed there is best effort.",
    },
    {
      id: "decode-loop",
      title: "Real-world: a decoding loop with penalties, stop sequences and max tokens",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// A fake "model" that loves to repeat itself. Returns logits for the next token.
const vocab = ["buy", "now", "!", "great", "deal", "<END>"];
function fakeModel(history) {
  const last = history[history.length - 1];
  if (last === "buy") return [0.0, 3.0, 0.5, 0.2, 0.2, -2];
  if (last === "now") return [2.5, 0.0, 2.0, 0.5, 0.5, -2];
  if (last === "!") return [2.6, 0.1, 0.0, 1.0, 0.4, 0.5];
  if (last === "great") return [0.0, 0.0, 0.2, 0.0, 3.0, 0.0];
  return [0.5, 0.2, 1.0, 0.3, 0.0, 2.0];
}

function generate({ maxTokens, frequencyPenalty = 0, presencePenalty = 0, stop = [] }) {
  const out = ["buy"];
  for (let step = 0; step < maxTokens; step++) {
    const counts = {};
    out.forEach((t) => (counts[t] = (counts[t] || 0) + 1));
    const logits = fakeModel(out).map((z, i) => {
      const c = counts[vocab[i]] || 0;
      return z - c * frequencyPenalty - (c > 0 ? presencePenalty : 0);
    });
    const next = vocab[logits.indexOf(Math.max(...logits))]; // greedy for clarity
    if (next === "<END>") return { text: out.join(" "), stopReason: "end_turn" };
    out.push(next);
    const text = out.join(" ");
    for (const s of stop) {
      if (text.endsWith(s)) return { text: text.slice(0, -s.length).trim(), stopReason: "stop_sequence" };
    }
  }
  return { text: out.join(" "), stopReason: "max_tokens" };
}

console.log(generate({ maxTokens: 6 }));
console.log(generate({ maxTokens: 20, frequencyPenalty: 1.0 }));
console.log(generate({ maxTokens: 20, frequencyPenalty: 1.0, stop: ["deal"] }));`,
      expectedOutput: `{ text: 'buy now buy now buy now buy', stopReason: 'max_tokens' }
{ text: 'buy now ! buy now ! great deal', stopReason: 'end_turn' }
{ text: 'buy now ! buy now ! great', stopReason: 'stop_sequence' }`,
      explanation: "Greedy decoding on a repetitive model loops until `max_tokens` cuts it off, and the stop reason tells the caller the text is incomplete. A frequency penalty lowers the logits of already-used tokens, so the model is pushed out of the loop towards new tokens (`great`, `deal`) and finally to `<END>`, a natural `end_turn`. A stop sequence ends generation as soon as the marker appears and strips it from the text. In real APIs you read these outcomes from `stop_reason` / `finish_reason` and handle each case explicitly.",
    },
  ],

  visualization: {
    id: "ai-sampling",
    caption: "Move the temperature slider and watch the bar chart of token probabilities sharpen or flatten. Then switch on top-k or top-p and see which tokens are cut from the candidate set and how the remaining bars are renormalised.",
  },

  internals: `### Where sampling happens

Sampling runs on the inference server after the forward pass, usually on the GPU as a few small vector operations over the vocabulary. Engines implement it as a chain of **logits processors** (penalties, temperature, top-k, top-p, sometimes min-p or grammar constraints) followed by a draw. **Structured outputs** (module *LLM APIs*) plug into the same place: a grammar or JSON schema masks out tokens that would make the output invalid, by setting their logits to −∞ before sampling.

### Batch effects and determinism

- GPU matrix multiplications split sums across threads; floating-point addition is not associative, so the order of accumulation affects the last bits.
- Production servers use **continuous batching**: the batch composition changes every step depending on other users' traffic, which can change kernel choices and therefore the logits.
- Near-ties between top tokens turn these tiny differences into different text. Once one token differs, everything after it is conditioned on a different prefix.

### Other decoding strategies

- **Beam search** keeps the B best partial sequences by total log-probability. Useful in translation; rarely used for chat because it favours short, generic text.
- **Min-p** keeps tokens whose probability is at least a fraction of the top token's probability, an alternative to top-p offered by some open-source engines.
- **Speculative decoding** changes *how fast* tokens are produced (a draft model proposes, the large model verifies) without changing the output distribution.

> [!NOTE]
> Parameter names, defaults and valid ranges change between providers and model generations; some newer reasoning-oriented models restrict or ignore sampling parameters entirely. Check the current API reference instead of relying on remembered values.`,

  mistakes: [
    {
      title: "Assuming temperature 0 means identical outputs forever",
      explanation: "Temperature 0 removes sampling randomness, but floating-point and batching effects can still change logits slightly, and model updates behind an alias change behaviour. Tests that compare exact strings will flake. Validate structure and meaning instead, and pin model versions where your provider allows it.",
      wrong: { language: "javascript", code: `const answer = await ask(prompt, { temperature: 0 });
expect(answer).toBe("The capital of France is Paris."); // brittle` },
      right: { language: "javascript", code: `const answer = await ask(prompt, { temperature: 0 });
expect(answer.toLowerCase()).toContain("paris");          // checks meaning` },
    },
    {
      title: "Ignoring the stop reason",
      explanation: "If generation stopped because `max_tokens` was reached, the text is incomplete. Parsing it as JSON or showing it as a full answer causes subtle failures. Branch on the stop reason.",
      wrong: { language: "javascript", code: `const data = JSON.parse(response.content[0].text);` },
      right: { language: "javascript", code: `if (response.stop_reason === "max_tokens") {
  throw new Error("Output truncated: raise max_tokens or ask for a shorter answer");
}
const data = JSON.parse(response.content[0].text);` },
    },
    {
      title: "Cranking temperature for creativity",
      explanation: "High temperatures make tail tokens likely, and one bad token derails everything after it. For variety, prefer moderate temperature with top-p, several samples, or prompting for diverse options.",
    },
    {
      title: "Tuning temperature and top-p together blindly",
      explanation: "Both narrow or widen the candidate set, and their effects compound. Change one at a time while measuring output quality on an evaluation set; many provider docs recommend adjusting only one of them.",
    },
  ],

  bestPractices: [
    "Use low temperature for extraction, classification and code; moderate temperature for open-ended writing.",
    "Always set `max_tokens` deliberately and handle the 'truncated' stop reason in code.",
    "Use stop sequences or structured outputs instead of post-hoc string cutting to delimit answers.",
    "Use seeded PRNGs in simulations and recorded responses (fixtures) in tests; never assert exact strings from live models.",
    "Tune one decoding parameter at a time and measure on an evaluation set (module *Production LLM Systems*).",
    "Keep decoding parameters in configuration, versioned alongside prompts, so you can roll them back.",
  ],

  interview: [
    {
      question: "What does temperature do mathematically?",
      answer: "It divides the logits by T before the softmax. T < 1 increases the gaps between logits, concentrating probability on the top tokens; T > 1 shrinks the gaps, flattening the distribution. The ranking of tokens never changes. T = 0 is implemented as greedy argmax.",
      level: "beginner",
    },
    {
      question: "Explain top-p sampling and why it is often preferred to top-k.",
      answer: "Top-p sorts tokens by probability and keeps the smallest prefix whose cumulative probability reaches p, then renormalises and samples. Unlike a fixed k, the candidate set adapts: when the model is confident only one or two tokens survive, and when it is uncertain many do. This avoids both sampling junk in confident steps and over-restricting in uncertain ones.",
      level: "intermediate",
    },
    {
      question: "Why might an API return different outputs for identical requests at temperature 0?",
      answer: "GPU floating-point arithmetic is not associative, and server-side batching changes reduction order and kernels, so logits vary in their last bits. When two tokens are nearly tied, the argmax can flip, and the rest of the generation diverges. Model or infrastructure updates behind an alias also change behaviour. Seeds are best effort for the same reasons.",
      level: "advanced",
    },
    {
      question: "How do frequency and presence penalties differ?",
      answer: "Both subtract from the logits of tokens that already appeared. Presence penalty is a flat amount once a token has appeared at all, encouraging new topics; frequency penalty scales with the number of occurrences, discouraging verbatim repetition. Both can harm outputs that need repetition, such as code or JSON.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "gen-temperature",
      title: "Softmax with temperature (and greedy at T = 0)",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `probabilities(logits, T)` returning the softmax of `logits / T`, each value rounded to 3 decimals. When `T === 0`, return a one-hot array with `1` at the index of the largest logit (first one on ties) and `0` elsewhere.",
      requirements: ["Divide logits by T before softmax", "Use a numerically stable softmax", "T === 0 returns a one-hot greedy distribution", "Round to 3 decimals"],
      input: "probabilities([2, 1, 0], 1)",
      expectedOutput: "[0.665, 0.245, 0.09]",
      starter: `function probabilities(logits, T) {
  const exps = logits.map((z) => Math.exp(z));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}
`,
      hints: [
        "Handle `T === 0` first: find the index of the max with `logits.indexOf(Math.max(...logits))`.",
        "Otherwise scale: `const s = logits.map((z) => z / T)` and subtract `Math.max(...s)` before `Math.exp`.",
        "Round each probability with `Math.round(p * 1000) / 1000`.",
      ],
      tests: [
        { description: "T = 1", call: "probabilities([2, 1, 0], 1)", expected: [0.665, 0.245, 0.09] },
        { description: "T = 0.5 sharpens", call: "probabilities([2, 1, 0], 0.5)", expected: [0.867, 0.117, 0.016] },
        { description: "T = 2 flattens", call: "probabilities([2, 1, 0], 2)", expected: [0.506, 0.307, 0.186] },
        { description: "T = 0 is greedy", call: "probabilities([0.1, 3, 2.9], 0)", expected: [0, 1, 0] },
        { description: "large logits are stable", call: "probabilities([1000, 1000], 1)", expected: [0.5, 0.5], hidden: true },
      ],
      solution: `function probabilities(logits, T) {
  if (T === 0) {
    const best = logits.indexOf(Math.max(...logits));
    return logits.map((_, i) => (i === best ? 1 : 0));
  }
  const scaled = logits.map((z) => z / T);
  const max = Math.max(...scaled);
  const exps = scaled.map((z) => Math.exp(z - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => Math.round((e / sum) * 1000) / 1000);
}`,
      explanation: "Dividing by T before the softmax is the whole of temperature. As T shrinks the distribution approaches one-hot, so T = 0 is defined as greedy argmax rather than dividing by zero. Subtracting the max keeps `Math.exp` from overflowing for large logits.",
    },
    {
      kind: "code",
      id: "gen-top-p",
      title: "Nucleus (top-p) filtering",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `topP(probs, p)` that returns the **indices** of the tokens kept by nucleus sampling, in descending probability order: keep adding the most likely remaining token until the cumulative probability is **at least** `p`. Always keep at least one token. Break probability ties by lower index first.",
      requirements: ["Sort by probability descending (ties: lower index first)", "Stop once cumulative probability >= p", "Return indices, not probabilities", "Keep at least one token"],
      input: "topP([0.1, 0.6, 0.3], 0.8)",
      expectedOutput: "[1, 2]",
      starter: `function topP(probs, p) {
  return probs.map((_, i) => i);
}
`,
      hints: [
        "Build `probs.map((prob, i) => ({ prob, i }))` and sort with `(a, b) => b.prob - a.prob || a.i - b.i`.",
        "Loop, push each index and add its probability; break when the running total is >= p.",
        "Use a small tolerance (`>= p - 1e-9`) to avoid floating-point surprises such as 0.1 + 0.2.",
      ],
      tests: [
        { description: "keeps the nucleus", call: "topP([0.1, 0.6, 0.3], 0.8)", expected: [1, 2] },
        { description: "confident model keeps one token", call: "topP([0.95, 0.03, 0.02], 0.9)", expected: [0] },
        { description: "uncertain model keeps many", call: "topP([0.25, 0.25, 0.25, 0.25], 0.7)", expected: [0, 1, 2] },
        { description: "p = 1 keeps everything", call: "topP([0.5, 0.2, 0.3], 1)", expected: [0, 2, 1] },
        { description: "floating-point tolerance", call: "topP([0.1, 0.2, 0.7], 0.3)", expected: [2], hidden: true },
      ],
      solution: `function topP(probs, p) {
  const sorted = probs
    .map((prob, i) => ({ prob, i }))
    .sort((a, b) => b.prob - a.prob || a.i - b.i);
  const kept = [];
  let cumulative = 0;
  for (const { prob, i } of sorted) {
    kept.push(i);
    cumulative += prob;
    if (cumulative >= p - 1e-9) break;
  }
  return kept;
}`,
      explanation: "The nucleus is the shortest high-probability prefix whose mass reaches p. Because tokens are added before checking, at least one token is always kept. The tolerance matters: summing floating-point probabilities can land a hair below p (for example `0.1 + 0.2` is `0.30000000000000004`, and other sums fall just short), which would otherwise keep an extra token.",
    },
    {
      kind: "code",
      id: "gen-seeded-sample",
      title: "Deterministic sampling from a distribution",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `sampleIndex(probs, r)` that, given probabilities summing to 1 and a number `r` in `[0, 1)`, returns the first index whose **cumulative** probability is strictly greater than `r`. If rounding leaves no such index, return the last index. Then write `sampleMany(probs, rs)` that maps an array of random numbers to sampled indices.",
      requirements: ["Walk the cumulative distribution", "Return the first index with cumulative > r", "Fall back to the last index", "`sampleMany` reuses `sampleIndex`"],
      input: "sampleIndex([0.5, 0.3, 0.2], 0.6)",
      expectedOutput: "1",
      starter: `function sampleIndex(probs, r) {
  return 0;
}

function sampleMany(probs, rs) {
  return [];
}
`,
      hints: [
        "Keep a running `cumulative` sum and compare it with `r` after adding each probability.",
        "r = 0.6 with [0.5, 0.3, 0.2]: cumulative 0.5 is not > 0.6; 0.8 is, so return 1.",
        "`sampleMany` is just `rs.map((r) => sampleIndex(probs, r))`.",
      ],
      tests: [
        { description: "middle bucket", call: "sampleIndex([0.5, 0.3, 0.2], 0.6)", expected: 1 },
        { description: "first bucket", call: "sampleIndex([0.5, 0.3, 0.2], 0)", expected: 0 },
        { description: "last bucket", call: "sampleIndex([0.5, 0.3, 0.2], 0.95)", expected: 2 },
        { description: "many draws", call: "sampleMany([0.7, 0.2, 0.1], [0.1, 0.75, 0.95, 0.69])", expected: [0, 1, 2, 0] },
        { description: "rounding fallback", call: "sampleIndex([0.33, 0.33, 0.33], 0.999)", expected: 2, hidden: true },
      ],
      solution: `function sampleIndex(probs, r) {
  let cumulative = 0;
  for (let i = 0; i < probs.length; i++) {
    cumulative += probs[i];
    if (cumulative > r) return i;
  }
  return probs.length - 1;
}

function sampleMany(probs, rs) {
  return rs.map((r) => sampleIndex(probs, r));
}`,
      explanation: "This is inverse-transform sampling: each index owns a slice of [0, 1) whose width equals its probability, and a uniform `r` lands in slice i with probability pᵢ. Separating the random number from the sampling logic makes the function pure and trivially testable; in production `r` comes from a (seeded) PRNG.",
    },
  ],

  quiz: [
    {
      id: "gen-q-temp-order",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Changing the temperature can change which token is the most likely one.",
      answer: false,
      explanation: "Dividing all logits by the same positive T preserves their order, so the most likely token stays the same. Only the spread of probabilities changes.",
    },
    {
      id: "gen-q-topp",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Probabilities are `[0.5, 0.25, 0.15, 0.1]` (already sorted). With top-p = 0.8, how many tokens are kept?",
      options: ["1", "2", "3", "4"],
      answer: 2,
      optionNotes: ["0.5 < 0.8, so more tokens are needed.", "0.75 is still below 0.8.", null, "The cumulative mass reaches 0.9 after three tokens, so the fourth is cut."],
      explanation: "Cumulative sums: 0.5, 0.75, 0.9. The third token is the first to bring the total to at least 0.8, so three tokens form the nucleus.",
    },
    {
      id: "gen-q-task",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "You extract invoice fields into JSON. Which settings are most appropriate?",
      options: ["temperature 1.5, top-p 1", "temperature 0–0.2 plus structured outputs", "temperature 1 with a high presence penalty", "Any settings; decoding does not matter for extraction"],
      answer: 1,
      optionNotes: ["High temperature adds variation and formatting errors.", null, "Penalties would discourage repeating JSON keys and punctuation.", "Decoding strongly affects consistency."],
      explanation: "Extraction wants the most likely, consistent answer. Low temperature reduces variance and structured outputs guarantee the shape.",
    },
    {
      id: "gen-q-stop",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A service occasionally crashes on `JSON.parse` of model output. Logs show the stop reason was `max_tokens` for every failure. What is the root cause?",
      options: ["The model ignored the JSON instruction", "Generation was cut off before the JSON closed", "Temperature was too low", "The stop sequence was included in the output"],
      answer: 1,
      optionNotes: ["The stop reason points to length, not instruction following.", null, "Low temperature does not truncate output.", "That would be stop_sequence, not max_tokens."],
      explanation: "Hitting `max_tokens` truncates the output mid-structure. Check the stop reason before parsing, raise the limit or request shorter output.",
    },
    {
      id: "gen-q-nondet",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which factors can make identical temperature-0 requests return different text? (Select all that apply)",
      options: [
        "Floating-point non-associativity on GPUs",
        "Server-side batching with other requests",
        "Model updates behind the same alias",
        "The softmax function being random",
      ],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Softmax is a deterministic function."],
      explanation: "Tiny numeric differences from reduction order and batching can flip near-ties, and models behind an alias can change. Softmax itself is deterministic.",
    },
    {
      id: "gen-q-penalty",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which penalty grows with the number of times a token has already appeared? (one word, e.g. 'xxx penalty' → xxx)",
      accepted: ["frequency", "frequency penalty"],
      explanation: "The frequency penalty is proportional to the count; the presence penalty is a flat amount once the token has appeared.",
    },
  ],

  recap: [
    "The model outputs logits; decoding turns them into a token.",
    "Temperature divides logits by T: lower is sharper, higher is flatter, order never changes; T = 0 means greedy.",
    "Top-k keeps a fixed number of candidates; top-p keeps an adaptive nucleus reaching cumulative probability p.",
    "Seeded PRNGs make simulated sampling reproducible; real APIs are only best-effort reproducible.",
    "max_tokens, stop sequences and stop reasons control and report how generation ended.",
    "Penalties reduce repetition but can damage code and structured output.",
  ],

  flashcards: [
    { id: "gen-fc-temp", kind: "definition", front: "Temperature", back: "A divisor applied to logits before softmax. T < 1 sharpens, T > 1 flattens; T = 0 is treated as greedy." },
    { id: "gen-fc-topp", kind: "concept", front: "Top-p (nucleus) sampling", back: "Keep the smallest set of most-likely tokens whose cumulative probability ≥ p, renormalise, then sample." },
    { id: "gen-fc-stop", kind: "mistake", front: "Why check the stop reason?", back: "`max_tokens`/`length` means the output is truncated and may be incomplete or invalid JSON." },
    { id: "gen-fc-seed", kind: "interview", front: "Does temperature 0 guarantee identical output?", back: "No. GPU floating-point effects, batching and model updates can still change outputs." },
    { id: "gen-fc-greedy", kind: "concept", front: "Downside of greedy decoding for long text", back: "Repetitive loops and generic phrasing, because it never explores lower-probability continuations." },
  ],

  references: [
    { label: "Holtzman et al. (2019): The Curious Case of Neural Text Degeneration (nucleus sampling)", url: "https://arxiv.org/abs/1904.09751" },
    { label: "Anthropic API reference: Messages", url: "https://docs.anthropic.com/en/api/messages" },
    { label: "OpenAI API reference: Chat Completions", url: "https://platform.openai.com/docs/api-reference/chat" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Context windows                                                  */
/* -------------------------------------------------------------------------- */

const contextWindows: Lesson = {
  slug: "context-windows",
  title: "Context Windows: Budgeting, Truncation and Long-Context Behaviour",
  level: "intermediate",
  minutes: 35,
  summary: "Treat the context window as a token budget shared by instructions, history, documents and the answer; estimate tokens, truncate safely, place information where the model uses it, and control cost and latency.",
  objectives: [
    "Define the context window and explain that input and output share it",
    "Estimate token counts and know when estimates are not good enough",
    "Implement a token budget that reserves room for the response",
    "Apply truncation strategies that keep the system prompt and the most relevant content",
    "Explain 'lost in the middle' and order context accordingly",
    "Estimate cost and latency from token counts and explain prompt caching",
  ],
  keyConcepts: ["Context window", "Input tokens", "Output tokens", "Token budget", "Truncation", "Sliding window", "Summarisation", "Lost in the middle", "Prompt caching", "Cost per token", "Time to first token"],

  what: `The **context window** is the maximum number of tokens a model can process in one request: everything you send (system prompt, tool definitions, conversation history, retrieved documents, the user's question) **plus** the tokens it generates. Limits vary widely between models, from a few thousand tokens in older models to hundreds of thousands or more in current ones, and they change frequently, so always read the model's documentation.

LLM APIs are **stateless**: the model remembers nothing between requests. A "conversation" is your application re-sending the history every turn. The context window is therefore a **budget** you must manage on every call.`,

  why: `Context management is one of the most common sources of production bugs and cost overruns:

- Exceed the window and the API rejects the request, or a client library silently drops content.
- Fill the window with input and there is no room left for the answer, which gets cut off.
- Long conversations grow linearly in tokens per turn, so **total** spend grows roughly quadratically over a session.
- Bigger contexts mean slower responses (prefill time) and, past a point, *worse* answers: models use information at the start and end of a long context more reliably than information in the middle.

A deliberate budget (what goes in, in what order, what gets dropped first) keeps applications reliable, fast and affordable.`,

  how: `1. **Know the limits**: the model's total context window and its maximum output tokens (often a separate, smaller limit).
2. **Reserve the output**: \`inputBudget = contextWindow − maxOutputTokens − safetyMargin\`.
3. **Count tokens**: use the provider's token-counting endpoint or the model's tokenizer for exact numbers; a characters-per-token heuristic only for rough planning.
4. **Assemble by priority**: system prompt and tool definitions (must keep), the current user message (must keep), then retrieved documents and recent history in order of value.
5. **Truncate when over budget**: drop the oldest turns first, keep the system prompt, never cut a message mid-way in a way that breaks pairs (for example a tool call without its result), and optionally replace dropped turns with a **summary** (summarisation-based memory is covered in *AI Agents and Memory*, module 9).
6. **Order for attention**: put the most important material at the beginning or end of the context, not buried in the middle.
7. **Measure**: log input/output tokens per request to track cost and latency.`,

  subtopics: [
    {
      title: "Input and output share one window",
      body: `If a model has a 200,000-token window and you send 199,500 tokens, at most 500 tokens remain for the answer, regardless of what you set \`max_tokens\` to. Some APIs reject requests whose input plus \`max_tokens\` exceeds the window; others cap the output. Many models also have a **maximum output** far smaller than the window.

Reasoning-capable models that produce internal "thinking" tokens usually count those against output limits and billing too. Read the documentation for how a specific model accounts for them.`,
    },
    {
      title: "Estimating and counting tokens",
      body: `Token counts depend on the tokenizer (module *LLMs and Tokens*). Rules of thumb for English prose are roughly **4 characters or ¾ of a word per token**, but code, JSON, numbers, URLs and non-English languages often use considerably more tokens per character.

- Use **heuristics** for dashboards and rough planning.
- Use the provider's **token-counting API** or the model's tokenizer library when a limit is close or when billing must be exact.
- Remember the hidden overhead: role markers, message formatting, tool schemas and images all consume tokens.`,
      code: {
        language: "javascript",
        code: `// Rough planning only: about 4 characters per token for English prose
const estimateTokens = (text) => Math.ceil(text.length / 4);`,
      },
    },
    {
      title: "Truncation strategies",
      body: `When the assembled prompt is too large, decide **what to lose**:

| Strategy | Keeps | Loses | Good for |
|---|---|---|---|
| Drop oldest turns (sliding window) | system prompt, recent turns | early context | chat |
| Summarise old turns | gist of the whole conversation | details, exact wording | long-running assistants |
| Retrieve instead of include | only relevant chunks | everything else | large documents (RAG, module 8) |
| Truncate documents | beginnings of documents | endings | rarely ideal; last resort |

Always keep the system prompt and the latest user message. Keep tool-call/tool-result pairs together, because most APIs reject a tool result whose call was removed.`,
    },
    {
      title: "Lost in the middle",
      body: `Research (Liu et al., 2023, *Lost in the Middle*) found that models answer questions most accurately when the relevant passage is at the **beginning or end** of a long context and least accurately when it is in the middle. Newer models handle long contexts better, but placement effects and degradation with very long inputs are still commonly observed, and "needle in a haystack" tests overstate real-world long-context reasoning.

Practical consequences:

- Put instructions at the start (system prompt) and restate the key question at the end, after long documents.
- Order retrieved chunks so the most relevant are at the edges.
- Prefer sending **less, more relevant** context over sending everything.`,
    },
    {
      title: "Cost and latency",
      body: `APIs bill per token, typically with different prices for input and output tokens (output is usually more expensive). Latency also scales with tokens: **prefill** time grows with input length (time to first token), and **decode** time grows with output length.

Because chat history is re-sent every turn, a 20-turn conversation with 500 tokens per turn sends 500 + 1,000 + … + 10,000 = 105,000 input tokens in total, not 10,000. Prices change frequently and differ by model, so keep them in configuration rather than hard-coding them.`,
    },
    {
      title: "Prompt caching",
      body: `Many providers offer **prompt caching**: when consecutive requests share an identical **prefix** (system prompt, tool definitions, a large document), the server reuses the already-computed attention keys and values for that prefix (the KV cache from the transformer lesson). Cached input tokens are billed at a discount and reduce time to first token.

To benefit, put **stable content first** and variable content (the user's latest message) last. Mechanics differ: some providers cache automatically, others require explicit cache markers, and caches expire after minutes of inactivity. Check the current documentation.`,
    },
  ],

  syntax: {
    body: "A typical budget calculation and a provider token-counting call (the call is a non-runnable sketch; endpoint names differ by provider).",
    code: {
      language: "typescript",
      code: `const CONTEXT_WINDOW = Number(process.env.MODEL_CONTEXT_WINDOW); // from the model docs
const MAX_OUTPUT = 1024;
const SAFETY_MARGIN = 256;                                         // formatting overhead, estimation error
const inputBudget = CONTEXT_WINDOW - MAX_OUTPUT - SAFETY_MARGIN;

// Exact counting via the provider (Anthropic-style example; not runnable here)
const { input_tokens } = await anthropic.messages.countTokens({
  model: MODEL_ID,
  system: systemPrompt,
  messages,
});
if (input_tokens > inputBudget) messages = truncateOldest(messages, inputBudget);`,
    },
  },

  examples: [
    {
      id: "budget-basic",
      title: "Estimating tokens and checking the budget",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const CONTEXT_WINDOW = 8000;   // a small window for the demo
const MAX_OUTPUT = 1000;
const SAFETY_MARGIN = 200;
const estimateTokens = (text) => Math.ceil(text.length / 4);

const system = "You are a support assistant. Answer using only the provided policy.";
const policy = "Refunds are available within 30 days. ".repeat(800); // a long document
const question = "Can I get a refund after 45 days?";

const used = [system, policy, question].map(estimateTokens);
const inputTokens = used.reduce((a, b) => a + b, 0);
const inputBudget = CONTEXT_WINDOW - MAX_OUTPUT - SAFETY_MARGIN;

console.log("estimated input tokens: " + inputTokens);
console.log("input budget:           " + inputBudget);
console.log(inputTokens <= inputBudget ? "fits" : "over budget by " + (inputTokens - inputBudget) + " tokens");`,
      expectedOutput: `estimated input tokens: 7626
input budget:           6800
over budget by 826 tokens`,
      explanation: "The budget reserves room for the answer before anything else. Here the document alone blows the budget, so the application must retrieve only the relevant part (RAG) or truncate. Note the estimate is a heuristic; near a hard limit, use the provider's token-counting endpoint.",
    },
    {
      id: "truncate-oldest",
      title: "Dropping the oldest turns while keeping the system prompt",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const estimateTokens = (text) => Math.ceil(text.length / 4);

function fitHistory(system, history, budget) {
  let total = estimateTokens(system);
  const kept = [];
  // Walk from newest to oldest, keeping turns while they fit.
  for (let i = history.length - 1; i >= 0; i--) {
    const cost = estimateTokens(history[i].content);
    if (total + cost > budget) break;
    kept.unshift(history[i]);
    total += cost;
  }
  return { kept, total, dropped: history.length - kept.length };
}

const system = "You are a concise travel assistant.";        // 9 tokens
const history = [
  { role: "user", content: "I want to visit Japan in spring for two weeks." },
  { role: "assistant", content: "Great choice. Cherry blossom season is late March to early April." },
  { role: "user", content: "What about budget?" },
  { role: "assistant", content: "Plan roughly for transport, lodging and food separately." },
  { role: "user", content: "Which rail pass should I buy?" },
];

const result = fitHistory(system, history, 45);
console.log("dropped " + result.dropped + " turn(s), total " + result.total + " tokens");
result.kept.forEach((m) => console.log(m.role + ": " + m.content));`,
      expectedOutput: `dropped 2 turn(s), total 36 tokens
user: What about budget?
assistant: Plan roughly for transport, lodging and food separately.
user: Which rail pass should I buy?`,
      explanation: "Iterating from newest to oldest guarantees the latest user message survives and the system prompt is always counted first. The cost is visible: the model no longer knows the trip is to Japan in spring. That is why long-running assistants replace dropped turns with a summary or store key facts in memory (module 9).",
    },
    {
      id: "lost-in-middle",
      title: "Ordering retrieved chunks for long-context attention",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Chunks sorted by relevance (best first), e.g. from a retriever
const ranked = ["A (best)", "B", "C", "D", "E (worst)"];

// Place the best chunks at the edges and the weakest in the middle.
function edgeOrder(items) {
  const front = [], back = [];
  items.forEach((item, i) => (i % 2 === 0 ? front.push(item) : back.unshift(item)));
  return front.concat(back);
}

console.log("naive order:", ranked);
console.log("edge order: ", edgeOrder(ranked));

// Final prompt layout: instructions first, documents, then the question restated last.
const layout = ["[system instructions]", ...edgeOrder(ranked).map((c) => "<doc>" + c + "</doc>"), "[question]"];
console.log(layout.join(" | "));`,
      expectedOutput: `naive order: [ 'A (best)', 'B', 'C', 'D', 'E (worst)' ]
edge order:  [ 'A (best)', 'C', 'E (worst)', 'D', 'B' ]
[system instructions] | <doc>A (best)</doc> | <doc>C</doc> | <doc>E (worst)</doc> | <doc>D</doc> | <doc>B</doc> | [question]`,
      explanation: "With a naive order the second- and third-best chunks sit near the middle of a long context. Edge ordering puts the two most relevant chunks first and last, where models attend most reliably, and pushes the weakest to the centre. Combine this with restating the question after the documents.",
    },
    {
      id: "conversation-cost",
      title: "Real-world: why long chats cost more than you think",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Illustrative prices only: read real prices from configuration, they change often.
const PRICE_PER_MTOK = { input: 3.0, cachedInput: 0.3, output: 15.0 };

function sessionCost({ turns, systemTokens, tokensPerUserTurn, tokensPerReply, cacheSystem }) {
  let input = 0, cached = 0, output = 0, history = 0;
  for (let t = 0; t < turns; t++) {
    const fresh = history + tokensPerUserTurn;          // history is re-sent every turn
    if (cacheSystem) cached += systemTokens; else input += systemTokens;
    input += fresh;
    output += tokensPerReply;
    history += tokensPerUserTurn + tokensPerReply;
  }
  const dollars = (input * PRICE_PER_MTOK.input + cached * PRICE_PER_MTOK.cachedInput + output * PRICE_PER_MTOK.output) / 1e6;
  return { input, cached, output, dollars: dollars.toFixed(4) };
}

const base = { turns: 20, systemTokens: 2000, tokensPerUserTurn: 100, tokensPerReply: 400 };
console.log("no caching:  ", sessionCost({ ...base, cacheSystem: false }));
console.log("with caching:", sessionCost({ ...base, cacheSystem: true }));`,
      expectedOutput: `no caching:   { input: 137000, cached: 0, output: 8000, dollars: '0.5310' }
with caching: { input: 97000, cached: 40000, output: 8000, dollars: '0.4230' }`,
      explanation: "Each turn re-sends all previous turns, so input tokens grow quadratically with the number of turns while output grows linearly. Caching the stable system prompt (a simplification: real caches can also cover the growing history prefix) cuts the cost of those repeated tokens. Numbers like these drive decisions about summarising history, trimming tool definitions and choosing smaller models for simple turns.",
    },
  ],

  internals: `### Why there is a limit at all

- **Positional range.** Models are trained on sequences up to some length. Positional schemes such as RoPE can be extended (with rescaling and further training), but quality outside the trained range degrades.
- **Compute.** Attention is quadratic in sequence length (module *Embeddings, Attention and Transformers*). Prefill for a 200k-token prompt is vastly more work than for a 2k-token one.
- **Memory.** The KV cache is linear in sequence length and must fit in GPU memory for the whole request, multiplied by every concurrent request.

### What the server does with your request

1. The API renders your messages into the model's chat template (special tokens mark roles and turns), adding tokens you never see.
2. Tool definitions are serialised into the prompt, often costing hundreds of tokens per tool.
3. The server tokenises, checks \`input + max_tokens\` against limits, and rejects or truncates according to its policy.
4. With prompt caching, the server hashes prefixes; on a hit, it loads stored KV tensors instead of recomputing them.

### Long context vs retrieval

Large windows make it tempting to "just send everything". Retrieval (module 8) is usually still better for large corpora: it is cheaper, faster, easier to cite, and keeps the relevant information concentrated instead of diluted.

> [!WARNING]
> Context-window sizes, output limits, caching rules and prices are model- and provider-specific and change often. Keep them in configuration and verify them against current documentation.`,

  mistakes: [
    {
      title: "Not reserving tokens for the answer",
      explanation: "Filling the window with input leaves no room for output; the answer is cut off or the request is rejected. Budget input as `window − maxOutput − margin`.",
      wrong: { language: "javascript", code: `const docs = selectDocsUpTo(CONTEXT_WINDOW); // nothing left for the reply` },
      right: { language: "javascript", code: `const docs = selectDocsUpTo(CONTEXT_WINDOW - MAX_OUTPUT - SAFETY_MARGIN);` },
    },
    {
      title: "Dropping the system prompt when truncating",
      explanation: "Naively slicing the message array from the front removes the system prompt first, so the assistant forgets its role and rules in long conversations.",
      wrong: { language: "javascript", code: `const messages = allMessages.slice(-20); // may cut the system message` },
      right: { language: "javascript", code: `const [system, ...rest] = allMessages;
const messages = [system, ...fitNewestFirst(rest, budget - tokens(system))];` },
    },
    {
      title: "Splitting a tool call from its result",
      explanation: "Removing an assistant message that contains a tool call while keeping the matching tool result (or vice versa) produces an invalid conversation that many APIs reject. Truncate in whole exchange units.",
    },
    {
      title: "Trusting a characters-per-token heuristic near the limit",
      explanation: "Code, JSON and non-English text can use far more tokens than `length / 4` predicts. Use the provider's counting endpoint or the model's tokenizer when you are close to a limit.",
    },
  ],

  bestPractices: [
    "Compute an explicit input budget that reserves output tokens and a safety margin.",
    "Always keep the system prompt, the latest user message and intact tool-call/result pairs.",
    "Put stable content (instructions, tool definitions, reference documents) first to benefit from prompt caching.",
    "Place critical information at the start or end of long contexts and restate the question after long documents.",
    "Prefer retrieving relevant chunks over sending entire documents.",
    "Log input, cached and output tokens per request; alert on unexpected growth.",
  ],

  interview: [
    {
      question: "What counts against a model's context window?",
      answer: "Everything the model processes in a request: the system prompt, tool definitions, all messages in the conversation history (the API is stateless, so history is re-sent), retrieved documents, images and formatting overhead, plus the tokens the model generates (and, for reasoning models, any thinking tokens as documented by the provider).",
      level: "beginner",
    },
    {
      question: "How would you keep a long-running chat within the context window?",
      answer: "Budget input as window minus max output minus a margin, count tokens precisely near the limit, always keep the system prompt and the latest user turn, drop or summarise the oldest turns in whole exchange units (never separating tool calls from results), retrieve older facts from a memory store when relevant, and put stable content first to benefit from prompt caching.",
      level: "intermediate",
    },
    {
      question: "What is 'lost in the middle' and how do you mitigate it?",
      answer: "Models tend to use information at the beginning and end of long contexts more reliably than information in the middle. Mitigations: send less but more relevant context, place the most relevant chunks at the edges, put instructions first and restate the question last, and evaluate on your own long-context cases.",
      level: "intermediate",
    },
    {
      question: "Why does the cost of a chat session grow faster than linearly with the number of turns?",
      answer: "Because APIs are stateless, every turn re-sends the whole history. Turn n sends roughly n turns' worth of tokens, so the total input over N turns is proportional to N². Prompt caching discounts the repeated prefix, and summarisation caps history growth.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "ctx-max-output",
      title: "How many tokens are left for the answer?",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `outputBudget({ contextWindow, inputTokens, maxOutput, margin })` returning how many output tokens can actually be requested: the smaller of `maxOutput` and `contextWindow − inputTokens − margin`. Return `0` if nothing is left. `margin` defaults to 0.",
      requirements: ["Default margin to 0", "Never exceed maxOutput", "Never return a negative number"],
      input: "outputBudget({ contextWindow: 8000, inputTokens: 7500, maxOutput: 1000 })",
      expectedOutput: "500",
      starter: `function outputBudget({ contextWindow, inputTokens, maxOutput, margin }) {
  return maxOutput;
}
`,
      hints: [
        "Remaining room is `contextWindow - inputTokens - margin`.",
        "Combine with `Math.min(maxOutput, remaining)` and `Math.max(0, ...)`.",
      ],
      tests: [
        { description: "window is the constraint", call: "outputBudget({ contextWindow: 8000, inputTokens: 7500, maxOutput: 1000 })", expected: 500 },
        { description: "maxOutput is the constraint", call: "outputBudget({ contextWindow: 200000, inputTokens: 5000, maxOutput: 4096 })", expected: 4096 },
        { description: "margin is respected", call: "outputBudget({ contextWindow: 8000, inputTokens: 7500, maxOutput: 1000, margin: 200 })", expected: 300 },
        { description: "over budget returns 0", call: "outputBudget({ contextWindow: 8000, inputTokens: 9000, maxOutput: 1000 })", expected: 0, hidden: true },
      ],
      solution: `function outputBudget({ contextWindow, inputTokens, maxOutput, margin = 0 }) {
  const remaining = contextWindow - inputTokens - margin;
  return Math.max(0, Math.min(maxOutput, remaining));
}`,
      explanation: "Input and output share one window, and the output also has its own cap. A result of 0 means the request must be shrunk before sending; an application should detect this rather than let the API fail or truncate.",
    },
    {
      kind: "code",
      id: "ctx-truncate",
      title: "Truncate history newest-first, keeping the system prompt",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `truncateHistory(messages, budget, count)` where `messages[0]` is always `{ role: 'system', ... }` and `count(message)` returns its token cost. Return a new array containing the system message followed by the **largest suffix** of the remaining messages that fits so the total cost is ≤ `budget`. If even the system message does not fit, return `[]`. Stop at the first message (from the end) that does not fit; do not skip over it to include older ones.",
      requirements: ["Always keep messages[0] if it fits", "Keep a contiguous suffix of the newest messages", "Do not skip a message to fit an older one", "Return [] if the system message alone exceeds the budget"],
      input: "truncateHistory([{ role: 'system', t: 5 }, { role: 'user', t: 4 }, { role: 'assistant', t: 4 }, { role: 'user', t: 3 }], 12, (m) => m.t)",
      expectedOutput: "[{ role: 'system', t: 5 }, { role: 'assistant', t: 4 }, { role: 'user', t: 3 }]",
      starter: `function truncateHistory(messages, budget, count) {
  return messages.slice(-3);
}
`,
      hints: [
        "Start with `total = count(messages[0])`; if it exceeds the budget return `[]`.",
        "Loop `i` from `messages.length - 1` down to 1, adding costs while `total + cost <= budget`.",
        "`break` at the first message that does not fit, then return `[messages[0], ...messages.slice(i + 1)]`.",
      ],
      tests: [
        { description: "drops the oldest turn", call: "truncateHistory([{ role: 'system', t: 5 }, { role: 'user', t: 4 }, { role: 'assistant', t: 4 }, { role: 'user', t: 3 }], 12, (m) => m.t)", expected: [{ role: "system", t: 5 }, { role: "assistant", t: 4 }, { role: "user", t: 3 }] },
        { description: "everything fits", call: "truncateHistory([{ role: 'system', t: 1 }, { role: 'user', t: 1 }], 10, (m) => m.t)", expected: [{ role: "system", t: 1 }, { role: "user", t: 1 }] },
        { description: "system alone too big", call: "truncateHistory([{ role: 'system', t: 50 }, { role: 'user', t: 1 }], 10, (m) => m.t)", expected: [] },
        { description: "does not skip a big message to keep an older small one", call: "truncateHistory([{ role: 'system', t: 2 }, { role: 'user', t: 1 }, { role: 'assistant', t: 9 }, { role: 'user', t: 2 }], 6, (m) => m.t)", expected: [{ role: "system", t: 2 }, { role: "user", t: 2 }], hidden: true },
      ],
      solution: `function truncateHistory(messages, budget, count) {
  const system = messages[0];
  let total = count(system);
  if (total > budget) return [];
  let start = messages.length;
  for (let i = messages.length - 1; i >= 1; i--) {
    const cost = count(messages[i]);
    if (total + cost > budget) break;
    total += cost;
    start = i;
  }
  return [system, ...messages.slice(start)];
}`,
      explanation: "Walking backwards keeps the most recent context, which is usually the most relevant to the next reply. Keeping a contiguous suffix (rather than cherry-picking smaller old messages) preserves the conversation's coherence and avoids orphaning tool results from their calls. Passing `count` as a parameter lets you plug in an exact tokenizer later.",
    },
    {
      kind: "code",
      id: "ctx-edge-order",
      title: "Order chunks for long contexts",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `edgeOrder(ranked)` that takes items sorted best-first and returns them arranged so the best items are at the **edges** and the weakest in the middle: items at even indices (0, 2, 4…) go to the front in order, items at odd indices (1, 3, 5…) go to the back in reverse order. Example: `['A','B','C','D','E']` → `['A','C','E','D','B']`.",
      requirements: ["Even-index items fill the front in order", "Odd-index items fill the back, best at the very end", "Do not mutate the input", "Works for empty and single-item arrays"],
      input: "edgeOrder(['A', 'B', 'C', 'D', 'E'])",
      expectedOutput: "['A', 'C', 'E', 'D', 'B']",
      starter: `function edgeOrder(ranked) {
  return ranked;
}
`,
      hints: [
        "Build two arrays: `front` and `back`.",
        "Push even-index items to `front`; `unshift` odd-index items onto `back` (or push then reverse).",
        "Return `front.concat(back)`.",
      ],
      tests: [
        { description: "five items", call: "edgeOrder(['A', 'B', 'C', 'D', 'E'])", expected: ["A", "C", "E", "D", "B"] },
        { description: "four items", call: "edgeOrder([1, 2, 3, 4])", expected: [1, 3, 4, 2] },
        { description: "single item", call: "edgeOrder(['only'])", expected: ["only"] },
        { description: "empty", call: "edgeOrder([])", expected: [], hidden: true },
      ],
      solution: `function edgeOrder(ranked) {
  const front = [];
  const back = [];
  ranked.forEach((item, i) => {
    if (i % 2 === 0) front.push(item);
    else back.unshift(item);
  });
  return front.concat(back);
}`,
      explanation: "The best item lands first and the second-best last, the positions models use most reliably in long contexts, while the least relevant items fill the middle. This is a cheap mitigation for lost-in-the-middle effects; it complements, rather than replaces, sending fewer and better chunks.",
    },
  ],

  quiz: [
    {
      id: "ctx-q-shared",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "The tokens a model generates count against the same context window as the prompt.",
      answer: true,
      explanation: "The window covers input plus output. A huge prompt leaves less room for the answer.",
    },
    {
      id: "ctx-q-stateless",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "How does a chat application make an LLM 'remember' earlier turns?",
      options: ["The model stores each user's history on the server", "The application re-sends the relevant history with every request", "The model fine-tunes itself after each message", "The KV cache permanently stores conversations"],
      answer: 1,
      optionNotes: ["Model APIs are stateless by default (some products add server-side state, which still re-feeds history to the model).", null, "Weights do not change during inference.", "KV/prompt caches are short-lived performance optimisations, not memory."],
      explanation: "Each request must contain everything the model should consider. Memory is an application concern.",
    },
    {
      id: "ctx-q-budget",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Window: 16,000 tokens. Max output: 2,000. Safety margin: 500. What is the input budget?",
      options: ["16,000", "14,000", "13,500", "18,500"],
      answer: 2,
      optionNotes: ["That ignores the output reservation.", "That forgets the margin.", null, "Budgets subtract, they don't add."],
      explanation: "16,000 − 2,000 − 500 = 13,500 tokens available for input.",
    },
    {
      id: "ctx-q-truncate-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After 30 turns, the assistant stops following its formatting rules. The code sends `messages.slice(-20)`. What is the bug?",
      options: ["The model's temperature drifted", "The slice dropped the system message at index 0", "20 messages exceed every context window", "slice mutates the original array"],
      answer: 1,
      optionNotes: ["Temperature is a fixed request parameter.", null, "20 short messages fit easily in typical windows.", "`slice` returns a new array without mutating."],
      explanation: "Once the conversation exceeds 20 messages, the system prompt falls outside the slice. Keep it separately and truncate only the rest.",
    },
    {
      id: "ctx-q-middle",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A RAG app stuffs 40 retrieved chunks into a long prompt and often ignores the most relevant one. Which changes are likely to help? (Select all that apply)",
      options: ["Send fewer, higher-quality chunks after reranking", "Place the most relevant chunks at the beginning and end", "Restate the question after the documents", "Increase temperature so the model explores more"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Temperature affects token sampling, not which parts of the context are used."],
      explanation: "Less and better-ordered context mitigates lost-in-the-middle effects. Temperature does not address it.",
    },
    {
      id: "ctx-q-cache",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "To benefit from prompt caching, stable content should be placed at the ___ of the prompt. (one word)",
      accepted: ["start", "beginning", "front", "top"],
      explanation: "Caching reuses an identical prefix, so stable instructions, tools and documents go first and the changing user message last.",
    },
  ],

  recap: [
    "The context window covers input and output tokens together; reserve output tokens explicitly.",
    "APIs are stateless: history is re-sent every turn, so token usage and cost grow quickly over a conversation.",
    "Use heuristics to plan and exact token counting near limits.",
    "Truncate oldest-first in whole exchanges, always keeping the system prompt and latest user turn.",
    "Models use the start and end of long contexts best; send less, better-ordered context.",
    "Prompt caching reuses identical prefixes: put stable content first.",
  ],

  flashcards: [
    { id: "ctx-fc-window", kind: "definition", front: "Context window", back: "The maximum tokens a model processes per request: all input plus generated output." },
    { id: "ctx-fc-budget", kind: "syntax", front: "Input budget formula", back: "`inputBudget = contextWindow − maxOutputTokens − safetyMargin`" },
    { id: "ctx-fc-middle", kind: "concept", front: "Lost in the middle", back: "Models use information at the start and end of long contexts more reliably than in the middle." },
    { id: "ctx-fc-system", kind: "mistake", front: "Most common truncation bug?", back: "Slicing the message list from the front and dropping the system prompt (or separating tool calls from results)." },
    { id: "ctx-fc-cache", kind: "interview", front: "How does prompt caching save money?", back: "Requests sharing an identical prefix reuse the server's cached KV states; cached input tokens are billed at a discount and start faster." },
  ],

  references: [
    { label: "Liu et al. (2023): Lost in the Middle: How Language Models Use Long Contexts", url: "https://arxiv.org/abs/2307.03172" },
    { label: "Anthropic docs: Context windows", url: "https://docs.anthropic.com/en/docs/build-with-claude/context-windows" },
    { label: "Anthropic docs: Prompt caching", url: "https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching" },
    { label: "OpenAI docs: Prompt caching", url: "https://platform.openai.com/docs/guides/prompt-caching" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const generationControl: Module = {
  slug: "generation-control",
  title: "Controlling Generation: Sampling and Context Windows",
  level: "intermediate",
  introduction: `A model produces a probability distribution; your request decides how a token is picked from it and how much the model can see. This module covers decoding (temperature, greedy, top-k, top-p, penalties, stop sequences and the limits of reproducibility) and context-window management (token budgets, truncation, placement of information, cost, latency and prompt caching). All mechanisms are simulated in runnable JavaScript with seeded randomness so you can predict every output.`,
  objectives: [
    "Choose decoding parameters for extraction, assistant and creative tasks and justify them",
    "Implement temperature, top-p filtering and seeded sampling",
    "Build a token budget and truncation strategy that keeps essential context",
    "Estimate token usage, cost and latency for multi-turn conversations",
  ],
  lessons: [samplingTemperatureTopP, contextWindows],
  quiz: [
    {
      id: "m4-q-temp",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Lowering the temperature makes the next-token distribution…",
      options: ["flatter", "sharper", "randomly reordered", "longer"],
      answer: 1,
      explanation: "Dividing logits by a smaller T increases their differences, concentrating probability on the top tokens.",
    },
    {
      id: "m4-q-topp-adaptive",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "With top-p sampling, the number of candidate tokens changes from step to step depending on how confident the model is.",
      answer: true,
      explanation: "The nucleus is the smallest set reaching cumulative probability p, which is small for peaked distributions and large for flat ones.",
    },
    {
      id: "m4-q-turns",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "Each turn adds 1,000 tokens of history and the full history is re-sent every turn (ignore system prompt and output). Turn 1 sends 1,000 tokens, turn 2 sends 2,000, and so on. How many input tokens are sent across 5 turns?",
      options: ["5,000", "10,000", "15,000", "25,000"],
      answer: 2,
      optionNotes: ["That counts each turn's new tokens only once.", "That is 1,000 + 2,000 + 3,000 + 4,000.", null, "That is 5 × 5,000."],
      explanation: "1,000 + 2,000 + 3,000 + 4,000 + 5,000 = 15,000. Re-sending history makes cumulative input grow quadratically.",
    },
    {
      id: "m4-q-stop",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You want the model to stop as soon as it writes `</answer>`. Which parameter fits best?",
      options: ["temperature", "stop sequences", "frequency penalty", "top-k"],
      answer: 1,
      explanation: "Stop sequences end generation when the given string appears; the marker is typically not included in the returned text.",
    },
    {
      id: "m4-q-reasons",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these consume tokens from the context window? (Select all that apply)",
      options: ["The system prompt", "Tool definitions", "Previous conversation turns", "The model's generated answer"],
      answers: [0, 1, 2, 3],
      explanation: "Everything sent and everything generated counts against the window.",
    },
    {
      id: "m4-q-seed",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "A pseudo-random generator that always produces the same sequence from the same starting value is initialised with a ___. (one word)",
      accepted: ["seed"],
      explanation: "Seeding makes simulated sampling reproducible, which is essential for deterministic tests.",
    },
  ],
  assignment: {
    title: "Build a decoding playground and a context manager",
    brief: "Write a small JavaScript toolkit that simulates decoding over a fake model and manages a chat history under a token budget. It should be deterministic so you can write unit tests for it.",
    requirements: [
      "Implement `decode(logits, { temperature, topK, topP, rand })` that applies temperature, then top-k, then top-p, renormalises and samples using an injected random function",
      "Use a seeded PRNG (mulberry32 or similar) and show that the same seed reproduces the same 20-token sequence",
      "Implement presence and frequency penalties, max tokens and stop sequences in a generation loop, returning `{ text, stopReason }`",
      "Implement a context manager that keeps the system prompt, fits the newest turns into `window − maxOutput − margin`, and reports dropped turns",
      "Print a cost estimate for a 20-turn conversation using prices loaded from a config object",
    ],
    acceptanceCriteria: [
      "Unit tests cover temperature 0 (greedy), top-p keeping one token for a peaked distribution, and stop-sequence stripping",
      "The context manager never drops the system prompt or the latest user message",
      "Running the generator twice with the same seed gives identical output, and different seeds usually differ",
      "The README section of your code explains why real APIs are still not perfectly reproducible",
    ],
    stretchGoals: [
      "Add min-p filtering and compare its candidate sets with top-p",
      "Group tool-call and tool-result messages so truncation never separates them",
    ],
  },
  summary: [
    "Decoding turns logits into tokens: temperature reshapes, top-k/top-p truncate, a random draw picks.",
    "Low temperature suits extraction and code; moderate temperature suits open-ended writing.",
    "Always check stop reasons; truncated outputs and invalid JSON often come from max_tokens.",
    "The context window is a shared budget for input and output; APIs are stateless, so history is re-sent.",
    "Truncate oldest-first while keeping the system prompt, order context for long-context attention, and cache stable prefixes.",
  ],
};

export default generationControl;
