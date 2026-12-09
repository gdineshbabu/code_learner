import type { Course } from "@/types/content";
import aiFoundations from "./modules/01-ai-foundations";
import llmsAndTokens from "./modules/02-llms-and-tokens";
import embeddingsAndTransformers from "./modules/03-embeddings-and-transformers";
import generationControl from "./modules/04-generation-control";
import promptEngineering from "./modules/05-prompt-engineering";
import llmApis from "./modules/06-llm-apis";
import toolCalling from "./modules/07-tool-calling";
import rag from "./modules/08-retrieval-augmented-generation";
import agents from "./modules/09-agents";
import production from "./modules/10-production-llm-systems";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "generative-ai",
  title: "Generative AI and LLM Engineering",
  shortTitle: "Gen AI",
  icon: "brain",
  category: "ai",
  tagline: "How LLMs work and how to build reliable applications with them.",
  description: "Large language models generate text one token at a time from learned probability distributions. This course explains the mechanics (tokens, embeddings, attention, sampling) and the engineering needed to build dependable LLM applications: prompting, tool calling, RAG, agents, evaluation and guardrails.",
  prerequisites: ["javascript"],
  objectives: [
      "Explain tokens, embeddings, transformers and attention",
      "Control generation with temperature, top-p and structured outputs",
      "Design prompts and system messages deliberately",
      "Implement tool calling, streaming and RAG pipelines",
      "Build agentic workflows with memory",
      "Evaluate quality and add guardrails against hallucination and misuse"
  ],
  introduction: "Interactive visualisations show tokenisation, embedding similarity, attention and sampling. All examples run locally with simulated models: no API key is required.",
  applications: ["Chat assistants and copilots","Semantic search and Q&A","Document processing","Agents that automate workflows"],
  modules: [
    aiFoundations,
    llmsAndTokens,
    embeddingsAndTransformers,
    generationControl,
    promptEngineering,
    llmApis,
    toolCalling,
    rag,
    agents,
    production,
  ],
  projects: ["ai-knowledge-assistant","rag-application"],
  references: [{"label":"Attention Is All You Need","url":"https://arxiv.org/abs/1706.03762"},{"label":"Anthropic Documentation","url":"https://docs.anthropic.com/"},{"label":"OpenAI Platform Docs","url":"https://platform.openai.com/docs"}],
};

export default course;
