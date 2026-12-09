import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "accessibility-fundamentals",
  title: "Accessibility Fundamentals: WCAG, the Accessibility Tree, Keyboard and Contrast",
  level: "intermediate",
  minutes: 35,
  summary: "Understand who accessibility serves, how browsers expose pages to assistive technology, and how to meet WCAG 2.2 AA for keyboard access, focus, contrast and text alternatives.",
  objectives: [
    "Explain WCAG's POUR principles and conformance levels A, AA and AAA",
    "Describe the accessibility tree and the role, name, state and value of an element",
    "Make interfaces fully operable by keyboard with a visible focus indicator",
    "Calculate colour contrast ratios and check them against WCAG thresholds",
  ],
  keyConcepts: ["WCAG 2.2", "POUR", "Accessibility tree", "Role / name / state", "Keyboard operability", "Focus order and tabindex", "Contrast ratio"],

  what: `**Web accessibility** (often shortened to *a11y*) means people with disabilities can perceive, understand, navigate and interact with a website. That includes blind and low-vision users (screen readers, magnifiers), deaf and hard-of-hearing users (captions), people with motor impairments (keyboard, switch devices, voice control), and people with cognitive or vestibular conditions.

The reference standard is the W3C's **Web Content Accessibility Guidelines (WCAG)**. **WCAG 2.2** (October 2023) is the current W3C Recommendation; most laws and policies require conformance to **level AA**.`,

  why: `Around one in six people worldwide lives with a significant disability, and everyone experiences situational limitations: a broken arm, bright sunlight on a phone, a noisy train, an ageing parent's eyesight. Accessible sites serve all of them.

Accessibility is also a **legal requirement** in many places: the European Accessibility Act applies to many products and services since June 2025, the US ADA has been applied to websites by courts, and public-sector bodies in the EU and UK must meet WCAG AA. Accessible markup overlaps heavily with good SEO, good mobile UX and robust, testable code: tests written with Testing Library query by role and accessible name.`,

  how: `Browsers build an **accessibility tree** alongside the DOM. For each meaningful node it exposes:

- **Role**: what it is (\`button\`, \`link\`, \`heading\`, \`textbox\`, \`checkbox\`).
- **Name**: what it is called ("Submit order"), computed from content, labels, \`alt\` or ARIA.
- **State and properties**: checked, expanded, disabled, invalid, level 2, required.
- **Value**: for inputs and sliders.

Assistive technologies (screen readers such as NVDA, JAWS, VoiceOver and TalkBack; voice control; switch access) read this tree through platform accessibility APIs and send user actions back.

Native HTML elements come with correct roles, names, states and **keyboard behaviour** built in. A \`<button>\` is focusable, activates with Enter and Space, and is announced as "button". A \`<div onclick>\` has none of that. Most accessibility work is therefore choosing the right element, labelling it, and not breaking what the browser already provides.`,

  subtopics: [
    {
      title: "WCAG: POUR principles and conformance levels",
      body: `WCAG is organised under four principles:

| Principle | Meaning | Examples |
|---|---|---|
| **Perceivable** | Information can be perceived by some sense | alt text, captions, contrast, no info by colour alone |
| **Operable** | UI can be operated | keyboard access, no keyboard traps, enough time, focus visible |
| **Understandable** | Content and UI are understandable | page language, labels, error identification, consistent navigation |
| **Robust** | Works with assistive tech | valid roles/names/states, status messages |

Each **success criterion** has a level: **A** (minimum), **AA** (the usual legal target), **AAA** (enhanced, not required site-wide). WCAG 2.2 added criteria such as *Focus Not Obscured (Minimum)* (2.4.11), *Target Size (Minimum)* 24×24 CSS px (2.5.8), *Dragging Movements* (2.5.7) and *Accessible Authentication* (3.3.8), and removed *4.1.1 Parsing* as obsolete.`,
    },
    {
      title: "Keyboard access, focus order and tabindex",
      body: `Everything that works with a mouse must work with a keyboard: Tab/Shift+Tab moves between interactive elements, Enter activates links and buttons, Space toggles buttons and checkboxes, arrow keys move within composite widgets (radio groups, menus, tabs), Escape closes dialogs.

Focus order follows the **DOM order**, so keep source order logical. \`tabindex\` adjusts focusability:

- \`tabindex="0"\`: adds a non-interactive element to the tab order (only for custom widgets, with a role and key handling).
- \`tabindex="-1"\`: focusable from script (\`el.focus()\`) but not by Tab; useful for headings you move focus to after navigation, or dialog containers.
- **Positive values** (\`tabindex="3"\`) jump ahead of everything else and create a confusing order: avoid them.

Never remove the focus indicator without replacing it. Use \`:focus-visible\` to show a strong ring for keyboard users without showing it on mouse clicks.`,
      code: {
        language: "css",
        code: `/* Never: outline: none with no replacement */
:focus-visible {
  outline: 3px solid #1d4ed8;
  outline-offset: 2px;
}`,
      },
    },
    {
      title: "Skip links and focus management",
      body: `A **skip link** is the first focusable element on the page and jumps to \`<main>\`, so keyboard users do not tab through the whole navigation on every page. It can be visually hidden until focused.

In single-page apps, route changes do not reload the page, so focus stays on the clicked link and screen readers announce nothing. Move focus to the new page's \`<h1>\` (with \`tabindex="-1"\`) or announce the change. When opening a modal, move focus into it, keep Tab inside it, and return focus to the trigger on close; the native \`<dialog>\` element with \`showModal()\` handles most of this.`,
      code: {
        language: "html",
        code: `<body>
  <a class="skip-link" href="#main">Skip to main content</a>
  <header>…long navigation…</header>
  <main id="main" tabindex="-1">…</main>
</body>`,
      },
    },
    {
      title: "Colour contrast and not relying on colour",
      body: `WCAG 1.4.3 (AA) requires a contrast ratio of at least **4.5:1** for normal text and **3:1** for large text (at least 24px, or 18.66px bold). WCAG 1.4.11 requires **3:1** for UI component boundaries and meaningful graphics such as icons and focus rings. AAA raises text to 7:1 and 4.5:1.

The ratio is \`(L1 + 0.05) / (L2 + 0.05)\`, where L is the **relative luminance** of the lighter and darker colour (0 for black, 1 for white), so it ranges from 1:1 to 21:1.

Colour must not be the **only** way to convey information (1.4.1): an error shown only by a red border fails; add an icon and text. Links inside paragraphs need an underline or another non-colour cue.`,
    },
    {
      title: "Motion, zoom and testing",
      body: `Respect \`prefers-reduced-motion\` for large animations and parallax, which can trigger vestibular disorders. Do not disable zoom (\`user-scalable=no\`); content must reflow at 320 CSS px width (400% zoom) without horizontal scrolling (1.4.10).

Test in layers: automated tools (axe, Lighthouse) catch roughly a third of issues, such as missing alt, low contrast and missing labels. Then **unplug the mouse** and complete key journeys with the keyboard, inspect the accessibility tree in DevTools, and try a screen reader (VoiceOver on macOS/iOS, NVDA on Windows, TalkBack on Android).`,
    },
  ],

  syntax: {
    body: "Accessible foundations every page should have:",
    code: {
      language: "html",
      code: `<!doctype html>
<html lang="en">                       <!-- language for pronunciation -->
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1"> <!-- zoom allowed -->
  <title>Checkout – Step 2 of 3 – Acme</title>       <!-- unique, descriptive -->
</head>
<body>
  <a class="skip-link" href="#main">Skip to main content</a>
  <header><nav aria-label="Main">…</nav></header>
  <main id="main" tabindex="-1">
    <h1>Delivery details</h1>
    <label for="postcode">Postcode</label>
    <input id="postcode" name="postcode" autocomplete="postal-code">
    <button type="submit">Continue to payment</button>
  </main>
</body>
</html>`,
    },
  },

  examples: [
    {
      id: "div-vs-button",
      title: "A div button versus a real button",
      level: "basic",
      language: "html",
      code: `<!-- Not focusable, no role, no keyboard activation -->
<div class="btn" onclick="save()">Save</div>

<!-- Focusable, announced as "Save, button", Enter and Space work -->
<button type="button" class="btn" onclick="save()">Save</button>`,
      explanation: "Both look identical with CSS. Only the `<button>` appears in the tab order, is exposed with role `button` and name \"Save\" in the accessibility tree, and fires `click` on Enter and Space. Recreating that on the div needs `role`, `tabindex` and key handlers, and is still easy to get wrong.",
    },
    {
      id: "contrast-js",
      title: "Computing a WCAG contrast ratio",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const channels = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

console.log(contrast("#000000", "#ffffff"));
console.log(contrast("#777777", "#ffffff")); // just below 4.5
console.log(contrast("#767676", "#ffffff")); // just above 4.5`,
      expectedOutput: `21
4.48
4.54`,
      explanation: "Relative luminance linearises each sRGB channel and weights green most because human eyes are most sensitive to it. `#777` on white is a classic near miss: it fails AA for body text, while the barely darker `#767676` passes. Note that WCAG requires *at least* 4.5:1, so 4.48 fails even though it rounds to 4.5.",
    },
    {
      id: "error-not-colour",
      title: "Errors that do not rely on colour",
      level: "intermediate",
      language: "html",
      code: `<label for="email">Email</label>
<input id="email" type="email" aria-invalid="true" aria-describedby="email-err">
<p id="email-err" class="error">
  <svg aria-hidden="true" focusable="false"><use href="#icon-alert"/></svg>
  Enter an email address in the format name@example.com
</p>`,
      explanation: "The error is conveyed by text and an icon, not only a red border. `aria-invalid` exposes the invalid state; `aria-describedby` makes the screen reader read the message when the field is focused. The decorative icon is hidden from assistive technology.",
    },
    {
      id: "spa-focus",
      title: "Real-world: managing focus after client-side navigation",
      level: "real-world",
      language: "javascript",
      code: `// Called by your router after rendering the new page
function onRouteRendered() {
  const heading = document.querySelector("main h1");
  if (heading) {
    heading.setAttribute("tabindex", "-1"); // focusable by script only
    heading.focus();                         // screen reader announces the new page title
  }
  document.title = heading ? heading.textContent + " – Acme" : "Acme";
}`,
      explanation: "Without a full page load, screen readers do not announce anything and keyboard focus stays on the old link, possibly now removed from the DOM. Moving focus to the new `<h1>` and updating `document.title` restores the feedback a real navigation gives. Frameworks such as Next.js include a route announcer for the same reason.",
    },
  ],

  internals: `### From DOM to platform APIs

The browser derives the accessibility tree from the DOM and computed styles. Elements with \`display: none\` or \`visibility: hidden\`, or inside \`hidden\`/\`inert\` subtrees, are removed; purely presentational \`<div>\`s and \`<span>\`s are usually collapsed ("ignored") so the tree is smaller than the DOM. The tree is then mapped onto the operating system API: **UIA/MSAA/IAccessible2** on Windows, **NSAccessibility** on macOS, **AT-SPI** on Linux, and the Android/iOS equivalents. The mappings are specified in W3C's *HTML Accessibility API Mappings* (HTML-AAM).

### Screen reader browse mode

Screen readers on desktop maintain a *virtual buffer* of the page. In browse mode, keys like H (next heading), D or R (landmark), T (table) and F (form field) navigate by structure; that is why headings and landmarks matter so much. In forms or application widgets they switch to *focus mode* and pass keys through to the page.

### Keyboard focus

Browsers maintain a *sequential focus navigation order* from the DOM, \`tabindex\` and focusability rules. Natively focusable: links with \`href\`, buttons, form controls, \`<summary>\`, elements with \`tabindex\`, \`contenteditable\`, and (in most browsers) scrollable regions. The \`inert\` attribute removes a subtree from focus and the accessibility tree, which is how modal dialogs make the background unreachable.

### Contrast maths

Relative luminance is defined in WCAG using sRGB linearisation. WCAG 3 (still a draft) explores a different perceptual contrast model (APCA); WCAG 2.x ratios remain the legal benchmark today.`,

  mistakes: [
    {
      title: "Removing the focus outline",
      explanation: "`outline: none` makes keyboard users lose track of where they are (WCAG 2.4.7). Restyle it instead.",
      wrong: { language: "css", code: `*:focus { outline: none; }` },
      right: { language: "css", code: `:focus-visible { outline: 3px solid #1d4ed8; outline-offset: 2px; }` },
    },
    {
      title: "Positive tabindex values",
      explanation: "Positive values pull elements ahead of the natural order, so Tab jumps around unpredictably. Fix the DOM order instead.",
      wrong: { language: "html", code: `<input tabindex="2"><input tabindex="1"><button tabindex="3">Go</button>` },
      right: { language: "html", code: `<input><input><button>Go</button>` },
    },
    {
      title: "Clickable divs and spans",
      explanation: "They are not focusable, not announced as interactive and do not respond to Enter/Space.",
      wrong: { language: "html", code: `<span class="link" onclick="go('/pricing')">Pricing</span>` },
      right: { language: "html", code: `<a href="/pricing">Pricing</a>` },
    },
    {
      title: "Disabling zoom",
      explanation: "`user-scalable=no` or `maximum-scale=1` prevents low-vision users from zooming. Modern iOS ignores it for accessibility reasons, but other browsers may honour it.",
      wrong: { language: "html", code: `<meta name="viewport" content="width=device-width, maximum-scale=1, user-scalable=no">` },
      right: { language: "html", code: `<meta name="viewport" content="width=device-width, initial-scale=1">` },
    },
  ],

  bestPractices: [
    "Use native elements (`button`, `a href`, `input`, `select`, `dialog`) before building custom widgets.",
    "Set `lang` on `<html>` and give every page a unique, descriptive `<title>`.",
    "Keep DOM order equal to visual and reading order; never use positive `tabindex`.",
    "Provide a clearly visible `:focus-visible` style with at least 3:1 contrast against its background.",
    "Meet 4.5:1 contrast for body text and 3:1 for large text, UI boundaries and icons; never convey meaning by colour alone.",
    "Combine automated checks (axe, Lighthouse) with keyboard-only and screen reader testing of key user journeys.",
  ],

  interview: [
    {
      question: "What is the accessibility tree?",
      answer: "A tree the browser derives from the DOM and CSS that contains only semantically relevant nodes, each with a role, accessible name, states/properties and value. Assistive technologies consume it through operating system accessibility APIs. Hidden content is excluded and generic containers are often collapsed.",
      level: "intermediate",
    },
    {
      question: "What are the WCAG conformance levels and which one do most organisations target?",
      answer: "A (minimum), AA and AAA (enhanced). Most laws and procurement policies require WCAG 2.1 or 2.2 level AA, which includes all A and AA success criteria. AAA is not recommended as a blanket requirement because some content cannot satisfy it.",
      level: "beginner",
    },
    {
      question: "When would you use `tabindex=\"-1\"`?",
      answer: "To make an element focusable programmatically without adding it to the Tab sequence: for example moving focus to a page heading after an SPA route change, to an error summary after form submission, or to a dialog container when it opens.",
      level: "intermediate",
    },
    {
      question: "Why are automated accessibility tests not enough?",
      answer: "Tools can detect machine-checkable issues (missing alt, low contrast, missing labels, invalid ARIA) but not whether alt text is meaningful, whether focus order makes sense, whether a custom widget is operable by keyboard, or whether announcements are understandable. Manual keyboard and screen reader testing is required.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "contrast-check",
      title: "WCAG contrast checker",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `checkContrast(fg, bg, largeText)` taking two 6-digit hex colours (e.g. `\"#1a2b3c\"`) and a boolean. Return `{ ratio, aa, aaa }` where `ratio` is rounded to 2 decimals, `aa` is true when the ratio meets the AA threshold (4.5, or 3 for large text) and `aaa` likewise for AAA (7, or 4.5 for large text). Compare the **unrounded** ratio against thresholds.",
      requirements: ["Implement relative luminance with sRGB linearisation", "Order colours so the ratio is always ≥ 1", "Use different thresholds for large text"],
      input: `checkContrast("#777777", "#ffffff", false)`,
      expectedOutput: "{ ratio: 4.48, aa: false, aaa: false }",
      starter: `function checkContrast(fg, bg, largeText) {
  // Starter: returns a fixed ratio instead of computing WCAG relative luminance.
  const ratio = 1;
  return { ratio, aa: largeText, aaa: false };
}
`,
      hints: [
        "Parse the hex into r, g, b in 0–255, then divide by 255.",
        "Linearise: `c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4`; L = 0.2126R + 0.7152G + 0.0722B.",
        "ratio = (lighter + 0.05) / (darker + 0.05). Round only for the returned `ratio` field.",
      ],
      tests: [
        { description: "black on white", call: `checkContrast("#000000", "#ffffff", false)`, expected: { ratio: 21, aa: true, aaa: true } },
        { description: "#777 on white fails AA for body text", call: `checkContrast("#777777", "#ffffff", false)`, expected: { ratio: 4.48, aa: false, aaa: false } },
        { description: "#777 on white passes AA for large text", call: `checkContrast("#777777", "#ffffff", true)`, expected: { ratio: 4.48, aa: true, aaa: false } },
        { description: "order does not matter", call: `checkContrast("#ffffff", "#595959", false)`, expected: { ratio: 7, aa: true, aaa: true }, hidden: true },
        { description: "same colour", call: `checkContrast("#2563eb", "#2563eb", true)`, expected: { ratio: 1, aa: false, aaa: false }, hidden: true },
      ],
      solution: `function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function checkContrast(fg, bg, largeText) {
  const a = luminance(fg);
  const b = luminance(bg);
  const raw = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  return {
    ratio: Math.round(raw * 100) / 100,
    aa: raw >= (largeText ? 3 : 4.5),
    aaa: raw >= (largeText ? 4.5 : 7),
  };
}`,
      explanation: "WCAG contrast uses relative luminance, not raw RGB averages. Putting the lighter luminance on top guarantees a ratio ≥ 1. Thresholds are compared against the unrounded value, so 4.48 correctly fails the 4.5 requirement. `#595959` on white is exactly the commonly cited 7:1 boundary.",
    },
    {
      kind: "self-check",
      id: "keyboard-audit",
      title: "Keyboard audit of a real page",
      difficulty: "easy",
      language: "text",
      prompt: "Pick any site you use (or your own project). Without touching the mouse, complete one key journey, such as searching and opening a result, or adding an item to a cart. Record what you find.",
      requirements: ["Use only Tab, Shift+Tab, Enter, Space, arrows and Escape", "Note each barrier with the WCAG criterion it breaks", "Propose a markup or CSS fix for each"],
      hints: ["Watch whether you can always see where focus is.", "Open and close any menu or dialog; check whether focus returns to its trigger."],
      checklist: [
        "A skip link exists or you noted its absence (2.4.1 Bypass Blocks)",
        "Focus was visible on every interactive element (2.4.7) and never hidden behind sticky headers (2.4.11)",
        "Every action in the journey was reachable and operable by keyboard (2.1.1) with no keyboard trap (2.1.2)",
        "Focus order matched the visual order (2.4.3)",
        "Dialogs moved focus inside on open and returned it to the trigger on close",
      ],
      solution: `Example findings for an e-commerce site:
1. No skip link: 34 Tab presses to reach the product grid → add <a href="#main" class="skip-link">.
2. "Add to cart" is a <div onclick> → not reachable (2.1.1) → replace with <button type="button">.
3. Focus ring removed with outline:none (2.4.7) → add :focus-visible { outline: 3px solid … }.
4. Sticky header covers focused links when tabbing upwards (2.4.11) → add scroll-padding-top equal to header height.
5. Cart drawer does not trap or return focus → use <dialog> with showModal() and restore focus on close.`,
      explanation: "Keyboard testing is the quickest high-value manual check: it exposes non-semantic controls, missing focus styles and broken focus management, which automated tools often miss.",
    },
  ],

  quiz: [
    {
      id: "q-pour",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which WCAG principle covers \"all functionality is available from a keyboard\"?",
      options: ["Perceivable", "Operable", "Understandable", "Robust"],
      answer: 1,
      explanation: "Keyboard access is in Guideline 2.1 under the Operable principle.",
    },
    {
      id: "q-contrast-threshold",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What minimum contrast ratio does WCAG AA require for normal-sized body text?",
      options: ["3:1", "4.5:1", "7:1", "21:1"],
      answer: 1,
      optionNotes: ["3:1 is for large text and UI components.", null, "7:1 is AAA.", "21:1 is the maximum possible (black on white)."],
      explanation: "AA requires 4.5:1 for normal text and 3:1 for large text (≥ 24px, or ≥ 18.66px bold).",
    },
    {
      id: "q-tabindex",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which statements about `tabindex` are true? (Select all that apply)",
      options: ["`tabindex=\"0\"` adds an element to the Tab order in DOM order", "`tabindex=\"-1\"` makes an element focusable only via script", "Positive values are the recommended way to fix focus order", "Buttons need `tabindex=\"0\"` to be focusable"],
      answers: [0, 1],
      optionNotes: [null, null, "Positive values create confusing jumps; fix DOM order instead.", "Buttons are natively focusable."],
      explanation: "0 inserts into natural order, -1 enables programmatic focus. Positive values are an anti-pattern and native controls are already focusable.",
    },
    {
      id: "q-colour-only",
      format: "boolean",
      category: "scenario",
      difficulty: "easy",
      prompt: "Marking invalid form fields only with a red border meets WCAG.",
      answer: false,
      explanation: "WCAG 1.4.1 forbids conveying information by colour alone, and 3.3.1 requires errors to be identified in text.",
    },
    {
      id: "q-wcag-version",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which WCAG version, published in October 2023, is the current W3C Recommendation? (e.g. 2.0)",
      accepted: ["2.2", "WCAG 2.2"],
      explanation: "WCAG 2.2 added criteria such as focus not obscured, target size minimum and accessible authentication.",
    },
  ],

  recap: [
    "Accessibility serves permanent, temporary and situational disabilities; WCAG 2.2 AA is the usual target.",
    "WCAG is organised by POUR: perceivable, operable, understandable, robust.",
    "Browsers expose role, name, state and value via the accessibility tree; native elements provide these for free.",
    "Everything must work by keyboard in a logical order with a visible focus indicator; avoid positive tabindex.",
    "Text needs 4.5:1 contrast (3:1 large); UI parts need 3:1; never rely on colour alone.",
    "Automated tools find only part of the issues; test with keyboard and a screen reader.",
  ],

  flashcards: [
    { id: "fc-pour", kind: "definition", front: "What does POUR stand for?", back: "Perceivable, Operable, Understandable, Robust: the four WCAG principles." },
    { id: "fc-tree", kind: "concept", front: "Four things the accessibility tree exposes per node?", back: "Role, accessible name, states/properties, value." },
    { id: "fc-contrast", kind: "syntax", front: "Contrast ratio formula?", back: "(L1 + 0.05) / (L2 + 0.05), with L1 the lighter relative luminance." },
    { id: "fc-tabindex", kind: "mistake", front: "Why avoid `tabindex=\"5\"`?", back: "Positive values jump ahead of the natural order and make navigation unpredictable." },
  ],

  references: [
    { label: "W3C: WCAG 2.2", url: "https://www.w3.org/TR/WCAG22/" },
    { label: "W3C WAI: What's new in WCAG 2.2", url: "https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/" },
    { label: "MDN: Accessibility", url: "https://developer.mozilla.org/en-US/docs/Web/Accessibility" },
    { label: "web.dev: Learn Accessibility", url: "https://web.dev/learn/accessibility" },
  ],
};

export default lesson;
