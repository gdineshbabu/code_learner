import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "specificity-and-the-cascade",
  title: "Specificity, Cascade Layers and the Cascade Algorithm",
  level: "intermediate",
  minutes: 40,
  summary: "Predict which declaration wins when several rules target the same property: origin and importance, cascade layers, specificity and order of appearance.",
  objectives: [
    "List the steps of the cascade in the order browsers apply them",
    "Calculate selector specificity as (a, b, c), including :is, :not, :has and :where",
    "Organise styles with @layer and predict how layers interact with !important",
    "Fix specificity wars without escalating to !important",
  ],
  keyConcepts: ["Cascade", "Origins (user agent, user, author)", "!important", "Cascade layers (@layer)", "Specificity (a, b, c)", "Order of appearance", "Inline styles"],

  what: `When more than one declaration sets the same property on the same element, the **cascade** decides which one wins. Conceptually, the browser collects every declaration that applies, sorts them by a fixed list of criteria and uses the first one.

**Specificity** is one of those criteria: a score computed from the selector, written as three numbers **(a, b, c)**:

- **a**: id selectors (\`#main\`)
- **b**: classes, attribute selectors and pseudo-classes (\`.card\`, \`[type]\`, \`:hover\`)
- **c**: type selectors and pseudo-elements (\`p\`, \`::before\`)

Scores are compared column by column, left to right: (1,0,0) beats (0,15,0).`,

  why: `"Why isn't my CSS applying?" is the most common CSS question, and the answer is almost always the cascade: a more specific selector elsewhere, a rule in a later file, a third-party stylesheet, or an \`!important\` somewhere.

Teams that do not understand specificity escalate: they add ids, chain classes, then sprinkle \`!important\`, creating CSS that nobody can override safely. Understanding the cascade, and using tools such as **cascade layers** (Baseline since 2022) and \`:where()\`, lets you design CSS where the intended rule wins by construction.`,

  how: `For each property of each element, the browser sorts the candidate declarations by these criteria (the first difference decides):

1. **Origin and importance.** Normal declarations: user-agent < user < author. Important declarations reverse this: author \`!important\` < user \`!important\` < user-agent \`!important\`. CSS transitions win over everything; animations beat normal declarations.
2. **Context.** Styles from an outer document beat those from a shadow tree for normal declarations (and the reverse for important ones).
3. **Element-attached styles.** Inline \`style=""\` declarations beat selector-based ones of the same origin and importance.
4. **Cascade layers.** For normal declarations, later-declared layers beat earlier ones and **unlayered styles beat all layers**. For \`!important\`, the order reverses.
5. **Specificity.** Higher (a, b, c) wins.
6. **Scope proximity.** With \`@scope\`, the rule whose scope root is closer to the element wins (newer feature, check support).
7. **Order of appearance.** The declaration that comes last in the stylesheet order wins.

If no declaration applies, the property is **inherited** (for inherited properties) or takes its **initial value**, which is the next lesson.`,

  subtopics: [
    {
      title: "Calculating specificity",
      body: `| Selector | (a, b, c) |
|---|---|
| \`*\` | (0, 0, 0) |
| \`li\` | (0, 0, 1) |
| \`ul li::marker\` | (0, 0, 3) |
| \`.nav a:hover\` | (0, 2, 1) |
| \`a[href^="http"]:not(.internal)\` | (0, 2, 1) |
| \`#nav .item > a\` | (1, 1, 1) |
| \`:is(#a, .b) p\` | (1, 0, 1) |
| \`:where(#app) .btn\` | (0, 1, 0) |

Rules: combinators and \`*\` add nothing. \`:is()\`, \`:not()\` and \`:has()\` add the specificity of their **most specific argument**. \`:where()\` adds zero. \`:nth-child(An+B of S)\` counts as a pseudo-class plus the specificity of S. Legacy single-colon pseudo-elements (\`:before\`) still count as pseudo-elements. Inline styles are not part of specificity: they win at the earlier "element-attached" step.`,
    },
    {
      title: "!important",
      body: `\`!important\` moves a declaration into a separate, higher-priority group. Among important declarations, specificity and order still apply, so two important rules fight by specificity again: escalation solves nothing.

Legitimate uses: utility classes that must always win (\`.visually-hidden\`, \`.hidden\`), overriding third-party inline styles you cannot change, and user stylesheets (user \`!important\` beats author \`!important\`, protecting accessibility preferences).`,
    },
    {
      title: "Cascade layers (@layer)",
      body: `\`@layer\` groups rules into named layers whose **order you declare once**, independently of specificity:

\`\`\`css
@layer reset, base, components, utilities;
\`\`\`

A rule in \`utilities\` beats a rule in \`components\` **even if the components selector is far more specific**, because layer order is checked before specificity. Styles not in any layer form an implicit final layer that beats all named layers (for normal declarations). Third-party CSS can be imported into a low layer: \`@import url("vendor.css") layer(vendor);\`.

With \`!important\` the order flips: an important declaration in \`reset\` beats an important one in \`utilities\`. This lets low layers protect critical defaults.`,
    },
    {
      title: "Order of appearance and source order",
      body: `When everything else ties, the last declaration wins. "Last" is the order after all stylesheets are concatenated in document order (\`<link>\`/\`<style>\` order, with \`@import\`s expanded in place). This is why the order of CSS imports in a bundler or framework matters, and why two equally specific component styles can behave differently depending on which component was imported first.`,
    },
  ],

  syntax: {
    body: "Layers, specificity and importance in one stylesheet:",
    code: {
      language: "css",
      code: `@layer reset, base, components, utilities;   /* declare order once */

@layer base {
  a { color: #1d4ed8; }                         /* (0,0,1) in base */
}
@layer components {
  .card .title a { color: #0f172a; }           /* (0,2,1) in components */
}
@layer utilities {
  .text-red { color: #dc2626; }                /* (0,1,0) but highest layer: wins */
}

.legacy a { color: purple; }                   /* unlayered: beats every layer */

.sr-only { position: absolute !important; }    /* important: separate, higher group */`,
    },
  },

  examples: [
    {
      id: "basic-specificity",
      title: "Specificity beats source order",
      level: "basic",
      language: "html",
      code: `<style>
  .note p { color: green; }   /* (0,1,1) */
  p { color: red; }           /* (0,0,1), later in the file */
</style>
<div class="note"><p>What colour am I?</p></div>`,
      explanation: "The paragraph is green. Source order only matters when specificity ties; here (0,1,1) beats (0,0,1) even though the red rule comes later.",
    },
    {
      id: "specificity-js",
      title: "Comparing specificities column by column",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `const rules = [
  { selector: "#nav a", spec: [1, 0, 1], color: "red" },
  { selector: ".nav .item .link:hover", spec: [0, 4, 0], color: "blue" },
  { selector: "nav ul li a", spec: [0, 0, 4], color: "green" },
];

function compare(x, y) {
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

const winner = rules.reduce((best, r) => (compare(r.spec, best.spec) >= 0 ? r : best));
console.log(winner.selector, "→", winner.color);
console.log(compare([0, 11, 0], [1, 0, 0]) < 0);`,
      expectedOutput: `#nav a → red
true`,
      explanation: "Specificity is not a decimal number: eleven classes (0,11,0) never beat one id (1,0,0). Each column is compared only when the columns to its left are equal. Using `>= 0` in the reducer mimics \"later wins on ties\".",
    },
    {
      id: "layers",
      title: "Cascade layers override specificity",
      level: "advanced",
      language: "css",
      code: `@layer components, utilities;

@layer components {
  #checkout .actions button.primary { background: #2563eb; } /* (1,2,1) */
}
@layer utilities {
  .bg-danger { background: #dc2626; }                        /* (0,1,0) */
}

/* <button class="primary bg-danger"> inside #checkout .actions → red */`,
      explanation: "The button is red. Layer order (utilities after components) is evaluated before specificity, so the low-specificity utility wins. This is exactly how utility frameworks such as Tailwind CSS v4 ensure utilities override component styles without `!important`.",
    },
    {
      id: "third-party",
      title: "Real-world: taming a third-party stylesheet",
      level: "real-world",
      language: "css",
      code: `/* main.css */
@layer vendor, base, components, overrides;

@import url("date-picker.css") layer(vendor);   /* its #ids and !importants stay contained */

@layer base {
  :where(button, input, select) { font: inherit; }
}

@layer overrides {
  .date-picker .day[aria-selected="true"] { background: var(--brand); }
}`,
      explanation: "Importing the vendor CSS into the lowest layer means any of your layered or unlayered rules beat its normal declarations regardless of its high specificity. `:where()` keeps base rules at zero specificity so components override them easily. Note that `@import` rules must appear before other rules except `@layer` statements and `@charset`.",
    },
  ],

  visualization: {
    id: "css-specificity",
    caption: "Type selectors and watch the (a, b, c) score update. Compare pairs of selectors and notice that columns are compared left to right: no number of classes outweighs one id.",
  },

  internals: `### How engines implement the cascade

During style calculation, the engine collects matching rules for an element from its rule index, then sorts the declarations by the cascade criteria. To make this fast, browsers precompute a sort key per rule containing origin, layer order, specificity and source position, so the cascade for each property becomes "take the declaration with the highest key". Blink calls this the *cascade map*.

### Specificity storage

Engines pack (a, b, c) into a single integer with bit fields (for example 8–10 bits per column). That is why extremely long selectors could theoretically overflow a column into the next in old engines; modern engines clamp each column instead.

### Layer bookkeeping

Each \`@layer\` block, nested layer (\`@layer components.buttons\`) and anonymous layer gets an order index the first time it is declared. Re-opening a layer later in the file adds rules to it but does not move it. This is why declaring the full layer order at the top of the entry stylesheet is a best practice.

### Inspecting the cascade

DevTools' Styles pane lists matching rules sorted by the cascade and strikes through overridden declarations; the Computed pane shows the winning value and lets you jump to its source. Chrome and Firefox also show layer names next to rules.`,

  mistakes: [
    {
      title: "Escalating with !important",
      explanation: "Once one rule uses `!important`, the next override needs `!important` plus higher specificity. Fix the structure instead: lower the specificity of the base rule (`:where()`), or use layers.",
      wrong: { language: "css", code: `.btn { color: white !important; }\n.modal .btn { color: black !important; } /* arms race */` },
      right: { language: "css", code: `@layer base, components;\n@layer base { :where(.btn) { color: white; } }\n@layer components { .modal-btn { color: black; } }` },
    },
    {
      title: "Using ids for styling",
      explanation: "One id outweighs any number of classes, so id-based rules are very hard to override and cannot be reused.",
      wrong: { language: "css", code: `#sidebar a { color: gray; }\n.link-primary { color: blue; } /* loses inside #sidebar */` },
      right: { language: "css", code: `.sidebar-link { color: gray; }\n.link-primary { color: blue; }` },
    },
    {
      title: "Expecting unlayered resets to lose to layered components",
      explanation: "Unlayered styles beat all layers. If your reset is unlayered and your components are layered, the reset wins.",
      wrong: { language: "css", code: `a { color: inherit; }                 /* unlayered reset */\n@layer components { .link { color: blue; } } /* loses */` },
      right: { language: "css", code: `@layer reset, components;\n@layer reset { a { color: inherit; } }\n@layer components { .link { color: blue; } }` },
    },
  ],

  bestPractices: [
    "Keep specificity low and flat: mostly single classes.",
    "Declare layer order once at the top: `@layer reset, base, components, utilities;`.",
    "Import third-party CSS into a low layer.",
    "Use `:where()` for resets and defaults; it keeps them at zero specificity.",
    "Reserve `!important` for utilities that must always apply and for overriding inline styles you do not control.",
    "Use the DevTools Styles and Computed panes to see exactly which rule wins and why.",
  ],

  interview: [
    {
      question: "Explain how the browser decides which CSS declaration wins.",
      answer: "It sorts all declarations for the property by: origin and importance (author normal beats user-agent normal; important reverses origin order), context (shadow DOM), element-attached inline styles, cascade layers, specificity, scope proximity, and finally order of appearance. The first criterion that differs decides.",
      level: "intermediate",
    },
    {
      question: "What is the specificity of `#nav .item > a:hover::after`?",
      answer: "(1, 2, 2): one id, one class plus one pseudo-class, and one type selector plus one pseudo-element. The child combinator adds nothing.",
      level: "beginner",
    },
    {
      question: "How do cascade layers interact with specificity and !important?",
      answer: "Layer order is checked before specificity. For normal declarations, later layers beat earlier ones regardless of specificity, and unlayered styles beat all layers. For important declarations, the order is reversed: earlier layers win, and layered important beats unlayered important.",
      level: "advanced",
    },
    {
      question: "Why can't eleven classes beat an id?",
      answer: "Specificity is compared column by column, not as a base-10 number. The id column is compared first; if one selector has more ids, it wins regardless of the class and type columns.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "compute-specificity",
      title: "Compute selector specificity",
      difficulty: "hard",
      language: "javascript",
      prompt: `Write \`specificity(selector)\` that returns \`[a, b, c]\` for a single complex selector (no commas at the top level). Support:
- ids \`#x\` (a); classes \`.x\`, attribute selectors \`[...]\` and pseudo-classes \`:x\` / \`:x(...)\` (b); type selectors and pseudo-elements \`::x\` (c);
- legacy single-colon pseudo-elements \`:before\`, \`:after\`, \`:first-line\`, \`:first-letter\` (c);
- \`*\` and combinators (\`>\`, \`+\`, \`~\`, whitespace) add nothing;
- \`:where(...)\` adds nothing; \`:is()\`, \`:not()\`, \`:has()\` add the specificity of their most specific comma-separated argument (arguments may be nested).

Other functional pseudo-classes such as \`:nth-child(2n+1)\` count as one pseudo-class (ignore \`of S\`).`,
      requirements: ["Return an array of three numbers", "Handle nested parentheses", "Apply the :is/:not/:has/:where rules"],
      input: `specificity("#nav .item > a:hover")`,
      expectedOutput: "[ 1, 2, 1 ]",
      starter: `function specificity(selector) {
  const ids = (selector.match(/#/g) || []).length;
  const classes = (selector.match(/\\./g) || []).length;
  return [ids, classes, 0];
}
`,
      hints: [
        "Walk the string with an index `i` and branch on the current character: `#`, `.`, `[`, `:`, a letter, or anything else.",
        "For `:`, check for a second colon (pseudo-element), read the name, and if a `(` follows, capture the argument up to the matching `)` by counting depth.",
        "For `is`/`not`/`has`, split the argument on top-level commas, compute each part recursively and add the maximum (compare column by column).",
      ],
      tests: [
        { description: "ids, classes, pseudo-class, type", call: `specificity("#nav .item > a:hover")`, expected: [1, 2, 1] },
        { description: "pseudo-element and types", call: `specificity("ul li::marker")`, expected: [0, 0, 3] },
        { description: "universal is zero", call: `specificity("*")`, expected: [0, 0, 0] },
        { description: "attribute + :not", call: `specificity("a[href^='http']:not(.internal)")`, expected: [0, 2, 1] },
        { description: ":where is zero", call: `specificity(":where(#app) .btn")`, expected: [0, 1, 0] },
        { description: ":is takes the most specific argument", call: `specificity(":is(#a, .b) p")`, expected: [1, 0, 1], hidden: true },
        { description: "legacy pseudo-element and nth-child", call: `[specificity("p:before"), specificity("li:nth-child(2n+1)")]`, expected: [[0, 0, 2], [0, 1, 1]], hidden: true },
        { description: ":has with relative selectors", call: `specificity(".card:has(> img, #hero)")`, expected: [1, 1, 0], hidden: true },
      ],
      solution: `function specificity(selector) {
  const LEGACY = ["before", "after", "first-line", "first-letter"];
  const cmp = (x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  const add = (x, y) => [x[0] + y[0], x[1] + y[1], x[2] + y[2]];
  const isName = (ch) => ch !== undefined && /[\\w-]/.test(ch);

  function splitList(s) {
    const parts = [];
    let depth = 0;
    let cur = "";
    for (const ch of s) {
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === "," && depth === 0) {
        parts.push(cur.trim());
        cur = "";
      } else cur += ch;
    }
    parts.push(cur.trim());
    return parts.filter(Boolean);
  }

  function of(sel) {
    let s = [0, 0, 0];
    let i = 0;
    while (i < sel.length) {
      const ch = sel[i];
      if (ch === "#" || ch === ".") {
        s[ch === "#" ? 0 : 1]++;
        i++;
        while (isName(sel[i])) i++;
      } else if (ch === "[") {
        s[1]++;
        while (sel[i] !== "]") i++;
        i++;
      } else if (ch === ":") {
        const isElement = sel[i + 1] === ":";
        i += isElement ? 2 : 1;
        let name = "";
        while (isName(sel[i])) name += sel[i++];
        let arg = "";
        if (sel[i] === "(") {
          let depth = 0;
          const start = i + 1;
          do {
            if (sel[i] === "(") depth++;
            if (sel[i] === ")") depth--;
            i++;
          } while (depth > 0);
          arg = sel.slice(start, i - 1);
        }
        if (isElement || LEGACY.includes(name)) s[2]++;
        else if (name === "where") {
          // zero specificity
        } else if (["is", "not", "has"].includes(name)) {
          const best = splitList(arg).map(of).sort(cmp).pop() || [0, 0, 0];
          s = add(s, best);
        } else s[1]++;
      } else if (/[a-zA-Z]/.test(ch)) {
        s[2]++;
        while (isName(sel[i])) i++;
      } else {
        i++; // *, combinators, whitespace
      }
    }
    return s;
  }

  return of(selector.trim());
}`,
      explanation: "The scanner classifies each simple selector into a column. Functional pseudo-classes are handled by capturing their parenthesised argument with a depth counter, then recursing: `:where` contributes nothing, while `:is`/`:not`/`:has` contribute their maximum argument (sorted with a column-wise comparator). Attribute values are skipped wholesale so characters like `#` or `.` inside `[href*='#top']` are not miscounted.",
    },
    {
      kind: "self-check",
      id: "refactor-layers",
      title: "Refactor a specificity war into layers",
      difficulty: "medium",
      language: "css",
      prompt: `Refactor this stylesheet so that the button colours come out the same, **without any \`!important\` and without ids**, using cascade layers and \`:where()\`.

\`\`\`css
#app button { background: gray; color: white; }
#app .card button.btn-primary { background: blue !important; }
.btn-danger { background: red !important; }
\`\`\``,
      requirements: ["No !important, no ids", "Declare a layer order", "A .btn-danger button is red even inside a card"],
      hints: ["Put the generic button style in a `base` layer with `:where()`.", "Utilities like `.btn-danger` belong in the last layer so they win by layer order."],
      checklist: [
        "Starts with an `@layer` statement such as `@layer base, components, utilities;`",
        "Base button rule uses a low-specificity selector (`:where(button)` or `button`)",
        "`.btn-primary` lives in `components`, `.btn-danger` in `utilities`",
        "No `!important` and no `#` selectors remain",
        "You can explain why `.btn-danger` beats `.card .btn-primary` (layer order, not specificity)",
      ],
      solution: `@layer base, components, utilities;

@layer base {
  :where(button) { background: gray; color: white; }
}
@layer components {
  .btn-primary { background: blue; }
}
@layer utilities {
  .btn-danger { background: red; }
}`,
      explanation: "Layer order now encodes intent: base defaults < components < utilities. Specificity only matters within a layer, so no selector needs to be artificially heavy, and no `!important` is needed for utilities to win.",
    },
  ],

  quiz: [
    {
      id: "q-spec-calc",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "What is the specificity of `.menu li a:focus`?",
      options: ["(0, 2, 2)", "(0, 1, 3)", "(1, 1, 2)", "(0, 3, 1)"],
      answer: 0,
      explanation: "One class and one pseudo-class give b = 2; `li` and `a` give c = 2.",
    },
    {
      id: "q-winner",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What colour is the link?",
      code: { language: "html", code: `<style>\n  @layer base, theme;\n  @layer theme { a { color: green; } }\n  @layer base { #main a { color: blue; } }\n  a { color: orange; }\n</style>\n<div id="main"><a href="#">Link</a></div>` },
      options: ["green", "blue", "orange", "the browser default"],
      answer: 2,
      optionNotes: ["theme beats base, but unlayered styles beat both.", "Higher specificity does not matter across layers.", null, null],
      explanation: "Unlayered declarations beat all layered ones for normal declarations, so the plain `a` rule wins despite its low specificity.",
    },
    {
      id: "q-important-layers",
      format: "boolean",
      category: "concept",
      difficulty: "hard",
      prompt: "For `!important` declarations, a rule in an earlier-declared layer beats one in a later-declared layer.",
      answer: true,
      explanation: "Importance reverses layer order, letting low layers (like resets) protect essential declarations.",
    },
    {
      id: "q-is-spec",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Give the specificity of `:is(.a, #b) span` as three comma-separated numbers (e.g. 0,1,0).",
      accepted: ["1,0,1", "1, 0, 1", "(1,0,1)", "(1, 0, 1)"],
      explanation: "`:is()` takes its most specific argument (`#b` = 1,0,0), plus `span` (0,0,1).",
    },
    {
      id: "q-order",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which criteria are checked **before** specificity in the cascade? (Select all that apply)",
      options: ["Origin and importance", "Cascade layers", "Order of appearance", "Inline style attribute"],
      answers: [0, 1, 3],
      optionNotes: [null, null, "Order of appearance is the final tie-breaker, after specificity.", null],
      explanation: "Origin/importance, context, element-attached styles and layers all come before specificity; source order comes last.",
    },
  ],

  recap: [
    "Cascade order: origin & importance → context → inline styles → layers → specificity → scope proximity → order of appearance.",
    "Specificity (a, b, c) = ids, classes/attributes/pseudo-classes, types/pseudo-elements; compared column by column.",
    ":is/:not/:has take their most specific argument; :where is zero.",
    "Later layers beat earlier ones and unlayered beats layered (reversed for !important).",
    "!important creates a separate priority group; avoid using it to win specificity wars.",
  ],

  flashcards: [
    { id: "fc-abc", kind: "definition", front: "What do a, b and c count in specificity?", back: "a: ids; b: classes, attributes, pseudo-classes; c: types, pseudo-elements." },
    { id: "fc-unlayered", kind: "concept", front: "Unlayered vs layered normal styles?", back: "Unlayered styles beat all cascade layers." },
    { id: "fc-ids", kind: "interview", front: "Can 20 classes beat 1 id?", back: "No. The id column is compared first." },
    { id: "fc-layer-syntax", kind: "syntax", front: "Declare layer order?", back: "`@layer reset, base, components, utilities;`" },
  ],

  references: [
    { label: "MDN: Specificity", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/Specificity" },
    { label: "MDN: Introducing the CSS cascade", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/Cascade" },
    { label: "MDN: @layer", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/@layer" },
    { label: "W3C: CSS Cascading and Inheritance Level 5", url: "https://www.w3.org/TR/css-cascade-5/" },
  ],
};

export default lesson;
