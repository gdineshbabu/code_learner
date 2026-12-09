import type { Module } from "@/types/content";
import foundations from "./01-foundations";
import componentsAndProps from "./02-components-and-props";
import stateAndEvents from "./03-state-and-events";
import conditionalAndLists from "./04-conditional-and-lists";
import forms from "./05-forms";
import compositionAndContext from "./06-composition-and-context";
import stateHooks from "./07-state-hooks";
import effectsAndRefs from "./08-effects-and-refs";
import memoAndCustomHooks from "./09-memoization-and-custom-hooks";

// Part A: curriculum items 1–20 (fundamentals through custom hooks).
const modules: Module[] = [
  foundations,
  componentsAndProps,
  stateAndEvents,
  conditionalAndLists,
  forms,
  compositionAndContext,
  stateHooks,
  effectsAndRefs,
  memoAndCustomHooks,
];
export default modules;
