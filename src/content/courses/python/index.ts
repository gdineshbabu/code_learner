import type { Course } from "@/types/content";
import gettingStarted from "./modules/01-getting-started";
import coreDataTypes from "./modules/02-core-data-types";
import controlFlowAndFunctions from "./modules/03-control-flow-and-functions";
import iteratorsAndErrors from "./modules/04-iterators-and-errors";
import objectOrientedPython from "./modules/05-object-oriented-python";
import modulesAndPackages from "./modules/06-modules-and-packages";
import typeHints from "./modules/07-type-hints";
import filesAndStandardLibrary from "./modules/08-files-and-standard-library";
import concurrencyAndAsync from "./modules/09-concurrency-and-async";
import testingWithPytest from "./modules/10-testing-with-pytest";
import webBackendsWithFastapi from "./modules/11-web-backends-with-fastapi";
import pythonForDataAndAi from "./modules/12-python-for-data-and-ai";

// Modules are imported in order. Each module lives in ./modules/NN-<slug>.ts
// and default-exports a `Module`.

const course: Course = {
  slug: "python",
  title: "Python Programming",
  shortTitle: "Python",
  icon: "code",
  category: "languages",
  tagline: "Python fundamentals through idiomatic, typed, production-quality code.",
  description: "Python is a readable, general-purpose language used for automation, web backends, data science and AI. This course teaches the language thoroughly and idiomatically.",
  prerequisites: [],
  objectives: [
      "Use Python's core types, control flow and functions",
      "Write idiomatic code with comprehensions, generators and context managers",
      "Model data with classes and dataclasses",
      "Handle errors, files and modules",
      "Add type hints and test with pytest",
      "Use async I/O and the standard library effectively"
  ],
  introduction: "Python cannot run in this offline sandbox, so every example shows its exact output and exercises are self-checked against explicit criteria and a reference solution.",
  applications: ["Automation and scripting","Web backends (FastAPI, Django)","Data analysis and ML","AI application glue code"],
  modules: [
    gettingStarted,
    coreDataTypes,
    controlFlowAndFunctions,
    iteratorsAndErrors,
    objectOrientedPython,
    modulesAndPackages,
    typeHints,
    filesAndStandardLibrary,
    concurrencyAndAsync,
    testingWithPytest,
    webBackendsWithFastapi,
    pythonForDataAndAi,
  ],
  projects: ["rag-application"],
  references: [{"label":"The Python Tutorial","url":"https://docs.python.org/3/tutorial/"}],
};

export default course;
