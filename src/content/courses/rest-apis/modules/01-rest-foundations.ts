import type { Module } from "@/types/content";
import restConstraints from "../lessons/rest-foundations/rest-constraints";
import resourceModelling from "../lessons/rest-foundations/resource-modelling";
import representationDesign from "../lessons/rest-foundations/representation-design";

const mod: Module = {
  slug: "rest-foundations",
  title: "REST Foundations and Resource Design",
  level: "beginner",
  introduction: "Before choosing status codes or caching headers you need a model of what your API exposes. This module explains REST as Fielding defined it (six architectural constraints and the Richardson Maturity Model), then turns that theory into practice: identifying resources and designing URIs, modelling actions that are not CRUD, and shaping JSON representations with safe types for ids, money and dates and explicit response DTOs.",
  objectives: [
    "Explain the REST constraints and the production properties they provide",
    "Grade an API on the Richardson Maturity Model and add useful hypermedia links",
    "Design resource models and consistent URI templates, including sub-resources and non-CRUD actions",
    "Design JSON representations that are precise, consistent and decoupled from storage",
  ],
  lessons: [restConstraints, resourceModelling, representationDesign],
  quiz: [
    {
      id: "m1-stateless-scale",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Your API runs on 6 pods behind a load balancer. Users randomly lose their multi-step checkout progress. What is the REST-aligned fix?",
      options: [
        "Enable sticky sessions on the load balancer",
        "Persist the checkout as a resource (`/checkouts/{id}`) and update it with PATCH",
        "Run a single pod",
        "Store progress in a global variable",
      ],
      answer: 1,
      optionNotes: ["Sticky sessions hide the problem and still lose state when a pod dies.", null, "Removes scalability and availability.", "Process memory is exactly the problem."],
      explanation: "Workflow state belongs in resources (database) or in the request, never in a process's memory.",
    },
    {
      id: "m1-level",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "An API exposes `POST /api` for every operation with `{ \"op\": \"...\" }` in the body. Its Richardson level is…",
      options: ["0", "1", "2", "3"],
      answer: 0,
      explanation: "A single endpoint tunnelling operations is level 0 (RPC over HTTP).",
    },
    {
      id: "m1-uri",
      format: "multiple",
      category: "bug",
      difficulty: "medium",
      prompt: "Which of these URIs break the conventions taught in this module?",
      options: ["`/orders/ord_42/items`", "`/Orders/42`", "`/users/ada@example.com`", "`/fetchInvoices`", "`/me/notifications`"],
      answers: [1, 2, 3],
      optionNotes: [null, "Uppercase segment.", "Mutable, personal data as the identifier.", "Verb in the URI.", null],
      explanation: "Use lowercase plural nouns, stable opaque ids and methods as verbs. Nested lists and `/me` singletons are fine.",
    },
    {
      id: "m1-cancel",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which design best models \"refund a payment\" where the refund has an amount, a reason and its own processing status?",
      options: ["`POST /payments/{id}/refunds`", "`GET /payments/{id}/refund`", "`PATCH /payments/{id}` with `{ \"refunded\": true }`", "`POST /refundPayment`"],
      answer: 0,
      explanation: "The refund has its own data and lifecycle, so it is a resource created in a sub-collection of the payment.",
    },
    {
      id: "m1-precision",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Sending `\"totalAmount\": 4998` with `\"currency\": \"EUR\"` for €49.98 avoids floating-point rounding issues.",
      answer: true,
      explanation: "Integer minor units are exact; arithmetic stays in integers.",
    },
    {
      id: "m1-links",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "The REST sub-constraint where responses contain links describing what the client can do next is abbreviated as…",
      accepted: ["HATEOAS"],
      explanation: "Hypermedia As The Engine Of Application State.",
    },
  ],
  assignment: {
    title: "Design the resource model for a food-delivery API",
    brief: "You are the API designer for a food-delivery platform with restaurants, menus, menu items, customers, carts, orders, couriers and deliveries. Produce a written resource model that another team could implement without asking you questions.",
    requirements: [
      "List every resource with its URI template, the methods it supports and a one-line purpose",
      "Model at least three non-CRUD operations (for example: place order from cart, assign courier, cancel order) as resources",
      "Provide example JSON representations for a restaurant, an order and a delivery following the conventions in this module (string ids, money in minor units with currency, RFC 3339 timestamps, string enums)",
      "Show where hypermedia links are returned (at least for order state transitions)",
      "Explain which state is stored as resources so that every server instance stays stateless",
    ],
    acceptanceCriteria: [
      "No URI contains a verb for a CRUD operation, uppercase letters or file extensions",
      "Nesting never goes deeper than one level below a top-level collection, and each resource has one canonical URI",
      "Representations never expose internal fields such as password hashes or internal scores",
      "Order representations include links that change depending on status (e.g. `cancel` only while pending)",
    ],
    stretchGoals: [
      "Write the model as an OpenAPI 3.1 `paths` section",
      "Add an `expand` parameter design with an allowlist of expandable relations",
    ],
  },
  summary: [
    "REST is an architectural style: client-server, stateless, cacheable, uniform interface, layered system and optional code on demand.",
    "Most production APIs are Richardson level 2; add hypermedia where it removes client logic.",
    "Resources are nouns with stable URIs: plural collections, opaque ids, shallow nesting, actions as resources.",
    "Representations are a public contract: map from storage through DTOs, and choose safe types for ids, money and time.",
  ],
};

export default mod;
