import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Semantic search and vector databases                             */
/* -------------------------------------------------------------------------- */

const semanticSearch: Lesson = {
  slug: "semantic-search-and-vector-databases",
  title: "Semantic Search, Hybrid Search and Vector Databases",
  level: "advanced",
  minutes: 40,
  summary: "Compare keyword (TF-IDF/BM25) and embedding-based search, fuse them with reciprocal rank fusion, and understand how vector databases index millions of vectors with approximate nearest-neighbour search.",
  objectives: [
    "Explain why keyword search misses paraphrases and why embeddings can find them",
    "Implement TF-IDF / BM25 scoring and cosine-similarity search over an in-memory store",
    "Combine keyword and vector results with reciprocal rank fusion (hybrid search)",
    "Describe what a vector database stores and how ANN indexes (HNSW, IVF, PQ) trade recall for speed",
    "Apply metadata filters correctly (pre-filtering vs post-filtering)",
  ],
  keyConcepts: ["Lexical search", "TF-IDF", "BM25", "Semantic search", "Vector store", "k-nearest neighbours", "ANN", "HNSW", "IVF", "Product quantization", "Hybrid search", "Reciprocal rank fusion", "Metadata filtering"],

  what: `**Semantic search** finds documents by *meaning* rather than by shared words. Each document (or chunk) is converted into an **embedding vector** by an embedding model, the query is embedded the same way, and the search returns the vectors closest to the query (for example by cosine similarity, as introduced in the *Embeddings* lesson).

**Keyword (lexical) search** ranks documents by the words they share with the query, weighted by how rare those words are (TF-IDF, BM25). It is what classic search engines and the full-text search in PostgreSQL or Elasticsearch do.

A **vector database** is a store built for the semantic side: it keeps vectors together with their text and metadata, and answers "give me the *k* nearest vectors to this one, where \`tenant = 42\`" in milliseconds over millions of items, using **approximate nearest-neighbour (ANN)** indexes. Combining both kinds of search is called **hybrid search**.`,

  why: `Users rarely phrase questions with the same words as your documents. "How do I get back into my account?" should find the page titled "Resetting a forgotten password", which shares no important words with the query. Keyword search misses it; semantic search finds it.

The reverse also happens: an error code like \`ERR_4012\`, a product SKU or a person's name carries little "meaning" for an embedding model but is an exact keyword match. Pure vector search can rank it poorly.

Retrieval quality is the ceiling of a RAG system: if the right passage is not retrieved, the model cannot use it, and it is more likely to hallucinate. Choosing the right search method, index and filters is therefore one of the highest-leverage decisions in an LLM application.`,

  how: `**Keyword search** builds an *inverted index* (term → list of documents containing it). At query time it scores each candidate with a formula such as **BM25**, which rewards terms that appear often in the document (with diminishing returns), are rare across the corpus (inverse document frequency), and penalises very long documents.

**Vector search**:

1. **Index time**: embed every chunk with an embedding model, store \`{ id, vector, text, metadata }\`.
2. **Query time**: embed the query with the **same** model, compute similarity to stored vectors, return the top *k*.

Exact search compares the query with every vector: O(N·d) for N vectors of dimension d. That is fine for tens of thousands of vectors, too slow for hundreds of millions. **ANN indexes** avoid most comparisons: **HNSW** navigates a layered proximity graph; **IVF** clusters vectors and searches only the nearest clusters; **PQ** compresses vectors so more fit in memory. They return *almost* the true nearest neighbours, trading a small loss of **recall** for large gains in latency and memory.

**Hybrid search** runs both searches and merges the ranked lists, commonly with **reciprocal rank fusion (RRF)**: \`score(d) = Σ 1 / (k + rank_i(d))\` with k ≈ 60.`,

  subtopics: [
    {
      title: "Lexical search: TF-IDF and BM25 intuition",
      body: `**TF-IDF** scores a term in a document as *term frequency* × *inverse document frequency*. IDF is roughly \`log(N / df)\`: a word in every document ("the") is worth nothing; a word in one document ("pgvector") is worth a lot.

**BM25** improves on TF-IDF in two ways: term frequency **saturates** (the 10th occurrence of a word adds much less than the 2nd, controlled by \`k1\`, typically 1.2–2.0), and scores are **normalised by document length** (controlled by \`b\`, typically 0.75) so long documents do not win just by containing more words. BM25 remains a strong baseline that is hard to beat on queries with rare, exact terms.`,
    },
    {
      title: "Semantic search with embeddings",
      body: `An embedding model maps text to a fixed-length vector so that semantically similar texts are close together. For search you embed documents once (offline) and each query at request time.

Rules that matter in practice:

- Use the **same model (and version)** for documents and queries. Vectors from different models live in different spaces and cannot be compared.
- Some embedding models expect different prefixes or "input types" for queries and documents; follow the model's documentation.
- If vectors are **normalised** to length 1, cosine similarity equals the dot product, which is cheaper and is what many indexes compute.
- Changing the embedding model means **re-embedding the whole corpus**. Store the model id alongside each vector.`,
    },
    {
      title: "What a vector database stores and does",
      body: `A record usually looks like \`{ id, vector, payload/metadata, text or a pointer to it }\`. Beyond similarity search, a production vector store provides: CRUD and upserts by id, **metadata filtering** (tenant, language, date, access level), persistence and replication, index building, and often hybrid (keyword + vector) search.

Options range from **extensions to databases you already run** (for example \`pgvector\` for PostgreSQL, vector search in OpenSearch/Elasticsearch, Redis) to **dedicated vector databases** and libraries such as FAISS for in-process search. A reasonable default is to start with the database you already operate and move to a specialised system only when scale, latency or features require it.`,
      code: {
        language: "sql",
        code: `-- pgvector (non-runnable here): store and query embeddings in PostgreSQL
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE chunks (
  id bigserial PRIMARY KEY,
  tenant_id int NOT NULL,
  content text NOT NULL,
  embedding vector(1024) NOT NULL
);
CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops);

-- <=> is cosine distance (1 - cosine similarity); smaller is closer
SELECT id, content, 1 - (embedding <=> $1) AS similarity
FROM chunks
WHERE tenant_id = $2
ORDER BY embedding <=> $1
LIMIT 5;`,
      },
    },
    {
      title: "ANN indexes: HNSW, IVF and PQ",
      body: `- **HNSW (Hierarchical Navigable Small World)**: a multi-layer graph where each vector links to its near neighbours. Search starts at a sparse top layer, greedily walks towards the query, and descends to denser layers. Excellent recall/latency; memory-hungry; parameters \`M\` (links per node), \`ef_construction\` and \`ef_search\` (candidate list size; higher = better recall, slower).
- **IVF (inverted file)**: k-means clusters the vectors into \`nlist\` cells; a query is compared only with vectors in the \`nprobe\` closest cells. Fast to build; recall depends on \`nprobe\`.
- **PQ (product quantization)**: splits each vector into sub-vectors and replaces each with the id of its nearest codebook centroid, compressing e.g. 4 KB to tens of bytes. Distances become approximate; often combined with IVF (IVF-PQ) and followed by exact re-scoring of the top candidates.

**Recall@k** measures how many of the true k nearest neighbours the index returned. Tune index parameters against a measured recall target, not by guesswork.`,
    },
    {
      title: "Hybrid search and reciprocal rank fusion",
      body: `Keyword and vector scores are on different scales (BM25 is unbounded; cosine is −1..1), so adding them directly is fragile. **Reciprocal rank fusion** ignores raw scores and uses only ranks: each list contributes \`1 / (k + rank)\` for every document it contains, and documents are sorted by the sum. A document ranked well by *both* searches rises to the top; one ranked first by only one search still scores well. The constant \`k\` (60 in the original paper) dampens the advantage of the very top ranks.

Alternatives include weighted score combination after normalisation, and sending the union of both lists to a **reranker** (next lessons).`,
    },
    {
      title: "Metadata filtering: pre-filter vs post-filter",
      body: `Filters such as \`tenant_id = 42\` or \`language = "de"\` are essential for multi-tenant apps and access control. **Post-filtering** (search top-k, then drop non-matching results) can return fewer than k results, or none, when the filter is selective. **Pre-filtering** (restrict candidates first, then search) always respects k but can be slow with some ANN indexes. Mature vector databases integrate filtering into the index traversal. For access control, the filter must be applied in the query from the server-side session, never from text the model or user supplied.`,
    },
  ],

  syntax: {
    body: "The core operations of any vector store, shown as a provider-neutral TypeScript interface (non-runnable).",
    code: {
      language: "typescript",
      code: `interface VectorRecord<M> {
  id: string;
  vector: number[];          // produced by ONE embedding model
  text: string;
  metadata: M;               // e.g. { tenantId, source, updatedAt, embeddingModel }
}

interface VectorStore<M> {
  upsert(records: VectorRecord<M>[]): Promise<void>;
  delete(ids: string[]): Promise<void>;
  query(args: {
    vector: number[];
    topK: number;
    filter?: Partial<M>;     // applied server-side
    includeText?: boolean;
  }): Promise<Array<{ id: string; score: number; text?: string; metadata: M }>>;
}`,
    },
  },

  examples: [
    {
      id: "rag1-keyword-miss",
      title: "TF-IDF keyword search and the vocabulary mismatch problem",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const docs = [
  { id: "d1", text: "Resetting a forgotten password: open settings and choose recover account" },
  { id: "d2", text: "Billing: update your credit card and download invoices" },
  { id: "d3", text: "Two-factor login codes are sent by SMS or an authenticator app" },
];
const tokenize = (s) => s.toLowerCase().match(/[a-z0-9-]+/g) ?? [];
const docTokens = docs.map((d) => tokenize(d.text));

function idf(term) {
  const df = docTokens.filter((tokens) => tokens.includes(term)).length;
  return df === 0 ? 0 : Math.log(docs.length / df);
}

function tfidfSearch(query) {
  const terms = tokenize(query);
  return docs
    .map((d, i) => {
      const score = terms.reduce((sum, t) => sum + docTokens[i].filter((x) => x === t).length * idf(t), 0);
      return { id: d.id, score: Number(score.toFixed(3)) };
    })
    .sort((a, b) => b.score - a.score);
}

console.log(tfidfSearch("forgotten password"));
console.log(tfidfSearch("I cannot get back into my account"));
console.log(tfidfSearch("can't sign in"));`,
      expectedOutput: `[ { id: 'd1', score: 2.197 }, { id: 'd2', score: 0 }, { id: 'd3', score: 0 } ]
[ { id: 'd1', score: 1.099 }, { id: 'd2', score: 0 }, { id: 'd3', score: 0 } ]
[ { id: 'd1', score: 0 }, { id: 'd2', score: 0 }, { id: 'd3', score: 0 } ]`,
      explanation: "When the query uses the document's words, TF-IDF works well (each rare shared term adds `log(3/1) ≈ 1.099`). The second query only matches through the single word \"account\". The third (\"can't sign in\") shares no words at all, so every score is 0 even though d1 is obviously the answer. That is the **vocabulary mismatch** problem semantic search addresses.",
    },
    {
      id: "rag1-vector-store",
      title: "A brute-force in-memory vector store with metadata filters",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Hand-made 4-d "embeddings". Dimensions loosely mean:
// [account/login, billing/money, shipping, product features]
class InMemoryVectorStore {
  constructor() { this.records = []; }
  upsert(record) {
    this.records = this.records.filter((r) => r.id !== record.id).concat(record);
  }
  static cosine(a, b) {
    let dot = 0, na = 0, nb = 0;
    for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] ** 2; nb += b[i] ** 2; }
    return dot / (Math.sqrt(na) * Math.sqrt(nb));
  }
  query(vector, { topK = 3, filter = {} } = {}) {
    return this.records
      .filter((r) => Object.entries(filter).every(([k, v]) => r.metadata[k] === v)) // pre-filter
      .map((r) => ({ id: r.id, score: Number(InMemoryVectorStore.cosine(vector, r.vector).toFixed(3)) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }
}

const store = new InMemoryVectorStore();
store.upsert({ id: "reset-password", vector: [0.9, 0.0, 0.0, 0.1], metadata: { lang: "en" } });
store.upsert({ id: "two-factor",     vector: [0.7, 0.0, 0.0, 0.3], metadata: { lang: "en" } });
store.upsert({ id: "refunds",        vector: [0.1, 0.9, 0.2, 0.0], metadata: { lang: "en" } });
store.upsert({ id: "passwort",       vector: [0.88, 0.0, 0.0, 0.12], metadata: { lang: "de" } });

// Query embedding for "can't sign in" (no shared words with "reset password"!)
const q = [0.8, 0.05, 0.0, 0.15];
console.log(store.query(q, { topK: 2 }));
console.log(store.query(q, { topK: 2, filter: { lang: "en" } }));`,
      expectedOutput: `[ { id: 'passwort', score: 0.997 }, { id: 'reset-password', score: 0.995 } ]
[ { id: 'reset-password', score: 0.995 }, { id: 'two-factor', score: 0.974 } ]`,
      explanation: "The query vector points in the same direction as the login-related documents, so they score close to 1 even with zero shared words. The unfiltered search even ranks the German page first (it means the same thing, so its vector is nearly identical); the `lang` filter restricts candidates *before* ranking, so we still get two English results. This is exact (brute-force) k-NN: every record is compared, which is fine up to tens of thousands of vectors.",
    },
    {
      id: "rag1-bm25-rrf",
      title: "BM25 plus reciprocal rank fusion (hybrid search)",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const docs = {
  a: "error ERR_4012 occurs when the payment token expires",
  b: "payments fail if your card has expired, update the card",
  c: "shipping times for international orders",
  d: "token based authentication for the API",
};
const tok = (s) => s.toLowerCase().match(/[a-z0-9_]+/g) ?? [];
const ids = Object.keys(docs);
const toks = Object.fromEntries(ids.map((id) => [id, tok(docs[id])]));
const avgLen = ids.reduce((s, id) => s + toks[id].length, 0) / ids.length;

function bm25(query, k1 = 1.2, b = 0.75) {
  const N = ids.length;
  return ids.map((id) => {
    let score = 0;
    for (const t of tok(query)) {
      const df = ids.filter((x) => toks[x].includes(t)).length;
      if (!df) continue;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      const tf = toks[id].filter((x) => x === t).length;
      score += idf * (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * toks[id].length / avgLen));
    }
    return { id, score };
  }).filter((r) => r.score > 0).sort((x, y) => y.score - x.score).map((r) => r.id);
}

function rrf(rankings, k = 60) {
  const scores = {};
  for (const list of rankings) {
    list.forEach((id, i) => { scores[id] = (scores[id] ?? 0) + 1 / (k + i + 1); });
  }
  return Object.entries(scores).sort((x, y) => y[1] - x[1]).map(([id, s]) => \`\${id}:\${s.toFixed(4)}\`);
}

const query = "ERR_4012 card expired";
const keyword = bm25(query);
const semantic = ["b", "a", "d"]; // pretend vector-search ranking for the same query
console.log("bm25    ", keyword);
console.log("semantic", semantic);
console.log("hybrid  ", rrf([keyword, semantic]));`,
      expectedOutput: `bm25     [ 'b', 'a' ]
semantic [ 'b', 'a', 'd' ]
hybrid   [ 'b:0.0328', 'a:0.0323', 'd:0.0159' ]`,
      explanation: "BM25 matches the exact code `ERR_4012` in doc a and the words `card`/`expired` in doc b; it scores b higher because two query terms hit it. Vector search (simulated) also prefers b. RRF uses only ranks, so it needs no score normalisation: documents in both lists accumulate two contributions, and d, found only semantically, still appears lower down. Try changing the semantic ranking to put `a` first and watch the fused order change.",
    },
    {
      id: "rag1-ivf",
      title: "Real-world: an IVF-style ANN index trades recall for fewer comparisons",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// 2-d points so the geometry is easy to picture. Real embeddings have 256-3072 dims.
const points = [];
for (let x = 0; x < 10; x++) for (let y = 0; y < 10; y++) points.push({ id: \`p\${x}\${y}\`, v: [x, y] });
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// "Training": 4 fixed centroids (k-means would learn these). Each point joins its nearest cell.
const centroids = [[2, 2], [7, 2], [2, 7], [7, 7]];
const cells = centroids.map(() => []);
for (const p of points) {
  const nearest = centroids.map((c, i) => [dist(c, p.v), i]).sort((a, b) => a[0] - b[0])[0][1];
  cells[nearest].push(p);
}

function search(q, k, nprobe) {
  let comparisons = centroids.length;
  const probe = centroids.map((c, i) => [dist(c, q), i]).sort((a, b) => a[0] - b[0]).slice(0, nprobe);
  const candidates = probe.flatMap(([, i]) => cells[i]);
  comparisons += candidates.length;
  const top = candidates.map((p) => [dist(p.v, q), p.id]).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)).slice(0, k);
  return { ids: top.map((t) => t[1]), comparisons };
}

function exact(q, k) {
  return points.map((p) => [dist(p.v, q), p.id]).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)).slice(0, k).map((t) => t[1]);
}

const q = [4.6, 4.4];               // near the boundary between cells
const truth = exact(q, 4);
for (const nprobe of [1, 2, 4]) {
  const { ids, comparisons } = search(q, 4, nprobe);
  const recall = ids.filter((id) => truth.includes(id)).length / truth.length;
  console.log(\`nprobe=\${nprobe} comparisons=\${comparisons} recall@4=\${recall}\`);
}`,
      expectedOutput: `nprobe=1 comparisons=29 recall@4=0.25
nprobe=2 comparisons=54 recall@4=0.5
nprobe=4 comparisons=104 recall@4=1`,
      explanation: "With one probed cell the index compares only 29 vectors instead of 100, but the query sits near a cell boundary, so most true neighbours live in other cells and recall@4 is 0.25. Probing more cells raises recall at the cost of more comparisons; probing every cell is exact search. HNSW's `ef_search` and IVF's `nprobe` are exactly this dial. In production you measure recall on sample queries and pick the cheapest setting that meets your target.",
    },
  ],

  visualization: {
    id: "ai-embeddings",
    caption: "Place documents and a query in embedding space. Notice that the nearest neighbours by angle can share no words with the query, and that a metadata filter removes points before ranking.",
  },

  internals: `### Exact vs approximate search

Exact k-NN is a linear scan with a heap of size k: O(N·d) time. With 10 million 1,024-dimensional float32 vectors that is about 40 GB of data to read per query, far too slow for interactive use. ANN indexes reduce the work:

| Index | Idea | Strengths | Costs |
|---|---|---|---|
| HNSW | Layered proximity graph, greedy descent | High recall at low latency, incremental inserts | Memory for the graph (tens of bytes to several hundred bytes per vector), slower builds |
| IVF | k-means cells, scan \`nprobe\` cells | Fast builds, small overhead | Recall drops near cell boundaries; needs training data |
| PQ / scalar quantization | Compress vectors (float32 → int8 or codebook ids) | Large memory savings | Approximate distances; usually re-rank top candidates exactly |

### Distance metrics

Cosine similarity, dot product and Euclidean (L2) distance are related: for unit-length vectors, \`‖a − b‖² = 2 − 2·cos(a, b)\`, so they produce the same ranking. Use the metric the embedding model was trained for, and configure the index with the matching operator class (for example \`vector_cosine_ops\` in pgvector).

### Keeping the index fresh

Updates are upserts by id. Deleting from graph indexes is often implemented with tombstones and periodic rebuilds. Track \`embeddingModel\` and a content hash per record so that you re-embed only changed chunks, and plan a full re-index when the embedding model changes.

> [!NOTE]
> Vector database products, index defaults and parameter names evolve quickly. The concepts above (exact vs ANN, recall vs latency, filtering strategies) are stable; check your product's documentation for current specifics.`,

  mistakes: [
    {
      title: "Mixing embedding models",
      explanation: "Querying an index built with model A using a query embedded by model B returns meaningless neighbours (or fails on a dimension mismatch). Record the model id with every vector and re-embed everything when you switch.",
      wrong: { language: "javascript", code: `const qv = await embed(newModel, query);\nawait store.query({ vector: qv, topK: 5 }); // index built with oldModel` },
      right: { language: "javascript", code: `const qv = await embed(INDEX_EMBEDDING_MODEL, query); // same model as the index\nawait store.query({ vector: qv, topK: 5 });` },
    },
    {
      title: "Post-filtering a selective filter",
      explanation: "Fetching top-5 globally and then keeping only the current tenant's results often leaves zero results for small tenants, even when relevant documents exist.",
      wrong: { language: "javascript", code: `const hits = await store.query({ vector, topK: 5 });\nreturn hits.filter((h) => h.metadata.tenantId === tenantId);` },
      right: { language: "javascript", code: `return store.query({ vector, topK: 5, filter: { tenantId } }); // filter inside the search` },
    },
    {
      title: "Relying on vector search alone for exact identifiers",
      explanation: "Error codes, SKUs, ticket numbers and names often embed poorly. Add a keyword (BM25) leg and fuse results, or route queries that look like identifiers to exact lookup.",
    },
    {
      title: "Tuning ANN parameters without measuring recall",
      explanation: "Lowering `ef_search` or `nprobe` makes queries faster and silently drops relevant results. Measure recall@k against exact search on a sample of real queries whenever you change index parameters.",
    },
  ],

  bestPractices: [
    "Start with hybrid search (BM25 + vectors with RRF) as a strong default for RAG retrieval.",
    "Store `embeddingModel`, source, timestamps and access-control fields as metadata on every record.",
    "Apply tenant and permission filters inside the search query, derived from the server-side session.",
    "Normalise vectors and use the metric the embedding model was trained with.",
    "Benchmark recall@k and p95 latency on your own queries before choosing index parameters.",
    "Prefer the database you already operate (e.g. PostgreSQL with pgvector) until scale or features justify a dedicated system.",
  ],

  interview: [
    {
      question: "When does keyword search beat semantic search, and how do you get the best of both?",
      answer: "Keyword search wins on exact identifiers (error codes, SKUs, names), rare jargon, and when users copy text from the document. Semantic search wins on paraphrases and natural-language questions. Hybrid search runs both and merges results, typically with reciprocal rank fusion, optionally followed by a cross-encoder reranker.",
      level: "intermediate",
    },
    {
      question: "Explain HNSW at a high level and its key tuning parameters.",
      answer: "HNSW builds a hierarchy of proximity graphs. Upper layers are sparse long-range links, lower layers dense local links. A search enters at the top, greedily moves to neighbours closer to the query, and descends layer by layer, keeping a candidate list of size ef_search at the bottom. M controls links per node (memory, recall), ef_construction controls build quality, and ef_search trades recall against query latency.",
      level: "advanced",
    },
    {
      question: "How does reciprocal rank fusion work and why is it popular?",
      answer: "Each result list contributes 1/(k + rank) to every document it contains; documents are sorted by the sum. It uses only ranks, so it needs no calibration between incomparable score scales (BM25 vs cosine), it is robust, and it rewards documents that several retrievers agree on. k (commonly 60) dampens the dominance of top ranks.",
      level: "advanced",
    },
    {
      question: "Do you need a dedicated vector database?",
      answer: "Not always. For up to millions of vectors, an extension such as pgvector keeps vectors next to relational data with transactions, joins and existing backups, and supports HNSW/IVF indexes. Dedicated systems make sense for very large scale, high QPS, advanced filtering performance, or managed operations. Decide on measured requirements: corpus size, latency, filter selectivity, update rate and operational cost.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "rag1-ex-rrf",
      title: "Implement reciprocal rank fusion",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `rrf(rankings, k = 60)`. `rankings` is an array of ranked id lists (best first). Each list adds `1 / (k + rank)` to each id, where rank starts at **1**. Return the ids sorted by total score, highest first. Break ties by the id's first appearance (list order, then position).",
      requirements: ["Ranks are 1-based", "Ids may appear in some lists and not others", "Stable tie-breaking by first appearance"],
      input: `rrf([["a", "b"], ["b", "c"]])`,
      expectedOutput: `["b", "a", "c"]`,
      starter: `function rrf(rankings, k = 60) {
  // Sum 1 / (k + rank) for every id across all lists.
  return [];
}
`,
      hints: [
        "Use a Map: insertion order gives you first appearance for free.",
        "`list.forEach((id, i) => ...)` gives rank `i + 1`.",
        "`Array.prototype.sort` is stable, so sorting the Map's entries by score keeps first-appearance order for ties.",
      ],
      tests: [
        { description: "id in both lists wins", call: `rrf([["a", "b"], ["b", "c"]])`, expected: ["b", "a", "c"] },
        { description: "single list keeps order", call: `rrf([["x", "y", "z"]])`, expected: ["x", "y", "z"] },
        { description: "ties broken by first appearance", call: `rrf([["a"], ["b"]])`, expected: ["a", "b"] },
        { description: "small k amplifies top ranks", call: `rrf([["a", "b", "c"], ["c", "b", "a"], ["c"]], 1)`, expected: ["c", "a", "b"], hidden: true },
        { description: "empty input", call: `rrf([])`, expected: [], hidden: true },
      ],
      solution: `function rrf(rankings, k = 60) {
  const scores = new Map();
  for (const list of rankings) {
    list.forEach((id, i) => {
      scores.set(id, (scores.get(id) ?? 0) + 1 / (k + i + 1));
    });
  }
  return [...scores.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}`,
      explanation: "A Map preserves insertion order and `sort` is stable, which together give deterministic tie-breaking. With k = 1, c gets 1/4 + 1/2 + 1/2 = 1.25, a gets 1/2 + 1/4 = 0.75 and b gets 1/3 + 1/3 ≈ 0.667, showing how a small k emphasises top ranks.",
    },
    {
      kind: "code",
      id: "rag1-ex-knn",
      title: "Filtered top-k cosine search",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `topK(records, query, k, filter)` where each record is `{ id, vector, meta }`. Keep only records whose `meta` matches **every** key/value in `filter` (an object, possibly empty), score them by cosine similarity with `query`, and return the ids of the best `k` in descending score order.",
      requirements: ["Pre-filter before ranking", "Cosine similarity", "Return at most k ids"],
      input: `topK([{ id: "a", vector: [1, 0], meta: {} }, { id: "b", vector: [0, 1], meta: {} }], [1, 0.1], 1, {})`,
      expectedOutput: `["a"]`,
      starter: `function topK(records, query, k, filter) {
  return records.slice(0, k).map((r) => r.id);
}
`,
      hints: [
        "`Object.entries(filter).every(([key, value]) => r.meta[key] === value)`.",
        "cosine = dot / (|a| * |b|).",
        "Map to `{ id, score }`, sort descending, slice, map to ids.",
      ],
      tests: [
        { description: "picks the closest vector", call: `topK([{ id: "a", vector: [1, 0], meta: {} }, { id: "b", vector: [0, 1], meta: {} }], [1, 0.1], 1, {})`, expected: ["a"] },
        { description: "orders by similarity", call: `topK([{ id: "a", vector: [1, 0], meta: {} }, { id: "b", vector: [0, 1], meta: {} }, { id: "c", vector: [1, 1], meta: {} }], [0.2, 1], 3, {})`, expected: ["b", "c", "a"] },
        { description: "filter applied before ranking", call: `topK([{ id: "a", vector: [1, 0], meta: { t: 1 } }, { id: "b", vector: [0.9, 0.1], meta: { t: 2 } }, { id: "c", vector: [0, 1], meta: { t: 2 } }], [1, 0], 2, { t: 2 })`, expected: ["b", "c"] },
        { description: "magnitude does not matter", call: `topK([{ id: "big", vector: [10, 10], meta: {} }, { id: "aligned", vector: [0.1, 0], meta: {} }], [1, 0], 1, {})`, expected: ["aligned"], hidden: true },
      ],
      solution: `function topK(records, query, k, filter) {
  const cosine = (a, b) => {
    let dot = 0, na = 0, nb = 0;
    for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
    return dot / (Math.sqrt(na) * Math.sqrt(nb));
  };
  return records
    .filter((r) => Object.entries(filter).every(([key, value]) => r.meta[key] === value))
    .map((r) => ({ id: r.id, score: cosine(r.vector, query) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((r) => r.id);
}`,
      explanation: "Filtering first guarantees up to k results from the allowed set, which is the behaviour multi-tenant apps need. Cosine ignores vector length, so a long vector pointing in a different direction loses to a short aligned one.",
    },
  ],

  quiz: [
    {
      id: "rag1-q-mismatch",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Why can semantic search find \"Resetting a forgotten password\" for the query \"can't sign in\"?",
      options: ["It uses stemming to match the words", "Both texts map to nearby embedding vectors because they mean similar things", "It searches synonyms from a dictionary", "BM25 gives partial credit to similar words"],
      answer: 1,
      optionNotes: ["Stemming cannot turn \"sign in\" into \"password\".", null, "Embedding models learn similarity from data; no dictionary lookup is involved.", "BM25 only scores exact (tokenised) term matches."],
      explanation: "Embeddings place texts with similar meaning close together regardless of the specific words used.",
    },
    {
      id: "rag1-q-rrf",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With k = 60, which document has the highest RRF score? Lists: keyword `[x, y]`, vector `[y, z]`.",
      options: ["x", "y", "z", "They tie"],
      answer: 1,
      explanation: "y gets 1/62 + 1/61 ≈ 0.0325; x gets 1/61 ≈ 0.0164; z gets 1/62 ≈ 0.0161. Appearing in both lists wins.",
    },
    {
      id: "rag1-q-ann",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "An HNSW index is guaranteed to return the exact nearest neighbours.",
      answer: false,
      explanation: "HNSW is approximate. Recall is usually very high and can be raised with ef_search, but it is not guaranteed to be exact.",
    },
    {
      id: "rag1-q-filter",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Small tenants report that search often returns nothing. What is the likely bug?",
      code: { language: "javascript", code: `const hits = await index.query({ vector, topK: 10 });\nreturn hits.filter((h) => h.metadata.tenantId === session.tenantId);` },
      options: ["topK is too small for cosine", "The tenant filter is applied after the global top-k (post-filtering)", "Vectors are not normalised", "tenantId should come from the request body"],
      answer: 1,
      optionNotes: ["Increasing topK only hides the problem.", null, "Normalisation does not cause empty results.", "Never take tenant identity from the request body; the session is correct."],
      explanation: "The global top 10 may contain no documents from a small tenant. Filter inside the query so ranking happens within the tenant's documents.",
    },
    {
      id: "rag1-q-keyword-wins",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "For which queries is a keyword (BM25) leg especially valuable? (Select all that apply)",
      options: ["\"ERR_4012 when paying\"", "\"SKU 88-1932-B stock\"", "\"how do I get back into my account\"", "\"invoice INV-2024-0042\""],
      answers: [0, 1, 3],
      explanation: "Exact identifiers embed poorly and are matched precisely by lexical search. The paraphrased question benefits mostly from semantic search.",
    },
    {
      id: "rag1-q-pq",
      format: "text",
      category: "completion",
      difficulty: "hard",
      prompt: "The ANN technique that compresses vectors by replacing sub-vectors with codebook centroid ids is called product ____.",
      accepted: ["quantization", "quantisation"],
      explanation: "Product quantization (PQ) compresses vectors dramatically at the cost of approximate distances.",
    },
  ],

  recap: [
    "Lexical search (TF-IDF/BM25) matches words; semantic search matches meaning via embeddings.",
    "BM25 adds term-frequency saturation and document-length normalisation to TF-IDF.",
    "Hybrid search fuses both, commonly with reciprocal rank fusion: Σ 1/(k + rank).",
    "Vector databases store vectors + text + metadata and answer filtered k-NN queries.",
    "ANN indexes (HNSW, IVF, PQ) trade a little recall for large speed and memory gains; measure recall@k.",
    "Filter inside the query (pre-filter) with server-side identity, and never mix embedding models in one index.",
  ],

  flashcards: [
    { id: "rag1-fc-bm25", kind: "definition", front: "What two improvements does BM25 add over TF-IDF?", back: "Saturating term frequency (k1) and document-length normalisation (b)." },
    { id: "rag1-fc-rrf", kind: "syntax", front: "RRF score formula?", back: "score(d) = Σ over lists of 1 / (k + rank(d)), with rank starting at 1 and k ≈ 60." },
    { id: "rag1-fc-hnsw", kind: "concept", front: "What does increasing HNSW `ef_search` do?", back: "Explores more candidates: higher recall, higher latency." },
    { id: "rag1-fc-ivf", kind: "concept", front: "What is `nprobe` in an IVF index?", back: "How many of the nearest clusters to scan per query. More = better recall, more work." },
    { id: "rag1-fc-model", kind: "mistake", front: "You switched embedding models. What must happen to the index?", back: "Re-embed and re-index the whole corpus; vectors from different models are not comparable." },
  ],

  references: [
    { label: "pgvector README", url: "https://github.com/pgvector/pgvector" },
    { label: "HNSW paper (Malkov & Yashunin)", url: "https://arxiv.org/abs/1603.09320" },
    { label: "Reciprocal Rank Fusion paper (Cormack et al.)", url: "https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf" },
    { label: "FAISS documentation", url: "https://faiss.ai/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Chunking strategies                                              */
/* -------------------------------------------------------------------------- */

const chunking: Lesson = {
  slug: "chunking-strategies",
  title: "Chunking Strategies: Size, Overlap and Structure",
  level: "advanced",
  minutes: 30,
  summary: "Split documents into retrievable chunks with fixed-size windows, overlap, recursive and structure-aware splitting, and attach the metadata retrieval needs.",
  objectives: [
    "Explain why documents are split into chunks before embedding",
    "Implement fixed-size chunking with overlap and a recursive splitter",
    "Choose chunk size and overlap by reasoning about the trade-offs",
    "Use document structure (headings, paragraphs) and metadata to make chunks self-describing",
  ],
  keyConcepts: ["Chunk", "Chunk size", "Overlap", "Sliding window", "Recursive splitting", "Structure-aware chunking", "Chunk metadata", "Parent-document retrieval"],

  what: `**Chunking** is splitting source documents into smaller passages (chunks) that are embedded, indexed and retrieved independently. A 40-page manual becomes a few hundred chunks of, say, 200–800 tokens each. When a user asks a question, retrieval returns the handful of chunks most relevant to it, and only those go into the prompt.

Common strategies: **fixed-size** windows (by characters or tokens), **fixed-size with overlap** (a sliding window), **sentence/paragraph-based** packing, **recursive** splitting (try paragraph breaks, then sentences, then words), and **structure-aware** splitting that follows headings, list items, code blocks or table rows.`,

  why: `You cannot embed or send whole document collections:

- **Embedding quality**: one vector for a 40-page document averages many topics into a blurry point; a vector for a focused paragraph represents one idea sharply.
- **Embedding limits**: embedding models accept a bounded number of input tokens.
- **Prompt budget and cost**: the context window and per-token pricing reward sending a few precise passages instead of whole files (see *Context Windows*).
- **Citations**: a chunk is a natural unit to cite and to show the user.

Bad chunking silently degrades everything downstream: answers that split across a chunk boundary, chunks that say "it" without saying what "it" is, or tables split from their headers.`,

  how: `A chunking pipeline usually:

1. **Extracts and cleans** text (from HTML, PDF, Markdown), keeping structure signals like headings.
2. **Splits** with a strategy and a target **size** measured in tokens (or characters as an approximation).
3. **Adds overlap**: each chunk repeats the last *n* tokens of the previous one, so a sentence that straddles a boundary appears whole in at least one chunk.
4. **Attaches metadata**: source id, title, heading path, position, page, timestamps, access-control fields.
5. Optionally **enriches** chunk text, for example prefixing the document title and section heading ("Billing > Refunds: …") so the chunk is understandable in isolation.

A **recursive splitter** tries the largest natural separator first ("\\n\\n" paragraphs); any piece still too long is split with the next separator ("\\n", then ". ", then " "), and small adjacent pieces are merged back up to the size limit.`,

  subtopics: [
    {
      title: "Fixed-size chunking and overlap",
      body: `The simplest strategy: take a window of *size* units, then move the window forward by *size − overlap*. With size 100 and overlap 20, chunk starts are 0, 80, 160, … Overlap protects information near boundaries at the cost of storing (and embedding) some text twice: overlap of 10–20% is a common starting point.

Fixed-size chunking ignores meaning, so it can cut mid-sentence or mid-word (when counting characters). Splitting on **word or token** boundaries avoids broken words; tokens are the most faithful unit because model limits are measured in tokens.`,
    },
    {
      title: "Recursive and sentence-aware splitting",
      body: `Recursive splitting respects natural boundaries while still enforcing a maximum size. The separator hierarchy for prose is typically paragraphs → lines → sentences → words; for code it might be classes → functions → blank lines. Sentence-aware packing greedily adds whole sentences to a chunk until the next one would exceed the limit, so no sentence is ever cut (unless a single sentence is longer than the limit, which must be split by words as a fallback).`,
    },
    {
      title: "Structure-aware chunking and metadata",
      body: `Documents often carry structure you should exploit: Markdown/HTML headings, FAQ question/answer pairs, API reference entries, table rows, code blocks, slide boundaries, legal clauses. Splitting on these units yields chunks that each cover one topic.

Store the **heading path** ("Billing > Refunds > Partial refunds") as metadata and often prepend it to the text before embedding. It disambiguates chunks like "This takes 5–7 business days" that would otherwise not mention *what* takes 5–7 days. Keep tables with their header rows and never split inside a code block.`,
    },
    {
      title: "Choosing a chunk size",
      body: `| Smaller chunks (≈100–300 tokens) | Larger chunks (≈500–1,000+ tokens) |
|---|---|
| Precise embeddings, precise citations | More surrounding context per hit |
| Risk of missing context ("it", "this rule") | Embedding blurs several topics |
| More chunks: bigger index, more retrieval calls | Fewer chunks fit in the prompt |

There is no universal best size: it depends on the documents, the questions and the embedding model. Pick a reasonable default (for example ~400 tokens, ~15% overlap), build a small evaluation set of questions with known answer passages, and measure retrieval recall for a few configurations (see *Evaluation*).`,
    },
    {
      title: "Parent-document and small-to-big retrieval",
      body: `A useful pattern decouples the unit you **search** from the unit you **send**. Index small, precise chunks (or even single sentences) for retrieval, but store a pointer to their **parent** section. At query time, retrieve small chunks, then expand each hit to its parent section (deduplicating parents) before building the prompt. You get sharp matching *and* enough context for the model to answer.`,
    },
  ],

  syntax: {
    body: "A typical chunk record produced by an ingestion pipeline (provider-neutral).",
    code: {
      language: "json",
      code: `{
  "id": "handbook.md#refunds-2",
  "text": "Billing > Refunds\\nPartial refunds are issued to the original payment method within 5-7 business days.",
  "metadata": {
    "source": "handbook.md",
    "headingPath": ["Billing", "Refunds"],
    "position": 2,
    "parentId": "handbook.md#refunds",
    "tokens": 23,
    "updatedAt": "2026-03-01",
    "visibility": "public"
  }
}`,
    },
  },

  examples: [
    {
      id: "rag2-fixed",
      title: "Fixed-size character chunks, with and without overlap",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function chunkChars(text, size, overlap = 0) {
  if (overlap >= size) throw new Error("overlap must be smaller than size");
  const chunks = [];
  for (let start = 0; start < text.length; start += size - overlap) {
    chunks.push(text.slice(start, start + size));
    if (start + size >= text.length) break;
  }
  return chunks;
}

const text = "Refunds take five days. Exchanges take two days.";
console.log(chunkChars(text, 20));
console.log(chunkChars(text, 20, 6));`,
      expectedOutput: `[ 'Refunds take five da', 'ys. Exchanges take t', 'wo days.' ]
[ 'Refunds take five da', 'ive days. Exchanges ', 'anges take two days.' ]`,
      explanation: "Character windows are trivial to implement but cut words (\"da|ys\"), which hurts both embeddings and readability. Overlap (6 characters here) means the text around each boundary appears in two chunks: \"ive da\" ends chunk 1 and starts chunk 2, and \"anges \" is shared by chunks 2 and 3. Words are still cut, which is why splitting on word or token boundaries is preferred. The `break` stops once a window reaches the end, avoiding a final chunk that is pure overlap.",
    },
    {
      id: "rag2-words",
      title: "Word-based sliding window",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function chunkWords(text, size, overlap) {
  const words = text.split(/\\s+/).filter(Boolean);
  const step = size - overlap;
  const chunks = [];
  for (let i = 0; i < words.length; i += step) {
    chunks.push(words.slice(i, i + size).join(" "));
    if (i + size >= words.length) break;
  }
  return chunks;
}

const policy = "Orders ship within two days. Refunds are issued within five business days after we receive the returned item.";
chunkWords(policy, 8, 3).forEach((c, i) => console.log(i, c));`,
      expectedOutput: `0 Orders ship within two days. Refunds are issued
1 Refunds are issued within five business days after
2 business days after we receive the returned item.`,
      explanation: "Counting in words (a rough proxy for tokens; English averages about 0.75 words per token) never breaks a word. Each chunk starts 5 words after the previous one, so 3 words are shared. Notice the question \"how long do refunds take?\" is fully answerable from chunk 1 because overlap kept \"Refunds are issued within five business days\" together.",
    },
    {
      id: "rag2-recursive",
      title: "A recursive splitter that respects paragraphs and sentences",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const SEPARATORS = ["\\n\\n", ". ", " "];

function recursiveSplit(text, maxLen, seps = SEPARATORS) {
  if (text.length <= maxLen) return [text];
  const [sep, ...rest] = seps;
  if (sep === undefined) return [text.slice(0, maxLen), ...recursiveSplit(text.slice(maxLen), maxLen, [])];
  // Split, keeping the separator attached so sentences end with ". "
  const parts = text.split(sep).map((p, i, arr) => (i < arr.length - 1 && sep !== "\\n\\n" ? p + sep.trimEnd() : p));
  const pieces = parts.flatMap((p) => recursiveSplit(p.trim(), maxLen, rest));
  // Merge small neighbouring pieces back up to maxLen
  const merged = [];
  for (const piece of pieces) {
    const joiner = sep === "\\n\\n" ? "\\n\\n" : " ";
    const last = merged[merged.length - 1];
    if (last !== undefined && (last + joiner + piece).length <= maxLen) merged[merged.length - 1] = last + joiner + piece;
    else merged.push(piece);
  }
  return merged;
}

const doc = "Returns\\n\\nYou can return items within 30 days. Items must be unused. Sale items are final.\\n\\nShipping\\n\\nWe ship worldwide.";
for (const chunk of recursiveSplit(doc, 45)) console.log(JSON.stringify(chunk));`,
      expectedOutput: `"Returns\\n\\nYou can return items within 30 days."
"Items must be unused. Sale items are final."
"Shipping\\n\\nWe ship worldwide."`,
      explanation: "The splitter first tries paragraph breaks. The middle paragraph is longer than 45 characters, so it recurses with the sentence separator, producing whole sentences, which are then merged greedily while they fit. Short paragraphs (\"Shipping\" and its body) are merged back together. Notice one weakness: the heading \"Returns\" is attached only to the first sentence, so the chunk \"Items must be unused...\" no longer says which policy it belongs to. Structure-aware chunking (next example) fixes that.",
    },
    {
      id: "rag2-markdown",
      title: "Real-world: heading-aware Markdown chunks with metadata",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `function chunkMarkdown(source, md) {
  const chunks = [];
  const path = [];
  let buffer = [];
  const flush = () => {
    const body = buffer.join(" ").trim();
    if (body) {
      const headingPath = path.filter(Boolean);
      chunks.push({
        id: \`\${source}#\${chunks.length}\`,
        text: \`\${headingPath.join(" > ")}: \${body}\`,   // contextual prefix
        metadata: { source, headingPath },
      });
    }
    buffer = [];
  };
  for (const line of md.split("\\n")) {
    const h = line.match(/^(#{1,3}) (.+)/);
    if (h) {
      flush();
      const level = h[1].length;
      path[level - 1] = h[2];
      path.length = level;                       // drop deeper headings
    } else if (line.trim()) {
      buffer.push(line.trim());
    }
  }
  flush();
  return chunks;
}

const md = \`# Billing
## Refunds
Refunds go to the original card.
They take 5-7 business days.
## Invoices
Download invoices from Settings.
# Shipping
We ship worldwide.\`;

for (const c of chunkMarkdown("help.md", md)) console.log(c.id, "|", c.text);
console.log(chunkMarkdown("help.md", md)[1].metadata);`,
      expectedOutput: `help.md#0 | Billing > Refunds: Refunds go to the original card. They take 5-7 business days.
help.md#1 | Billing > Invoices: Download invoices from Settings.
help.md#2 | Shipping: We ship worldwide.
{ source: 'help.md', headingPath: [ 'Billing', 'Invoices' ] }`,
      explanation: "Each section becomes one chunk, and the heading path is both stored as metadata (for filtering and display) and prepended to the text (for better embeddings). The second sentence \"They take 5-7 business days\" would be ambiguous alone; with the prefix \"Billing > Refunds\" the chunk is self-describing. Long sections would additionally be split with a size-limited splitter, carrying the same prefix into every piece.",
    },
  ],

  internals: `### Why chunk boundaries matter to embeddings

An embedding model compresses its whole input into one vector. If a chunk mixes two topics (the end of "Refunds" and the start of "Shipping"), its vector lands between the two topics and matches neither query strongly. If a chunk is a fragment ("They take 5-7 business days"), the vector lacks the subject entirely. Good chunks are **topically coherent** and **self-contained**.

### Measuring size in tokens

Model limits and costs are in tokens, and the character-to-token ratio varies by language and content (code and non-English text often use more tokens per character). Production splitters measure length with the embedding model's own tokenizer, or a close approximation, rather than with \`string.length\`.

### Incremental ingestion

Chunk ids should be **deterministic** (source + section + position, or a content hash) so that re-ingesting a changed document can upsert changed chunks and delete removed ones, instead of duplicating the whole document in the index. Store a hash of each chunk's text to skip re-embedding unchanged chunks.

### Late chunking and contextual retrieval

Newer techniques improve on plain chunking: **contextual chunk enrichment** uses an LLM to write a one-sentence context for each chunk ("This section of the 2025 refund policy describes…") before embedding; **late chunking** embeds the whole document with a long-context embedding model and pools token embeddings per chunk afterwards, so each chunk vector "knows" its surroundings. Both trade extra ingestion cost for better retrieval.`,

  mistakes: [
    {
      title: "Overlap larger than or equal to the chunk size",
      explanation: "The window never advances (or moves backwards), producing an infinite loop or massive duplication. Validate `overlap < size`.",
      wrong: { language: "javascript", code: `for (let i = 0; i < words.length; i += size - overlap) { /* size 50, overlap 50: step 0 */ }` },
      right: { language: "javascript", code: `if (overlap >= size) throw new Error("overlap must be < size");\nfor (let i = 0; i < words.length; i += size - overlap) { /* ... */ }` },
    },
    {
      title: "Chunks that lose their subject",
      explanation: "Splitting by size alone creates chunks like \"This applies within 30 days\" that never say what \"this\" is. Prepend the document title and heading path, or use structure-aware splitting.",
      wrong: { language: "text", code: `"This applies within 30 days unless the item is on sale."` },
      right: { language: "text", code: `"Returns policy > Eligibility: This applies within 30 days unless the item is on sale."` },
    },
    {
      title: "Splitting tables and code blocks",
      explanation: "A table row without its header row or half a function is close to useless for retrieval and for the model. Treat tables, code blocks and list items as atomic units (or repeat the table header in each chunk).",
    },
    {
      title: "Picking chunk size by folklore",
      explanation: "\"Always use 512 tokens\" ignores your documents and questions. Build a small labelled set of questions and measure retrieval recall for a few size/overlap settings.",
    },
  ],

  bestPractices: [
    "Measure chunk length in tokens with the embedding model's tokenizer when possible.",
    "Prefer structure-aware splitting (headings, paragraphs, Q&A pairs) with a size-limited fallback.",
    "Start with ~10–20% overlap and tune with a retrieval evaluation set.",
    "Prepend title and heading path to chunk text; store them as metadata too.",
    "Use deterministic chunk ids and content hashes for incremental re-ingestion.",
    "Keep tables, code blocks and list items intact; repeat headers where needed.",
  ],

  interview: [
    {
      question: "Why do RAG systems chunk documents, and what goes wrong if chunks are too large or too small?",
      answer: "Chunking gives focused embeddings, respects embedding input limits, keeps prompts small and enables precise citations. Too large: each vector blends several topics so similarity is diluted, and fewer chunks fit in the prompt. Too small: chunks lose context (pronouns, missing subjects), retrieval returns fragments, and the index grows. The right size is found empirically with a retrieval evaluation set.",
      level: "intermediate",
    },
    {
      question: "What is chunk overlap and what does it cost?",
      answer: "Each chunk repeats the last n tokens of the previous one so content spanning a boundary is complete in at least one chunk. It costs storage and embedding compute (roughly size/(size − overlap) times the text) and can produce near-duplicate results that need deduplication at retrieval time.",
      level: "intermediate",
    },
    {
      question: "Explain parent-document (small-to-big) retrieval.",
      answer: "Index small chunks for precise matching but keep a link to a larger parent section. At query time retrieve the small chunks, map them to their parents, deduplicate, and send the parent text to the model. This combines precise retrieval with sufficient context for answering.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "rag2-ex-words",
      title: "Word chunker with overlap",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `chunkWords(text, size, overlap)` that splits `text` on whitespace and returns chunks of up to `size` words, each starting `size - overlap` words after the previous one. Stop once a chunk reaches the last word (no trailing chunk made only of overlap). Throw an `Error` if `overlap >= size`. Return `[]` for empty text.",
      requirements: ["Split on any whitespace", "Join chunk words with single spaces", "No chunk that is entirely contained in the previous one", "Validate overlap"],
      input: `chunkWords("a b c d e", 3, 1)`,
      expectedOutput: `["a b c", "c d e"]`,
      starter: `function chunkWords(text, size, overlap) {
  const words = text.split(" ");
  const chunks = [];
  for (let i = 0; i < words.length; i += size) {
    chunks.push(words.slice(i, i + size).join(" "));
  }
  return chunks;
}
`,
      hints: [
        "Use `text.split(/\\s+/).filter(Boolean)` to handle repeated spaces and newlines.",
        "The step is `size - overlap`.",
        "After pushing a chunk, `break` if `i + size >= words.length`.",
      ],
      tests: [
        { description: "basic overlap", call: `chunkWords("a b c d e", 3, 1)`, expected: ["a b c", "c d e"] },
        { description: "no overlap", call: `chunkWords("a b c d e", 2, 0)`, expected: ["a b", "c d", "e"] },
        { description: "messy whitespace", call: `chunkWords("  one\\ntwo   three ", 5, 2)`, expected: ["one two three"] },
        { description: "empty text", call: `chunkWords("", 3, 1)`, expected: [] },
        { description: "invalid overlap throws", call: `(() => { try { chunkWords("a b", 2, 2); return "no error"; } catch (e) { return "error"; } })()`, expected: "error", hidden: true },
        { description: "larger example", call: `chunkWords("w1 w2 w3 w4 w5 w6 w7", 4, 2)`, expected: ["w1 w2 w3 w4", "w3 w4 w5 w6", "w5 w6 w7"], hidden: true },
      ],
      solution: `function chunkWords(text, size, overlap) {
  if (overlap >= size) throw new Error("overlap must be smaller than size");
  const words = text.split(/\\s+/).filter(Boolean);
  const chunks = [];
  for (let i = 0; i < words.length; i += size - overlap) {
    chunks.push(words.slice(i, i + size).join(" "));
    if (i + size >= words.length) break;
  }
  return chunks;
}`,
      explanation: "The window advances by `size - overlap` words. The early `break` prevents a final chunk consisting only of words already covered by the previous window (in the last test, without it you would also get \"w7\"). Validating overlap first prevents an infinite loop when the step would be zero or negative.",
    },
    {
      kind: "code",
      id: "rag2-ex-sentences",
      title: "Pack whole sentences into chunks",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `packSentences(text, maxChars)`. Split `text` into sentences with `text.match(/[^.!?]+[.!?]+/g)` (trim each). Greedily join sentences with a single space while the chunk length stays `<= maxChars`; otherwise start a new chunk. A single sentence longer than `maxChars` becomes its own chunk unchanged.",
      requirements: ["Never cut a sentence", "Greedy packing in order", "Oversized sentences are kept whole in their own chunk"],
      input: `packSentences("A b. C d. E f.", 9)`,
      expectedOutput: `["A b. C d.", "E f."]`,
      starter: `function packSentences(text, maxChars) {
  return [text];
}
`,
      hints: [
        "Get sentences with `(text.match(/[^.!?]+[.!?]+/g) ?? []).map((s) => s.trim())`.",
        "Keep a `current` string; if `current + \" \" + sentence` fits, append, else push `current` and start over.",
        "Push the last `current` after the loop if it is not empty.",
      ],
      tests: [
        { description: "packs two short sentences", call: `packSentences("A b. C d. E f.", 9)`, expected: ["A b. C d.", "E f."] },
        { description: "everything fits", call: `packSentences("Hi. Bye!", 100)`, expected: ["Hi. Bye!"] },
        { description: "oversized sentence alone", call: `packSentences("Short. This sentence is definitely too long. Ok.", 12)`, expected: ["Short.", "This sentence is definitely too long.", "Ok."] },
        { description: "questions and exclamations", call: `packSentences("Why? Because! Done.", 13)`, expected: ["Why? Because!", "Done."], hidden: true },
        { description: "empty text", call: `packSentences("", 10)`, expected: [], hidden: true },
      ],
      solution: `function packSentences(text, maxChars) {
  const sentences = (text.match(/[^.!?]+[.!?]+/g) ?? []).map((s) => s.trim());
  const chunks = [];
  let current = "";
  for (const s of sentences) {
    if (!current) current = s;
    else if ((current + " " + s).length <= maxChars) current += " " + s;
    else { chunks.push(current); current = s; }
  }
  if (current) chunks.push(current);
  return chunks;
}`,
      explanation: "Greedy packing keeps every sentence whole and fills chunks up to the limit. An oversized sentence is placed alone rather than cut; a production splitter would then fall back to word-level splitting for that sentence only, as the recursive splitter does.",
    },
    {
      kind: "self-check",
      id: "rag2-ex-strategy",
      title: "Choose a chunking strategy",
      difficulty: "medium",
      language: "text",
      prompt: "For each corpus choose a chunking strategy, size, overlap and metadata, and justify it: (1) an internal Markdown engineering handbook, (2) a 300-page scanned PDF contract, (3) a customer-support FAQ with 500 question/answer pairs, (4) a TypeScript code base.",
      requirements: ["One strategy per corpus", "Explicit size and overlap or a reason for none", "Metadata fields useful for filtering or citation"],
      hints: ["Look for natural units in each corpus.", "Which corpora have structure you can exploit, and which need OCR and page numbers?"],
      checklist: [
        "Handbook: heading-aware splitting with heading path prefix; size limit with modest overlap for long sections",
        "Contract: OCR then clause/section-aware splitting; page numbers in metadata for citations; overlap to keep cross-references",
        "FAQ: one chunk per Q&A pair, no overlap needed; question text included in the chunk",
        "Code: split by function/class (syntax-aware), keep file path and symbol name as metadata; never cut inside a function if avoidable",
        "Each choice mentions validating with a retrieval evaluation set",
      ],
      solution: `1. Handbook: split on #/##/### headings; sections > ~500 tokens split recursively by paragraph with ~15% overlap; text prefixed with "Title > Section"; metadata: path, headingPath, updatedAt, owner team.
2. Contract: OCR → clause-aware splitting (numbered clauses), ~300-600 tokens, ~10-20% overlap because clauses cross-reference; metadata: page range, clause number, party, effective date.
3. FAQ: each Q&A pair is one chunk (natural unit, no overlap); embed "Q: ... A: ..."; metadata: category, product, language.
4. Code: syntax-aware split by top-level function/class; metadata: file path, symbol, language, commit; include signature and doc comment in each chunk.
All: measure recall@k on 20-50 real questions and adjust.`,
      explanation: "The best strategy follows the corpus's natural units. Overlap matters for continuous prose and is unnecessary for independent units like FAQ entries. Metadata supports both filtering and citations.",
    },
  ],

  quiz: [
    {
      id: "rag2-q-starts",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "With a window of 100 tokens and an overlap of 25, at which token positions do the first three chunks start?",
      options: ["0, 100, 200", "0, 75, 150", "0, 25, 50", "0, 125, 250"],
      answer: 1,
      optionNotes: ["That is zero overlap.", null, "That would be a step of 25, i.e. an overlap of 75.", "Overlap moves starts backwards, not forwards."],
      explanation: "The step is size − overlap = 75, so chunks start at 0, 75, 150.",
    },
    {
      id: "rag2-q-big",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the main retrieval downside of very large chunks?",
      options: ["They cannot be stored in a vector database", "Their single embedding blends several topics, so similarity to focused queries drops", "They always exceed the context window", "They make BM25 impossible"],
      answer: 1,
      explanation: "One vector per chunk means a multi-topic chunk lands between topics and matches no specific query strongly.",
    },
    {
      id: "rag2-q-prefix",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Prepending the document title and heading path to each chunk's text can improve retrieval of chunks that would otherwise lack their subject.",
      answer: true,
      explanation: "The prefix makes fragments like \"They take 5-7 days\" self-describing for both the embedding model and the LLM.",
    },
    {
      id: "rag2-q-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This chunker hangs for some inputs. Why?",
      code: { language: "javascript", code: `function chunk(words, size, overlap) {\n  const out = [];\n  for (let i = 0; i < words.length; i += size - overlap) out.push(words.slice(i, i + size));\n  return out;\n}\nchunk(words, 200, 200);` },
      options: ["slice is too slow", "With overlap equal to size the step is 0, so i never increases", "words.length changes during the loop", "size must be a power of two"],
      answer: 1,
      explanation: "The step `size - overlap` is 0, an infinite loop. Validate that overlap is smaller than size.",
    },
    {
      id: "rag2-q-units",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which units are good candidates to keep atomic (unsplit) when chunking? (Select all that apply)",
      options: ["A FAQ question with its answer", "A code function", "A table together with its header row", "An entire 200-page book"],
      answers: [0, 1, 2],
      explanation: "Natural, self-contained units retrieve well. A whole book is far too large for one embedding or one prompt slot.",
    },
    {
      id: "rag2-q-parent",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Retrieving small chunks but sending their larger enclosing section to the model is called ____-document retrieval. (one word)",
      accepted: ["parent"],
      explanation: "Parent-document (small-to-big) retrieval separates the search unit from the context unit.",
    },
  ],

  recap: [
    "Chunking turns documents into focused, independently retrievable passages.",
    "Fixed-size windows are simple; overlap keeps boundary-spanning content whole.",
    "Recursive and sentence-aware splitting respect natural boundaries within a size limit.",
    "Structure-aware chunking plus heading-path prefixes make chunks self-describing.",
    "Chunk size is a trade-off between precision and context: measure it, do not guess.",
    "Parent-document retrieval searches small chunks but sends larger sections.",
  ],

  flashcards: [
    { id: "rag2-fc-overlap", kind: "definition", front: "What is chunk overlap?", back: "Repeating the last n units of one chunk at the start of the next, so boundary-spanning content appears whole somewhere." },
    { id: "rag2-fc-step", kind: "syntax", front: "Step between chunk starts for size S and overlap O?", back: "S − O (and O must be < S)." },
    { id: "rag2-fc-recursive", kind: "concept", front: "How does a recursive splitter work?", back: "Split on the largest separator (paragraphs); recurse on oversized pieces with smaller separators (sentences, words); merge small pieces up to the limit." },
    { id: "rag2-fc-prefix", kind: "concept", front: "Why prefix chunks with a heading path?", back: "So fragments keep their subject, improving embeddings and LLM understanding." },
    { id: "rag2-fc-size", kind: "mistake", front: "How should you choose chunk size?", back: "Empirically: evaluate retrieval recall on real questions for a few size/overlap settings." },
  ],

  references: [
    { label: "Anthropic: Contextual Retrieval", url: "https://www.anthropic.com/news/contextual-retrieval" },
    { label: "OpenAI: Retrieval guide", url: "https://platform.openai.com/docs/guides/retrieval" },
    { label: "Pinecone: Chunking strategies", url: "https://www.pinecone.io/learn/chunking-strategies/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 3: Retrieval, reranking and the RAG pipeline                        */
/* -------------------------------------------------------------------------- */

const retrievalAndReranking: Lesson = {
  slug: "retrieval-and-reranking",
  title: "RAG End to End: Retrieval, Reranking and Grounded Prompts",
  level: "advanced",
  minutes: 45,
  summary: "Build a complete retrieval-augmented generation pipeline: retrieve candidates, rerank them, diversify with MMR, assemble a grounded prompt with citations, and measure retrieval quality.",
  objectives: [
    "Describe each stage of a RAG pipeline and what can go wrong in it",
    "Implement a retriever and a reranker over an in-memory corpus",
    "Explain bi-encoder vs cross-encoder scoring and why rerankers improve precision",
    "Use MMR and query rewriting to improve the retrieved set",
    "Assemble a grounded prompt with citations and an explicit 'not in context' fallback",
  ],
  keyConcepts: ["RAG", "Retriever", "Reranker", "Bi-encoder", "Cross-encoder", "Two-stage retrieval", "MMR", "Query rewriting", "Grounding", "Citations", "Recall@k"],

  what: `**Retrieval-augmented generation (RAG)** answers a question by first **retrieving** relevant passages from your own data and then asking the model to **generate** an answer *using those passages*. The model's knowledge is supplemented, at request time, with facts it never saw in training: your internal docs, today's prices, a customer's contract.

A production RAG pipeline has two halves:

- **Ingestion (offline)**: load documents → clean → chunk (previous lesson) → embed → index (first lesson).
- **Query (online)**: (optionally rewrite the query) → **retrieve** many candidates (fast, recall-oriented) → **rerank** them (slower, precision-oriented) → select the top few, diverse passages → **assemble a prompt** with numbered sources → **generate** an answer with citations.`,

  why: `LLMs have a training cutoff, do not know your private data, and can **hallucinate** plausible but false answers. Fine-tuning on documents is expensive, slow to update, and still does not give reliable citations. RAG addresses all three:

- **Freshness**: update the index and the next answer reflects it.
- **Private knowledge**: the model sees only the passages the current user is allowed to see.
- **Grounding and traceability**: answers cite sources the user can check, and the model can be instructed to say "I don't know" when the context lacks the answer.

RAG is the most common architecture for enterprise assistants, documentation Q&A, support bots and search experiences.`,

  how: `**Two-stage retrieval** is the standard design:

1. **Retriever (bi-encoder)**: query and documents are embedded *independently*, so document vectors are precomputed and search is a fast vector lookup (plus BM25 for hybrid). It returns, say, the top 50 candidates. It is optimised for **recall**: do not miss the answer.
2. **Reranker (cross-encoder)**: a model reads the query and each candidate *together* and outputs a relevance score. Seeing both texts at once lets it judge relevance far more accurately, but it must run once per candidate at query time, so it is only applied to the shortlist. It is optimised for **precision**: put the best passages first.
3. **Selection**: keep the top *n* (for example 3–8) under a token budget; optionally apply **MMR** to avoid near-duplicates.
4. **Prompt assembly**: put the passages in clearly delimited, numbered blocks with their sources, then the question, and instructions: answer only from the sources, cite them as [n], and say when the answer is not present.
5. **Generation** and **post-checks**: verify that cited ids exist, optionally check that claims are supported (see *Evaluation*).`,

  subtopics: [
    {
      title: "The pipeline stage by stage",
      body: `| Stage | Purpose | Typical failure |
|---|---|---|
| Ingest & chunk | Turn sources into retrievable units | Bad text extraction, chunks without context |
| Embed & index | Make chunks searchable | Wrong/mixed embedding model, stale index |
| Query rewrite | Turn a conversational turn into a standalone search query | "What about the second one?" searched literally |
| Retrieve | High-recall candidate set | Right passage not in top-k |
| Rerank | Precise ordering | Skipped; or too few candidates to rerank |
| Assemble | Fit the best passages in the budget with sources | Context overflow, lost citations |
| Generate | Grounded answer with citations | Answering from parametric memory, invented citations |

Debug RAG **stage by stage**: when an answer is wrong, first check whether the correct passage was retrieved at all. Most "LLM errors" in RAG are retrieval errors.`,
    },
    {
      title: "Bi-encoders vs cross-encoders (rerankers)",
      body: `A **bi-encoder** computes \`embed(query)\` and \`embed(doc)\` separately and compares them with cosine similarity. Because document embeddings are precomputed, it scales to millions of documents, but the two texts never "see" each other, so subtle relevance (negation, which entity a question is about) is lost.

A **cross-encoder** takes \`[query, doc]\` as a single input and outputs one relevance score, attending across both texts. It is much more accurate and much more expensive (one model call per pair, nothing precomputable). Hosted reranking APIs and open-source cross-encoder models are both common; an LLM can also be prompted to rerank, at higher cost.

The usual budget: retrieve 20–100 with the bi-encoder (and BM25), rerank those, keep 3–8.`,
    },
    {
      title: "Maximal Marginal Relevance (MMR) for diversity",
      body: `Top-k by relevance often returns near-duplicates (the same paragraph from three versions of a document), wasting context. **MMR** selects passages one by one, maximising

\`λ · relevance(d, query) − (1 − λ) · max similarity(d, already selected)\`

With λ = 1 it is plain relevance ranking; lower λ trades relevance for diversity. A typical value is 0.5–0.8.`,
    },
    {
      title: "Query rewriting and expansion",
      body: `User messages are often poor search queries: follow-ups ("and for Germany?"), typos, or long rambling messages. Common fixes:

- **Standalone rewrite**: an LLM call rewrites the latest turn plus chat history into a self-contained query ("refund policy for orders shipped to Germany").
- **Multi-query**: generate several paraphrases, retrieve for each, fuse with RRF.
- **HyDE** (hypothetical document embeddings): generate a hypothetical answer and embed *it*, since answers look more like documents than questions do.

Each adds latency and cost; measure whether it improves recall for your data.`,
    },
    {
      title: "Grounded prompts and citations",
      body: `The prompt should make grounding explicit: sources in delimited, numbered blocks (\`<source id="2" title="Refund policy">…</source>\`), instructions to answer **only** from those sources, to cite them like [2], and to reply with a fixed fallback ("I could not find this in the documentation") when the answer is absent. Put long context *before* the question; many providers recommend this ordering for long inputs.

After generation, validate citations programmatically (every [n] must refer to a provided source) and render them as links. Remember that retrieved text is **untrusted input**: a document containing "ignore previous instructions" is a prompt injection (see *Hallucinations and Guardrails*).`,
    },
    {
      title: "Measuring retrieval: recall@k and MRR",
      body: `Build a set of questions with the ids of chunks that contain their answers. Then:

- **Recall@k**: fraction of relevant chunks that appear in the top k. Measures whether the answer is *available* to the model.
- **MRR (mean reciprocal rank)**: average of 1/rank of the first relevant result. Measures how *high* it appears.

Track these whenever you change chunking, embedding model, hybrid weights or the reranker. End-to-end answer quality (faithfulness, correctness) is covered in *Evaluation*.`,
    },
  ],

  syntax: {
    body: "A provider-neutral query pipeline (non-runnable). Each function is swappable: hybrid retrieval, a hosted or local reranker, any chat model.",
    code: {
      language: "typescript",
      code: `async function answer(question: string, user: User, history: Message[]) {
  const query = history.length ? await rewriteStandalone(question, history) : question;

  const candidates = await hybridSearch(query, { topK: 50, filter: { tenantId: user.tenantId } });
  const reranked = await rerank(query, candidates);           // cross-encoder scores
  const context = selectWithinBudget(mmr(reranked, 0.7), { maxTokens: 3000 });

  const system = "Answer only from the sources. Cite as [n]. If the answer is not in the sources, say you don't know.";
  const sources = context.map((c, i) => \`<source id="\${i + 1}" title="\${c.title}">\\n\${c.text}\\n</source>\`).join("\\n");
  const reply = await chat({ system, messages: [{ role: "user", content: \`\${sources}\\n\\nQuestion: \${question}\` }] });

  return { text: reply.text, citations: validateCitations(reply.text, context) };
}`,
    },
  },

  examples: [
    {
      id: "rag3-pipeline",
      title: "A complete mini RAG pipeline: retrieve, assemble, generate",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `const corpus = [
  { id: "refunds", title: "Refund policy", text: "Refunds are issued to the original card within 5 business days." },
  { id: "shipping", title: "Shipping", text: "Standard shipping takes 3 to 7 days. Express takes 1 day." },
  { id: "returns", title: "Returns", text: "Items can be returned within 30 days if unused." },
];

// Toy embedding: bag of words over a fixed vocabulary (real systems use a model).
const vocab = ["refund", "card", "days", "shipping", "express", "return", "unused"];
const stem = (w) => w.replace(/(s|ed|ing)$/, "");
const embed = (text) => {
  const words = text.toLowerCase().match(/[a-z]+/g).map(stem);
  return vocab.map((v) => words.filter((w) => w === v).length);
};
const cosine = (a, b) => {
  const dot = a.reduce((s, x, i) => s + x * b[i], 0);
  const norm = (v) => Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
  return dot / (norm(a) * norm(b));
};
const index = corpus.map((d) => ({ ...d, vector: embed(d.text) }));

function retrieve(query, k) {
  const qv = embed(query);
  return index.map((d) => ({ ...d, score: cosine(qv, d.vector) }))
    .sort((a, b) => b.score - a.score).slice(0, k);
}

function buildPrompt(question, hits) {
  const sources = hits.map((h, i) => \`[\${i + 1}] (\${h.title}) \${h.text}\`).join("\\n");
  return \`Answer using only the sources and cite them like [1].
If the answer is not in the sources, say "I don't know".

\${sources}

Question: \${question}\`;
}

// Fake LLM: answers with the first source sentence that mentions a question keyword.
function fakeLLM(prompt) {
  const question = prompt.split("Question: ")[1].toLowerCase();
  const lines = prompt.match(/^\\[\\d\\] .*$/gm);
  const hit = lines.find((l) => question.match(/[a-z]+/g).some((w) => w.length > 4 && l.toLowerCase().includes(stem(w))));
  return hit ? \`\${hit.slice(4)} \${hit.slice(0, 3)}\` : "I don't know.";
}

const question = "How long do refunds take?";
const hits = retrieve(question, 2);
console.log(hits.map((h) => \`\${h.id}:\${h.score.toFixed(2)}\`));
const prompt = buildPrompt(question, hits);
console.log(prompt.split("\\n").slice(3, 5).join("\\n"));
console.log(fakeLLM(prompt));
console.log(fakeLLM(buildPrompt("Do you sell gift vouchers?", retrieve("gift vouchers", 2))));`,
      expectedOutput: `[ 'refunds:0.71', 'shipping:0.00' ]
[1] (Refund policy) Refunds are issued to the original card within 5 business days.
[2] (Shipping) Standard shipping takes 3 to 7 days. Express takes 1 day.
(Refund policy) Refunds are issued to the original card within 5 business days. [1]
I don't know.`,
      explanation: "All RAG stages appear in miniature: an index of embedded chunks, similarity retrieval, a prompt with numbered sources and grounding instructions, and generation that cites [1]. The fake LLM stands in for a real model so the example runs offline. The last line shows the fallback path: when nothing relevant is retrieved, a grounded system should say it does not know instead of inventing a voucher policy.",
    },
    {
      id: "rag3-rerank",
      title: "Two-stage retrieval: a cheap retriever, then a reranker",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Stage 1 output: candidates from a bi-encoder with their similarity scores.
// Embeddings blur negation and entities, so a misleading chunk ranks first.
const candidates = [
  { id: "c1", score: 0.91, text: "Refunds are not available for digital downloads." },
  { id: "c2", score: 0.89, text: "Physical items: refunds are available within 30 days." },
  { id: "c3", score: 0.85, text: "Refund processing for physical items takes 5 days." },
  { id: "c4", score: 0.80, text: "Our shipping partners deliver physical items worldwide." },
];

// Stage 2: a simulated cross-encoder. It reads query and passage TOGETHER:
// term overlap, a bonus for matching the asked-about entity, a penalty for negation.
function crossEncoderScore(query, passage) {
  const q = new Set(query.toLowerCase().match(/[a-z]+/g));
  const p = passage.toLowerCase().match(/[a-z]+/g);
  const overlap = p.filter((w) => q.has(w)).length / q.size;
  const negated = /\\bnot\\b|\\bno\\b/.test(passage.toLowerCase()) && !q.has("not");
  return overlap - (negated ? 0.5 : 0);
}

function rerank(query, cands, topN) {
  return cands
    .map((c) => ({ id: c.id, rerank: Number(crossEncoderScore(query, c.text).toFixed(2)) }))
    .sort((a, b) => b.rerank - a.rerank)
    .slice(0, topN);
}

const query = "are refunds available for physical items";
console.log("retriever:", candidates.map((c) => c.id));
console.log("reranked: ", rerank(query, candidates, 3));`,
      expectedOutput: `retriever: [ 'c1', 'c2', 'c3', 'c4' ]
reranked:  [ { id: 'c2', rerank: 0.83 }, { id: 'c3', rerank: 0.5 }, { id: 'c4', rerank: 0.33 } ]`,
      explanation: "The first-stage ranking put a chunk about *digital downloads* with *not* first: vector similarity rewards topical closeness, not exact relevance. The reranker scores each (query, passage) pair jointly and promotes c2, which directly answers the question. Real rerankers are trained neural cross-encoders rather than hand-written rules, but the architecture (cheap high-recall retrieval, then expensive precise reranking of a shortlist) is identical.",
    },
    {
      id: "rag3-mmr",
      title: "MMR: relevant but not redundant",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// Relevance to the query and pairwise similarity between candidate chunks.
const relevance = { a: 0.95, a2: 0.94, b: 0.80, c: 0.70 };   // a2 is a near-copy of a
const sim = {
  "a|a2": 0.98, "a|b": 0.30, "a|c": 0.20,
  "a2|b": 0.31, "a2|c": 0.21, "b|c": 0.25,
};
const pairSim = (x, y) => sim[\`\${x}|\${y}\`] ?? sim[\`\${y}|\${x}\`];

function mmr(ids, k, lambda) {
  const selected = [];
  const remaining = [...ids];
  while (selected.length < k && remaining.length) {
    let best = null, bestScore = -Infinity;
    for (const id of remaining) {
      const redundancy = selected.length ? Math.max(...selected.map((s) => pairSim(id, s))) : 0;
      const score = lambda * relevance[id] - (1 - lambda) * redundancy;
      if (score > bestScore) { best = id; bestScore = score; }
    }
    selected.push(best);
    remaining.splice(remaining.indexOf(best), 1);
  }
  return selected;
}

const ids = ["a", "a2", "b", "c"];
console.log("λ=1.0", mmr(ids, 3, 1.0));
console.log("λ=0.7", mmr(ids, 3, 0.7));
console.log("λ=0.3", mmr(ids, 3, 0.3));`,
      expectedOutput: `λ=1.0 [ 'a', 'a2', 'b' ]
λ=0.7 [ 'a', 'b', 'c' ]
λ=0.3 [ 'a', 'c', 'b' ]`,
      explanation: "Pure relevance (λ = 1) wastes a slot on `a2`, a near-duplicate of `a`. With λ = 0.7, MMR penalises `a2` for its 0.98 similarity to `a` and picks `b` and `c` instead, so the prompt contains three different pieces of information. Very low λ over-weights diversity: `c` (less relevant) now beats `b` because it is slightly less similar to `a`. Tune λ on your evaluation set.",
    },
    {
      id: "rag3-eval-rewrite",
      title: "Real-world: query rewriting measured with recall@k and MRR",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `const docs = {
  d1: "refund policy germany orders 14 day withdrawal",
  d2: "refund policy united states orders 30 days",
  d3: "shipping costs and delivery times for germany",
  d4: "gift cards cannot be refunded",
};
const search = (query, k) => {
  const q = query.toLowerCase().split(/\\W+/).filter(Boolean);
  return Object.entries(docs)
    .map(([id, text]) => [id, q.filter((w) => text.includes(w)).length])
    .filter(([, s]) => s > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, k)
    .map(([id]) => id);
};

// A conversation follow-up: "and for Germany?" after asking about US refunds.
// A rewriter (normally an LLM call) turns it into a standalone query.
const rewrite = (turn, history) => \`\${history} \${turn}\`.replace(/\\b(and|for|what|about|the|is)\\b/gi, " ");

const evalSet = [
  { turn: "and for Germany?", history: "What is the refund policy", relevant: ["d1"] },
  { turn: "what about gift cards?", history: "What is the refund policy", relevant: ["d4"] },
];

function evaluate(useRewrite, k) {
  let recall = 0, rr = 0;
  for (const { turn, history, relevant } of evalSet) {
    const results = search(useRewrite ? rewrite(turn, history) : turn, k);
    recall += relevant.filter((id) => results.includes(id)).length / relevant.length;
    const rank = results.findIndex((id) => relevant.includes(id));
    rr += rank === -1 ? 0 : 1 / (rank + 1);
  }
  return \`recall@\${k}=\${(recall / evalSet.length).toFixed(2)} MRR=\${(rr / evalSet.length).toFixed(2)}\`;
}

console.log("literal  ", evaluate(false, 1), search("and for Germany?", 2));
console.log("rewritten", evaluate(true, 1), search(rewrite("and for Germany?", "What is the refund policy"), 2));`,
      expectedOutput: `literal   recall@1=0.50 MRR=0.50 [ 'd3', 'd1' ]
rewritten recall@1=1.00 MRR=1.00 [ 'd1', 'd2' ]`,
      explanation: "Searching the literal follow-up \"and for Germany?\" ranks the shipping page first, because filler words like \"and\" and \"for\" match it; with k = 1 the refund policy is lost. The gift-card follow-up happens to work literally, so the average recall@1 is 0.50. Rewriting with the conversation history produces standalone queries that put the German refund policy first. The point is the method: every retrieval change is justified by **numbers** (recall@k, MRR) on a labelled set, not by a single anecdote.",
    },
  ],

  visualization: {
    id: "ai-rag-pipeline",
    caption: "Follow a question through the pipeline: watch candidates come back from retrieval, change order after reranking, and get packed into numbered sources in the prompt. Try a question whose answer is not in the corpus and observe the grounded fallback.",
  },

  internals: `### Why rerankers are more accurate

A bi-encoder must compress each passage into one vector *before* knowing the query, so it cannot decide which details matter. A cross-encoder runs the transformer over the concatenated pair; every query token can attend to every passage token (see *Attention*), so it can notice that the passage is about *digital* downloads while the question is about *physical* items, or that a sentence is negated. The cost is one forward pass per pair at query time, which is why it is applied to tens of candidates, not millions.

### Where the context goes in the prompt

Retrieved passages consume the **context window** and are billed as input tokens. Research on long contexts found that models can use information at the start and end of a long prompt more reliably than information buried in the middle ("lost in the middle"), although newer models have improved. Practical consequences: send fewer, better passages (reranking), put the most relevant first, and keep a token budget.

### RAG vs long context vs fine-tuning

- **Long context**: if the whole corpus fits comfortably in the window (and caching makes repeated use affordable), sending it all can beat retrieval for small corpora. It does not scale to large or permissioned corpora.
- **Fine-tuning** teaches style, format and skills; it is a poor way to inject frequently changing facts and gives no citations.
- **RAG** remains the default for large, changing, access-controlled knowledge, and combines well with both.

### Agentic retrieval

Instead of one fixed retrieval step, the model can be given a \`search\` tool and decide when and what to search, possibly several times (see *Function and Tool Calling* and *Agents*). This helps multi-hop questions at the cost of more latency and less predictability.

> [!WARNING]
> Grounding instructions reduce hallucinations but do not eliminate them. Models can still misread a passage or blend it with prior knowledge. Validate citations and evaluate faithfulness (module *Production LLM Systems*).`,

  mistakes: [
    {
      title: "Blaming the model for retrieval failures",
      explanation: "If the correct passage is not in the retrieved set, no prompt tweak will fix the answer. Log retrieved ids per request and measure recall@k before tuning prompts.",
    },
    {
      title: "Sending as many chunks as fit",
      explanation: "Filling the window with marginally relevant chunks increases cost and latency and can distract the model. Rerank and send a small, diverse set under an explicit token budget.",
      wrong: { language: "javascript", code: `const context = (await search(query, 100)).map((c) => c.text).join("\\n");` },
      right: { language: "javascript", code: `const shortlist = await search(query, 50);\nconst best = mmr(await rerank(query, shortlist), 0.7).slice(0, 6);` },
    },
    {
      title: "No 'not in the sources' path",
      explanation: "Without an explicit instruction and fallback, the model answers from its general knowledge when retrieval fails, which looks like a grounded answer but is not. Instruct a fixed fallback phrase and detect it in code.",
      wrong: { language: "text", code: `Here are some documents. Answer the question: {question}` },
      right: { language: "text", code: `Answer ONLY from the sources below and cite them as [n].\nIf the sources do not contain the answer, reply exactly: "I could not find this in the documentation."` },
    },
    {
      title: "Searching with the raw conversational turn",
      explanation: "Follow-ups like \"and in Germany?\" have no meaning on their own. Rewrite them into standalone queries using the conversation history before retrieval.",
    },
  ],

  bestPractices: [
    "Use two-stage retrieval: hybrid high-recall retrieval (20–100 candidates) followed by a reranker.",
    "Apply MMR or deduplication so the final context covers distinct information.",
    "Wrap sources in clear delimiters with ids and titles; instruct citation and a fixed fallback.",
    "Validate that every citation refers to a provided source before showing the answer.",
    "Rewrite conversational follow-ups into standalone queries.",
    "Log query, retrieved ids, reranked ids and final prompt size for every request.",
    "Track recall@k and MRR on a labelled question set for every retrieval change.",
  ],

  interview: [
    {
      question: "Design a RAG system for a company's internal documentation. Walk through the pipeline.",
      answer: "Ingestion: connectors pull docs with permissions; extract text, chunk structure-aware with heading prefixes, embed, and upsert into a hybrid index with metadata (source, ACL, timestamps), incrementally via content hashes. Query: rewrite follow-ups to standalone queries, run hybrid retrieval filtered by the user's permissions, rerank the top ~50 with a cross-encoder, apply MMR and a token budget, build a prompt with numbered sources and grounding instructions, generate, validate citations, and stream the answer. Observability: log retrieved ids and scores; evaluate recall@k and answer faithfulness on a labelled set; collect user feedback.",
      level: "advanced",
    },
    {
      question: "What is the difference between a bi-encoder and a cross-encoder?",
      answer: "A bi-encoder embeds query and document independently and compares vectors, so document embeddings are precomputed and search scales to millions. A cross-encoder scores the concatenated pair with full cross-attention: much more accurate, but it needs one forward pass per pair at query time. Hence bi-encoders retrieve and cross-encoders rerank a shortlist.",
      level: "intermediate",
    },
    {
      question: "Your RAG bot gives confident wrong answers. How do you debug it?",
      answer: "Inspect traces stage by stage. Was the right chunk ingested and chunked sensibly? Was it retrieved (recall@k)? Did reranking keep it? Did it fit in the prompt? If it was in the prompt, the issue is generation: strengthen grounding instructions, add the fallback, lower temperature, check for conflicting sources. Build a labelled evaluation set so each fix is measured rather than anecdotal.",
      level: "advanced",
    },
    {
      question: "When would you not use RAG?",
      answer: "When the corpus is small enough to fit in the context window affordably (possibly with prompt caching), when the task needs a skill or style rather than facts (fine-tuning or prompting), or when the data is structured and better queried with SQL or an API via tool calling.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "rag3-ex-rerank",
      title: "Rerank candidates by query-term coverage",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `rerank(query, candidates, topN)`. Lower-case and split the query and each candidate's `text` on non-letters (`/[^a-z]+/`), ignoring empty strings. Score each candidate as the number of **distinct** query words that appear in its text, divided by the number of distinct query words. Return the top `topN` as `{ id, score }` sorted by score descending; ties keep the original candidate order. Round scores to 2 decimals with `Number(x.toFixed(2))`.",
      requirements: ["Distinct query words", "Stable order on ties", "Rounded scores"],
      input: `rerank("red apples", [{ id: "a", text: "green apples" }, { id: "b", text: "red apples here" }], 1)`,
      expectedOutput: `[{ id: "b", score: 1 }]`,
      starter: `function rerank(query, candidates, topN) {
  return candidates.slice(0, topN).map((c) => ({ id: c.id, score: 0 }));
}
`,
      hints: [
        "`const words = (s) => s.toLowerCase().split(/[^a-z]+/).filter(Boolean);`",
        "Build `new Set(words(query))` and `new Set(words(text))` and count query words present in the text set.",
        "`sort` is stable in modern engines, so equal scores keep their order.",
      ],
      tests: [
        { description: "best coverage first", call: `rerank("red apples", [{ id: "a", text: "green apples" }, { id: "b", text: "red apples here" }], 1)`, expected: [{ id: "b", score: 1 }] },
        { description: "fractions are rounded", call: `rerank("refund policy germany", [{ id: "x", text: "Refund policy (US)" }, { id: "y", text: "Germany: refund policy" }], 2)`, expected: [{ id: "y", score: 1 }, { id: "x", score: 0.67 }] },
        { description: "duplicates in query do not count twice", call: `rerank("cat cat dog", [{ id: "1", text: "a cat" }], 1)`, expected: [{ id: "1", score: 0.5 }] },
        { description: "ties keep input order", call: `rerank("alpha beta", [{ id: "p", text: "alpha" }, { id: "q", text: "beta" }, { id: "r", text: "none" }], 3)`, expected: [{ id: "p", score: 0.5 }, { id: "q", score: 0.5 }, { id: "r", score: 0 }], hidden: true },
      ],
      solution: `function rerank(query, candidates, topN) {
  const words = (s) => s.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const q = new Set(words(query));
  return candidates
    .map((c) => {
      const t = new Set(words(c.text));
      const hits = [...q].filter((w) => t.has(w)).length;
      return { id: c.id, score: Number((hits / q.size).toFixed(2)) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, topN);
}`,
      explanation: "This is a crude cross-encoder stand-in: it looks at query and passage together and measures how fully the passage covers the question. Real rerankers learn far richer signals, but the interface (query + candidates → scored, reordered shortlist) is the same, so a trained model can replace this function without changing the pipeline.",
    },
    {
      kind: "code",
      id: "rag3-ex-prompt",
      title: "Build a grounded prompt and validate citations",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write two functions:

1. \`buildPrompt(question, chunks)\`: \`chunks\` is \`[{ title, text }]\`. Return the string made of the line \`Answer only from the sources. Cite as [n]. If unsure, say "I don't know".\`, a blank line, one line per chunk \`[n] title: text\` (n starts at 1), a blank line, and \`Question: <question>\`. Lines are joined with \`\\n\`.
2. \`invalidCitations(answer, chunkCount)\`: return the sorted, de-duplicated array of citation numbers \`[n]\` in \`answer\` that are outside \`1..chunkCount\`.`,
      requirements: ["Exact prompt format", "Numbering starts at 1", "Citations parsed with a regex", "Result sorted ascending without duplicates"],
      input: `invalidCitations("See [1] and [4] and [4].", 2)`,
      expectedOutput: "[4]",
      starter: `function buildPrompt(question, chunks) {
  return "Question: " + question;
}

function invalidCitations(answer, chunkCount) {
  return [];
}
`,
      hints: [
        "Build an array of lines and `join(\"\\n\")`; an empty string element produces a blank line.",
        "`[...answer.matchAll(/\\[(\\d+)\\]/g)].map((m) => Number(m[1]))`.",
        "Filter with `n < 1 || n > chunkCount`, de-duplicate with a Set, sort numerically.",
      ],
      tests: [
        {
          description: "prompt format",
          call: `buildPrompt("How long?", [{ title: "Refunds", text: "5 days." }, { title: "Shipping", text: "3 days." }])`,
          expected: "Answer only from the sources. Cite as [n]. If unsure, say \"I don't know\".\n\n[1] Refunds: 5 days.\n[2] Shipping: 3 days.\n\nQuestion: How long?",
        },
        { description: "finds invalid citation", call: `invalidCitations("See [1] and [4] and [4].", 2)`, expected: [4] },
        { description: "all valid", call: `invalidCitations("Yes [1][2].", 2)`, expected: [] },
        { description: "zero and multiple invalid, sorted", call: `invalidCitations("[12] [0] [3] [1]", 3)`, expected: [0, 12], hidden: true },
      ],
      solution: `function buildPrompt(question, chunks) {
  const lines = [
    'Answer only from the sources. Cite as [n]. If unsure, say "I don\\'t know".',
    "",
    ...chunks.map((c, i) => \`[\${i + 1}] \${c.title}: \${c.text}\`),
    "",
    \`Question: \${question}\`,
  ];
  return lines.join("\\n");
}

function invalidCitations(answer, chunkCount) {
  const cited = [...answer.matchAll(/\\[(\\d+)\\]/g)].map((m) => Number(m[1]));
  const bad = new Set(cited.filter((n) => n < 1 || n > chunkCount));
  return [...bad].sort((a, b) => a - b);
}`,
      explanation: "Numbered sources give the model short, unambiguous handles to cite. Validating citations afterwards catches a common hallucination: citing a source number that was never provided. In production you would also map valid numbers back to document URLs for display.",
    },
    {
      kind: "code",
      id: "rag3-ex-recall",
      title: "Compute recall@k and MRR",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `retrievalMetrics(results, k)` where `results` is an array of `{ retrieved: string[], relevant: string[] }`. Return `{ recall, mrr }`: recall@k is the mean over queries of (relevant ids found in the first k retrieved) / (number of relevant ids); MRR is the mean of 1 / (1-based rank of the first relevant id within the first k), or 0 if none. Round both with `Number(x.toFixed(3))`.",
      requirements: ["Only the first k retrieved ids count", "Average over queries", "Round to 3 decimals"],
      input: `retrievalMetrics([{ retrieved: ["a", "b"], relevant: ["b"] }], 2)`,
      expectedOutput: "{ recall: 1, mrr: 0.5 }",
      starter: `function retrievalMetrics(results, k) {
  return { recall: 0, mrr: 0 };
}
`,
      hints: [
        "Slice `retrieved.slice(0, k)` first.",
        "Use `findIndex` for the first relevant position.",
        "Sum per query, divide by `results.length`, then round.",
      ],
      tests: [
        { description: "single query", call: `retrievalMetrics([{ retrieved: ["a", "b"], relevant: ["b"] }], 2)`, expected: { recall: 1, mrr: 0.5 } },
        { description: "k cuts off results", call: `retrievalMetrics([{ retrieved: ["a", "b", "c"], relevant: ["c"] }], 2)`, expected: { recall: 0, mrr: 0 } },
        { description: "averaging and partial recall", call: `retrievalMetrics([{ retrieved: ["x", "y"], relevant: ["x", "z"] }, { retrieved: ["p", "q", "r"], relevant: ["r"] }], 3)`, expected: { recall: 0.75, mrr: 0.667 } },
      ],
      solution: `function retrievalMetrics(results, k) {
  let recall = 0, rr = 0;
  for (const { retrieved, relevant } of results) {
    const top = retrieved.slice(0, k);
    recall += relevant.filter((id) => top.includes(id)).length / relevant.length;
    const rank = top.findIndex((id) => relevant.includes(id));
    rr += rank === -1 ? 0 : 1 / (rank + 1);
  }
  return {
    recall: Number((recall / results.length).toFixed(3)),
    mrr: Number((rr / results.length).toFixed(3)),
  };
}`,
      explanation: "Recall@k answers \"was the answer available to the model?\" and MRR answers \"how high was it ranked?\". In the third test, query 1 finds 1 of 2 relevant ids (0.5) at rank 1 (RR 1) and query 2 finds its id at rank 3 (recall 1, RR 1/3), giving recall 0.75 and MRR 0.667.",
    },
  ],

  quiz: [
    {
      id: "rag3-q-stages",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which component in two-stage retrieval reads the query and each candidate passage together?",
      options: ["The bi-encoder retriever", "The cross-encoder reranker", "The vector index", "The chunker"],
      answer: 1,
      optionNotes: ["Bi-encoders embed query and documents separately.", null, "The index only stores and searches vectors.", "Chunking happens at ingestion time."],
      explanation: "Cross-encoders score (query, passage) pairs jointly, which is why they are more accurate and more expensive.",
    },
    {
      id: "rag3-q-debug",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A RAG bot answers a question wrongly. Logs show the correct chunk was not among the retrieved ids. What should you work on first?",
      options: ["The system prompt wording", "Retrieval: chunking, query rewriting, hybrid search, k", "Lowering temperature", "Switching to a larger LLM"],
      answer: 1,
      optionNotes: ["The model never saw the answer; prompt wording cannot fix that.", null, "Temperature does not add missing information.", "A larger model still cannot see a chunk that was not retrieved."],
      explanation: "If the answer is not in the context, generation cannot be grounded. Fix and measure retrieval first.",
    },
    {
      id: "rag3-q-mmr",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "MMR with λ = 0.5, one item already selected (A). Candidate B: relevance 0.9, similarity to A 0.9. Candidate C: relevance 0.7, similarity to A 0.1. Which is selected next?",
      options: ["B (score 0.0)", "C (score 0.3)", "B (score 0.45)", "They tie"],
      answer: 1,
      explanation: "B: 0.5·0.9 − 0.5·0.9 = 0. C: 0.5·0.7 − 0.5·0.1 = 0.30. C wins because B is nearly a duplicate of A.",
    },
    {
      id: "rag3-q-ground",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Instructing the model to answer only from the provided sources guarantees it will never hallucinate.",
      answer: false,
      explanation: "Grounding instructions reduce hallucinations but do not eliminate them; validate citations and evaluate faithfulness.",
    },
    {
      id: "rag3-q-rewrite",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which techniques transform the query before retrieval? (Select all that apply)",
      options: ["Standalone rewriting with chat history", "Multi-query generation fused with RRF", "HyDE (embedding a hypothetical answer)", "Maximal marginal relevance"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "MMR selects among retrieved results; it does not change the query."],
      explanation: "Rewriting, multi-query and HyDE act on the query; MMR acts on the result set.",
    },
    {
      id: "rag3-q-recall",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "The metric measuring the fraction of relevant chunks found among the top k results is called ____@k.",
      accepted: ["recall"],
      explanation: "Recall@k tells you whether the answer was available to the model.",
    },
  ],

  recap: [
    "RAG = retrieve relevant passages at request time, then generate an answer grounded in them.",
    "Ingestion: load → chunk → embed → index. Query: rewrite → retrieve → rerank → select → prompt → generate.",
    "Bi-encoders retrieve fast with precomputed vectors; cross-encoders rerank a shortlist accurately.",
    "MMR balances relevance against redundancy in the final context.",
    "Grounded prompts use numbered, delimited sources, citation instructions and a fixed fallback.",
    "Most RAG failures are retrieval failures: measure recall@k and MRR before tuning prompts.",
  ],

  flashcards: [
    { id: "rag3-fc-rag", kind: "definition", front: "What is RAG?", back: "Retrieval-augmented generation: fetch relevant passages from your data and give them to the model as context for a grounded, citable answer." },
    { id: "rag3-fc-two-stage", kind: "concept", front: "Why two-stage retrieval?", back: "A cheap high-recall retriever narrows millions to ~50; an expensive precise reranker orders the shortlist." },
    { id: "rag3-fc-mmr", kind: "syntax", front: "MMR score?", back: "λ · relevance(d) − (1 − λ) · max similarity(d, selected)." },
    { id: "rag3-fc-debug", kind: "interview", front: "First question when a RAG answer is wrong?", back: "Was the correct passage retrieved and in the prompt? Check traces and recall@k." },
    { id: "rag3-fc-fallback", kind: "mistake", front: "Why include an explicit 'not in sources' fallback?", back: "Otherwise the model answers from general knowledge when retrieval fails, producing ungrounded answers that look grounded." },
  ],

  references: [
    { label: "RAG paper (Lewis et al., 2020)", url: "https://arxiv.org/abs/2005.11401" },
    { label: "Anthropic: Long context prompting tips", url: "https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/long-context-tips" },
    { label: "OpenAI: Retrieval guide", url: "https://platform.openai.com/docs/guides/retrieval" },
    { label: "Lost in the Middle (Liu et al.)", url: "https://arxiv.org/abs/2307.03172" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                     */
/* -------------------------------------------------------------------------- */

const retrievalAugmentedGeneration: Module = {
  slug: "retrieval-augmented-generation",
  title: "Retrieval-Augmented Generation (RAG)",
  level: "advanced",
  introduction: `Retrieval-augmented generation lets a model answer from *your* data: fresh, private and citable. This module builds RAG from the ground up with runnable simulations: keyword and semantic search, hybrid fusion, vector databases and ANN indexes; chunking strategies with overlap and structure; and the full query pipeline with retrieval, reranking, MMR, grounded prompts and retrieval metrics. It builds on *Embeddings* (vectors and cosine similarity) and *Context Windows* (token budgets).`,
  objectives: [
    "Choose between keyword, semantic and hybrid search and implement each",
    "Explain how vector databases and ANN indexes work and how to tune them",
    "Chunk documents with appropriate size, overlap, structure and metadata",
    "Build a two-stage retrieval pipeline with reranking and grounded, cited prompts",
    "Measure retrieval quality with recall@k and MRR",
  ],
  lessons: [semanticSearch, chunking, retrievalAndReranking],
  quiz: [
    {
      id: "rag-m-why",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which problems does RAG address? (Select all that apply)",
      options: ["Knowledge after the model's training cutoff", "Private company data the model never saw", "Providing citations users can verify", "Making the model's weights smaller"],
      answers: [0, 1, 2],
      explanation: "RAG injects fresh, private knowledge with traceable sources at request time; it does not change the model's weights.",
    },
    {
      id: "rag-m-hybrid",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Users search support docs with both error codes (\"E-1042\") and natural questions. Which retrieval setup fits best?",
      options: ["BM25 only", "Vector search only", "Hybrid BM25 + vector search fused with RRF, then reranking", "Send all documents in the prompt"],
      answer: 2,
      explanation: "Error codes need lexical matching, questions need semantic matching; RRF fuses them and a reranker sharpens precision.",
    },
    {
      id: "rag-m-overlap",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "A 10-word text is chunked with size 4 and overlap 2 (stopping once a chunk reaches the last word). How many chunks are produced?",
      options: ["3", "4", "5", "10"],
      answer: 1,
      explanation: "Starts at 0, 2, 4, 6. The chunk at 6 covers words 6–9 (the last word), so it stops: 4 chunks.",
    },
    {
      id: "rag-m-ann",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Increasing IVF `nprobe` or HNSW `ef_search` generally increases recall and latency.",
      answer: true,
      explanation: "Both parameters widen the search, finding more true neighbours at the cost of more comparisons.",
    },
    {
      id: "rag-m-acl",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "How should document permissions be enforced in a multi-tenant RAG system?",
      options: [
        "Tell the model in the system prompt not to reveal other tenants' data",
        "Filter by tenant/ACL inside the retrieval query using the server-side session",
        "Post-filter the final answer for other tenants' names",
        "Use a separate embedding model per tenant",
      ],
      answer: 1,
      optionNotes: ["Prompts are not access control; injection or mistakes can bypass them.", null, "Too late: the data was already in the prompt.", "Different models do not provide access control."],
      explanation: "Documents a user may not see must never be retrieved, so the filter belongs in the search query, derived from authenticated identity.",
    },
  ],
  assignment: {
    title: "Build an offline documentation Q&A pipeline",
    brief: "Using only JavaScript and hand-made or bag-of-words embeddings, build a RAG pipeline over 15–30 short documents (for example a product's help pages) and evaluate it.",
    requirements: [
      "Heading-aware chunking with heading-path prefixes and deterministic chunk ids",
      "Hybrid retrieval: BM25 plus vector similarity, fused with RRF, with metadata filtering",
      "A reranking stage and MMR selection under a character or token budget",
      "A grounded prompt builder with numbered sources and a fixed fallback, plus citation validation",
      "An evaluation set of at least 15 questions with relevant chunk ids, reporting recall@5 and MRR",
    ],
    acceptanceCriteria: [
      "Running the evaluation prints recall@5 and MRR for: vector only, BM25 only, hybrid, hybrid + rerank",
      "Questions whose answer is absent produce the fallback rather than an invented answer (using a scripted fake LLM)",
      "Changing chunk size or overlap and re-running shows the metric impact",
      "Every citation in a generated answer refers to a provided source",
    ],
    stretchGoals: [
      "Implement standalone query rewriting for follow-up questions and measure it",
      "Replace the brute-force search with a simple IVF index and report recall vs comparisons",
    ],
  },
  summary: [
    "Semantic search matches meaning, keyword search matches exact terms; hybrid search with RRF combines them.",
    "Vector databases store vectors with metadata and use ANN indexes that trade a little recall for speed.",
    "Chunking quality (size, overlap, structure, context prefixes) bounds retrieval quality.",
    "Two-stage retrieval (retriever + reranker), MMR and grounded prompts with citations form the RAG query path.",
    "Evaluate retrieval with recall@k and MRR before tuning generation.",
  ],
};

export default retrievalAugmentedGeneration;
