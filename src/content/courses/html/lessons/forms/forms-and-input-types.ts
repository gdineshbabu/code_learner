import type { Lesson } from "@/types/content";

const lesson: Lesson = {
  slug: "forms-and-input-types",
  title: "Forms and Input Types: Labels, Controls and What Gets Submitted",
  level: "beginner",
  minutes: 40,
  summary: "Build forms that work without JavaScript: correct labels, the right input types, autocomplete hints, grouped controls, and a precise model of which name/value pairs are submitted.",
  objectives: [
    "Configure a form's action, method and enctype correctly",
    "Associate every control with a label",
    "Choose input types, inputmode and autocomplete tokens for the data being collected",
    "Group related controls with fieldset/legend and use select, textarea and button correctly",
    "Predict exactly which name/value pairs a form submits and read them with FormData",
  ],
  keyConcepts: ["<form action method enctype>", "<label for>", "name/value pairs", "Input types", "inputmode", "autocomplete tokens", "fieldset/legend", "select/option/optgroup", "Button types", "FormData", "Form entry list"],

  what: `An HTML **form** collects user input and submits it to a server as a set of **name/value pairs**. It is made of:

- \`<form>\`: the container; \`action\` (where to send), \`method\` (\`get\` or \`post\`), \`enctype\` (how to encode).
- **Controls**: \`<input>\` (with many \`type\`s), \`<select>\`, \`<textarea>\`, \`<button>\`.
- **Labels**: \`<label>\` gives each control a visible and accessible name.
- **Grouping**: \`<fieldset>\` with a \`<legend>\` caption groups related controls such as radio buttons.

The \`type\` attribute of \`<input>\` changes behaviour dramatically: \`email\` validates addresses and shows an @-keyboard on phones, \`date\` shows a date picker, \`checkbox\` toggles, \`file\` opens a file chooser.`,

  why: `Forms are where users give you money, data and trust; they are also where most accessibility and usability failures happen:

- An input without a label has no accessible name: screen-reader users hear "edit text, blank".
- The wrong \`type\` or missing \`autocomplete\` means no mobile-optimised keyboard and no password-manager or address autofill, measurably increasing checkout abandonment.
- Misunderstanding what gets submitted causes real bugs: unchecked checkboxes send **nothing**, disabled fields are **omitted**, controls without \`name\` are **ignored**, and a \`<button>\` without a type **submits** the form.
- A native form works without JavaScript, survives script failures, and is understood by browsers, password managers and assistive tech.`,

  how: `When a form is submitted (by a submit button, pressing Enter in a text field, or \`form.requestSubmit()\`):

1. **Validation** runs (covered in the next lesson). If any control is invalid, submission stops.
2. The browser **constructs the entry list**: it walks the form's associated controls in tree order and, for each *submittable* control that has a non-empty \`name\`, is not disabled and (for checkboxes/radios) is checked, appends \`[name, value]\` pairs. A \`<select multiple>\` appends one pair per selected option; a file input appends a \`File\`.
3. The submitter button's own name/value is appended if it has a name.
4. The list is **encoded** according to \`enctype\`: \`application/x-www-form-urlencoded\` (default: \`q=red+shoes&size=42\`), \`multipart/form-data\` (required for file uploads) or \`text/plain\`.
5. The browser **navigates**: with \`method="get"\` the encoded data becomes the URL query string; with \`post\` it becomes the request body.

JavaScript sees the same entry list via \`new FormData(form)\`, which is why it is the most reliable way to read a form.`,

  subtopics: [
    {
      title: "Labels: explicit and implicit association",
      body: `Every control needs a label. Two equivalent ways:

- **Explicit**: \`<label for="email">Email</label> <input id="email">\`; the \`for\` value matches the control's \`id\`.
- **Implicit**: wrap the control: \`<label>Email <input name="email"></label>\`.

A label gives the control its **accessible name** and enlarges its **click/tap target** (clicking the label focuses or toggles the control, which is especially valuable for small checkboxes). \`placeholder\` is **not** a label: it disappears on input, usually has poor contrast and is not reliably announced. Use \`aria-describedby\` for hints and error messages that supplement the label.`,
      code: {
        language: "html",
        code: `<label for="pw">Password</label>
<input id="pw" name="password" type="password" aria-describedby="pw-hint" autocomplete="current-password">
<p id="pw-hint">At least 12 characters.</p>`,
      },
    },
    {
      title: "Input types and what each gives you",
      body: `| Type | You get |
|---|---|
| \`text\`, \`search\` | free text; search may show a clear button |
| \`email\`, \`url\` | format validation, adapted mobile keyboard |
| \`tel\` | phone keypad; **no** format validation (formats vary worldwide) |
| \`number\` | spinner, min/max/step; only for real quantities, not for card numbers or postcodes |
| \`range\` | slider; imprecise, show the value |
| \`date\`, \`time\`, \`datetime-local\`, \`month\`, \`week\` | native pickers; value is always ISO (\`2026-03-14\`) regardless of display locale |
| \`color\` | colour picker; value \`#rrggbb\` |
| \`checkbox\`, \`radio\` | toggles; radios with the same \`name\` form one group |
| \`file\` | file chooser; \`accept\`, \`multiple\`, needs \`multipart/form-data\` |
| \`password\` | masked input, password-manager integration |
| \`hidden\` | submitted but not shown (not secret: anyone can read and change it) |

Unknown types fall back to \`text\`, so new types degrade gracefully.`,
    },
    {
      title: "inputmode and autocomplete",
      body: `\`type\` defines semantics and validation; \`inputmode\` only hints which **virtual keyboard** to show (\`numeric\`, \`decimal\`, \`tel\`, \`email\`, \`url\`, \`search\`, \`none\`). For digit strings that are *not numbers* (card number, one-time code, postcode), use \`type="text" inputmode="numeric"\`, which avoids the number input's spinner, scroll-wheel changes and leading-zero loss.

\`autocomplete\` tells browsers and password managers what the field is: \`name\`, \`email\`, \`tel\`, \`street-address\`, \`postal-code\`, \`country\`, \`cc-number\`, \`cc-exp\`, \`username\`, \`current-password\`, \`new-password\`, \`one-time-code\`. Sections and modifiers are allowed: \`autocomplete="shipping postal-code"\`. WCAG 2.2 success criterion 1.3.5 (Identify Input Purpose) requires these tokens for fields collecting user information.`,
    },
    {
      title: "select, textarea, fieldset and buttons",
      body: `- \`<select name="size">\` with \`<option value="m">Medium</option>\`; use \`<optgroup label="…">\` to group options and \`multiple\` for multi-select (prefer checkboxes for small sets: multi-select is hard to use).
- \`<textarea name="msg" rows="4">\`: its initial value is its text content, not a \`value\` attribute.
- \`<fieldset>\` + \`<legend>\` group related controls; the legend is announced with each control ("Delivery speed, Express, radio button, 2 of 3"). Required for radio groups. A \`disabled\` fieldset disables everything inside it.
- \`<button>\` types: \`submit\` (**default**), \`reset\` (rarely useful, easy to hit by mistake) and \`button\` (no default action). Buttons can override form attributes: \`formaction\`, \`formmethod\`, \`formnovalidate\`.
- Controls can live outside the \`<form>\` element and still belong to it with \`form="form-id"\`.`,
    },
    {
      title: "GET vs POST and enctype",
      body: `- **GET**: data goes in the URL query string. Use for idempotent requests such as search and filters: results are bookmarkable and shareable. Never use GET for passwords or personal data (URLs are logged by servers and proxies and kept in history).
- **POST**: data goes in the request body. Use for anything that changes state (sign-up, checkout).
- \`enctype="multipart/form-data"\` is required for file uploads; the default url-encoding would send only the file name.

HTML forms only support GET and POST (and \`dialog\`). For PUT/PATCH/DELETE, frameworks either use JavaScript (\`fetch\`) or a hidden \`_method\` field interpreted by the server.`,
    },
  ],

  syntax: {
    body: "A complete, accessible form skeleton.",
    code: {
      language: "html",
      code: `<form action="/checkout" method="post">
  <label for="email">Email</label>
  <input id="email" name="email" type="email" autocomplete="email" required>

  <fieldset>
    <legend>Delivery</legend>
    <label><input type="radio" name="delivery" value="standard" checked> Standard</label>
    <label><input type="radio" name="delivery" value="express"> Express</label>
  </fieldset>

  <label for="country">Country</label>
  <select id="country" name="country" autocomplete="country">
    <option value="GB">United Kingdom</option>
    <option value="IE">Ireland</option>
  </select>

  <label><input type="checkbox" name="newsletter"> Send me offers</label>

  <button type="submit">Place order</button>
</form>`,
    },
  },

  examples: [
    {
      id: "search-get",
      title: "A GET search form",
      level: "basic",
      language: "html",
      code: `<search>
  <form action="/search" method="get">
    <label for="q">Search products</label>
    <input id="q" name="q" type="search">
    <button>Search</button>
  </form>
</search>`,
      explanation: "Typing \"red shoes\" and pressing Enter navigates to `/search?q=red+shoes`. The URL can be bookmarked and shared. The button has no type, but here submitting is exactly what we want.",
    },
    {
      id: "urlencoding",
      title: "How the entry list is encoded",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// The browser builds a list of [name, value] pairs, then encodes it.
const entries = [
  ["q", "red shoes"],
  ["size", "42"],
  ["brand", "Fish & Co"],
  ["colour", "red"],
  ["colour", "blue"], // same name twice: both are sent
];

const encoded = new URLSearchParams(entries).toString();
console.log(encoded);

// Server-side (or in JS) you read it back:
const params = new URLSearchParams(encoded);
console.log(params.get("q"));
console.log(params.getAll("colour").join(","));`,
      expectedOutput: `q=red+shoes&size=42&brand=Fish+%26+Co&colour=red&colour=blue
red shoes
red,blue`,
      explanation: "`application/x-www-form-urlencoded` turns spaces into `+` and escapes `&` as `%26`. Repeated names (checkbox groups, multi-selects) produce repeated pairs, which is why servers must read them with `getAll`, not `get`.",
    },
    {
      id: "entry-list-model",
      title: "Modelling which controls are submitted",
      level: "advanced",
      language: "javascript",
      runnable: true,
      code: `const controls = [
  { name: "email", type: "email", value: "ada@example.com" },
  { name: "", type: "text", value: "no name" },
  { name: "promo", type: "text", value: "SAVE10", disabled: true },
  { name: "terms", type: "checkbox", checked: true },             // no value attr
  { name: "newsletter", type: "checkbox", value: "yes", checked: false },
  { name: "plan", type: "radio", value: "pro", checked: true },
  { name: "plan", type: "radio", value: "basic", checked: false },
];

const entries = [];
for (const c of controls) {
  if (!c.name || c.disabled) continue;
  if ((c.type === "checkbox" || c.type === "radio") && !c.checked) continue;
  entries.push(c.name + "=" + (c.value ?? "on"));
}
console.log(entries.join("&"));`,
      expectedOutput: `email=ada@example.com&terms=on&plan=pro`,
      explanation: "No name → skipped. Disabled → skipped (use `readonly` if you want a locked value to be submitted). An unchecked checkbox sends nothing at all, so the server must treat a missing key as \"false\". A checkbox without a `value` sends `on`. (Real encoding would also escape `@` as `%40`.)",
    },
    {
      id: "mobile-friendly",
      title: "Mobile-friendly payment fields",
      level: "intermediate",
      language: "html",
      code: `<label for="cc">Card number</label>
<input id="cc" name="cc-number" type="text" inputmode="numeric"
       autocomplete="cc-number" pattern="[0-9 ]{13,23}">

<label for="exp">Expiry (MM/YY)</label>
<input id="exp" name="cc-exp" type="text" inputmode="numeric" autocomplete="cc-exp">

<label for="otp">Verification code</label>
<input id="otp" name="otp" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6">`,
      explanation: "Card numbers and codes are digit *strings*, not quantities: `type=\"number\"` would drop leading zeros, show spinners and change value on scroll. `inputmode=\"numeric\"` shows a digit keypad, and `autocomplete` lets the browser fill saved cards and SMS codes.",
    },
    {
      id: "real-world-formdata",
      title: "Real-world: progressive enhancement with FormData",
      level: "real-world",
      language: "html",
      code: `<form id="signup" action="/api/signup" method="post">
  <label for="name">Full name</label>
  <input id="name" name="name" autocomplete="name" required>
  <label for="em">Email</label>
  <input id="em" name="email" type="email" autocomplete="email" required>
  <label for="pw">Password</label>
  <input id="pw" name="password" type="password" autocomplete="new-password" minlength="12" required>
  <button>Create account</button>
  <p id="status" role="status"></p>
</form>

<script type="module">
  const form = document.querySelector("#signup");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();                       // JS available: enhance
    const data = new FormData(form);              // same entry list as native submit
    const res = await fetch(form.action, { method: "POST", body: data });
    form.querySelector("#status").textContent = res.ok ? "Account created" : "Something went wrong";
  });
</script>`,
      explanation: "Without JavaScript, the form still posts natively. With JavaScript, `FormData` reproduces the exact entry list (respecting names, disabled and unchecked rules) and `fetch` sends it as `multipart/form-data`. The `role=\"status\"` paragraph announces the result to screen readers.",
    },
  ],

  internals: `### Form-associated elements and the elements collection

Each control has a **form owner**: the nearest ancestor \`<form>\` or the form referenced by its \`form\` attribute. \`form.elements\` lists the owned controls; \`form.elements.namedItem("email")\` or \`form.elements.email\` looks them up by name or id.

### Constructing the entry list

The spec's algorithm skips: controls with a \`<datalist>\` ancestor, disabled controls, buttons other than the submitter, unchecked checkboxes and radios, and controls with an empty name. \`<input type="image">\` contributes \`name.x\` and \`name.y\` click coordinates. A \`formdata\` event fires on the form after the list is built, letting scripts append extra fields.

### Implicit submission

Pressing Enter in a single-line text field triggers the form's **default button** (the first submit button in tree order). If there is no submit button, implicit submission still happens when the form has only one such text field. This is why a hidden or misplaced first submit button can cause surprising behaviour.

### Value sanitisation

Each input type has a **value sanitisation algorithm**: \`email\` strips line breaks and leading/trailing whitespace, \`number\` sets the value to empty if it does not parse, \`color\` lowercases and falls back to \`#000000\`, \`date\` empties invalid dates. Reading \`input.value\` returns the sanitised value, which is why \`type="number"\` can report \`""\` while the user can see text in the box.`,

  mistakes: [
    {
      title: "Using placeholder instead of a label",
      explanation: "Placeholders vanish while typing, are often low contrast and are not a reliable accessible name. Always use a `<label>`; use placeholders only for example formats, if at all.",
      wrong: { language: "html", code: `<input type="email" name="email" placeholder="Email">` },
      right: { language: "html", code: `<label for="email">Email</label>\n<input id="email" type="email" name="email" autocomplete="email">` },
    },
    {
      title: "Forgetting the name attribute",
      explanation: "Controls without a `name` are not submitted and do not appear in `FormData`. An `id` alone is not enough.",
      wrong: { language: "html", code: `<input id="email" type="email">` },
      right: { language: "html", code: `<input id="email" name="email" type="email">` },
    },
    {
      title: "type=\"number\" for identifiers",
      explanation: "Postcodes, card numbers and phone numbers are not quantities. Number inputs drop leading zeros, accept `e`, change on mouse wheel and show spinners.",
      wrong: { language: "html", code: `<input type="number" name="zip">` },
      right: { language: "html", code: `<input type="text" inputmode="numeric" name="zip" autocomplete="postal-code">` },
    },
    {
      title: "Disabling fields you still need submitted",
      explanation: "Disabled controls are excluded from submission and from the tab order. Use `readonly` for values the user should see but not edit (works for text-like inputs, not checkboxes or selects).",
      wrong: { language: "html", code: `<input name="account-id" value="A-1042" disabled>` },
      right: { language: "html", code: `<input name="account-id" value="A-1042" readonly>` },
    },
    {
      title: "Radio buttons without a fieldset",
      explanation: "Without a `<legend>`, users hear \"Yes, radio button\" with no idea what the question was.",
      wrong: { language: "html", code: `<p>Gift wrap?</p>\n<label><input type="radio" name="gift" value="y"> Yes</label>\n<label><input type="radio" name="gift" value="n"> No</label>` },
      right: { language: "html", code: `<fieldset>\n  <legend>Gift wrap?</legend>\n  <label><input type="radio" name="gift" value="y"> Yes</label>\n  <label><input type="radio" name="gift" value="n"> No</label>\n</fieldset>` },
    },
  ],

  bestPractices: [
    "Give every control a visible `<label>`; use `aria-describedby` for hints and errors.",
    "Pick the input type for the data's meaning; use `inputmode` for digit strings that are not numbers.",
    "Add `autocomplete` tokens to every personal-data field (WCAG 1.3.5) and `new-password`/`current-password` on password fields.",
    "Group radios and related checkboxes in `<fieldset>` with a `<legend>`.",
    "Use GET for searches and filters, POST for anything that changes data; use `multipart/form-data` for files.",
    "Set `type` explicitly on every button.",
    "Build forms that submit natively first, then enhance with `FormData` and `fetch`.",
  ],

  interview: [
    {
      question: "What data does a form submit when one checkbox is unchecked and one field is disabled?",
      answer: "Neither appears in the submission. Only named, enabled, submittable controls contribute; checkboxes and radios contribute only when checked (with value `on` if no `value` attribute). The server must therefore treat a missing checkbox key as false, and use `readonly` instead of `disabled` for values that must be sent.",
      level: "intermediate",
    },
    {
      question: "What is the difference between type and inputmode?",
      answer: "`type` defines the control's semantics, value sanitisation, validation and UI (email validation, date picker). `inputmode` only hints which virtual keyboard to show. For a numeric code you want a digit keyboard but text semantics: `type=\"text\" inputmode=\"numeric\"`.",
      level: "intermediate",
    },
    {
      question: "When should a form use GET vs POST?",
      answer: "GET for safe, idempotent operations such as search and filtering: parameters go in the URL, so results are bookmarkable and cacheable. POST for state-changing operations and sensitive data: the payload goes in the body and is not stored in history or server access logs. File uploads require POST with `multipart/form-data`.",
      level: "beginner",
    },
    {
      question: "Why is FormData preferable to reading each input's value manually?",
      answer: "`new FormData(form)` implements the browser's own entry-list algorithm: it respects names, disabled state, checked state, multiple selects and files, so JS-submitted data matches native submission exactly. It can be passed straight to `fetch` (multipart) or converted with `new URLSearchParams(formData)`.",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "entry-list",
      title: "Build the form entry list",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`entryList(controls)\` that returns the array of \`[name, value]\` pairs a browser would submit. Each control is a plain object:

- \`{ type, name, value?, checked?, disabled? }\` for inputs, or
- \`{ type: "select", name, disabled?, options: [{ value, selected }] }\`.

Rules (in tree order):
1. Skip controls that are disabled or have no/empty \`name\`.
2. Skip \`submit\`, \`reset\` and \`button\` types (assume no submitter).
3. \`checkbox\`/\`radio\`: include only if \`checked\`; the value defaults to \`"on"\`.
4. \`select\`: add one pair per selected option.
5. Everything else: include \`value\`, defaulting to \`""\`.`,
      requirements: ["Return an array of [name, value] arrays", "Keep tree order", "Apply all five rules"],
      input: `entryList([{ type: "text", name: "q", value: "shoes" }, { type: "checkbox", name: "sale", checked: true }])`,
      expectedOutput: `[ [ 'q', 'shoes' ], [ 'sale', 'on' ] ]`,
      starter: `function entryList(controls) {
  return controls.map((c) => [c.name, c.value]);
}
`,
      hints: [
        "Loop with `for...of` and `continue` past controls that are excluded.",
        "Handle `select` before the generic case: `for (const o of c.options) if (o.selected) entries.push([c.name, o.value])`.",
        "Use `c.value ?? \"on\"` for checkboxes and radios, `c.value ?? \"\"` for the rest.",
      ],
      tests: [
        { description: "text and checked checkbox", call: `entryList([{ type: "text", name: "q", value: "shoes" }, { type: "checkbox", name: "sale", checked: true }])`, expected: [["q", "shoes"], ["sale", "on"]] },
        { description: "skips unchecked, disabled and unnamed", call: `entryList([{ type: "checkbox", name: "a", value: "1" }, { type: "text", name: "b", value: "x", disabled: true }, { type: "text", name: "", value: "y" }])`, expected: [] },
        { description: "radio group sends the checked one", call: `entryList([{ type: "radio", name: "plan", value: "basic" }, { type: "radio", name: "plan", value: "pro", checked: true }])`, expected: [["plan", "pro"]] },
        { description: "multiple select", call: `entryList([{ type: "select", name: "tags", options: [{ value: "a", selected: true }, { value: "b", selected: false }, { value: "c", selected: true }] }])`, expected: [["tags", "a"], ["tags", "c"]] },
        { description: "buttons skipped, missing value is empty string", call: `entryList([{ type: "submit", name: "go", value: "1" }, { type: "textarea", name: "note" }])`, expected: [["note", ""]], hidden: true },
        { description: "disabled select skipped", call: `entryList([{ type: "select", name: "s", disabled: true, options: [{ value: "x", selected: true }] }])`, expected: [], hidden: true },
      ],
      solution: `function entryList(controls) {
  const entries = [];
  for (const c of controls) {
    if (c.disabled || !c.name) continue;
    if (c.type === "submit" || c.type === "reset" || c.type === "button") continue;
    if (c.type === "checkbox" || c.type === "radio") {
      if (c.checked) entries.push([c.name, c.value ?? "on"]);
      continue;
    }
    if (c.type === "select") {
      for (const option of c.options) {
        if (option.selected) entries.push([c.name, option.value]);
      }
      continue;
    }
    entries.push([c.name, c.value ?? ""]);
  }
  return entries;
}`,
      explanation: "This mirrors the WHATWG \"constructing the entry list\" algorithm that both native submission and `new FormData(form)` use. Knowing it explains the classic bugs: missing checkbox keys, disabled fields not saved, and inputs with only an `id` never reaching the server.",
    },
    {
      kind: "code",
      id: "pick-input",
      title: "Choose the right input attributes",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `inputFor(field)` that returns `{ type, inputmode?, autocomplete? }` for these field names: `\"email\"` → `{ type: \"email\", autocomplete: \"email\" }`; `\"phone\"` → `{ type: \"tel\", autocomplete: \"tel\" }`; `\"postcode\"` → `{ type: \"text\", inputmode: \"numeric\", autocomplete: \"postal-code\" }`; `\"quantity\"` → `{ type: \"number\" }`; `\"new-password\"` → `{ type: \"password\", autocomplete: \"new-password\" }`; `\"birthday\"` → `{ type: \"date\", autocomplete: \"bday\" }`. Anything else → `{ type: \"text\" }`. Only include keys that are listed.",
      requirements: ["Return a new object", "Do not include undefined keys", "Fallback to text"],
      starter: `function inputFor(field) {
  return { type: field };
}
`,
      hints: ["A lookup object keyed by field name is simplest.", "Return a copy with spread (`{ ...map[field] }`) or the fallback."],
      tests: [
        { description: "email", call: `inputFor("email")`, expected: { type: "email", autocomplete: "email" } },
        { description: "postcode is text + numeric keyboard", call: `inputFor("postcode")`, expected: { type: "text", inputmode: "numeric", autocomplete: "postal-code" } },
        { description: "quantity is a number", call: `inputFor("quantity")`, expected: { type: "number" } },
        { description: "unknown falls back to text", call: `inputFor("nickname")`, expected: { type: "text" } },
        { description: "birthday", call: `inputFor("birthday")`, expected: { type: "date", autocomplete: "bday" }, hidden: true },
        { description: "phone", call: `inputFor("phone")`, expected: { type: "tel", autocomplete: "tel" }, hidden: true },
      ],
      solution: `const FIELDS = {
  email: { type: "email", autocomplete: "email" },
  phone: { type: "tel", autocomplete: "tel" },
  postcode: { type: "text", inputmode: "numeric", autocomplete: "postal-code" },
  quantity: { type: "number" },
  "new-password": { type: "password", autocomplete: "new-password" },
  birthday: { type: "date", autocomplete: "bday" },
};

function inputFor(field) {
  return FIELDS[field] ? { ...FIELDS[field] } : { type: "text" };
}`,
      explanation: "Type expresses meaning (only quantities are numbers), inputmode tunes the keyboard for digit strings, and autocomplete tokens from the HTML spec enable autofill. (UK postcodes contain letters, so a real UK form would omit `inputmode`; the mapping here assumes numeric codes such as US ZIP codes.)",
    },
    {
      kind: "self-check",
      id: "shipping-form",
      title: "Build an accessible shipping form",
      difficulty: "medium",
      language: "html",
      prompt: "Write a shipping-address form with: full name, email, phone, address line 1, address line 2 (optional), city, postcode, country (select), delivery speed (3 radio options), a \"save this address\" checkbox, and a submit button. It must POST to `/checkout/shipping`.",
      requirements: ["Labels for every control", "Correct types and autocomplete", "Grouped radios", "Explicit button type"],
      hints: ["Autocomplete tokens: `name`, `email`, `tel`, `address-line1`, `address-line2`, `address-level2`, `postal-code`, `country`.", "Wrap the address fields in a fieldset with a legend too."],
      checklist: [
        "Every control has a `<label>` (explicit `for`/`id` or wrapping)",
        "Every control has a `name`",
        "Email uses `type=\"email\"`, phone `type=\"tel\"`; neither uses `type=\"number\"`",
        "Address fields use `autocomplete` tokens (`shipping address-line1`, … `shipping postal-code`, `shipping country`)",
        "Radios share one `name` and sit in a `<fieldset>` with a `<legend>`",
        "The form has `method=\"post\"` and `action=\"/checkout/shipping\"`; the button has `type=\"submit\"`",
      ],
      solution: `<form action="/checkout/shipping" method="post">
  <label for="name">Full name</label>
  <input id="name" name="name" autocomplete="shipping name" required>

  <label for="email">Email</label>
  <input id="email" name="email" type="email" autocomplete="email" required>

  <label for="tel">Phone</label>
  <input id="tel" name="tel" type="tel" autocomplete="shipping tel">

  <fieldset>
    <legend>Address</legend>
    <label for="a1">Address line 1</label>
    <input id="a1" name="address1" autocomplete="shipping address-line1" required>
    <label for="a2">Address line 2 (optional)</label>
    <input id="a2" name="address2" autocomplete="shipping address-line2">
    <label for="city">Town or city</label>
    <input id="city" name="city" autocomplete="shipping address-level2" required>
    <label for="pc">Postcode</label>
    <input id="pc" name="postcode" autocomplete="shipping postal-code" required>
    <label for="country">Country</label>
    <select id="country" name="country" autocomplete="shipping country">
      <option value="GB">United Kingdom</option>
      <option value="IE">Ireland</option>
      <option value="FR">France</option>
    </select>
  </fieldset>

  <fieldset>
    <legend>Delivery speed</legend>
    <label><input type="radio" name="speed" value="standard" checked> Standard (3–5 days)</label>
    <label><input type="radio" name="speed" value="express"> Express (1–2 days)</label>
    <label><input type="radio" name="speed" value="next-day"> Next day</label>
  </fieldset>

  <label><input type="checkbox" name="save-address" value="yes"> Save this address</label>

  <button type="submit">Continue to payment</button>
</form>`,
      explanation: "Labels and fieldsets give every control a name and context, autocomplete tokens enable one-tap autofill, `tel` shows a phone keypad without imposing a format, and the native POST works without JavaScript.",
    },
  ],

  quiz: [
    {
      id: "q-unchecked",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "The user leaves the checkbox unchecked and submits. What is in the query string?",
      code: { language: "html", code: `<form action="/s" method="get">\n  <input name="q" value="lamp">\n  <input type="checkbox" name="instock" value="1">\n  <button>Go</button>\n</form>` },
      options: ["q=lamp&instock=0", "q=lamp&instock=", "q=lamp", "q=lamp&instock=off"],
      answer: 2,
      optionNotes: ["Browsers never invent a value for unchecked boxes.", "Unchecked checkboxes are omitted entirely, not sent empty.", null, "There is no automatic \"off\" value."],
      explanation: "Unchecked checkboxes contribute nothing to the entry list. The button has no name, so it adds nothing either.",
    },
    {
      id: "q-label-benefits",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "What does associating a `<label>` with an input provide? (Select all that apply)",
      options: ["An accessible name for screen readers", "A larger click/tap target", "Automatic validation", "Focus/toggle when the label is clicked"],
      answers: [0, 1, 3],
      explanation: "Labels name the control and forward clicks to it. Validation comes from attributes like `required`, not labels.",
    },
    {
      id: "q-file-enctype",
      format: "text",
      category: "completion",
      difficulty: "medium",
      prompt: "Which `enctype` value is required to upload files with a form?",
      accepted: ["multipart/form-data"],
      explanation: "The default url-encoding cannot carry binary file contents; `multipart/form-data` can.",
    },
    {
      id: "q-otp",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Which markup is best for a 6-digit SMS verification code?",
      options: [
        "`<input type=\"number\" name=\"code\">`",
        "`<input type=\"text\" inputmode=\"numeric\" autocomplete=\"one-time-code\" name=\"code\">`",
        "`<input type=\"tel\" name=\"code\">`",
        "`<input type=\"password\" name=\"code\">`",
      ],
      answer: 1,
      explanation: "Digit keyboard, text semantics (leading zeros kept) and the `one-time-code` token so phones can autofill the code from the SMS.",
    },
    {
      id: "q-disabled-submitted",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "A `disabled` input's value is included when the form is submitted.",
      answer: false,
      explanation: "Disabled controls are excluded from the entry list. `readonly` controls are submitted.",
    },
    {
      id: "q-button-default-type",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "What is the default `type` of a `<button>` inside a form?",
      options: ["button", "submit", "reset", "none"],
      answer: 1,
      explanation: "Buttons default to `submit`. Always set the type explicitly.",
    },
  ],

  recap: [
    "Forms submit name/value pairs; only named, enabled, checked (for toggles) controls are included.",
    "Every control needs a `<label>`; placeholders are not labels.",
    "Choose `type` by meaning, `inputmode` for keyboards, `autocomplete` for autofill.",
    "Group radios in fieldset/legend; buttons default to submit.",
    "GET for searches, POST for changes, multipart/form-data for files.",
    "`new FormData(form)` reproduces the native entry list for JavaScript submission.",
  ],

  flashcards: [
    { id: "fc-unchecked", kind: "concept", front: "What does an unchecked checkbox submit?", back: "Nothing: it is left out of the entry list." },
    { id: "fc-checkbox-default", kind: "definition", front: "Value of a checked checkbox with no `value` attribute?", back: "`\"on\"`." },
    { id: "fc-readonly", kind: "mistake", front: "Disabled vs readonly on submit?", back: "Disabled controls are not submitted; readonly ones are." },
    { id: "fc-inputmode", kind: "syntax", front: "Digit keyboard for a non-numeric value?", back: "`type=\"text\" inputmode=\"numeric\"`." },
    { id: "fc-formdata", kind: "interview", front: "How do you read a form's submission data in JS?", back: "`new FormData(form)`, which implements the same entry-list rules as native submission." },
  ],

  references: [
    { label: "MDN: Web forms", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms" },
    { label: "MDN: <input> types", url: "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input#input_types" },
    { label: "WHATWG HTML: Form submission", url: "https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#form-submission-2" },
    { label: "WHATWG HTML: Autofill tokens", url: "https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill" },
    { label: "web.dev: Sign-up form best practices", url: "https://web.dev/articles/sign-up-form-best-practices" },
  ],
};

export default lesson;
