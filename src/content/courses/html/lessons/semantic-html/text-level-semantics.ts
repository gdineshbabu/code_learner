import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "text-level-semantics",
  title: "Text-Level Semantics: Emphasis, Lists, Figures, Links vs Buttons and Disclosure",
  level: "beginner",
  minutes: 30,
  summary: "Pick the right element for emphasis, dates, code, quotations, lists and figures, decide between a link and a button, and use native details/summary and dialog.",
  objectives: [
    "Distinguish strong/em from b/i and choose the correct one",
    "Mark up dates and durations with machine-readable <time> values",
    "Choose between ul, ol and dl, and use figure/figcaption and blockquote correctly",
    "Decide between <a> and <button> from the behaviour, not the look",
    "Use details/summary and dialog instead of hand-built widgets",
  ],
  keyConcepts: ["<strong> vs <b>", "<em> vs <i>", "<time datetime>", "<abbr>", "<code> / <kbd> / <pre>", "ul / ol / dl", "figure / figcaption", "blockquote / q / cite", "Link vs button", "details / summary", "<dialog>"],

  what: `**Text-level semantics** are the elements you use *inside* paragraphs and blocks to give words meaning: importance, emphasis, dates, abbreviations, code, quotations. Alongside them are **grouping elements** (lists, figures, quotes) and a few **interactive** elements whose native behaviour replaces a lot of JavaScript: \`<a>\`, \`<button>\`, \`<details>\`/\`<summary>\` and \`<dialog>\`.

| Element | Means |
|---|---|
| \`<strong>\` | strong importance, seriousness or urgency |
| \`<em>\` | stress emphasis that changes the meaning of a sentence |
| \`<b>\` / \`<i>\` | stylistically offset text without extra importance (keywords, technical terms, foreign phrases, ship names) |
| \`<mark>\` | highlighted for relevance (e.g. search matches) |
| \`<small>\` | side comments, fine print |
| \`<time>\` | a date/time/duration with a machine-readable \`datetime\` |
| \`<abbr>\` | an abbreviation, optionally expanded with \`title\` |
| \`<code>\`, \`<kbd>\`, \`<samp>\`, \`<var>\` | code, keyboard input, program output, variables |`,

  why: `The right element carries meaning that styles cannot:

- Search engines, translation tools and reader modes understand \`<time datetime>\`, \`<blockquote cite>\` and lists.
- Screen readers announce list lengths ("list, 5 items"), let users skip lists and figures, and expose disclosure and dialog state ("collapsed", "expanded", "dialog").
- **Links and buttons** are the most consequential choice: links navigate (they work with middle-click, "open in new tab", copy link, history), buttons perform actions (they submit forms, toggle UI and are activated by Space as well as Enter). Picking the wrong one breaks keyboard and assistive-technology users and creates subtle bugs.
- \`<details>\` and \`<dialog>\` give you keyboard support, focus management and correct state announcements with zero JavaScript, avoiding a whole class of hand-built widget bugs.`,

  how: `Each element has default styling from the browser's **user-agent stylesheet** (\`strong { font-weight: bold }\`, \`em { font-style: italic }\`, lists get bullets and padding) and an **implicit role** in the accessibility tree (\`ul\`/\`ol\` → \`list\`, \`li\` → \`listitem\`, \`a[href]\` → \`link\`, \`button\` → \`button\`, \`details\` → \`group\` with a \`summary\` exposed as an expandable button, \`dialog\` → \`dialog\`).

The two are **independent**: you can make \`<strong>\` look like anything with CSS, but its role stays the same. Conversely, styling a \`<div>\` like a button does not give it a role, focusability or keyboard activation.

Interactive elements also come with **activation behaviour** defined by the spec: following a hyperlink, submitting a form, toggling a \`<details>\` element's \`open\` attribute, or (since 2023-era browsers) closing a modal \`<dialog>\` with the Escape key.`,

  subtopics: [
    {
      title: "Emphasis and importance: strong, em, b, i, mark, small",
      body: `\`<em>\` changes the meaning by stress: "I *never* said she stole it" vs "I never said *she* stole it". \`<strong>\` marks importance: "**Warning:** this deletes your account".

\`<b>\` and \`<i>\` are not deprecated; HTML5 redefined them as text that is stylistically different *without* extra importance: product names in a review, a foreign phrase (\`<i lang="la">carpe diem</i>\`), a taxonomic name. If you only want bold or italic **styling**, use CSS on a \`<span>\` or on the parent.

> [!NOTE]
> Most screen readers do not change voice for \`<strong>\` or \`<em>\` by default. Never rely on emphasis alone to convey critical information; say it in words too ("Required").`,
    },
    {
      title: "Dates, abbreviations and code",
      body: `\`<time datetime="2026-03-14">14 March</time>\` gives humans a friendly format and machines an unambiguous value. Valid \`datetime\` formats include dates (\`2026-03-14\`), times (\`09:30\`), local date-times (\`2026-03-14T09:30\`), global date-times with offset (\`2026-03-14T09:30Z\` or \`+01:00\`) and durations (\`PT1H30M\`).

\`<abbr title="Cascading Style Sheets">CSS</abbr>\`: \`title\` is not exposed to keyboard or touch users, so expand important abbreviations in the text the first time they appear.

\`<code>\` marks code fragments, \`<kbd>\` user input (\`<kbd>Ctrl</kbd> + <kbd>C</kbd>\`), \`<samp>\` program output and \`<pre>\` preserves whitespace for multi-line blocks (\`<pre><code>…</code></pre>\`).`,
    },
    {
      title: "Lists, description lists, figures and quotations",
      body: `- \`<ul>\`: order does not matter (features, tags). \`<ol>\`: order matters (steps, rankings); supports \`start\`, \`reversed\` and \`type\`.
- \`<dl>\`: name–value groups (\`<dt>\` term, \`<dd>\` description): glossaries, metadata ("Author: Ada"), FAQ pairs. A \`<div>\` may wrap each dt/dd group for styling.
- \`<figure>\` with \`<figcaption>\`: self-contained content referenced from the main text (image, chart, code listing, quote). The caption becomes its accessible name.
- \`<blockquote cite="url">\` for a block quotation, \`<q>\` for inline quotes (the browser adds quotation marks for the language), \`<cite>\` for the *title of a work* (not the person's name).`,
    },
    {
      title: "Links vs buttons",
      body: `**Rule of thumb: if it changes the URL, it's a link; if it changes something on the page or submits data, it's a button.**

| | \`<a href>\` | \`<button>\` |
|---|---|---|
| Purpose | navigate to a resource | perform an action |
| Keyboard | Enter | Enter **and** Space |
| Extras | open in new tab, copy link, history | submits forms by default (\`type="submit"\`) |
| Role | link | button |

An \`<a>\` without \`href\` is a placeholder: not focusable, not a link. \`<a href="#" onclick>\` is a button pretending to be a link: it pollutes history and fails Space activation. Always set \`type="button"\` on buttons that are not meant to submit a form.`,
    },
    {
      title: "Native disclosure and dialogs: details/summary and dialog",
      body: `\`<details><summary>Shipping</summary>…</details>\` is a fully accessible disclosure widget: the summary is focusable, toggles with Enter/Space and announces expanded/collapsed. Listen for the \`toggle\` event. Giving several \`<details>\` the same \`name\` attribute makes an **exclusive accordion** (only one open at a time; supported in all major engines since 2024, check support for older targets).

\`<dialog>\` opened with \`showModal()\` is **modal**: the rest of the page becomes inert, focus moves into the dialog, Escape closes it, and it renders in the **top layer** above all z-indexes with a \`::backdrop\`. \`show()\` opens it non-modally. \`<form method="dialog">\` inside it closes the dialog and sets \`returnValue\` to the submitting button's value.`,
      code: {
        language: "html",
        code: `<dialog id="confirm">
  <form method="dialog">
    <p>Delete this file?</p>
    <button value="cancel">Cancel</button>
    <button value="delete">Delete</button>
  </form>
</dialog>
<button type="button" onclick="confirm.showModal()">Delete…</button>`,
      },
    },
  ],

  syntax: {
    body: "A paragraph and supporting blocks that use text-level and grouping semantics.",
    code: {
      language: "html",
      code: `<p>
  <strong>Note:</strong> the sale ends <time datetime="2026-11-30T23:59Z">30 November</time>.
  Press <kbd>Ctrl</kbd> + <kbd>K</kbd> to search. Results for <mark>grid</mark>.
  Built with <abbr title="Cascading Style Sheets">CSS</abbr>; run <code>npm test</code>.
</p>

<figure>
  <blockquote cite="https://example.com/talk">
    <p>Make it work, make it right, make it fast.</p>
  </blockquote>
  <figcaption>Kent Beck, in <cite>Extreme Programming Explained</cite></figcaption>
</figure>

<dl>
  <dt>Author</dt><dd>Ada Lovelace</dd>
  <dt>Published</dt><dd><time datetime="2026-02-01">1 Feb 2026</time></dd>
</dl>`,
    },
  },

  examples: [
    {
      id: "emphasis",
      title: "strong vs em vs b",
      level: "basic",
      language: "html",
      code: `<p><strong>Do not</strong> unplug the device during the update.</p>
<p>I didn't say <em>you</em> broke the build.</p>
<p>The <b>Trail Runner 2</b> weighs 240 g.</p>`,
      explanation: "The first is importance (a warning), the second changes meaning through stress, the third is a product name that is conventionally bold without being important. All three render bold or italic by default, but only the first two carry semantic weight.",
    },
    {
      id: "link-or-button",
      title: "Choosing a link or a button from behaviour",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// Describe what a control does, get the right element.
function elementFor(control) {
  if (control.navigatesTo) return '<a href="' + control.navigatesTo + '">';
  if (control.submitsForm) return '<button type="submit">';
  return '<button type="button">';
}

console.log(elementFor({ label: "Pricing", navigatesTo: "/pricing" }));
console.log(elementFor({ label: "Save", submitsForm: true }));
console.log(elementFor({ label: "Open menu" }));
console.log(elementFor({ label: "Next page", navigatesTo: "?page=2" }));`,
      expectedOutput: `<a href="/pricing">
<button type="submit">
<button type="button">
<a href="?page=2">`,
      explanation: "\"Next page\" in a paginated list changes the URL, so it is a link (users can open page 2 in a new tab or share it). \"Open menu\" changes UI state only, so it is a button with `type=\"button\"` so it never submits a surrounding form.",
    },
    {
      id: "iso-duration",
      title: "Generating machine-readable <time> values",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function durationAttr(totalMinutes) {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return "PT" + (h ? h + "H" : "") + (m || !h ? m + "M" : "");
}

function dateAttr(year, month, day) {
  const pad = (n) => String(n).padStart(2, "0");
  return year + "-" + pad(month) + "-" + pad(day);
}

console.log('<time datetime="' + durationAttr(95) + '">1 h 35 min</time>');
console.log('<time datetime="' + durationAttr(120) + '">2 hours</time>');
console.log('<time datetime="' + dateAttr(2026, 3, 4) + '">4 March</time>');`,
      expectedOutput: `<time datetime="PT1H35M">1 h 35 min</time>
<time datetime="PT2H">2 hours</time>
<time datetime="2026-03-04">4 March</time>`,
      explanation: "Recipe sites, event pages and articles commonly emit these values; structured-data consumers and search engines read them. Dates must be zero-padded (`2026-03-04`, not `2026-3-4`) to be valid.",
    },
    {
      id: "details-faq",
      title: "An FAQ accordion with zero JavaScript",
      level: "advanced",
      language: "html",
      code: `<section aria-labelledby="faq-h">
  <h2 id="faq-h">Frequently asked questions</h2>
  <details name="faq" open>
    <summary>How long does delivery take?</summary>
    <p>2–4 working days in the UK.</p>
  </details>
  <details name="faq">
    <summary>Can I return an item?</summary>
    <p>Yes, within 30 days.</p>
  </details>
</section>`,
      explanation: "Each summary is keyboard-operable and announced as expanded or collapsed. Shared `name=\"faq\"` makes them exclusive: opening one closes the other. Content inside a closed `<details>` is still findable with Ctrl+F in modern browsers, which auto-expand it.",
    },
    {
      id: "real-world-dialog",
      title: "Real-world: confirmation dialog with return value",
      level: "real-world",
      language: "html",
      code: `<button type="button" id="delete-btn">Delete project…</button>

<dialog id="confirm-delete" aria-labelledby="cd-title">
  <h2 id="cd-title">Delete “Website redesign”?</h2>
  <p>This permanently removes 42 files.</p>
  <form method="dialog">
    <button value="cancel" autofocus>Cancel</button>
    <button value="confirm">Delete</button>
  </form>
</dialog>

<script type="module">
  const dialog = document.querySelector("#confirm-delete");
  document.querySelector("#delete-btn").addEventListener("click", () => dialog.showModal());
  dialog.addEventListener("close", () => {
    if (dialog.returnValue === "confirm") deleteProject();
  });
</script>`,
      explanation: "`showModal()` traps focus, makes the page inert, adds `::backdrop` and handles Escape (which closes with an empty-or-previous `returnValue`, so treat anything other than \"confirm\" as cancel). Focus starts on Cancel (`autofocus`), the safe choice for a destructive action, and returns to the opener when the dialog closes.",
    },
  ],

  internals: `### Default styles vs semantics

Every element's appearance comes from the UA stylesheet: for example \`ul { list-style-type: disc; padding-inline-start: 40px; }\`. Semantics come from the element's role mapping. This separation is why \`list-style: none\` on a list once removed the list role in Safari/VoiceOver (a deliberate WebKit heuristic for "lists used for layout"); adding \`role="list"\` restores it. Check current behaviour if this matters for your audience.

### Activation behaviour

Links and buttons share \`click\` events, but their **activation behaviour** differs: a link's runs *navigate*, a submit button's runs *form submission*. Pressing Space on a button fires \`click\` on key **up**; pressing Enter fires it on key down. A \`<div onclick>\` has neither, which is why it needs \`tabindex\`, a role and key handlers to imitate a button, and still misses features like form association.

### details and dialog under the hood

\`<details>\` toggles its \`open\` attribute and fires a \`toggle\` event asynchronously. The hidden content is put in a slot that is not rendered, similar to \`hidden="until-found"\`.

\`<dialog>\` modal mode places the element in the **top layer** (a stacking layer above the whole document, also used by fullscreen and popovers), sets the rest of the document **inert** and runs the dialog focusing steps. Before \`<dialog>\` was supported in all engines (2022), every modal required a library to recreate this behaviour.`,

  mistakes: [
    {
      title: "Using a div or a link as a button",
      explanation: "Divs are not focusable or keyboard-operable; `href=\"#\"` links jump to the top, add history entries and ignore Space. Use `<button type=\"button\">`.",
      wrong: { language: "html", code: `<div class="btn" onclick="openMenu()">Menu</div>\n<a href="#" onclick="openMenu()">Menu</a>` },
      right: { language: "html", code: `<button type="button" class="btn" onclick="openMenu()">Menu</button>` },
    },
    {
      title: "Using a button for navigation",
      explanation: "A button that sets `location.href` loses open-in-new-tab, copy link address and middle-click, and screen readers announce the wrong role.",
      wrong: { language: "html", code: `<button onclick="location.href='/pricing'">Pricing</button>` },
      right: { language: "html", code: `<a href="/pricing" class="btn">Pricing</a>` },
    },
    {
      title: "Using <b>/<i> or <br> for layout and emphasis",
      explanation: "Use semantic elements for meaning and CSS for presentation. Stacked `<br>` tags for spacing break with different font sizes and are announced as blank lines.",
      wrong: { language: "html", code: `<b>Important:</b> read this<br><br><br>` },
      right: { language: "html", code: `<p><strong>Important:</strong> read this</p>  <!-- spacing via CSS margin -->` },
    },
    {
      title: "Fake lists made of paragraphs or line breaks",
      explanation: "Screen readers cannot announce \"list, 3 items\" or let users skip it.",
      wrong: { language: "html", code: `<p>• Fast<br>• Secure<br>• Cheap</p>` },
      right: { language: "html", code: `<ul>\n  <li>Fast</li>\n  <li>Secure</li>\n  <li>Cheap</li>\n</ul>` },
    },
  ],

  bestPractices: [
    "Choose `<a>` when the action changes the URL and `<button>` for everything else; set `type=\"button\"` on non-submit buttons.",
    "Use `<strong>`/`<em>` for meaning and CSS for looks; keep `<b>`/`<i>` for offset text without importance.",
    "Always include a machine-readable `datetime` on `<time>` when the content is not already in a valid format.",
    "Prefer `<details>`/`<summary>` and `<dialog>` over custom JavaScript widgets.",
    "Use real list elements for any list of items, including navigation menus.",
    "Use `<figure>`/`<figcaption>` for captioned media and code listings so the caption names the figure.",
  ],

  interview: [
    {
      question: "When would you use <a> vs <button>?",
      answer: "`<a href>` navigates to a URL: it supports open in new tab, copy link, history and Enter activation. `<button>` performs an in-page action or submits a form and responds to Enter and Space. Styling is irrelevant; choose by behaviour. A button inside a form defaults to `type=\"submit\"`, so set `type=\"button\"` for non-submit actions.",
      level: "beginner",
    },
    {
      question: "What is the difference between <strong> and <b>?",
      answer: "`<strong>` conveys strong importance or urgency. `<b>` marks text that is stylistically offset without extra importance, such as keywords or product names. Both render bold by default; the difference is semantic, and purely visual bold should use CSS.",
      level: "beginner",
    },
    {
      question: "What do you get for free with <dialog> and showModal()?",
      answer: "Top-layer rendering above all z-indexes, a `::backdrop`, the rest of the page made inert, focus moved into the dialog and returned to the opener on close, Escape-to-close (a `cancel` event), the `dialog` role, and `<form method=\"dialog\">` integration with `returnValue`.",
      level: "intermediate",
    },
    {
      question: "When is a description list (<dl>) the right choice?",
      answer: "For groups of names and values: glossaries, metadata (\"Author / Ada\"), specification tables of key–value pairs, and FAQ-style pairs. It conveys the association between term and description, which a `ul` of \"Key: value\" strings does not.",
      level: "beginner",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "duration-attr",
      title: "Generate ISO 8601 durations for <time>",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `toDuration(seconds)` that converts a non-negative whole number of seconds into a valid `<time datetime>` duration string of the form `PT#H#M#S`, omitting any zero component. Zero seconds must return `\"PT0S\"`. For example, `toDuration(3725)` returns `\"PT1H2M5S\"` and `toDuration(600)` returns `\"PT10M\"`.",
      requirements: ["Omit zero components", "Return `PT0S` for 0", "Use hours, minutes and seconds only"],
      input: "toDuration(3725)",
      expectedOutput: `"PT1H2M5S"`,
      starter: `function toDuration(seconds) {
  return "PT" + seconds + "S";
}
`,
      hints: [
        "Hours = `Math.floor(seconds / 3600)`, minutes = `Math.floor((seconds % 3600) / 60)`, seconds = `seconds % 60`.",
        "Build the string by appending each non-zero part with its letter; handle the all-zero case at the start.",
      ],
      tests: [
        { description: "1h 2m 5s", call: "toDuration(3725)", expected: "PT1H2M5S" },
        { description: "10 minutes", call: "toDuration(600)", expected: "PT10M" },
        { description: "zero", call: "toDuration(0)", expected: "PT0S" },
        { description: "exact hours", call: "toDuration(7200)", expected: "PT2H" },
        { description: "hours and seconds, no minutes", call: "toDuration(3601)", expected: "PT1H1S", hidden: true },
      ],
      solution: `function toDuration(seconds) {
  if (seconds === 0) return "PT0S";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return "PT" + (h ? h + "H" : "") + (m ? m + "M" : "") + (s ? s + "S" : "");
}`,
      explanation: "HTML accepts ISO 8601 durations in `datetime`. Omitting zero components keeps values short and valid; a lone `PT` with no components would be invalid, hence the special case.",
    },
    {
      kind: "code",
      id: "classify-control",
      title: "Audit links and buttons",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `auditControl(el)` for a plain object describing a clickable element: `{ tag, href?, type?, inForm?, navigates?, hasClickHandler? }`. Return an array of problem codes (empty if fine), checked in this order:\n\n1. `\"div-as-control\"`: tag is `div` or `span` and `hasClickHandler` is true.\n2. `\"fake-link\"`: tag is `a` and `href` is missing, `\"#\"` or starts with `\"javascript:\"`.\n3. `\"button-navigates\"`: tag is `button` and `navigates` is true.\n4. `\"implicit-submit\"`: tag is `button`, `inForm` is true, `type` is missing, and `navigates` is not true.",
      requirements: ["Return codes in the listed order", "A correct element returns []", "Each rule is independent"],
      starter: `function auditControl(el) {
  return [];
}
`,
      hints: [
        "Push codes into an array with one `if` per rule in the given order.",
        "For the fake-link rule: `!el.href || el.href === \"#\" || el.href.startsWith(\"javascript:\")`.",
      ],
      tests: [
        { description: "div with click handler", call: `auditControl({ tag: "div", hasClickHandler: true })`, expected: ["div-as-control"] },
        { description: "href=# link", call: `auditControl({ tag: "a", href: "#", hasClickHandler: true })`, expected: ["fake-link"] },
        { description: "good link", call: `auditControl({ tag: "a", href: "/pricing" })`, expected: [] },
        { description: "button in form without type", call: `auditControl({ tag: "button", inForm: true })`, expected: ["implicit-submit"] },
        { description: "navigating button", call: `auditControl({ tag: "button", type: "button", navigates: true })`, expected: ["button-navigates"] },
        { description: "javascript: URL", call: `auditControl({ tag: "a", href: "javascript:void(0)" })`, expected: ["fake-link"], hidden: true },
        { description: "explicit type=button in form is fine", call: `auditControl({ tag: "button", type: "button", inForm: true })`, expected: [], hidden: true },
      ],
      solution: `function auditControl(el) {
  const issues = [];
  if ((el.tag === "div" || el.tag === "span") && el.hasClickHandler) issues.push("div-as-control");
  if (el.tag === "a" && (!el.href || el.href === "#" || el.href.startsWith("javascript:"))) issues.push("fake-link");
  if (el.tag === "button" && el.navigates) issues.push("button-navigates");
  if (el.tag === "button" && el.inForm && !el.type && !el.navigates) issues.push("implicit-submit");
  return issues;
}`,
      explanation: "These are the most common control mistakes caught in accessibility audits and code reviews. `implicit-submit` reflects the default `type=\"submit\"`: a \"Show password\" button without a type will submit the form when clicked.",
    },
    {
      kind: "self-check",
      id: "recipe-markup",
      title: "Mark up a recipe page",
      difficulty: "medium",
      language: "html",
      prompt: "Write the HTML for a recipe: title, author and publish date, total time (1 h 15 min), a list of ingredients, numbered steps, a photo with a caption, a tip that the oven must be preheated (important), and a \"Print\" action plus a link to the author's page. Do not write CSS.",
      requirements: ["Use text-level semantics", "Correct lists", "Machine-readable times", "Correct link/button choice"],
      hints: ["Which list type fits ingredients, and which fits steps?", "Printing does not change the URL."],
      checklist: [
        "Ingredients are in a `<ul>` and steps in an `<ol>`",
        "Publish date and total time use `<time>` with `datetime` (`2026-…` and `PT1H15M`)",
        "The photo is in a `<figure>` with `<figcaption>`",
        "The preheat warning uses `<strong>` (not `<b>`)",
        "Print is `<button type=\"button\">`; the author's page is `<a href>`",
        "The recipe is wrapped in an `<article>` with an `h1`",
      ],
      solution: `<article>
  <h1>Lemon drizzle cake</h1>
  <p>By <a href="/authors/ada">Ada</a>, <time datetime="2026-04-10">10 April 2026</time>.
     Total time: <time datetime="PT1H15M">1 h 15 min</time>.</p>
  <figure>
    <img src="/img/lemon-cake.jpg" alt="Sliced lemon drizzle cake on a plate" width="800" height="600">
    <figcaption>The finished cake, drizzled while still warm.</figcaption>
  </figure>
  <h2>Ingredients</h2>
  <ul>
    <li>225 g butter</li>
    <li>225 g caster sugar</li>
    <li>4 eggs</li>
  </ul>
  <h2>Method</h2>
  <p><strong>Preheat the oven to 180 °C before you start.</strong></p>
  <ol>
    <li>Cream the butter and sugar.</li>
    <li>Beat in the eggs one at a time.</li>
    <li>Bake for 45 minutes.</li>
  </ol>
  <button type="button" onclick="print()">Print recipe</button>
</article>`,
      explanation: "Order matters for steps but not ingredients, durations use ISO 8601, the warning is genuinely important, and printing is an action on the current page, so it is a button.",
    },
  ],

  quiz: [
    {
      id: "q-em-strong",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which element marks a warning as important?",
      options: ["<b>", "<strong>", "<i>", "<mark>"],
      answer: 1,
      optionNotes: ["`<b>` is stylistic offset without importance.", null, "`<i>` is alternate voice (terms, foreign phrases).", "`<mark>` highlights relevance, e.g. search matches."],
      explanation: "`<strong>` represents strong importance, seriousness or urgency.",
    },
    {
      id: "q-button-default",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Clicking \"Show password\" unexpectedly submits the login form. What is the fix?",
      code: { language: "html", code: `<form action="/login" method="post">\n  <input type="password" name="pw">\n  <button onclick="toggle()">Show password</button>\n  <button>Log in</button>\n</form>` },
      options: ["Use a `<div>` instead", "Add `type=\"button\"` to the Show password button", "Add `novalidate` to the form", "Move the button after the form"],
      answer: 1,
      explanation: "A `<button>` in a form defaults to `type=\"submit\"`. Setting `type=\"button\"` removes the submit behaviour while keeping all native button behaviour.",
    },
    {
      id: "q-time",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Write the `datetime` value for a duration of 2 hours 30 minutes.",
      accepted: ["PT2H30M"],
      explanation: "ISO 8601 durations start with `P`, `T` introduces the time components: `PT2H30M`.",
    },
    {
      id: "q-dl",
      format: "single",
      category: "scenario",
      difficulty: "easy",
      prompt: "A product page shows \"Weight: 240 g\", \"Colour: Blue\", \"Size: 42\". Which markup best fits?",
      options: ["Three `<p>` elements", "A `<dl>` with dt/dd pairs", "An `<ol>`", "A `<table>` with one column"],
      answer: 1,
      explanation: "Name–value pairs are exactly what description lists represent.",
    },
    {
      id: "q-dialog",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "What does `dialog.showModal()` provide natively? (Select all that apply)",
      options: ["Escape closes the dialog", "The rest of the page becomes inert", "Rendering in the top layer above all z-indexes", "Automatic server-side persistence", "A `::backdrop` pseudo-element"],
      answers: [0, 1, 2, 4],
      explanation: "Modal dialogs get Escape handling, inertness, top-layer rendering and a backdrop. Persistence is your application's job.",
    },
    {
      id: "q-cite",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`<cite>` should wrap the name of the person being quoted.",
      answer: false,
      explanation: "`<cite>` marks the title of a creative work (book, film, article). Person names are plain text.",
    },
  ],

  recap: [
    "strong = importance, em = stress; b/i = offset text without extra meaning; style-only bold uses CSS.",
    "`<time datetime>` gives machine-readable dates and ISO 8601 durations (`PT1H30M`).",
    "ul = unordered, ol = ordered steps, dl = name–value pairs; figure + figcaption for captioned content.",
    "Links navigate, buttons act; set `type=\"button\"` on non-submit buttons.",
    "`<details>`/`<summary>` and `<dialog>` give accessible widgets without JavaScript libraries.",
  ],

  flashcards: [
    { id: "fc-a-vs-button", kind: "concept", front: "Link or button: \"Open filters panel\"?", back: "Button (`type=\"button\"`): it changes UI state, not the URL." },
    { id: "fc-b", kind: "definition", front: "What does `<b>` mean in HTML5?", back: "Text stylistically offset without extra importance (keywords, product names)." },
    { id: "fc-details-name", kind: "syntax", front: "How do you make an exclusive accordion with details?", back: "Give the `<details>` elements the same `name` attribute." },
    { id: "fc-button-type", kind: "mistake", front: "Default `type` of a `<button>` in a form?", back: "`submit`. Set `type=\"button\"` for other actions." },
    { id: "fc-dialog", kind: "interview", front: "`show()` vs `showModal()`?", back: "`show()` is non-modal; `showModal()` uses the top layer, inert background, backdrop and Escape-to-close." },
  ],

  references: [
    { label: "MDN: HTML text fundamentals", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content/Emphasis_and_importance" },
    { label: "WHATWG HTML: Text-level semantics", url: "https://html.spec.whatwg.org/multipage/text-level-semantics.html" },
    { label: "MDN: <dialog>", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog" },
    { label: "MDN: <details>", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/details" },
  ],
};

export default lesson;
