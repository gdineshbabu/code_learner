import type { Lesson } from "@/types/content";

const templateLiteralTypes: Lesson = {
  slug: "template-literal-types",
  title: "Template Literal Types: Computing with Strings in the Type System",
  level: "advanced",
  minutes: 30,
  summary: "Build and parse string literal types with template syntax, intrinsic string types and `infer`, from event names to route parameters.",
  objectives: [
    "Build string literal unions with template literal types",
    "Use the intrinsic types `Uppercase`, `Lowercase`, `Capitalize` and `Uncapitalize`",
    "Combine template literals with mapped types to generate keys such as `onClick`",
    "Parse strings at the type level with `infer`, for example extracting route parameters",
  ],
  keyConcepts: ["Template literal type", "Union cross product", "Intrinsic string types", "Pattern literal types", "infer in template literals", "Route parameter extraction"],

  what: `**Template literal types** (TypeScript 4.1+) use the same backtick syntax as JavaScript template strings, but at the type level:

\`\`\`ts
type Lang = "en" | "fr";
type Key = \`greeting_\${Lang}\`; // "greeting_en" | "greeting_fr"
\`\`\`

They produce **string literal types** from other types. When a placeholder holds a union, the result is the union of every combination. Placeholders can also hold \`string\`, \`number\` or \`bigint\`, creating **pattern types** such as \`/users/\${number}\` that match infinitely many strings.

TypeScript also provides four **intrinsic** string-manipulation types implemented inside the compiler: \`Uppercase<S>\`, \`Lowercase<S>\`, \`Capitalize<S>\` and \`Uncapitalize<S>\`. Combined with conditional types and \`infer\`, template literal types can even **parse** strings.`,

  why: `Many JavaScript APIs encode structure in strings: event names (\`"user:created"\`), CSS values (\`"12px"\`), i18n keys (\`"checkout.button.pay"\`), route paths (\`"/users/:id"\`), environment variable names, SQL-ish column paths. Before template literal types, all of these were just \`string\`, so typos compiled fine and only failed at runtime.

With template literal types, frameworks type these strings precisely: Express and Hono infer \`req.params.id\` from \`"/users/:id"\`, i18n libraries autocomplete translation keys, event emitters derive \`onUserCreated\` handler names from event names, and design systems restrict spacing tokens to \`\${number}px\`.`,

  how: `The checker treats a template literal type as a sequence of fixed text spans and type placeholders:

1. **Construction.** If every placeholder is a literal (or a union of literals), the checker computes the **cross product** and produces a union of string literal types. \`\${"a" | "b"}-\${1 | 2}\` becomes \`"a-1" | "a-2" | "b-1" | "b-2"\`. Large cross products are capped (a union over 100,000 members is an error).
2. **Patterns.** If a placeholder is \`string\`, \`number\`, \`bigint\` (or similar non-literal types), the result stays a **pattern** type. A string literal is assignable to it if it can be split to match: \`"/users/42"\` matches \`/users/\${number}\`, \`"/users/abc"\` does not.
3. **Inference.** In \`S extends \${infer Head}/\${infer Tail} ? ...\`, the checker matches fixed spans left to right; each \`infer\` placeholder takes the shortest match except the last, which takes the rest. Recursion lets you split strings repeatedly.

Everything is erased: runtime code still works with plain strings, so runtime helpers must perform the same transformation the types describe.`,

  subtopics: [
    {
      title: "Building unions from combinations",
      body: `Each union in a placeholder multiplies the result. This is ideal for describing finite string vocabularies without listing every value by hand, but be careful: three placeholders with ten members each already produce 1,000 literal types, which slows down the checker and makes error messages long.

Placeholders accept \`string\`, \`number\`, \`bigint\`, \`boolean\`, \`null\`, \`undefined\` and literal types of those. Numbers are formatted the same way JavaScript would print them.`,
      code: {
        language: "typescript",
        code: `type Size = "sm" | "md" | "lg";
type Variant = "primary" | "ghost";
type ButtonClass = \`btn-\${Variant}-\${Size}\`;
// "btn-primary-sm" | "btn-primary-md" | "btn-primary-lg" | "btn-ghost-sm" | "btn-ghost-md" | "btn-ghost-lg"

type Px = \`\${number}px\`;
const ok: Px = "12px";
// const bad: Px = "12em";
// error TS2322: Type '"12em"' is not assignable to type '\`\${number}px\`'.`,
      },
    },
    {
      title: "Intrinsic string manipulation types",
      body: `\`Uppercase\`, \`Lowercase\`, \`Capitalize\` and \`Uncapitalize\` are declared in \`lib.es5.d.ts\` with the special \`intrinsic\` keyword: the compiler implements them directly (using JavaScript's \`toUpperCase\`/\`toLowerCase\`, not locale-aware). They distribute over unions and leave pattern types like \`string\` unchanged in meaning (\`Uppercase<string>\` is \`Uppercase<string>\`, a pattern of all-uppercase strings).`,
      code: {
        language: "typescript",
        code: `type E = "click" | "keyDown";
type A = Uppercase<E>;     // "CLICK" | "KEYDOWN"
type B = Capitalize<E>;    // "Click" | "KeyDown"
type C = Uncapitalize<"Hello">; // "hello"
type Handler = \`on\${Capitalize<E>}\`; // "onClick" | "onKeyDown"`,
      },
    },
    {
      title: "Template literals inside mapped types",
      body: `Key remapping (\`as\`) plus template literals generates whole APIs from a list of names. A classic pattern is deriving handler props (\`onChange\`, \`onBlur\`) or getters from a source type. The \`string & K\` intersection filters out \`number\` and \`symbol\` keys so they can be used in a template.`,
      code: {
        language: "typescript",
        code: `interface Events {
  open: { at: Date };
  close: { reason: string };
}

type Handlers<T> = {
  [K in keyof T as \`on\${Capitalize<string & K>}\`]: (payload: T[K]) => void;
};

type EventHandlers = Handlers<Events>;
// { onOpen: (payload: { at: Date }) => void; onClose: (payload: { reason: string }) => void }`,
      },
    },
    {
      title: "Parsing strings with infer",
      body: `Conditional types can match a string against a template pattern and capture pieces with \`infer\`. Combined with recursion, this parses route paths, dotted paths or CSV-like strings into unions or tuples at compile time. This is how routers such as Hono and Express 5's typings infer \`req.params\` from a path literal.

Keep the input strings short: each recursion step is an instantiation, and very long literals can hit TS2589.`,
      code: {
        language: "typescript",
        code: `type RouteParams<Path extends string> =
  Path extends \`\${string}:\${infer Param}/\${infer Rest}\`
    ? Param | RouteParams<Rest>
    : Path extends \`\${string}:\${infer Param}\`
      ? Param
      : never;

type P = RouteParams<"/orgs/:orgId/users/:userId">; // "orgId" | "userId"
type Params = { [K in P]: string };                  // { orgId: string; userId: string }`,
      },
    },
  ],

  syntax: {
    body: "Template literal types mirror JavaScript template strings; placeholders contain types, not values.",
    code: {
      language: "typescript",
      code: `type Greeting = \`hello \${string}\`;                  // pattern: any string starting with "hello "
type Id = \`\${"user" | "order"}_\${number}\`;            // "user_\${number}" | "order_\${number}"
type Upper = Uppercase<"get">;                         // "GET"
type Getter<K extends string> = \`get\${Capitalize<K>}\`;  // Getter<"name"> = "getName"

// parsing with infer
type Split<S extends string, D extends string> =
  S extends \`\${infer Head}\${D}\${infer Tail}\` ? [Head, ...Split<Tail, D>] : [S];
type Parts = Split<"a.b.c", ".">;                    // ["a", "b", "c"]`,
    },
  },

  examples: [
    {
      id: "css-units",
      title: "Pattern types for CSS lengths",
      level: "basic",
      language: "typescript",
      runnable: true,
      code: `type Length = \`\${number}px\` | \`\${number}rem\` | "auto";

function isLength(value: string): value is Length {
  return value === "auto" || /^-?\\d+(\\.\\d+)?(px|rem)$/.test(value);
}

function spacing(value: Length): string {
  return "margin: " + value + ";";
}

console.log(spacing("16px"));
console.log(spacing("1.5rem"));
// spacing("16 px");
// error TS2345: Argument of type '"16 px"' is not assignable to parameter of type 'Length'.

const fromUser = "2em";
console.log(isLength(fromUser) ? spacing(fromUser) : "invalid: " + fromUser);`,
      expectedOutput: `margin: 16px;
margin: 1.5rem;
invalid: 2em`,
      explanation: "Literal arguments are checked against the pattern at compile time. Strings that arrive at runtime (user input, config files) are plain `string`, so the type guard `isLength` performs the equivalent regular-expression check and narrows the value to `Length` when it passes.",
    },
    {
      id: "handler-names",
      title: "Generating handler names with Capitalize",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `type EventName = "click" | "focus" | "keyDown";
type HandlerName<E extends string> = \`on\${Capitalize<E>}\`; // "onClick" | "onFocus" | "onKeyDown"

function handlerName<E extends EventName>(event: E): HandlerName<E> {
  return ("on" + event[0].toUpperCase() + event.slice(1)) as HandlerName<E>;
}

const props: Partial<Record<HandlerName<EventName>, () => string>> = {
  onClick: () => "clicked",
  onKeyDown: () => "key pressed",
};

for (const event of ["click", "focus", "keyDown"] as const) {
  const name = handlerName(event);
  console.log(name, "->", props[name]?.() ?? "no handler");
}`,
      expectedOutput: `onClick -> clicked
onFocus -> no handler
onKeyDown -> key pressed`,
      explanation: "`HandlerName<E>` computes the handler key from the event name, and `Record` over that union gives a props object that only accepts valid handler names (`onClik` would be an excess-property error). The runtime function performs the same capitalisation; its return type ties each call to the exact key, so `props[name]` is type-checked.",
    },
    {
      id: "route-params",
      title: "Extracting route params from a path",
      level: "advanced",
      language: "typescript",
      runnable: true,
      code: `type RouteParams<Path extends string> =
  Path extends \`\${string}:\${infer Param}/\${infer Rest}\`
    ? { [K in Param | keyof RouteParams<Rest>]: string }
    : Path extends \`\${string}:\${infer Param}\`
      ? { [K in Param]: string }
      : {};

function matchRoute<P extends string>(pattern: P, url: string): RouteParams<P> | null {
  const patternParts = pattern.split("/");
  const urlParts = url.split("/");
  if (patternParts.length !== urlParts.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < patternParts.length; i++) {
    const part = patternParts[i];
    if (part.startsWith(":")) params[part.slice(1)] = decodeURIComponent(urlParts[i]);
    else if (part !== urlParts[i]) return null;
  }
  return params as RouteParams<P>;
}

const m = matchRoute("/orgs/:orgId/users/:userId", "/orgs/acme/users/42");
// typeof m: { orgId: string; userId: string } | null
console.log(m);
console.log(m?.userId);
console.log(matchRoute("/orgs/:orgId", "/teams/acme"));`,
      expectedOutput: `{ orgId: 'acme', userId: '42' }
42
null`,
      explanation: "The type recursively splits the pattern on `:` and `/` to collect parameter names, then maps them to `string` properties. Writing `m?.userUd` would be a compile error. The runtime matcher splits the same way; the single cast at the end connects the two. Express 5 and Hono ship similar types for `req.params`.",
    },
    {
      id: "i18n-keys",
      title: "Real-world: type-safe dotted translation keys",
      level: "real-world",
      language: "typescript",
      runnable: true,
      code: `const messages = {
  checkout: { title: "Checkout", pay: "Pay now" },
  cart: { empty: "Your cart is empty" },
} as const;

// Builds "checkout.title" | "checkout.pay" | "cart.empty"
type DotPaths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : \`\${K}.\${DotPaths<T[K]>}\`;
}[keyof T & string];

type MessageKey = DotPaths<typeof messages>;

function t(key: MessageKey): string {
  let node: unknown = messages;
  for (const part of key.split(".")) {
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : key;
}

console.log(t("checkout.pay"));
console.log(t("cart.empty"));
// t("cart.full");
// error TS2345: Argument of type '"cart.full"' is not assignable to parameter of type 'MessageKey'.`,
      expectedOutput: `Pay now
Your cart is empty`,
      explanation: "`as const` keeps the message object's literal structure; `DotPaths` walks it recursively, joining keys with template literals, and indexing with `[keyof T & string]` collects the leaves into a union. Editors autocomplete every valid key, and removing a message from the object makes every stale `t(...)` call a compile error.",
    },
  ],

  internals: `### Representation in the checker

- A template literal type is stored as \`texts: string[]\` plus \`types: Type[]\` (one fewer type than texts). \`a\${X}b\` is \`texts = ["a", "b"]\`, \`types = [X]\`.
- **Normalisation.** When all placeholders are literal unions, the checker expands the cross product eagerly into a union of string literals. If the union would exceed 100,000 members, it reports *TS2590: Expression produces a union type that is too complex to represent*.
- **Assignability to patterns.** \`isTypeMatchedByTemplateLiteralType\` tries to split the source literal at the fixed text spans and checks each captured slice against its placeholder (for \`\${number}\` the slice must round-trip as a numeric string, roughly \`(+s).toString() === s\` after normalisation).
- **Inference.** \`inferTypesFromTemplateLiteralType\` matches left to right; each \`infer\` placeholder is followed by a fixed span (or another placeholder, in which case it takes a single character), and the last one receives the remaining text.
- **Intrinsics.** \`Uppercase\` and friends are declared as \`type Uppercase<S extends string> = intrinsic;\` and handled by \`getStringMappingType\`, which applies \`toUpperCase\`/\`toLowerCase\` to literal types and keeps a symbolic mapping for patterns.

None of this exists at runtime: the emitted JavaScript only contains the string operations you wrote.`,

  mistakes: [
    {
      title: "Forgetting that keyof can contain numbers and symbols",
      explanation: "Template placeholders cannot hold `symbol`. Intersect with `string` first.",
      wrong: { language: "typescript", code: `type Prefixed<T> = { [K in keyof T as \`x_\${K}\`]: T[K] }; // error TS2322` },
      right: { language: "typescript", code: `type Prefixed<T> = { [K in keyof T as \`x_\${string & K}\`]: T[K] };` },
    },
    {
      title: "Exploding unions with cross products",
      explanation: "Every union placeholder multiplies the size of the result. Large combinations slow the editor and can hit TS2590. Prefer a pattern (`${string}`) or a smaller vocabulary when exhaustive literals are not needed.",
      wrong: { language: "typescript", code: `type Color = \`#\${Hex}\${Hex}\${Hex}\${Hex}\${Hex}\${Hex}\`; // 16^6 = 16.7M members: TS2590` },
      right: { language: "typescript", code: `type Color = \`#\${string}\`;   // pattern + runtime validation with a regex` },
    },
    {
      title: "Trusting a pattern type for runtime strings",
      explanation: "A `string` from user input is not assignable to `${number}px` and a cast would skip validation. Write a type guard that checks the format at runtime.",
      wrong: { language: "typescript", code: `const width = input.value as \`\${number}px\`; // unchecked` },
      right: { language: "typescript", code: `if (isPx(input.value)) setWidth(input.value); // guard: value is \`\${number}px\`` },
    },
  ],

  bestPractices: [
    "Use template literal types to describe string vocabularies (events, CSS units, keys) instead of plain `string`.",
    "Derive strings from a single source (`as const` objects, unions) so adding a value updates every derived name.",
    "Pair pattern types with runtime type guards for strings that come from outside the program.",
    "Keep recursive string parsers short and tail-recursive; long inputs hurt editor performance.",
    "Prefer `string & K` when interpolating `keyof T` to avoid number/symbol key errors.",
  ],

  interview: [
    {
      question: "What are template literal types and what do they produce for unions?",
      answer: "Types written with template string syntax that produce string literal types. With unions in placeholders they produce the cross product of all combinations. With `string`/`number` placeholders they produce pattern types that match many strings.",
      level: "intermediate",
    },
    {
      question: "How would you type route parameters from a path string like `/users/:id`?",
      answer: "Use a recursive conditional type with `infer` over template literals: match `${string}:${infer Param}/${infer Rest}` to capture a parameter and recurse into the rest, with a base case for a trailing `:${infer Param}`. Map the resulting union to `{ [K in Params]: string }`. Routers like Hono and Express 5 typings use this approach.",
      level: "advanced",
    },
    {
      question: "What are the intrinsic string types?",
      answer: "`Uppercase`, `Lowercase`, `Capitalize` and `Uncapitalize`. They are declared with the `intrinsic` keyword and implemented inside the compiler. They distribute over unions and are commonly used with template literals in key remapping.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "camel-to-kebab",
      title: "camelCase to kebab-case, typed and runtime",
      difficulty: "medium",
      language: "typescript",
      prompt: `The type below converts camelCase literals to kebab-case:

\`\`\`ts
type Kebab<S extends string> = S extends \`\${infer C}\${infer Rest}\`
  ? \`\${C extends Uppercase<C> ? (C extends Lowercase<C> ? C : \`-\${Lowercase<C>}\`) : C}\${Kebab<Rest>}\`
  : S;
\`\`\`

Implement the runtime function \`camelToKebab<S extends string>(s: S): Kebab<S>\` so that it produces the same strings: each uppercase letter becomes \`-\` plus its lowercase form; other characters are unchanged.`,
      requirements: ["Insert `-` before every uppercase letter and lowercase it", "Leave digits and other characters unchanged", "Return type `Kebab<S>`"],
      input: `camelToKebab("backgroundColor")`,
      expectedOutput: "background-color",
      starter: `type Kebab<S extends string> = S extends \`\${infer C}\${infer Rest}\`
  ? \`\${C extends Uppercase<C> ? (C extends Lowercase<C> ? C : \`-\${Lowercase<C>}\`) : C}\${Kebab<Rest>}\`
  : S;

function camelToKebab<S extends string>(s: S): Kebab<S> {
  return s as Kebab<S>;
}
`,
      hints: [
        "A character is uppercase-only when `c !== c.toLowerCase()`.",
        "Use `s.replace(/[A-Z]/g, (c) => \"-\" + c.toLowerCase())` or loop over characters.",
        "Cast the final string to `Kebab<S>` once.",
      ],
      tests: [
        { description: "two words", call: `camelToKebab("backgroundColor")`, expected: "background-color" },
        { description: "several humps", call: `camelToKebab("borderTopLeftRadius")`, expected: "border-top-left-radius" },
        { description: "no capitals", call: `camelToKebab("color")`, expected: "color" },
        { description: "digits unchanged", call: `camelToKebab("h1Title")`, expected: "h1-title", hidden: true },
      ],
      solution: `type Kebab<S extends string> = S extends \`\${infer C}\${infer Rest}\`
  ? \`\${C extends Uppercase<C> ? (C extends Lowercase<C> ? C : \`-\${Lowercase<C>}\`) : C}\${Kebab<Rest>}\`
  : S;

function camelToKebab<S extends string>(s: S): Kebab<S> {
  let out = "";
  for (const c of s) {
    out += c !== c.toLowerCase() ? "-" + c.toLowerCase() : c;
  }
  return out as Kebab<S>;
}`,
      explanation: "The type processes one character per recursion step: `infer C` takes a single character because another placeholder follows it. Characters that equal both their uppercase and lowercase forms (digits, symbols) are kept. The runtime loop applies the same rule, so `camelToKebab(\"borderTop\")` has the literal type `\"border-top\"` and the value `\"border-top\"`.",
    },
    {
      kind: "code",
      id: "extract-params",
      title: "Extract parameter names from a route",
      difficulty: "easy",
      language: "typescript",
      prompt: "Write `extractParams<P extends string>(path: P): string[]` that returns the parameter names (without the `:`) in order of appearance, e.g. `extractParams(\"/orgs/:orgId/users/:userId\")` returns `[\"orgId\", \"userId\"]`. This is the runtime counterpart of the `RouteParams<P>` type from the lesson.",
      requirements: ["Split on `/`", "Keep segments starting with `:` and strip the colon", "Return an empty array when there are no parameters"],
      input: `extractParams("/orgs/:orgId/users/:userId")`,
      expectedOutput: "[ 'orgId', 'userId' ]",
      starter: `function extractParams<P extends string>(path: P): string[] {
  return [];
}
`,
      hints: ["`path.split(\"/\")` gives the segments.", "Filter with `s.startsWith(\":\")` and map with `s.slice(1)`."],
      tests: [
        { description: "two params", call: `extractParams("/orgs/:orgId/users/:userId")`, expected: ["orgId", "userId"] },
        { description: "no params", call: `extractParams("/health")`, expected: [] },
        { description: "param at the end", call: `extractParams("/posts/:slug")`, expected: ["slug"], hidden: true },
      ],
      solution: `function extractParams<P extends string>(path: P): string[] {
  return path
    .split("/")
    .filter((segment) => segment.startsWith(":"))
    .map((segment) => segment.slice(1));
}`,
      explanation: "The runtime logic is a simple split and filter; the type-level `RouteParams<P>` follows the same structure using `infer`. Keeping both side by side makes it easy to confirm they agree.",
    },
    {
      kind: "self-check",
      id: "type-level-strings",
      title: "Resolve template literal types",
      difficulty: "hard",
      language: "typescript",
      prompt: `Write the following types and state what each test resolves to.

\`\`\`ts
type TrimLeft<S extends string> = /* remove leading spaces */;
type Join<T extends string[], D extends string> = /* join tuple with D */;
type EventKey<T> = /* "change:<key>" for every string key of T */;

type A = TrimLeft<"   hi">;
type B = Join<["a", "b", "c"], "-">;
type C = EventKey<{ name: string; age: number }>;
type D = \`\${"x" | "y"}\${1 | 2}\`;
\`\`\``,
      requirements: ["Use recursion with `infer` for TrimLeft and Join", "Use a template literal with `keyof` for EventKey"],
      hints: [
        "TrimLeft: check whether `S` starts with a space by matching it against a template literal with a leading space followed by `${infer R}`, then recurse on `R`.",
        "Join: match `[infer H extends string, ...infer R extends string[]]` and handle the single-element case.",
      ],
      checklist: [
        "`A` resolves to `\"hi\"`",
        "`B` resolves to `\"a-b-c\"`",
        "`C` resolves to `\"change:name\" | \"change:age\"`",
        "`D` resolves to `\"x1\" | \"x2\" | \"y1\" | \"y2\"`",
      ],
      solution: `type TrimLeft<S extends string> = S extends \` \${infer R}\` ? TrimLeft<R> : S;

type Join<T extends string[], D extends string> =
  T extends [] ? "" :
  T extends [infer H extends string] ? H :
  T extends [infer H extends string, ...infer R extends string[]] ? \`\${H}\${D}\${Join<R, D>}\` :
  string;

type EventKey<T> = \`change:\${string & keyof T}\`;`,
      explanation: "TrimLeft and Join are tail-friendly recursive conditional types. `EventKey` distributes the template over the union of keys. `D` shows the cross product of two unions.",
    },
  ],

  quiz: [
    {
      id: "q-cross-product",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "How many members does this type have?",
      code: { language: "typescript", code: "type T = `${\"a\" | \"b\" | \"c\"}-${\"x\" | \"y\"}`;" },
      options: ["2", "3", "5", "6"],
      answer: 3,
      explanation: "Template literal types produce the cross product: 3 × 2 = 6 string literals.",
    },
    {
      id: "q-pattern-match",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which string literals are assignable to the pattern type `${number}px` (a template literal type)? (Select all that apply)",
      options: ["\"10px\"", "\"1.5px\"", "\"px\"", "\"10 px\"", "\"-3px\""],
      answers: [0, 1, 4],
      explanation: "The slice before `px` must be a valid numeric string: `10`, `1.5` and `-3` are; an empty string and `\"10 \"` are not.",
    },
    {
      id: "q-capitalize",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which intrinsic type turns `\"click\"` into `\"Click\"`?",
      accepted: ["Capitalize", "Capitalize<S>"],
      explanation: "`Capitalize<S>` uppercases the first character of a string literal type.",
    },
    {
      id: "q-symbol-key",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "This mapped type reports an error. What is the fix?",
      code: { language: "typescript", code: "type P<T> = { [K in keyof T as `get${K}`]: T[K] };" },
      options: ["Use `keyof T[]`", "Interpolate `string & K` instead of `K`", "Add `readonly`", "Wrap the template in `Uppercase`"],
      answer: 1,
      explanation: "`keyof T` may include `symbol`, which cannot appear in a template literal. Intersecting with `string` keeps only string keys.",
    },
    {
      id: "q-runtime-erasure",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A function whose parameter type is the pattern `${number}px` rejects `\"10em\"` at runtime when called from plain JavaScript.",
      answer: false,
      explanation: "Types are erased. JavaScript callers can pass anything; validate at runtime with a guard if the value can come from outside TypeScript.",
    },
  ],

  recap: [
    "Template literal types build string literal types; unions produce a cross product.",
    "`${string}`/`${number}` placeholders create pattern types that match many strings.",
    "`Uppercase`, `Lowercase`, `Capitalize` and `Uncapitalize` are compiler intrinsics.",
    "Mapped types + `as` + template literals generate names such as `onClick` or `getName`.",
    "`infer` inside template literals parses strings (routes, dotted paths); keep recursion shallow.",
  ],

  flashcards: [
    { id: "fc-tl-syntax", kind: "syntax", front: "Template literal type for `user_1`, `user_2`, …", back: "A template literal type with a number placeholder: `user_${number}` (inside backticks)." },
    { id: "fc-tl-cross", kind: "concept", front: "What does a union inside a template literal type produce?", back: "The cross product: one literal per combination." },
    { id: "fc-intrinsic", kind: "definition", front: "Intrinsic string types", back: "`Uppercase`, `Lowercase`, `Capitalize`, `Uncapitalize`: implemented inside the compiler." },
    { id: "fc-tl-infer", kind: "concept", front: "How does `infer` match in the pattern `${infer A}.${infer B}`?", back: "Left to right: `A` takes the shortest match up to the first `.`, `B` takes the rest." },
    { id: "fc-tl-runtime", kind: "mistake", front: "Does the pattern type `${number}px` validate user input?", back: "No. Write a runtime type guard (e.g. a regex) that narrows `string` to the pattern." },
  ],

  references: [
    { label: "TypeScript Handbook: Template Literal Types", url: "https://www.typescriptlang.org/docs/handbook/2/template-literal-types.html" },
    { label: "TypeScript 4.1 release notes", url: "https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-1.html" },
  ],
};

export default templateLiteralTypes;
