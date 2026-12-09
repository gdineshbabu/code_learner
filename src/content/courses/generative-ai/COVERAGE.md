# Generative AI and LLM Engineering: Curriculum Coverage

10 modules, 25 lessons. Every bullet from the course curriculum maps to at least one lesson.

| Curriculum bullet | Module | Lesson | Subtopic(s) | Status |
|---|---|---|---|---|
| AI fundamentals | 01 ai-foundations | ai-and-machine-learning | Rules vs learned models; Types of learning | ✅ |
| Machine learning fundamentals | 01 ai-foundations | ai-and-machine-learning | Features, labels, parameters and hyperparameters; Loss functions and gradient descent; Train, validation and test sets; overfitting | ✅ |
| Deep learning basics | 01 ai-foundations | training-deep-networks | Softmax and cross-entropy; Backpropagation and the chain rule; Learning rate, batches and epochs; Why depth works now | ✅ |
| Neural networks | 01 ai-foundations | neural-networks | The perceptron; Activation functions; Layers as matrix multiplication; Depth, width and learned features | ✅ |
| Large Language Models | 02 llms-and-tokens | large-language-models | Next-token prediction and the autoregressive loop; From base model to assistant (SFT, preference tuning); Capabilities; Limits | ✅ |
| Tokens | 02 llms-and-tokens | tokens-and-tokenization | Tokens are not words: counting, costs and languages; Numbers, code and other quirks | ✅ |
| Tokenization | 02 llms-and-tokens | tokens-and-tokenization | Why subwords (BPE merges trained on a tiny corpus); Byte-level BPE and special tokens (viz: ai-tokenizer) | ✅ |
| Embeddings | 03 embeddings-and-transformers | embeddings | Vector space semantics; Dot product, cosine, Euclidean; Normalisation; Nearest-neighbour search; Token vs sentence embeddings; Dimensionality and bias (viz: ai-embeddings) | ✅ |
| Transformers | 03 embeddings-and-transformers | transformer-architecture | Positional information; Multi-head self-attention; Feed-forward network; Residuals and layer norm; Decoder-only next-token prediction; KV cache; Encoder/decoder variants | ✅ |
| Attention mechanism | 03 embeddings-and-transformers | attention-mechanism | Queries, keys and values; Row-wise softmax; Why divide by √d_k; Causal mask; Quadratic cost (viz: ai-attention) | ✅ |
| Context windows | 04 generation-control | context-windows | Input and output share one window; Estimating tokens; Truncation strategies; Lost in the middle; Cost and latency; Prompt caching | ✅ |
| Temperature | 04 generation-control | sampling-temperature-top-p | Logits and softmax; Temperature (viz: ai-sampling) | ✅ |
| Top-p | 04 generation-control | sampling-temperature-top-p | Greedy, top-k and top-p (nucleus) sampling; Seeds and PRNGs; Penalties; Reproducibility limits | ✅ |
| Prompt engineering | 05 prompt-engineering | prompt-engineering-techniques | Clear instructions; Zero-shot vs few-shot; Delimiters and XML tags; Step-by-step reasoning; Output format; Iterating with test cases | ✅ |
| System and user messages | 05 prompt-engineering | system-and-user-messages | What belongs in the system prompt; Stateless APIs and history; Alternation rules; Prefilling; Prompt caching | ✅ |
| Function calling | 07 tool-calling | function-calling | Function calling vs tool calling; Anatomy of a tool definition; tool_choice; Validate arguments | ✅ |
| Tool calling | 07 tool-calling | tool-calling-loop | Stopping conditions; Parallel tool calls; Errors as results; Client tools, server tools and MCP; Security | ✅ |
| Structured outputs | 06 llm-apis | structured-outputs | JSON mode vs schema-constrained outputs; Schema design; Provider request shapes; Validate anyway; Structured outputs and tool calling | ✅ |
| Streaming responses | 06 llm-apis | streaming-responses | Time to first token; SSE wire format; Anthropic streaming events; OpenAI streaming; Cancellation and errors | ✅ |
| LLM APIs | 06 llm-apis | llm-api-fundamentals | Anthropic Messages API shape; Authentication; Rate limits, retries, backoff; Usage, cost and model selection | ✅ |
| OpenAI API concepts | 06 llm-apis | llm-api-fundamentals | OpenAI API concepts: Responses and Chat Completions (also streaming-responses, structured-outputs, function-calling) | ✅ |
| RAG | 08 retrieval-augmented-generation | retrieval-and-reranking | The pipeline stage by stage; Grounded prompts and citations (viz: ai-rag-pipeline) | ✅ |
| Vector databases | 08 retrieval-augmented-generation | semantic-search-and-vector-databases | What a vector database stores and does; ANN indexes (HNSW, IVF, PQ); Metadata filtering | ✅ |
| Semantic search | 08 retrieval-augmented-generation | semantic-search-and-vector-databases | Lexical search (TF-IDF, BM25); Semantic search with embeddings; Hybrid search and RRF | ✅ |
| Chunking | 08 retrieval-augmented-generation | chunking-strategies | Fixed-size with overlap; Recursive and sentence-aware; Structure-aware and metadata; Choosing size; Parent-document retrieval | ✅ |
| Retrieval | 08 retrieval-augmented-generation | retrieval-and-reranking | Query rewriting and expansion; MMR; Recall@k and MRR | ✅ |
| Reranking | 08 retrieval-augmented-generation | retrieval-and-reranking | Bi-encoders vs cross-encoders (rerankers) | ✅ |
| Agentic workflows | 09 agents | agentic-workflows | Workflows vs agents; Prompt chaining with gates; Routing; Parallelisation; Orchestrator-workers; Evaluator-optimizer; When not to build agents | ✅ |
| AI agents | 09 agents | ai-agents-and-memory | Anatomy of an agent; ReAct; Stopping conditions and error recovery; Human-in-the-loop and multi-agent; Failure modes | ✅ |
| Memory | 09 agents | ai-agents-and-memory | Types of memory; Summarising memory within a context budget | ✅ |
| Evaluation | 10 production-llm-systems | evaluation | Golden datasets; Exact/normalised match; Precision, recall, F1; Recall@k and MRR; LLM-as-judge; Regression testing and A/B | ✅ |
| Hallucinations | 10 production-llm-systems | hallucinations-and-guardrails | Why models hallucinate; Mitigation: grounding, citations, abstention, verification | ✅ |
| Guardrails | 10 production-llm-systems | hallucinations-and-guardrails | PII redaction; Prompt injection (direct and indirect); Output validation and moderation | ✅ |
| AI application architecture | 10 production-llm-systems | ai-application-architecture | Gateway and orchestration; Caching; Routing, fallbacks, circuit breakers; Rate limiting; Observability; Cost and latency; Security and privacy | ✅ |
| Interactive tokenization, embedding and RAG visualizations | 02 / 03 / 08 | tokens-and-tokenization, embeddings, semantic-search-and-vector-databases, retrieval-and-reranking | ai-tokenizer, ai-embeddings, ai-rag-pipeline (plus ai-attention and ai-sampling) | ✅ |
