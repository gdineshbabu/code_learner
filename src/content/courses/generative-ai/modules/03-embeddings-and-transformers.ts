import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Embeddings                                                       */
/* -------------------------------------------------------------------------- */

const embeddings: Lesson = {
  slug: "embeddings",
  title: "Embeddings: Meaning as Vectors",
  level: "intermediate",
  minutes: 35,
  summary: "Represent tokens and texts as vectors so that similar meanings end up close together, and measure closeness with dot product, cosine similarity and Euclidean distance.",
  objectives: [
    "Explain what an embedding is and why neural networks need vectors instead of ids",
    "Compute dot product, cosine similarity and Euclidean distance by hand and in code",
    "Explain why normalising vectors makes dot product and cosine similarity equivalent",
    "Implement brute-force nearest-neighbour search over a small set of embeddings",
    "Distinguish token embeddings inside a model from sentence embeddings produced by embedding models",
  ],
  keyConcepts: ["Embedding vector", "Embedding table", "Cosine similarity", "Dot product", "Euclidean distance", "L2 normalisation", "Nearest-neighbour search", "Mean pooling", "Dimensionality"],

  what: `An **embedding** is a list of numbers (a vector) that represents a piece of data, such as a token, a sentence, an image or a product, so that **things with similar meaning have vectors that point in similar directions**.

A model cannot do arithmetic on the word "cat" or on token id \`9246\`. It can do arithmetic on a vector like \`[0.12, -0.53, 0.88, …]\`. Real embeddings have hundreds to a few thousand dimensions; in this lesson we use 3–4 hand-made dimensions so you can see every number.

There are two kinds you will meet constantly:

- **Token embeddings**: rows of a learned lookup table inside an LLM. Token id → vector is the first thing a transformer does.
- **Text (sentence) embeddings**: one vector for a whole passage, produced by a dedicated *embedding model*. These power semantic search, RAG, clustering, deduplication and recommendations.`,

  why: `Keyword matching fails on meaning: a search for "how do I reset my password" does not match a help article titled "Recovering account access" because they share almost no words. Embeddings turn the question "are these two texts about the same thing?" into a cheap geometric question: **how close are their vectors?**

That single idea underlies:

- **Semantic search and RAG**: find the passages closest to a question (module *Retrieval-Augmented Generation*).
- **Classification and clustering** without hand-written rules.
- **Deduplication**: near-identical support tickets have near-identical vectors.
- **The transformer itself**: every token enters the network as an embedding, and attention (next lesson) is built from dot products between vectors.`,

  how: `1. **Lookup (token embeddings).** A model has an embedding matrix of shape \`vocabSize × d\`. Token id \`i\` selects row \`i\`. The rows start random and are adjusted by gradient descent during training, so tokens used in similar contexts drift towards similar vectors.
2. **Encoding (text embeddings).** An embedding model runs the whole text through a transformer and **pools** the per-token output vectors into one vector (mean pooling, or the vector of a special token). It is trained, usually with a *contrastive* objective, so that related pairs (question, answering passage) score higher than unrelated pairs.
3. **Comparison.** Similarity is measured geometrically:
   - **Dot product** \`a·b = Σ aᵢbᵢ\`: large when vectors point the same way *and* are long.
   - **Cosine similarity** \`a·b / (|a||b|)\`: only the angle; ranges from -1 to 1.
   - **Euclidean distance** \`√Σ(aᵢ−bᵢ)²\`: straight-line distance; smaller is closer.
4. **Search.** To answer a query, embed it with the *same model*, compare it with every stored vector (or use an approximate index for millions of vectors) and return the top-k closest.`,

  subtopics: [
    {
      title: "Vector space semantics",
      body: `Each dimension of a learned embedding is not a human-readable feature, but **directions** in the space often encode meaning. In our toy 4-dimensional space we hand-label the axes \`[royalty, animal, food, tech]\` so that you can reason about the numbers. "cat" and "dog" both have a large *animal* component, so they are close; "pizza" points somewhere else entirely.

Famous demonstrations such as *king − man + woman ≈ queen* come from early word-embedding models (word2vec, GloVe). They work for some relations and fail for many others, so treat them as intuition, not as a guarantee about modern models.`,
      code: {
        language: "javascript",
        code: `// Hand-made 4-d embeddings: [royalty, animal, food, tech]
const vectors = {
  cat:    [0.10, 0.90, 0.10, 0.00],
  dog:    [0.15, 0.85, 0.05, 0.05],
  pizza:  [0.00, 0.05, 0.95, 0.10],
  laptop: [0.05, 0.00, 0.05, 0.95],
};`,
      },
    },
    {
      title: "Dot product, cosine similarity and Euclidean distance",
      body: `All three compare vectors, but they answer slightly different questions:

| Metric | Formula | Range | Closer means |
|---|---|---|---|
| Dot product | \`Σ aᵢbᵢ\` | unbounded | larger |
| Cosine similarity | \`a·b / (‖a‖‖b‖)\` | −1 … 1 | larger |
| Euclidean (L2) distance | \`√Σ(aᵢ−bᵢ)²\` | 0 … ∞ | smaller |

The dot product mixes **direction** and **magnitude**: a long vector can win just because it is long. Cosine similarity divides by the lengths, so only direction matters. Always use the metric the embedding model was trained for; the model's documentation says which one.`,
    },
    {
      title: "Normalisation makes the metrics agree",
      body: `If every vector is scaled to length 1 (**L2-normalised**), then \`‖a‖ = ‖b‖ = 1\` and:

- cosine similarity **equals** the dot product, and
- squared Euclidean distance equals \`2 − 2·cos\`, so ranking by distance gives the same order as ranking by cosine.

That is why many embedding APIs return unit-length vectors and why vector databases often recommend normalising at insert time and using the cheaper dot product at query time.`,
      code: {
        language: "javascript",
        code: `const norm = (v) => Math.sqrt(v.reduce((s, x) => s + x * x, 0));
const normalize = (v) => { const n = norm(v); return v.map((x) => x / n); };`,
      },
    },
    {
      title: "Nearest-neighbour search",
      body: `**k-nearest-neighbour (kNN)** search returns the k stored vectors most similar to a query. The exact, brute-force version compares the query with every vector: \`O(N · d)\` per query. That is perfectly fine for thousands of vectors and is what the examples here do.

For millions of vectors, systems use **approximate nearest-neighbour (ANN)** indexes such as HNSW graphs or IVF clustering, trading a little recall for large speed-ups. Those indexes and the databases that host them are covered in *Semantic Search and Vector Databases* (module 8).`,
    },
    {
      title: "Token embeddings vs sentence embeddings",
      body: `- **Token embeddings** live *inside* an LLM. They are the first layer, are learned together with the rest of the network, and are not something you usually call an API for. The same matrix is often reused (*weight tying*) to turn the final hidden state back into vocabulary scores.
- **Sentence/text embeddings** come from a separate **embedding model** with its own API endpoint. You send text, you get back one fixed-length vector (for example 384, 768, 1024 or 3072 numbers depending on the model).

You cannot compare vectors from two different embedding models, or even two versions of the same model: their spaces are unrelated. Re-embed the whole corpus when you change models.`,
    },
    {
      title: "Dimensionality and bias",
      body: `More dimensions can capture finer distinctions but cost more memory (\`N × d × 4\` bytes for float32) and slower search. Some models are trained so that you can **truncate** vectors (keep the first 256 of 1024 dimensions) with modest quality loss; only do this when the model documents support for it.

Embeddings learn from human text, so they also learn its **biases**: occupations may sit closer to one gender, names from some groups closer to negative words. Audit retrieval and classification results on sensitive attributes before relying on them.`,
    },
  ],

  syntax: {
    body: "The core operations are a few lines each. Real applications call an embedding API (shown as a non-runnable sketch) and then use exactly these functions.",
    code: {
      language: "typescript",
      code: `type Vector = number[];

const dot = (a: Vector, b: Vector) => a.reduce((s, x, i) => s + x * b[i], 0);
const norm = (a: Vector) => Math.sqrt(dot(a, a));
const cosine = (a: Vector, b: Vector) => dot(a, b) / (norm(a) * norm(b));
const euclidean = (a: Vector, b: Vector) =>
  Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0));

// Shape of a typical embedding API call (not runnable here; names vary by provider):
// const res = await client.embeddings.create({ model: EMBEDDING_MODEL, input: ["text one", "text two"] });
// const vectors: Vector[] = res.data.map((d) => d.embedding);`,
    },
  },

  examples: [
    {
      id: "cosine-basic",
      title: "Cosine similarity between hand-made word vectors",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Axes: [royalty, animal, food, tech]
const vectors = {
  cat:    [0.10, 0.90, 0.10, 0.00],
  dog:    [0.15, 0.85, 0.05, 0.05],
  pizza:  [0.00, 0.05, 0.95, 0.10],
  laptop: [0.05, 0.00, 0.05, 0.95],
};

const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const norm = (a) => Math.sqrt(dot(a, a));
const cosine = (a, b) => dot(a, b) / (norm(a) * norm(b));

for (const other of ["dog", "pizza", "laptop"]) {
  console.log("cat vs " + other + ": " + cosine(vectors.cat, vectors[other]).toFixed(3));
}`,
      expectedOutput: `cat vs dog: 0.995
cat vs pizza: 0.161
cat vs laptop: 0.012`,
      explanation: "Both pets have a dominant *animal* component, so their vectors point in almost the same direction (cosine close to 1). `pizza` and `laptop` point along different axes, so their cosine is close to 0. Real embedding spaces work the same way, just with hundreds of unlabelled dimensions.",
    },
    {
      id: "metrics-normalise",
      title: "Why magnitude matters for dot product but not cosine",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const norm = (a) => Math.sqrt(dot(a, a));
const cosine = (a, b) => dot(a, b) / (norm(a) * norm(b));
const euclidean = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0));
const normalize = (a) => a.map((x) => x / norm(a));

const query = [1, 1, 0];
const short = [0.5, 0.5, 0];   // same direction, shorter
const long = [3, 0.5, 0];      // different direction, but long

console.log("dot   short=" + dot(query, short).toFixed(2) + " long=" + dot(query, long).toFixed(2));
console.log("cos   short=" + cosine(query, short).toFixed(2) + " long=" + cosine(query, long).toFixed(2));
console.log("euclid short=" + euclidean(query, short).toFixed(2) + " long=" + euclidean(query, long).toFixed(2));

// After L2 normalisation, dot product == cosine similarity
const [q, s, l] = [query, short, long].map(normalize);
console.log("normalised dot short=" + dot(q, s).toFixed(2) + " long=" + dot(q, l).toFixed(2));`,
      expectedOutput: `dot   short=1.00 long=3.50
cos   short=1.00 long=0.81
euclid short=0.71 long=2.06
normalised dot short=1.00 long=0.81`,
      explanation: "The raw dot product prefers `long` only because it is long, even though `short` points in exactly the query's direction. Cosine similarity ignores length and correctly prefers `short`. Once every vector is normalised to length 1, the dot product gives the same numbers as cosine, which is why systems normalise at insert time and use the cheaper dot product at query time.",
    },
    {
      id: "knn-search",
      title: "Brute-force top-k semantic search over a tiny corpus",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Pretend these vectors came from an embedding model.
// Axes (for our understanding only): [billing, login, shipping, refund]
const docs = [
  { id: "kb-1", text: "Recovering access to your account", vec: [0.05, 0.95, 0.00, 0.05] },
  { id: "kb-2", text: "Updating the card on file",          vec: [0.90, 0.10, 0.00, 0.20] },
  { id: "kb-3", text: "Tracking a delayed parcel",           vec: [0.00, 0.00, 0.95, 0.15] },
  { id: "kb-4", text: "Requesting your money back",          vec: [0.40, 0.00, 0.10, 0.90] },
  { id: "kb-5", text: "Two-factor authentication codes",     vec: [0.00, 0.85, 0.00, 0.00] },
];

const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const normalize = (a) => { const n = Math.sqrt(dot(a, a)); return a.map((x) => x / n); };

// Normalise once at "index time"
const index = docs.map((d) => ({ ...d, unit: normalize(d.vec) }));

function search(queryVec, k) {
  const q = normalize(queryVec);
  return index
    .map((d) => ({ id: d.id, text: d.text, score: dot(q, d.unit) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

// "I forgot my password and can't sign in"
const query = [0.00, 0.90, 0.00, 0.10];
for (const hit of search(query, 3)) {
  console.log(hit.score.toFixed(3) + "  " + hit.id + "  " + hit.text);
}`,
      expectedOutput: `0.997  kb-1  Recovering access to your account
0.994  kb-5  Two-factor authentication codes
0.131  kb-2  Updating the card on file`,
      explanation: "The query shares no keywords with *Recovering access to your account*, yet it ranks first because the vectors point the same way. This is exactly the retrieval step of a RAG system, minus the embedding API call and the approximate index. Notice how close the top two scores are: in practice a **reranker** often reorders such near-ties (module 8).",
    },
    {
      id: "mean-pooling",
      title: "Real-world: mean-pooled sentence vectors for duplicate detection",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Toy token-embedding table: [account, payment, error, greeting]
const table = {
  hi:       [0.0, 0.0, 0.0, 1.0],
  hello:    [0.0, 0.0, 0.1, 0.9],
  card:     [0.1, 0.9, 0.0, 0.0],
  payment:  [0.0, 1.0, 0.1, 0.0],
  declined: [0.0, 0.5, 0.8, 0.0],
  failed:   [0.0, 0.3, 0.9, 0.0],
  login:    [1.0, 0.0, 0.1, 0.0],
  broken:   [0.1, 0.0, 0.9, 0.0],
};

function embed(text) {
  const vecs = text.toLowerCase().split(/\\s+/).filter((w) => table[w]).map((w) => table[w]);
  const sum = vecs.reduce((acc, v) => acc.map((x, i) => x + v[i]), [0, 0, 0, 0]);
  return sum.map((x) => x / vecs.length); // mean pooling
}

const cosine = (a, b) => {
  const d = a.reduce((s, x, i) => s + x * b[i], 0);
  const n = (v) => Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  return d / (n(a) * n(b));
};

const tickets = ["hi card declined", "hello payment failed", "login broken"];
const vecs = tickets.map(embed);
const THRESHOLD = 0.9;
for (let i = 0; i < tickets.length; i++) {
  for (let j = i + 1; j < tickets.length; j++) {
    const s = cosine(vecs[i], vecs[j]);
    console.log('"' + tickets[i] + '" ~ "' + tickets[j] + '": ' + s.toFixed(2) + (s >= THRESHOLD ? "  DUPLICATE" : ""));
  }
}`,
      expectedOutput: `"hi card declined" ~ "hello payment failed": 0.98  DUPLICATE
"hi card declined" ~ "login broken": 0.32
"hello payment failed" ~ "login broken": 0.38`,
      explanation: "Averaging token vectors (*mean pooling*) is the simplest way to get one vector per text. Modern embedding models pool the *contextual* outputs of a transformer rather than raw table rows, which is why they understand word order and negation far better than this toy. The threshold is a product decision: tune it on labelled pairs from your own data.",
    },
  ],

  visualization: {
    id: "ai-embeddings",
    caption: "Drag words around a 2-D projection of an embedding space and watch cosine similarity update. Notice that rotating a vector changes similarity, while stretching it (changing length) changes the dot product but not the cosine.",
  },

  internals: `### Where embedding vectors come from

- **Embedding table.** Inside an LLM, the embedding matrix \`E\` has shape \`vocabSize × d_model\` (for example 100k × 4096). Looking up token id \`i\` is mathematically a one-hot vector times \`E\`, but implemented as a simple row read.
- **Learning.** During pretraining the gradient of the next-token loss flows back into the rows of \`E\` that were used. Tokens that appear in similar contexts receive similar updates (the *distributional hypothesis*: "you shall know a word by the company it keeps").
- **Contextualisation.** The raw table row for "bank" is the same in "river bank" and "bank account". After the transformer layers, the *hidden state* at that position differs. Embedding models pool these contextual hidden states, which is why they capture meaning in context.
- **Contrastive training.** Text-embedding models are typically fine-tuned on (query, relevant passage) pairs with a loss that pushes the pair's similarity above that of other passages in the batch (in-batch negatives). The training metric (cosine or dot product) is the metric you should use at query time.

### Practical numbers

A float32 vector of 1,536 dimensions takes 6 KB. Ten million of them take about 61 GB before index overhead, which is why vector stores support **quantisation** (float16, int8 or binary codes) and dimension truncation.

> [!NOTE]
> Cosine similarity values are only comparable **within one model**. A score of 0.8 may mean "near-duplicate" for one model and "loosely related" for another. Calibrate thresholds on your own data.`,

  mistakes: [
    {
      title: "Comparing vectors from different embedding models",
      explanation: "Each model (and each model version) defines its own space. Mixing them gives meaningless scores without any error. Store the model name with every vector and re-embed the corpus when you switch models.",
      wrong: { language: "javascript", code: `// documents embedded last year with model A, query embedded today with model B
const score = cosine(embedWithModelB(query), storedVectorFromModelA);` },
      right: { language: "javascript", code: `if (doc.embeddingModel !== CURRENT_EMBEDDING_MODEL) {
  throw new Error("Re-embed the corpus before querying with a new model");
}
const score = cosine(embedWithModelB(query), doc.vector);` },
    },
    {
      title: "Using raw dot product on unnormalised vectors",
      explanation: "If vectors are not unit length, the dot product rewards long vectors (often long or repetitive texts) regardless of direction. Either normalise first or use cosine similarity, unless the model documentation explicitly says to use the unnormalised dot product.",
      wrong: { language: "javascript", code: `results.sort((a, b) => dot(q, b.vec) - dot(q, a.vec)); // vectors not normalised` },
      right: { language: "javascript", code: `const unit = (v) => { const n = Math.hypot(...v); return v.map((x) => x / n); };
const q1 = unit(q);
results.sort((a, b) => dot(q1, b.unit) - dot(q1, a.unit)); // a.unit stored at index time` },
    },
    {
      title: "Dividing by zero for empty or all-zero vectors",
      explanation: "An empty string or a text made only of unknown tokens can produce a zero vector. Cosine similarity then computes 0/0 = NaN, and `NaN` silently breaks sorting. Guard against zero norms.",
      wrong: { language: "javascript", code: `const cosine = (a, b) => dot(a, b) / (norm(a) * norm(b)); // NaN for zero vectors` },
      right: { language: "javascript", code: `const cosine = (a, b) => {
  const denom = norm(a) * norm(b);
  return denom === 0 ? 0 : dot(a, b) / denom;
};` },
    },
    {
      title: "Treating a similarity threshold as universal",
      explanation: "A threshold such as 0.8 copied from a blog post is tied to that author's model and data. Build a small labelled set of related and unrelated pairs from your domain and pick the threshold that gives the precision/recall you need.",
    },
  ],

  bestPractices: [
    "Record the embedding model name and version alongside every stored vector.",
    "Use the similarity metric the model was trained with; if vectors are normalised, use the dot product for speed.",
    "Embed queries and documents with the same model, and apply any documented query/document prefixes or input types the model expects.",
    "Start with exact (brute-force) search for small corpora; introduce ANN indexes only when latency requires it, and measure recall when you do.",
    "Calibrate similarity thresholds on labelled pairs from your own data rather than using generic values.",
    "Audit retrieval and clustering results for bias on sensitive attributes before using them in decisions about people.",
  ],

  interview: [
    {
      question: "What is the difference between cosine similarity and dot product, and when are they the same?",
      answer: "The dot product is `Σ aᵢbᵢ` and depends on both the angle and the lengths of the vectors. Cosine similarity divides by both lengths, so it only measures the angle and lies in [-1, 1]. When all vectors are L2-normalised to length 1, the two are identical, which is why many systems normalise at index time and use the cheaper dot product.",
      level: "intermediate",
    },
    {
      question: "How are token embeddings in an LLM different from the embeddings returned by an embeddings API?",
      answer: "Token embeddings are rows of the model's input lookup table, one per vocabulary entry, learned jointly with the transformer; they are not contextual. An embeddings API runs a dedicated encoder over the whole text and pools the contextual hidden states into a single vector, trained contrastively so that related texts are close. You use the second kind for search and RAG.",
      level: "intermediate",
    },
    {
      question: "You switch to a newer embedding model and retrieval quality collapses. What happened?",
      answer: "Most likely the stored document vectors were produced by the old model while queries now use the new one. Different models define unrelated vector spaces, so similarity scores across them are meaningless. The corpus must be re-embedded (often via a dual-write or backfill migration) and thresholds recalibrated.",
      level: "advanced",
    },
    {
      question: "Why do vector search systems use approximate nearest-neighbour indexes?",
      answer: "Exact search compares the query with every vector, costing O(N·d) per query. At millions or billions of vectors that is too slow. ANN indexes such as HNSW (navigable small-world graphs) or IVF (cluster-then-search) visit only a small fraction of vectors, giving large speed-ups at the cost of occasionally missing a true neighbour (recall below 100%).",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "emb-cosine",
      title: "Implement a safe cosine similarity",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `cosineSimilarity(a, b)` that returns the cosine similarity of two equal-length number arrays, **rounded to 3 decimal places** (use `Math.round(x * 1000) / 1000`). If either vector has zero length (all zeros), return `0` instead of `NaN`.",
      requirements: ["Compute the dot product and both norms", "Return 0 when a norm is 0", "Round to 3 decimals"],
      input: "cosineSimilarity([1, 0], [1, 1])",
      expectedOutput: "0.707",
      starter: `function cosineSimilarity(a, b) {
  // dot(a, b) / (|a| * |b|)
  return 0;
}
`,
      hints: [
        "The dot product is the sum of element-wise products; the norm is the square root of a vector's dot product with itself.",
        "Check `if (normA === 0 || normB === 0) return 0;` before dividing.",
        "Round at the very end: `Math.round(value * 1000) / 1000`.",
      ],
      tests: [
        { description: "45 degrees apart", call: "cosineSimilarity([1, 0], [1, 1])", expected: 0.707 },
        { description: "identical direction, different length", call: "cosineSimilarity([1, 2, 3], [2, 4, 6])", expected: 1 },
        { description: "orthogonal vectors", call: "cosineSimilarity([1, 0, 0], [0, 1, 0])", expected: 0 },
        { description: "opposite vectors", call: "cosineSimilarity([1, 1], [-1, -1])", expected: -1 },
        { description: "zero vector gives 0", call: "cosineSimilarity([0, 0], [1, 1])", expected: 0, hidden: true },
      ],
      solution: `function cosineSimilarity(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  const value = dot / (Math.sqrt(na) * Math.sqrt(nb));
  return Math.round(value * 1000) / 1000;
}`,
      explanation: "A single loop accumulates the dot product and both squared norms. Guarding the zero case avoids `0 / 0 = NaN`, which would otherwise poison any sort that uses the score. Scaling `[1,2,3]` to `[2,4,6]` does not change the angle, so cosine is exactly 1.",
    },
    {
      kind: "code",
      id: "emb-topk",
      title: "Top-k nearest neighbours",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `topK(query, items, k)` where `items` is an array of `{ id, vec }`. Return the **ids** of the `k` items with the highest cosine similarity to `query`, best first. Break ties by keeping the original order (JavaScript's sort is stable).",
      requirements: ["Use cosine similarity, not raw dot product", "Return an array of ids, best first", "Return at most k ids (fewer if there are fewer items)"],
      input: "topK([1, 0], [{ id: 'a', vec: [0, 1] }, { id: 'b', vec: [5, 1] }], 1)",
      expectedOutput: "['b']",
      starter: `function topK(query, items, k) {
  return [];
}
`,
      hints: [
        "Map each item to `{ id, score }` where score is the cosine similarity with the query.",
        "Sort by score descending with `(x, y) => y.score - x.score`, then `slice(0, k)`.",
        "Finally map to ids. Do not mutate the input array.",
      ],
      tests: [
        { description: "picks the closest direction", call: "topK([1, 0], [{ id: 'a', vec: [0, 1] }, { id: 'b', vec: [5, 1] }], 1)", expected: ["b"] },
        { description: "length does not matter", call: "topK([1, 1], [{ id: 'long', vec: [10, 1] }, { id: 'aligned', vec: [0.2, 0.2] }], 2)", expected: ["aligned", "long"] },
        { description: "k larger than items", call: "topK([0, 1], [{ id: 'x', vec: [0, 2] }], 5)", expected: ["x"] },
        { description: "three items, k = 2", call: "topK([1, 0, 0], [{ id: 'p', vec: [0, 0, 1] }, { id: 'q', vec: [1, 1, 0] }, { id: 'r', vec: [2, 0, 0.1] }], 2)", expected: ["r", "q"], hidden: true },
      ],
      solution: `function topK(query, items, k) {
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const norm = (a) => Math.sqrt(dot(a, a));
  const cos = (a, b) => {
    const d = norm(a) * norm(b);
    return d === 0 ? 0 : dot(a, b) / d;
  };
  return items
    .map((item) => ({ id: item.id, score: cos(query, item.vec) }))
    .sort((x, y) => y.score - x.score)
    .slice(0, k)
    .map((x) => x.id);
}`,
      explanation: "This is exact (brute-force) kNN: score every item, sort, take the first k. The second test shows why cosine is used: `[10, 1]` has a far larger dot product with `[1, 1]`, but `[0.2, 0.2]` points in exactly the same direction. `.map` creates a new array, so sorting never mutates the caller's data.",
    },
    {
      kind: "code",
      id: "emb-mean-pool",
      title: "Mean-pool token vectors into a sentence embedding",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `meanPool(vectors)` that takes an array of equal-length vectors and returns their element-wise mean, then **L2-normalises** it. Round each component to 3 decimals. If the input is empty, return an empty array.",
      requirements: ["Element-wise mean across vectors", "Normalise the mean to unit length", "Round each component to 3 decimals", "Empty input returns []"],
      input: "meanPool([[1, 0], [0, 1]])",
      expectedOutput: "[0.707, 0.707]",
      starter: `function meanPool(vectors) {
  return vectors[0] || [];
}
`,
      hints: [
        "Start with an array of zeros the length of the first vector and add each vector into it.",
        "Divide by `vectors.length`, then divide every component by the Euclidean norm.",
        "If the norm is 0, return the zero vector instead of dividing.",
      ],
      tests: [
        { description: "two orthogonal vectors", call: "meanPool([[1, 0], [0, 1]])", expected: [0.707, 0.707] },
        { description: "single vector is just normalised", call: "meanPool([[3, 4]])", expected: [0.6, 0.8] },
        { description: "empty input", call: "meanPool([])", expected: [] },
        { description: "three 3-d vectors", call: "meanPool([[2, 0, 0], [0, 2, 0], [0, 0, 2]])", expected: [0.577, 0.577, 0.577], hidden: true },
      ],
      solution: `function meanPool(vectors) {
  if (vectors.length === 0) return [];
  const d = vectors[0].length;
  const mean = new Array(d).fill(0);
  for (const v of vectors) {
    for (let i = 0; i < d; i++) mean[i] += v[i] / vectors.length;
  }
  const n = Math.sqrt(mean.reduce((s, x) => s + x * x, 0));
  if (n === 0) return mean;
  return mean.map((x) => Math.round((x / n) * 1000) / 1000);
}`,
      explanation: "Mean pooling is how many sentence-embedding models turn a variable number of token vectors into one fixed-size vector. Normalising afterwards means the result can be compared with a plain dot product. Real models pool *contextual* hidden states from the last transformer layer, not raw lookup-table rows.",
    },
  ],

  quiz: [
    {
      id: "emb-q-cosine-range",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the range of cosine similarity?",
      options: ["0 to 1", "−1 to 1", "0 to infinity", "−infinity to infinity"],
      answer: 1,
      optionNotes: ["Vectors can point in opposite directions, giving negative values.", null, "That describes Euclidean distance.", "That describes the raw dot product."],
      explanation: "Cosine similarity is the cosine of the angle between two vectors: 1 for the same direction, 0 for orthogonal, −1 for opposite directions.",
    },
    {
      id: "emb-q-normalised",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "If every vector is normalised to length 1, ranking by dot product gives the same order as ranking by cosine similarity.",
      answer: true,
      explanation: "With unit vectors the denominator `‖a‖‖b‖` equals 1, so the dot product *is* the cosine similarity.",
    },
    {
      id: "emb-q-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
console.log(dot([1, 2, 0], [3, 0, 5]));` },
      options: ["3", "8", "0", "11"],
      answer: 0,
      optionNotes: [null, "That adds an unmatched 5; only matching positions are multiplied and summed.", "Only the second and third terms are 0; the first is 3.", "That adds all numbers rather than multiplying matching positions."],
      explanation: "1·3 + 2·0 + 0·5 = 3. The dot product multiplies matching positions and sums the products.",
    },
    {
      id: "emb-q-model-switch",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "Your team upgrades the embedding model for new queries but keeps the existing document vectors. What is the most likely result?",
      options: [
        "Slightly better results, because the new model is better",
        "Meaningless similarity scores, because the two models define different vector spaces",
        "An API error because the dimensions differ",
        "No change at all",
      ],
      answer: 1,
      optionNotes: ["Quality gains require both sides to be in the same space.", null, "Only if dimensions differ; if they happen to match there is no error at all, just bad results.", "The query vectors change, so scores change."],
      explanation: "Vectors are only comparable within one model. Even when dimensions match, the axes mean different things, so the corpus must be re-embedded.",
    },
    {
      id: "emb-q-uses",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which tasks are commonly solved with text embeddings? (Select all that apply)",
      options: ["Semantic search", "Near-duplicate detection", "Clustering documents by topic", "Exact arithmetic on prices"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Embeddings capture approximate meaning, not exact values."],
      explanation: "Search, deduplication and clustering all reduce to measuring vector closeness. Embeddings are approximate and unsuitable for exact computation.",
    },
    {
      id: "emb-q-zero",
      format: "text",
      category: "bug",
      difficulty: "medium",
      prompt: "A cosine function receives an all-zero vector and returns a value that breaks sorting. Which JavaScript value does `0 / 0` produce?",
      accepted: ["NaN"],
      explanation: "`0 / 0` is `NaN`, and every comparison with `NaN` is false, so sort comparators behave unpredictably. Guard the zero-norm case.",
    },
  ],

  recap: [
    "An embedding is a vector representing data so that similar meanings point in similar directions.",
    "Token embeddings are rows of an LLM's lookup table; text embeddings come from dedicated embedding models that pool contextual states.",
    "Dot product mixes angle and length; cosine similarity measures only the angle; Euclidean distance measures straight-line distance.",
    "After L2 normalisation, dot product equals cosine similarity and is cheaper to compute.",
    "Exact kNN scores every vector; ANN indexes trade a little recall for speed at scale.",
    "Never mix vectors from different models; calibrate thresholds on your own data.",
  ],

  flashcards: [
    { id: "emb-fc-def", kind: "definition", front: "What is an embedding?", back: "A vector of numbers representing a token, text or item so that semantically similar things are geometrically close." },
    { id: "emb-fc-cos", kind: "syntax", front: "Formula for cosine similarity", back: "`a·b / (‖a‖ · ‖b‖)`, ranging from −1 to 1." },
    { id: "emb-fc-norm", kind: "concept", front: "Why normalise embeddings at index time?", back: "Unit-length vectors make dot product equal to cosine similarity, so search can use the cheaper dot product." },
    { id: "emb-fc-mix", kind: "mistake", front: "Can you compare vectors from two embedding models?", back: "No. Each model defines its own space; re-embed the corpus when switching models." },
    { id: "emb-fc-pool", kind: "concept", front: "What is mean pooling?", back: "Averaging per-token vectors into one fixed-length vector for the whole text." },
  ],

  references: [
    { label: "Mikolov et al. (2013): Efficient Estimation of Word Representations (word2vec)", url: "https://arxiv.org/abs/1301.3781" },
    { label: "Reimers & Gurevych (2019): Sentence-BERT", url: "https://arxiv.org/abs/1908.10084" },
    { label: "OpenAI docs: Embeddings guide", url: "https://platform.openai.com/docs/guides/embeddings" },
    { label: "Anthropic docs: Embeddings", url: "https://docs.anthropic.com/en/docs/build-with-claude/embeddings" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Attention mechanism                                              */
/* -------------------------------------------------------------------------- */

const attentionMechanism: Lesson = {
  slug: "attention-mechanism",
  title: "The Attention Mechanism: Scaled Dot-Product Attention",
  level: "advanced",
  minutes: 40,
  summary: "Compute self-attention by hand: queries, keys and values, scaled dot products, row-wise softmax and the causal mask that makes next-token prediction possible.",
  objectives: [
    "Explain the roles of queries, keys and values in self-attention",
    "Compute scaled dot-product attention on small matrices step by step",
    "Explain why scores are divided by √d_k before the softmax",
    "Apply a causal mask so each position only attends to earlier positions",
    "Describe the quadratic cost of attention in the sequence length",
  ],
  keyConcepts: ["Self-attention", "Query / Key / Value", "Projection matrices", "Attention scores", "Softmax", "√d_k scaling", "Causal mask", "Attention weights", "O(n²) cost"],

  what: `**Attention** is the operation that lets every token in a sequence look at other tokens and pull in information from the ones that matter to it. In "The animal didn't cross the street because **it** was too tired", attention lets the representation of *it* draw heavily on *animal*.

For each token, the model produces three vectors:

- a **query** \`q\`: "what am I looking for?"
- a **key** \`k\`: "what do I contain, for matching?"
- a **value** \`v\`: "what information do I hand over if selected?"

Each token's output is a **weighted average of all values**, where the weights come from how well its query matches each key. When the queries, keys and values all come from the same sequence, it is called **self-attention**. The whole operation is a few matrix multiplications and a softmax:

\`Attention(Q, K, V) = softmax(Q·Kᵀ / √d_k) · V\``,

  why: `Before transformers, sequence models (RNNs, LSTMs) passed information along one step at a time. Distant words had to survive dozens of sequential updates, and training could not be parallelised across positions.

Attention solves both problems:

- **Direct long-range connections.** Any token can read any other token in one step, regardless of distance.
- **Parallelism.** All positions are computed at once with matrix multiplications, which GPUs do extremely well. This is what made training on internet-scale text feasible.
- **Dynamic routing.** The weights are computed from the input itself, so the model decides *per sentence* which words matter, instead of using fixed windows.

Understanding attention also explains practical limits you hit as an engineer: why long prompts are expensive (cost grows with the square of the length) and why a model can "miss" information in a huge context.`,

  how: `Given an input matrix \`X\` with one row per token (shape \`n × d_model\`):

1. **Project.** Multiply by three learned weight matrices: \`Q = X·W_Q\`, \`K = X·W_K\`, \`V = X·W_V\`. Each has shape \`n × d_k\` (values may use \`d_v\`).
2. **Score.** \`S = Q·Kᵀ\` gives an \`n × n\` matrix: \`S[i][j]\` is how well token *i*'s query matches token *j*'s key.
3. **Scale.** Divide every score by \`√d_k\` so that the softmax does not saturate as dimensions grow.
4. **Mask (decoders).** Set \`S[i][j] = −∞\` for every \`j > i\` so a token cannot see the future.
5. **Softmax per row.** Turn each row into probabilities that sum to 1. These are the **attention weights**.
6. **Mix values.** \`Output = weights · V\`: each output row is a weighted average of the value rows.

The output has the same number of rows as the input, so attention layers can be stacked. The next lesson places this operation inside a full transformer block with multiple heads, residual connections and layer normalisation.`,

  subtopics: [
    {
      title: "Queries, keys and values",
      body: `The names come from information retrieval. Think of a fuzzy dictionary lookup: your **query** is compared with every **key**, and instead of returning exactly one **value** you get a blend of all values, weighted by how well each key matched.

Crucially, Q, K and V are produced by **different learned projections of the same token vectors**. The model can learn that the word "it" should *ask* for "a noun that can be tired" (its query) while "animal" *advertises* "I am an animate noun" (its key) and *provides* "animal-ness" (its value).`,
    },
    {
      title: "Scores and the row-wise softmax",
      body: `The score matrix \`Q·Kᵀ\` is \`n × n\`. Row *i* holds token *i*'s raw compatibility with every token. Softmax converts each row independently into a probability distribution:

\`softmax(z)ᵢ = exp(zᵢ) / Σⱼ exp(zⱼ)\`

Implementations subtract the row maximum before exponentiating (\`exp(zᵢ − max)\`). This does not change the result but prevents overflow for large scores.`,
      code: {
        language: "javascript",
        code: `function softmax(row) {
  const max = Math.max(...row);
  const exps = row.map((x) => Math.exp(x - max)); // numerically stable
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}`,
      },
    },
    {
      title: "Why divide by √d_k?",
      body: `If the components of \`q\` and \`k\` are roughly independent with mean 0 and variance 1, their dot product (a sum of \`d_k\` products) has variance \`d_k\`. With \`d_k = 128\`, typical scores are around ±11. Softmax of such large numbers is nearly one-hot: almost all weight goes to a single token and the gradients for the others are close to zero, which slows learning.

Dividing by \`√d_k\` brings the variance back to about 1, keeping the softmax in a range where it can express soft mixtures and gradients flow. The original paper calls this **scaled** dot-product attention for exactly this reason.`,
    },
    {
      title: "The causal mask",
      body: `A decoder-only LLM is trained to predict token *t+1* from tokens *1…t*. If position *t* could attend to position *t+1*, it could simply copy the answer. The **causal (look-ahead) mask** sets every score above the diagonal to \`−∞\` before the softmax; \`exp(−∞) = 0\`, so future tokens get exactly zero weight.

The mask is also what allows training on all positions of a sequence in parallel: one forward pass produces a prediction at every position, each using only its own past.`,
      code: {
        language: "javascript",
        code: `// n = 3: row i may only see columns 0..i
// [ s00  -inf -inf ]
// [ s10  s11  -inf ]
// [ s20  s21  s22  ]
const masked = scores.map((row, i) => row.map((s, j) => (j > i ? -Infinity : s)));`,
      },
    },
    {
      title: "Cost: quadratic in sequence length",
      body: `The score matrix has \`n²\` entries. Doubling the prompt length roughly quadruples the attention compute and the memory needed to hold scores (optimised kernels such as FlashAttention avoid materialising the full matrix in slow memory, but the arithmetic is still quadratic). The rest of the transformer (projections and feed-forward layers) grows linearly in \`n\`. This is one reason long-context requests are slower and priced per token, as discussed in *Context Windows* (module 4).`,
    },
  ],

  syntax: {
    body: "Scaled dot-product attention in compact JavaScript. `matmul` and `transpose` are the only linear-algebra helpers needed.",
    code: {
      language: "javascript",
      code: `const transpose = (M) => M[0].map((_, j) => M.map((row) => row[j]));
const matmul = (A, B) => A.map((row) => B[0].map((_, j) => row.reduce((s, a, k) => s + a * B[k][j], 0)));

function attention(Q, K, V, { causal = false } = {}) {
  const dk = K[0].length;
  let scores = matmul(Q, transpose(K)).map((row) => row.map((s) => s / Math.sqrt(dk)));
  if (causal) scores = scores.map((row, i) => row.map((s, j) => (j > i ? -Infinity : s)));
  const weights = scores.map(softmax);
  return { weights, output: matmul(weights, V) };
}`,
    },
  },

  examples: [
    {
      id: "softmax-rows",
      title: "Softmax turns raw scores into attention weights",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function softmax(row) {
  const max = Math.max(...row);
  const exps = row.map((x) => Math.exp(x - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

const fmt = (row) => "[" + row.map((x) => x.toFixed(3)).join(", ") + "]";

console.log(fmt(softmax([2, 1, 0])));
console.log(fmt(softmax([20, 10, 0])));      // large scores -> nearly one-hot
console.log(fmt(softmax([1002, 1001, 1000]))); // shifting all scores changes nothing`,
      expectedOutput: `[0.665, 0.245, 0.090]
[1.000, 0.000, 0.000]
[0.665, 0.245, 0.090]`,
      explanation: "Softmax keeps the ranking of scores but squashes them into weights summing to 1. Multiplying the scores by 10 makes the distribution nearly one-hot, which is exactly the saturation that √d_k scaling prevents. Adding a constant to every score has no effect, which is why subtracting the maximum is a safe trick to avoid `exp(1002) = Infinity`.",
    },
    {
      id: "attention-3x3",
      title: "Scaled dot-product attention on 3×3 matrices",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const transpose = (M) => M[0].map((_, j) => M.map((row) => row[j]));
const matmul = (A, B) => A.map((row) => B[0].map((_, j) => row.reduce((s, a, k) => s + a * B[k][j], 0)));
function softmax(row) {
  const max = Math.max(...row);
  const exps = row.map((x) => Math.exp(x - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}
const show = (name, M) => console.log(name + ": " + M.map((r) => "[" + r.map((x) => x.toFixed(2)).join(" ") + "]").join(" "));

// Three tokens: "the", "cat", "sat" (d_k = 3)
const Q = [[1, 0, 1], [0, 2, 0], [1, 1, 0]];
const K = [[1, 0, 0], [0, 1, 1], [1, 1, 0]];
const V = [[1, 0, 0], [0, 10, 0], [0, 0, 5]];

const dk = K[0].length;
const scores = matmul(Q, transpose(K)).map((row) => row.map((s) => s / Math.sqrt(dk)));
const weights = scores.map(softmax);
const output = matmul(weights, V);

show("scores ", scores);
show("weights", weights);
show("output ", output);`,
      expectedOutput: `scores : [0.58 0.58 0.58] [0.00 1.15 1.15] [0.58 0.58 1.15]
weights: [0.33 0.33 0.33] [0.14 0.43 0.43] [0.26 0.26 0.47]
output : [0.33 3.33 1.67] [0.14 4.32 2.16] [0.26 2.64 2.36]`,
      explanation: "Row 1 (\"the\") matches every key equally, so it takes a plain average of the values. Row 2 (\"cat\") matches keys 2 and 3, so its output is dominated by their values. Each output row is a mix of value rows weighted by that row of `weights`, which always sums to 1. Real models do exactly this, with `d_k` around 64–128 and thousands of rows.",
    },
    {
      id: "causal-mask",
      title: "Causal masking: no peeking at future tokens",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const transpose = (M) => M[0].map((_, j) => M.map((row) => row[j]));
const matmul = (A, B) => A.map((row) => B[0].map((_, j) => row.reduce((s, a, k) => s + a * B[k][j], 0)));
function softmax(row) {
  const max = Math.max(...row);
  const exps = row.map((x) => Math.exp(x - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

const Q = [[1, 0, 1], [0, 2, 0], [1, 1, 0]];
const K = [[1, 0, 0], [0, 1, 1], [1, 1, 0]];
const dk = 3;

const scores = matmul(Q, transpose(K)).map((row) => row.map((s) => s / Math.sqrt(dk)));
const masked = scores.map((row, i) => row.map((s, j) => (j > i ? -Infinity : s)));
const weights = masked.map(softmax);

const tokens = ["the", "cat", "sat"];
weights.forEach((row, i) => {
  console.log(tokens[i].padEnd(4) + row.map((w) => w.toFixed(2)).join(" "));
});`,
      expectedOutput: `the 1.00 0.00 0.00
cat 0.24 0.76 0.00
sat 0.26 0.26 0.47`,
      explanation: "The mask leaves a lower-triangular weight matrix. The first token can only attend to itself, so its weight is 1.00. \"cat\" splits its attention between \"the\" and itself. The last row is unchanged because it may already see everything. This is the shape of attention in every decoder-only LLM.",
    },
    {
      id: "projections",
      title: "Real-world shape: projecting token embeddings into Q, K and V",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const transpose = (M) => M[0].map((_, j) => M.map((row) => row[j]));
const matmul = (A, B) => A.map((row) => B[0].map((_, j) => row.reduce((s, a, k) => s + a * B[k][j], 0)));
function softmax(row) {
  const max = Math.max(...row);
  const exps = row.map((x) => Math.exp(x - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

// X: 3 tokens with 4-d embeddings ("animal", "street", "it")
const X = [
  [1.0, 0.0, 1.0, 0.0],
  [0.0, 1.0, 0.0, 1.0],
  [0.9, 0.1, 0.0, 0.0],
];
// Learned projections from d_model = 4 to d_k = 2
const WQ = [[1, 0], [0, 1], [0, 0], [0, 0]];
const WK = [[1, 0], [0, 1], [1, 0], [0, 0]];
const WV = [[1, 0], [0, 1], [0, 0], [0, 1]];

const Q = matmul(X, WQ), K = matmul(X, WK), V = matmul(X, WV);
const dk = 2;
const scores = matmul(Q, transpose(K)).map((r) => r.map((s) => s / Math.sqrt(dk)));
const causal = scores.map((r, i) => r.map((s, j) => (j > i ? -Infinity : s)));
const weights = causal.map(softmax);

const last = weights[2];
console.log("Q shape: " + Q.length + "x" + Q[0].length);
console.log('"it" attends to: animal=' + last[0].toFixed(2) + " street=" + last[1].toFixed(2) + " it=" + last[2].toFixed(2));`,
      expectedOutput: `Q shape: 3x2
"it" attends to: animal=0.56 street=0.17 it=0.28`,
      explanation: "In a real layer, Q, K and V are not given; they are computed by multiplying token embeddings by learned matrices. Here `W_K` folds the third embedding dimension into the key, so \"animal\" advertises a strong first component that the query of \"it\" matches. The projection down to `d_k = 2` mirrors how real heads project `d_model` into a smaller per-head dimension.",
    },
  ],

  visualization: {
    id: "ai-attention",
    caption: "Hover a token to see its row of attention weights as lines of varying thickness. Toggle the causal mask and watch weights to later tokens drop to zero, and change the scale factor to see the softmax sharpen or flatten.",
  },

  internals: `### What actually runs on the GPU

- **Batched matrix multiplications.** Q, K and V for every token, every head and every sequence in a batch are computed with a few large matmuls. Attention is cheap per operation but enormous in volume.
- **Fused kernels.** Naively, the \`n × n\` score matrix is written to GPU memory, read back for the softmax, written again and read for the value mix. Kernels such as **FlashAttention** compute attention in tiles that stay in fast on-chip memory, using an *online softmax* that keeps a running max and sum. The maths is identical; memory traffic drops dramatically.
- **Masks as additive biases.** The causal mask is implemented by adding a matrix of 0s and −∞ (or a very large negative number) to the scores, or by skipping masked tiles entirely.
- **Precision.** Scores are typically accumulated in higher precision (float32) even when weights are stored in bfloat16, because softmax is sensitive to rounding.

### What attention weights are not

Attention weights show where information was *read from* in one head of one layer. They are not a reliable explanation of *why* the model produced an answer: there are dozens of layers and heads, plus feed-forward layers and residual paths that bypass attention entirely.

> [!INFO]
> Variants reduce cost at scale: **multi-query** and **grouped-query attention** (shared K/V across heads, covered in the next lesson's KV cache discussion), **sliding-window attention** and various sparse patterns. The core formula stays the same.`,

  mistakes: [
    {
      title: "Applying softmax over the wrong axis",
      explanation: "Each *query row* must sum to 1: softmax over the keys (columns) for each row. Normalising columns instead mixes information across queries and produces wrong outputs that still look like valid numbers.",
      wrong: { language: "javascript", code: `const weights = transpose(transpose(scores).map(softmax)); // columns sum to 1` },
      right: { language: "javascript", code: `const weights = scores.map(softmax); // each query row sums to 1` },
    },
    {
      title: "Forgetting the √d_k scaling",
      explanation: "Without scaling, score magnitudes grow with `d_k`, the softmax saturates to near one-hot and gradients vanish for all but one key. The code runs; the model just trains badly.",
      wrong: { language: "javascript", code: `const scores = matmul(Q, transpose(K));` },
      right: { language: "javascript", code: `const scores = matmul(Q, transpose(K)).map((r) => r.map((s) => s / Math.sqrt(dk)));` },
    },
    {
      title: "Masking after the softmax",
      explanation: "Zeroing future weights after the softmax leaves rows that no longer sum to 1, and the masked probability mass is simply lost. Mask the **scores** with −∞ before the softmax so the remaining weights renormalise.",
      wrong: { language: "javascript", code: `const w = scores.map(softmax).map((r, i) => r.map((x, j) => (j > i ? 0 : x)));` },
      right: { language: "javascript", code: `const w = scores.map((r, i) => r.map((s, j) => (j > i ? -Infinity : s))).map(softmax);` },
    },
    {
      title: "A naive softmax that overflows",
      explanation: "`Math.exp(1000)` is `Infinity`, and `Infinity / Infinity` is `NaN`. Subtract the row maximum first; it does not change the result.",
    },
  ],

  bestPractices: [
    "Always use a numerically stable softmax (subtract the row max) and accumulate scores in higher precision.",
    "Mask with −∞ (or a large negative constant) on the scores, never by zeroing probabilities afterwards.",
    "Check shapes at every step: Q is n×d_k, Kᵀ is d_k×n, scores are n×n, weights·V is n×d_v.",
    "Do not treat attention heatmaps as explanations of model decisions; use them as one weak signal among many.",
    "In production inference, rely on fused attention kernels provided by your framework rather than hand-written loops.",
  ],

  interview: [
    {
      question: "Explain scaled dot-product attention in one sentence and then write the formula.",
      answer: "Each token's output is a weighted average of all value vectors, with weights given by a softmax over how well its query matches each key: `Attention(Q, K, V) = softmax(QKᵀ / √d_k) V`.",
      level: "intermediate",
    },
    {
      question: "Why is the dot product divided by √d_k?",
      answer: "For roughly unit-variance components, the dot product of two d_k-dimensional vectors has variance d_k. Large-magnitude scores push the softmax into saturation (near one-hot), where gradients are tiny. Dividing by √d_k restores unit variance and keeps training stable.",
      level: "advanced",
    },
    {
      question: "What is the causal mask and why do decoder-only models need it?",
      answer: "It sets attention scores from position i to every later position j > i to −∞ before the softmax, so those weights become exactly 0. The model is trained to predict the next token, so it must not see future tokens; the mask also lets every position be trained in parallel in a single forward pass.",
      level: "intermediate",
    },
    {
      question: "What is the time and memory complexity of self-attention in the sequence length n?",
      answer: "O(n² · d) compute because every query is compared with every key, and O(n²) memory for the score matrix if materialised. Fused kernels like FlashAttention avoid storing the full matrix in slow memory but the compute remains quadratic, which is why very long contexts are expensive.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "att-softmax",
      title: "Numerically stable softmax",
      difficulty: "easy",
      language: "javascript",
      prompt: "Implement `softmax(scores)` for an array of numbers. Subtract the maximum before exponentiating so large inputs do not overflow, and round each probability to 3 decimals. Entries equal to `-Infinity` must receive probability 0.",
      requirements: ["Subtract the max score first", "Probabilities sum to (approximately) 1", "Round to 3 decimals", "Handle -Infinity entries"],
      input: "softmax([1, 1])",
      expectedOutput: "[0.5, 0.5]",
      starter: `function softmax(scores) {
  const exps = scores.map((s) => Math.exp(s));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}
`,
      hints: [
        "The starter overflows for inputs like 1000 because `Math.exp(1000)` is Infinity.",
        "Compute `const max = Math.max(...scores)` and use `Math.exp(s - max)`.",
        "`Math.exp(-Infinity)` is 0, so masked entries work automatically. Round at the end.",
      ],
      tests: [
        { description: "equal scores", call: "softmax([1, 1])", expected: [0.5, 0.5] },
        { description: "three scores", call: "softmax([2, 1, 0])", expected: [0.665, 0.245, 0.09] },
        { description: "large values do not overflow", call: "softmax([1000, 1000])", expected: [0.5, 0.5] },
        { description: "masked entry gets 0", call: "softmax([0, -Infinity, 0])", expected: [0.5, 0, 0.5], hidden: true },
      ],
      solution: `function softmax(scores) {
  const max = Math.max(...scores);
  const exps = scores.map((s) => Math.exp(s - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => Math.round((e / sum) * 1000) / 1000);
}`,
      explanation: "Softmax is invariant to adding a constant to all inputs, so subtracting the max changes nothing mathematically but keeps every exponent ≤ 0, avoiding overflow. Masked scores of −∞ become `exp(−∞) = 0`, which is exactly how causal masks remove future tokens.",
    },
    {
      kind: "code",
      id: "att-full",
      title: "Implement scaled dot-product attention",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `attention(Q, K, V)` that returns the output matrix `softmax(Q·Kᵀ / √d_k) · V`, where `d_k` is the number of columns of `K`. Round every output value to 2 decimals. Matrices are arrays of rows.",
      requirements: ["Compute Q·Kᵀ and scale by √d_k", "Apply softmax to each row", "Multiply weights by V", "Round outputs to 2 decimals"],
      input: "attention([[1, 0]], [[1, 0], [0, 1]], [[10, 0], [0, 10]])",
      expectedOutput: "[[6.7, 3.3]]",
      starter: `function attention(Q, K, V) {
  // 1. scores = Q x K^T / sqrt(dk)
  // 2. weights = softmax(each row)
  // 3. return weights x V
  return V;
}
`,
      hints: [
        "Score entry (i, j) is the dot product of row i of Q with row j of K, so you don't need an explicit transpose.",
        "Write a stable softmax helper and map it over the rows of the score matrix.",
        "Output (i, c) = Σⱼ weights[i][j] · V[j][c]. Round with `Math.round(x * 100) / 100`.",
      ],
      tests: [
        { description: "single query, two keys", call: "attention([[1, 0]], [[1, 0], [0, 1]], [[10, 0], [0, 10]])", expected: [[6.7, 3.3]] },
        { description: "uniform scores average the values", call: "attention([[0, 0]], [[1, 2], [3, 4]], [[2, 4], [6, 8]])", expected: [[4, 6]] },
        { description: "3x3 example from the lesson", call: "attention([[1, 0, 1], [0, 2, 0], [1, 1, 0]], [[1, 0, 0], [0, 1, 1], [1, 1, 0]], [[1, 0, 0], [0, 10, 0], [0, 0, 5]])", expected: [[0.33, 3.33, 1.67], [0.14, 4.32, 2.16], [0.26, 2.64, 2.36]], hidden: true },
      ],
      solution: `function attention(Q, K, V) {
  const dk = K[0].length;
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const softmax = (row) => {
    const max = Math.max(...row);
    const exps = row.map((x) => Math.exp(x - max));
    const sum = exps.reduce((a, b) => a + b, 0);
    return exps.map((e) => e / sum);
  };
  const weights = Q.map((q) => softmax(K.map((k) => dot(q, k) / Math.sqrt(dk))));
  return weights.map((w) =>
    V[0].map((_, c) => Math.round(w.reduce((s, wj, j) => s + wj * V[j][c], 0) * 100) / 100)
  );
}`,
      explanation: "Each query row produces one row of weights over all keys; the output row is the weighted sum of value rows. With query `[1, 0]` and `d_k = 2`, the scores are `[0.707, 0]`, softmax gives about `[0.67, 0.33]`, and mixing the values gives `[6.7, 3.3]`. A zero query scores every key equally, so the output is the plain average of the values.",
    },
    {
      kind: "code",
      id: "att-mask",
      title: "Build a causal mask",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `causalMask(scores)` that takes an `n × n` score matrix and returns a **new** matrix where every entry above the diagonal (column > row) is replaced by `null` (standing in for −∞, since JSON cannot represent Infinity) and all other entries are unchanged. Do not mutate the input.",
      requirements: ["Entries with column index > row index become null", "Diagonal and below are unchanged", "Return a new matrix"],
      input: "causalMask([[1, 2], [3, 4]])",
      expectedOutput: "[[1, null], [3, 4]]",
      starter: `function causalMask(scores) {
  return scores;
}
`,
      hints: [
        "Use `scores.map((row, i) => row.map((s, j) => ...))` to get both indices.",
        "Return `null` when `j > i`, otherwise `s`.",
      ],
      tests: [
        { description: "2x2", call: "causalMask([[1, 2], [3, 4]])", expected: [[1, null], [3, 4]] },
        { description: "3x3", call: "causalMask([[1, 1, 1], [2, 2, 2], [3, 3, 3]])", expected: [[1, null, null], [2, 2, null], [3, 3, 3]] },
        { description: "does not mutate input", call: "(() => { const s = [[5, 6], [7, 8]]; causalMask(s); return s; })()", expected: [[5, 6], [7, 8]], hidden: true },
      ],
      solution: `function causalMask(scores) {
  return scores.map((row, i) => row.map((s, j) => (j > i ? null : s)));
}`,
      explanation: "Row i is the query at position i; column j is the key at position j. Keys with j > i are in the future, so they are masked. In a real implementation the masked value is −∞ (or a very large negative number) added to the scores before the softmax.",
    },
  ],

  quiz: [
    {
      id: "att-q-shape",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "For a sequence of n tokens, what is the shape of the attention score matrix Q·Kᵀ in one head?",
      options: ["n × d_k", "d_k × d_k", "n × n", "1 × n"],
      answer: 2,
      optionNotes: ["That is the shape of Q itself.", "That would be Qᵀ·K, which is not used.", null, "That is one row of the matrix (one query)."],
      explanation: "Every query (n rows) is compared with every key (n columns), giving an n × n matrix. This is the source of attention's quadratic cost.",
    },
    {
      id: "att-q-rowsum",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "After the softmax, each row of the attention weight matrix sums to 1.",
      answer: true,
      explanation: "Softmax is applied per query row, turning that row into a probability distribution over keys.",
    },
    {
      id: "att-q-output",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A query attends with weights `[0.5, 0.5, 0]` to values `[[2, 0], [4, 2], [100, 100]]`. What is its output vector?",
      options: ["[3, 1]", "[106, 102]", "[35.3, 34]", "[2, 0]"],
      answer: 0,
      optionNotes: [null, "That sums the values without weights.", "That uses equal weights of 1/3.", "That uses only the first value."],
      explanation: "0.5·[2,0] + 0.5·[4,2] + 0·[100,100] = [3, 1]. The third value has zero weight (for example because it was masked), so it contributes nothing.",
    },
    {
      id: "att-q-mask-bug",
      format: "single",
      category: "bug",
      difficulty: "hard",
      prompt: "A developer applies the causal mask by setting future weights to 0 **after** the softmax. What goes wrong?",
      options: [
        "Nothing; it is equivalent",
        "Rows no longer sum to 1, so outputs are shrunk by the lost probability mass",
        "The model can now see future tokens",
        "Softmax throws an error on zeros",
      ],
      answer: 1,
      optionNotes: ["The masked probability is removed but not redistributed.", null, "Future values are excluded either way; the problem is normalisation.", "Zeros are valid inputs and outputs."],
      explanation: "Masking with −∞ *before* the softmax lets the remaining weights renormalise. Zeroing afterwards leaves rows summing to less than 1.",
    },
    {
      id: "att-q-qkv",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about Q, K and V in self-attention are true? (Select all that apply)",
      options: [
        "They are computed from the same input by different learned matrices",
        "The values are mixed using weights derived from query–key similarity",
        "The keys are the output of the attention layer",
        "Q and K must have the same inner dimension d_k",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "The output is the weighted mix of values.", null],
      explanation: "Q = XW_Q, K = XW_K, V = XW_V. Q and K must share d_k so their dot product is defined; V may have its own dimension. The output is weights · V.",
    },
    {
      id: "att-q-scale",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Fill the gap: scores are divided by the square root of ___ (the key dimension symbol).",
      accepted: ["d_k", "dk", "d k", "key dimension"],
      explanation: "Dividing by √d_k keeps the variance of the scores near 1 so the softmax does not saturate.",
    },
  ],

  recap: [
    "Attention outputs, for each token, a weighted average of value vectors.",
    "Weights = softmax(Q·Kᵀ / √d_k), computed independently for each query row.",
    "Q, K and V are different learned projections of the same token vectors.",
    "Scaling by √d_k prevents softmax saturation as dimensions grow.",
    "The causal mask (−∞ above the diagonal, before softmax) stops tokens seeing the future.",
    "Attention compute and score memory grow quadratically with sequence length.",
  ],

  flashcards: [
    { id: "att-fc-formula", kind: "syntax", front: "Scaled dot-product attention formula", back: "`softmax(Q·Kᵀ / √d_k) · V`" },
    { id: "att-fc-qkv", kind: "definition", front: "Query, key, value in one line each", back: "Query: what this token is looking for. Key: what a token offers for matching. Value: the information a token passes on when attended to." },
    { id: "att-fc-scale", kind: "concept", front: "Why scale by √d_k?", back: "Dot-product variance grows with d_k; large scores saturate the softmax and shrink gradients." },
    { id: "att-fc-mask", kind: "mistake", front: "Where must the causal mask be applied?", back: "On the scores (−∞) before the softmax, not on the probabilities afterwards." },
    { id: "att-fc-cost", kind: "interview", front: "Complexity of self-attention in sequence length n?", back: "O(n²) scores per head per layer; projections and feed-forward layers are O(n)." },
  ],

  references: [
    { label: "Vaswani et al. (2017): Attention Is All You Need", url: "https://arxiv.org/abs/1706.03762" },
    { label: "Dao et al. (2022): FlashAttention", url: "https://arxiv.org/abs/2205.14135" },
    { label: "The Illustrated Transformer (Jay Alammar)", url: "https://jalammar.github.io/illustrated-transformer/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: Transformer architecture                                         */
/* -------------------------------------------------------------------------- */

const transformerArchitecture: Lesson = {
  slug: "transformer-architecture",
  title: "Transformer Architecture: From Tokens to Next-Token Probabilities",
  level: "advanced",
  minutes: 45,
  summary: "Assemble the full decoder-only transformer: embeddings plus positional information, multi-head self-attention, feed-forward layers, residual connections, layer norm, the output head and the KV cache.",
  objectives: [
    "Trace a token through embedding, positional encoding, N transformer blocks and the output head",
    "Explain multi-head attention and why several heads beat one large head",
    "Explain the purpose of residual connections and layer normalisation (pre-LN)",
    "Describe how a decoder-only model turns its final hidden state into next-token probabilities",
    "Explain the KV cache, what it saves and what it costs in memory",
    "Compare encoder-only, decoder-only and encoder–decoder transformers",
  ],
  keyConcepts: ["Positional encoding", "RoPE", "Multi-head attention", "Feed-forward network (MLP)", "Residual stream", "Layer normalisation", "Pre-LN", "Logits", "Decoder-only", "KV cache", "Grouped-query attention"],

  what: `A **transformer** is the neural-network architecture behind virtually every modern LLM. It was introduced in *Attention Is All You Need* (2017) for translation and has since become the default for text, code, images and audio.

A GPT-style **decoder-only** transformer is a pipeline:

1. **Token embedding** turns each token id into a vector (lesson *Embeddings*).
2. **Positional information** is added so the model knows word order.
3. A stack of **N identical blocks** (from about a dozen to over a hundred), each containing **multi-head self-attention** (lesson *Attention*) and a **feed-forward network**, wrapped in **residual connections** and **layer normalisation**.
4. An **output head** projects the final vector at each position to one score (**logit**) per vocabulary token; softmax turns logits into a probability distribution for the next token.

Generation repeats step 1–4 one token at a time, and the **KV cache** makes that repetition affordable.`,

  why: `Knowing the architecture turns LLM behaviour from magic into engineering:

- **Why order matters and why long contexts degrade**: positional schemes have trained ranges and attention spreads thin.
- **Why output is generated token by token** and why time-to-first-token differs from tokens-per-second (prefill vs decode).
- **Why GPU memory explodes with long conversations**: the KV cache grows linearly with context length and batch size.
- **Why models can only "think" within a fixed number of layers per token**, which motivates step-by-step prompting and reasoning tokens.
- **Why different model families fit different jobs**: encoder-only models for embeddings and classification, decoder-only for generation.

You will rarely implement a transformer at work, but you will constantly make decisions (context length, batching, model choice, caching) whose costs come straight from this structure.`,

  how: `For an input of \`n\` tokens and model width \`d_model\`:

1. **Embed:** \`h₀ = E[tokens]\` (shape \`n × d_model\`), plus positional information (added vectors, or rotations applied inside attention with RoPE).
2. **Each block** (pre-LN form used by most modern LLMs):
   - \`h = h + MultiHeadAttention(LayerNorm(h))\` (causal)
   - \`h = h + FeedForward(LayerNorm(h))\`
   The running vector \`h\` is called the **residual stream**: every sub-layer reads from it and *adds* its contribution back.
3. **Final norm and head:** \`logits = LayerNorm(h) · W_outᵀ\`, shape \`n × vocabSize\`. Only the last row is needed to predict the next token during generation; during training every row is used, each predicting its following token.
4. **Sample** a token from \`softmax(logits_last)\` (module *Generation Control*), append it and repeat.
5. **KV cache:** keys and values of past tokens never change (the causal mask means earlier positions never see later ones), so they are stored and reused. Each new step computes Q, K, V only for the newest token.`,

  subtopics: [
    {
      title: "Token embeddings plus positional information",
      body: `Self-attention by itself is **permutation-invariant**: shuffle the tokens and each output is the same weighted average, just in a different order. "dog bites man" and "man bites dog" would be indistinguishable. Positional information fixes this:

- **Sinusoidal encodings** (original paper): a fixed vector of sines and cosines at different frequencies is *added* to each token embedding.
- **Learned absolute embeddings** (GPT-2, BERT): a trainable vector per position, which cannot extend beyond the trained maximum length.
- **Rotary position embeddings (RoPE)**, used by many current open models: queries and keys are *rotated* by an angle proportional to their position, so their dot product depends on the **relative** distance between tokens. Context-extension techniques often work by rescaling these rotation frequencies.
- **ALiBi**: adds a distance-based penalty directly to attention scores.`,
      code: {
        language: "javascript",
        code: `// Sinusoidal encoding: PE(pos, 2i) = sin(pos / 10000^(2i/d)), PE(pos, 2i+1) = cos(...)
function positional(pos, d) {
  return Array.from({ length: d }, (_, k) => {
    const i = Math.floor(k / 2);
    const angle = pos / Math.pow(10000, (2 * i) / d);
    return k % 2 === 0 ? Math.sin(angle) : Math.cos(angle);
  });
}`,
      },
    },
    {
      title: "Multi-head self-attention",
      body: `Instead of one attention with \`d_k = d_model\`, the model runs **h heads** in parallel, each with its own \`W_Q, W_K, W_V\` projecting to \`d_k = d_model / h\`. Heads specialise: one may track the previous token, another subject–verb agreement, another matching brackets in code. Their outputs are **concatenated** and passed through an output projection \`W_O\` back to \`d_model\`.

The total compute is about the same as one big head, but the model can attend to several different things at once. **Grouped-query attention (GQA)** and **multi-query attention (MQA)** keep many query heads but share fewer key/value heads, shrinking the KV cache with little quality loss.`,
    },
    {
      title: "The feed-forward network",
      body: `After attention mixes information **between** positions, the feed-forward network (FFN or MLP) transforms each position **independently**: expand to roughly 4× \`d_model\`, apply a non-linearity (GELU, or a gated variant such as SwiGLU), project back. FFN layers hold the majority of a model's parameters and are thought to store much of its factual association knowledge.

**Mixture-of-experts (MoE)** models replace the single FFN with many expert FFNs and a router that sends each token to a few of them, increasing total parameters without increasing per-token compute proportionally.`,
    },
    {
      title: "Residual connections and layer normalisation",
      body: `- **Residual connections** compute \`x + f(x)\` instead of \`f(x)\`. Gradients can flow straight through the addition, so networks with 100+ layers remain trainable, and each layer only has to learn a *correction* to the residual stream.
- **Layer normalisation** rescales each token's vector to zero mean and unit variance, then applies a learned scale (γ) and shift (β). It keeps activations in a stable range. Many modern models use **RMSNorm**, which skips the mean subtraction.
- **Pre-LN vs post-LN.** The original transformer normalised *after* the residual addition (post-LN). Most LLMs now normalise the *input* of each sub-layer (pre-LN), which trains more stably at depth without careful learning-rate warm-up.`,
      code: {
        language: "javascript",
        code: `function layerNorm(x, eps = 1e-5) {
  const mean = x.reduce((a, b) => a + b, 0) / x.length;
  const variance = x.reduce((a, b) => a + (b - mean) ** 2, 0) / x.length;
  return x.map((v) => (v - mean) / Math.sqrt(variance + eps)); // then * gamma + beta
}
// Pre-LN block: h = h + attn(layerNorm(h)); h = h + ffn(layerNorm(h));`,
      },
    },
    {
      title: "Decoder-only next-token prediction",
      body: `The final hidden state at position *t* is multiplied by the unembedding matrix to give **logits**, one real number per vocabulary entry (often 30k–250k entries). Softmax turns logits into probabilities for token *t+1*.

During **training**, all positions are predicted at once and the loss is the average cross-entropy of the true next tokens (teacher forcing, made possible by the causal mask). During **inference**, only the last position's logits are used; a token is sampled, appended and the process repeats. The model has no plan beyond this distribution; everything it "knows" about the rest of the answer is implicit in the residual stream.`,
    },
    {
      title: "The KV cache: prefill and decode",
      body: `Generating token *t* needs attention between the new query and the keys and values of **all** previous tokens. Without caching, every step would recompute K and V for the entire sequence. Because of the causal mask, past keys and values never change, so inference engines store them: the **KV cache**.

- **Prefill**: the whole prompt is processed in one parallel pass, filling the cache. This dominates *time to first token*.
- **Decode**: each new token needs K/V for just one position plus attention over the cache. This is memory-bandwidth-bound and determines *tokens per second*.

Memory cost per token is \`2 (K and V) × layers × kv_heads × head_dim × bytes\`. Long contexts and large batches are often limited by KV-cache memory, not by model weights. Provider-side **prompt caching** reuses these cached states across requests that share a prefix.`,
    },
    {
      title: "Encoder-only, decoder-only and encoder–decoder",
      body: `| Variant | Attention | Typical use | Examples |
|---|---|---|---|
| Encoder-only | bidirectional (no causal mask) | embeddings, classification, reranking | BERT-style models |
| Decoder-only | causal | text and code generation, chat | GPT-style LLMs |
| Encoder–decoder | encoder bidirectional, decoder causal + cross-attention to encoder | translation, summarisation | the original Transformer, T5 |

Cross-attention takes queries from the decoder and keys/values from the encoder output. Decoder-only models dominate general-purpose LLMs because one simple objective (next token) scales well and covers both "understanding" and generation.`,
    },
  ],

  syntax: {
    body: "A decoder-only forward pass in pseudo-TypeScript (non-runnable; shapes in comments). The examples below run small pieces of it for real.",
    code: {
      language: "typescript",
      code: `function forward(tokenIds: number[]): number[] {           // returns next-token probabilities
  let h = tokenIds.map((id, pos) => add(E[id], positional(pos)));   // n x d_model
  for (const block of blocks) {
    h = add(h, block.attention(layerNorm(h), { causal: true }));    // mix across positions
    h = add(h, block.ffn(layerNorm(h)));                            // transform each position
  }
  const last = layerNorm(h)[h.length - 1];                          // d_model
  const logits = matVec(W_unembed, last);                           // vocabSize
  return softmax(logits);
}`,
    },
  },

  examples: [
    {
      id: "positional-encoding",
      title: "Sinusoidal positional encodings make positions distinguishable",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function positional(pos, d) {
  return Array.from({ length: d }, (_, k) => {
    const i = Math.floor(k / 2);
    const angle = pos / Math.pow(10000, (2 * i) / d);
    return k % 2 === 0 ? Math.sin(angle) : Math.cos(angle);
  });
}

const d = 4;
for (const pos of [0, 1, 2]) {
  console.log("pos " + pos + ": [" + positional(pos, d).map((x) => x.toFixed(3)).join(", ") + "]");
}

// Same token embedding at two positions -> two different input vectors
const embedding = [0.5, 0.5, 0.5, 0.5];
const at0 = embedding.map((x, k) => x + positional(0, d)[k]);
const at2 = embedding.map((x, k) => x + positional(2, d)[k]);
console.log("same word, pos 0 vs pos 2 identical? " + (at0.join() === at2.join()));`,
      expectedOutput: `pos 0: [0.000, 1.000, 0.000, 1.000]
pos 1: [0.841, 0.540, 0.010, 1.000]
pos 2: [0.909, -0.416, 0.020, 1.000]
same word, pos 0 vs pos 2 identical? false`,
      explanation: "Low dimensions oscillate quickly (good for distinguishing nearby positions); higher dimensions change slowly (good for coarse position). Adding these vectors to token embeddings gives the same word a different input at each position, so attention can tell \"dog bites man\" from \"man bites dog\".",
    },
    {
      id: "residual-layernorm",
      title: "Residual connection followed by layer normalisation",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function layerNorm(x, gamma, beta, eps = 1e-5) {
  const mean = x.reduce((a, b) => a + b, 0) / x.length;
  const variance = x.reduce((a, b) => a + (b - mean) ** 2, 0) / x.length;
  return x.map((v, i) => ((v - mean) / Math.sqrt(variance + eps)) * gamma[i] + beta[i]);
}
const fmt = (v) => "[" + v.map((x) => x.toFixed(2)).join(", ") + "]";

const residual = [2.0, 4.0, 6.0, 8.0];      // the residual stream for one token
const sublayerOut = [0.5, -0.5, 0.5, -0.5]; // what attention wants to add
const gamma = [1, 1, 1, 1], beta = [0, 0, 0, 0];

const updated = residual.map((x, i) => x + sublayerOut[i]); // x + f(x)
const normed = layerNorm(updated, gamma, beta);

console.log("residual + sublayer: " + fmt(updated));
console.log("layer-normalised:    " + fmt(normed));
const mean = normed.reduce((a, b) => a + b, 0) / normed.length;
const std = Math.sqrt(normed.reduce((a, b) => a + (b - mean) ** 2, 0) / normed.length);
console.log("mean=" + mean.toFixed(2) + " std=" + std.toFixed(2));`,
      expectedOutput: `residual + sublayer: [2.50, 3.50, 6.50, 7.50]
layer-normalised:    [-1.21, -0.73, 0.73, 1.21]
mean=0.00 std=1.00`,
      explanation: "The sub-layer only nudges the residual stream; the original information (2, 4, 6, 8) survives the addition. Layer norm then rescales the vector to mean 0 and standard deviation 1 (before the learned γ and β), which keeps activations stable across many stacked layers. In pre-LN models the normalised copy is fed *into* the next sub-layer while the un-normalised stream continues.",
    },
    {
      id: "multi-head",
      title: "Multi-head attention: split, attend, concatenate",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `function softmax(row) {
  const max = Math.max(...row);
  const e = row.map((x) => Math.exp(x - max));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / s);
}
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

function headAttention(Q, K, V) {
  const dk = K[0].length;
  return Q.map((q, i) => {
    const scores = K.map((k, j) => (j > i ? -Infinity : dot(q, k) / Math.sqrt(dk)));
    const w = softmax(scores);
    return V[0].map((_, c) => w.reduce((s, wj, j) => s + wj * V[j][c], 0));
  });
}

// 3 tokens, d_model = 4, 2 heads of d_k = 2 (Q, K, V already projected)
const Q = [[1, 0, 0, 1], [0, 1, 1, 0], [1, 1, 0, 0]];
const K = [[1, 0, 0, 0], [0, 1, 1, 0], [0, 0, 0, 1]];
const V = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]];

const split = (M, h) => M.map((row) => row.slice(h * 2, h * 2 + 2));
const heads = [0, 1].map((h) => headAttention(split(Q, h), split(K, h), split(V, h)));
const concat = heads[0].map((row, i) => row.concat(heads[1][i]));

console.log("head 0, last token: " + heads[0][2].map((x) => x.toFixed(2)).join(" "));
console.log("head 1, last token: " + heads[1][2].map((x) => x.toFixed(2)).join(" "));
console.log("concat shape: " + concat.length + "x" + concat[0].length);`,
      expectedOutput: `head 0, last token: 4.19 5.19
head 1, last token: 7.00 8.00
concat shape: 3x4`,
      explanation: "The 4-d vectors are split into two 2-d slices, one per head, and each head runs causal attention independently. For the last token, head 0's query slice `[1, 1]` matches the keys of the first two tokens and down-weights the third, while head 1's query slice is `[0, 0]`, so it scores every key equally and averages all three values. Concatenating restores `d_model = 4`; a real layer then applies the output projection `W_O`.",
    },
    {
      id: "logits-to-next-token",
      title: "From final hidden state to next-token probabilities",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Tiny vocabulary and unembedding matrix (vocabSize x d_model)
const vocab = ["mat", "dog", "moon", "."];
const W_unembed = [
  [0.9, 0.1, 0.0],
  [0.2, 0.8, 0.1],
  [0.0, 0.1, 0.9],
  [0.3, 0.3, 0.3],
];
// Final hidden state after "the cat sat on the" (after the last layer norm)
const h = [2.0, 0.5, -1.0];

const logits = W_unembed.map((row) => row.reduce((s, w, i) => s + w * h[i], 0));
const max = Math.max(...logits);
const exps = logits.map((l) => Math.exp(l - max));
const sum = exps.reduce((a, b) => a + b, 0);
const probs = exps.map((e) => e / sum);

vocab.forEach((tok, i) => {
  console.log(tok.padEnd(5) + "logit=" + logits[i].toFixed(2) + "  p=" + probs[i].toFixed(3));
});
const best = probs.indexOf(Math.max(...probs));
console.log("greedy next token: " + vocab[best]);`,
      expectedOutput: `mat  logit=1.85  p=0.613
dog  logit=0.70  p=0.194
moon logit=-0.85  p=0.041
.    logit=0.45  p=0.151
greedy next token: mat`,
      explanation: "The head is just a matrix–vector product: one dot product between the hidden state and each vocabulary row. Softmax turns logits into a distribution. A real vocabulary has tens of thousands of entries, and how you pick from this distribution (greedy, temperature, top-p) is the subject of the next module.",
    },
    {
      id: "kv-cache",
      title: "Real-world: what the KV cache saves (and costs)",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Count K/V projections and attention scores needed to generate tokens.
function simulate(promptLen, newTokens, useCache) {
  let kvProjections = 0, attentionScores = 0;
  for (let step = 0; step < newTokens; step++) {
    const seqLen = promptLen + step; // tokens visible when predicting this step
    if (useCache) {
      kvProjections += step === 0 ? seqLen : 1;   // prefill once, then 1 new token per step
      attentionScores += seqLen;                  // 1 query against all cached keys
    } else {
      kvProjections += seqLen;                    // recompute K and V for every token
      attentionScores += seqLen * seqLen;         // full causal attention again (upper bound)
    }
  }
  return { kvProjections, attentionScores };
}

const noCache = simulate(1000, 200, false);
const cache = simulate(1000, 200, true);
console.log("without cache:", noCache);
console.log("with cache:   ", cache);
console.log("K/V work saved: " + (noCache.kvProjections / cache.kvProjections).toFixed(1) + "x");

// Memory: 2 (K and V) x layers x kvHeads x headDim x tokens x bytesPerValue
const bytes = 2 * 32 * 8 * 128 * 8192 * 2;
console.log("KV cache for one 8,192-token sequence: " + (bytes / 2 ** 30).toFixed(2) + " GiB");`,
      expectedOutput: `without cache: { kvProjections: 219900, attentionScores: 242446700 }
with cache:    { kvProjections: 1199, attentionScores: 219900 }
K/V work saved: 183.4x
KV cache for one 8,192-token sequence: 1.00 GiB`,
      explanation: "Without a cache, every decode step reprocesses the whole prefix, so total work grows quadratically (and attention cubically) in output length. With a cache, the prompt is processed once (prefill) and each step adds one row of K/V. The price is memory: a hypothetical model with 32 layers, 8 KV heads (grouped-query attention) of size 128, in 16-bit precision needs about 1 GiB per 8k-token sequence, multiplied by the batch size. This is why serving long contexts to many users is memory-bound.",
    },
  ],

  visualization: {
    id: "ai-attention",
    caption: "Use the attention view to inspect one head of one block. While reading it, remember the rest of the transformer block: the attention output is added to the residual stream and followed by layer norm and a feed-forward network.",
  },

  internals: `### Parameter budget of one block

With \`d = d_model\` and an FFN expansion of 4×, one block holds roughly:

- attention: \`4 · d²\` parameters (W_Q, W_K, W_V, W_O)
- feed-forward: \`8 · d²\` parameters (d → 4d → d)

So about \`12 · d²\` per block. A model with \`d = 4096\` and 32 blocks has ≈ 6.4 billion parameters in its blocks, plus the embedding and unembedding matrices. Gated FFNs (SwiGLU) use three matrices with a smaller expansion to keep a similar total.

### Training vs inference

- **Training** processes full sequences in parallel; the causal mask lets one pass compute the loss at every position (teacher forcing). Backpropagation then updates all weights, including the embedding table.
- **Inference** is two-phase. *Prefill* is compute-bound (big matrix multiplications over the prompt). *Decode* is memory-bandwidth-bound: for every new token the GPU must stream all weights and the KV cache from memory, which is why batching many users together is essential for throughput.
- **Serving optimisations** build on this: paged KV-cache allocation, continuous batching, speculative decoding (a small draft model proposes tokens that the large model verifies in one pass) and quantisation of weights and cache.

### Interpretability view

The **residual stream** is a shared communication channel: attention heads move information between positions, FFNs read and write features at a position, and the output head reads the final state. Research on "induction heads" shows specific head pairs that implement copying patterns (\`A B … A → B\`), a mechanism behind in-context learning.

> [!NOTE]
> Exact architectures (norm type, activation, positional scheme, head layout) differ between model families and versions and are not always published for proprietary models. The structure described here is the common core.`,

  mistakes: [
    {
      title: "Assuming the model reads the prompt like a human, in order",
      explanation: "The prompt is processed in parallel during prefill; order is known only through positional information. Long prompts with key facts buried in the middle can be under-used (see *Context Windows*). Put critical instructions and data where the model reliably uses them and test it.",
    },
    {
      title: "Forgetting that the KV cache grows with every token",
      explanation: "Capacity planning based only on model weight size ignores the KV cache. Memory per request scales with context length, so a server that comfortably handles short chats can run out of memory with long documents.",
      wrong: { language: "javascript", code: `const maxConcurrentUsers = Math.floor(gpuMemory / modelWeightBytes);` },
      right: { language: "javascript", code: `const kvPerToken = 2 * layers * kvHeads * headDim * bytesPerValue;
const perRequest = kvPerToken * (promptTokens + maxOutputTokens);
const maxConcurrent = Math.floor((gpuMemory - modelWeightBytes) / perRequest);` },
    },
    {
      title: "Normalising over the wrong axis in layer norm",
      explanation: "Layer norm normalises across the features of **each token** (one row), not across tokens or across the batch (that is batch norm). Normalising across positions would leak information between tokens and break the causal structure.",
      wrong: { language: "javascript", code: `const normed = transpose(transpose(h).map(layerNorm)); // per feature across tokens` },
      right: { language: "javascript", code: `const normed = h.map(layerNorm); // per token across its features` },
    },
    {
      title: "Using a decoder-only chat model where an encoder model fits better",
      explanation: "For classification, reranking or embeddings at high volume, small encoder models are often cheaper, faster and just as accurate. Reach for a generative LLM when you need generation or flexible reasoning.",
    },
  ],

  bestPractices: [
    "Reason about cost in two phases: prefill (prompt length, time to first token) and decode (output length, tokens per second).",
    "Include the KV cache in memory and capacity planning, scaled by context length and batch size.",
    "Use encoder-style embedding or reranking models for retrieval, and decoder-only models for generation.",
    "Reuse stable prompt prefixes (system prompt, tool definitions, documents) so provider-side prompt caching can reuse prefill work.",
    "Treat published architecture details as model-specific; check model cards for context length and positional scheme rather than assuming.",
  ],

  interview: [
    {
      question: "Walk through what happens to a prompt inside a decoder-only transformer.",
      answer: "Tokens are mapped to embedding vectors and given positional information (added encodings or RoPE rotations). They pass through N blocks; each applies layer norm then causal multi-head self-attention and adds the result to the residual stream, then layer norm and a feed-forward network, again added residually. A final norm and the unembedding matrix produce logits over the vocabulary at each position; softmax over the last position's logits gives the next-token distribution. K and V from each layer are stored in the KV cache for subsequent decode steps.",
      level: "intermediate",
    },
    {
      question: "Why do transformers need positional encodings?",
      answer: "Self-attention is permutation-invariant: it computes weighted averages over a set, so without positional information token order would be lost. Positional schemes (sinusoidal or learned absolute vectors added to embeddings, rotary embeddings applied to Q and K, or ALiBi biases) inject order, and relative schemes like RoPE make attention depend on token distance.",
      level: "intermediate",
    },
    {
      question: "What is the KV cache and what trade-off does it make?",
      answer: "During autoregressive decoding, the keys and values of past tokens do not change because of the causal mask, so they are stored per layer and reused. Each step computes Q/K/V only for the new token and attends to the cache, turning quadratic recomputation into linear work. The trade-off is memory that grows with context length × layers × KV heads × head dim × batch size; techniques like grouped-query attention, cache quantisation and paged allocation reduce it.",
      level: "advanced",
    },
    {
      question: "What do residual connections and layer normalisation contribute?",
      answer: "Residual connections let each sub-layer add a correction to the input rather than replace it, giving gradients a direct path through deep stacks and making 100-layer networks trainable. Layer norm rescales each token's activation vector to a stable distribution. Placing the norm before each sub-layer (pre-LN) is the common modern choice because it trains more stably than the original post-LN arrangement.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "tf-layernorm",
      title: "Implement layer normalisation",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `layerNorm(x)` that normalises a vector to mean 0 and variance 1 using `(xᵢ − mean) / √(variance + 1e-5)`, where variance is the **population** variance (divide by `x.length`). Round each component to 2 decimals. (No γ/β.)",
      requirements: ["Compute the mean of the vector", "Compute the population variance", "Use eps = 1e-5", "Round to 2 decimals"],
      input: "layerNorm([1, 3])",
      expectedOutput: "[-1, 1]",
      starter: `function layerNorm(x) {
  const mean = x.reduce((a, b) => a + b, 0) / x.length;
  return x.map((v) => v - mean);
}
`,
      hints: [
        "The starter centres the vector but does not scale it.",
        "variance = average of (v − mean)²; divide each centred value by `Math.sqrt(variance + 1e-5)`.",
        "Round with `Math.round(v * 100) / 100`. A tiny eps keeps constant vectors from dividing by zero.",
      ],
      tests: [
        { description: "two values", call: "layerNorm([1, 3])", expected: [-1, 1] },
        { description: "four values", call: "layerNorm([2.5, 3.5, 6.5, 7.5])", expected: [-1.21, -0.73, 0.73, 1.21] },
        { description: "scale invariant", call: "layerNorm([10, 30])", expected: [-1, 1] },
        { description: "constant vector does not produce NaN", call: "layerNorm([5, 5, 5])", expected: [0, 0, 0], hidden: true },
      ],
      solution: `function layerNorm(x) {
  const mean = x.reduce((a, b) => a + b, 0) / x.length;
  const variance = x.reduce((a, b) => a + (b - mean) ** 2, 0) / x.length;
  const denom = Math.sqrt(variance + 1e-5);
  return x.map((v) => Math.round(((v - mean) / denom) * 100) / 100);
}`,
      explanation: "Layer norm operates on one token's feature vector. Because the result depends only on deviations relative to the spread, scaling the input by 10 gives the same output. The epsilon keeps a constant vector (variance 0) from producing `0/0 = NaN`.",
    },
    {
      kind: "code",
      id: "tf-kv-memory",
      title: "Estimate KV-cache memory",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `kvCacheGiB({ layers, kvHeads, headDim, bytesPerValue, tokens, batch })` that returns the KV-cache size in GiB (bytes / 2³⁰), rounded to 2 decimals. Size = 2 × layers × kvHeads × headDim × bytesPerValue × tokens × batch. If `batch` is omitted, assume 1.",
      requirements: ["Include both K and V (the factor 2)", "Default batch to 1", "Convert to GiB with 2 ** 30", "Round to 2 decimals"],
      input: "kvCacheGiB({ layers: 32, kvHeads: 8, headDim: 128, bytesPerValue: 2, tokens: 8192 })",
      expectedOutput: "1",
      starter: `function kvCacheGiB({ layers, kvHeads, headDim, bytesPerValue, tokens, batch }) {
  return layers * kvHeads * headDim * tokens;
}
`,
      hints: [
        "Use a default parameter in the destructuring: `batch = 1`.",
        "Multiply all factors including 2 and bytesPerValue, then divide by `2 ** 30`.",
        "Round with `Math.round(x * 100) / 100`.",
      ],
      tests: [
        { description: "8k tokens, GQA model", call: "kvCacheGiB({ layers: 32, kvHeads: 8, headDim: 128, bytesPerValue: 2, tokens: 8192 })", expected: 1 },
        { description: "batch of 16", call: "kvCacheGiB({ layers: 32, kvHeads: 8, headDim: 128, bytesPerValue: 2, tokens: 8192, batch: 16 })", expected: 16 },
        { description: "full multi-head (32 KV heads) at 4k", call: "kvCacheGiB({ layers: 32, kvHeads: 32, headDim: 128, bytesPerValue: 2, tokens: 4096 })", expected: 2 },
        { description: "8-bit cache, 128k tokens", call: "kvCacheGiB({ layers: 80, kvHeads: 8, headDim: 128, bytesPerValue: 1, tokens: 131072 })", expected: 20, hidden: true },
      ],
      solution: `function kvCacheGiB({ layers, kvHeads, headDim, bytesPerValue, tokens, batch = 1 }) {
  const bytes = 2 * layers * kvHeads * headDim * bytesPerValue * tokens * batch;
  return Math.round((bytes / 2 ** 30) * 100) / 100;
}`,
      explanation: "Every layer stores one key and one value vector per KV head per token. Comparing the first and third tests shows why grouped-query attention matters: 32 KV heads at half the length use twice the memory of 8 KV heads. The hidden test shows a long-context request alone can need about 20 GiB of cache even with 8-bit values.",
    },
    {
      kind: "self-check",
      id: "tf-trace-architecture",
      title: "Trace a decoder-only forward pass",
      difficulty: "hard",
      language: "text",
      prompt: "A model has `d_model = 512`, 8 heads, 6 blocks, a 32,000-token vocabulary and pre-LN blocks. A prompt of 10 tokens arrives. Write down, in order, every stage the input passes through and the **shape** after each stage, up to the next-token probability vector. Then explain which tensors are stored in the KV cache and their shape per layer.",
      requirements: ["List stages in order", "Give shapes after each stage", "Describe the KV cache contents"],
      hints: [
        "Start with token ids of shape [10] and the embedding lookup.",
        "Each head works with d_k = 512 / 8 = 64.",
        "Only the last position's logits are needed to sample the next token.",
      ],
      checklist: [
        "Embedding lookup: [10] → [10, 512], plus positional information (same shape)",
        "Each block: LayerNorm → multi-head causal attention (8 heads × [10, 64], concatenated to [10, 512], then W_O) → residual add → LayerNorm → FFN [10, 512] → [10, 2048] → [10, 512] → residual add",
        "Six blocks preserve the shape [10, 512]",
        "Final LayerNorm and unembedding: [10, 512] → [10, 32000] logits; last row [32000] → softmax → probabilities",
        "KV cache per layer: K and V each [8 heads, 10 tokens, 64], growing by one token per decode step",
      ],
      solution: `ids [10]
→ embedding + position: [10, 512]
→ ×6 blocks (pre-LN):
    LN → Q,K,V: [10, 512] each, split into 8 heads of [10, 64]
    scores per head: [10, 10] (causal mask) → softmax → × V: [10, 64]
    concat heads: [10, 512] → W_O: [10, 512] → add to residual
    LN → FFN: [10, 512] → [10, 2048] → [10, 512] → add to residual
→ final LN: [10, 512]
→ unembedding: [10, 32000] logits; take row 9 → softmax → [32000] probabilities
KV cache: for each of 6 layers, K and V of shape [8, 10, 64]; after each generated token the sequence axis grows by 1.`,
      explanation: "Every block preserves the shape [n, d_model], which is what allows stacking and residual addition. Attention is the only place positions interact (via the [n, n] score matrix per head). The cache stores per-layer K and V because they are the only per-token quantities that later tokens need from earlier ones.",
    },
  ],

  quiz: [
    {
      id: "tf-q-permutation",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Why does a transformer need positional information?",
      options: [
        "Because softmax requires positions",
        "Because self-attention on its own ignores token order",
        "To reduce the vocabulary size",
        "To make the KV cache smaller",
      ],
      answer: 1,
      optionNotes: ["Softmax works on any vector of scores.", null, "Vocabulary size is fixed by the tokenizer.", "Positional schemes do not change cache size."],
      explanation: "Attention computes weighted averages over a set of vectors; permuting the inputs just permutes the outputs. Positional encodings or RoPE make order visible.",
    },
    {
      id: "tf-q-preln",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "Complete the pre-LN block: `h = h + attn(___(h))`",
      options: ["softmax", "layerNorm", "dropout", "embed"],
      answer: 1,
      optionNotes: ["Softmax is applied inside attention to scores, not to the residual stream.", null, "Dropout is a training regulariser, not the normalisation step.", "Embedding happens once before the first block."],
      explanation: "In pre-LN, each sub-layer receives a normalised copy of the residual stream, and its output is added back to the un-normalised stream.",
    },
    {
      id: "tf-q-kv",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which statements about the KV cache are true? (Select all that apply)",
      options: [
        "It stores keys and values of previous tokens for every layer",
        "Its size grows linearly with context length",
        "It stores the model weights in a compressed form",
        "Grouped-query attention reduces its size",
      ],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Weights are separate; the cache holds per-token activations.", null],
      explanation: "The cache holds per-layer K and V for each token processed so far. Fewer KV heads (GQA/MQA) or lower precision shrink it.",
    },
    {
      id: "tf-q-encoder",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "You need to classify 50 million short support messages per day into 12 categories as cheaply as possible. Which architecture is the most natural starting point?",
      options: ["A large decoder-only chat model", "A small encoder-only model fine-tuned for classification", "An encoder–decoder translation model", "Any model, since they are all equivalent"],
      answer: 1,
      optionNotes: ["It works but is far more expensive per message than necessary.", null, "Translation models are built for sequence-to-sequence output.", "Architectures differ greatly in cost and suitability."],
      explanation: "Encoder-only models with bidirectional attention are compact and excel at classification and embeddings. Generative LLMs are useful for prototyping or for labels that require reasoning, but they cost much more at this volume.",
    },
    {
      id: "tf-q-ffn",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "The feed-forward network in a transformer block mixes information between different token positions.",
      answer: false,
      explanation: "The FFN is applied to each position independently. Only attention moves information between positions.",
    },
    {
      id: "tf-q-decode",
      format: "text",
      category: "concept",
      difficulty: "hard",
      prompt: "Which inference phase processes the whole prompt in parallel and fills the KV cache? (one word)",
      accepted: ["prefill", "pre-fill"],
      explanation: "Prefill runs the prompt through the model in one parallel pass; decode then generates tokens one by one using the cache.",
    },
  ],

  recap: [
    "Decoder-only transformer: embed + position → N × (attention, FFN with residuals and layer norm) → logits → softmax.",
    "Positional information (sinusoidal, learned or RoPE) restores the token order that attention ignores.",
    "Multi-head attention runs several smaller attentions in parallel, concatenates and projects them.",
    "Residual connections keep a shared stream that sub-layers add to; pre-LN normalises sub-layer inputs.",
    "Only the last position's logits are used to pick the next token at inference time.",
    "The KV cache avoids recomputation during decoding but costs memory proportional to context length.",
  ],

  flashcards: [
    { id: "tf-fc-block", kind: "syntax", front: "Pre-LN transformer block in two lines", back: "`h = h + Attn(LN(h))`\n`h = h + FFN(LN(h))`" },
    { id: "tf-fc-rope", kind: "definition", front: "What is RoPE?", back: "Rotary position embedding: queries and keys are rotated by position-dependent angles so their dot product depends on relative distance." },
    { id: "tf-fc-kv", kind: "concept", front: "Why can keys and values be cached during generation?", back: "With a causal mask, earlier positions never attend to later ones, so their K and V never change." },
    { id: "tf-fc-phases", kind: "interview", front: "Prefill vs decode?", back: "Prefill: parallel pass over the prompt, compute-bound, sets time-to-first-token. Decode: one token per step, memory-bandwidth-bound, sets tokens per second." },
    { id: "tf-fc-variants", kind: "concept", front: "Encoder-only vs decoder-only?", back: "Encoder-only: bidirectional attention for embeddings/classification. Decoder-only: causal attention for generation." },
  ],

  references: [
    { label: "Vaswani et al. (2017): Attention Is All You Need", url: "https://arxiv.org/abs/1706.03762" },
    { label: "Su et al. (2021): RoFormer (Rotary Position Embedding)", url: "https://arxiv.org/abs/2104.09864" },
    { label: "Ainslie et al. (2023): GQA (Grouped-Query Attention)", url: "https://arxiv.org/abs/2305.13245" },
    { label: "Xiong et al. (2020): On Layer Normalization in the Transformer Architecture", url: "https://arxiv.org/abs/2002.04745" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const embeddingsAndTransformers: Module = {
  slug: "embeddings-and-transformers",
  title: "Embeddings, Attention and Transformers",
  level: "intermediate",
  introduction: `This module opens the box. You will represent meaning as vectors (embeddings), compute the attention operation that lets tokens read from each other, and assemble the full decoder-only transformer, including positional information, multi-head attention, residual connections, layer normalisation and the KV cache. Every mechanism is implemented as a small runnable JavaScript simulation with hand-made numbers, so you can check each step yourself.`,
  objectives: [
    "Compute and compare embedding similarities with dot product, cosine and Euclidean distance",
    "Implement scaled dot-product attention with a causal mask on small matrices",
    "Explain every component of a decoder-only transformer block and why it exists",
    "Reason about inference cost: quadratic attention, prefill vs decode, and KV-cache memory",
  ],
  lessons: [embeddings, attentionMechanism, transformerArchitecture],
  quiz: [
    {
      id: "m3-q-cosine",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is the cosine similarity of `[2, 0]` and `[5, 0]`?",
      options: ["10", "1", "0.4", "0"],
      answer: 1,
      optionNotes: ["That is the dot product.", null, "That is the ratio of lengths, which cosine ignores.", "They point in the same direction, not orthogonal."],
      explanation: "Both vectors point along the x-axis, so the angle is 0 and the cosine is 1, regardless of length.",
    },
    {
      id: "m3-q-attention-order",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "In what order are the steps of scaled dot-product attention applied?",
      options: [
        "softmax → Q·Kᵀ → scale → ×V",
        "Q·Kᵀ → scale → mask → softmax → ×V",
        "×V → Q·Kᵀ → softmax → mask",
        "Q·V → scale → softmax → ×K",
      ],
      answer: 1,
      explanation: "Scores come from Q·Kᵀ, are scaled by 1/√d_k, masked (in decoders), normalised with a row-wise softmax and then used to weight V.",
    },
    {
      id: "m3-q-residual",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A residual connection computes `x + f(x)` so that a sub-layer adds a correction to its input instead of replacing it.",
      answer: true,
      explanation: "Residual connections preserve the input and give gradients a direct path, enabling very deep networks.",
    },
    {
      id: "m3-q-long-context",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "A team doubles the maximum prompt length on their self-hosted LLM server. Which effects should they expect? (Select all that apply)",
      options: [
        "Attention compute for full-length prompts roughly quadruples",
        "KV-cache memory per request roughly doubles",
        "Fewer concurrent requests fit in GPU memory",
        "The model's parameter count doubles",
      ],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "Parameters are fixed; only activations and cache grow."],
      explanation: "Attention is quadratic in length, the KV cache is linear in length, and memory per request limits concurrency. The weights do not change.",
    },
    {
      id: "m3-q-mismatch",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Search results suddenly look random after a deployment. Queries are embedded with `embed-v3` and the index was built with `embed-v2`. What is the fix?",
      options: ["Switch from cosine to Euclidean distance", "Re-embed the corpus with the same model used for queries", "Increase top-k", "Normalise the query vectors"],
      answer: 1,
      optionNotes: ["The metric is not the problem; the spaces are incompatible.", null, "More results from an incompatible space are still random.", "Normalisation cannot align two unrelated spaces."],
      explanation: "Vectors from different models live in different spaces. Queries and documents must be embedded by the same model.",
    },
    {
      id: "m3-q-heads",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "A model has d_model = 768 and 12 attention heads. What is d_k per head? (number)",
      accepted: ["64"],
      explanation: "d_k = d_model / heads = 768 / 12 = 64.",
    },
  ],
  assignment: {
    title: "Build a mini transformer layer and a semantic search demo",
    brief: "Combine everything in this module into two small, dependency-free JavaScript files: a semantic search over hand-made embeddings, and a single causal transformer block that you can run on a 4-token sequence and inspect step by step.",
    requirements: [
      "Create at least 10 documents with hand-made 4–6 dimensional embeddings and implement normalised top-k search with cosine similarity",
      "Implement matmul, transpose, stable softmax, layer norm and causal scaled dot-product attention as separate pure functions",
      "Implement one pre-LN block with 2 attention heads, a residual connection and a tiny ReLU feed-forward layer, and print shapes after every stage",
      "Add sinusoidal positional encodings and show that swapping two input tokens changes the block's output",
      "Simulate generation of 20 tokens with and without a KV cache and print the K/V projection counts for both",
    ],
    acceptanceCriteria: [
      "Every attention weight row sums to 1 (within 1e-9) and masked entries are exactly 0",
      "Search returns semantically sensible top-3 results for at least 3 queries that share no keywords with their best match",
      "Printed shapes match [n, d_model] after each block stage",
      "The KV-cache simulation reports fewer projections with the cache, and you can explain the formula for the difference",
    ],
    stretchGoals: [
      "Implement RoPE by rotating pairs of query/key dimensions and verify that scores depend only on relative position",
      "Add grouped-query attention with 2 query heads sharing 1 KV head and compare cache sizes",
    ],
  },
  summary: [
    "Embeddings map tokens and texts to vectors; cosine similarity on normalised vectors measures semantic closeness.",
    "Attention computes softmax(QKᵀ/√d_k)·V so each token can read from every (earlier) token.",
    "A transformer block combines multi-head attention and a feed-forward network with residual connections and layer norm.",
    "Decoder-only LLMs predict the next token from the last position's logits and use a KV cache to generate efficiently.",
    "Attention cost is quadratic in length and KV-cache memory is linear, which shapes long-context pricing and serving.",
  ],
};

export default embeddingsAndTransformers;
