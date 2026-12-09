import type { Module } from "@/types/content";
import stacks from "../lessons/stacks-queues-and-deques/stacks";
import queuesAndDeques from "../lessons/stacks-queues-and-deques/queues-and-deques";

const stacksQueuesAndDeques: Module = {
  slug: "stacks-queues-and-deques",
  title: "Stacks, Queues and Deques",
  level: "intermediate",
  introduction: `Stacks (LIFO), queues (FIFO) and deques (both ends) are restricted collections: by limiting *where* you can add and remove, they make certain orders cheap and obvious. This module implements each one properly (including ring buffers, because \`Array.prototype.shift\` is O(n)), and teaches the monotonic stack and monotonic deque patterns that solve "next greater" and sliding-window extreme problems in linear time.`,
  objectives: [
    "Choose between stack, queue and deque based on the required order",
    "Implement O(1) queues and deques with ring buffers",
    "Use stacks for matching, parsing and undo",
    "Apply monotonic stacks and deques to next-greater and sliding-window problems",
  ],
  lessons: [stacks, queuesAndDeques],
  quiz: [
    {
      id: "m05-q1",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A print server must process jobs in the order they were submitted. Which structure fits?",
      options: ["Stack", "Queue", "Min-heap", "Set"],
      answer: 1,
      explanation: "Arrival order means FIFO: a queue.",
    },
    {
      id: "m05-q2",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What is the amortized cost per element of the monotonic stack algorithm for 'next greater element'?",
      options: ["O(1)", "O(log n)", "O(n)", "O(k)"],
      answer: 0,
      explanation: "Each element is pushed once and popped at most once, so n elements cost O(n) total, O(1) amortized each.",
    },
    {
      id: "m05-q3",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "A deque can be used both as a stack and as a queue.",
      answer: true,
      explanation: "Pushing and popping at the same end gives LIFO; pushing at one end and popping at the other gives FIFO.",
    },
    {
      id: "m05-q4",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What does this print?",
      code: { language: "javascript", code: `const q = [1, 2, 3];\nlet head = 0;\nq.push(4);\nhead++;\nhead++;\nq.push(5);\nconsole.log(q.slice(head));` },
      options: ["[ 1, 2, 3, 4, 5 ]", "[ 3, 4, 5 ]", "[ 4, 5 ]", "[ 2, 3, 4, 5 ]"],
      answer: 1,
      explanation: "Two dequeues move the head past 1 and 2; the live queue is everything from index 2 onward: 3, 4, 5.",
    },
    {
      id: "m05-q5",
      format: "multiple",
      category: "concept",
      difficulty: "hard",
      prompt: "Which problems are naturally solved with a stack? (Select all that apply)",
      options: ["Checking balanced HTML tags", "Breadth-first search", "Evaluating postfix expressions", "Iterative depth-first search", "Round-robin scheduling"],
      answers: [0, 2, 3],
      optionNotes: [null, "BFS needs FIFO order: a queue.", null, null, "Round-robin is a queue."],
      explanation: "Nesting, postfix evaluation and DFS all need the most recent item first.",
    },
  ],
  assignment: {
    title: "Job processor with bounded queues",
    brief: "Build an in-process job processor: producers enqueue jobs into a bounded ring-buffer queue, a worker drains it, a stack-based undo log records state changes, and a dashboard reports the maximum queue length over the last N seconds using a monotonic deque.",
    requirements: [
      "`BoundedQueue` with configurable overflow policy: 'reject', 'drop-oldest' or 'grow'",
      "Worker processes jobs FIFO with a configurable concurrency of 1",
      "An undo log (stack) can revert the last K configuration changes",
      "A sliding-window maximum of queue length, sampled every tick, using a monotonic deque",
    ],
    acceptanceCriteria: [
      "No use of `shift`/`unshift` anywhere in the queue implementations",
      "Tests cover each overflow policy at the capacity boundary and wrap-around",
      "The sliding-window maximum matches a brute-force implementation on random input",
    ],
    stretchGoals: ["Add priorities with separate queues per priority level and starvation protection"],
  },
  summary: [
    "Stacks are LIFO (push/pop at the end of an array); queues are FIFO; deques support both ends.",
    "Ring buffers give O(1) queues and deques without moving elements.",
    "Monotonic stacks answer next-greater/smaller in O(n); monotonic deques give sliding-window extremes in O(n).",
    "Bounded queues need an explicit overflow (backpressure) policy.",
  ],
};

export default stacksQueuesAndDeques;
