import type { Module } from "@/types/content";
import introduction from "./01-introduction";
import fundamentals from "./02-fundamentals";
import controlFlow from "./03-control-flow";
import functions from "./04-functions";
import scopeAndExecution from "./05-scope-and-execution";

/** Modules 1–5. */
const modules: Module[] = [introduction, fundamentals, controlFlow, functions, scopeAndExecution];
export default modules;
