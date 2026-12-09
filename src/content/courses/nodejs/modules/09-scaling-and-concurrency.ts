import type { Module } from "@/types/content";
import workerThreads from "../lessons/scaling-and-concurrency/worker-threads";
import childProcesses from "../lessons/scaling-and-concurrency/child-processes";
import clustering from "../lessons/scaling-and-concurrency/clustering";

const scalingAndConcurrency: Module = {
  slug: "scaling-and-concurrency",
  title: "Scaling Beyond One Thread: Worker Threads, Child Processes and Clustering",
  level: "advanced",
  introduction: `A single Node process runs your JavaScript on one thread. That is a strength for I/O-heavy services and a limit for everything else. This module covers the three ways to go beyond it: **worker threads** run CPU-heavy JavaScript in parallel inside one process, **child processes** run other programs (or isolated Node scripts) with their own memory, and **clustering** runs several copies of a whole server across all cores. For each one you will learn the mechanism, the production pitfalls, and how it compares with simply running more container replicas.`,
  objectives: [
    "Offload CPU-bound JavaScript to a worker-thread pool without blocking the event loop",
    "Run external programs safely with spawn/execFile, avoiding shell injection and zombie processes",
    "Scale an HTTP server across cores with node:cluster, including crash restarts and rolling reloads",
    "Choose between worker threads, child processes, clustering and container replicas for a given problem",
  ],
  lessons: [workerThreads, childProcesses, clustering],
  quiz: [
    {
      id: "m-sc-choose",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "An API endpoint generates a large PDF by laying out text in pure JavaScript (about 800 ms of CPU per request). Other endpoints become slow while it runs. What is the most targeted fix?",
      options: [
        "Run the PDF generation in a worker-thread pool",
        "Run the server with node:cluster only",
        "Increase UV_THREADPOOL_SIZE",
        "Use exec() to run the generator through a shell",
      ],
      answer: 0,
      explanation: "The problem is CPU-bound JavaScript blocking one event loop. A worker pool keeps the event loop free. Clustering adds capacity but every worker would still be blocked while generating a PDF.",
      optionNotes: [null, "Helps throughput but each worker still blocks for 800 ms per PDF.", "The libuv pool runs native fs/crypto/zlib work, not your JavaScript.", "A shell adds injection risk and process start-up cost without solving anything."],
    },
    {
      id: "m-sc-isolation",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which mechanisms give each unit its **own memory space as a separate OS process**? (Select all that apply)",
      options: ["Worker threads", "child_process.fork()", "node:cluster workers", "child_process.spawn() of another program"],
      answers: [1, 2, 3],
      explanation: "Worker threads are threads inside one process (separate V8 heaps, shared process). fork, cluster workers (built on fork) and spawned programs are separate processes.",
    },
    {
      id: "m-sc-injection",
      format: "boolean",
      category: "bug",
      difficulty: "easy",
      prompt: "`execFile(\"git\", [\"log\", userInput])` is vulnerable to the same shell injection as `exec(\"git log \" + userInput)`.",
      answer: false,
      explanation: "execFile does not use a shell; the input is a single argument. It should still be validated (option injection), but shell metacharacters have no effect.",
    },
    {
      id: "m-sc-state",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "After enabling clustering, a Socket.IO chat with long-polling fallback shows frequent `400 Session ID unknown` errors. What is needed?",
      options: [
        "More worker threads",
        "Sticky sessions so a client's requests reach the same worker, plus a Redis adapter to broadcast across workers",
        "SCHED_NONE scheduling",
        "A larger maxBuffer",
      ],
      answer: 1,
      explanation: "Long-polling sends several HTTP requests per session; with round-robin they land on different workers that do not know the session. Sticky routing fixes the session; the adapter makes broadcasts reach clients connected to other workers.",
    },
    {
      id: "m-sc-transfer",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: {
        language: "javascript",
        code: `const buf = new ArrayBuffer(16);
structuredClone(buf, { transfer: [buf] });
console.log(buf.byteLength);`,
      },
      options: ["16", "0", "undefined", "It throws"],
      answer: 1,
      explanation: "Transferring detaches the original ArrayBuffer, so its byteLength becomes 0. worker.postMessage(buf, [buf]) behaves the same way.",
    },
  ],
  assignment: {
    title: "Thumbnail service that stays responsive under load",
    brief: "Build an HTTP service that accepts image-processing jobs and keeps answering health checks within 50 ms under load. CPU-heavy JavaScript runs in a worker pool, an external tool is invoked safely through child_process, and the service can run clustered with zero-downtime reloads.",
    requirements: [
      "POST /jobs accepts a JSON job; a pure-JS step (e.g. computing a perceptual hash of raw pixel data) runs in a worker-thread pool sized to `availableParallelism() - 1` with a bounded queue (503 when full)",
      "Large pixel buffers are transferred to workers via transferList, not cloned",
      "An external command (such as ImageMagick `magick` or `ffmpeg`) is run with spawn/execFile and an argument array, with a timeout, an AbortSignal tied to the request, and full stderr capture on failure",
      "File names from users are validated against an allow-list pattern and passed after `--`",
      "A cluster entry point forks workers, restarts crashed workers with exponential backoff and a crash-loop limit, and performs a rolling restart on SIGUSR2",
      "Shared state (job status) lives in a store accessible from every cluster worker (Redis, a database, or a file-based store for the exercise)",
    ],
    acceptanceCriteria: [
      "While 20 jobs are processing, GET /health responds in under 50 ms (measure with autocannon or a script)",
      "Submitting a file name like `a.png; rm -rf /` is rejected with 400 and never reaches a shell",
      "Killing a cluster worker with SIGKILL results in a replacement within a few seconds and no failed health checks",
      "A rolling restart under load completes with zero failed requests",
      "Job status can be queried from any worker",
    ],
    stretchGoals: [
      "Compare throughput of 1 process vs cluster vs worker pool and document the results",
      "Package as a container and replace node:cluster with Kubernetes replicas; explain the trade-offs",
    ],
  },
  summary: [
    "Worker threads give parallel JavaScript inside one process; communicate by cloning, transferring or sharing memory.",
    "Child processes run other programs or isolated Node scripts; use argument arrays, never shell strings with user input.",
    "node:cluster shares one port across N processes; workers must be stateless and restarted with backoff.",
    "Pick the tool by the problem: CPU-bound task → worker pool; external program or fault isolation → child process; whole-server throughput → cluster or more replicas.",
  ],
};

export default scalingAndConcurrency;
