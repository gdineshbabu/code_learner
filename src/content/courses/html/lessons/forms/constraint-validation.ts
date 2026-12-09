import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "constraint-validation",
  title: "Form Validation: Constraint Attributes, ValidityState and Custom Messages",
  level: "intermediate",
  minutes: 40,
  summary: "Use built-in constraint validation (required, pattern, min/max, length, type) and its JavaScript API to give fast, accessible feedback, while always validating again on the server.",
  objectives: [
    "Apply constraint attributes and predict which ValidityState flag each one sets",
    "Write pattern attributes knowing they are implicitly anchored and compiled with the v flag",
    "Use checkValidity, reportValidity, setCustomValidity and the invalid event",
    "Style errors with :user-invalid instead of :invalid",
    "Explain why client-side validation never replaces server-side validation",
  ],
  keyConcepts: ["Constraint validation", "required", "pattern", "min / max / step", "minlength / maxlength", "ValidityState", "checkValidity / reportValidity", "setCustomValidity", ":invalid vs :user-invalid", "novalidate / formnovalidate", "Server-side validation"],

  what: `**Constraint validation** is the browser's built-in form validation. You declare rules with attributes and the browser checks them before submission:

| Attribute | Rule | ValidityState flag |
|---|---|---|
| \`required\` | must not be empty | \`valueMissing\` |
| \`type="email"\` / \`"url"\` | must match the format | \`typeMismatch\` |
| \`pattern\` | must match a regular expression | \`patternMismatch\` |
| \`minlength\` / \`maxlength\` | length limits | \`tooShort\` / \`tooLong\` |
| \`min\` / \`max\` | range for numbers, dates, times | \`rangeUnderflow\` / \`rangeOverflow\` |
| \`step\` | allowed increments | \`stepMismatch\` |
| unparseable input in \`number\` / \`date\` | | \`badInput\` |
| \`setCustomValidity("msg")\` | your own rule | \`customError\` |

Each control exposes \`control.validity\` (a \`ValidityState\` object with these booleans plus \`valid\`), \`control.validationMessage\`, and methods \`checkValidity()\` and \`reportValidity()\`.`,

  why: `Validation catches mistakes **before** a round trip to the server, so users fix them while the context is fresh:

- Native validation is free, localised into the user's language, works without JavaScript, and is announced by screen readers.
- The constraint API lets you build custom error UIs **on top of** the browser's rules rather than re-implementing them.
- Getting the details right avoids frustrating UX: showing red errors before the user has typed anything, rejecting valid international names with an over-strict pattern, or blocking a perfectly valid email.

And the most important rule in production: **client-side validation is a convenience, not security**. Anyone can bypass it with DevTools, \`curl\` or a script. The server must validate everything again.`,

  how: `When a form is submitted, the browser runs **interactive constraint validation**:

1. For every submittable control that is a **candidate for validation** (not disabled, not \`readonly\`, not \`hidden\`/button types, not inside a \`<datalist>\`), it computes the validity flags.
2. For every invalid control, it fires a cancelable **\`invalid\` event** on that control.
3. If any \`invalid\` event was not cancelled, the browser focuses the first invalid control and shows a localised message bubble, and **submission is aborted**.
4. If all controls are valid, submission continues (building the entry list from the previous lesson).

Constraints on empty values: apart from \`required\`, the rules (pattern, min, minlength, type) **do not apply to an empty value**. An optional email field left blank is valid.

\`novalidate\` on the form, or \`formnovalidate\` on the submitting button, skips step 1–3 (useful for "Save draft").`,

  subtopics: [
    {
      title: "required, type, length and range constraints",
      body: `- \`required\` on a checkbox means it must be checked; on a radio group, one radio of that name must be checked; on a \`<select>\`, the selected option's value must not be empty (use a placeholder option with \`value=""\`).
- \`type="email"\` accepts \`a@b\` (no dot required) because intranet addresses exist; add \`multiple\` to allow comma-separated lists.
- \`minlength\`/\`maxlength\` count UTF-16 code units. \`maxlength\` **prevents** typing beyond the limit; \`tooShort\`/\`tooLong\` are only reported after the **user** has edited the value, never for a value set by script or by the \`value\` attribute.
- \`min\`/\`max\` work for \`number\`, \`range\`, \`date\`, \`time\`, \`month\`, \`week\` and \`datetime-local\`. \`step\` defaults to \`1\` for numbers (so \`2.5\` is a step mismatch unless you set \`step="any"\` or \`step="0.01"\`), and to 60 seconds for times.`,
      code: {
        language: "html",
        code: `<input type="number" name="price" min="0" step="0.01">
<input type="date" name="checkin" min="2026-01-01" max="2026-12-31">
<select name="size" required>
  <option value="">Choose a size</option>
  <option>S</option><option>M</option>
</select>`,
      },
    },
    {
      title: "pattern: anchored, v-flag regular expressions",
      body: `The \`pattern\` value is compiled as \`^(?:pattern)$\` with the **\`v\` flag** (Unicode sets mode; the spec switched from \`u\` to \`v\` in 2023). Consequences:

- It is **implicitly anchored**: \`pattern="[0-9]{4}"\` rejects \`12345\`; do not add your own \`^\`/\`$\` (harmless but redundant).
- \`v\` mode is stricter about some characters inside classes: characters such as \`-\`, \`(\`, \`)\`, \`[\`, \`{\`, \`/\` and \`|\` must be escaped inside \`[...]\`. \`[a-z-]\` is a syntax error in \`v\` mode; write \`[a-z\\-]\`. An invalid pattern is **ignored** (no constraint).
- It only applies to text-like types (\`text\`, \`search\`, \`tel\`, \`url\`, \`email\`, \`password\`).
- Always describe the expected format in visible text (and \`title\` adds it to the browser's message in some browsers).`,
    },
    {
      title: "The constraint validation API",
      body: `- \`el.validity\`: the \`ValidityState\` flags.
- \`el.checkValidity()\`: returns a boolean and fires \`invalid\` on failure, without UI.
- \`el.reportValidity()\`: same, plus shows the browser's message bubble.
- \`form.checkValidity()\` / \`form.reportValidity()\`: for all controls.
- \`el.setCustomValidity(message)\`: a non-empty string makes the control invalid (\`customError\`) with that message; **an empty string clears it**. Forgetting to clear it leaves the field permanently invalid.
- \`el.willValidate\`: whether the control is a candidate for validation.
- \`invalid\` event: does **not** bubble; listen in the capture phase on the form (\`form.addEventListener("invalid", fn, true)\`) to handle all controls in one place.`,
      code: {
        language: "javascript",
        code: `confirmInput.addEventListener("input", () => {
  confirmInput.setCustomValidity(
    confirmInput.value === password.value ? "" : "Passwords do not match"
  );
});`,
      },
    },
    {
      title: ":invalid vs :user-invalid and accessible error messages",
      body: `\`:invalid\` matches as soon as the page loads: an empty required field is red before the user has touched it. \`:user-invalid\` (and \`:user-valid\`) match only after the user has interacted with the control (changed and blurred it, or tried to submit). It is supported in all major engines since 2023, so prefer it for error styling.

For custom error messages that work for everyone:

- Put the message in an element referenced by \`aria-describedby\` on the input.
- Set \`aria-invalid="true"\` on invalid controls when you render your own errors.
- On submit, show an error summary at the top (focusable, with links to the fields) for long forms, and move focus to it or to the first invalid field.
- Never rely on colour alone: include an icon or the word "Error".`,
    },
    {
      title: "Client validation is UX; server validation is security",
      body: `Everything in the browser can be bypassed: remove \`required\` in DevTools, submit with \`curl\`, or call your API directly. So:

- Validate and **normalise** on the server with the same (or stricter) rules, ideally using a shared schema (for example Zod or a JSON Schema) to keep client and server in sync.
- Return field-level errors (\`{ "email": "Already registered" }\`) and render them next to fields with \`setCustomValidity\` or your own messages.
- Some rules can only be checked on the server: uniqueness, stock levels, authorisation, rate limits.`,
    },
  ],

  syntax: {
    body: "Constraint attributes and the most-used API calls.",
    code: {
      language: "html",
      code: `<form id="f" action="/register" method="post">
  <label for="user">Username (3–20 letters or digits)</label>
  <input id="user" name="username" required minlength="3" maxlength="20"
         pattern="[A-Za-z0-9]+" aria-describedby="user-hint">
  <p id="user-hint">Letters and digits only.</p>

  <label for="age">Age</label>
  <input id="age" name="age" type="number" min="18" max="120">

  <button>Register</button>
  <button formnovalidate formaction="/register/draft">Save draft</button>
</form>

<script>
  const user = document.querySelector("#user");
  console.log(user.validity.valueMissing);  // true while empty
  user.checkValidity();                      // false, fires "invalid"
  user.reportValidity();                     // false, shows the bubble
  user.setCustomValidity("Username taken");  // customError = true
  user.setCustomValidity("");                // clear it again
</script>`,
    },
  },

  examples: [
    {
      id: "required-email",
      title: "Native validation with zero JavaScript",
      level: "basic",
      language: "html",
      code: `<form action="/subscribe" method="post">
  <label for="email">Email</label>
  <input id="email" name="email" type="email" required autocomplete="email">
  <button>Subscribe</button>
</form>`,
      explanation: "Submitting empty shows \"Please fill in this field\" (localised); submitting `ada` shows an \"include an @\" message; submission is blocked in both cases and focus moves to the field. `ada@example` is accepted: the HTML email rule does not require a dot.",
    },
    {
      id: "pattern-anchoring",
      title: "pattern is implicitly anchored and uses the v flag",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// How browsers compile the pattern attribute:
function matchesPattern(pattern, value) {
  let re;
  try {
    re = new RegExp("^(?:" + pattern + ")$", "v");
  } catch {
    return "invalid pattern (ignored)";
  }
  return re.test(value);
}

console.log(matchesPattern("[0-9]{4}", "2026"));
console.log(matchesPattern("[0-9]{4}", "12345"));  // anchored: no partial match
console.log(matchesPattern("[a-z-]+", "ab-c"));    // '-' must be escaped in v mode
console.log(matchesPattern("[a-z\\\\-]+", "ab-c"));
console.log(/[0-9]{4}/.test("12345"));            // a plain JS regex would match`,
      expectedOutput: `true
false
invalid pattern (ignored)
true
true`,
      explanation: "The browser wraps the pattern in `^(?:…)$`, so it must match the **whole** value. Under the `v` flag a bare `-` at the end of a character class is a syntax error, and browsers silently ignore invalid patterns (logging a console warning), leaving the field unconstrained. In HTML you would write `pattern=\"[a-z\\-]+\"`.",
    },
    {
      id: "validity-flags",
      title: "Computing ValidityState flags",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `function validity({ value, required, min, max, step = 1 }) {
  const empty = value === "";
  const n = Number(value);
  const state = {
    valueMissing: Boolean(required && empty),
    rangeUnderflow: !empty && min !== undefined && n < min,
    rangeOverflow: !empty && max !== undefined && n > max,
    stepMismatch: !empty && step !== "any" && (n - (min ?? 0)) % step !== 0,
  };
  state.valid = !Object.values(state).some(Boolean);
  return state;
}

console.log(validity({ value: "", required: true, min: 1 }));
console.log(validity({ value: "", min: 1 }).valid);         // optional + empty
console.log(validity({ value: "0", min: 1, max: 10 }).rangeUnderflow);
console.log(validity({ value: "4", min: 1, step: 2 }).stepMismatch); // base is min`,
      expectedOutput: `{ valueMissing: true, rangeUnderflow: false, rangeOverflow: false, stepMismatch: false, valid: false }
true
true
true`,
      explanation: "Only `required` applies to an empty value, which is why the optional field is valid. The step base is `min` (or 0), so with `min=1 step=2` the allowed values are 1, 3, 5 …, and 4 is a mismatch. Real browsers also handle decimal steps with tolerance for floating-point error.",
    },
    {
      id: "custom-errors",
      title: "Custom error UI on top of the native rules",
      level: "advanced",
      language: "html",
      code: `<form id="signup" novalidate>
  <label for="em">Email</label>
  <input id="em" name="email" type="email" required aria-describedby="em-err">
  <p id="em-err" class="error" hidden></p>
  <button>Sign up</button>
</form>

<style>
  input:user-invalid { border-color: #b00020; }
</style>

<script type="module">
  const form = document.querySelector("#signup");
  const messages = {
    valueMissing: "Enter your email address",
    typeMismatch: "Enter an email address like name@example.com",
  };

  function show(input) {
    const err = document.getElementById(input.getAttribute("aria-describedby"));
    const key = Object.keys(messages).find((k) => input.validity[k]);
    err.textContent = key ? messages[key] : "";
    err.hidden = !key;
    input.setAttribute("aria-invalid", String(Boolean(key)));
  }

  form.addEventListener("submit", (e) => {
    const invalid = [...form.elements].filter((el) => el.willValidate && !el.checkValidity());
    invalid.forEach(show);
    if (invalid.length) {
      e.preventDefault();
      invalid[0].focus();
    }
  });
  form.addEventListener("input", (e) => {
    if (e.target.getAttribute("aria-invalid") === "true") show(e.target);
  });
</script>`,
      explanation: "`novalidate` disables the browser's bubbles but **not** the constraint API: `validity` and `checkValidity()` still work, so we reuse the native rules with our own copy. Messages are linked via `aria-describedby`, `aria-invalid` exposes the state, focus moves to the first error, and errors clear as the user fixes them. Without JavaScript the form still has `required` and `type=email` semantics for the server to enforce.",
    },
    {
      id: "real-world-server",
      title: "Real-world: mirroring rules on the server",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// The same rules the HTML declares, enforced server-side.
const rules = {
  username: { required: true, pattern: /^[A-Za-z0-9]{3,20}$/ },
  age: { required: false, min: 18, max: 120 },
};

function validate(body) {
  const errors = {};
  for (const [field, rule] of Object.entries(rules)) {
    const raw = (body[field] ?? "").trim();
    if (raw === "") {
      if (rule.required) errors[field] = "required";
      continue;
    }
    if (rule.pattern && !rule.pattern.test(raw)) errors[field] = "format";
    if (rule.min !== undefined && Number(raw) < rule.min) errors[field] = "too small";
    if (rule.max !== undefined && Number(raw) > rule.max) errors[field] = "too large";
  }
  return errors;
}

// A request crafted with curl, bypassing every HTML attribute:
console.log(validate({ username: "<script>", age: "7" }));
console.log(validate({ username: "ada99" }));`,
      expectedOutput: `{ username: 'format', age: 'too small' }
{}`,
      explanation: "The browser never saw this request, so only the server stands between bad data and the database. Returning field-keyed errors lets the client display them next to the right inputs (for example with `setCustomValidity`).",
    },
  ],

  internals: `### Candidates for validation

A control is **barred from constraint validation** if it is disabled, \`readonly\`, a \`hidden\`/\`reset\`/\`button\` input, an \`<output>\`, \`<object>\` or \`<fieldset>\`, or has a \`<datalist>\` ancestor. \`willValidate\` returns false for these, and their validity is ignored on submit.

### Dirty flags

Each control tracks a **dirty value flag** (set when the user edits) and, for \`tooLong\`/\`tooShort\`, a "last changed by the user" condition. This is why a \`value="ab"\` attribute on an input with \`minlength="3"\` is **not** reported as \`tooShort\` until the user edits it. The same user-interaction tracking powers \`:user-invalid\`.

### Interactive validation step by step

On submit, the browser runs *statically validate the constraints*, which collects invalid controls and fires \`invalid\` on each (cancelable, non-bubbling). Then it reports the problem for the first one whose event was not cancelled: scrolls it into view, focuses it, and shows the UA message bubble (whose text comes from \`validationMessage\`, localised by the browser).

### Value sanitisation interplay

Values are sanitised before validation: \`type="number"\` with input \`12abc\` has \`value === ""\` and \`badInput === true\`, so \`required\` reports \`valueMissing\` and \`badInput\` together.

> [!NOTE]
> Before the spec switched \`pattern\` to the \`v\` flag (2023), it used \`u\`. Some patterns that were valid under \`u\` (such as \`[a-z-]\`) became invalid and are now silently ignored. Audit legacy patterns.`,

  mistakes: [
    {
      title: "Trusting client-side validation",
      explanation: "Attackers and buggy clients bypass the browser entirely. Validate on the server too.",
      wrong: { language: "javascript", code: `app.post("/register", (req, res) => {\n  db.insert(req.body); // "the form already checked it"\n});` },
      right: { language: "javascript", code: `app.post("/register", (req, res) => {\n  const errors = validate(req.body);\n  if (Object.keys(errors).length) return res.status(422).json({ errors });\n  db.insert(normalise(req.body));\n});` },
    },
    {
      title: "Forgetting to clear setCustomValidity",
      explanation: "A non-empty custom message keeps the control invalid forever, so the form can never be submitted. Always set `\"\"` when the condition passes.",
      wrong: { language: "javascript", code: `if (pw.value !== confirm.value) confirm.setCustomValidity("Passwords differ");` },
      right: { language: "javascript", code: `confirm.setCustomValidity(pw.value === confirm.value ? "" : "Passwords differ");` },
    },
    {
      title: "Styling :invalid on page load",
      explanation: "Empty required fields match `:invalid` immediately, so users see errors before typing. Use `:user-invalid`.",
      wrong: { language: "css", code: `input:invalid { border-color: red; }` },
      right: { language: "css", code: `input:user-invalid { border-color: #b00020; }` },
    },
    {
      title: "Over-strict name and phone patterns",
      explanation: "Patterns like `[A-Za-z]+` reject \"José\", \"O'Brien\" and \"Nguyễn Văn An\". Validate only what you truly need (often just `required`), and accept international formats.",
      wrong: { language: "html", code: `<input name="name" pattern="[A-Za-z]+" required>` },
      right: { language: "html", code: `<input name="name" autocomplete="name" required maxlength="100">` },
    },
    {
      title: "Unescaped hyphen in a pattern character class",
      explanation: "Under the `v` flag `[A-Za-z0-9_-]` is invalid, so the browser ignores the pattern and accepts anything.",
      wrong: { language: "html", code: `<input name="slug" pattern="[a-z0-9-]+">` },
      right: { language: "html", code: `<input name="slug" pattern="[a-z0-9\\-]+">` },
    },
  ],

  bestPractices: [
    "Declare rules with HTML attributes first; use the constraint API to customise messages, not to reimplement rules.",
    "Style errors with `:user-invalid`, link messages with `aria-describedby` and set `aria-invalid`.",
    "Describe formats and requirements in visible text before the user makes a mistake.",
    "Use `novalidate` only when you render your own messages, and still call `checkValidity()`.",
    "Use `formnovalidate` for \"Save draft\" or \"Back\" buttons.",
    "Validate everything again on the server and return field-level errors; share a schema between client and server where possible.",
    "Test patterns in the console with the `v` flag: `new RegExp(\"^(?:\" + p + \")$\", \"v\")`.",
  ],

  interview: [
    {
      question: "Why do we still need server-side validation if HTML validates forms?",
      answer: "Client-side validation runs in an environment the user controls. It can be disabled in DevTools, skipped with `novalidate`, or bypassed entirely by sending HTTP requests directly. It exists for UX (fast feedback). The server is the security boundary and must validate, normalise and authorise every request; some checks, such as uniqueness, can only happen there.",
      level: "beginner",
    },
    {
      question: "What is the difference between checkValidity() and reportValidity()?",
      answer: "Both evaluate constraints, return a boolean and fire `invalid` events on failing controls. `reportValidity()` additionally reports the problem to the user: it focuses the first invalid control and shows the browser's message bubble.",
      level: "intermediate",
    },
    {
      question: "How does the pattern attribute differ from a JavaScript regex test?",
      answer: "The browser compiles it as `^(?:pattern)$` with the `v` flag, so it must match the entire value, and v-mode syntax rules apply (for example `-` must be escaped inside classes). Invalid patterns are ignored. It does not apply to an empty value, so combine it with `required` if the field is mandatory.",
      level: "intermediate",
    },
    {
      question: "How would you implement \"confirm password must match\" with native validation?",
      answer: "On `input` of either field, call `confirm.setCustomValidity(match ? \"\" : \"Passwords do not match\")`. The control then has `validity.customError`, blocks submission, and shows the message through the normal UI. Clearing with an empty string is essential.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "compute-validity",
      title: "Compute a ValidityState",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`getValidity(control)\` returning an object with exactly these boolean keys, in this order: \`valueMissing\`, \`typeMismatch\`, \`patternMismatch\`, \`tooShort\`, \`tooLong\`, \`rangeUnderflow\`, \`rangeOverflow\`, \`stepMismatch\`, \`valid\`.

The control is \`{ type, value, required?, pattern?, minLength?, maxLength?, min?, max?, step? }\` (assume the user has edited it). Rules:
- \`valueMissing\`: \`required\` and \`value === ""\`. If the value is empty, every other flag is \`false\`.
- \`typeMismatch\`: \`type === "email"\` and the value does not match \`/^[^\\s@]+@[^\\s@]+$/\`.
- \`patternMismatch\`: \`pattern\` given and \`new RegExp("^(?:" + pattern + ")$", "v")\` does not match.
- \`tooShort\` / \`tooLong\`: \`value.length\` below \`minLength\` / above \`maxLength\`.
- For \`type === "number"\` only: \`rangeUnderflow\` (< min), \`rangeOverflow\` (> max), \`stepMismatch\`: \`step\` (default 1, ignore if \`"any"\`) does not divide \`value - (min ?? 0)\` exactly.
- \`valid\`: no other flag is true.`,
      requirements: ["Return all nine keys in order", "Empty optional values are valid", "Range/step apply only to numbers"],
      input: `getValidity({ type: "number", value: "5", min: 1, max: 4 })`,
      expectedOutput: `{ valueMissing: false, typeMismatch: false, patternMismatch: false, tooShort: false, tooLong: false, rangeUnderflow: false, rangeOverflow: true, stepMismatch: false, valid: false }`,
      starter: `function getValidity(control) {
  return { valid: true };
}
`,
      hints: [
        "Create the object with all eight flags set to `false`, then return early (after computing `valid`) if the value is empty.",
        "For numbers, convert once with `Number(control.value)`; step base is `control.min ?? 0`.",
        "Compute `valid` last: `!Object.values(flags).some(Boolean)` before adding the key.",
      ],
      tests: [
        { description: "required and empty", call: `getValidity({ type: "text", value: "", required: true })`, expected: { valueMissing: true, typeMismatch: false, patternMismatch: false, tooShort: false, tooLong: false, rangeUnderflow: false, rangeOverflow: false, stepMismatch: false, valid: false } },
        { description: "optional empty email is valid", call: `getValidity({ type: "email", value: "" }).valid`, expected: true },
        { description: "bad email", call: `getValidity({ type: "email", value: "ada" }).typeMismatch`, expected: true },
        { description: "pattern is anchored", call: `getValidity({ type: "text", value: "12345", pattern: "[0-9]{4}" }).patternMismatch`, expected: true },
        { description: "number over max", call: `getValidity({ type: "number", value: "5", min: 1, max: 4 })`, expected: { valueMissing: false, typeMismatch: false, patternMismatch: false, tooShort: false, tooLong: false, rangeUnderflow: false, rangeOverflow: true, stepMismatch: false, valid: false } },
        { description: "step base is min", call: `getValidity({ type: "number", value: "4", min: 1, step: 2 }).stepMismatch`, expected: true },
        { description: "step any", call: `getValidity({ type: "number", value: "2.5", step: "any" }).valid`, expected: true, hidden: true },
        { description: "too short", call: `getValidity({ type: "password", value: "abc", minLength: 8 }).tooShort`, expected: true, hidden: true },
        { description: "range ignored for text", call: `getValidity({ type: "text", value: "0", min: 5 }).valid`, expected: true, hidden: true },
      ],
      solution: `function getValidity(control) {
  const { type, value, required, pattern, minLength, maxLength, min, max } = control;
  const step = control.step ?? 1;
  const flags = {
    valueMissing: false,
    typeMismatch: false,
    patternMismatch: false,
    tooShort: false,
    tooLong: false,
    rangeUnderflow: false,
    rangeOverflow: false,
    stepMismatch: false,
  };

  if (value === "") {
    flags.valueMissing = Boolean(required);
  } else {
    if (type === "email") flags.typeMismatch = !/^[^\\s@]+@[^\\s@]+$/.test(value);
    if (pattern !== undefined) flags.patternMismatch = !new RegExp("^(?:" + pattern + ")$", "v").test(value);
    if (minLength !== undefined) flags.tooShort = value.length < minLength;
    if (maxLength !== undefined) flags.tooLong = value.length > maxLength;
    if (type === "number") {
      const n = Number(value);
      if (min !== undefined) flags.rangeUnderflow = n < min;
      if (max !== undefined) flags.rangeOverflow = n > max;
      if (step !== "any") flags.stepMismatch = (n - (min ?? 0)) % step !== 0;
    }
  }

  return { ...flags, valid: !Object.values(flags).some(Boolean) };
}`,
      explanation: "This mirrors the browser's per-flag rules: empty values only fail `required`, patterns are anchored with the `v` flag, and range/step checks apply to numeric types with `min` as the step base. Real browsers additionally use floating-point tolerance for decimal steps and only report `tooShort`/`tooLong` after user edits.",
    },
    {
      kind: "code",
      id: "first-message",
      title: "Pick the error message to show",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `messageFor(validity, label)` that returns the first applicable message for a `ValidityState`-like object, checking flags in this priority order: `valueMissing` → `\"Enter <label>\"`, `typeMismatch` → `\"Enter a valid <label>\"`, `patternMismatch` → `\"<label> has the wrong format\"`, `tooShort` → `\"<label> is too short\"`, `rangeUnderflow` → `\"<label> is too low\"`, `rangeOverflow` → `\"<label> is too high\"`. If `customError` is true, return `null` (the custom message is already set). If nothing is wrong, return `\"\"`. Use the label exactly as given (lowercase is fine).",
      requirements: ["customError takes precedence and returns null", "Return the first matching message", "Return an empty string when valid"],
      starter: `function messageFor(validity, label) {
  return "Invalid";
}
`,
      hints: ["Check `customError` first.", "An ordered array of `[flag, template]` pairs and `find` keeps the priority explicit."],
      tests: [
        { description: "valueMissing", call: `messageFor({ valueMissing: true, typeMismatch: false }, "email address")`, expected: "Enter email address" },
        { description: "typeMismatch", call: `messageFor({ typeMismatch: true }, "email address")`, expected: "Enter a valid email address" },
        { description: "valid", call: `messageFor({ valid: true }, "name")`, expected: "" },
        { description: "custom error", call: `messageFor({ customError: true, valueMissing: true }, "name")`, expected: null },
        { description: "priority order", call: `messageFor({ rangeOverflow: true, patternMismatch: true }, "code")`, expected: "code has the wrong format", hidden: true },
      ],
      solution: `const ORDER = [
  ["valueMissing", (l) => "Enter " + l],
  ["typeMismatch", (l) => "Enter a valid " + l],
  ["patternMismatch", (l) => l + " has the wrong format"],
  ["tooShort", (l) => l + " is too short"],
  ["rangeUnderflow", (l) => l + " is too low"],
  ["rangeOverflow", (l) => l + " is too high"],
];

function messageFor(validity, label) {
  if (validity.customError) return null;
  const match = ORDER.find(([flag]) => validity[flag]);
  return match ? match[1](label) : "";
}`,
      explanation: "Several flags can be true at once; users should see one clear, specific message. Ordering by priority (missing before format before range) matches how people fix fields, and skipping custom errors avoids overwriting server or cross-field messages.",
    },
    {
      kind: "self-check",
      id: "validated-signup",
      title: "Build a validated sign-up form",
      difficulty: "hard",
      language: "html",
      prompt: "Build a sign-up form with username (3–20 letters, digits or hyphens), email, password (min 12), confirm password, age (optional, 13–120, whole numbers), and a required terms checkbox. Use native constraints, a matching-password rule via `setCustomValidity`, `:user-invalid` styling, and accessible inline error messages. Include a \"Save draft\" button that skips validation. Then bypass validation with DevTools and confirm your (pseudo-)server code would reject the data.",
      requirements: ["Native constraint attributes", "Custom password-match rule", "Accessible errors", "Draft button skips validation", "Server-side check"],
      hints: ["Remember the `v` flag when writing the username pattern.", "The terms checkbox can simply be `required`.", "`formnovalidate` belongs on the draft button."],
      checklist: [
        "Username uses `required minlength=\"3\" maxlength=\"20\" pattern=\"[A-Za-z0-9\\-]+\"` (hyphen escaped)",
        "Email uses `type=\"email\" required autocomplete=\"email\"`",
        "Password uses `minlength=\"12\" autocomplete=\"new-password\"`; confirm uses `setCustomValidity` and clears it with `\"\"`",
        "Age is `type=\"number\" min=\"13\" max=\"120\" step=\"1\"` and not required",
        "Errors are linked with `aria-describedby` and styled with `:user-invalid`",
        "\"Save draft\" has `formnovalidate`",
        "Server-side validation rejects a request that bypasses the browser",
      ],
      solution: `<form action="/signup" method="post">
  <label for="u">Username</label>
  <input id="u" name="username" required minlength="3" maxlength="20"
         pattern="[A-Za-z0-9\\-]+" aria-describedby="u-hint" autocomplete="username">
  <p id="u-hint">3–20 letters, digits or hyphens.</p>

  <label for="e">Email</label>
  <input id="e" name="email" type="email" required autocomplete="email">

  <label for="p">Password</label>
  <input id="p" name="password" type="password" minlength="12" required
         autocomplete="new-password" aria-describedby="p-hint">
  <p id="p-hint">At least 12 characters.</p>

  <label for="c">Confirm password</label>
  <input id="c" name="confirm" type="password" required autocomplete="new-password">

  <label for="a">Age (optional)</label>
  <input id="a" name="age" type="number" min="13" max="120" step="1">

  <label><input type="checkbox" name="terms" required> I accept the terms</label>

  <button>Create account</button>
  <button formnovalidate formaction="/signup/draft">Save draft</button>
</form>

<style>
  input:user-invalid { border: 2px solid #b00020; }
</style>

<script type="module">
  const p = document.querySelector("#p");
  const c = document.querySelector("#c");
  const check = () => c.setCustomValidity(c.value === p.value ? "" : "Passwords do not match");
  p.addEventListener("input", check);
  c.addEventListener("input", check);
</script>`,
      explanation: "Declarative constraints handle presence, format, length and range; one custom rule handles the cross-field check and is always cleared when satisfied. `:user-invalid` avoids premature errors, `formnovalidate` lets drafts through, and the server repeats every rule because none of this is enforceable in the browser.",
    },
  ],

  quiz: [
    {
      id: "q-pattern-anchor",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With `<input pattern=\"[0-9]{3}\">`, which value is valid?",
      options: ["12", "1234", "123", "a123"],
      answer: 2,
      optionNotes: ["Too few digits.", "Patterns are anchored: `1234` does not match `^(?:[0-9]{3})$`.", null, "The whole value must match."],
      explanation: "The pattern is compiled as `^(?:[0-9]{3})$`, so the value must be exactly three digits.",
    },
    {
      id: "q-empty-optional",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "An empty, non-required `<input type=\"email\">` is invalid because an empty string is not an email address.",
      answer: false,
      explanation: "Apart from `required`, constraints do not apply to empty values. An empty optional field is valid.",
    },
    {
      id: "q-custom-clear",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After the user fixes the mismatch, the form still refuses to submit. Why?",
      code: { language: "javascript", code: `confirm.addEventListener("input", () => {\n  if (confirm.value !== password.value) {\n    confirm.setCustomValidity("Passwords differ");\n  }\n});` },
      options: ["`setCustomValidity` only works on submit", "The custom error is never cleared with `setCustomValidity(\"\")`", "Password fields cannot have custom validity", "`input` events do not fire on password fields"],
      answer: 1,
      explanation: "A non-empty custom message keeps `customError` true until it is reset with an empty string.",
    },
    {
      id: "q-user-invalid",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Which pseudo-class matches an invalid field only after the user has interacted with it? (Include the colon.)",
      accepted: [":user-invalid"],
      explanation: "`:user-invalid` avoids showing errors on untouched fields; `:invalid` matches immediately.",
    },
    {
      id: "q-skip-validation",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which of these skip or bypass browser validation? (Select all that apply)",
      options: ["`novalidate` on the form", "`formnovalidate` on the submit button", "Sending the request with curl", "Adding `autocomplete=\"off\"`", "`form.submit()` from JavaScript"],
      answers: [0, 1, 2, 4],
      optionNotes: [null, null, null, "Autocomplete has nothing to do with validation.", null],
      explanation: "`form.submit()` skips validation and the `submit` event, unlike `form.requestSubmit()`. And anyone can send HTTP requests directly, which is why server validation is mandatory.",
    },
    {
      id: "q-step",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Users cannot enter `19.99` in `<input type=\"number\" name=\"price\" min=\"0\">`. What fixes it?",
      options: ["Add `pattern=\"[0-9.]+\"`", "Add `step=\"0.01\"` (or `step=\"any\"`)", "Change to `type=\"range\"`", "Remove `min`"],
      answer: 1,
      explanation: "The default step for numbers is 1, so decimals cause `stepMismatch`. `pattern` does not apply to number inputs.",
    },
  ],

  recap: [
    "Constraint attributes map to ValidityState flags: valueMissing, typeMismatch, patternMismatch, tooShort/tooLong, rangeUnderflow/Overflow, stepMismatch, badInput, customError.",
    "Empty values only fail `required`.",
    "`pattern` is anchored and compiled with the `v` flag; invalid patterns are ignored.",
    "checkValidity/reportValidity/setCustomValidity build custom UX on native rules; clear custom errors with \"\".",
    "Style with `:user-invalid`; link messages with aria-describedby; set aria-invalid.",
    "Client validation is UX; the server must validate everything again.",
  ],

  flashcards: [
    { id: "fc-pattern", kind: "concept", front: "How is `pattern` compiled?", back: "`new RegExp(\"^(?:\" + pattern + \")$\", \"v\")`: anchored, v flag, ignored if invalid." },
    { id: "fc-clear", kind: "mistake", front: "How do you clear a custom validation error?", back: "`el.setCustomValidity(\"\")`." },
    { id: "fc-user-invalid", kind: "syntax", front: "Error styling that waits for user interaction?", back: "`input:user-invalid { … }`" },
    { id: "fc-server", kind: "interview", front: "Is HTML validation a security control?", back: "No. It is UX; it can be bypassed. Always validate on the server." },
    { id: "fc-step", kind: "definition", front: "Default `step` for `type=\"number\"`?", back: "`1` (base = `min` or 0). Use `step=\"0.01\"` or `\"any\"` for decimals." },
  ],

  references: [
    { label: "MDN: Client-side form validation", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Form_validation" },
    { label: "MDN: ValidityState", url: "https://developer.mozilla.org/en-US/docs/Web/API/ValidityState" },
    { label: "WHATWG HTML: Constraint validation", url: "https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#constraints" },
    { label: "MDN: :user-invalid", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/:user-invalid" },
    { label: "OWASP: Input Validation Cheat Sheet", url: "https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html" },
  ],
};

export default lesson;
