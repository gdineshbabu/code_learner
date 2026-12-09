import type { Lesson } from "@/types/content";

const serverActions: Lesson = {
  slug: "server-actions",
  title: "Server Actions and Forms",
  level: "advanced",
  minutes: 40,
  summary: "Mutate data with Server Functions invoked from forms and transitions: validation, pending and optimistic UI, cache updates, redirects and the security model.",
  objectives: [
    "Explain the difference between a Server Function and a Server Action",
    "Create actions with the 'use server' directive inline or at file level and invoke them from forms and event handlers",
    "Return validation errors as state with useActionState instead of throwing",
    "Choose between updateTag, revalidateTag, revalidatePath, refresh and redirect after a mutation",
    "Treat every action as a public POST endpoint: authenticate, authorize and validate inside it",
  ],
  keyConcepts: ["Server Function", "Server Action", "'use server'", "Progressive enhancement", "useActionState", "useFormStatus", "useOptimistic", "Action ID", "Sequential dispatch", "Closure encryption", "bodySizeLimit"],

  what: `A **Server Function** is an async function marked with the \`'use server'\` directive that runs only on the server but can be *called* from the client. When it is used in a mutation context (passed to a \`<form action>\`, a \`<button formAction>\`, or called inside \`startTransition\`), it is called a **Server Action**.

Server Actions are the App Router's built-in way to **change data**: create a post, update a profile, delete a cart item. You write a normal async function that receives \`FormData\` (or any serializable arguments), and Next.js wires up the network request, the response, and the re-rendered UI for you. There is no API route to create, no \`fetch\` call to write, and forms keep working even before JavaScript has loaded.`,

  why: `Before Server Actions, every mutation needed three pieces: an API endpoint, a client-side \`fetch\` with loading and error handling, and a manual refetch or cache update so the page showed the new data. That is a lot of glue code, and each piece is a place for bugs (stale UI, double submits, forgotten error states).

Server Actions collapse this into one function. In a **single roundtrip** the action runs, invalidates the right caches, and the response carries both the action's return value and the freshly rendered page. Forms are progressively enhanced, so they work on slow networks and with JavaScript disabled. The trade-off is that the function is a real network endpoint, so production apps must treat it with the same security discipline as any public API.`,

  how: `1. **Compilation.** At build time the \`'use server'\` directive tells the compiler to keep the function body on the server and to replace it in client bundles with a *reference*: an encrypted **action ID** plus a small dispatcher.
2. **Invocation.** Submitting the form (or calling the function inside a transition) makes the dispatcher send a \`POST\` request to the current route, with the action ID in a header and the arguments serialized in the body (\`FormData\` for forms).
3. **Execution.** The server looks up the action by ID, checks the request \`Origin\` against the \`Host\` (CSRF protection), enforces the body size limit (1MB by default), decrypts any closure variables, and runs your function.
4. **Response.** If the action called \`updateTag\`, \`revalidatePath\`, \`refresh\`, mutated cookies or called \`redirect\`, Next.js re-renders the affected route on the server. The response is one Flight (RSC) stream containing the return value **and** the new RSC payload, which the client commits without a second request.
5. **Client dispatch.** The client sends actions **one at a time**: a second action waits for the first to finish so the UI always matches the action that produced it.`,

  subtopics: [
    {
      title: "Defining actions: inline, file-level and passing as props",
      body: `Put \`'use server'\` at the top of an async function body to make an **inline** action inside a Server Component, or at the top of a file to turn **every export** of that file into a Server Function. Client Components cannot *define* Server Functions, but they can import them from a \`'use server'\` file or receive them as props from a Server Component.

Inline actions can close over variables from the component (for example the current post id). Those captured values are sent to the client and back, so Next.js **encrypts** them with a key generated per build. Prefer passing ids explicitly and re-reading data on the server: encryption is a safety net, not a reason to capture secrets.`,
      code: {
        language: "tsx",
        filename: "app/posts/[id]/page.tsx",
        code: `import { updateTag } from 'next/cache'
import { db } from '@/lib/db'
import { verifySession } from '@/lib/dal'

export default async function PostPage({ params }: PageProps<'/posts/[id]'>) {
  const { id } = await params
  const post = await db.post.findUnique({ where: { id } })

  async function publish() {
    'use server' // inline Server Action: closes over \`id\` (encrypted)
    const session = await verifySession()
    await db.post.update({ where: { id, authorId: session.userId }, data: { published: true } })
    updateTag(\`post-\${id}\`)
  }

  return (
    <form action={publish}>
      <h1>{post?.title}</h1>
      <button>Publish</button>
    </form>
  )
}`,
      },
    },
    {
      title: "Forms, progressive enhancement and pending state",
      body: `React extends \`<form action>\` to accept a function. The action receives a \`FormData\` object, so inputs only need a \`name\`. Forms rendered by **Server Components** submit even if JavaScript never loads (the browser performs a normal POST). In Client Components, submissions made before hydration are queued and replayed once React is ready.

For pending UI, \`useActionState(action, initialState)\` returns \`[state, formAction, pending]\`, and \`useFormStatus()\` (from \`react-dom\`) gives any component *inside* a form its \`pending\` flag, which is ideal for a reusable submit button. \`useOptimistic\` lets you show the expected result immediately (a new comment appears greyed out) and automatically reverts if the action fails.`,
    },
    {
      title: "Validation: return errors, don't throw them",
      body: `Expected failures (an empty title, a taken username) are part of normal operation. Model them as **return values**: the action takes \`(prevState, formData)\`, validates with a schema library such as zod, and returns an object like \`{ errors: { email: 'Invalid email' }, values }\`. \`useActionState\` hands that object back to the form so it can render field messages and keep what the user typed.

Reserve \`throw\` for *unexpected* failures (the database is down). Thrown errors propagate to the nearest error boundary (\`error.tsx\`) and the user loses the form, which is the wrong experience for a typo.`,
    },
    {
      title: "After the mutation: cache updates and redirects",
      body: `Choose how the UI catches up with the change:

| Call | Effect | Re-renders in the same response? |
|---|---|---|
| \`updateTag(tag)\` | Expires the tag immediately (read-your-own-writes). Server Actions only. | Yes |
| \`revalidateTag(tag, 'max')\` | Marks the tag stale; later reads refresh in the background. | No |
| \`revalidatePath(path)\` | Invalidates a route path. | Yes |
| \`refresh()\` | Refetches the current route without touching cached data. | Yes |
| \`redirect(url)\` | Navigates; throws a control-flow exception. | Destination is streamed |

\`redirect\` works by **throwing**, so call it *after* your revalidation calls and **outside** any \`try/catch\` that would swallow it. Setting or deleting a cookie through \`cookies()\` in an action also re-renders the current page automatically.`,
    },
    {
      title: "Security model: every action is a public endpoint",
      body: `Anyone can replay the POST request an action produces, with any body, without using your UI. Hiding a form on an admin page is **not** access control. Next.js provides framework protections (Origin/Host CSRF check, encrypted action IDs, dead-code elimination of unused actions, closure encryption, a 1MB default body limit configurable with \`experimental.serverActions.bodySizeLimit\`, and \`allowedOrigins\` for proxies), but inside every action you must still:

- **Authenticate** the caller (read and verify the session).
- **Authorize** the specific operation (does this user own this row?).
- **Validate** all inputs; accept ids and changes, never trust client-supplied ownership or prices.
- **Constrain the return value**: it is serialized to the browser, so return a DTO, not a database row.
- **Rate-limit** expensive or abusable actions (login, signup, sending email).

For self-hosted multi-instance deployments set \`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY\` so every instance can decrypt closures produced by the others.`,
    },
  ],

  syntax: {
    body: "A file-level actions module and a Client Component form using `useActionState` and `useFormStatus`.",
    code: {
      language: "tsx",
      filename: "app/signup/actions.ts + app/signup/form.tsx",
      code: `// app/signup/actions.ts
'use server'
import { z } from 'zod'
import { redirect } from 'next/navigation'

const Schema = z.object({ email: z.email(), name: z.string().min(2) })
export type SignupState = { errors?: Record<string, string[]>; message?: string }

export async function signup(prev: SignupState, formData: FormData): Promise<SignupState> {
  const parsed = Schema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors }
  await createUser(parsed.data)
  redirect('/welcome') // outside try/catch, after all writes
}

// app/signup/form.tsx
'use client'
import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { signup } from './actions'

function Submit() {
  const { pending } = useFormStatus()
  return <button disabled={pending}>{pending ? 'Creating…' : 'Sign up'}</button>
}

export function SignupForm() {
  const [state, formAction] = useActionState(signup, {})
  return (
    <form action={formAction}>
      <input name="email" type="email" />
      {state.errors?.email && <p>{state.errors.email[0]}</p>}
      <input name="name" />
      <Submit />
    </form>
  )
}`,
    },
  },

  examples: [
    {
      id: "basic-form-action",
      title: "A Server Component form with an inline action",
      level: "basic",
      language: "tsx",
      filename: "app/todos/page.tsx",
      code: `import { revalidatePath } from 'next/cache'
import { db } from '@/lib/db'
import { verifySession } from '@/lib/dal'

export default async function TodosPage() {
  const session = await verifySession()
  const todos = await db.todo.findMany({ where: { ownerId: session.userId } })

  async function addTodo(formData: FormData) {
    'use server'
    const s = await verifySession() // re-check: this runs in a separate request
    const title = String(formData.get('title') ?? '').trim()
    if (!title) return
    await db.todo.create({ data: { title, ownerId: s.userId } })
    revalidatePath('/todos')
  }

  return (
    <>
      <ul>{todos.map((t) => <li key={t.id}>{t.title}</li>)}</ul>
      <form action={addTodo}>
        <input name="title" required />
        <button>Add</button>
      </form>
    </>
  )
}`,
      explanation: "The form works without JavaScript because it is rendered by a Server Component. Note the session is verified **inside** the action even though the page already checked it: the page render and the action POST are separate requests, and the action can be called directly. `revalidatePath` makes the response include the re-rendered list.",
    },
    {
      id: "optimistic-comments",
      title: "Optimistic UI with useOptimistic",
      level: "intermediate",
      language: "tsx",
      filename: "app/posts/[id]/comments.tsx",
      code: `'use client'
import { useOptimistic, useRef } from 'react'
import { addComment } from './actions'

type Comment = { id: string; body: string; pending?: boolean }

export function Comments({ postId, comments }: { postId: string; comments: Comment[] }) {
  const formRef = useRef<HTMLFormElement>(null)
  const [optimistic, addOptimistic] = useOptimistic(
    comments,
    (current, body: string) => [...current, { id: 'temp', body, pending: true }],
  )

  async function submit(formData: FormData) {
    addOptimistic(String(formData.get('body')))
    formRef.current?.reset()
    await addComment(postId, formData) // server action; updateTag inside
  }

  return (
    <>
      <ul>
        {optimistic.map((c) => (
          <li key={c.id} style={{ opacity: c.pending ? 0.5 : 1 }}>{c.body}</li>
        ))}
      </ul>
      <form ref={formRef} action={submit}>
        <textarea name="body" required />
        <button>Comment</button>
      </form>
    </>
  )
}`,
      explanation: "`useOptimistic` shows the new comment instantly while the action runs inside the form's transition. When the action finishes, the server response delivers the real `comments` prop and the optimistic state is discarded. If the action throws, the optimistic item disappears automatically.",
    },
    {
      id: "model-action-roundtrip",
      title: "Modelling the action round trip: validate, mutate, invalidate",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// A tiny model of what happens when a form posts to a Server Action.
const db = { posts: [] };
const log = [];

function createPostAction(prevState, formData) {
  const title = (formData.get("title") || "").trim();
  if (title.length < 3) {
    // Expected error: returned as state, not thrown
    return { ok: false, errors: { title: "Title must be at least 3 characters" } };
  }
  db.posts.push({ id: db.posts.length + 1, title });
  log.push("updateTag('posts')"); // read-your-own-writes
  return { ok: true, errors: {} };
}

function submit(fields) {
  const formData = new Map(Object.entries(fields));
  const state = createPostAction({ ok: false, errors: {} }, formData);
  // The same response carries the return value AND the re-rendered page
  const page = state.ok ? db.posts.map((p) => p.title) : "(not re-rendered)";
  console.log(state, page);
}

submit({ title: "Hi" });
submit({ title: "Server Actions" });
console.log(log);`,
      expectedOutput: `{ ok: false, errors: { title: 'Title must be at least 3 characters' } } (not re-rendered)
{ ok: true, errors: {} } [ 'Server Actions' ]
[ "updateTag('posts')" ]`,
      explanation: "The first submission fails validation and returns state that `useActionState` would render next to the field; nothing is invalidated, so the page is not re-rendered. The second succeeds, invalidates the `posts` tag, and the response contains both the state and the fresh list. A `Map` stands in for `FormData` because both expose `get(name)`.",
    },
    {
      id: "secure-delete",
      title: "Real-world: a secure delete action with ownership check and rate limit",
      level: "real-world",
      language: "typescript",
      filename: "app/projects/actions.ts",
      code: `'use server'
import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { verifySession } from '@/lib/dal'
import { db } from '@/lib/db'
import { rateLimit } from '@/lib/rate-limit'

const Id = z.string().uuid()

export async function deleteProject(projectId: string) {
  const session = await verifySession()                 // 1. authenticate
  const id = Id.parse(projectId)                        // 2. validate input shape
  await rateLimit(\`delete:\${session.userId}\`, 10, '1m') // 3. throttle abuse

  // 4. authorize: derive ownership from the session, never from the client
  const project = await db.project.findFirst({ where: { id, ownerId: session.userId } })
  if (!project) throw new Error('Forbidden')

  await db.project.delete({ where: { id } })
  updateTag('projects')
  updateTag(\`project-\${id}\`)
  redirect('/projects') // throws: keep it last and outside try/catch
}`,
      explanation: "This is the shape of a production mutation. The client only supplies the id; identity and ownership come from the session and the database. The tag updates happen before `redirect`, because code after `redirect` never runs. A loud `throw` is appropriate for a forbidden destructive call, because a legitimate UI never produces it.",
    },
  ],

  visualization: {
    id: "next-request-lifecycle",
    caption: "Follow a form submission as a POST to the current route: the server matches the action ID, runs the function, re-renders the route if caches were invalidated, and streams one response containing both the return value and the new RSC payload.",
  },

  internals: `### What the compiler generates

For a \`'use server'\` export, the server bundle keeps the real function and registers it in a manifest keyed by an **action ID** (a hash, encrypted at build time). The client bundle receives a proxy created by React's \`createServerReference(id, callServer)\`. Calling the proxy serializes the arguments with React's Flight protocol (\`FormData\` is sent as multipart) and POSTs them to the current URL with a \`Next-Action\` header.

### Server side

The app-render pipeline detects the header, validates \`Origin\` against \`Host\`/\`X-Forwarded-Host\`, enforces \`bodySizeLimit\`, decodes the arguments and decrypts bound closure values (AES-GCM, key per build or \`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY\`). After the action resolves, any invalidation (\`updateTag\`, \`revalidatePath\`, cookie mutation, \`refresh\`) triggers a render of the current route tree; \`redirect\` instead renders the destination. Both the return value and the RSC payload are written to one Flight stream.

### Client side

The router queues actions and processes them sequentially. When the response arrives it resolves the awaited promise (or updates \`useActionState\`), commits the new tree as a seeded navigation and, depending on the invalidation, clears prefetched entries from the client cache. Because actions are dispatched one at a time, \`Promise.all\` over several actions does **not** run them in parallel.`,

  mistakes: [
    {
      title: "Trusting the page's auth check inside the action",
      explanation: "The action is a separate POST request that anyone can send. Rendering the form only for admins does not protect the endpoint.",
      wrong: { language: "typescript", code: `'use server'
export async function banUser(userId: string) {
  // "Only admins can see the button"
  await db.user.update({ where: { id: userId }, data: { banned: true } })
}` },
      right: { language: "typescript", code: `'use server'
export async function banUser(userId: string) {
  const session = await verifySession()
  if (session.role !== 'admin') throw new Error('Forbidden')
  await db.user.update({ where: { id: userId }, data: { banned: true } })
}` },
    },
    {
      title: "Calling redirect inside try/catch",
      explanation: "`redirect` throws a special control-flow error. A surrounding `catch` swallows it, so the redirect silently never happens (or your error handler reports it as a failure).",
      wrong: { language: "typescript", code: `try {
  await db.post.create({ data })
  redirect('/posts')
} catch (e) {
  return { message: 'Failed to create post' } // also catches the redirect!
}` },
      right: { language: "typescript", code: `try {
  await db.post.create({ data })
} catch {
  return { message: 'Failed to create post' }
}
updateTag('posts')
redirect('/posts')` },
    },
    {
      title: "Throwing for validation errors",
      explanation: "Throwing sends the user to the error boundary and discards their input. Return a state object and render it with `useActionState`.",
      wrong: { language: "typescript", code: `if (!email.includes('@')) throw new Error('Invalid email')` },
      right: { language: "typescript", code: `if (!email.includes('@')) return { errors: { email: ['Invalid email'] }, values: { email } }` },
    },
    {
      title: "Using Server Actions for data fetching or parallel work",
      explanation: "Actions are POST-only, dispatched sequentially and not cached. Fetch data in Server Components (or a GET Route Handler) and do parallel work inside one action rather than firing several actions with `Promise.all`.",
    },
  ],

  bestPractices: [
    "Start every action with authentication and authorization, ideally by calling a Data Access Layer function such as `verifySession()`.",
    "Validate `FormData` with a schema (zod, valibot) and return typed field errors via `useActionState`; throw only for unexpected failures.",
    "Accept references (ids) and changes from the client; re-read prices, ownership and permissions on the server.",
    "Use `updateTag` for read-your-own-writes after user edits and `revalidateTag(tag, 'max')` for background freshness; place `redirect` last.",
    "Keep forms progressively enhanced: give inputs `name` attributes and render critical forms from Server Components.",
    "Return small DTOs from actions; the return value is serialized to the browser.",
    "Set `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` and configure `allowedOrigins` when self-hosting behind proxies or on several instances.",
  ],

  interview: [
    {
      question: "What is the difference between a Server Function and a Server Action?",
      answer: "A Server Function is any async function marked with `'use server'` that the client can call over the network. A Server Action is a Server Function used in an action context: passed to `<form action>`, `<button formAction>`, or invoked inside `startTransition`. Actions integrate with transitions, pending state and the router's single-roundtrip re-render.",
      level: "intermediate",
    },
    {
      question: "Why must you re-check authentication inside a Server Action even if the page is protected?",
      answer: "The compiler turns the action into a POST endpoint identified by an action ID. Anyone who obtains that ID (it ships to the client) can send arbitrary arguments without rendering your page. Page-level checks gate rendering, not the endpoint, so authentication, authorization and validation must happen inside each action (or in a DAL it calls).",
      level: "intermediate",
    },
    {
      question: "How does a Server Action update the UI without a second request?",
      answer: "If the action invalidates data (`updateTag`, `revalidatePath`, `refresh`, cookie writes) or redirects, Next.js re-renders the affected route on the server in the same request and writes both the action's return value and the new RSC payload into one Flight response. The client commits that payload as a navigation. `revalidateTag` with a stale-while-revalidate profile intentionally skips this re-render.",
      level: "advanced",
    },
    {
      question: "Two Server Actions are called with Promise.all from a Client Component. Do they run in parallel?",
      answer: "No. The Next.js client dispatches actions sequentially per client, so the second waits for the first. This keeps the re-rendered tree consistent with the action that produced it. For parallel work, do it inside one action, or fetch in Server Components or Route Handlers.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "signup-action-state",
      title: "Write a signup action that returns form state",
      difficulty: "medium",
      language: "javascript",
      prompt: `Implement \`signupAction(prevState, formData)\` the way you would for \`useActionState\`. \`formData\` is any object with a \`get(name)\` method (a \`Map\` in the tests). Read \`email\`, \`password\` and \`name\`, trim \`email\` and \`name\` (not the password), and validate:

- \`email\`: required, must contain exactly one \`@\` with text on both sides and a \`.\` after the \`@\` → otherwise \`"Enter a valid email"\`
- \`password\`: at least 8 characters and at least one digit → otherwise \`"Password needs 8+ characters and a number"\`
- \`name\`: at least 2 characters → otherwise \`"Name is too short"\`

Return \`{ ok, errors, values }\`, where \`errors\` contains only the failing fields, \`values\` echoes the trimmed \`email\` and \`name\` (**never** the password), and \`ok\` is true when there are no errors. Missing fields count as empty strings.`,
      requirements: ["Do not throw for invalid input", "Never echo the password back", "Only failing fields appear in `errors`"],
      input: `signupAction({}, new Map([["email", " ada@lovelace.dev "], ["password", "engine123"], ["name", "Ada"]]))`,
      expectedOutput: `{ ok: true, errors: {}, values: { email: 'ada@lovelace.dev', name: 'Ada' } }`,
      starter: `function signupAction(prevState, formData) {
  const errors = {};
  // Read and trim the fields, validate them, fill errors.
  return { ok: false, errors, values: {} };
}
`,
      hints: [
        "Read fields with `String(formData.get('email') ?? '')` so missing values become empty strings.",
        "For the email, split on '@' and check there are exactly two non-empty parts and the second contains a '.'.",
        "Use `/\\d/.test(password)` for the digit rule and compute `ok` as `Object.keys(errors).length === 0`.",
      ],
      tests: [
        { description: "valid input", call: `signupAction({}, new Map([["email", " ada@lovelace.dev "], ["password", "engine123"], ["name", "Ada"]]))`, expected: { ok: true, errors: {}, values: { email: "ada@lovelace.dev", name: "Ada" } } },
        { description: "all fields invalid", call: `signupAction({}, new Map([["email", "ada"], ["password", "short"], ["name", "A"]]))`, expected: { ok: false, errors: { email: "Enter a valid email", password: "Password needs 8+ characters and a number", name: "Name is too short" }, values: { email: "ada", name: "A" } } },
        { description: "password without digit", call: `signupAction({}, new Map([["email", "a@b.io"], ["password", "longpassword"], ["name", "Bo"]]))`, expected: { ok: false, errors: { password: "Password needs 8+ characters and a number" }, values: { email: "a@b.io", name: "Bo" } } },
        { description: "missing fields are empty", call: `signupAction({}, new Map())`, expected: { ok: false, errors: { email: "Enter a valid email", password: "Password needs 8+ characters and a number", name: "Name is too short" }, values: { email: "", name: "" } }, hidden: true },
        { description: "two @ signs is invalid", call: `signupAction({}, new Map([["email", "a@b@c.io"], ["password", "abcdefg1"], ["name", "Cy"]])).errors`, expected: { email: "Enter a valid email" }, hidden: true },
        { description: "no dot after @ is invalid", call: `signupAction({}, new Map([["email", "a.b@localhost"], ["password", "abcdefg1"], ["name", "Cy"]])).ok`, expected: false, hidden: true },
      ],
      solution: `function signupAction(prevState, formData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const errors = {};

  const parts = email.split("@");
  const validEmail = parts.length === 2 && parts[0].length > 0 && parts[1].length > 0 && parts[1].includes(".");
  if (!validEmail) errors.email = "Enter a valid email";
  if (password.length < 8 || !/\\d/.test(password)) errors.password = "Password needs 8+ characters and a number";
  if (name.length < 2) errors.name = "Name is too short";

  return { ok: Object.keys(errors).length === 0, errors, values: { email, name } };
}`,
      explanation: "This mirrors a real `useActionState` action: expected errors become data the form can render, the user's safe input is echoed so fields stay filled, and the password is never sent back to the browser. In a real app you would express the rules with a zod schema and, on success, create the user and `redirect`.",
    },
    {
      kind: "code",
      id: "sequential-action-queue",
      title: "Model sequential action dispatch",
      difficulty: "hard",
      language: "javascript",
      prompt: `The Next.js client dispatches Server Actions **one at a time**. Implement \`createActionQueue()\` returning an object with \`dispatch(action, ...args)\`. Each \`dispatch\` returns a promise for that action's result, but an action may only *start* after every previously dispatched action has settled (fulfilled **or** rejected). A rejected action must reject its own promise without blocking later actions.

Also expose \`log\`, an array where the queue pushes \`"start:<name>"\` when an action starts and \`"end:<name>"\` when it settles (use \`action.name\`).`,
      requirements: ["Actions never overlap", "Rejections do not stall the queue", "Each dispatch resolves/rejects with its own action's outcome"],
      input: "Dispatch a slow action then a fast one; the fast one still starts after the slow one ends.",
      starter: `function createActionQueue() {
  const log = [];
  return {
    log,
    dispatch(action, ...args) {
      // Runs immediately: actions overlap. Chain them instead.
      log.push("start:" + action.name);
      return Promise.resolve(action(...args)).finally(() => log.push("end:" + action.name));
    },
  };
}
`,
      hints: [
        "Keep a `tail` promise representing the end of the queue, starting with `Promise.resolve()`.",
        "For each dispatch, create `run = tail.then(() => { start; return action(...args) })` and make the new tail `run.catch(() => {})` so failures don't break the chain.",
        "Log `end` in a `.finally` on `run` before returning it.",
      ],
      tests: [
        {
          description: "a fast action waits for a slow one",
          call: `(async () => { const q = createActionQueue(); const wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms)); async function slow() { return wait(30, "slow"); } async function fast() { return wait(1, "fast"); } const r = await Promise.all([q.dispatch(slow), q.dispatch(fast)]); return { r, log: q.log }; })()`,
          expected: { r: ["slow", "fast"], log: ["start:slow", "end:slow", "start:fast", "end:fast"] },
        },
        {
          description: "arguments are forwarded",
          call: `(async () => { const q = createActionQueue(); async function add(a, b) { return a + b; } return q.dispatch(add, 2, 3); })()`,
          expected: 5,
        },
        {
          description: "a rejection does not block the next action",
          call: `(async () => { const q = createActionQueue(); async function boom() { throw new Error("nope"); } async function ok() { return "ok"; } const a = q.dispatch(boom).catch((e) => e.message); const b = q.dispatch(ok); return [await a, await b, q.log]; })()`,
          expected: ["nope", "ok", ["start:boom", "end:boom", "start:ok", "end:ok"]],
        },
        {
          description: "three actions run strictly in order",
          call: `(async () => { const q = createActionQueue(); const wait = (ms) => new Promise((r) => setTimeout(r, ms)); async function a() { await wait(20); } async function b() { await wait(5); } async function c() {} await Promise.all([q.dispatch(a), q.dispatch(b), q.dispatch(c)]); return q.log; })()`,
          expected: ["start:a", "end:a", "start:b", "end:b", "start:c", "end:c"],
          hidden: true,
        },
      ],
      solution: `function createActionQueue() {
  const log = [];
  let tail = Promise.resolve();
  return {
    log,
    dispatch(action, ...args) {
      const run = tail.then(() => {
        log.push("start:" + action.name);
        return action(...args);
      });
      const tracked = run.finally(() => log.push("end:" + action.name));
      // The next action waits for this one to settle, success or failure.
      tail = tracked.catch(() => {});
      return tracked;
    },
  };
}`,
      explanation: "Each dispatch chains onto the previous tail, so an action only starts after its predecessor settles. Swallowing the rejection on the internal tail (but not on the returned promise) keeps one failure from stalling the queue while still reporting the error to its caller. This is why the docs warn that `Promise.all` over Server Actions does not parallelise them.",
    },
    {
      kind: "self-check",
      id: "build-edit-profile-form",
      title: "Build a secure edit-profile form",
      difficulty: "medium",
      language: "tsx",
      prompt: "Build `app/settings/profile` with a Client Component form using `useActionState` and a file-level `'use server'` action `updateProfile(prevState, formData)` that edits the signed-in user's display name and bio.",
      requirements: ["File-level actions module", "Schema validation with field errors", "Authentication inside the action", "Cache update after the write"],
      hints: ["Start the action with `const session = await verifySession()`.", "Return `{ errors, values }` on validation failure and call `updateTag(`user-${session.userId}`)` on success."],
      checklist: [
        "The action re-verifies the session and uses `session.userId` (not a hidden input) to choose the row",
        "Invalid input returns field errors that render next to the inputs, and typed values are preserved",
        "A submit button uses `useFormStatus` (or the `pending` flag) to disable itself while pending",
        "On success the action calls `updateTag` (or `revalidatePath`) so the profile page shows the new name in the same roundtrip",
        "The action returns a small object, never the full user record",
      ],
      solution: `// app/settings/profile/actions.ts
'use server'
import { z } from 'zod'
import { updateTag } from 'next/cache'
import { verifySession } from '@/lib/dal'
import { db } from '@/lib/db'

const Profile = z.object({ name: z.string().trim().min(2).max(50), bio: z.string().max(280) })
export type ProfileState = { ok?: boolean; errors?: Record<string, string[]>; values?: { name: string; bio: string } }

export async function updateProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const session = await verifySession()
  const raw = { name: String(formData.get('name') ?? ''), bio: String(formData.get('bio') ?? '') }
  const parsed = Profile.safeParse(raw)
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors, values: raw }
  await db.user.update({ where: { id: session.userId }, data: parsed.data })
  updateTag(\`user-\${session.userId}\`)
  return { ok: true, values: parsed.data }
}

// app/settings/profile/form.tsx
'use client'
import { useActionState } from 'react'
import { updateProfile } from './actions'

export function ProfileForm({ name, bio }: { name: string; bio: string }) {
  const [state, action, pending] = useActionState(updateProfile, { values: { name, bio } })
  return (
    <form action={action}>
      <input name="name" defaultValue={state.values?.name} />
      {state.errors?.name && <p role="alert">{state.errors.name[0]}</p>}
      <textarea name="bio" defaultValue={state.values?.bio} />
      <button disabled={pending}>{pending ? 'Saving…' : 'Save'}</button>
      {state.ok && <p aria-live="polite">Saved</p>}
    </form>
  )
}`,
      explanation: "The row to update comes from the session, so a forged request cannot edit another user. Validation errors are returned as state, the pending flag prevents double submits, and `updateTag` gives read-your-own-writes in the same response.",
    },
  ],

  quiz: [
    {
      id: "q-sa-method",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which HTTP method does Next.js use to invoke a Server Action?",
      options: ["GET", "POST", "PUT", "Whichever method the form declares"],
      answer: 1,
      optionNotes: ["Actions mutate data and are never invoked with GET.", null, "PUT is not used; only POST can invoke actions.", "The `method` attribute is ignored when `action` is a function."],
      explanation: "Behind the scenes actions are POST requests to the current route carrying the action ID; only POST can invoke them.",
    },
    {
      id: "q-sa-redirect-bug",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Users report that after creating a post they stay on the form. Why?",
      code: { language: "typescript", code: `export async function createPost(formData: FormData) {
  'use server'
  try {
    await db.post.create({ data: { title: String(formData.get('title')) } })
    redirect('/posts')
  } catch (error) {
    console.error(error)
  }
}` },
      options: ["`redirect` only works in Server Components", "`redirect` throws a control-flow error that the catch block swallows", "The action must return a URL instead", "`db.post.create` must be awaited outside the try"],
      answer: 1,
      optionNotes: ["`redirect` is supported in Server Actions.", null, "Returning a URL does nothing on its own.", "Awaiting inside try is fine; the redirect is the problem."],
      explanation: "`redirect` works by throwing a special error that Next.js catches. Wrapping it in try/catch intercepts that error. Move `redirect` after the try/catch.",
    },
    {
      id: "q-sa-security",
      format: "multiple",
      category: "scenario",
      difficulty: "medium",
      prompt: "An action `transferCredits(toUserId, amount)` is only rendered on an authenticated page. Which checks belong inside the action? (Select all that apply)",
      options: ["Verify the caller's session", "Validate that `amount` is a positive integer within limits", "Check the caller has enough credits, read from the database", "Nothing: the page already requires login"],
      answers: [0, 1, 2],
      optionNotes: [null, null, null, "The action endpoint can be called directly with a POST, bypassing the page."],
      explanation: "Every action is a public POST endpoint. Authenticate, validate inputs, and authorize using server-side data inside the action itself.",
    },
    {
      id: "q-sa-parallel",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Calling `await Promise.all([actionA(), actionB()])` from a Client Component runs both Server Actions concurrently.",
      answer: false,
      explanation: "The Next.js client dispatches actions sequentially; `actionB` starts only after `actionA` settles. Do parallel work inside a single action instead.",
    },
    {
      id: "q-sa-hook",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which React hook returns `[state, formAction, pending]` for an action? (hook name only)",
      accepted: ["useActionState"],
      explanation: "`useActionState(action, initialState)` wraps the action so its return value becomes `state`, and exposes a `pending` flag.",
    },
    {
      id: "q-sa-revalidate",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "After a user edits their own profile, they must see the new name immediately on the same page. Which call fits best inside the action?",
      options: ["`revalidateTag('user-42', 'max')`", "`updateTag('user-42')`", "`refresh()` only", "No call: actions always re-render the page"],
      answer: 1,
      optionNotes: ["Stale-while-revalidate serves the old value on the next read and skips the immediate re-render.", null, "`refresh` re-renders but does not expire tagged cached data, so a cached profile would still be stale.", "An action with no invalidation returns only its value."],
      explanation: "`updateTag` expires the tag immediately (read-your-own-writes) and re-renders the current route in the same response.",
    },
  ],

  recap: [
    "A Server Function is an async `'use server'` function callable from the client; used from forms or transitions it is a Server Action.",
    "Actions compile to an encrypted action ID; invoking one sends a POST to the current route.",
    "One response carries the return value and, if data was invalidated or a redirect happened, the re-rendered RSC payload.",
    "Return expected validation errors as state for `useActionState`; throw only for unexpected failures.",
    "Use `updateTag` for read-your-own-writes, `revalidateTag(tag, 'max')` for background refresh, and call `redirect` last, outside try/catch.",
    "Actions are public endpoints: authenticate, authorize, validate and constrain return values inside each one.",
    "The client dispatches actions sequentially; the default request body limit is 1MB.",
  ],

  flashcards: [
    { id: "fc-sa-def", kind: "definition", front: "Server Action", back: "A `'use server'` function invoked through a form `action`, `formAction` or `startTransition`; runs on the server via a POST and can return data plus re-rendered UI in one roundtrip." },
    { id: "fc-sa-redirect", kind: "mistake", front: "Why does `redirect()` inside `try/catch` fail silently?", back: "It throws a control-flow error; the catch block swallows it. Call it after the try/catch." },
    { id: "fc-sa-security", kind: "interview", front: "Is hiding a form a valid way to protect an action?", back: "No. Anyone can POST to the action ID. Authenticate and authorize inside every action." },
    { id: "fc-sa-status", kind: "syntax", front: "How does a submit button know its form is pending?", back: "`const { pending } = useFormStatus()` from `react-dom`, inside a component rendered within the form." },
    { id: "fc-sa-limit", kind: "concept", front: "Default Server Action body size limit?", back: "1MB, configurable with `experimental.serverActions.bodySizeLimit`." },
  ],

  references: [
    { label: "Next.js: Mutating data", url: "https://nextjs.org/docs/app/getting-started/mutating-data" },
    { label: "Next.js: Server Actions and mutations guide", url: "https://nextjs.org/docs/app/guides/server-actions" },
    { label: "Next.js: Forms guide", url: "https://nextjs.org/docs/app/guides/forms" },
    { label: "React: Server Functions", url: "https://react.dev/reference/rsc/server-functions" },
    { label: "React: useActionState", url: "https://react.dev/reference/react/useActionState" },
  ],
};

export default serverActions;
