import type { Module } from "@/types/content";
import renderingLifecycle from "./10-rendering-lifecycle-and-reconciliation";
import fiberScheduling from "./11-fiber-scheduling-batching";
import strictModeErrorBoundaries from "./12-strict-mode-and-error-boundaries";
import suspenseLazy from "./13-suspense-and-lazy-loading";
import advancedPatterns from "./14-advanced-component-patterns";
import clientState from "./15-client-state-management";
import dataFetchingAuth from "./16-data-fetching-and-authentication";
import performance from "./17-performance-and-memoization";
import testing from "./18-testing-react-applications";
import architecture from "./19-architecture-and-production";

// Part B: curriculum items 21–47 (internals, patterns, state, data, performance, testing, production).
const modules: Module[] = [
  renderingLifecycle,
  fiberScheduling,
  strictModeErrorBoundaries,
  suspenseLazy,
  advancedPatterns,
  clientState,
  dataFetchingAuth,
  performance,
  testing,
  architecture,
];
export default modules;
