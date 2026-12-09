import type { Lesson } from "@/types/content";

const formsAndValidation: Lesson = {
  slug: "forms-and-validation",
  title: "Forms and Validation: Submit Handling, FormData and the Constraint Validation API",
  level: "intermediate",
  minutes: 35,
  summary: "Handle form submission in JavaScript, read values with FormData, and combine native constraint validation with custom rules and accessible error messages.",
  objectives: [
    "Handle the submit event correctly and read values with FormData",
    "Use built-in constraints (required, type, pattern, min/max) and the Constraint Validation API",
    "Write pure, testable validation functions for custom and cross-field rules",
    "Show accessible error messages and explain why server-side validation is still required",
  ],
  keyConcepts: ["submit event", "FormData", "Constraint validation", "ValidityState", "setCustomValidity", "reportValidity", "Client vs server validation", "aria-invalid"],

  what: `HTML forms collect user input and, by default, send it to a server by navigating to the form's \`action\` URL. In modern apps JavaScript usually **intercepts the \`submit\` event**, reads the values, validates them and sends them with \`fetch\`.

**Validation** checks that input is acceptable before it is used. Browsers provide **built-in constraint validation** through attributes (\`required\`, \`type="email"\`, \`minlength\`, \`pattern\`, \`min\`, \`max\`) and a JavaScript API (\`checkValidity()\`, \`reportValidity()\`, \`setCustomValidity()\`, \`element.validity\`). Rules the browser cannot express, such as "passwords must match" or "end date after start date", are written as your own functions.`,

  why: `Forms are where users give an application money, data and trust, so mistakes here are costly:

- Good validation catches typos *before* a slow server round trip and tells the user exactly what to fix.
- Bad handling causes double submissions (two orders), lost input on page reload, or a page that navigates away unexpectedly.
- Accessibility law and common sense both require that errors are announced to screen readers, not just coloured red.

Client-side validation is a **usability feature, not a security boundary**: anyone can bypass it with DevTools or \`curl\`. The server must validate again.`,

  how: `When the user presses Enter in a field or clicks a submit button:

1. The browser runs **interactive constraint validation** on every *submittable* element (unless the form has \`novalidate\` or the button has \`formnovalidate\`).
2. If any element is invalid, the browser fires an \`invalid\` event at each invalid control, shows a native bubble for the first one and **does not fire \`submit\`**.
3. If all are valid, it fires a cancelable **\`submit\` event** on the form (with \`event.submitter\` set to the button used).
4. If no listener calls \`preventDefault()\`, the browser serialises the controls (\`name=value\` pairs) and navigates.

Each control exposes a **\`ValidityState\`** object (\`el.validity\`) with boolean flags (\`valueMissing\`, \`typeMismatch\`, \`patternMismatch\`, \`tooShort\`, \`rangeUnderflow\`, \`customError\` …) and a summary \`valid\`. \`setCustomValidity("message")\` marks a control invalid with your message; setting it back to \`""\` clears the error.`,

  subtopics: [
    {
      title: "Handling the submit event",
      body: `Listen for \`submit\` on the **form**, not \`click\` on the button: \`submit\` also fires when the user presses Enter, and it only fires after native validation passes. Call \`event.preventDefault()\` to stop the navigation, then disable the submit button while the request is in flight to prevent double submission.

\`form.requestSubmit()\` triggers submission from code *with* validation and a \`submit\` event, while the older \`form.submit()\` skips both.`,
      code: {
        language: "javascript",
        code: `form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  try {
    await saveProfile(new FormData(form));
  } finally {
    button.disabled = false;
  }
});`,
      },
    },
    {
      title: "Reading values with FormData",
      body: `\`new FormData(form)\` collects every successful control with a \`name\`: text inputs, checked checkboxes/radios, selected options and files. Unchecked checkboxes and disabled controls are **omitted**. \`formData.get(name)\` returns the first value (always a string or \`File\`), \`getAll(name)\` returns every value for multi-selects and checkbox groups.

\`Object.fromEntries(formData)\` gives a plain object (keeping the last value for repeated names). \`fetch(url, { method: "POST", body: formData })\` sends \`multipart/form-data\` and lets the browser set the boundary header, which is required for file uploads.`,
    },
    {
      title: "Built-in constraint validation",
      body: `Declarative attributes cover most needs: \`required\`, \`type\` (email, url, number, date), \`minlength\`/\`maxlength\`, \`min\`/\`max\`/\`step\`, and \`pattern\` (a regex that must match the **whole** value). CSS can style states with \`:invalid\`, \`:valid\` and \`:user-invalid\` (matches only after the user has interacted, avoiding red fields on page load).

The JavaScript side: \`el.checkValidity()\` returns a boolean and fires \`invalid\`, \`el.reportValidity()\` also shows the browser's message, \`el.validationMessage\` is the localised message, and \`el.validity\` holds the detailed flags.`,
      code: {
        language: "html",
        code: `<form id="signup" novalidate>
  <label for="email">Email</label>
  <input id="email" name="email" type="email" required aria-describedby="email-error">
  <p id="email-error" class="error" aria-live="polite"></p>

  <label for="zip">ZIP code</label>
  <input id="zip" name="zip" required pattern="[0-9]{5}" inputmode="numeric">

  <button>Create account</button>
</form>`,
      },
    },
    {
      title: "Custom and cross-field validation",
      body: `Rules involving several fields or business logic belong in **pure functions**: input values in, error messages out. Pure validators are trivial to unit test and can be shared with a Node.js server. Wire them to the UI with \`setCustomValidity\`, so the browser's \`:invalid\` styling and submit blocking keep working.

Show errors next to the field, link them with \`aria-describedby\`, set \`aria-invalid="true"\`, and move focus to the first invalid field on submit. Validate on \`blur\` or on submit rather than on every keystroke, and clear an error as soon as the value becomes valid.`,
    },
  ],

  syntax: {
    body: "A complete submit handler combining FormData, native validation and a custom rule:",
    code: {
      language: "javascript",
      code: `const form = document.querySelector("#signup");

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));

  const confirm = form.elements.namedItem("confirm");
  confirm.setCustomValidity(
    data.password === data.confirm ? "" : "Passwords do not match",
  );

  if (!form.reportValidity()) return; // shows the first error, focuses it
  submitSignup(data);
});`,
    },
  },

  examples: [
    {
      id: "pure-validator",
      title: "A pure, testable validation function",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `function validateSignup({ email = "", password = "", confirm = "" }) {
  const errors = {};
  if (!email.trim()) errors.email = "Email is required";
  else if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) errors.email = "Enter a valid email";

  if (password.length < 8) errors.password = "Use at least 8 characters";
  else if (!/\\d/.test(password)) errors.password = "Include at least one number";

  if (confirm !== password) errors.confirm = "Passwords do not match";
  return errors;
}

console.log(validateSignup({ email: "ada@example.com", password: "lovelace1", confirm: "lovelace1" }));
console.log(validateSignup({ email: "ada@", password: "short", confirm: "shorter" }));`,
      expectedOutput: `{}
{ email: 'Enter a valid email', password: 'Use at least 8 characters', confirm: 'Passwords do not match' }`,
      explanation: "The validator knows nothing about the DOM: it maps values to an errors object keyed by field name. An empty object means valid. The same function can run in the browser for instant feedback and on the server for enforcement.",
    },
    {
      id: "formdata-like",
      title: "How FormData collects values (modelled with plain objects)",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A model of FormData's rules over simplified controls.
const controls = [
  { name: "username", type: "text", value: "ada" },
  { name: "newsletter", type: "checkbox", value: "yes", checked: false },
  { name: "topics", type: "checkbox", value: "js", checked: true },
  { name: "topics", type: "checkbox", value: "css", checked: true },
  { name: "plan", type: "radio", value: "free", checked: false },
  { name: "plan", type: "radio", value: "pro", checked: true },
  { name: "referrer", type: "text", value: "blog", disabled: true },
  { type: "text", value: "no name attribute" },
];

function collect(controls) {
  const entries = [];
  for (const c of controls) {
    if (!c.name || c.disabled) continue;
    if ((c.type === "checkbox" || c.type === "radio") && !c.checked) continue;
    entries.push([c.name, c.value]);
  }
  return entries;
}

const entries = collect(controls);
console.log(entries);
console.log(Object.fromEntries(entries)); // last value wins for repeated names
console.log(entries.filter(([k]) => k === "topics").map(([, v]) => v)); // like getAll`,
      expectedOutput: `[ [ 'username', 'ada' ], [ 'topics', 'js' ], [ 'topics', 'css' ], [ 'plan', 'pro' ] ]
{ username: 'ada', topics: 'css', plan: 'pro' }
[ 'js', 'css' ]`,
      explanation: "Controls without a `name`, disabled controls, and unchecked checkboxes/radios are skipped, exactly as `new FormData(form)` does. A checkbox group produces repeated keys, so `Object.fromEntries` silently loses values: use `formData.getAll('topics')` for multi-valued fields.",
    },
    {
      id: "constraint-api",
      title: "Constraint Validation API in the browser",
      level: "advanced",
      language: "javascript",
      code: `const email = document.querySelector("#email");
const error = document.querySelector("#email-error");

function showEmailError() {
  const v = email.validity;
  let message = "";
  if (v.valueMissing) message = "Please enter your email address.";
  else if (v.typeMismatch) message = "That does not look like an email address.";
  else if (v.customError) message = email.validationMessage;

  error.textContent = message;
  email.setAttribute("aria-invalid", String(message !== ""));
}

email.addEventListener("blur", showEmailError);
email.addEventListener("input", () => {
  if (email.validity.valid) showEmailError(); // clear as soon as it becomes valid
});

form.addEventListener("submit", (event) => {
  if (!form.checkValidity()) {
    event.preventDefault();
    showEmailError();
    form.querySelector(":invalid")?.focus();
  }
});`,
      explanation: "With `novalidate` on the form, the browser no longer shows its own bubbles, but `validity` flags still work. Typing `ada@` and leaving the field shows \"That does not look like an email address.\" in the paragraph, which is announced by screen readers via `aria-live`. On submit, the first invalid field receives focus.",
    },
    {
      id: "async-submit",
      title: "Real-world: async submit with server errors and double-submit protection",
      level: "real-world",
      language: "javascript",
      code: `form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (form.dataset.pending === "true") return;     // ignore double submits

  const data = Object.fromEntries(new FormData(form));
  const errors = validateSignup(data);             // same function as the server
  renderErrors(form, errors);
  if (Object.keys(errors).length) return;

  form.dataset.pending = "true";
  event.submitter.disabled = true;
  try {
    const res = await fetch("/api/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.status === 422) {
      renderErrors(form, (await res.json()).errors); // e.g. { email: "Already registered" }
      return;
    }
    if (!res.ok) throw new Error("HTTP " + res.status);
    location.assign("/welcome");
  } catch {
    renderErrors(form, { form: "Something went wrong. Please try again." });
  } finally {
    form.dataset.pending = "false";
    event.submitter.disabled = false;
  }
});`,
      explanation: "Client validation gives instant feedback; the server re-validates and can return field errors in the same shape (`422 Unprocessable Content`), which the same `renderErrors` displays. A pending flag plus a disabled button prevents duplicate orders when users double-click or press Enter twice.",
    },
  ],

  internals: `### Submittable elements and the form owner
Each control has a *form owner*: its ancestor \`<form>\` or the form named in its \`form="id"\` attribute (controls can live outside the form element). \`form.elements\` is a live collection of these controls, indexable by \`name\`.

### Validation algorithm
"Statically validate the constraints" checks each submittable element that is a *candidate for constraint validation* (not disabled, not readonly, not a \`hidden\` input, not inside a \`<datalist>\`). An element suffers from a flag such as \`valueMissing\` based on its current **value**, not its attribute. \`pattern\` is compiled as \`^(?:pattern)$\` with the \`v\` flag in current browsers, so it must match the whole value and some characters (like \`-\` in a class) need escaping.

### Building the form data set
On submission the browser constructs the *entry list* (the same algorithm \`new FormData(form)\` uses), fires the \`formdata\` event so scripts can add entries, then encodes it as \`application/x-www-form-urlencoded\` (default) or \`multipart/form-data\` (\`enctype\` for files).

> [!WARNING]
> Never rely on \`maxlength\`, \`pattern\` or disabled buttons for security. Requests can be forged directly; validate, sanitise and authorise on the server.`,

  mistakes: [
    {
      title: "Listening to the button's click instead of the form's submit",
      explanation: "Pressing Enter in a text field submits the form without clicking the button, and a click listener runs before native validation. Listen for `submit` on the form.",
      wrong: { language: "javascript", code: `button.addEventListener("click", () => send(new FormData(form)));` },
      right: { language: "javascript", code: `form.addEventListener("submit", (e) => {\n  e.preventDefault();\n  send(new FormData(e.currentTarget));\n});` },
    },
    {
      title: "Forgetting to clear setCustomValidity",
      explanation: "Once set to a non-empty string, a custom error keeps the field invalid until you set it back to `\"\"`. Users then cannot submit even after fixing the input.",
      wrong: { language: "javascript", code: `if (pw.value !== confirm.value) confirm.setCustomValidity("Passwords do not match");` },
      right: { language: "javascript", code: `confirm.setCustomValidity(pw.value === confirm.value ? "" : "Passwords do not match");` },
    },
    {
      title: "Treating FormData values as numbers or booleans",
      explanation: "`formData.get` returns strings (or `File`), and unchecked checkboxes are absent (`null`). Convert explicitly: `Number(fd.get(\"age\"))`, `fd.has(\"newsletter\")`.",
    },
  ],

  bestPractices: [
    "Use semantic inputs and constraint attributes first; add JavaScript only for what HTML cannot express.",
    "Keep validation rules in pure functions shared between client and server.",
    "Associate every error with its field via `aria-describedby`, set `aria-invalid`, and focus the first invalid field on submit.",
    "Validate on blur and submit, clear errors on input; avoid shouting errors while the user is still typing.",
    "Disable the submit button and track a pending flag during async submission.",
    "Always re-validate on the server; client validation is for user experience only.",
  ],

  interview: [
    {
      question: "Why is client-side validation not enough?",
      answer: "It runs on a machine the user controls. Anyone can disable JavaScript, edit the DOM, or send requests directly with curl. Client validation improves UX by catching mistakes early; the server must validate and authorise every request because it is the trust boundary.",
      level: "beginner",
    },
    {
      question: "What is the difference between `form.submit()` and `form.requestSubmit()`?",
      answer: "`submit()` submits immediately without running constraint validation and without firing a `submit` event. `requestSubmit()` behaves like clicking a submit button: it validates, fires a cancelable `submit` event (with optional submitter) and only then submits.",
      level: "intermediate",
    },
    {
      question: "How would you implement a 'passwords must match' rule while keeping native validation behaviour?",
      answer: "On input to either field, call `confirm.setCustomValidity(match ? '' : 'Passwords do not match')`. The field then participates in native validation: `:invalid` styling applies, `checkValidity()` fails and submission is blocked until the message is cleared.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "validate-field",
      title: "Implement field rules like the browser",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `validateField(value, rules)` where `rules` may include `required` (boolean), `minLength`, `maxLength` and `pattern` (a RegExp that must match the **whole** value). Return the first failing rule's name (`\"required\"`, `\"minLength\"`, `\"maxLength\"`, `\"pattern\"`) or `null` if valid. Like the browser, an **empty** value only fails `required`; the other rules are skipped for empty values.",
      requirements: ["Check rules in the order: required, minLength, maxLength, pattern", "Empty values skip non-required rules", "Pattern must match the whole value"],
      input: `validateField("12a45", { required: true, pattern: /[0-9]{5}/ })`,
      expectedOutput: `'pattern'`,
      starter: `function validateField(value, rules) {
  return null;
}
`,
      hints: ["Return early for empty values: `if (value === \"\") return rules.required ? \"required\" : null;`", "For whole-value matching, build `new RegExp(\"^(?:\" + rules.pattern.source + \")$\")`."],
      tests: [
        { description: "required empty", call: `validateField("", { required: true })`, expected: "required" },
        { description: "optional empty skips other rules", call: `validateField("", { minLength: 3 })`, expected: null },
        { description: "too short", call: `validateField("ab", { minLength: 3 })`, expected: "minLength" },
        { description: "too long", call: `validateField("abcdef", { maxLength: 5 })`, expected: "maxLength" },
        { description: "pattern must match whole value", call: `validateField("123456", { pattern: /[0-9]{5}/ })`, expected: "pattern" },
        { description: "valid zip", call: `validateField("12345", { required: true, pattern: /[0-9]{5}/ })`, expected: null, hidden: true },
      ],
      solution: `function validateField(value, rules) {
  if (value === "") return rules.required ? "required" : null;
  if (rules.minLength !== undefined && value.length < rules.minLength) return "minLength";
  if (rules.maxLength !== undefined && value.length > rules.maxLength) return "maxLength";
  if (rules.pattern) {
    const whole = new RegExp("^(?:" + rules.pattern.source + ")$", rules.pattern.flags);
    if (!whole.test(value)) return "pattern";
  }
  return null;
}`,
      explanation: "This mirrors native constraint validation: `pattern`, `minlength` and friends do not apply to empty values, which is why optional fields with a pattern are still valid when blank. Wrapping the source in `^(?:...)$` reproduces the browser's whole-value matching (a bare `/[0-9]{5}/` would match inside `123456`).",
    },
    {
      kind: "code",
      id: "validate-form",
      title: "Validate a booking form with cross-field rules",
      difficulty: "medium",
      language: "javascript",
      prompt: "Write `validateBooking(data)` for `{ name, guests, checkIn, checkOut }` (all strings, as FormData would give). Return an errors object: `name` → `\"Required\"` if blank after trimming; `guests` → `\"Must be 1-8\"` unless it is an integer from 1 to 8; `checkOut` → `\"Must be after check-in\"` unless both dates (ISO `YYYY-MM-DD`) are present and `checkOut` is strictly later. Only include keys that have errors.",
      requirements: ["Treat all inputs as strings", "Guests must be an integer between 1 and 8", "Compare dates correctly", "Return {} when valid"],
      input: `validateBooking({ name: " ", guests: "0", checkIn: "2025-05-10", checkOut: "2025-05-09" })`,
      expectedOutput: `{ name: 'Required', guests: 'Must be 1-8', checkOut: 'Must be after check-in' }`,
      starter: `function validateBooking(data) {
  const errors = {};
  return errors;
}
`,
      hints: ["`Number(\"2.5\")` is 2.5; check with `Number.isInteger`.", "ISO `YYYY-MM-DD` strings of equal length compare correctly as strings, or use `Date.parse`.", "Missing dates should also produce the checkOut error."],
      tests: [
        { description: "all errors", call: `validateBooking({ name: " ", guests: "0", checkIn: "2025-05-10", checkOut: "2025-05-09" })`, expected: { name: "Required", guests: "Must be 1-8", checkOut: "Must be after check-in" } },
        { description: "valid booking", call: `validateBooking({ name: "Ada", guests: "2", checkIn: "2025-05-10", checkOut: "2025-05-12" })`, expected: {} },
        { description: "fractional guests", call: `validateBooking({ name: "Ada", guests: "2.5", checkIn: "2025-05-10", checkOut: "2025-05-12" })`, expected: { guests: "Must be 1-8" } },
        { description: "same-day checkout invalid", call: `validateBooking({ name: "Ada", guests: "8", checkIn: "2025-05-10", checkOut: "2025-05-10" })`, expected: { checkOut: "Must be after check-in" } },
        { description: "empty guests and missing date", call: `validateBooking({ name: "Ada", guests: "", checkIn: "", checkOut: "2025-05-10" })`, expected: { guests: "Must be 1-8", checkOut: "Must be after check-in" }, hidden: true },
      ],
      solution: `function validateBooking({ name = "", guests = "", checkIn = "", checkOut = "" }) {
  const errors = {};
  if (!name.trim()) errors.name = "Required";

  const n = guests.trim() === "" ? NaN : Number(guests);
  if (!Number.isInteger(n) || n < 1 || n > 8) errors.guests = "Must be 1-8";

  const start = Date.parse(checkIn);
  const end = Date.parse(checkOut);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    errors.checkOut = "Must be after check-in";
  }
  return errors;
}`,
      explanation: "FormData values are strings, so conversions must be explicit and strict: `Number(\"\")` is `0`, which is why the empty string is mapped to `NaN` first. `Date.parse` returns `NaN` for empty or invalid dates, which folds missing values into the same error. The function is pure, so the same rules can protect the server endpoint.",
    },
  ],

  quiz: [
    {
      id: "q-submit-event",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "Which event should you listen to in order to handle both button clicks and pressing Enter in a form?",
      options: ["`click` on the submit button", "`submit` on the form", "`keydown` on the form", "`change` on each input"],
      answer: 1,
      explanation: "Both actions trigger the form's `submit` event (after native validation passes).",
    },
    {
      id: "q-formdata-checkbox",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "`new FormData(form)` includes unchecked checkboxes with the value `\"off\"`.",
      answer: false,
      explanation: "Unchecked checkboxes are omitted entirely. Use `formData.has(name)` to read a boolean checkbox.",
    },
    {
      id: "q-custom-validity",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "After typing matching passwords, the user still cannot submit. Why?",
      code: { language: "javascript", code: `confirm.addEventListener("input", () => {\n  if (confirm.value !== password.value) {\n    confirm.setCustomValidity("Passwords do not match");\n  }\n});` },
      options: ["`setCustomValidity` only works on submit", "The custom error is never cleared with `setCustomValidity(\"\")`", "`input` does not fire for password fields", "The form needs `novalidate`"],
      answer: 1,
      explanation: "A non-empty custom validity message keeps the control invalid until it is reset to an empty string.",
    },
    {
      id: "q-pattern",
      format: "single",
      category: "output",
      difficulty: "hard",
      prompt: "An input has `pattern=\"[0-9]{3}\"` and the user types `1234`. Is it valid?",
      options: ["Valid: it contains three digits", "Invalid: the pattern must match the entire value", "Valid: pattern is ignored for text inputs", "Invalid: pattern requires the `required` attribute"],
      answer: 1,
      explanation: "The browser anchors the pattern (`^(?:[0-9]{3})$`), so `1234` fails with `patternMismatch`.",
    },
    {
      id: "q-validity-flag",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which `ValidityState` flag is `true` when a `required` field is empty?",
      accepted: ["valueMissing", "validity.valueMissing"],
      explanation: "`el.validity.valueMissing` indicates a required control has no value.",
    },
  ],

  recap: [
    "Handle `submit` on the form, call `preventDefault()`, and read values with `new FormData(form)`.",
    "FormData values are strings; unchecked and disabled controls are omitted; use `getAll` for multi-valued fields.",
    "Constraint attributes plus `validity`, `checkValidity`, `reportValidity` and `setCustomValidity` give native validation.",
    "Cross-field and business rules belong in pure functions, shared with the server.",
    "Client validation is UX; server validation is security.",
  ],

  flashcards: [
    { id: "fc-formdata", kind: "syntax", front: "How do you turn a form into a plain object?", back: "`Object.fromEntries(new FormData(form))` (repeated names keep only the last value)." },
    { id: "fc-scv", kind: "concept", front: "What does `setCustomValidity(\"\")` do?", back: "Clears a custom error so the field can become valid again." },
    { id: "fc-request", kind: "interview", front: "`form.submit()` vs `form.requestSubmit()`?", back: "`submit()` skips validation and the submit event; `requestSubmit()` validates and fires `submit`." },
    { id: "fc-server", kind: "mistake", front: "Is client-side validation a security control?", back: "No. It can be bypassed; the server must validate every request." },
  ],

  references: [
    { label: "MDN: Client-side form validation", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Form_validation" },
    { label: "MDN: Constraint validation", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Constraint_validation" },
    { label: "MDN: FormData", url: "https://developer.mozilla.org/en-US/docs/Web/API/FormData" },
    { label: "MDN: HTMLFormElement.requestSubmit()", url: "https://developer.mozilla.org/en-US/docs/Web/API/HTMLFormElement/requestSubmit" },
  ],
};

export default formsAndValidation;
