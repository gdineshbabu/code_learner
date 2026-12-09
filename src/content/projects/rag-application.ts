import type { Project } from "@/types/content";

const ragApplication: Project = {
  slug: "rag-application",
  title: "Production RAG Application",
  difficulty: "expert",
  tier: "expert",
  summary:
    "Build a retrieval-augmented generation app over your own documents with an ingestion pipeline, hybrid search in Postgres + pgvector, re-ranking, cited streaming answers, an evaluation harness and access control — all runnable offline with a local LLM.",
  description: `Retrieval-augmented generation (RAG) lets a language model answer questions about documents it was never trained on: you **retrieve** the most relevant passages and put them in the prompt. A demo takes an afternoon; a system people trust takes engineering. This project goes past the demo.

You will build a Next.js application where users upload documents (Markdown, PDF, HTML) into **collections**, and ask questions that are answered with **inline citations** pointing to the exact source chunks. Behind it:

- an **ingestion pipeline** (queue + worker) that parses, cleans, chunks, embeds and stores documents,
- **hybrid retrieval** in PostgreSQL: pgvector similarity + full-text search, merged with Reciprocal Rank Fusion,
- an optional **re-ranker** step and a strict prompt that forces grounded, cited answers,
- **document-level access control** enforced in the SQL query, not after,
- an **evaluation harness** that measures retrieval and answer quality so you can change chunking or models with evidence.

Everything runs locally and free:

| Need | Local choice |
|---|---|
| LLM | **Ollama** (e.g. \`llama3.2:3b\` or \`qwen2.5:7b\`) — or a deterministic **stub LLM** for tests/CI |
| Embeddings | Ollama \`nomic-embed-text\` (768 dims) |
| Vector store | **PostgreSQL 16 + pgvector** in Docker |
| Object storage | **MinIO** for original files |
| Queue | **Redis** + BullMQ |

> [!TIP]
> The provider is hidden behind an interface (\`LlmProvider\`, \`Embedder\`). If you later want a hosted model, it is a one-file change — but nothing in this project requires a paid API key.`,
  technologies: [
    "Next.js (App Router) + TypeScript",
    "PostgreSQL + pgvector",
    "Ollama (local LLM + embeddings)",
    "Redis + BullMQ",
    "MinIO",
    "Drizzle ORM",
    "Docker Compose",
    "Vitest + Playwright",
  ],
  courses: ["generative-ai", "postgresql", "database-design", "nextjs", "react", "typescript", "redis", "docker", "system-design"],
  objectives: [
    "Design an ingestion pipeline: parsing, cleaning, chunking with overlap, embedding and idempotent upserts",
    "Store and query embeddings with pgvector, choose a distance metric and build an HNSW index",
    "Combine semantic and keyword search with Reciprocal Rank Fusion and explain when each wins",
    "Write grounded prompts that cite sources and refuse when the context does not contain the answer",
    "Stream LLM output to the browser from a Next.js route handler",
    "Enforce document-level permissions inside retrieval so unauthorised content never reaches the prompt",
    "Build an offline evaluation set and measure recall@k, MRR, faithfulness and answer correctness",
  ],
  features: [
    "Upload Markdown, HTML and PDF files to a collection; originals stored in MinIO",
    "Background ingestion with progress status (`queued → parsing → embedding → ready | failed`)",
    "Heading-aware chunking (~500 tokens, 15% overlap) with metadata: document, section path, page",
    "Hybrid search: pgvector cosine similarity + Postgres `tsvector` full-text, fused with RRF",
    "Chat UI with streaming answers and numbered citations that open the source chunk highlighted",
    "\"I don't know\" behaviour when retrieval confidence is low",
    "Conversation memory with query rewriting for follow-up questions",
    "Per-collection access control (owner, shared with users) enforced in SQL",
    "Evaluation dashboard: run the golden question set and compare runs side by side",
    "Re-indexing when the embedding model or chunking settings change (versioned embeddings)",
  ],
  steps: [
    {
      title: "Set up the local AI stack",
      detail: `Run Postgres with pgvector, Redis, MinIO and Ollama with Docker Compose. Pull the models once:

\`\`\`bash
docker compose up -d
docker compose exec ollama ollama pull nomic-embed-text
docker compose exec ollama ollama pull llama3.2:3b
\`\`\`

Hide the providers behind interfaces so tests can use a stub:

\`\`\`ts
export interface Embedder { model: string; dims: number; embed(texts: string[]): Promise<number[][]>; }
export interface LlmProvider { stream(messages: ChatMessage[], opts?: { temperature?: number }): AsyncIterable<string>; }
\`\`\`

The stub embedder can hash words into a fixed-size vector (deterministic), and the stub LLM can echo the citations it was given — enough to test the pipeline without a GPU.`,
    },
    {
      title: "Design the schema",
      detail: `\`\`\`sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE collections (id UUID PRIMARY KEY, owner_id TEXT NOT NULL, name TEXT NOT NULL);
CREATE TABLE collection_members (collection_id UUID REFERENCES collections, user_id TEXT, PRIMARY KEY (collection_id, user_id));
CREATE TABLE documents (
  id UUID PRIMARY KEY, collection_id UUID REFERENCES collections ON DELETE CASCADE,
  title TEXT, object_key TEXT, content_hash TEXT NOT NULL, status TEXT NOT NULL, error TEXT,
  UNIQUE (collection_id, content_hash)
);
CREATE TABLE chunks (
  id BIGSERIAL PRIMARY KEY, document_id UUID REFERENCES documents ON DELETE CASCADE,
  ordinal INT NOT NULL, section TEXT, page INT, content TEXT NOT NULL, token_count INT,
  embedding vector(768), embedding_model TEXT NOT NULL,
  tsv tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED
);
CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX ON chunks USING gin (tsv);
\`\`\`

Decisions: \`content_hash\` makes re-uploads idempotent; \`embedding_model\` lets you run two models side by side during a migration; the dimension must match your embedding model exactly.`,
    },
    {
      title: "Build the ingestion pipeline",
      detail: `Upload handler: store the file in MinIO, insert a \`documents\` row (\`queued\`), enqueue a BullMQ job with the document id. The worker then:

1. **Parse** — Markdown with \`remark\`, HTML with \`cheerio\` (strip nav/footers), PDF with \`pdfjs-dist\` (keep page numbers).
2. **Clean** — normalise whitespace, drop boilerplate, keep headings.
3. **Chunk** — split on headings first, then by paragraphs up to ~500 tokens with ~75 tokens of overlap. Prefix each chunk with its section path (\`Guide > Install > Linux\`) — this improves retrieval a lot.
4. **Embed** in batches of 32, with retries.
5. **Upsert** inside one transaction: delete old chunks for the document, insert new ones, set \`ready\`.

> [!WARNING]
> Chunk size is the most impactful setting in RAG. Too small loses context; too large dilutes similarity and wastes prompt space. Do not guess — measure it in the evaluation step.`,
    },
    {
      title: "Implement hybrid retrieval with access control",
      detail: `Run vector and keyword search in one SQL statement, restricted to collections the user can read, and fuse ranks with RRF (\`score = Σ 1 / (60 + rank)\`):

\`\`\`sql
WITH allowed AS (
  SELECT id FROM collections WHERE owner_id = $1
  UNION SELECT collection_id FROM collection_members WHERE user_id = $1
),
vec AS (
  SELECT c.id, row_number() OVER (ORDER BY c.embedding <=> $2) AS r
  FROM chunks c JOIN documents d ON d.id = c.document_id
  WHERE d.collection_id IN (SELECT id FROM allowed) AND c.embedding_model = $4
  ORDER BY c.embedding <=> $2 LIMIT 40
),
kw AS (
  SELECT c.id, row_number() OVER (ORDER BY ts_rank(c.tsv, q) DESC) AS r
  FROM chunks c JOIN documents d ON d.id = c.document_id, websearch_to_tsquery('english', $3) q
  WHERE d.collection_id IN (SELECT id FROM allowed) AND c.tsv @@ q
  ORDER BY ts_rank(c.tsv, q) DESC LIMIT 40
)
SELECT id, SUM(1.0 / (60 + r)) AS score
FROM (SELECT * FROM vec UNION ALL SELECT * FROM kw) s
GROUP BY id ORDER BY score DESC LIMIT 8;
\`\`\`

Filtering **inside** the query matters: filtering after retrieval both leaks information through timing and can return zero results when the top 40 all belong to other users. Use \`SET hnsw.ef_search\` higher if recall drops with filters.`,
    },
    {
      title: "Write the grounded prompt and stream the answer",
      detail: `Assemble the context with numbered sources and strict instructions:

\`\`\`text
You answer questions using ONLY the sources below.
Cite sources inline like [1] or [2][3]. If the sources do not contain the answer,
reply exactly: "I couldn't find this in your documents."

[1] (Install Guide > Linux) ...chunk text...
[2] (FAQ > Proxies) ...chunk text...

Question: How do I install behind a proxy?
\`\`\`

Stream from a Next.js route handler with a \`ReadableStream\`. Send citation metadata first (as a JSON line), then tokens:

\`\`\`ts
export async function POST(req: Request) {
  const { question, conversationId } = await req.json();
  const sources = await retrieve(user.id, await rewrite(question, conversationId));
  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      controller.enqueue(enc.encode(JSON.stringify({ type: "sources", sources }) + "\\n"));
      for await (const token of llm.stream(buildPrompt(question, sources), { temperature: 0.1 })) {
        controller.enqueue(enc.encode(JSON.stringify({ type: "token", token }) + "\\n"));
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson" } });
}
\`\`\`

If the best fused score is below a threshold, skip the LLM call entirely and return the "couldn't find" message — cheaper and more honest.`,
    },
    {
      title: "Handle follow-up questions with query rewriting",
      detail: `"What about on Windows?" retrieves nothing useful on its own. Before retrieval, ask the LLM to rewrite the latest question into a standalone query using the last few turns:

- Input: the last 4 messages + new question. Output: one standalone question, no answer.
- Use the rewritten query for retrieval, but show the user's original question in the UI.
- Log both so you can debug bad retrievals.

Keep conversation history in Postgres (\`conversations\`, \`messages\` with the cited chunk ids), so you can show exactly which sources supported each past answer.`,
    },
    {
      title: "Build the chat UI with clickable citations",
      detail: `A React client component reads the NDJSON stream with \`response.body.getReader()\`, appends tokens to the last assistant message, and renders \`[n]\` markers as buttons.

- Clicking a citation opens a side panel with the chunk text, document title, section and page, with a link to the original file (presigned MinIO URL).
- Show ingestion status per document with polling or Server-Sent Events.
- Add a stop button that aborts the fetch with an \`AbortController\`; the route handler should stop generating when the request is aborted (\`req.signal\`).
- Render the answer as Markdown, but sanitise it — the model output is untrusted input.`,
    },
    {
      title: "Build the evaluation harness",
      detail: `Create a golden set of 30–50 questions per test collection, each with the ids of chunks (or documents) that contain the answer and a reference answer. Then measure:

| Metric | What it tells you |
|---|---|
| recall@k | Did the right chunk appear in the top k? (retrieval quality) |
| MRR | How high was the first correct chunk ranked? |
| Faithfulness | Is every claim in the answer supported by the cited chunks? (LLM-as-judge with the local model, spot-checked by you) |
| Correctness | Does the answer match the reference? |
| Refusal accuracy | Does it say "couldn't find" for unanswerable questions? |

Store each run (\`eval_runs\`, \`eval_results\`) with its configuration (chunk size, overlap, k, model, hybrid on/off) and show a comparison table. Change one variable at a time — e.g. vector-only vs hybrid — and record the result.`,
    },
    {
      title: "Package, secure and document",
      detail: `- Dockerise the Next.js app (standalone output) and the worker; a single \`docker compose up\` runs everything.
- Rate limit the chat endpoint per user (Redis) — local LLMs are slow and easy to overload.
- Defend against **prompt injection** in documents: sources are data, the system prompt says so, and the model has no tools that can act on instructions found in documents.
- Log per request: retrieval latency, LLM latency, tokens in/out, top scores, chunk ids.
- Write a README section "How to change the embedding model" covering the versioned re-index process.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
rag-application/
├── app/
│   ├── (chat)/page.tsx              # chat UI
│   ├── collections/[id]/page.tsx    # upload + document status
│   ├── eval/page.tsx                # evaluation runs
│   └── api/
│       ├── chat/route.ts            # streaming answers (NDJSON)
│       └── upload/route.ts          # store in MinIO + enqueue
├── lib/
│   ├── ai/ (embedder.ts, llm.ts, ollama.ts, stub.ts, prompt.ts)
│   ├── ingest/ (parse.ts, chunk.ts, pipeline.ts)
│   ├── retrieval/ (hybrid.ts, rewrite.ts)
│   └── db/ (schema.ts, client.ts)
├── worker/index.ts                  # BullMQ ingestion worker
├── eval/ (golden.json, run.ts)
├── drizzle/                         # migrations
└── docker-compose.yml               # postgres+pgvector, redis, minio, ollama
\`\`\`

### Commands

\`\`\`bash
npx create-next-app@latest rag-application --ts --app --eslint
cd rag-application
npm install drizzle-orm postgres bullmq ioredis @aws-sdk/client-s3 @aws-sdk/s3-request-presigner remark cheerio pdfjs-dist zod
npm install -D drizzle-kit vitest @playwright/test
docker compose up -d && npm run db:migrate
npm run worker & npm run dev
npm run eval -- --config configs/hybrid-500.json
\`\`\`

### Libraries

- **pgvector** — vectors live next to your relational data, so permissions and joins are plain SQL; no separate vector database to run.
- **Ollama** — local LLM and embedding server with a simple HTTP API; free and offline.
- **BullMQ** — reliable background jobs with retries for ingestion.
- **Drizzle** — typed SQL with migrations, and easy raw SQL for the hybrid query.
- **remark / cheerio / pdfjs-dist** — parsing Markdown, HTML and PDF.

> [!INFO]
> No API keys needed. Set \`LLM_PROVIDER=stub\` to run tests and CI without Ollama.`,
  acceptanceCriteria: [
    "Uploading the same file twice to a collection does not create duplicate chunks",
    "A 50-page PDF ingests in the background while the UI shows its status, and a broken file ends as `failed` with an error message",
    "Answers stream token by token and every factual sentence carries at least one citation that opens the correct chunk",
    "Questions not covered by the documents return \"I couldn't find this in your documents.\"",
    "A user can never receive chunks from a collection they do not own or belong to (verified by an automated test)",
    "Follow-up questions (\"what about Windows?\") retrieve relevant chunks thanks to query rewriting",
    "Hybrid retrieval achieves higher recall@5 than vector-only on the golden set, with both results recorded",
    "The whole stack starts with `docker compose up` and works without internet after models are pulled",
  ],
  testing: [
    "Unit tests: chunker (heading boundaries, overlap, token limits), RRF fusion, prompt builder, citation parser",
    "Integration tests (Testcontainers pgvector image) for the hybrid query including access-control filtering",
    "Pipeline test with the stub embedder: ingest a fixture document, assert chunk count, metadata and status transitions",
    "Route handler test: NDJSON stream emits a `sources` line first, then tokens; abort stops generation",
    "Evaluation harness run in CI with the stub LLM (retrieval metrics only) and fails if recall@5 drops below a threshold",
    "Playwright E2E: upload Markdown → wait for ready → ask question → click citation → panel shows source",
  ],
  architecture: `### Pipelines

\`\`\`text
INGESTION
 upload ─▶ MinIO (original) ─▶ documents(status=queued) ─▶ BullMQ job
   worker: parse ─▶ clean ─▶ chunk(+section path) ─▶ embed (Ollama) ─▶ upsert chunks (pgvector + tsvector)

QUERY
 question ─▶ rewrite (LLM, uses history) ─▶ embed
          ─▶ Postgres: [vector top 40] ∪ [full-text top 40] filtered by ACL ─▶ RRF ─▶ top 8
          ─▶ score < threshold? ─▶ "couldn't find"
          ─▶ prompt with numbered sources ─▶ LLM stream ─▶ NDJSON ─▶ chat UI (citations)
\`\`\`

### Modules

| Module | Responsibility |
|---|---|
| \`lib/ingest\` | Parsing, chunking, embedding batches, idempotent upsert |
| \`lib/retrieval\` | Query rewriting, hybrid SQL, fusion, thresholds |
| \`lib/ai\` | Provider interfaces + Ollama and stub implementations, prompts |
| \`app/api/chat\` | Auth, rate limit, retrieval, streaming response |
| \`eval\` | Golden set, metrics, run storage and comparison |

### Data model

\`collections\` 1─n \`documents\` 1─n \`chunks(embedding vector(768), tsv tsvector)\`; \`collection_members\` for sharing; \`conversations\` 1─n \`messages(cited_chunk_ids bigint[])\`; \`eval_runs\` 1─n \`eval_results\`.`,
  challenges: [
    "Add a cross-encoder re-ranker (e.g. a local bge-reranker via a small Python FastAPI service) and measure the MRR change",
    "Implement semantic chunking (split where embedding similarity between sentences drops) and compare with heading-based chunking",
    "Add multi-query retrieval or HyDE and evaluate whether it improves recall on hard questions",
    "Support incremental re-sync of a folder or Git repository of Markdown docs, embedding only changed files",
    "Add an agentic mode with tools (search, open document, list sections) and a step limit",
    "Quantise or reduce embeddings (halfvec, Matryoshka dimensions) and measure storage vs recall",
  ],
  estimatedHours: 60,
};

export default ragApplication;
