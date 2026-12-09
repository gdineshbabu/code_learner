import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Large language models                                            */
/* -------------------------------------------------------------------------- */

const largeLanguageModels: Lesson = {
  slug: "large-language-models",
  title: "Large Language Models: Next-Token Prediction at Scale",
  level: "beginner",
  minutes: 35,
  summary: "What an LLM really computes, how autoregressive generation works, how base models become chat assistants (pre-training, instruction tuning, preference tuning), and what that implies for their strengths and limits.",
  objectives: [
    "Explain an LLM as a function from a token sequence to a probability distribution over the next token",
    "Trace the autoregressive generation loop, including stop conditions",
    "Describe the training pipeline: pre-training, supervised instruction tuning and preference tuning (RLHF and alternatives)",
    "Distinguish base models from chat/instruction models",
    "Explain knowledge cutoffs, non-determinism and why LLMs hallucinate",
  ],
  keyConcepts: ["Language model", "Next-token prediction", "Autoregressive generation", "Pre-training", "Instruction tuning", "RLHF / preference tuning", "Base vs chat model", "Knowledge cutoff", "Emergent capabilities"],

  what: `A **language model** assigns probabilities to sequences of text. Concretely, given the text so far it outputs a **probability distribution over the next token** (a token is a word or piece of a word, see the next lesson):

\`P(next token | "The capital of France is") → { " Paris": 0.92, " a": 0.02, " the": 0.01, … }\`

A **large language model (LLM)** is a language model implemented as a transformer neural network with billions of parameters, trained on trillions of tokens of text and code. To **generate** text, it predicts a distribution, picks one token from it, appends that token to the input, and repeats. Everything an LLM does (answering questions, writing code, calling tools, summarising) is produced by this one loop.`,

  why: `Predicting the next token sounds trivial, but doing it well on the whole internet forces a model to absorb grammar, facts, styles, reasoning patterns and programming languages, because all of those reduce prediction error. That makes one model useful for thousands of tasks that previously each needed a dedicated system: translation, classification, extraction, summarisation, code generation.

Knowing what an LLM *actually* computes is the foundation of engineering with them. It explains why prompts matter (they are the conditioning text), why outputs vary between runs (sampling), why models confidently invent facts (they produce *plausible* continuations), why they do not know recent events (training data has a cutoff), and why longer inputs cost more (every token is processed).`,

  how: `**1. Pre-training.** A transformer is trained with self-supervised next-token prediction on a huge corpus (web pages, books, code, papers). Loss is the cross-entropy of the true next token (see Training Deep Networks). The result is a **base model**: an excellent document-continuer that has no notion of "answering" you.

**2. Instruction tuning (supervised fine-tuning, SFT).** The base model is fine-tuned on curated conversations: a user request followed by an ideal assistant response, formatted with a **chat template** of special tokens that mark roles. The model learns that after a user turn comes a helpful assistant turn.

**3. Preference tuning.** Humans (or AI assistance under human-written principles) compare pairs of responses. That signal trains the model to prefer helpful, honest and harmless answers, via **RLHF** (a reward model plus reinforcement learning), **DPO** (direct preference optimisation), constitutional approaches and similar methods. Many recent models add reinforcement learning on verifiable tasks (maths, code with tests) to strengthen multi-step reasoning.

**4. Inference.** At run time your prompt is tokenised, the model computes next-token probabilities, a **sampling** strategy picks a token (Sampling lesson), and the loop continues until a **stop condition**: an end-of-turn token, a stop sequence or the \`max_tokens\` limit.`,

  subtopics: [
    {
      title: "Next-token prediction and the autoregressive loop",
      body: `"Autoregressive" means each output becomes part of the next input. Generation of \`n\` tokens requires \`n\` forward passes (made efficient by the KV cache, see the Transformer Architecture lesson). Consequences:

- Output is produced **left to right**; the model cannot revise earlier tokens, which is why asking it to "think step by step" *before* answering can help.
- Latency grows with output length; **time to first token** and **tokens per second** are the key performance metrics.
- Each step only sees the tokens in its **context window** (Context Windows lesson).`,
      code: {
        language: "text",
        code: `input:  "The cat sat on the"         → model → " mat" (p=0.41)
input:  "The cat sat on the mat"     → model → "."    (p=0.63)
input:  "The cat sat on the mat."    → model → <end_of_turn>  → stop`,
      },
    },
    {
      title: "From base model to assistant: SFT and preference tuning",
      body: `A **base model** continues documents. Ask it "What is the capital of France?" and it may continue with more quiz questions, because that is what such text looks like on the web. A **chat (instruct) model** has been fine-tuned so that a user turn is followed by an assistant answer.

| Stage | Data | Objective | Result |
|---|---|---|---|
| Pre-training | trillions of tokens of raw text | next-token cross-entropy | base model, broad knowledge |
| SFT | thousands to millions of example dialogues | next-token on assistant turns | follows instructions, chat format |
| Preference tuning (RLHF, DPO, …) | ranked response pairs | prefer better responses | more helpful, honest, safer |

Provider APIs expose chat models; base models are mostly found among open-weight releases.`,
    },
    {
      title: "Capabilities and emergent behaviour",
      body: `As models scale in parameters, data and compute, loss falls predictably (**scaling laws**), and qualitatively new abilities appear: in-context learning from examples in the prompt (*few-shot*), following complex instructions, multi-step reasoning, writing and fixing code, using tools when given their descriptions. These abilities are **learned statistical behaviour**, not programmed features, so they are strong but uneven: a model may solve a hard problem and fail a trivially rephrased one.`,
    },
    {
      title: "Limits: knowledge cutoff, hallucination and non-determinism",
      body: `- **Knowledge cutoff.** Parameters encode the training data up to a date. Anything newer (or private to your company) is unknown unless you put it in the prompt, which is the motivation for retrieval-augmented generation (RAG module) and tool use.
- **Hallucination.** The model is optimised to produce likely text, not true text. When it lacks knowledge it still produces fluent, confident output. Grounding, citations and validation reduce this (Hallucinations and Guardrails lesson).
- **Non-determinism.** Sampling makes outputs vary run to run. Even "temperature 0" is not perfectly reproducible on most hosted APIs because of batching and floating-point effects on GPUs. Design systems that tolerate variation and evaluate over many samples.
- **No hidden memory.** A model does not remember previous API calls; conversation "memory" is the application re-sending history (System and User Messages lesson).

> [!WARNING]
> Never treat model output as verified data. Validate structure, check facts against sources, and keep humans in the loop for high-stakes decisions.`,
    },
  ],

  syntax: {
    body: "Conceptually, generation is a loop around one function call. This pseudo-code is the same for every LLM, local or hosted:",
    code: {
      language: "javascript",
      code: `function generate(model, promptTokens, { maxTokens, stopTokens, sample }) {
  const tokens = [...promptTokens];
  const output = [];
  for (let i = 0; i < maxTokens; i++) {
    const probs = model.nextTokenDistribution(tokens); // one forward pass
    const next = sample(probs);                        // greedy, temperature, top-p...
    if (stopTokens.includes(next)) break;              // end-of-turn or stop sequence
    tokens.push(next);                                 // autoregressive: feed it back
    output.push(next);
  }
  return output;
}`,
    },
  },

  examples: [
    {
      id: "bigram-distribution",
      title: "A tiny language model: bigram counts become next-token probabilities",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const corpus = "the cat sat on the mat . the cat ate the fish . the dog sat on the rug .";
const words = corpus.split(" ");

// Count which word follows which (a "bigram" model)
const counts = {};
for (let i = 0; i < words.length - 1; i++) {
  const [cur, next] = [words[i], words[i + 1]];
  counts[cur] ??= {};
  counts[cur][next] = (counts[cur][next] || 0) + 1;
}

// Turn counts into a probability distribution
function nextTokenDistribution(word) {
  const options = counts[word] || {};
  const total = Object.values(options).reduce((a, b) => a + b, 0);
  return Object.fromEntries(
    Object.entries(options).map(([w, c]) => [w, (c / total).toFixed(2)])
  );
}

console.log("P(next | 'the'):", nextTokenDistribution("the"));
console.log("P(next | 'sat'):", nextTokenDistribution("sat"));
console.log("P(next | 'pizza'):", nextTokenDistribution("pizza"));`,
      expectedOutput: `P(next | 'the'): { cat: '0.33', mat: '0.17', fish: '0.17', dog: '0.17', rug: '0.17' }
P(next | 'sat'): { on: '1.00' }
P(next | 'pizza'): {}`,
      explanation: "This is a language model in the literal sense: it maps context to a distribution over the next token. It only looks at one previous word, so it has no grammar beyond pairs and knows nothing it was not trained on ('pizza' gives an empty distribution: its *knowledge cutoff*). An LLM does the same job, but conditions on thousands of previous tokens through a transformer with billions of learned parameters instead of a count table.",
    },
    {
      id: "autoregressive-greedy",
      title: "The autoregressive loop with greedy decoding and stop conditions",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const corpus = "<s> the cat sat on the mat </s> <s> the dog sat on the cat </s> <s> the cat sat on the rug </s>";
const words = corpus.split(" ");
const counts = {};
for (let i = 0; i < words.length - 1; i++) {
  counts[words[i]] ??= {};
  counts[words[i]][words[i + 1]] = (counts[words[i]][words[i + 1]] || 0) + 1;
}

// Greedy decoding: always take the most likely next token (ties: alphabetical)
function greedyNext(word) {
  const options = Object.entries(counts[word] || {});
  options.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return options.length ? options[0][0] : null;
}

function generate(prompt, maxTokens) {
  const tokens = prompt.split(" ");
  for (let step = 0; step < maxTokens; step++) {
    const next = greedyNext(tokens[tokens.length - 1]);
    if (next === null || next === "</s>") {
      return { text: tokens.join(" "), stop: next === null ? "no_continuation" : "end_turn" };
    }
    tokens.push(next); // feed the prediction back in
  }
  return { text: tokens.join(" "), stop: "max_tokens" };
}

console.log(generate("<s> the", 10));
console.log(generate("<s> the mat", 10));
console.log(generate("<s> a", 10));`,
      expectedOutput: `{ text: '<s> the cat sat on the cat sat on the cat sat', stop: 'max_tokens' }
{ text: '<s> the mat', stop: 'end_turn' }
{ text: '<s> a', stop: 'no_continuation' }`,
      explanation: "Each step appends the predicted token and predicts again. Greedy decoding from a tiny model quickly falls into a **repetition loop** (`the cat sat on the cat sat on ...`) because the same context always yields the same choice, and only the `max_tokens` budget stops it; real LLMs can loop too, which is one reason sampling with temperature and repetition penalties exist (Sampling lesson). The three runs show three stop reasons: the token budget ran out, an end-of-turn token (`</s>`) was predicted, or (in this toy only) the last word was never seen in training. Real APIs report the first two as stop reasons such as `max_tokens`/`length` and `end_turn`/`stop`.",
    },
    {
      id: "sampling-nondeterminism",
      title: "Why the same prompt gives different answers: sampling",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Seeded PRNG (mulberry32): same seed => same sequence of random numbers
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A fixed next-token distribution for the prompt "My favourite colour is"
const dist = [[" blue", 0.45], [" green", 0.25], [" red", 0.2], [" purple", 0.1]];

function sample(rand) {
  let r = rand();
  for (const [token, p] of dist) {
    if ((r -= p) < 0) return token;
  }
  return dist[dist.length - 1][0];
}

for (const seed of [1, 2, 3, 1]) {
  const rand = mulberry32(seed);
  const picks = Array.from({ length: 5 }, () => sample(rand).trim());
  console.log("seed " + seed + ":", picks.join(","));
}`,
      expectedOutput: `seed 1: green,blue,green,purple,purple
seed 2: red,blue,blue,green,red
seed 3: red,blue,green,blue,red
seed 1: green,blue,green,purple,purple`,
      explanation: "The model's distribution is identical every time; variation comes from **sampling** a token from it. Different random draws give different continuations, and a fixed seed reproduces them (seed 1 appears twice with identical output). Some APIs accept a `seed`, but hosted inference is still only *mostly* reproducible because GPU batching changes floating-point summation order. Treat variation as a property to test for, not a bug.",
    },
    {
      id: "chat-template",
      title: "Real-world: a chat is just a formatted document",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Chat models are trained on conversations rendered with special tokens.
// Each model family has its own template; these markers are illustrative.
function renderChat(messages) {
  let doc = "";
  for (const m of messages) {
    doc += "<|start|>" + m.role + "\\n" + m.content + "<|end|>\\n";
  }
  // Leave the assistant turn open: the model's job is to continue from here
  return doc + "<|start|>assistant\\n";
}

const prompt = renderChat([
  { role: "system", content: "You are a concise assistant." },
  { role: "user", content: "What is 2 + 2?" },
]);
console.log(prompt);

// The model generates tokens until it emits the end-of-turn marker:
const modelContinuation = "4<|end|>";
const answer = modelContinuation.split("<|end|>")[0];
console.log("assistant answer:", JSON.stringify(answer));`,
      expectedOutput: `<|start|>system
You are a concise assistant.<|end|>
<|start|>user
What is 2 + 2?<|end|>
<|start|>assistant

assistant answer: "4"`,
      explanation: "Provider APIs take a list of messages, but internally they render them into one token sequence using the model's **chat template** and let the model continue the open assistant turn. The end-of-turn token is the stop condition. This is why a *base* model, never trained on this template, does not behave like an assistant, and why mixing templates between models (common with open-weight models) silently degrades quality. Roles and system prompts are covered in the System and User Messages lesson.",
    },
  ],

  visualization: {
    id: "ai-sampling",
    caption: "Pick a prompt and watch the model's next-token distribution. Step the generation loop: each chosen token is appended to the context and a new distribution is computed. Notice how the probabilities shift after every token, which is the autoregressive loop in action.",
  },

  internals: `### What the network outputs

For a context of \`n\` tokens, a decoder-only transformer produces a vector of **logits** (one score per vocabulary entry, often 30k–250k entries) at the last position. Softmax turns them into probabilities. During *training* it produces logits at **every** position in parallel, each predicting the following token, so one sequence of 4,096 tokens yields 4,095 training examples at once.

### Where knowledge lives

There is no database inside the model. Facts are distributed across billions of weights, mostly in feed-forward layers, as statistical associations. That is why knowledge cannot be cleanly edited or deleted, why rare facts are recalled unreliably, and why retrieval (putting source text into the prompt) is the standard way to supply facts the application must get right.

### Scale

Parameter counts range from around one billion (small on-device models) to hundreds of billions or more. Many frontier models use **mixture-of-experts (MoE)** layers, where each token is routed to a few of many expert feed-forward networks, so only a fraction of parameters is active per token. Model names, sizes and capabilities change frequently; rely on provider documentation for current details.

### Why the assistant persona works

After SFT and preference tuning, the probability mass after an open assistant turn concentrates on helpful, on-topic answers. The model has not gained a separate "mode"; it has learned that this particular document format is followed by that particular kind of text.

> [!NOTE]
> "Reasoning" or "thinking" models generate intermediate reasoning tokens before the final answer. Mechanically this is still next-token prediction; the extra tokens give the model more computation and a scratchpad, and they are trained with reinforcement learning to make that scratchpad useful.`,

  mistakes: [
    {
      title: "Assuming the model knows current or private information",
      explanation: "A model only knows its training data (up to its cutoff) plus what is in the prompt. Questions about yesterday's incident or your internal docs will be answered with plausible fabrications unless you supply the facts via retrieval or tools.",
      wrong: { language: "text", code: `User: What did our Q3 board deck say about churn?\n(no documents supplied → the model invents a number)` },
      right: { language: "text", code: `System: Answer only from the documents below. If the answer is not there, say so.\n<documents>…retrieved Q3 deck excerpts…</documents>\nUser: What did our Q3 board deck say about churn?` },
    },
    {
      title: "Expecting identical output on every call",
      explanation: "Sampling and GPU numerics make outputs vary. Tests that assert an exact LLM string will be flaky. Assert on structure, properties or evaluated quality instead, and use low temperature where consistency matters.",
      wrong: { language: "javascript", code: `expect(await llm("Summarise X")).toBe("X is a tool for...");` },
      right: { language: "javascript", code: `const out = await llm("Summarise X");\nexpect(out.length).toBeLessThan(400);\nexpect(out.toLowerCase()).toContain("x");` },
    },
    {
      title: "Using a base model as if it were a chat model",
      explanation: "Base (pre-trained only) models continue text; they do not reliably follow instructions or stop after answering. Use the instruct/chat variant with its exact chat template, or prompt a base model with a document-shaped prefix that the answer would naturally continue.",
    },
    {
      title: "Treating fluency as correctness",
      explanation: "Well-written, confident prose is what the model is optimised for, whether or not the content is right. Fluency is not evidence; citations to provided sources, validation and evaluation are.",
    },
  ],

  bestPractices: [
    "Put the facts the answer depends on into the prompt (retrieval, tool results) instead of relying on parametric memory.",
    "Always set a `max_tokens` limit and check the stop reason so truncated outputs are detected.",
    "Design for variability: validate outputs, retry on failure, and evaluate over many samples rather than one.",
    "Use chat/instruct models with their official chat templates; let the provider SDK apply the template for you.",
    "Record the model identifier and parameters with every logged response, since providers update models over time.",
  ],

  interview: [
    {
      question: "What does an LLM actually compute?",
      answer: "Given a sequence of tokens, it computes a probability distribution over the next token (via logits and softmax). Text generation repeats this: sample a token, append it, and run the model again until a stop condition. Every capability (chat, code, tool calls) is expressed through this autoregressive next-token loop.",
      level: "beginner",
    },
    {
      question: "What is the difference between a base model and an instruction-tuned model?",
      answer: "A base model is trained only on next-token prediction over a large corpus; it continues documents. An instruction-tuned (chat) model is further fine-tuned on example conversations formatted with a chat template (SFT) and usually preference-tuned (RLHF, DPO, etc.), so it responds to requests helpfully and stops at the end of its turn.",
      level: "intermediate",
    },
    {
      question: "Why do LLMs hallucinate?",
      answer: "Training rewards producing likely continuations, not verified truths. When the relevant knowledge is missing, rare or ambiguous, the most likely continuation is still fluent and confident, so the model fabricates. It has no built-in mechanism to check facts against a source. Mitigations include retrieval grounding, asking for citations, allowing 'I don't know', and validating outputs.",
      level: "intermediate",
    },
    {
      question: "Explain RLHF briefly. What alternatives exist?",
      answer: "Reinforcement learning from human feedback: humans rank model responses, a reward model is trained to predict those preferences, and the language model is optimised (e.g. with PPO) to maximise reward while staying close to the SFT model via a KL penalty. Alternatives include DPO, which optimises directly on preference pairs without a separate reward model, AI feedback guided by written principles (constitutional approaches), and RL on verifiable rewards such as unit tests or maths answers.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "llm-bigram-counts",
      title: "Build a bigram count table",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `bigramCounts(text)` that splits `text` on single spaces and returns an object mapping each word to an object of `{ nextWord: count }`. Words that never have a successor (only the last word) should not appear as keys unless they also occur earlier.",
      requirements: ["Split on single spaces", "Count every adjacent pair", "Return plain nested objects"],
      input: "bigramCounts('a b a c')",
      expectedOutput: "{ a: { b: 1, c: 1 }, b: { a: 1 } }",
      starter: `function bigramCounts(text) {
  const counts = {};
  // for each adjacent pair (current, next) increment counts[current][next]
  return counts;
}
`,
      hints: [
        "Loop `i` from 0 to `words.length - 2` and look at `words[i]` and `words[i + 1]`.",
        "Create the inner object on first sight: `counts[cur] ??= {}`.",
      ],
      tests: [
        { description: "simple sequence", call: "bigramCounts('a b a c')", expected: { a: { b: 1, c: 1 }, b: { a: 1 } } },
        { description: "repeated pairs are counted", call: "bigramCounts('the cat the cat the dog')", expected: { the: { cat: 2, dog: 1 }, cat: { the: 2 } } },
        { description: "single word has no bigrams", call: "bigramCounts('hello')", expected: {} },
        { description: "self loops", call: "bigramCounts('ha ha ha')", expected: { ha: { ha: 2 } }, hidden: true },
      ],
      solution: `function bigramCounts(text) {
  const words = text.split(" ");
  const counts = {};
  for (let i = 0; i < words.length - 1; i++) {
    const cur = words[i];
    const next = words[i + 1];
    counts[cur] ??= {};
    counts[cur][next] = (counts[cur][next] || 0) + 1;
  }
  return counts;
}`,
      explanation: "Normalising each inner object by its total turns counts into conditional probabilities `P(next | current)`. Neural language models replace this sparse table with a learned function that generalises to contexts never seen in training, which is why they need no explicit table and can condition on long contexts.",
    },
    {
      kind: "code",
      id: "llm-generate-greedy",
      title: "Implement greedy autoregressive generation",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`generateGreedy(counts, start, maxTokens)\` using a bigram table like the one from the previous exercise. Starting from the word \`start\`, repeatedly append the most frequent next word (ties broken alphabetically). Stop when:

- the next word would be \`"<end>"\` (do not include it), or
- the current word has no successors, or
- \`maxTokens\` new words have been generated.

Return \`{ tokens, stopReason }\` where \`tokens\` includes \`start\` and \`stopReason\` is \`"end_turn"\`, \`"no_continuation"\` or \`"max_tokens"\`.`,
      requirements: ["Greedy choice with alphabetical tie-break", "Three distinct stop reasons", "Never emit more than maxTokens new tokens"],
      input: "generateGreedy({ hi: { there: 2 }, there: { '<end>': 1 } }, 'hi', 5)",
      expectedOutput: "{ tokens: ['hi', 'there'], stopReason: 'end_turn' }",
      starter: `function generateGreedy(counts, start, maxTokens) {
  const tokens = [start];
  return { tokens, stopReason: "max_tokens" };
}
`,
      hints: [
        "Loop at most `maxTokens` times. Inside, look up `counts[tokens[tokens.length - 1]]`.",
        "Sort entries with `(a, b) => b[1] - a[1] || a[0].localeCompare(b[0])` and take the first.",
        "Check `undefined`/empty successors and `\"<end>\"` before pushing.",
      ],
      tests: [
        { description: "stops at <end>", call: "generateGreedy({ hi: { there: 2 }, there: { '<end>': 1 } }, 'hi', 5)", expected: { tokens: ["hi", "there"], stopReason: "end_turn" } },
        { description: "stops at max_tokens", call: "generateGreedy({ a: { a: 1 } }, 'a', 3)", expected: { tokens: ["a", "a", "a", "a"], stopReason: "max_tokens" } },
        { description: "no continuation", call: "generateGreedy({ x: { y: 1 } }, 'x', 5)", expected: { tokens: ["x", "y"], stopReason: "no_continuation" } },
        { description: "alphabetical tie-break", call: "generateGreedy({ s: { zebra: 1, apple: 1 }, apple: { '<end>': 1 } }, 's', 5)", expected: { tokens: ["s", "apple"], stopReason: "end_turn" } },
        { description: "maxTokens 0 returns just the start", call: "generateGreedy({ a: { b: 1 } }, 'a', 0)", expected: { tokens: ["a"], stopReason: "max_tokens" }, hidden: true },
      ],
      solution: `function generateGreedy(counts, start, maxTokens) {
  const tokens = [start];
  for (let i = 0; i < maxTokens; i++) {
    const options = Object.entries(counts[tokens[tokens.length - 1]] || {});
    if (options.length === 0) return { tokens, stopReason: "no_continuation" };
    options.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const next = options[0][0];
    if (next === "<end>") return { tokens, stopReason: "end_turn" };
    tokens.push(next);
  }
  return { tokens, stopReason: "max_tokens" };
}`,
      explanation: "This mirrors a real generation loop, including the stop reasons that APIs report (for example `end_turn` / `stop` vs `max_tokens` / `length`). Production code must always check the stop reason: an answer that ended because of `max_tokens` is truncated and may be invalid JSON or an incomplete sentence.",
    },
    {
      kind: "self-check",
      id: "llm-fit-for-task",
      title: "Is an LLM the right tool?",
      difficulty: "medium",
      language: "text",
      prompt: `For each task, decide whether to use an LLM alone, an LLM with retrieval/tools, or no LLM, and name the main risk:

1. Summarise a 3-page meeting transcript the user pastes in.
2. Tell a customer their current account balance.
3. Calculate VAT on an invoice total.
4. Answer questions about this week's internal release notes.
5. Draft five subject lines for a marketing email.`,
      requirements: ["A choice for each task", "The main risk for each"],
      hints: ["Is the needed information in the prompt, in the model's training data, or in neither?", "Is exactness required, or is any good-quality text acceptable?"],
      checklist: [
        "1 → LLM alone (the source text is in the prompt); risk: omissions or invented details, so prompt it to stay faithful",
        "2 → no free-text LLM answer from memory: fetch the balance with a tool/API call; risk: hallucinated numbers",
        "3 → deterministic code; an LLM may misplace digits; at most let an LLM call a calculator tool",
        "4 → LLM with retrieval (RAG); risk: knowledge cutoff, so supply the notes",
        "5 → LLM alone; risk is low; variety from sampling is a benefit here",
      ],
      solution: "1 LLM alone; 2 tool/API lookup; 3 plain code (or calculator tool); 4 RAG over the release notes; 5 LLM alone with some temperature.",
      explanation: "LLMs excel at transforming and generating language from context they are given. They are weak as databases (cutoff, hallucination) and as calculators (token-level arithmetic). Good systems route facts and exact computation to tools and give the model the context it needs.",
    },
  ],

  quiz: [
    {
      id: "llm-q-output",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What does a single forward pass of an LLM produce at the last position?",
      options: ["The full answer text", "A probability distribution over the next token", "A list of documents", "A yes/no confidence score"],
      answer: 1,
      optionNotes: ["The full answer needs many forward passes, one per token.", null, "Retrieval is done outside the model.", null],
      explanation: "Each forward pass yields logits for the next token; generation repeats the pass once per output token.",
    },
    {
      id: "llm-q-pipeline",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In which order are these training stages usually applied to produce a chat assistant?",
      options: ["Preference tuning → pre-training → SFT", "Pre-training → SFT → preference tuning", "SFT → pre-training → preference tuning", "Pre-training only"],
      answer: 1,
      explanation: "Pre-training gives broad knowledge, SFT teaches the chat format and instruction following, preference tuning aligns responses with human (or principle-based) preferences.",
    },
    {
      id: "llm-q-cutoff",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "An LLM automatically learns about new events after deployment because it reads its users' conversations.",
      answer: false,
      explanation: "Weights are fixed after training. A model only knows newer information if the application supplies it in the prompt (search, retrieval, tools) or the provider releases a newly trained version.",
    },
    {
      id: "llm-q-stop",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your app parses JSON from a model and occasionally gets a `SyntaxError: Unexpected end of JSON input`. The response metadata says the stop reason was `max_tokens`. What happened?",
      options: [
        "The model does not support JSON",
        "Generation hit the output-token limit and the JSON was cut off",
        "Temperature was too low",
        "The system prompt was ignored",
      ],
      answer: 1,
      explanation: "The loop ended because the token budget ran out, not because the model finished. Raise the limit, request shorter output, and always check the stop reason before parsing.",
    },
    {
      id: "llm-q-limits",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about LLMs are true? (Select all that apply)",
      options: [
        "They can produce fluent but false statements",
        "Their output can vary between identical requests",
        "They store facts in a lookup table you can edit",
        "They generate output one token at a time",
        "They remember earlier API calls automatically",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Knowledge is distributed across weights; there is no editable table.", null, "Each request is independent; apps resend history."],
      explanation: "Hallucination, sampling variability and token-by-token generation are inherent. Memory across calls is an application concern.",
    },
    {
      id: "llm-q-autoregressive",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Generation where each produced token is appended to the input for the next prediction is called ____ generation.",
      accepted: ["autoregressive", "auto-regressive"],
      explanation: "Autoregressive models condition each prediction on their own previous outputs.",
    },
  ],

  recap: [
    "An LLM maps a token sequence to a probability distribution over the next token; generation loops this.",
    "Training: self-supervised pre-training → supervised instruction tuning → preference tuning (RLHF, DPO, …).",
    "Base models continue documents; chat models follow a chat template and answer requests.",
    "Knowledge is frozen at the training cutoff; supply current or private facts in the prompt.",
    "Outputs are probabilistic: expect variation and hallucination, and check stop reasons.",
  ],

  flashcards: [
    { id: "llm-fc-def", kind: "definition", front: "What is a large language model?", back: "A transformer network with billions of parameters trained to predict the next token; it generates text autoregressively." },
    { id: "llm-fc-base-chat", kind: "concept", front: "Base model vs chat model", back: "Base: pre-trained only, continues documents. Chat: plus SFT on dialogues and preference tuning, answers requests in a chat template." },
    { id: "llm-fc-stop", kind: "syntax", front: "Three common reasons generation stops", back: "End-of-turn token, stop sequence, or the `max_tokens` limit." },
    { id: "llm-fc-hallucinate", kind: "interview", front: "Why do LLMs hallucinate?", back: "They are trained to produce *likely* text, not verified facts, and have no built-in source checking." },
    { id: "llm-fc-memory", kind: "mistake", front: "Does the model remember my previous API call?", back: "No. Each call is stateless; the application must resend conversation history." },
  ],

  references: [
    { label: "Brown et al. (2020): Language Models are Few-Shot Learners (GPT-3)", url: "https://arxiv.org/abs/2005.14165" },
    { label: "Ouyang et al. (2022): Training language models to follow instructions with human feedback", url: "https://arxiv.org/abs/2203.02155" },
    { label: "Rafailov et al. (2023): Direct Preference Optimization", url: "https://arxiv.org/abs/2305.18290" },
    { label: "Anthropic docs: Models overview", url: "https://docs.anthropic.com/en/docs/about-claude/models/overview" },
    { label: "Hugging Face: Chat templates", url: "https://huggingface.co/docs/transformers/main/en/chat_templating" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Tokens and tokenization                                          */
/* -------------------------------------------------------------------------- */

const tokensAndTokenization: Lesson = {
  slug: "tokens-and-tokenization",
  title: "Tokens and Tokenization: How Text Becomes Numbers",
  level: "beginner",
  minutes: 40,
  summary: "Why LLMs read tokens rather than characters or words, how byte-pair encoding learns a vocabulary from merges, and how tokens determine cost, context limits and some surprising model failures.",
  objectives: [
    "Explain what a token is and why subword tokenization is used",
    "Train a byte-pair encoding (BPE) tokenizer on a tiny corpus and encode new words with it",
    "Explain byte-level BPE and why it never produces unknown tokens",
    "Estimate token counts and costs, and explain why they vary by language and content",
    "Relate tokenization to model quirks such as letter counting and arithmetic",
  ],
  keyConcepts: ["Token", "Vocabulary", "Token ID", "Subword tokenization", "Byte-pair encoding (BPE)", "Merge rules", "Byte-level BPE", "Special tokens", "Token budget"],

  what: `Neural networks work on numbers, so text must be converted into a sequence of integers before an LLM can read it. A **tokenizer** splits text into **tokens** (pieces from a fixed **vocabulary**) and maps each to an integer **token ID**:

\`"Tokenization is fun!" → ["Token", "ization", " is", " fun", "!"] → [3404, 2065, 374, 2523, 0]\` (IDs illustrative)

Tokens are usually **subwords**: common words are a single token (often including their leading space), rare words are split into several pieces, and any text can always be represented. Each model family ships its own tokenizer with a vocabulary of roughly 30,000 to 250,000 entries. Input limits, output limits, pricing and speed are all measured **in tokens**, not characters or words.`,

  why: `Tokenization decides what the model "sees":

- **Cost and limits.** Providers bill per input and output token, and context windows are counted in tokens. A rough English rule of thumb is ~4 characters or ~0.75 words per token, but code, numbers and many non-English languages use noticeably more tokens for the same content.
- **Odd failures.** Models struggle to count letters in "strawberry" or reverse strings because they see a few multi-character tokens, not individual letters. Numbers split into inconsistent chunks, which hurts arithmetic.
- **Correctness of your code.** Truncating "at 4,000 characters" can still overflow a token limit; splitting a token stream incorrectly corrupts multi-byte characters.

Understanding tokens lets you budget context, estimate costs and design prompts and chunking strategies that work with the tokenizer instead of against it.`,

  how: `Most modern LLM tokenizers use **byte-pair encoding (BPE)** or a close relative (WordPiece, Unigram/SentencePiece).

**Training a BPE vocabulary** (done once, before model training):

1. Split the training text into words (pre-tokenization) and each word into its basic symbols (characters, or bytes in byte-level BPE).
2. Count every pair of adjacent symbols across the corpus, weighted by word frequency.
3. **Merge** the most frequent pair into a new symbol (e.g. \`l\` + \`o\` → \`lo\`) and record the merge rule.
4. Repeat until the vocabulary reaches the target size. The ordered list of merges *is* the tokenizer.

**Encoding** new text: split it into symbols and apply the learned merges **in the order they were learned**. Frequent words collapse into one token; rare words remain as several pieces. Each final token is looked up in the vocabulary to get its ID.

**Decoding** reverses the mapping: IDs → token strings (or bytes) → concatenated text.`,

  subtopics: [
    {
      title: "Why subwords: characters vs words vs BPE",
      body: `| Scheme | Vocabulary | Sequence length | Unknown words |
|---|---|---|---|
| Characters | tiny (~100s) | very long | never |
| Words | huge (millions) | short | frequent (\`<UNK>\`) |
| Subwords (BPE) | 30k–250k | moderate | never (byte-level) |

Character-level sequences are long, and attention cost grows with sequence length. Word-level vocabularies explode and still miss new words, typos and code identifiers. Subwords balance both: frequent strings get their own token, everything else is composed from pieces.`,
    },
    {
      title: "Byte-level BPE and special tokens",
      body: `**Byte-level BPE** (used by GPT-2 onwards and many other models) starts from the 256 possible **UTF-8 bytes** instead of characters. Any string, including emoji and every script, is a sequence of bytes, so nothing is ever unknown. An emoji such as 🙂 is 4 bytes and may become several tokens.

Tokenizers also reserve **special tokens** that never come from normal text: begin/end of sequence, chat-role markers, end-of-turn, tool-call delimiters. They structure the chat template (Large Language Models lesson). Because user text could contain look-alike strings, tokenizers must not turn user-supplied text into real special tokens; failing to enforce that is an injection risk.`,
      code: {
        language: "javascript",
        code: `const bytes = (s) => new TextEncoder().encode(s).length;
console.log(bytes("a"), bytes("é"), bytes("日"), bytes("🙂")); // 1 2 3 4`,
      },
    },
    {
      title: "Tokens are not words: counting, costs and languages",
      body: `Leading spaces are usually part of the token (\` world\` differs from \`world\`), capitalisation changes tokens (\`Hello\` vs \`hello\`), and the same word can tokenize differently at the start of a sentence. Languages under-represented in the tokenizer's training data need more tokens per word, so the *same* message can cost more and use more of the context window in, say, Hindi or Amharic than in English.

To count tokens exactly, use the provider's tokenizer or **token counting endpoint**; character heuristics are for rough planning only. Different model families have different tokenizers, so the same text yields different counts across providers.`,
    },
    {
      title: "Numbers, code and other quirks",
      body: `BPE learns merges from frequency, so \`2024\` may be one token while \`2025\` is two, and \`1234567\` splits into arbitrary chunks. Some tokenizers deliberately split digits individually or into groups of three to make arithmetic more regular. Whitespace-heavy code (indentation) used to waste tokens until tokenizers learned merges for runs of spaces.

Practical consequences: ask models to use tools for exact arithmetic, do not rely on them to count characters, and prefer compact formats (e.g. minified JSON in prompts when readability by the model is not reduced) when token budgets are tight.`,
    },
  ],

  syntax: {
    body: "Tokenizers expose the same small API everywhere: encode text to IDs, decode IDs to text. Examples from common libraries (not runnable here):",
    code: {
      language: "python",
      code: `# OpenAI's open-source tokenizer library
import tiktoken
enc = tiktoken.get_encoding("o200k_base")   # encoding names change between model generations
ids = enc.encode("Tokenization is fun!")
print(len(ids), enc.decode(ids))

# Hugging Face tokenizers for open-weight models
from transformers import AutoTokenizer
tok = AutoTokenizer.from_pretrained("some-org/some-model")
print(tok.tokenize("Tokenization is fun!"))

# Hosted APIs also offer token counting before you send a request,
# e.g. Anthropic's count_tokens endpoint for a full messages payload.`,
    },
  },

  examples: [
    {
      id: "three-granularities",
      title: "Characters, words and subwords for the same text",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const text = "unhappiness is unbelievable";

const chars = [...text];
const words = text.split(" ");
// A hand-written subword vocabulary, longest match first (illustrative)
const vocab = ["un", "happi", "ness", " is", " ", "believ", "able"];

function greedySubwords(s) {
  const out = [];
  let i = 0;
  while (i < s.length) {
    const piece = vocab
      .filter((v) => s.startsWith(v, i))
      .sort((a, b) => b.length - a.length)[0] || s[i];
    out.push(piece);
    i += piece.length;
  }
  return out;
}

console.log("characters:", chars.length);
console.log("words:", words.length, words);
const sub = greedySubwords(text);
console.log("subwords:", sub.length, sub);`,
      expectedOutput: `characters: 27
words: 3 [ 'unhappiness', 'is', 'unbelievable' ]
subwords: 8 [ 'un', 'happi', 'ness', ' is', ' ', 'un', 'believ', 'able' ]`,
      explanation: "Characters give long sequences; words give a vocabulary that can never contain every possible word; subwords reuse meaningful pieces (`un`, `ness`, `able`) so rare words are built from common parts. Real tokenizers learn their pieces from data (next example) rather than from a hand-written list, and they use the learned merge order, not longest-match.",
    },
    {
      id: "train-bpe",
      title: "Training a BPE tokenizer: learning merges from a tiny corpus",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Word frequencies from a toy corpus (the classic BPE example)
const corpus = { low: 5, lower: 2, newest: 6, widest: 3 };

// Each word starts as a list of characters
let words = Object.entries(corpus).map(([w, freq]) => ({ symbols: [...w], freq }));

function countPairs(words) {
  const pairs = new Map();
  for (const { symbols, freq } of words) {
    for (let i = 0; i < symbols.length - 1; i++) {
      const key = symbols[i] + " " + symbols[i + 1];
      pairs.set(key, (pairs.get(key) || 0) + freq);
    }
  }
  return pairs;
}

function mergePair(symbols, a, b) {
  const out = [];
  for (let i = 0; i < symbols.length; i++) {
    if (symbols[i] === a && symbols[i + 1] === b) {
      out.push(a + b);
      i++; // skip the second half of the pair
    } else {
      out.push(symbols[i]);
    }
  }
  return out;
}

const merges = [];
for (let step = 1; step <= 6; step++) {
  const pairs = countPairs(words);
  let best = null;
  let bestCount = 0;
  for (const [pair, count] of pairs) {
    if (count > bestCount) { best = pair; bestCount = count; } // ties: first seen wins
  }
  const [a, b] = best.split(" ");
  merges.push([a, b]);
  words = words.map((w) => ({ ...w, symbols: mergePair(w.symbols, a, b) }));
  console.log("merge " + step + ": '" + a + "' + '" + b + "' (count " + bestCount + ")");
}
console.log(words.map((w) => w.symbols.join("|")).join("  "));`,
      expectedOutput: `merge 1: 'e' + 's' (count 9)
merge 2: 'es' + 't' (count 9)
merge 3: 'l' + 'o' (count 7)
merge 4: 'lo' + 'w' (count 7)
merge 5: 'n' + 'e' (count 6)
merge 6: 'ne' + 'w' (count 6)
low  low|e|r  new|est  w|i|d|est`,
      explanation: "Each round counts adjacent symbol pairs weighted by word frequency and merges the winner everywhere. After a few merges, frequent fragments such as `est` and `low` have become single symbols, and the corpus is described with fewer, larger units. Production tokenizers run tens of thousands of such merges over gigabytes of text, operate on bytes, and use regex pre-tokenization so merges never cross word or whitespace boundaries in unwanted ways.",
    },
    {
      id: "encode-new-words",
      title: "Encoding unseen words with learned merges and mapping to IDs",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Merges learned by the training example, in order
const merges = [["e", "s"], ["es", "t"], ["l", "o"], ["lo", "w"], ["n", "e"], ["ne", "w"]];

function encodeWord(word) {
  let symbols = [...word];
  for (const [a, b] of merges) {        // apply merges in learned order
    const out = [];
    for (let i = 0; i < symbols.length; i++) {
      if (symbols[i] === a && symbols[i + 1] === b) { out.push(a + b); i++; }
      else out.push(symbols[i]);
    }
    symbols = out;
  }
  return symbols;
}

// Vocabulary: base characters plus one entry per merge, in order
const base = [..."abcdefghijklmnopqrstuvwxyz"];
const vocab = [...base, ...merges.map(([a, b]) => a + b)];
const idOf = (tok) => vocab.indexOf(tok);

for (const word of ["lowest", "newer", "slow", "zest"]) {
  const tokens = encodeWord(word);
  console.log(word.padEnd(7), tokens.join("|").padEnd(12), tokens.map(idOf));
}
console.log("decode [31, 27]:", [31, 27].map((id) => vocab[id]).join(""));`,
      expectedOutput: `lowest  low|est      [ 29, 27 ]
newer   new|e|r      [ 31, 4, 17 ]
slow    s|low        [ 18, 29 ]
zest    z|est        [ 25, 27 ]
decode [31, 27]: newest`,
      explanation: "Words never seen in training (`lowest`, `slow`, `zest`) are still encoded: known fragments become single tokens and the rest falls back to characters. Each token maps to a stable integer ID (base characters 0–25, merged tokens 26–31); the model only ever sees those integers. Decoding concatenates token strings back into text. Merge **order** matters: applying them in a different order can produce a different segmentation than the one the model was trained with.",
    },
    {
      id: "token-budget-cost",
      title: "Real-world: estimating tokens and cost before calling an API",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Rough planning heuristic: ~4 characters per token for English prose.
// Use the provider's tokenizer or token-counting endpoint for exact numbers.
const estimateTokens = (text) => Math.ceil(text.length / 4);

const samples = {
  english: "Please summarise the attached quarterly report in three bullet points.",
  json: JSON.stringify({ orderId: 991823, items: [{ sku: "A-1", qty: 2 }, { sku: "B-7", qty: 1 }] }),
  emoji: "🙂🙂🙂🙂🙂",
};
for (const [kind, text] of Object.entries(samples)) {
  const utf8 = new TextEncoder().encode(text).length;
  console.log(kind.padEnd(8), "chars", String(text.length).padStart(3), "bytes", String(utf8).padStart(3), "~tokens", estimateTokens(text));
}

// Hypothetical prices in dollars per million tokens (real prices vary by model and change often)
const pricing = { inputPerMTok: 3, outputPerMTok: 15 };
function estimateCost(inputTokens, outputTokens) {
  return (inputTokens * pricing.inputPerMTok + outputTokens * pricing.outputPerMTok) / 1e6;
}
// 50,000 requests/day, each 1,200 input tokens and 300 output tokens
const daily = 50000 * estimateCost(1200, 300);
console.log("estimated daily cost: $" + daily.toFixed(2));`,
      expectedOutput: `english  chars  70 bytes  70 ~tokens 18
json     chars  72 bytes  72 ~tokens 18
emoji    chars  10 bytes  20 ~tokens 3
estimated daily cost: $405.00`,
      explanation: "Character-based estimates are fine for capacity planning but can be badly off for JSON, code, numbers, emoji and non-English text (five emoji are 20 UTF-8 bytes and JavaScript's `length` counts 10 UTF-16 units, so the heuristic guesses 3 tokens, while real tokenizers often spend one or more tokens per emoji). Output tokens usually cost several times more than input tokens, so the response length you allow matters. For billing-critical or limit-critical logic, count with the real tokenizer.",
    },
  ],

  visualization: {
    id: "ai-tokenizer",
    caption: "Type any text and watch it split into tokens and IDs. Try a rare word, a long number, code with indentation, an emoji and a sentence in another language, and compare token counts. Step through the BPE merge list to see how frequent pairs become single tokens.",
  },

  internals: `### Pre-tokenization

Before BPE runs, text is split with a regular expression into chunks (words with their leading space, runs of digits, punctuation, whitespace). Merges are learned and applied **within** chunks only, which prevents tokens like \`dog.\` or \`the cat\` from forming and makes tokenization more predictable. Different tokenizers use different patterns, e.g. splitting numbers into at most 3 digits.

### Vocabulary size trade-off

A larger vocabulary means shorter sequences (cheaper attention, more text per context window) but a larger embedding matrix and output softmax (\`vocab_size × hidden_size\` parameters each) and rarer, less-trained tokens. Vocabularies have grown from ~50k (GPT-2) to 100k–250k in recent models, partly to serve more languages efficiently.

### From IDs to vectors

The model's first layer is an **embedding lookup**: token ID \`i\` selects row \`i\` of a learned matrix, giving a vector of a few thousand numbers. Everything downstream operates on these vectors (Embeddings lesson). The final layer projects back to vocabulary size to score every possible next token.

### Encoding efficiently

Naive BPE encoding (repeatedly scanning for merges) is quadratic. Production tokenizers (e.g. tiktoken, Hugging Face tokenizers written in Rust) apply merges by **rank** with priority queues and cache results per pre-tokenized chunk, encoding millions of tokens per second.

> [!NOTE]
> Tokenizers are tied to models. Never encode with one model's tokenizer and send the IDs (or count limits) for another model.`,

  mistakes: [
    {
      title: "Budgeting context in characters or words",
      explanation: "Limits and prices are in tokens. A character-based cut-off can still overflow the context window for code, numbers or non-English text. Count tokens with the provider's tool and keep a safety margin.",
      wrong: { language: "javascript", code: `const prompt = document.slice(0, 16000); // "16k context" ≠ 16k characters` },
      right: { language: "javascript", code: `const tokens = await countTokens(prompt);   // provider tokenizer / endpoint\nif (tokens > budget) prompt = truncateByTokens(prompt, budget);` },
    },
    {
      title: "Asking the model to count or index characters",
      explanation: "The model sees tokens such as `straw` + `berry`, not letters, so counting characters, reversing strings or exact substring positions are unreliable. Do these operations in code (or let the model call a tool).",
      wrong: { language: "text", code: `Prompt: "How many r's are in this 40-character product code? ..."` },
      right: { language: "javascript", code: `const count = [...code].filter((c) => c === "r").length; // deterministic` },
    },
    {
      title: "Splitting a byte stream in the middle of a character",
      explanation: "When streaming or chunking raw bytes, cutting inside a multi-byte UTF-8 sequence produces replacement characters (`�`). Decode with a streaming decoder (`new TextDecoder()` with `{ stream: true }`) or split on token/character boundaries.",
      wrong: { language: "javascript", code: `const bytes = new TextEncoder().encode("café");\nconsole.log(new TextDecoder().decode(bytes.slice(0, 4))); // "caf\\uFFFD"` },
      right: { language: "javascript", code: `const dec = new TextDecoder();\nlet text = dec.decode(bytes.slice(0, 4), { stream: true });\ntext += dec.decode(bytes.slice(4)); // "café"` },
    },
    {
      title: "Assuming all models tokenize the same way",
      explanation: "Token counts for the same text differ between model families and sometimes between model generations of the same provider. Re-measure costs and limits when switching models.",
    },
  ],

  bestPractices: [
    "Count tokens with the target model's tokenizer or the provider's counting endpoint for anything that enforces limits or bills money.",
    "Keep a safety margin below the context limit for the response and any tool results.",
    "Use deterministic code (or tools) for character-level operations and exact arithmetic.",
    "Measure token usage from API responses (`usage` fields) in production and alert on unexpected growth.",
    "Prefer compact prompt formats and remove boilerplate; every repeated token is paid for on every request.",
  ],

  interview: [
    {
      question: "Why do LLMs use subword tokenization instead of words or characters?",
      answer: "Characters make sequences very long (attention cost grows with length), and words need an enormous vocabulary yet still hit unknown words, typos and identifiers. Subword schemes like BPE give a fixed, moderate vocabulary where frequent strings are single tokens and anything else is composed from pieces, so there are no unknown tokens and sequences stay reasonably short.",
      level: "beginner",
    },
    {
      question: "Walk through how BPE training works.",
      answer: "Start with each word split into base symbols (characters or bytes). Count all adjacent symbol pairs weighted by word frequency, merge the most frequent pair into a new symbol, record the merge, update the corpus, and repeat until the target vocabulary size is reached. Encoding new text applies the recorded merges in the same order.",
      level: "intermediate",
    },
    {
      question: "Why can't LLMs reliably count the letters in a word?",
      answer: "They never see the letters: the word arrives as one or a few token IDs whose embeddings only implicitly encode spelling. Counting requires spelling knowledge learned indirectly from data, which is unreliable. Use code or a tool for such tasks, or ask the model to spell the word out first, which turns letters into separate tokens.",
      level: "intermediate",
    },
    {
      question: "What is byte-level BPE and what problem does it solve?",
      answer: "BPE whose base alphabet is the 256 UTF-8 byte values rather than Unicode characters. Every possible string is a sequence of bytes, so the tokenizer can encode any input (any script, emoji, binary-ish text) without an unknown token, while merges still make common sequences compact.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "tok-most-frequent-pair",
      title: "Find the most frequent adjacent pair",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `mostFrequentPair(words)` where `words` is an array of `{ symbols: string[], freq: number }`. Count adjacent symbol pairs weighted by `freq` and return the winning pair as a two-element array `[a, b]`. If several pairs tie, return the one encountered first (scanning words in order, left to right). Return `null` if there are no pairs.",
      requirements: ["Weight each pair by the word's frequency", "First-seen wins ties", "Return null when no word has 2+ symbols"],
      input: "mostFrequentPair([{ symbols: ['a','b','c'], freq: 1 }, { symbols: ['b','c'], freq: 2 }])",
      expectedOutput: "['b', 'c']",
      starter: `function mostFrequentPair(words) {
  // count pairs in a Map (keeps insertion order), then pick the max
  return null;
}
`,
      hints: [
        "Use a `Map` keyed by `a + \"\\u0000\" + b` (or store arrays) so insertion order is preserved.",
        "When choosing the best, only replace it when `count > bestCount` (strictly greater) so earlier pairs win ties.",
      ],
      tests: [
        { description: "frequency weighting", call: "mostFrequentPair([{ symbols: ['a','b','c'], freq: 1 }, { symbols: ['b','c'], freq: 2 }])", expected: ["b", "c"] },
        { description: "tie: first seen wins", call: "mostFrequentPair([{ symbols: ['x','y','z'], freq: 1 }])", expected: ["x", "y"] },
        { description: "no pairs", call: "mostFrequentPair([{ symbols: ['a'], freq: 3 }])", expected: null },
        { description: "classic corpus first merge", call: "mostFrequentPair([{ symbols: [...'low'], freq: 5 }, { symbols: [...'lower'], freq: 2 }, { symbols: [...'newest'], freq: 6 }, { symbols: [...'widest'], freq: 3 }])", expected: ["e", "s"], hidden: true },
      ],
      solution: `function mostFrequentPair(words) {
  const counts = new Map();
  for (const { symbols, freq } of words) {
    for (let i = 0; i < symbols.length - 1; i++) {
      const key = symbols[i] + "\\u0000" + symbols[i + 1];
      counts.set(key, (counts.get(key) || 0) + freq);
    }
  }
  let best = null;
  let bestCount = 0;
  for (const [key, count] of counts) {
    if (count > bestCount) {
      best = key;
      bestCount = count;
    }
  }
  return best === null ? null : best.split("\\u0000");
}`,
      explanation: "This is the core statistic of BPE training. Using a separator character that cannot appear in symbols avoids ambiguity (`'a b' + 'c'` vs `'a' + 'b c'`). Deterministic tie-breaking matters: two tokenizers trained on the same data must produce the same merges, or IDs would not match the model.",
    },
    {
      kind: "code",
      id: "tok-apply-merge",
      title: "Apply one merge rule",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `applyMerge(symbols, [a, b])` that returns a new array in which every non-overlapping adjacent occurrence of `a` followed by `b` (scanning left to right) is replaced by the single symbol `a + b`.",
      requirements: ["Scan left to right", "Occurrences must not overlap", "Do not mutate the input array"],
      input: "applyMerge(['l','o','w'], ['l','o'])",
      expectedOutput: "['lo', 'w']",
      starter: `function applyMerge(symbols, [a, b]) {
  return symbols;
}
`,
      hints: [
        "Use an index loop; when `symbols[i] === a && symbols[i + 1] === b`, push `a + b` and skip one extra position.",
        "Otherwise push `symbols[i]` unchanged.",
      ],
      tests: [
        { description: "basic merge", call: "applyMerge(['l','o','w'], ['l','o'])", expected: ["lo", "w"] },
        { description: "multiple occurrences", call: "applyMerge(['e','s','t','e','s'], ['e','s'])", expected: ["es", "t", "es"] },
        { description: "non-overlapping: a a a with (a,a)", call: "applyMerge(['a','a','a'], ['a','a'])", expected: ["aa", "a"] },
        { description: "no match leaves symbols unchanged", call: "applyMerge(['x','y'], ['y','x'])", expected: ["x", "y"], hidden: true },
      ],
      solution: `function applyMerge(symbols, [a, b]) {
  const out = [];
  for (let i = 0; i < symbols.length; i++) {
    if (symbols[i] === a && symbols[i + 1] === b) {
      out.push(a + b);
      i++;
    } else {
      out.push(symbols[i]);
    }
  }
  return out;
}`,
      explanation: "Left-to-right, non-overlapping replacement is the standard convention, which is why `a a a` becomes `aa a` rather than `a aa`. Any deviation from the convention used at training time would produce token sequences the model never saw.",
    },
    {
      kind: "code",
      id: "tok-bpe-encode",
      title: "Encode text with a merge list and vocabulary",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`bpeEncode(text, merges, vocab)\`:

1. Split \`text\` on spaces into words (ignore empty strings).
2. For each word, start from its characters and apply every merge in \`merges\` **in order** (left-to-right, non-overlapping).
3. Map each resulting token to its index in \`vocab\`; tokens not in \`vocab\` map to \`-1\`.

Return a flat array of IDs for the whole text.`,
      requirements: ["Apply merges in the given order", "Encode each word independently", "Unknown tokens map to -1"],
      input: "bpeEncode('low', [['l','o'],['lo','w']], ['l','o','w','lo','low'])",
      expectedOutput: "[4]",
      starter: `function bpeEncode(text, merges, vocab) {
  const ids = [];
  return ids;
}
`,
      hints: [
        "Reuse your `applyMerge` logic inside a loop over `merges`.",
        "`text.split(\" \").filter(Boolean)` gives the words.",
        "`vocab.indexOf(token)` returns -1 automatically for unknown tokens.",
      ],
      tests: [
        { description: "fully merged word", call: "bpeEncode('low', [['l','o'],['lo','w']], ['l','o','w','lo','low'])", expected: [4] },
        { description: "partial merges", call: "bpeEncode('slow', [['l','o'],['lo','w']], ['s','l','o','w','lo','low'])", expected: [0, 5] },
        { description: "multiple words", call: "bpeEncode('low  lo', [['l','o'],['lo','w']], ['l','o','w','lo','low'])", expected: [4, 3] },
        { description: "unknown characters map to -1", call: "bpeEncode('lox', [['l','o']], ['l','o','lo'])", expected: [2, -1] },
        { description: "merge order matters", call: "bpeEncode('abc', [['b','c'],['a','b']], ['a','b','c','ab','bc'])", expected: [0, 4], hidden: true },
      ],
      solution: `function bpeEncode(text, merges, vocab) {
  const ids = [];
  for (const word of text.split(" ").filter(Boolean)) {
    let symbols = [...word];
    for (const [a, b] of merges) {
      const out = [];
      for (let i = 0; i < symbols.length; i++) {
        if (symbols[i] === a && symbols[i + 1] === b) {
          out.push(a + b);
          i++;
        } else {
          out.push(symbols[i]);
        }
      }
      symbols = out;
    }
    for (const token of symbols) ids.push(vocab.indexOf(token));
  }
  return ids;
}`,
      explanation: "The hidden test shows why order matters: with `b+c` learned first, `abc` becomes `a|bc` and the later `a+b` rule never fires. Real byte-level tokenizers would never produce `-1`, because every byte is in the base vocabulary; character-level toy tokenizers like this one need an unknown-token fallback.",
    },
  ],

  quiz: [
    {
      id: "tok-q-unit",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Context window sizes and API prices are measured in…",
      options: ["Characters", "Words", "Tokens", "Bytes"],
      answer: 2,
      explanation: "Models consume token IDs, so limits and billing are in tokens. Characters and words only approximate token counts.",
    },
    {
      id: "tok-q-merge-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "Merges learned in this order are applied to the word `lowest`. What is the result?",
      code: { language: "text", code: `merges: (e, s) → (es, t) → (l, o) → (lo, w)\nword:   l o w e s t` },
      options: ["low|est", "lo|w|est", "l|o|w|es|t", "lowest"],
      answer: 0,
      optionNotes: [null, "The later merge (lo, w) also applies.", "Both (es, t) and the l-o-w merges apply.", "No merge produces the whole word."],
      explanation: "`e s` → `es`, then `es t` → `est`, then `l o` → `lo`, then `lo w` → `low`, giving `low|est`.",
    },
    {
      id: "tok-q-bytelevel",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A byte-level BPE tokenizer can encode any string, including emoji and any script, without an unknown token.",
      answer: true,
      explanation: "Its base vocabulary contains all 256 byte values, and every string is a sequence of UTF-8 bytes.",
    },
    {
      id: "tok-q-strawberry",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A product feature asks the LLM to report how many characters a user-entered code contains, and it is often off by one or two. Best fix?",
      options: [
        "Increase the temperature",
        "Compute the length in application code (or give the model a tool that does)",
        "Ask the model to be more careful",
        "Switch to a model with a larger context window",
      ],
      answer: 1,
      explanation: "The model sees multi-character tokens, not characters, so counting is inherently unreliable. Exact operations belong in deterministic code.",
    },
    {
      id: "tok-q-cost",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which inputs typically need **more tokens per character** than plain English prose? (Select all that apply)",
      options: ["Long random-looking numbers and IDs", "Text in languages under-represented in the tokenizer's training data", "Emoji", "Common English words"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Common English words are often a single token each."],
      explanation: "Tokenizers are optimised for frequent patterns in their training data; rare strings, under-represented scripts and multi-byte symbols split into more pieces.",
    },
    {
      id: "tok-q-bpe-step",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In BPE training, the most frequent adjacent pair of symbols is replaced by a new symbol. This operation is called a ____.",
      accepted: ["merge", "merge rule", "merging"],
      explanation: "The ordered list of merges defines the tokenizer.",
    },
  ],

  recap: [
    "Tokenizers map text to integer token IDs from a fixed vocabulary; models only see the IDs.",
    "BPE learns merges of frequent adjacent symbol pairs; encoding applies them in learned order.",
    "Byte-level BPE starts from 256 bytes, so no input is ever unknown.",
    "Limits and prices are in tokens; counts vary by language, content type and model family.",
    "Tokenization explains weaknesses in letter counting and arithmetic: use code or tools for exactness.",
  ],

  flashcards: [
    { id: "tok-fc-token", kind: "definition", front: "What is a token?", back: "A unit from the tokenizer's vocabulary (often a subword, frequently with a leading space) mapped to an integer ID." },
    { id: "tok-fc-bpe", kind: "concept", front: "BPE training in one sentence", back: "Repeatedly merge the most frequent adjacent symbol pair into a new symbol and record the merge, until the vocabulary is large enough." },
    { id: "tok-fc-heuristic", kind: "syntax", front: "Rough English token estimate", back: "≈ 4 characters or ≈ 0.75 words per token; use the real tokenizer for exact counts." },
    { id: "tok-fc-count-letters", kind: "mistake", front: "Why not ask an LLM to count characters?", back: "It sees multi-character tokens, not letters; do it in code." },
    { id: "tok-fc-bytes", kind: "interview", front: "Why use byte-level BPE?", back: "Its 256-byte base alphabet can represent any string, so there are no unknown tokens." },
  ],

  references: [
    { label: "Sennrich et al. (2016): Neural Machine Translation of Rare Words with Subword Units (BPE)", url: "https://arxiv.org/abs/1508.07909" },
    { label: "Hugging Face: Summary of the tokenizers", url: "https://huggingface.co/docs/transformers/tokenizer_summary" },
    { label: "OpenAI tiktoken (open-source tokenizer)", url: "https://github.com/openai/tiktoken" },
    { label: "Anthropic docs: Token counting", url: "https://docs.anthropic.com/en/docs/build-with-claude/token-counting" },
    { label: "Karpathy: minbpe (minimal BPE implementation)", url: "https://github.com/karpathy/minbpe" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const llmsAndTokens: Module = {
  slug: "llms-and-tokens",
  title: "Large Language Models and Tokens",
  level: "beginner",
  introduction: `This module answers two foundational questions: what does a large language model actually compute, and what does it read? You will build a toy language model that predicts the next word, run the autoregressive generation loop with real stop conditions, see how base models become chat assistants, and train a byte-pair encoding tokenizer from scratch to understand why tokens, not words, drive cost, limits and some surprising failures.`,
  objectives: [
    "Explain LLMs as autoregressive next-token predictors and describe their training pipeline",
    "Distinguish base and chat models and explain knowledge cutoffs, hallucination and non-determinism",
    "Train and apply a BPE tokenizer and map tokens to IDs",
    "Estimate token counts and costs and design around tokenization quirks",
  ],
  lessons: [largeLanguageModels, tokensAndTokenization],
  quiz: [
    {
      id: "llt-m-loop",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "How many forward passes does a model need to generate a 50-token answer (ignoring the prompt)?",
      options: ["1", "About 50, one per generated token", "50 × prompt length", "It depends on the temperature"],
      answer: 1,
      explanation: "Autoregressive generation runs one forward pass per new token (the KV cache avoids recomputing the prompt each time).",
    },
    {
      id: "llt-m-chat-template",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Under the hood, a list of chat messages is rendered into a single token sequence with special role tokens before the model sees it.",
      answer: true,
      explanation: "The chat template turns roles and messages into one sequence; the model continues the open assistant turn.",
    },
    {
      id: "llt-m-bpe",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With word frequencies `{ hug: 10, pug: 5, hugs: 5 }`, which pair does BPE merge first?",
      options: ["h + u", "u + g", "g + s", "p + u"],
      answer: 1,
      optionNotes: ["`h u` appears 10 + 5 = 15 times.", null, "`g s` appears only 5 times.", "`p u` appears 5 times."],
      explanation: "`u g` occurs in all three words: 10 + 5 + 5 = 20, the highest count.",
    },
    {
      id: "llt-m-cutoff",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Users ask your assistant about a library version released last month and get confident but wrong answers. What is the most robust fix?",
      options: [
        "Lower the temperature",
        "Retrieve the library's current docs and include them in the prompt",
        "Tell the model it is an expert",
        "Increase max_tokens",
      ],
      answer: 1,
      explanation: "The model's knowledge stops at its training cutoff. Supplying current documentation (retrieval or tools) grounds the answer.",
    },
    {
      id: "llt-m-tokens-cost",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which are measured in tokens? (Select all that apply)",
      options: ["Context window size", "Input pricing", "Output pricing", "The `max_tokens` limit", "Model parameter count"],
      answers: [0, 1, 2, 3],
      optionNotes: [null, null, null, null, "Parameters are learned weights, unrelated to token counts."],
      explanation: "Everything about a request's size and price is in tokens; parameter count describes the model itself.",
    },
    {
      id: "llt-m-stop-reason",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "If the response's stop reason indicates the output-token limit was reached, the output is probably ____ (one word).",
      accepted: ["truncated", "incomplete", "cut off", "cutoff"],
      explanation: "Generation stopped because the budget ran out, not because the model finished, so check before parsing or displaying.",
    },
  ],
  assignment: {
    title: "Build a mini tokenizer and token-budget tool",
    brief: "Create a small JavaScript library that trains a BPE tokenizer on a text corpus of your choice, encodes and decodes text, and reports token-based budget and cost estimates, then compare it with a real tokenizer.",
    requirements: [
      "`train(corpus, numMerges)` returns an ordered merge list and a vocabulary with stable IDs",
      "`encode(text)` returns token IDs and `decode(ids)` reproduces the original text for in-vocabulary input",
      "Deterministic tie-breaking documented and tested",
      "A `budget(text, contextLimit, reservedForOutput)` helper reports whether a prompt fits",
      "A short write-up comparing your token counts with a production tokenizer (e.g. the provider's tokenizer page or tiktoken) for English, code, numbers and another language",
    ],
    acceptanceCriteria: [
      "Round-trip `decode(encode(text)) === text` holds for at least 20 test sentences",
      "Training the same corpus twice yields identical merges",
      "Increasing `numMerges` reduces the average tokens per word on the training corpus",
      "The write-up explains at least two cases where character-based estimates were wrong",
    ],
    stretchGoals: [
      "Switch the base alphabet to UTF-8 bytes (byte-level BPE) so any input encodes",
      "Add regex pre-tokenization that keeps leading spaces with words",
      "Implement a bigram generator on top of your token IDs and generate text",
    ],
  },
  summary: [
    "An LLM is a next-token predictor; generation is an autoregressive loop with explicit stop conditions.",
    "Chat assistants are base models plus instruction tuning and preference tuning, prompted through a chat template.",
    "Knowledge is frozen at training time and outputs are probabilistic: ground, validate and evaluate.",
    "Tokenizers (usually byte-level BPE) turn text into IDs; tokens govern cost, limits and several failure modes.",
  ],
};

export default llmsAndTokens;
