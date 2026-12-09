import type { Lesson } from "@/types/content";

const authenticationAndAuthorization: Lesson = {
  slug: "authentication-and-authorization",
  title: "Authentication and Authorization",
  level: "intermediate",
  minutes: 50,
  summary: "Authenticate once per request into the GraphQL context, enforce authorization in the domain layer at type and field level, use directives and NestJS guards appropriately, and avoid leaking data through errors, node lookups and subscriptions.",
  objectives: [
    "Authenticate at the transport layer and expose the viewer through the per-request context",
    "Place authorization checks in the business layer so every entry point is protected",
    "Apply field-level and type-level rules, including in node(id:) and nested paths",
    "Use schema directives and NestJS 11 guards with GqlExecutionContext",
    "Authenticate subscriptions at connection time and avoid information leaks",
  ],
  keyConcepts: ["Authentication vs authorization", "Context", "Viewer", "Business-layer authorization", "Field-level authorization", "Auth directives", "GqlExecutionContext", "connectionParams"],

  what: `**Authentication** (authn) answers *who is calling?* **Authorization** (authz) answers *may they see or do this?*

GraphQL does not define either. The conventions are:

- **Authenticate once per request, outside resolvers.** Read the session cookie or \`Authorization: Bearer <JWT>\` header in the HTTP (or WebSocket) layer, verify it, and put the resulting user (often called the **viewer**) into the **context** object that every resolver receives.
- **Authorize in the business layer**, as close to the data as possible: services, data loaders or domain models decide whether this viewer may read this post or edit this comment. Resolvers stay thin and call them.
- Optionally declare rules in the schema with **directives** such as \`@auth(requires: ADMIN)\` or Apollo Federation's \`@requiresScopes\` and \`@authenticated\`, or use framework mechanisms such as **NestJS guards**.`,

  why: `A GraphQL API has many paths to the same data. A \`Post\` can be reached via \`Query.post\`, \`Query.node\`, \`User.posts\`, \`Comment.post\`, search results and mutation payloads. If authorization lives only on \`Query.post\`, an attacker simply walks a different edge of the graph: \`comment(id: 5) { post { draftBody } }\`.

Real incidents in public GraphQL APIs have followed exactly this pattern: a field or nested relation that nobody thought to protect, or a generic \`node(id:)\` lookup that bypassed type-specific checks. Centralising rules in the domain layer means every path goes through the same check, which is the only approach that scales as the schema grows.

Getting authentication into the context correctly also matters for performance and correctness: verifying a JWT in every resolver would repeat the work thousands of times per query, and mixing users across requests (for example via a shared DataLoader) leaks data between customers.`,

  how: `The request flow:

1. **Transport**: middleware or the server's \`context\` function reads the token or session, verifies it (signature, expiry, audience) and loads the user. Invalid credentials can be rejected outright with HTTP 401; *missing* credentials usually produce an anonymous viewer, because some fields are public.
2. **Context creation**: a fresh context object per request holds \`viewer\`, request-scoped DataLoaders and services. Nothing user-specific lives in module-level state.
3. **Resolvers** pass \`context.viewer\` to services: \`postService.findById(viewer, id)\`.
4. **Business layer** applies rules: a draft is visible to its author and editors; email addresses only to the user themself or admins. It either returns \`null\` (hiding existence) or throws a \`FORBIDDEN\` / \`UNAUTHENTICATED\` error (see *Errors as data*).
5. **Declarative layers** (directives, guards) handle coarse, uniform rules like "must be signed in" or "requires scope \`posts:write\`", running before the resolver.

For subscriptions, the client authenticates in the WebSocket **connection init** message (\`connectionParams\` in the \`graphql-ws\` protocol), and the server builds the context from it once for the lifetime of the socket.`,

  subtopics: [
    {
      title: "Authentication into the context",
      body: `Every major server exposes a per-request context factory: Apollo Server's \`context: async ({ req }) => ...\` in \`expressMiddleware\` or \`startStandaloneServer\`, GraphQL Yoga's \`context\`, and NestJS's \`GraphQLModule.forRoot({ context: ({ req }) => ({ req }) })\`.

Verify the token there, once. With JWTs, check signature, \`exp\`, \`iss\` and \`aud\`, and pin the algorithm. Then load what resolvers need (id, roles, scopes, tenant). Keep the context small and immutable.

Two decisions to make explicitly:

- **Invalid token** (bad signature, expired): reject the request with 401 and an \`UNAUTHENTICATED\` error so the client can refresh or sign in again.
- **No token**: build an anonymous viewer and let field-level rules decide, so public queries (published posts) keep working.`,
      code: {
        language: "typescript",
        code: `import { expressMiddleware } from "@as-integrations/express5";
import { GraphQLError } from "graphql";

app.use("/graphql", express.json(), expressMiddleware(server, {
  context: async ({ req }) => {
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    let viewer = null;
    if (token) {
      try {
        viewer = await verifyAccessToken(token); // signature, exp, iss, aud
      } catch {
        throw new GraphQLError("Invalid or expired token", {
          extensions: { code: "UNAUTHENTICATED", http: { status: 401 } },
        });
      }
    }
    return { viewer, loaders: createLoaders(viewer) };
  },
}));`,
      },
    },
    {
      title: "Authorize in the business layer, not only in resolvers",
      body: `The GraphQL documentation's own guidance is to delegate authorization to the **business logic layer**, the single source of truth shared by GraphQL, REST and background jobs. A resolver should not contain \`if (post.authorId !== viewer.id)\`; it should call \`posts.findVisible(viewer, id)\`.

Benefits:

- Every path to a \`Post\` (\`post\`, \`node\`, \`User.posts\`, \`Comment.post\`, mutation payloads) runs the same rule.
- Rules are unit-testable without GraphQL.
- Batch loaders can apply them to many rows at once.

A common place to enforce *read* rules is the data access function or DataLoader batch function, which filters the rows a viewer may see. Because DataLoader caches per instance, **create loaders per request** (in the context), never globally, or one user's authorized results would be served to another.`,
      code: {
        language: "typescript",
        code: `// posts.service.ts: one rule, used by every resolver that returns a Post
export function canViewPost(viewer: Viewer | null, post: PostRow): boolean {
  if (post.status === "PUBLISHED") return true;
  if (!viewer) return false;
  return viewer.id === post.authorId || viewer.roles.includes("EDITOR");
}

export async function findVisiblePost(viewer: Viewer | null, id: string) {
  const post = await db.posts.findById(id);
  return post && canViewPost(viewer, post) ? post : null;
}`,
      },
    },
    {
      title: "Field-level and type-level rules",
      body: `Authorization in GraphQL has two granularities:

- **Type-level**: may the viewer see this object at all? A hidden draft resolves to \`null\` wherever it appears. Implement it in the loader/service that produces objects of that type.
- **Field-level**: the object is visible, but a field is restricted: \`User.email\` only for the user themself or admins, \`Post.revenue\` only for the author. Implement it in that field's resolver (delegating the rule to the domain layer).

Choose the failure shape deliberately. Returning \`null\` for an unauthorized nullable field is quiet and hides existence; throwing \`FORBIDDEN\` is explicit and adds an error with a \`path\`. For a non-null field, throwing nulls the parent (see null propagation), so restricted fields should be **nullable**. For lookups by ID, returning \`null\` for both "does not exist" and "not allowed" avoids revealing which IDs exist.

Also expose capability fields such as \`Post.viewerCanEdit: Boolean!\`, computed from the same rules, so clients do not duplicate permission logic.`,
      code: {
        language: "graphql",
        code: `type User implements Node {
  id: ID!
  displayName: String!
  email: String          # null unless viewer is this user or an admin
}

type Post implements Node {
  id: ID!
  title: String!
  viewerCanEdit: Boolean!
  analytics: PostAnalytics   # author only; nullable so denial does not null the Post
}`,
      },
    },
    {
      title: "Directives and NestJS guards",
      body: `For coarse rules, declarative checks reduce boilerplate:

- **Schema directives** like \`@auth(requires: ADMIN)\` are implemented by a schema transformer (for example with \`mapSchema\` from \`@graphql-tools/utils\`) that wraps the resolvers of annotated fields. Apollo Federation 2.5+ standardises \`@authenticated\`, \`@requiresScopes(scopes: [["posts:write"]])\` and \`@policy\`, enforced by the GraphOS Router before requests reach subgraphs.
- **NestJS guards** work for GraphQL resolvers, but the default \`ExecutionContext\` is HTTP-shaped. Convert it with \`GqlExecutionContext.create(context)\` and read \`getContext().req\` (and \`getArgs()\`, \`getInfo()\`). Apply with \`@UseGuards()\` on a resolver class or method, or globally with \`APP_GUARD\`. Passport's \`AuthGuard('jwt')\` needs \`getRequest()\` overridden the same way.

Directives and guards are good for "signed in", "has role" and "has scope". Rules that depend on the specific object (is this viewer the post's author?) still belong in the domain layer.`,
      code: {
        language: "typescript",
        code: `import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { GqlExecutionContext } from "@nestjs/graphql";
import { AuthGuard } from "@nestjs/passport";
import { ROLES_KEY } from "./roles.decorator";

@Injectable()
export class GqlJwtAuthGuard extends AuthGuard("jwt") {
  getRequest(context: ExecutionContext) {
    return GqlExecutionContext.create(context).getContext().req;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;
    const { req } = GqlExecutionContext.create(context).getContext();
    return required.some((role) => req.user?.roles?.includes(role));
  }
}`,
      },
    },
    {
      title: "Subscriptions, introspection and other leak paths",
      body: `**Subscriptions** over WebSockets cannot use per-request HTTP headers in browsers. With the \`graphql-ws\` protocol, the client sends credentials in \`connectionParams\` of the \`ConnectionInit\` message; the server verifies them in \`onConnect\` (reject by returning \`false\` or throwing, which closes the socket with code 4403 Forbidden) and builds the context for the socket in \`context\`. Also re-check authorization **per event** in the subscription's \`filter\` or resolver: being allowed to subscribe to \`commentAdded(postId:)\` does not mean being allowed to see every comment, and permissions can be revoked while the socket stays open. Expire long-lived sockets when the token expires.

**Other leak paths**:

- \`node(id:)\` and \`nodes(ids:)\` must call the same type-level checks.
- Error messages like "Post 42 is a draft owned by user 7" leak existence and ownership; prefer a generic not-found.
- Mutation payloads return objects too: \`updateComment { comment { post { draftBody } } }\` must still be filtered.
- **Introspection** reveals the whole schema, including admin-only fields. It is not an authorization mechanism, but many teams disable it in production for public APIs (and rely on persisted queries, module 4) to reduce reconnaissance.`,
      code: {
        language: "typescript",
        code: `import { useServer } from "graphql-ws/use/ws"; // graphql-ws v6

useServer(
  {
    schema,
    onConnect: async (ctx) => {
      const token = ctx.connectionParams?.authToken;
      if (typeof token !== "string") return false; // closes with 4403 Forbidden
      try {
        (ctx.extra as any).viewer = await verifyAccessToken(token);
      } catch {
        return false;
      }
    },
    context: (ctx) => ({ viewer: (ctx.extra as any).viewer, loaders: createLoaders() }),
  },
  wsServer,
);`,
      },
    },
  ],

  syntax: {
    body: "The pieces in one place: context with a viewer, a thin resolver delegating to a domain rule, and a field-level check.",
    code: {
      language: "javascript",
      code: `const resolvers = {
  Query: {
    post: (_parent, { id }, { viewer, posts }) => posts.findVisible(viewer, id),
    me: (_parent, _args, { viewer }) => viewer, // null when anonymous
  },
  User: {
    email: (user, _args, { viewer }) =>
      viewer && (viewer.id === user.id || viewer.roles.includes("ADMIN")) ? user.email : null,
  },
  Mutation: {
    deleteComment: (_parent, { input }, { viewer, comments }) => {
      if (!viewer) throw new GraphQLError("Sign in first", { extensions: { code: "UNAUTHENTICATED" } });
      return comments.delete(viewer, input.commentId); // throws FORBIDDEN if not allowed
    },
  },
};`,
    },
  },

  examples: [
    {
      id: "context-per-request",
      title: "Building a per-request context from a token",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// Stand-in for JWT verification: in production use a library such as jose
const sessions = new Map([
  ["tok-ada", { id: "u1", name: "Ada", roles: ["EDITOR"] }],
  ["tok-bob", { id: "u2", name: "Bob", roles: [] }],
]);

class AuthError extends Error {
  constructor(message) { super(message); this.code = "UNAUTHENTICATED"; }
}

function createContext(headers) {
  const auth = headers.authorization;
  if (!auth) return { viewer: null };              // anonymous is allowed
  if (!auth.startsWith("Bearer ")) throw new AuthError("Malformed Authorization header");
  const viewer = sessions.get(auth.slice(7));
  if (!viewer) throw new AuthError("Invalid or expired token");
  return { viewer };
}

console.log(createContext({}).viewer);
console.log(createContext({ authorization: "Bearer tok-ada" }).viewer.name);
for (const headers of [{ authorization: "Bearer nope" }, { authorization: "Basic abc" }]) {
  try {
    createContext(headers);
  } catch (err) {
    console.log(err.code + ": " + err.message);
  }
}`,
      expectedOutput: `null
Ada
UNAUTHENTICATED: Invalid or expired token
UNAUTHENTICATED: Malformed Authorization header`,
      explanation: `The context factory runs **once per request**, before any resolver. Missing credentials give an anonymous viewer so public data still works; bad credentials fail fast with \`UNAUTHENTICATED\` so the client knows to re-authenticate. Every resolver then reads \`context.viewer\` instead of re-parsing headers.`,
    },
    {
      id: "same-rule-every-path",
      title: "One rule, every path through the graph",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const posts = [
  { id: "p1", title: "Published", status: "PUBLISHED", authorId: "u1" },
  { id: "p2", title: "Secret draft", status: "DRAFT", authorId: "u1" },
];
const comments = [{ id: "c1", postId: "p2", body: "Nice" }];

// Business layer: the single source of truth
function canViewPost(viewer, post) {
  if (post.status === "PUBLISHED") return true;
  return Boolean(viewer) && (viewer.id === post.authorId || viewer.roles.includes("EDITOR"));
}
function findVisiblePost(viewer, id) {
  const post = posts.find((p) => p.id === id);
  return post && canViewPost(viewer, post) ? post : null;
}

// Resolvers for three different entry points all delegate
const resolvers = {
  post: (viewer, id) => findVisiblePost(viewer, id),
  node: (viewer, globalId) => findVisiblePost(viewer, atob(globalId).split(":")[1]),
  commentPost: (viewer, commentId) =>
    findVisiblePost(viewer, comments.find((c) => c.id === commentId).postId),
};

const bob = { id: "u2", roles: [] };
const ada = { id: "u1", roles: [] };
console.log(resolvers.post(bob, "p2"));
console.log(resolvers.node(bob, btoa("Post:p2")));
console.log(resolvers.commentPost(bob, "c1"));
console.log(resolvers.commentPost(ada, "c1").title);
console.log(resolvers.post(null, "p1").title);`,
      expectedOutput: `null
null
null
Secret draft
Published`,
      explanation: `Bob cannot reach the draft through \`post\`, through \`node\`, or by walking from a comment to its post, because all three call \`findVisiblePost\`. Had the check lived only inside the \`post\` resolver, \`comment { post { title } }\` would have leaked it. Returning \`null\` rather than an error also avoids confirming that \`p2\` exists.`,
    },
    {
      id: "auth-directive-wrapper",
      title: "How an @auth directive wraps resolvers",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `// What a schema transformer does for: email: String @auth(requires: ADMIN)
function withAuth(requires, resolve) {
  return (parent, args, context, info) => {
    const { viewer } = context;
    if (!viewer) {
      const err = new Error("Sign in required");
      err.code = "UNAUTHENTICATED";
      throw err;
    }
    if (requires && !viewer.roles.includes(requires)) {
      const err = new Error("Not allowed");
      err.code = "FORBIDDEN";
      throw err;
    }
    return resolve(parent, args, context, info);
  };
}

const defaultResolver = (parent, _args, _ctx, info) => parent[info.fieldName];
const userType = {
  displayName: defaultResolver,
  email: withAuth("ADMIN", defaultResolver), // directive applied by the transformer
};

function resolveField(field, user, context) {
  try {
    return userType[field](user, {}, context, { fieldName: field });
  } catch (err) {
    return "error " + err.code;
  }
}

const user = { displayName: "Ada", email: "ada@example.com" };
console.log(resolveField("displayName", user, { viewer: null }));
console.log(resolveField("email", user, { viewer: null }));
console.log(resolveField("email", user, { viewer: { roles: ["EDITOR"] } }));
console.log(resolveField("email", user, { viewer: { roles: ["ADMIN"] } }));`,
      expectedOutput: `Ada
error UNAUTHENTICATED
error FORBIDDEN
ada@example.com`,
      explanation: `A directive in SDL is just metadata. A schema transformer (\`mapSchema\` with \`MapperKind.OBJECT_FIELD\` in \`@graphql-tools/utils\`) finds fields carrying \`@auth\` and replaces their resolver with a wrapper like \`withAuth\`. This keeps coarse rules visible in the schema. Object-specific rules ("only the author") still need the domain layer, because the directive knows nothing about the relationship between viewer and object.`,
    },
    {
      id: "nest-guarded-resolver",
      title: "Real world: guarded NestJS 11 resolver with a current-user decorator",
      level: "real-world",
      language: "typescript",
      filename: "comments.resolver.ts",
      code: `import { createParamDecorator, ExecutionContext, UseGuards, SetMetadata } from "@nestjs/common";
import { Args, GqlExecutionContext, Mutation, ResolveField, Parent, Resolver } from "@nestjs/graphql";
import { GqlJwtAuthGuard, RolesGuard } from "../auth/guards";
import { Comment } from "./comment.model";
import { User } from "../users/user.model";
import { CommentsService } from "./comments.service";
import { DeleteCommentInput, DeleteCommentPayload } from "./dto";

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    GqlExecutionContext.create(context).getContext().req.user,
);
export const Roles = (...roles: string[]) => SetMetadata("roles", roles);

@Resolver(() => Comment)
export class CommentsResolver {
  constructor(private readonly comments: CommentsService) {}

  @Mutation(() => DeleteCommentPayload)
  @UseGuards(GqlJwtAuthGuard)                  // must be signed in
  deleteComment(@Args("input") input: DeleteCommentInput, @CurrentUser() viewer: User) {
    // object-level rule lives in the service: author or moderator
    return this.comments.delete(viewer, input.commentId);
  }

  @Mutation(() => DeleteCommentPayload)
  @UseGuards(GqlJwtAuthGuard, RolesGuard)
  @Roles("MODERATOR")                          // coarse role rule via guard
  purgeSpamComments(@Args("postId") postId: string, @CurrentUser() viewer: User) {
    return this.comments.purgeSpam(viewer, postId);
  }

  @ResolveField(() => String, { nullable: true })
  authorEmail(@Parent() comment: Comment, @CurrentUser() viewer: User | undefined) {
    return this.comments.authorEmailFor(viewer, comment); // null unless permitted
  }
}`,
      explanation: `Guards and the \`CurrentUser\` decorator both convert Nest's generic \`ExecutionContext\` with \`GqlExecutionContext.create(context)\` to reach the GraphQL context's \`req\`. The JWT guard authenticates (via Passport with an overridden \`getRequest\`), \`RolesGuard\` enforces coarse roles from metadata, and the service enforces object-level ownership. Note that guards on \`@ResolveField\` methods run per field resolution, which adds overhead on large lists; NestJS runs enhancers on field resolvers only when \`fieldResolverEnhancers: ['guards']\` is enabled in \`GraphQLModule\` options, so object-level checks in the service are the more reliable choice there.`,
    },
  ],

  internals: `The **context** is the third resolver argument. graphql-js does not create it: the server calls your context factory once per operation (per HTTP request, or per WebSocket connection/operation for subscriptions) and passes the same object to every resolver in that execution. That is why it is the right place for the viewer and request-scoped DataLoaders, and why mutating it from one resolver affects others.

Schema directives have **no runtime behaviour on their own**. Only the built-in executable directives (\`@skip\`, \`@include\`) and \`@deprecated\`/\`@specifiedBy\`/\`@oneOf\` are understood by graphql-js. A custom \`@auth\` works because a transformer walks the schema at startup and wraps each annotated field's \`resolve\` function, so the check runs during field execution like any other resolver code.

In NestJS, each \`@Query\`/\`@Mutation\`/\`@ResolveField\` method is turned into a resolver function that runs the enhancer chain (guards, interceptors, pipes) before your method. Guards receive an \`ExecutionContext\` whose \`getType()\` returns \`'graphql'\`; \`GqlExecutionContext.create\` re-indexes its arguments as \`[root, args, context, info]\`. Passport's \`AuthGuard\` calls \`getRequest()\` to find the request it should authenticate and attaches the result as \`req.user\`.

For \`graphql-ws\`, \`onConnect\` runs when the \`ConnectionInit\` message arrives; returning \`false\` makes the server close the socket with code 4403 (Forbidden). Subsequent \`Subscribe\` messages execute with the context built from that connection, and every published event runs the subscription's resolver (and any \`filter\`) with that same context.`,

  mistakes: [
    {
      title: "Checking permissions only on the root field",
      explanation: `Protecting \`Query.post\` but not \`Comment.post\`, \`User.posts\` or \`node(id:)\` lets clients reach the object through another edge. Put the rule in the data access or service function that every path uses.`,
      wrong: {
        language: "javascript",
        code: `Query: {
  post: (_p, { id }, { viewer }) => {
    const post = db.posts.find(id);
    if (post.status === "DRAFT" && post.authorId !== viewer?.id) return null;
    return post;
  },
},
Comment: {
  post: (comment) => db.posts.find(comment.postId), // leaks drafts
},`,
      },
      right: {
        language: "javascript",
        code: `Query: {
  post: (_p, { id }, { viewer, posts }) => posts.findVisible(viewer, id),
},
Comment: {
  post: (comment, _a, { viewer, posts }) => posts.findVisible(viewer, comment.postId),
},`,
      },
    },
    {
      title: "Sharing a DataLoader across requests",
      explanation: `A module-level loader caches results from the first viewer and returns them to the next one, bypassing per-viewer filtering and serving stale data. Create loaders in the context factory for each request.`,
      wrong: {
        language: "javascript",
        code: `const postLoader = new DataLoader(batchLoadVisiblePosts); // module scope

const server = new ApolloServer({ typeDefs, resolvers });`,
      },
      right: {
        language: "javascript",
        code: `context: async ({ req }) => {
  const viewer = await authenticate(req);
  return { viewer, postLoader: new DataLoader((ids) => batchLoadVisiblePosts(viewer, ids)) };
},`,
      },
    },
    {
      title: "Restricted non-null fields",
      explanation: `If \`User.email: String!\` throws \`FORBIDDEN\` for other users, the null propagates and wipes out the whole \`User\` (and possibly more). Restricted fields should be nullable.`,
    },
    {
      title: "Authenticating subscriptions only via HTTP headers",
      explanation: `Browsers cannot set custom headers on WebSocket connections, so a guard that reads \`req.headers.authorization\` sees nothing for subscriptions. Read credentials from \`connectionParams\` in \`onConnect\` (NestJS: the \`subscriptions['graphql-ws'].onConnect\` option) and re-check access per event.`,
    },
    {
      title: "Treating disabled introspection as security",
      explanation: `Turning off introspection hides the schema from casual browsing, but field names can still be guessed or found in client bundles, and some servers suggest field names in validation errors ("Did you mean ...?"). Every field must still be authorized.`,
    },
  ],

  bestPractices: [
    "Authenticate once per request in the context factory; never parse tokens in resolvers.",
    "Distinguish missing credentials (anonymous viewer) from invalid ones (UNAUTHENTICATED, HTTP 401).",
    "Put object-level rules in the business layer and call it from every resolver that returns that type, including `node`.",
    "Make restricted fields nullable and return `null` for both not-found and not-allowed lookups by ID.",
    "Create DataLoaders per request so caches never cross viewers.",
    "Use directives or guards for coarse rules (signed in, role, scope) and keep them visible in code review.",
    "Authenticate WebSocket subscriptions in `onConnect` and filter each published event per subscriber.",
    "Expose `viewerCan...` capability fields so clients do not reimplement permissions.",
  ],

  interview: [
    {
      question: "Where should authorization logic live in a GraphQL server, and why?",
      answer: `In the business/domain layer that resolvers call, not in the resolvers themselves. The graph offers many paths to the same object (\`post\`, \`node\`, \`Comment.post\`, mutation payloads, search), and only a shared service or data-access function guarantees the same rule runs on each. It is also reusable by REST endpoints and jobs and testable without GraphQL. Directives or guards complement it for coarse rules like "must be signed in".`,
      level: "intermediate",
    },
    {
      question: "How do you authenticate GraphQL subscriptions?",
      answer: `Over WebSockets with \`graphql-ws\`, the client sends credentials in \`connectionParams\` of the \`ConnectionInit\` message. The server verifies them in \`onConnect\`, rejecting with \`false\` (socket closes with 4403), and builds a context for the connection. Because the socket is long-lived, I also check authorization per event (in \`filter\` or the resolver), close sockets when tokens expire, and handle revoked permissions. With SSE-based subscriptions, normal HTTP headers and cookies work.`,
      level: "advanced",
    },
    {
      question: "How do NestJS guards work with GraphQL resolvers?",
      answer: `Guards receive a generic \`ExecutionContext\`. For GraphQL you convert it with \`GqlExecutionContext.create(context)\` and use \`getContext().req\` (or \`getArgs()\`, \`getInfo()\`). For Passport's \`AuthGuard('jwt')\` you subclass it and override \`getRequest()\` to return the GraphQL request. A custom param decorator such as \`@CurrentUser()\` uses the same conversion. Guards apply with \`@UseGuards\` on resolvers or globally via \`APP_GUARD\`.`,
      level: "intermediate",
    },
    {
      question: "Should an unauthorized field return null or an error?",
      answer: `It depends on what the client needs to know. Returning \`null\` hides existence and keeps the response clean, which is right for lookups by ID and sensitive fields. Throwing \`FORBIDDEN\` makes the denial explicit (useful when the UI should prompt for an upgrade or sign-in). Either way the field must be nullable, or the error would null out its parent.`,
      level: "intermediate",
    },
  ],

  exercises: [
    {
      id: "visible-posts-loader",
      kind: "code",
      language: "javascript",
      title: "Authorize inside a batch loader",
      difficulty: "medium",
      prompt: `A DataLoader batch function receives many post IDs at once. Implement \`loadVisiblePosts(viewer, ids, rows)\` that returns an array **the same length and order as \`ids\`**, where each element is the post from \`rows\` (an array of \`{ id, status, authorId }\`) or \`null\` if it does not exist or the viewer may not see it.

Rules: \`PUBLISHED\` posts are visible to everyone (including \`viewer === null\`). \`DRAFT\` posts are visible to their author and to viewers whose \`roles\` include \`"EDITOR"\`.`,
      requirements: [
        "Return one entry per requested id, in the same order",
        "Return null for missing posts",
        "Return null for posts the viewer may not see",
        "Handle an anonymous (null) viewer",
      ],
      starter: `function loadVisiblePosts(viewer, ids, rows) {
  return rows;
}`,
      hints: [
        "Build a Map from id to row first so lookups are O(1).",
        "Write a separate canView(viewer, post) function and map ids through it.",
        "Use optional chaining for the anonymous viewer: viewer?.roles.",
      ],
      solution: `function canView(viewer, post) {
  if (post.status === "PUBLISHED") return true;
  if (!viewer) return false;
  return viewer.id === post.authorId || viewer.roles.includes("EDITOR");
}

function loadVisiblePosts(viewer, ids, rows) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.map((id) => {
    const post = byId.get(id);
    return post && canView(viewer, post) ? post : null;
  });
}`,
      tests: [
        {
          description: "anonymous viewer sees only published posts",
          call: `loadVisiblePosts(null, ["a", "b"], [{ id: "b", status: "DRAFT", authorId: "u1" }, { id: "a", status: "PUBLISHED", authorId: "u1" }]).map(p => p && p.id)`,
          expected: ["a", null],
        },
        {
          description: "author sees own draft",
          call: `loadVisiblePosts({ id: "u1", roles: [] }, ["b"], [{ id: "b", status: "DRAFT", authorId: "u1" }]).map(p => p && p.id)`,
          expected: ["b"],
        },
        {
          description: "missing ids give null and order is kept",
          call: `loadVisiblePosts({ id: "u9", roles: [] }, ["x", "a"], [{ id: "a", status: "PUBLISHED", authorId: "u1" }]).map(p => p && p.id)`,
          expected: [null, "a"],
          hidden: true,
        },
        {
          description: "editor sees any draft; other users do not",
          call: `[{ id: "u2", roles: ["EDITOR"] }, { id: "u3", roles: [] }].map(v => loadVisiblePosts(v, ["b"], [{ id: "b", status: "DRAFT", authorId: "u1" }])[0] !== null)`,
          expected: [true, false],
          hidden: true,
        },
      ],
      explanation: `Batch functions must return results aligned with the requested keys, so missing and forbidden rows both become \`null\`. Applying the rule here means every resolver that loads posts through this loader is protected automatically. Because the result depends on the viewer, the loader must be created per request (module 2 covers DataLoader in depth).`,
    },
    {
      id: "auth-plan",
      kind: "self-check",
      language: "typescript",
      title: "Secure a blog API end to end",
      difficulty: "hard",
      prompt: `You are reviewing a NestJS 11 GraphQL blog API with \`Query.post\`, \`Query.node\`, \`User.posts\`, \`Comment.post\`, \`Mutation.publishPost\` and \`Subscription.commentAdded(postId:)\`. Drafts must be visible only to authors and editors; \`User.email\` only to the user and admins; only authors may publish their posts. Write the authorization plan and the key code: context setup, a guard, the service rule, and the subscription auth.`,
      requirements: [
        "Authenticate HTTP requests and WebSocket connections",
        "Centralise the draft visibility rule and use it from every Post path",
        "Protect User.email at field level",
        "Authorize publishPost against the specific post",
        "Filter subscription events per subscriber",
      ],
      checklist: [
        "`GraphQLModule.forRoot` context passes `req` for HTTP and builds a viewer from `connectionParams` in the `graphql-ws` `onConnect`",
        "A guard (or Passport `AuthGuard` subclass) uses `GqlExecutionContext.create(context).getContext().req`",
        "`PostsService.findVisible(viewer, id)` (or a per-request loader) is called from `post`, `node`, `User.posts` and `Comment.post`",
        "`User.email` is nullable and returns null unless viewer is that user or has ADMIN",
        "`publishPost` loads the post and throws FORBIDDEN (or returns a userError) unless viewer is its author",
        "`commentAdded` checks on connect that the viewer may see the post and filters each event with the same rule",
      ],
      hints: [
        "List every resolver that can return a Post; each must go through one function.",
        "For subscriptions, think about both subscribe time and each published event.",
      ],
      solution: `// app.module.ts
GraphQLModule.forRoot<ApolloDriverConfig>({
  driver: ApolloDriver,
  autoSchemaFile: true,
  context: ({ req, extra }) => (req ? { req } : { req: { user: extra.user } }),
  subscriptions: {
    "graphql-ws": {
      onConnect: async (ctx) => {
        const token = ctx.connectionParams?.authToken;
        if (typeof token !== "string") return false;
        (ctx.extra as any).user = await verifyAccessToken(token);
      },
    },
  },
});

// auth/gql-jwt.guard.ts
@Injectable()
export class GqlJwtAuthGuard extends AuthGuard("jwt") {
  getRequest(context: ExecutionContext) {
    return GqlExecutionContext.create(context).getContext().req;
  }
}

// posts/posts.service.ts
canView(viewer: User | null, post: Post) {
  return post.status === "PUBLISHED" || (!!viewer && (viewer.id === post.authorId || viewer.roles.includes("EDITOR")));
}
async findVisible(viewer: User | null, id: string) {
  const post = await this.repo.findOneBy({ id });
  return post && this.canView(viewer, post) ? post : null;
}
async publish(viewer: User, id: string) {
  const post = await this.repo.findOneBy({ id });
  if (!post || !this.canView(viewer, post)) throw new GraphQLError("Post not found", { extensions: { code: "NOT_FOUND" } });
  if (post.authorId !== viewer.id) throw new GraphQLError("Only the author can publish", { extensions: { code: "FORBIDDEN" } });
  return this.repo.save({ ...post, status: "PUBLISHED" });
}

// users/users.resolver.ts
@ResolveField(() => String, { nullable: true })
email(@Parent() user: User, @CurrentUser() viewer?: User) {
  return viewer && (viewer.id === user.id || viewer.roles.includes("ADMIN")) ? user.email : null;
}

// comments/comments.resolver.ts
@Subscription(() => Comment, {
  filter: async function (this: CommentsResolver, payload, variables, context) {
    const post = await this.posts.findVisible(context.req.user, payload.commentAdded.postId);
    return payload.commentAdded.postId === variables.postId && post !== null;
  },
})
async commentAdded(@Args("postId") postId: string, @CurrentUser() viewer: User) {
  if (!(await this.posts.findVisible(viewer, postId))) throw new GraphQLError("Post not found", { extensions: { code: "NOT_FOUND" } });
  return this.pubSub.asyncIterableIterator("commentAdded");
}`,
      explanation: `Authentication happens once per HTTP request (Passport via the guard) or once per socket (\`onConnect\`). One service rule protects every path to a post, including \`node\` and nested relations. Field-level rules handle \`email\`. The subscription is checked both when subscribing and per event, because permissions can change while the socket is open. (\`asyncIterableIterator\` is the method name in graphql-subscriptions v3; older versions used \`asyncIterator\`.)`,
    },
  ],

  quiz: [
    {
      id: "auth-where",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Where should a GraphQL server verify the JWT from the Authorization header?",
      options: ["In every resolver that needs the user", "Once per request in the context factory (or HTTP middleware)", "In a custom scalar", "In the client"],
      answer: 1,
      explanation: "The context is built once per request and shared by all resolvers, so verification happens once and the viewer is available everywhere.",
    },
    {
      id: "auth-leak",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Drafts are protected in `Query.post`. Which query still leaks a draft title?",
      code: {
        language: "javascript",
        code: `Query: { post: (_, { id }, { viewer }) => findVisiblePost(viewer, id) },
Comment: { post: (comment) => db.posts.byId(comment.postId) },`,
      },
      options: ["`{ post(id: \"p2\") { title } }`", "`{ comment(id: \"c1\") { post { title } } }`", "`{ __typename }`", "None; the rule is enforced"],
      answer: 1,
      explanation: "`Comment.post` loads the post directly, skipping the visibility rule. Every path must call the shared rule.",
    },
    {
      id: "auth-gql-context",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "In a NestJS guard, which call converts the generic context for GraphQL? `________.create(context).getContext().req`",
      accepted: ["GqlExecutionContext"],
      explanation: "`GqlExecutionContext.create(context)` exposes `getContext()`, `getArgs()`, `getInfo()` and `getRoot()` for GraphQL resolvers.",
    },
    {
      id: "auth-ws",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Once a WebSocket subscription has been authorized at connection time, every event published to it can safely be delivered without further checks.",
      answer: false,
      explanation: "Events may concern objects the subscriber cannot see, and permissions or tokens can change during a long-lived connection. Filter per event and expire sockets with tokens.",
    },
    {
      id: "auth-loader",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Users occasionally see another user's private drafts in a list. Which causes are plausible?",
      options: ["A DataLoader created at module scope and shared across requests", "A nested resolver that reads the database directly without the visibility rule", "Restricted fields declared as nullable", "`node(id:)` returning objects without calling the type's access rule"],
      answers: [0, 1, 3],
      explanation: "A shared loader caches across viewers, and any path that bypasses the shared rule leaks. Nullable restricted fields are the recommended design, not a cause.",
    },
  ],

  recap: [
    "Authentication happens once per request (or per socket) and puts the viewer in the context.",
    "Authorization lives in the business layer and is reused by every resolver that returns a type, including `node`.",
    "Type-level rules hide whole objects; field-level rules restrict individual nullable fields.",
    "Directives and NestJS guards (via `GqlExecutionContext`) handle coarse rules; object rules stay in services.",
    "Subscriptions authenticate via `connectionParams` in `onConnect` and filter every event.",
    "Per-request DataLoaders, generic not-found messages and nullable restricted fields prevent leaks.",
  ],

  flashcards: [
    { id: "fc-auth-1", kind: "concept", front: "Authentication vs authorization in GraphQL", back: "Authn: verify credentials once per request into `context.viewer`. Authz: business-layer rules deciding what that viewer may read or do." },
    { id: "fc-auth-2", kind: "syntax", front: "Get the request in a NestJS GraphQL guard", back: "`GqlExecutionContext.create(context).getContext().req`" },
    { id: "fc-auth-3", kind: "concept", front: "How are graphql-ws subscriptions authenticated?", back: "Credentials in `connectionParams` of ConnectionInit, verified in `onConnect` (return false to close with 4403)." },
    { id: "fc-auth-4", kind: "mistake", front: "Module-scoped DataLoader with per-user filtering", back: "Caches leak across viewers. Create loaders per request in the context." },
    { id: "fc-auth-5", kind: "concept", front: "Why make restricted fields nullable?", back: "Denying a non-null field nulls its parent via propagation; nullable fields fail locally." },
  ],

  references: [
    { label: "GraphQL Learn: Authorization", url: "https://graphql.org/learn/authorization/" },
    { label: "NestJS: GraphQL other features (guards, execution context)", url: "https://docs.nestjs.com/graphql/other-features" },
    { label: "Apollo Server: Authentication and authorization", url: "https://www.apollographql.com/docs/apollo-server/security/authentication" },
    { label: "graphql-ws protocol", url: "https://github.com/enisdenjo/graphql-ws/blob/master/PROTOCOL.md" },
    { label: "Apollo Federation: Authorization directives", url: "https://www.apollographql.com/docs/graphos/routing/security/authorization" },
  ],
};

export default authenticationAndAuthorization;
