# TASK: Build an Interactive Full-Stack Developer Learning Platform

## 1. Project Overview

Build a complete, highly interactive, visually immersive developer learning platform that helps me master software development technologies from absolute beginner to advanced and professional levels.

The platform should work as my personal technical university, covering:

1. JavaScript
2. TypeScript
3. HTML5
4. CSS3
5. React.js
6. Next.js
7. Node.js
8. Express.js
9. NestJS
10. REST APIs
11. GraphQL
12. PostgreSQL
13. Database Design
14. Redis
15. Git and GitHub
16. Data Structures and Algorithms
17. System Design
18. AWS Cloud
19. Docker
20. Kubernetes
21. CI/CD
22. Generative AI and LLM Integration
23. Python
24. Software Engineering Fundamentals

The architecture must support adding new technologies and courses without requiring significant structural changes.

This is not a static documentation website.

It must be an interactive learning application with:
- Complete structured courses.
- Topics and subtopics.
- Detailed explanations.
- Code examples.
- Interactive visualizations.
- Live coding playgrounds.
- Exercises and assignments.
- Knowledge-check quizzes.
- Practical projects.
- Learning progress tracking.
- Bookmarks and notes.
- Revision and practice modes.

The primary objective is to help me understand concepts deeply rather than simply memorize definitions.

---

# 2. First Step: Inspect the Existing Repository

Before writing any code, thoroughly inspect the existing repository.

Understand:

- Existing application architecture.
- Framework and versions.
- Package manager.
- Existing routes and layouts.
- UI components.
- Styling and design system.
- Existing dependencies.
- State management.
- Existing utilities and conventions.
- Current project structure.

Do not blindly replace the existing architecture.

If a project already exists:
- Preserve existing working functionality.
- Reuse appropriate components.
- Follow existing coding conventions where reasonable.
- Avoid unnecessary dependency installation.
- Avoid breaking existing routes.

If the repository is empty, initialize a clean, scalable project.

Create a `PROJECT_ANALYSIS.md` documenting the existing architecture and your implementation plan.

After analysis, proceed with implementation. Do not stop after generating a plan or asking for approval unless a genuine blocker exists.

---

# 3. Technology Stack

Use the following stack, adapting to the existing repository where appropriate.

### Frontend
- Next.js (App Router)
- React.js
- TypeScript
- Tailwind CSS
- Framer Motion / Motion
- Zustand for application state
- Lucide React for icons

### Interactive Coding
- Monaco Editor or an appropriate existing code editor.
- Sandboxed JavaScript execution.
- Console output panel.
- Code reset functionality.
- Run and validate buttons.
- Example code snippets.

### Visualization
- SVG and CSS animations.
- React Flow where useful.
- Recharts for relevant data visualizations.
- Custom interactive components.

### Local Data Storage
No backend.
No database.
No authentication server.
No external API dependency for the core learning experience.

Use:
- Static TypeScript/JSON content modules for course content.
- localStorage for preferences, bookmarks, and lightweight progress.
- IndexedDB for larger learning data if needed.
- Zustand for application state.
- A storage abstraction layer so IndexedDB/localStorage can later be replaced with API-based persistence.

Everything must work locally after installation.

---

# 4. Application Architecture

Create a modular architecture.

Suggested structure:

```text
src/
├── app/
│   ├── (platform)/
│   │   ├── page.tsx
│   │   ├── learn/
│   │   ├── courses/
│   │   ├── roadmap/
│   │   ├── practice/
│   │   ├── playground/
│   │   ├── projects/
│   │   ├── bookmarks/
│   │   └── settings/
│   └── layout.tsx
│
├── components/
│   ├── layout/
│   ├── navigation/
│   ├── dashboard/
│   ├── courses/
│   ├── lessons/
│   ├── code-editor/
│   ├── visualizations/
│   ├── quizzes/
│   ├── exercises/
│   ├── progress/
│   └── common/
│
├── features/
│   ├── learning/
│   ├── progress/
│   ├── bookmarks/
│   ├── notes/
│   ├── quizzes/
│   ├── playground/
│   └── search/
│
├── content/
│   ├── javascript/
│   ├── typescript/
│   ├── html/
│   ├── css/
│   ├── react/
│   ├── nextjs/
│   ├── nodejs/
│   ├── nestjs/
│   ├── databases/
│   ├── system-design/
│   ├── aws/
│   ├── devops/
│   └── ai/
│
├── lib/
│   ├── storage/
│   ├── code-execution/
│   ├── validation/
│   ├── search/
│   └── utilities/
│
├── store/
├── hooks/
├── types/
├── constants/
└── styles/
```

You may improve this architecture based on the existing project.

Important architectural requirements:

1. Every technology must be independently maintainable.
2. Every course must have modules.
3. Every module must have topics.
4. Every topic must have subtopics.
5. Each lesson must support rich content, examples, exercises, and quizzes.
6. Course content must be separate from presentation components.
7. Use reusable rendering components.
8. Do not hardcode entire courses inside page components.
9. All course data must be strongly typed.
10. Build a reusable course content schema.

---

# 5. Learning Experience and Curriculum Structure

Every technology must follow a consistent educational structure.

Each course should contain:

- Introduction.
- Prerequisites.
- Learning objectives.
- Beginner level.
- Intermediate level.
- Advanced level.
- Expert-level concepts.
- Practical applications.
- Interview preparation.
- Final projects.

Every module should have:

1. Module introduction.
2. Learning objectives.
3. Topics.
4. Detailed subtopics.
5. Concept explanations.
6. Visual examples.
7. Code examples.
8. Common mistakes.
9. Best practices.
10. Interactive exercises.
11. Module quiz.
12. Practical assignment.
13. Module summary.

Every topic should have the following lesson structure:

### Lesson Structure

**1. What is it?**

Explain the concept in simple language.

**2. Why do we need it?**

Explain the real-world problem it solves.

**3. How does it work?**

Explain the internal working mechanism.

**4. Syntax and structure**

Show the correct syntax.

**5. Code examples**

Provide:
- Basic example.
- Intermediate example.
- Advanced example.
- Real-world implementation.

**6. Visual explanation**

Use diagrams, animations, flowcharts, or interactive visualizations wherever appropriate.

**7. Internal working**

Explain what happens behind the scenes.

**8. Common mistakes**

Explain common developer mistakes and how to avoid them.

**9. Best practices**

Show production-ready approaches.

**10. Interview questions**

Include relevant technical interview questions.

**11. Practice tasks**

Provide exercises with different difficulty levels.

**12. Knowledge check**

Include questions to validate understanding.

**13. Summary**

Provide concise revision notes.

Do not create shallow placeholder content.

The course content should be technically accurate, detailed, and educationally useful.

---

# 6. Complete Curriculum Requirements

The following curriculum is the minimum required coverage. Expand it wherever necessary with relevant subtopics.

## COURSE 01: JavaScript – Beginner to Advanced

This must be one of the most comprehensive courses.

### Module 1: Introduction to JavaScript
- What is JavaScript?
- History of JavaScript.
- ECMAScript.
- JavaScript engines.
- Browser vs Node.js runtime.
- How JavaScript executes.
- JavaScript compilation and interpretation.
- Setting up the environment.
- Running JavaScript.

### Module 2: JavaScript Fundamentals
- Variables.
- var, let, const.
- Data types.
- Primitive vs reference types.
- Type conversion.
- Type coercion.
- Operators.
- Arithmetic operators.
- Comparison operators.
- Logical operators.
- Assignment operators.
- Ternary operator.
- typeof.
- Truthy and falsy values.
- Equality: == vs ===.

### Module 3: Control Flow
- if/else.
- switch.
- for loop.
- while loop.
- do/while.
- break.
- continue.
- Nested loops.
- Loop optimization.

### Module 4: Functions
- Function declaration.
- Function expression.
- Arrow functions.
- Parameters and arguments.
- Default parameters.
- Rest parameters.
- Spread syntax.
- Return statements.
- Callback functions.
- Higher-order functions.
- Pure functions.
- IIFE.
- Recursion.
- Function composition.

### Module 5: Scope and Execution Context
- Global scope.
- Function scope.
- Block scope.
- Lexical scope.
- Scope chain.
- Hoisting.
- Temporal Dead Zone.
- Execution context.
- Call stack.
- Memory allocation.
- Stack vs heap.
- Garbage collection.

### Module 6: Closures
- What is a closure?
- Lexical environment.
- How closures work internally.
- Closure examples.
- Data privacy.
- Function factories.
- Memoization.
- Closures in asynchronous programming.
- Common closure interview questions.

### Module 7: Objects
- Object creation.
- Properties and methods.
- Object references.
- Object destructuring.
- Object.keys.
- Object.values.
- Object.entries.
- Object.assign.
- Optional chaining.
- Property descriptors.
- Getters and setters.
- Shallow copy.
- Deep copy.
- Object.freeze.
- Object.seal.

### Module 8: Arrays
- Array creation.
- Indexing.
- Iteration.
- map.
- filter.
- reduce.
- forEach.
- find.
- findIndex.
- some.
- every.
- includes.
- slice.
- splice.
- sort.
- flat.
- flatMap.
- Array destructuring.
- Array mutation vs immutability.
- Performance considerations.

### Module 9: Strings and Numbers
- String methods.
- Template literals.
- String immutability.
- Regular expressions.
- Number methods.
- Math object.
- BigInt.
- Floating-point precision.
- NaN.
- Infinity.

### Module 10: Advanced JavaScript Concepts
- this keyword.
- call.
- apply.
- bind.
- Prototypes.
- Prototype chain.
- Constructor functions.
- Classes.
- Inheritance.
- Encapsulation.
- Polymorphism.
- Static methods.
- Private fields.
- Getters and setters.
- Symbols.
- Iterators.
- Generators.
- Map.
- Set.
- WeakMap.
- WeakSet.
- Proxy.
- Reflect.

### Module 11: Asynchronous JavaScript
- Synchronous vs asynchronous programming.
- setTimeout.
- setInterval.
- Callbacks.
- Callback hell.
- Promises.
- Promise states.
- Promise chaining.
- Promise.all.
- Promise.allSettled.
- Promise.race.
- Promise.any.
- async/await.
- Error handling.
- Microtasks.
- Macrotasks.
- Event loop.
- Task queue.
- Microtask queue.
- Browser event loop.
- Node.js event loop.

### Module 12: DOM and Browser APIs
- DOM fundamentals.
- DOM tree.
- Selecting elements.
- Creating elements.
- Updating elements.
- Removing elements.
- Event listeners.
- Event bubbling.
- Event capturing.
- Event delegation.
- Event propagation.
- Forms and validation.
- LocalStorage.
- SessionStorage.
- Cookies.
- Fetch API.
- AbortController.
- IntersectionObserver.
- MutationObserver.
- Web Workers.

### Module 13: Modules and Tooling
- ES Modules.
- CommonJS.
- import/export.
- Dynamic imports.
- Package.json.
- npm.
- npx.
- Dependencies.
- Dev dependencies.
- Bundlers.
- Vite.
- Babel.
- ESLint.
- Prettier.
- Source maps.

### Module 14: JavaScript Performance
- Debouncing.
- Throttling.
- Memoization.
- Lazy loading.
- Code splitting.
- Memory leaks.
- Garbage collection.
- Event loop performance.
- Big O introduction.
- Performance profiling.

### Module 15: JavaScript Projects
- Calculator.
- Todo application.
- Weather dashboard using mock data.
- Search and filtering application.
- Expense tracker.
- Shopping cart.
- Promise-based API client.
- Advanced asynchronous dashboard.

---

## COURSE 02: TypeScript – Complete Course

Include:

- Introduction to TypeScript.
- JavaScript vs TypeScript.
- Installation and configuration.
- Type annotations.
- Primitive types.
- Arrays and tuples.
- Objects.
- Interfaces.
- Type aliases.
- Union types.
- Intersection types.
- Literal types.
- Enums.
- Type inference.
- Type narrowing.
- Type guards.
- Functions.
- Function overloads.
- Generics.
- Generic constraints.
- Utility types.
- keyof.
- typeof.
- indexed access types.
- Conditional types.
- Mapped types.
- Template literal types.
- Discriminated unions.
- Classes and inheritance.
- Access modifiers.
- Abstract classes.
- Modules.
- Declaration files.
- tsconfig.
- Strict mode.
- Advanced TypeScript patterns.
- TypeScript with React.
- TypeScript with Node.js.
- TypeScript with NestJS.

---

## COURSE 03: HTML5 and CSS3

### HTML
- HTML document structure.
- Elements and attributes.
- Semantic HTML.
- Forms.
- Input types.
- Validation.
- Tables.
- Media elements.
- Accessibility.
- ARIA.
- SEO fundamentals.
- Meta tags.
- Browser rendering.

### CSS
- Selectors.
- Specificity.
- Inheritance.
- Box model.
- Display.
- Positioning.
- Flexbox.
- Grid.
- Responsive design.
- Media queries.
- Units.
- Typography.
- Colors.
- Gradients.
- Transforms.
- Transitions.
- Keyframe animations.
- Pseudo-elements.
- Pseudo-classes.
- Variables.
- Stacking context.
- Z-index.
- Overflow.
- CSS architecture.
- Tailwind CSS.
- CSS performance.

Include visual playgrounds for Flexbox, Grid, positioning, box model, and animations.

---

## COURSE 04: React.js – Complete Professional Course

### Modules
1. React introduction and architecture.
2. JSX.
3. Components.
4. Props.
5. State.
6. Event handling.
7. Conditional rendering.
8. Lists and keys.
9. Forms and controlled components.
10. Uncontrolled components.
11. Component composition.
12. State lifting.
13. Context API.
14. useState.
15. useEffect.
16. useRef.
17. useMemo.
18. useCallback.
19. useReducer.
20. Custom hooks.
21. React rendering lifecycle.
22. Reconciliation.
23. Virtual DOM.
24. Fiber architecture.
25. React scheduling.
26. Batching.
27. Strict Mode.
28. Error boundaries.
29. Suspense.
30. Lazy loading.
31. Portals.
32. Compound components.
33. Higher-order components.
34. Render props.
35. Zustand.
36. Redux Toolkit.
37. TanStack Query.
38. API integration.
39. Authentication.
40. Protected routes.
41. Performance optimization.
42. Memoization.
43. React Compiler fundamentals.
44. React Testing Library.
45. Vitest/Jest.
46. React architecture.
47. Production deployment.

Include React internals visualizations.

Important interactive examples:
- Visualize state updates.
- Show component rendering.
- Demonstrate useEffect execution.
- Show dependency array behavior.
- Demonstrate stale closures.
- Visualize context propagation.
- Demonstrate reconciliation.
- Compare useMemo and useCallback.

---

## COURSE 05: Next.js – Complete Advanced Course

Cover:

- Introduction to Next.js.
- Next.js architecture.
- App Router.
- Pages Router.
- Project structure.
- Routing.
- Dynamic routes.
- Nested layouts.
- Loading UI.
- Error handling.
- Not Found pages.
- Server Components.
- Client Components.
- Server vs Client rendering.
- Rendering strategies.
- SSR.
- SSG.
- ISR.
- CSR.
- Streaming.
- Suspense.
- Server Actions.
- Route Handlers.
- Middleware and proxy concepts as applicable to the installed version.
- Data fetching.
- Caching.
- Cache invalidation.
- Revalidation.
- Metadata API.
- SEO.
- Image optimization.
- Font optimization.
- Authentication.
- Authorization.
- Cookies.
- Sessions.
- Environment variables.
- Database integration concepts.
- File uploads.
- API integrations.
- Parallel routes.
- Intercepting routes.
- Route groups.
- Internationalization.
- Performance optimization.
- Deployment.
- Production architecture.

Create interactive visualizations explaining:
- Request lifecycle.
- Server vs Client Components.
- SSR vs SSG vs ISR vs CSR.
- Next.js caching.
- Server Actions.
- Streaming and Suspense.

---

## COURSE 06: Node.js – Complete Backend Course

Cover:

- Node.js introduction.
- Node.js architecture.
- V8 engine.
- libuv.
- Event loop.
- Event loop phases.
- Call stack.
- Thread pool.
- Non-blocking I/O.
- Modules.
- CommonJS.
- ES Modules.
- npm.
- package.json.
- File system.
- Path module.
- OS module.
- Events.
- EventEmitter.
- Streams.
- Buffers.
- HTTP module.
- Creating servers.
- Request and response lifecycle.
- REST API development.
- Middleware.
- Routing.
- Error handling.
- Authentication.
- JWT.
- Password hashing.
- File uploads.
- Security.
- Rate limiting.
- CORS.
- Logging.
- Environment variables.
- Worker threads.
- Child processes.
- Clustering.
- Performance.
- Memory management.
- Testing.
- Production deployment.

---

## COURSE 07: NestJS – Professional Backend Engineering

Cover:

- NestJS fundamentals.
- Project structure.
- Modules.
- Controllers.
- Providers.
- Dependency injection.
- Services.
- DTOs.
- Pipes.
- Guards.
- Interceptors.
- Middleware.
- Exception filters.
- Custom decorators.
- Validation.
- Serialization.
- Authentication.
- JWT.
- Role-based authorization.
- Passport.
- REST APIs.
- Swagger.
- PostgreSQL integration.
- Prisma/TypeORM.
- Repository pattern.
- Transactions.
- Relationships.
- Migrations.
- File uploads.
- AWS S3 integration.
- Background jobs.
- Queues.
- Redis.
- WebSockets.
- Microservices.
- Caching.
- Testing.
- Performance.
- Security.
- Production deployment.

Include a complete real-world backend project.

---

## COURSE 08: Database and PostgreSQL

Cover:

- Database fundamentals.
- Relational databases.
- SQL fundamentals.
- Data types.
- Constraints.
- Primary keys.
- Foreign keys.
- Unique constraints.
- Check constraints.
- SELECT.
- INSERT.
- UPDATE.
- DELETE.
- WHERE.
- ORDER BY.
- GROUP BY.
- HAVING.
- Joins.
- Subqueries.
- CTEs.
- Recursive CTEs.
- Window functions.
- Indexes.
- Composite indexes.
- Query execution plans.
- EXPLAIN ANALYZE.
- Normalization.
- Denormalization.
- Transactions.
- ACID.
- Isolation levels.
- Locks.
- Deadlocks.
- MVCC.
- Views.
- Materialized views.
- Stored procedures.
- Triggers.
- JSON and JSONB.
- Partitioning.
- Replication.
- Backup and recovery.
- Connection pooling.
- PostgreSQL performance optimization.
- Database design.
- Real-world schema design.

Include an interactive SQL learning environment using a safe local dataset if practical.

---

## COURSE 09: Git and GitHub

Cover:

- Version control fundamentals.
- Git architecture.
- Working directory.
- Staging area.
- Repository.
- init.
- clone.
- add.
- commit.
- status.
- log.
- diff.
- branch.
- checkout.
- switch.
- merge.
- rebase.
- cherry-pick.
- reset.
- revert.
- stash.
- reflog.
- merge conflicts.
- pull requests.
- code reviews.
- GitHub Actions.
- Branch protection.
- Conventional commits.
- Git workflows.

Include a visual Git branching playground.

---

## COURSE 10: Data Structures and Algorithms

Cover:

- Complexity analysis.
- Big O.
- Time complexity.
- Space complexity.
- Arrays.
- Strings.
- Hash maps.
- Sets.
- Linked lists.
- Stacks.
- Queues.
- Deques.
- Trees.
- Binary trees.
- BST.
- Heaps.
- Tries.
- Graphs.
- BFS.
- DFS.
- Sorting.
- Searching.
- Recursion.
- Backtracking.
- Two pointers.
- Sliding window.
- Prefix sums.
- Binary search.
- Greedy algorithms.
- Dynamic programming.
- Graph algorithms.
- Common interview patterns.

Include coding problems with test cases, hints, difficulty levels, and solutions.

---

## COURSE 11: System Design

Cover:

- What is system design?
- Functional requirements.
- Non-functional requirements.
- Scalability.
- Availability.
- Reliability.
- Latency.
- Throughput.
- CAP theorem.
- Consistency.
- Load balancing.
- Horizontal vs vertical scaling.
- Caching.
- CDN.
- Database scaling.
- Replication.
- Sharding.
- Partitioning.
- Message queues.
- Event-driven architecture.
- Microservices.
- Monoliths.
- API gateways.
- Rate limiting.
- Distributed systems.
- Consistent hashing.
- Idempotency.
- Observability.
- Logging.
- Metrics.
- Tracing.
- Fault tolerance.
- Disaster recovery.

Practical system design exercises:
- URL shortener.
- Chat application.
- Notification system.
- E-commerce application.
- Video streaming platform.
- Ride booking platform.
- Social media feed.

Provide architecture diagrams and interactive request-flow visualizations.

---

## COURSE 12: AWS Cloud and DevOps

### Cloud Fundamentals
- What is cloud computing?
- IaaS, PaaS, SaaS.
- Public, private, hybrid cloud.
- Regions and availability zones.
- Shared responsibility model.
- Scalability and elasticity.
- High availability.

### AWS Services

Compute:
- EC2.
- Lambda.
- ECS.
- EKS.
- Elastic Beanstalk.
- Auto Scaling.

Storage:
- S3.
- EBS.
- EFS.
- Storage classes.
- Lifecycle policies.

Networking:
- VPC.
- Subnets.
- Route tables.
- Internet Gateway.
- NAT Gateway.
- Security Groups.
- Network ACL.
- Route 53.
- CloudFront.
- Load Balancers.

Databases:
- RDS.
- Aurora.
- DynamoDB.
- ElastiCache.

Security:
- IAM.
- Roles.
- Policies.
- KMS.
- Secrets Manager.
- Parameter Store.
- Cognito.

Monitoring:
- CloudWatch.
- CloudTrail.
- AWS X-Ray.

Messaging:
- SQS.
- SNS.
- EventBridge.

Architecture:
- Serverless.
- Event-driven systems.
- Multi-AZ.
- High availability.
- Disaster recovery.
- Cost optimization.

### DevOps
- Linux fundamentals.
- Shell scripting.
- Networking fundamentals.
- DNS.
- HTTP/HTTPS.
- SSH.
- Docker.
- Containers.
- Docker Compose.
- Kubernetes.
- Pods.
- Deployments.
- Services.
- Ingress.
- ConfigMaps.
- Secrets.
- CI/CD.
- GitHub Actions.
- Deployment strategies.
- Infrastructure as Code.
- Terraform fundamentals.
- Monitoring.
- Logging.

Include cloud architecture diagrams and practical simulated AWS workflows.

Never require real AWS credentials or create paid cloud resources for the local learning experience.

---

## COURSE 13: Generative AI and LLM Engineering

Cover:

- AI fundamentals.
- Machine learning fundamentals.
- Deep learning basics.
- Neural networks.
- Large Language Models.
- Tokens.
- Tokenization.
- Embeddings.
- Transformers.
- Attention mechanism.
- Context windows.
- Temperature.
- Top-p.
- Prompt engineering.
- System and user messages.
- Function calling.
- Tool calling.
- Structured outputs.
- Streaming responses.
- LLM APIs.
- OpenAI API concepts.
- RAG.
- Vector databases.
- Semantic search.
- Chunking.
- Retrieval.
- Reranking.
- Agentic workflows.
- AI agents.
- Memory.
- Evaluation.
- Hallucinations.
- Guardrails.
- AI application architecture.

Include interactive tokenization, embedding, and RAG visualizations.

---

# 7. Interactive Learning Components

This is one of the most important requirements.

Build reusable interactive components that can be used throughout every course.

## A. Interactive Code Editor

<Use a Monaco Editor or another suitable code editor.>

Features:
- Syntax highlighting.
- Code execution.
- Run button.
- Reset button.
- Copy button.
- Output console.
- Error messages.
- Multiple examples.
- Editable code.
- Test cases.
- Expected output.
- Actual output.

Example:

```javascript
const numbers = [1, 2, 3, 4, 5];

const result = numbers.map((num) => num * 2);

console.log(result);
```

The user should be able to edit and execute this example.

Execution must be isolated from the application environment. Do not use unrestricted eval or execute arbitrary learner code in the main application context.

For JavaScript, use a properly sandboxed execution environment such as a dedicated Web Worker with appropriate restrictions or another secure local execution mechanism.

Clearly document the limitations of the sandbox.

## B. Interactive Concept Visualizer

Create reusable visualization components.

Examples:

**JavaScript:**
- Event loop.
- Call stack.
- Closure.
- Hoisting.
- Promise execution.
- Prototype chain.
- Scope chain.
- Array methods.

**React:**
- Component rendering.
- State updates.
- Props flow.
- useEffect.
- Reconciliation.
- Virtual DOM.

**Node.js:**
- Event loop.
- Request lifecycle.
- Middleware pipeline.
- Streams.

**Next.js:**
- Request lifecycle.
- Server and client rendering.
- Caching.
- Streaming.

**Cloud:**
- AWS architecture.
- Request routing.
- Load balancing.
- Serverless architecture.
- VPC networking.

Visualizations must be interactive, not just static images.

## C. Practice Tasks

Each lesson should include exercises.

Difficulty levels:

- Easy.
- Medium.
- Hard.
- Expert.

Each exercise should contain:
- Problem statement.
- Requirements.
- Input.
- Expected output.
- Starter code.
- Hints.
- Test cases.
- Solution.
- Explanation.

Do not reveal the complete solution immediately.

Provide a hint system with progressive hints.

## D. Quizzes

Support:
- Multiple choice.
- Multiple select.
- True/false.
- Output prediction.
- Find the bug.
- Code completion.
- Scenario-based questions.

Features:
- Instant feedback.
- Correct answer explanation.
- Incorrect answer explanation.
- Score.
- Retry.
- Review incorrect answers.
- Difficulty-based questions.

## E. Flashcards

Build flashcards for:
- Definitions.
- Important concepts.
- Interview questions.
- Syntax.
- Common mistakes.

Support:
- Flip animation.
- Know it / Need revision.
- Random mode.
- Topic-based filtering.

## F. Notes and Bookmarks

Allow users to:
- Bookmark lessons.
- Save important code examples.
- Add personal notes.
- Mark concepts for revision.
- Access saved content from a dedicated page.

Persist everything locally.

---

# 8. Learning Dashboard

Create an attractive dashboard.

It should display:

### Welcome Section
- Greeting.
- Current learning streak.
- Today's learning goal.
- Continue learning button.

### Progress Overview
- Total courses.
- Courses started.
- Courses completed.
- Lessons completed.
- Total learning time.
- Quiz average score.

### Continue Learning
Show the recently accessed course and lesson.

### Learning Roadmap
Display the complete learning journey.

### Daily Goals
- Complete one lesson.
- Solve three exercises.
- Take one quiz.
- Revise five flashcards.

### Activity Heatmap
Visualize learning activity over time.

### Achievements
- First lesson completed.
- First course completed.
- 10 exercises solved.
- 7-day streak.
- Advanced topic completed.

All progress must be calculated from actual locally persisted activity.

Do not use fake statistics.

---

# 9. Course Navigation and Learning Interface

Build a dedicated learning interface.

Recommended layout:

**Left Sidebar**
- Course name.
- Module list.
- Topic list.
- Completion indicators.
- Expand/collapse navigation.

**Main Content**
- Lesson title.
- Breadcrumb.
- Learning objectives.
- Explanation.
- Code examples.
- Visualizations.
- Exercises.
- Quiz.

**Right Sidebar**
- Table of contents.
- Key concepts.
- Lesson progress.
- Bookmarks.
- Quick notes.

Features:
- Previous lesson.
- Next lesson.
- Mark as completed.
- Reading progress.
- Search within lesson.
- Focus mode.
- Full-screen playground.

On mobile, convert sidebars into accessible drawers.

---

# 10. Learning Roadmap

Build a visual roadmap connecting the technologies.

Example:

```text
Programming Fundamentals
        |
        v
JavaScript
        |
        v
HTML + CSS
        |
        v
TypeScript
        |
        v
React.js
        |
        v
Next.js
        |
        v
Node.js
        |
        v
NestJS
        |
        v
Databases
        |
        v
System Design
        |
        v
AWS + DevOps
        |
        v
Generative AI
```

The roadmap must also support independent learning paths.

For example:

- Frontend Developer.
- Backend Developer.
- Full Stack Developer.
- Cloud Engineer.
- AI Engineer.
- Software Engineer.

Each path should display:
- Recommended sequence.
- Prerequisites.
- Courses.
- Milestones.
- Projects.
- Completion percentage.

Users should be able to explore any course even if they have not completed its prerequisites.

---

# 11. Projects and Real-World Assignments

Create a separate projects section.

Each project must have:

- Project description.
- Difficulty.
- Required technologies.
- Learning objectives.
- Features.
- Step-by-step requirements.
- Starter instructions.
- Acceptance criteria.
- Testing requirements.
- Suggested architecture.
- Optional advanced challenges.

Example projects:

### Beginner
- Calculator.
- Todo application.
- Weather dashboard.
- Personal portfolio.
- Expense tracker.

### Intermediate
- E-commerce frontend.
- Authentication application.
- Blog platform.
- Admin dashboard.
- REST API application.

### Advanced
- Full-stack booking platform.
- Real-time chat.
- Multi-tenant SaaS.
- Form builder.
- Analytics dashboard.
- AI-powered knowledge assistant.

### Expert
- Distributed notification system.
- Scalable e-commerce architecture.
- Multi-service application.
- RAG-powered application.
- Cloud-native full-stack application.

Include projects that combine multiple technologies.

---

# 12. Search and Discovery

Implement global search.

Search should find:
- Courses.
- Modules.
- Topics.
- Subtopics.
- Lessons.
- Code examples.
- Practice questions.
- Projects.
- Bookmarks.

Features:
- Instant results.
- Keyboard navigation.
- Search suggestions.
- Category filters.
- Recently searched items.

Use a local search index. No external search service is required.

---

# 13. UI/UX and Visual Design

The platform must look premium, modern, clean, and immersive.

The UI should encourage long learning sessions without causing unnecessary visual fatigue.

Avoid:
- Excessive bright colors.
- Overly saturated gradients.
- Too many animations.
- Excessive shadows.
- Distracting background effects.
- Unnecessary visual clutter.
- Oversized headings.
- Excessive whitespace.
- Poor code readability.

### Design Direction

Use a calm, editorial, technical-learning aesthetic.

Recommended palette:

| Purpose | Color |
|---|---|
| Main background | #F6F7F9 |
| Surface | #FFFFFF |
| Primary text | #202938 |
| Secondary text | #64748B |
| Primary accent | #5267C9 |
| Secondary accent | #269B88 |
| Success | #27845B |
| Warning | #C58A35 |
| Border | #E5E9F0 |
| Code background | #171D2B |

Create a matching dark mode using carefully selected dark surfaces and readable text.

Use accent colors consistently rather than applying multiple bright colors everywhere.

### Typography

Use a highly readable font system.

Recommended:
- Inter for general interface.
- JetBrains Mono for code.
- Consistent heading hierarchy.
- Comfortable line height.
- Appropriate paragraph width.

### Animations

Use Framer Motion / Motion for meaningful animations.

Examples:
- Smooth page transitions.
- Sidebar expansion.
- Course card hover effects.
- Progress animations.
- Interactive diagram transitions.
- Quiz feedback.
- Flashcard flipping.
- Code execution feedback.
- Achievement animations.
- Subtle loading transitions.

Animations must improve understanding or usability.

Respect `prefers-reduced-motion`.

### Responsive Design

Support:
- Desktop.
- Laptop.
- Tablet.
- Mobile.

The learning interface must remain usable on smaller screens.

---

# 14. Local Persistence

There is no backend or database in this version.

Implement a reliable local persistence layer.

Persist:

- Course progress.
- Completed lessons.
- Quiz attempts.
- Exercise attempts.
- Learning streak.
- Learning time.
- Bookmarks.
- Personal notes.
- Flashcard revision status.
- Daily goals.
- Theme preferences.
- Last visited lesson.

Requirements:

1. Progress must survive browser refreshes.
2. Progress must survive application restarts.
3. Use versioned storage schemas.
4. Handle malformed or unavailable storage gracefully.
5. Avoid storing large unnecessary objects in localStorage.
6. Provide an export progress feature.
7. Provide an import progress feature.
8. Provide a reset progress option with confirmation.
9. Provide a backup/restore mechanism using JSON.
10. Build storage adapters to support future backend migration.

Never claim progress has been saved if the storage operation fails.

---

# 15. Course Content Quality Requirements

Content quality is more important than simply creating a large number of lesson pages.

Follow these rules:

1. Never use placeholder explanations.
2. Never write "Coming soon" for a required topic.
3. Never create empty modules.
4. Every topic must have meaningful explanations.
5. Every important topic must have code examples.
6. Examples must be technically correct.
7. Exercises must have verifiable expected outputs.
8. Quiz questions must have correct answers and explanations.
9. Advanced topics must explain internal working.
10. Explain why a concept matters in production.
11. Include common interview questions.
12. Avoid repeating identical content across lessons.
13. Use progressive difficulty.
14. Distinguish current framework/runtime behavior from historical behavior.
15. Verify version-sensitive information against official documentation when necessary.

Use official documentation as the preferred technical reference:
- MDN.
- JavaScript / ECMAScript documentation.
- React documentation.
- Next.js documentation.
- Node.js documentation.
- TypeScript documentation.
- NestJS documentation.
- PostgreSQL documentation.
- AWS documentation.
- Docker documentation.
- Kubernetes documentation.

Where practical, include source references in lessons.

Do not make the application depend on external websites to display its core lesson content.

---

# 16. Technical Requirements

### Performance
- Optimize page rendering.
- Lazy-load large visualizations.
- Avoid unnecessary component re-renders.
- Split large course content into modules.
- Avoid loading every lesson simultaneously.
- Use efficient local search indexing.
- Keep animations performant.

### Accessibility
- Keyboard navigation.
- Semantic HTML.
- ARIA where necessary.
- Visible focus states.
- Accessible color contrast.
- Accessible code editor controls.
- Reduced motion support.

### Error Handling
- Handle storage errors.
- Handle code execution errors.
- Handle malformed course content.
- Handle failed imports.
- Provide useful error messages.
- Avoid silent failures.

### Code Quality
- TypeScript strict mode.
- Reusable components.
- Clear naming conventions.
- Separation of concerns.
- No unnecessary any types.
- No duplicated business logic.
- No oversized page components.
- No unnecessary dependencies.
- No broken links.
- No console errors.

---

# 17. Development and Execution Strategy

Implement the application in phases.

Do not attempt to generate thousands of lines of course content inside one giant component.

### Phase 1: Foundation
- Inspect repository.
- Document architecture.
- Establish design system.
- Create application layout.
- Create navigation.
- Create dashboard.
- Establish course content schema.
- Implement local persistence.

### Phase 2: Learning Engine
- Course listing.
- Module navigation.
- Lesson renderer.
- Code editor.
- Code execution.
- Quiz engine.
- Exercise engine.
- Flashcards.
- Bookmarks.
- Notes.

### Phase 3: JavaScript Course
Build the complete JavaScript course first.

This course must be fully functional and serve as the reference implementation for all other courses.

Do not move to the next course until the JavaScript learning experience has:
- Complete module navigation.
- Detailed explanations.
- Code examples.
- Interactive visualizations.
- Exercises.
- Quizzes.
- Progress tracking.
- Responsive UI.

### Phase 4: Core Development Courses
Implement:
- TypeScript.
- HTML.
- CSS.
- React.
- Next.js.
- Node.js.
- NestJS.
- PostgreSQL.

### Phase 5: Engineering and Cloud
Implement:
- Git.
- DSA.
- System Design.
- AWS.
- DevOps.
- Generative AI.
- Python.

### Phase 6: Advanced Features
- Learning roadmaps.
- Project library.
- Global search.
- Revision mode.
- Activity heatmap.
- Achievements.
- Import/export.
- Keyboard shortcuts.
- Focus mode.

### Phase 7: Quality Assurance
- Test all routes.
- Test all lesson navigation.
- Test progress persistence.
- Test quizzes.
- Test code execution.
- Test exercise validation.
- Test responsive layouts.
- Test dark mode.
- Test import/export.
- Fix TypeScript errors.
- Fix lint errors.
- Fix console errors.
- Run production build.

---

# 18. Definition of Done

The task is not complete merely because the homepage looks attractive.

The application must satisfy the following:

- [ ] Complete application navigation.
- [ ] Working dashboard.
- [ ] All required technology courses represented.
- [ ] Structured modules and subtopics.
- [ ] Detailed lesson content.
- [ ] Interactive code editor.
- [ ] Sandboxed JavaScript execution.
- [ ] Interactive concept visualizations.
- [ ] Working quizzes.
- [ ] Working exercises and test cases.
- [ ] Flashcards.
- [ ] Bookmarks.
- [ ] Personal notes.
- [ ] Progress tracking.
- [ ] Learning roadmap.
- [ ] Project library.
- [ ] Global search.
- [ ] Local persistence.
- [ ] Export/import functionality.
- [ ] Light and dark modes.
- [ ] Responsive design.
- [ ] Accessible interface.
- [ ] No placeholder pages.
- [ ] No fake progress metrics.
- [ ] No broken navigation.
- [ ] No TypeScript errors.
- [ ] No critical console errors.
- [ ] Successful production build.

---

# 19. Important Instructions to Claude

1. Act as a senior full-stack engineer, software architect, technical educator, and product designer.

2. Do not build just a UI prototype. Build a functioning learning application.

3. Prioritize the learning experience over unnecessary decorative effects.

4. The application must be usable completely offline after the initial dependencies are installed.

5. No backend or database is required.

6. Never introduce unnecessary cloud services or paid APIs.

7. Do not compromise on educational content quality.

8. Every interactive control must actually work.

9. All course content must be organized in reusable data structures.

10. Do not generate fake lesson completion or quiz results.

11. Do not remove existing working functionality from the repository.

12. Maintain consistent design across every course.

13. Implement proper loading, empty, success, and error states.

14. Ensure the application can be extended with new technologies in the future.

15. If a feature is too large, implement it incrementally without leaving broken or misleading UI.

16. Do not stop after implementing the dashboard or JavaScript course shell.

17. Continue implementing the planned phases until the application is usable and all requested courses have meaningful curriculum coverage.

18. Maintain a `IMPLEMENTATION_PROGRESS.md` file and update it as features are completed.

19. Maintain a `CONTENT_COVERAGE.md` file listing every course, module, topic, and its implementation status.

20. Before finishing, verify the actual application by running it and testing the primary user journeys.

## Final Objective

I want to open this application locally and feel like I am using a premium interactive technical learning platform.

I should be able to:

- Select JavaScript.
- Start from absolute zero.
- Read a detailed explanation.
- Understand the internal execution through animations.
- Edit and run code.
- Complete practical exercises.
- Take quizzes.
- See my mistakes.
- Understand why my answer was wrong.
- Track my progress.
- Continue to the next topic.
- Eventually master React, Next.js, Node.js, backend engineering, databases, cloud, system design, and AI.

Build this as a long-term, extensible personal developer learning platform, not a collection of static tutorial pages.

**Start by inspecting the repository and then implement the complete application.**