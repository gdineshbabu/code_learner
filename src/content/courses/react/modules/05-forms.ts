import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Controlled components                                             */
/* -------------------------------------------------------------------------- */

const controlledComponents: Lesson = {
  slug: "controlled-components",
  title: "Controlled Components: React State as the Single Source of Truth",
  level: "intermediate",
  minutes: 35,
  summary: "Drive inputs, checkboxes, selects and textareas from state with value/checked + onChange, handle many fields with one handler, and derive validation from state.",
  objectives: [
    "Build controlled text inputs, textareas, selects, checkboxes and radio groups",
    "Handle many fields with a single change handler keyed by `name`",
    "Derive validation errors and button state from form state instead of storing them",
    "Explain and avoid the controlled ↔ uncontrolled switch warning",
    "Transform and constrain input (masking, max length) at the state layer",
  ],
  keyConcepts: ["Controlled input", "value / checked", "onChange", "Single source of truth", "name-based handler", "Derived validation", "Touched state", "Controlled vs uncontrolled warning"],

  what: `A **controlled component** is a form element whose current value is owned by React state. You pass the value in (\`value\` for text-like inputs, selects and textareas, \`checked\` for checkboxes and radios) and update state in an \`onChange\` handler. The DOM input never "remembers" anything on its own: what it displays is always exactly what state says.

\`\`\`tsx
const [email, setEmail] = useState("");
<input value={email} onChange={(e) => setEmail(e.target.value)} />
\`\`\`

The opposite approach, letting the DOM keep the value and reading it when needed, is called *uncontrolled* and is covered in the next lesson.`,

  why: `When the value lives in state, every keystroke passes through your code. That makes it easy to:

- show validation messages as the user types and disable the submit button until the form is valid,
- transform input (upper-case a coupon code, strip non-digits from a phone number, cap length),
- keep several parts of the UI in sync with the same value (a live preview, a character counter, a dependent dropdown),
- reset, prefill or programmatically change the form (load a saved draft, "copy billing address to shipping").

In production, multi-step checkouts, settings pages and search-as-you-type boxes rely on this predictability. The trade-off is a re-render on every keystroke, which is cheap for typical forms and manageable for large ones.`,

  how: `The loop for a controlled input is:

1. React renders \`<input value={state} />\` and sets the DOM input's value to \`state\`.
2. The user types a character. The browser updates the DOM value and fires an \`input\` event.
3. React's \`onChange\` (which, unlike the DOM \`change\` event, fires on **every** edit) calls your handler with the event. You read \`e.target.value\` and call \`setState\`.
4. React re-renders with the new state and writes it back to the input.

If your handler does **not** update state (or transforms it), React restores the DOM value to whatever state says after the event, so the input appears "locked" or filtered. This is what "single source of truth" means: the DOM is a projection of state, not a second copy of it.`,

  subtopics: [
    {
      title: "Text inputs and textareas",
      body: `Text-like inputs (\`text\`, \`email\`, \`password\`, \`search\`, \`url\`, \`tel\`, \`number\`, \`date\`) and \`<textarea>\` are controlled with \`value\`. In React, \`<textarea>\` uses a \`value\` prop rather than children.

\`e.target.value\` is **always a string**, even for \`type="number"\`. Convert it deliberately (\`Number(...)\` or \`e.target.valueAsNumber\`) and decide what an empty field means.`,
      code: {
        language: "tsx",
        code: `<textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={4} />
<input type="number" value={qty} onChange={(e) => setQty(e.target.value)} /> {/* qty is a string */}`,
      },
    },
    {
      title: "Checkboxes, radios and selects",
      body: `- **Checkbox**: controlled with \`checked\` (a boolean) and read with \`e.target.checked\`. Using \`value\` on a checkbox does not control whether it is ticked.
- **Radio group**: each radio has a fixed \`value\`; set \`checked={choice === "x"}\` and update \`choice\` in \`onChange\`. Share a \`name\` so keyboard navigation works.
- **Select**: put \`value\` on the \`<select>\` (not \`selected\` on an \`<option>\`). For \`multiple\`, \`value\` is an array and you read \`Array.from(e.target.selectedOptions, (o) => o.value)\`.`,
      code: {
        language: "tsx",
        code: `<input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />

{(["card", "paypal"] as const).map((m) => (
  <label key={m}>
    <input type="radio" name="method" value={m} checked={method === m} onChange={() => setMethod(m)} /> {m}
  </label>
))}

<select value={country} onChange={(e) => setCountry(e.target.value)}>
  <option value="">Choose…</option>
  <option value="de">Germany</option>
  <option value="in">India</option>
</select>`,
      },
    },
    {
      title: "One handler for many fields",
      body: `For forms with many fields, keep the values in one object and write one handler that uses the input's \`name\` attribute as the key. Use a **computed property name** and the **updater function** so you never lose concurrent updates.

Handle checkboxes specially: they report \`checked\`, not \`value\`.`,
      code: {
        language: "tsx",
        code: `function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
  const { name, type, value } = e.target;
  const next = type === "checkbox" ? (e.target as HTMLInputElement).checked : value;
  setValues((prev) => ({ ...prev, [name]: next }));
}`,
      },
    },
    {
      title: "Derived validation and touched fields",
      body: `Validation errors are a **function of values**, so compute them during render with a pure \`validate(values)\` function rather than storing them in separate state that must be kept in sync.

To avoid shouting at users before they have typed anything, track which fields were **touched** (blurred) or whether a submit was attempted, and only *display* errors for those. The submit button can be disabled when \`Object.keys(errors).length > 0\`, but you should still validate on submit and on the server.`,
      code: {
        language: "tsx",
        code: `const errors = validate(values);                     // derived every render
const showError = (field: keyof Values) => (touched[field] || submitted) && errors[field];`,
      },
    },
    {
      title: "The controlled ↔ uncontrolled warning",
      body: `React decides whether an input is controlled by whether \`value\` (or \`checked\`) is **not** \`null\`/\`undefined\`. If the value starts as \`undefined\` (e.g. \`user.name\` before data loads) and later becomes a string, React warns: *"A component is changing an uncontrolled input to be controlled."* The reverse also warns.

Always initialise controlled values to a defined value (\`""\`, \`false\`, \`[]\`) and use \`value={name ?? ""}\` when data can be missing. A \`value\` without an \`onChange\` (and without \`readOnly\`) also warns, because the field would be un-editable.`,
      code: {
        language: "tsx",
        code: `<input value={user?.name} onChange={…} />          // undefined → string: warning
<input value={user?.name ?? ""} onChange={…} />    // always a string`,
      },
    },
  ],

  syntax: {
    body: "The controlled pattern for each kind of form element:",
    code: {
      language: "tsx",
      code: `const [values, setValues] = useState({ name: "", plan: "free", newsletter: false, notes: "" });

const onChange = (e) => {
  const { name, type, value, checked } = e.target;
  setValues((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
};

<input    name="name"       value={values.name}         onChange={onChange} />
<select   name="plan"       value={values.plan}         onChange={onChange}>…</select>
<input    name="newsletter" type="checkbox" checked={values.newsletter} onChange={onChange} />
<textarea name="notes"      value={values.notes}        onChange={onChange} />`,
    },
  },

  examples: [
    {
      id: "basic-controlled",
      title: "A controlled input with a live counter",
      level: "basic",
      language: "tsx",
      code: `const MAX = 140;

function Tweet() {
  const [text, setText] = useState("");
  const remaining = MAX - text.length; // derived, not stored

  return (
    <form onSubmit={(e) => { e.preventDefault(); post(text); setText(""); }}>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, MAX))} // enforce the limit in state
        aria-describedby="remaining"
      />
      <p id="remaining" className={remaining < 10 ? "warn" : undefined}>{remaining} characters left</p>
      <button disabled={text.trim() === ""}>Post</button>
    </form>
  );
}`,
      explanation: "Because the textarea's content is state, the counter, the limit and the disabled button all derive from one value. Clearing the form after submit is just `setText(\"\")`. Slicing in the handler means the user physically cannot exceed the limit.",
    },
    {
      id: "field-reducer",
      title: "Modelling a name-based change handler",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// The pure part of a multi-field onChange handler.
// "target" mimics the fields React gives you on e.target.
function applyChange(values, target) {
  const { name, type, value, checked } = target;
  const next = type === "checkbox" ? checked : type === "number" ? (value === "" ? null : Number(value)) : value;
  return { ...values, [name]: next };
}

let values = { email: "", age: null, terms: false };
values = applyChange(values, { name: "email", type: "email", value: "ada@example.com" });
values = applyChange(values, { name: "age", type: "number", value: "36" });
values = applyChange(values, { name: "terms", type: "checkbox", value: "on", checked: true });
console.log(values);

const before = values;
const after = applyChange(before, { name: "age", type: "number", value: "" });
console.log(after.age, before === after, before.age);`,
      expectedOutput: `{ email: 'ada@example.com', age: 36, terms: true }
null false 36`,
      explanation: "Extracting the handler's logic into a pure function makes it trivially testable. Note the checkbox branch reads `checked` (its `value` is the string \"on\"), numbers are converted explicitly, and every update returns a **new** object, which is what lets React detect the change.",
    },
    {
      id: "derived-validation",
      title: "Validation derived from state",
      level: "intermediate",
      language: "typescript",
      runnable: true,
      code: `type Values = { email: string; password: string; confirm: string };
type Errors = Partial<Record<keyof Values, string>>;

function validate(v: Values): Errors {
  const errors: Errors = {};
  if (!v.email.trim()) errors.email = "Email is required";
  else if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(v.email)) errors.email = "Enter a valid email";
  if (v.password.length < 8) errors.password = "At least 8 characters";
  if (v.confirm !== v.password) errors.confirm = "Passwords do not match";
  return errors;
}

console.log(validate({ email: "", password: "123", confirm: "" }));
console.log(validate({ email: "ada@", password: "correct horse", confirm: "correct horse" }));
console.log(Object.keys(validate({ email: "a@b.co", password: "12345678", confirm: "12345678" })).length === 0);`,
      expectedOutput: `{ email: 'Email is required', password: 'At least 8 characters', confirm: 'Passwords do not match' }
{ email: 'Enter a valid email' }
true`,
      explanation: "In the component you would call `const errors = validate(values)` on every render. There is no `errors` state to forget to update, and the \"is the form valid?\" question is simply `Object.keys(errors).length === 0`. Client validation is for user experience; the server must validate again.",
    },
    {
      id: "signup-form",
      title: "Advanced: full signup form with touched fields",
      level: "advanced",
      language: "tsx",
      code: `type Values = { email: string; password: string; plan: "free" | "pro"; terms: boolean };
const INITIAL: Values = { email: "", password: "", plan: "free", terms: false };

function SignupForm({ onSubmit }: { onSubmit: (v: Values) => Promise<void> }) {
  const [values, setValues] = useState(INITIAL);
  const [touched, setTouched] = useState<Partial<Record<keyof Values, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);

  const errors = validate(values); // pure function from the previous example
  const visible = (f: keyof Values) => (touched[f] || submitted) ? errors[f] : undefined;

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, type, value } = e.target;
    const next = type === "checkbox" ? (e.target as HTMLInputElement).checked : value;
    setValues((prev) => ({ ...prev, [name]: next }));
  }

  function handleBlur(e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) {
    setTouched((prev) => ({ ...prev, [e.target.name]: true }));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length > 0) return;
    await onSubmit(values);
    setValues(INITIAL);
    setTouched({});
    setSubmitted(false);
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <label>Email <input name="email" type="email" value={values.email} onChange={handleChange} onBlur={handleBlur} aria-invalid={!!visible("email")} /></label>
      {visible("email") && <p role="alert">{visible("email")}</p>}

      <label>Password <input name="password" type="password" value={values.password} onChange={handleChange} onBlur={handleBlur} /></label>
      {visible("password") && <p role="alert">{visible("password")}</p>}

      <select name="plan" value={values.plan} onChange={handleChange} onBlur={handleBlur}>
        <option value="free">Free</option>
        <option value="pro">Pro</option>
      </select>

      <label><input name="terms" type="checkbox" checked={values.terms} onChange={handleChange} /> I accept the terms</label>

      <button disabled={submitted && Object.keys(errors).length > 0}>Create account</button>
    </form>
  );
}`,
      explanation: "State holds only the *source* data: values, touched flags and whether submit was attempted. Errors and their visibility are derived. `noValidate` turns off the browser's built-in bubbles so the app shows consistent messages; `aria-invalid` and `role=\"alert\"` keep the form accessible.",
    },
    {
      id: "masked-input",
      title: "Real-world: formatting a card number as the user types",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// Pure formatter used inside onChange: setCard(formatCard(e.target.value))
function formatCard(raw) {
  const digits = raw.replace(/\\D/g, "").slice(0, 16);
  return digits.replace(/(\\d{4})(?=\\d)/g, "$1 ");
}

console.log(JSON.stringify(formatCard("4242424242424242")));
console.log(JSON.stringify(formatCard("4242-42ab42")));
console.log(JSON.stringify(formatCard("4242 4242 4242 4242 9999")));`,
      expectedOutput: `"4242 4242 4242 4242"
"4242 4242"
"4242 4242 4242 4242"`,
      explanation: "Because the input is controlled, whatever the formatter returns is what the user sees: non-digits are dropped, groups of four are separated, and input beyond 16 digits is ignored. In a real app you would also manage the caret position (React resets it to the end when the value changes non-trivially) or use a well-tested masking library.",
    },
  ],

  visualization: {
    id: "react-state-updates",
    caption: "Type into the field and follow each keystroke: the input event calls setState, React schedules a re-render, and the new state value is written back to the input. The DOM never holds a value that state does not.",
  },

  internals: `### How React keeps the DOM in sync

React DOM listens for native \`input\` events at the root container (event delegation) and dispatches its synthetic \`onChange\` for text inputs on every edit. That is why React's \`onChange\` behaves like the DOM's \`oninput\`, not like the DOM \`change\` event which only fires on blur.

After your handler runs, React DOM performs a **controlled value restore**: once the event's state updates have been processed, it compares the DOM node's value with the \`value\` prop and, if they differ, writes the prop back. If you never call \`setState\`, the restore puts the old value back and the input looks frozen.

### Tracking the value

React DOM attaches a hidden *value tracker* to inputs so it can tell whether the DOM value really changed since the last render (avoiding duplicate \`onChange\` calls and preserving the caret when the value is unchanged). When the new prop differs from what the user typed (for example, your handler transformed it), React sets \`node.value\` and the caret jumps to the end; formatting libraries correct this by restoring \`selectionStart\` in a layout effect.

### Controlled detection

On each render React checks \`props.value != null\` (or \`props.checked != null\`). That boolean must not flip during the component's lifetime, hence the controlled ↔ uncontrolled warning. Since React 18, updates from inputs are processed **synchronously at discrete-event priority**, so a controlled input never shows an intermediate value even under concurrent rendering.`,

  mistakes: [
    {
      title: "Starting with undefined, then switching to a string",
      explanation: "When data loads asynchronously, `value={data?.name}` is `undefined` first (uncontrolled) and then a string (controlled). React warns and the input may ignore later updates.",
      wrong: { language: "tsx", code: `<input value={profile?.name} onChange={handleChange} />` },
      right: { language: "tsx", code: `<input value={profile?.name ?? ""} onChange={handleChange} />` },
    },
    {
      title: "Using value on a checkbox",
      explanation: "A checkbox's `value` is the string submitted with the form, not its ticked state. Control it with `checked` and read `e.target.checked`.",
      wrong: { language: "tsx", code: `<input type="checkbox" value={agree} onChange={(e) => setAgree(e.target.value)} />` },
      right: { language: "tsx", code: `<input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />` },
    },
    {
      title: "Mutating the form object",
      explanation: "Assigning to `values[name]` and calling `setValues(values)` passes the same object reference, so React bails out (Object.is) and nothing re-renders.",
      wrong: { language: "tsx", code: `values[e.target.name] = e.target.value;\nsetValues(values);` },
      right: { language: "tsx", code: `setValues((prev) => ({ ...prev, [e.target.name]: e.target.value }));` },
    },
    {
      title: "Storing derived errors in state",
      explanation: "Keeping `errors` in state alongside `values` means every change must update both, and they drift apart (e.g. an error stays visible after the field is fixed). Compute errors from values during render.",
    },
    {
      title: "Providing value without onChange",
      explanation: "`<input value={x} />` with no `onChange` is read-only, and React warns. If you want a read-only field use `readOnly`; if you want an initial value only, use `defaultValue`.",
    },
  ],

  bestPractices: [
    "Initialise every controlled value to a defined value (`\"\"`, `false`, `[]`) and guard loaded data with `?? \"\"`.",
    "Use one state object plus a `name`-based handler for larger forms, updating immutably with the updater function.",
    "Derive validation, counters and button state from values; store only source data (values, touched, submitted).",
    "Convert `e.target.value` deliberately: it is always a string, even for number inputs.",
    "Show errors after blur or submit, announce them accessibly (`aria-invalid`, `aria-describedby`, `role=\"alert\"`), and validate again on the server.",
    "For very large forms or high-frequency inputs, consider uncontrolled inputs or a form library (React Hook Form) to avoid re-rendering the whole form per keystroke.",
  ],

  interview: [
    {
      question: "What is a controlled component?",
      answer: "A form element whose displayed value comes from React state via `value`/`checked`, with changes flowing back through `onChange` into `setState`. React state is the single source of truth; the DOM reflects it.",
      level: "beginner",
    },
    {
      question: "Why does React's onChange fire on every keystroke when the DOM change event fires on blur?",
      answer: "React normalises the event: its `onChange` for text inputs is built on the native `input` event. This makes controlled inputs possible, since state must be updated for every edit to keep the displayed value in sync.",
      level: "intermediate",
    },
    {
      question: "What causes 'A component is changing an uncontrolled input to be controlled' and how do you fix it?",
      answer: "React treats an input as controlled when `value` is not null/undefined. If the value is undefined on the first render (data not loaded yet) and a string later, the input switches modes. Initialise state to `\"\"` or use `value={x ?? \"\"}` so it is controlled from the start.",
      level: "intermediate",
    },
    {
      question: "How would you handle a form with 30 fields without writing 30 handlers?",
      answer: "Keep values in a single object keyed by field name and use one handler reading `e.target.name`, `type`, `value` and `checked`, updating with `setValues(prev => ({ ...prev, [name]: next }))`. For complex forms a reducer or a form library adds validation and touched/dirty tracking. If per-keystroke re-renders become a problem, use uncontrolled inputs with `FormData` or a library like React Hook Form.",
      level: "intermediate",
    },
    {
      question: "Should validation errors be stored in state?",
      answer: "Usually not. Errors are a pure function of values, so compute them during render. Store only what cannot be derived: values, which fields were touched, whether submit was attempted, and server-side errors returned from a request.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "apply-field-change",
      title: "Write a universal field change handler",
      difficulty: "easy",
      language: "javascript",
      prompt: `Write \`applyFieldChange(values, target)\` that returns a **new** values object with one field updated. \`target\` has \`name\`, \`type\`, \`value\` and (for checkboxes) \`checked\`.

- \`type === "checkbox"\` → store \`checked\` (boolean)
- \`type === "number"\` → store \`Number(value)\`, or \`null\` if \`value\` is \`""\`
- anything else → store \`value\` as-is

Never mutate \`values\`.`,
      requirements: ["Return a new object", "Handle checkbox, number and text types", "Keep other fields unchanged"],
      starter: `function applyFieldChange(values, target) {
  values[target.name] = target.value;
  return values;
}
`,
      hints: [
        "Use a computed key: `{ ...values, [target.name]: next }`.",
        "Decide `next` with a small if/else on `target.type`.",
        "An empty number field should become `null`, not `0`.",
      ],
      tests: [
        { description: "text field", call: `applyFieldChange({ a: "", b: 1 }, { name: "a", type: "text", value: "hi" })`, expected: { a: "hi", b: 1 } },
        { description: "checkbox uses checked", call: `applyFieldChange({ ok: false }, { name: "ok", type: "checkbox", value: "on", checked: true })`, expected: { ok: true } },
        { description: "number converts", call: `applyFieldChange({ qty: null }, { name: "qty", type: "number", value: "3" })`, expected: { qty: 3 } },
        { description: "empty number is null", call: `applyFieldChange({ qty: 2 }, { name: "qty", type: "number", value: "" })`, expected: { qty: null } },
        { description: "does not mutate input", call: `(() => { const v = { a: "x" }; applyFieldChange(v, { name: "a", type: "text", value: "y" }); return v; })()`, expected: { a: "x" }, hidden: true },
      ],
      solution: `function applyFieldChange(values, target) {
  const { name, type, value, checked } = target;
  let next;
  if (type === "checkbox") next = checked;
  else if (type === "number") next = value === "" ? null : Number(value);
  else next = value;
  return { ...values, [name]: next };
}`,
      explanation: "This is the body of a typical `handleChange`, extracted into a pure function. Returning a new object is essential: React compares the old and new state with `Object.is`, and a mutated object is the same reference, so no re-render would happen. In the component: `setValues(prev => applyFieldChange(prev, e.target))`.",
    },
    {
      kind: "code",
      id: "validate-checkout",
      title: "Derive checkout validation",
      difficulty: "medium",
      language: "typescript",
      prompt: `Write \`validateCheckout(v)\` for values \`{ name: string; email: string; quantity: number | null; shipping: "standard" | "express" | ""; acceptTerms: boolean }\`. Return an object containing **only** the fields with errors:

- \`name\`: "Required" if empty after trimming
- \`email\`: "Required" if empty after trimming; otherwise "Invalid" unless it contains exactly one \`@\` with at least one character before it and a \`.\` somewhere after it
- \`quantity\`: "Required" if \`null\`; "Must be 1-10" if not an integer from 1 to 10
- \`shipping\`: "Choose an option" if \`""\`
- \`acceptTerms\`: "You must accept" if \`false\``,
      requirements: ["Return only failing fields", "Apply the exact messages", "Be a pure function"],
      starter: `function validateCheckout(v: {
  name: string; email: string; quantity: number | null;
  shipping: "standard" | "express" | ""; acceptTerms: boolean;
}): Record<string, string> {
  return {};
}
`,
      hints: [
        "Start with `const errors: Record<string, string> = {}` and add keys conditionally.",
        "For email, `split(\"@\")` gives you the local and domain parts; check the length is 2.",
        "`Number.isInteger(q) && q >= 1 && q <= 10` validates the quantity.",
      ],
      tests: [
        {
          description: "all fields invalid",
          call: `validateCheckout({ name: " ", email: "", quantity: null, shipping: "", acceptTerms: false })`,
          expected: { name: "Required", email: "Required", quantity: "Required", shipping: "Choose an option", acceptTerms: "You must accept" },
        },
        {
          description: "valid form has no errors",
          call: `validateCheckout({ name: "Ada", email: "ada@example.com", quantity: 2, shipping: "express", acceptTerms: true })`,
          expected: {},
        },
        {
          description: "invalid email and quantity range",
          call: `validateCheckout({ name: "Ada", email: "ada.example.com", quantity: 11, shipping: "standard", acceptTerms: true })`,
          expected: { email: "Invalid", quantity: "Must be 1-10" },
        },
        {
          description: "non-integer quantity and double @",
          call: `validateCheckout({ name: "Ada", email: "a@b@c.com", quantity: 1.5, shipping: "standard", acceptTerms: true })`,
          expected: { email: "Invalid", quantity: "Must be 1-10" },
          hidden: true,
        },
        {
          description: "missing local part",
          call: `validateCheckout({ name: "Ada", email: "@example.com", quantity: 1, shipping: "standard", acceptTerms: true })`,
          expected: { email: "Invalid" },
          hidden: true,
        },
      ],
      solution: `function validateCheckout(v: {
  name: string; email: string; quantity: number | null;
  shipping: "standard" | "express" | ""; acceptTerms: boolean;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!v.name.trim()) errors.name = "Required";

  const email = v.email.trim();
  if (!email) {
    errors.email = "Required";
  } else {
    const parts = email.split("@");
    const ok = parts.length === 2 && parts[0].length > 0 && parts[1].includes(".");
    if (!ok) errors.email = "Invalid";
  }

  if (v.quantity === null) errors.quantity = "Required";
  else if (!Number.isInteger(v.quantity) || v.quantity < 1 || v.quantity > 10) errors.quantity = "Must be 1-10";

  if (v.shipping === "") errors.shipping = "Choose an option";
  if (!v.acceptTerms) errors.acceptTerms = "You must accept";
  return errors;
}`,
      explanation: "A pure validator can be called on every render (`const errors = validateCheckout(values)`), unit-tested without a DOM, and even shared with the server. Returning only failing fields makes \"is valid\" a simple emptiness check.",
    },
    {
      kind: "self-check",
      id: "controlled-settings",
      title: "Build a controlled settings panel",
      difficulty: "medium",
      language: "tsx",
      prompt: "Build a `NotificationSettings` component with: an email input, a frequency `<select>` (instant / daily / weekly), a 'mute weekends' checkbox, a radio group for channel (email / push) and a textarea for a custom signature (max 200 chars). Use **one** state object and **one** change handler. Show a live JSON preview of the state below the form and a Save button that is disabled while the email is invalid.",
      requirements: ["Single state object, single handler", "Every input is controlled", "Derived validity disables Save"],
      hints: ["Give every input a `name` matching a key in your state object.", "Radios need `checked={values.channel === \"push\"}`; the handler can store `value` for them."],
      checklist: [
        "All five inputs have `value` or `checked` from the same state object",
        "One `handleChange` reads `name`/`type`/`checked`/`value` and updates immutably",
        "The signature is capped at 200 characters in the handler",
        "Save is disabled based on a derived validity check, not a separate state flag",
        "No controlled/uncontrolled warnings appear in the console",
      ],
      solution: `const INITIAL = { email: "", frequency: "daily", muteWeekends: false, channel: "email", signature: "" };

function NotificationSettings({ onSave }) {
  const [values, setValues] = useState(INITIAL);

  function handleChange(e) {
    const { name, type, value, checked } = e.target;
    let next = type === "checkbox" ? checked : value;
    if (name === "signature") next = value.slice(0, 200);
    setValues((prev) => ({ ...prev, [name]: next }));
  }

  const emailValid = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(values.email);

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(values); }}>
      <input name="email" type="email" value={values.email} onChange={handleChange} />
      <select name="frequency" value={values.frequency} onChange={handleChange}>
        <option value="instant">Instant</option>
        <option value="daily">Daily</option>
        <option value="weekly">Weekly</option>
      </select>
      <label><input name="muteWeekends" type="checkbox" checked={values.muteWeekends} onChange={handleChange} /> Mute weekends</label>
      {["email", "push"].map((c) => (
        <label key={c}><input type="radio" name="channel" value={c} checked={values.channel === c} onChange={handleChange} /> {c}</label>
      ))}
      <textarea name="signature" value={values.signature} onChange={handleChange} />
      <button disabled={!emailValid}>Save</button>
      <pre>{JSON.stringify(values, null, 2)}</pre>
    </form>
  );
}`,
      explanation: "Every input reads from and writes to the same object, so the preview, validation and saved payload can never disagree. Radios share the handler because each one's `value` is the option it represents.",
    },
  ],

  quiz: [
    {
      id: "q-locked-input",
      format: "single",
      category: "bug",
      difficulty: "easy",
      prompt: "Why can't the user type into this input?",
      code: { language: "tsx", code: `const [name, setName] = useState("");\nreturn <input value={name} onChange={(e) => console.log(e.target.value)} />;` },
      options: [
        "`useState` must be initialised with null",
        "The handler never calls setName, so React restores the value to \"\"",
        "Inputs need a `name` attribute",
        "onChange only fires on blur",
      ],
      answer: 1,
      explanation: "A controlled input always displays state. Without `setName`, state stays `\"\"` and React writes it back after each event.",
    },
    {
      id: "q-checkbox-prop",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "Fill the gap so the checkbox is controlled: `<input type=\"checkbox\" ___={isOn} onChange={(e) => setIsOn(e.target.checked)} />`",
      options: ["value", "checked", "selected", "defaultChecked"],
      answer: 1,
      optionNotes: ["`value` is the submitted string, not the ticked state.", null, "`selected` belongs to `<option>`, and React prefers `value` on `<select>`.", "`defaultChecked` makes it uncontrolled."],
      explanation: "Checkboxes and radios are controlled with `checked`.",
    },
    {
      id: "q-number-type",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "The user types 5 into `<input type=\"number\" onChange={(e) => console.log(typeof e.target.value)} />`. What is logged?",
      options: ["number", "string", "undefined", "bigint"],
      answer: 1,
      explanation: "`HTMLInputElement.value` is always a string. Use `Number(value)` or `valueAsNumber` to convert.",
    },
    {
      id: "q-uncontrolled-warning",
      format: "multiple",
      category: "bug",
      difficulty: "medium",
      prompt: "Which of these will trigger React's controlled/uncontrolled warning at some point? (Select all that apply)",
      options: [
        "`const [v, setV] = useState(); <input value={v} onChange={(e) => setV(e.target.value)} />`",
        "`const [v, setV] = useState(\"\"); <input value={v} onChange={(e) => setV(e.target.value)} />`",
        "`<input value={user?.email ?? \"\"} onChange={…} />`",
        "`<input value={user?.email} onChange={…} />` where user loads later",
      ],
      answers: [0, 3],
      explanation: "In both flagged cases `value` starts as `undefined` (uncontrolled) and later becomes a string (controlled).",
    },
    {
      id: "q-derived-errors",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "Validation errors that depend only on the current values should be computed during render rather than stored in their own state.",
      answer: true,
      explanation: "Derived data in state can drift out of sync with its source. Computing it during render guarantees consistency.",
    },
    {
      id: "q-onchange-native",
      format: "text",
      category: "concept",
      difficulty: "hard",
      prompt: "React's `onChange` for text inputs is built on which native DOM event? (event name)",
      accepted: ["input", "oninput", "input event"],
      explanation: "React listens to the native `input` event so that `onChange` fires on every edit, not on blur like the native `change` event.",
    },
  ],

  recap: [
    "Controlled inputs read `value` (or `checked`) from state and write back via `onChange`; state is the single source of truth.",
    "Use `checked` for checkboxes/radios, `value` on `<select>` and `<textarea>`.",
    "One `name`-based handler with an immutable updater scales to large forms.",
    "Derive errors, counters and disabled states from values instead of storing them.",
    "Never let `value` flip between undefined and a string; initialise with `\"\"` or use `?? \"\"`.",
    "`e.target.value` is always a string; convert numbers explicitly.",
  ],

  flashcards: [
    { id: "fc-controlled", kind: "definition", front: "Controlled component?", back: "A form element whose value comes from React state (`value`/`checked`) and is updated through `onChange`." },
    { id: "fc-checked", kind: "syntax", front: "Controlled checkbox?", back: "`<input type=\"checkbox\" checked={on} onChange={(e) => setOn(e.target.checked)} />`" },
    { id: "fc-warning", kind: "mistake", front: "Cause of 'changing an uncontrolled input to be controlled'?", back: "`value` was undefined/null on an earlier render and is defined now. Initialise to `\"\"`." },
    { id: "fc-handler", kind: "syntax", front: "Multi-field handler update?", back: "`setValues(prev => ({ ...prev, [e.target.name]: e.target.value }))`" },
    { id: "fc-onchange", kind: "interview", front: "Why does React onChange fire per keystroke?", back: "It is based on the native `input` event, not the native `change` event." },
  ],

  references: [
    { label: "react.dev: <input>", url: "https://react.dev/reference/react-dom/components/input" },
    { label: "react.dev: <select>", url: "https://react.dev/reference/react-dom/components/select" },
    { label: "react.dev: <textarea>", url: "https://react.dev/reference/react-dom/components/textarea" },
    { label: "MDN: input event", url: "https://developer.mozilla.org/en-US/docs/Web/API/Element/input_event" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Uncontrolled components and form actions                          */
/* -------------------------------------------------------------------------- */

const uncontrolledAndActions: Lesson = {
  slug: "uncontrolled-components-and-form-actions",
  title: "Uncontrolled Components, FormData and React 19 Form Actions",
  level: "intermediate",
  minutes: 40,
  summary: "Let the DOM own input values, read them with refs or FormData, and use React 19 form actions with useActionState, useFormStatus and useOptimistic.",
  objectives: [
    "Create uncontrolled inputs with `defaultValue`/`defaultChecked` and read them with refs or `FormData`",
    "Explain why file inputs are always uncontrolled",
    "Submit forms with React 19 `<form action={fn}>` and understand automatic reset",
    "Manage pending state and results with `useActionState` and `useFormStatus`",
    "Show instant feedback with `useOptimistic` and roll back on failure",
    "Choose between controlled, uncontrolled and action-based forms",
  ],
  keyConcepts: ["defaultValue", "Refs to DOM inputs", "FormData", "File inputs", "Form actions", "useActionState", "useFormStatus", "useOptimistic", "Progressive enhancement"],

  what: `An **uncontrolled component** is a form element that keeps its own value in the DOM, just like plain HTML. You give it an *initial* value with \`defaultValue\` (or \`defaultChecked\`) and read the current value only when you need it: through a **ref** to the DOM node, or by collecting all fields at once with the browser's **\`FormData\`** API on submit.

React 19 builds on this with **form actions**: you pass a function to \`<form action={fn}>\`, and React calls it with the form's \`FormData\` when the form is submitted, inside a *transition*. Companion hooks handle the surrounding concerns: \`useActionState\` (result and pending state of the action), \`useFormStatus\` (pending state for a submit button deep in the form) and \`useOptimistic\` (show the expected result immediately).`,

  why: `Not every form needs per-keystroke state. A contact form, a login form or a search box submitted with Enter only needs the values **at submit time**. Uncontrolled inputs:

- avoid re-rendering on every keystroke, which matters for very large forms and slow devices,
- integrate easily with non-React code and third-party widgets that manage their own DOM,
- are the **only** option for \`<input type="file">\`, whose value cannot be set by script for security reasons,
- work with server functions and progressive enhancement: in frameworks such as Next.js, a form whose \`action\` is a server function can submit even before JavaScript has loaded.

Form actions remove boilerplate that every team used to rewrite: \`preventDefault\`, \`isSubmitting\` flags, error state, resetting fields, and race conditions between multiple submits.`,

  how: `**Uncontrolled inputs.** React sets \`defaultValue\` as the DOM's initial value on mount and then never touches it again. The user's edits live only in the DOM node. Changing \`defaultValue\` later has no effect (use a \`key\` to remount if you need to reset it).

**Reading values.** \`ref.current.value\` reads one field. \`new FormData(formElement)\` collects every *named*, *enabled* field (checkboxes only if ticked, files as \`File\` objects, multi-selects as repeated entries).

**Form actions (React 19).** When a \`<form action={fn}>\` is submitted:

1. React prevents the browser's default navigation and builds \`FormData\` from the form.
2. It calls \`fn(formData)\` inside a **transition** (\`startTransition\`), so the UI stays responsive and pending state is tracked.
3. While the action's promise is pending, \`useFormStatus().pending\` is \`true\` for components inside that form, and \`useActionState\`'s \`isPending\` is \`true\`.
4. When the action finishes successfully, React **automatically resets uncontrolled fields** in the form (\`requestFormReset\`).
5. With \`useActionState\`, the action receives the **previous state** as its first argument and its return value becomes the new state; multiple submissions are queued and run in order.`,

  subtopics: [
    {
      title: "defaultValue, defaultChecked and refs",
      body: `Use \`defaultValue\` on inputs, selects and textareas, and \`defaultChecked\` on checkboxes and radios. To read or focus a field imperatively, attach a ref with \`useRef\`.

> [!NOTE]
> Writing \`value\` without \`onChange\` creates a read-only controlled input, not an uncontrolled one. The \`default\` prefix is what tells React to set the value only once.`,
      code: {
        language: "tsx",
        code: `function QuickSearch({ onSearch }: { onSearch: (q: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSearch(inputRef.current!.value); }}>
      <input ref={inputRef} defaultValue="react" />
      <button>Search</button>
    </form>
  );
}`,
      },
    },
    {
      title: "Reading the whole form with FormData",
      body: `\`FormData\` collects every field that has a \`name\` and is not \`disabled\`. Useful methods:

- \`formData.get("email")\`: first value (a string or \`File\`), or \`null\` if missing.
- \`formData.getAll("tags")\`: every value for a repeated name (multi-select, checkbox group).
- \`Object.fromEntries(formData)\`: quick object, but **loses repeated keys** (keeps the last one).

Unticked checkboxes are **absent**, so \`formData.has("subscribe")\` (or \`get(...) === "on"\`) tells you whether one was ticked. All non-file values are strings; validate and convert them yourself (or with a schema library such as Zod).`,
      code: {
        language: "tsx",
        code: `function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault();
  const fd = new FormData(e.currentTarget);
  const payload = {
    email: String(fd.get("email") ?? ""),
    tags: fd.getAll("tags").map(String),
    subscribe: fd.has("subscribe"),
  };
  save(payload);
}`,
      },
    },
    {
      title: "File inputs are always uncontrolled",
      body: `Browsers do not allow script to set an \`<input type="file">\`'s value (that would let a page pick files from your disk), so it cannot be controlled. Read the selection from \`e.target.files\` in \`onChange\`, from a ref, or from \`FormData\` (\`fd.get("avatar")\` is a \`File\`). To clear it, reset the form or remount the input with a new \`key\`.`,
      code: {
        language: "tsx",
        code: `<input type="file" name="avatar" accept="image/*"
  onChange={(e) => setPreview(e.target.files?.[0] ? URL.createObjectURL(e.target.files[0]) : null)} />`,
      },
    },
    {
      title: "Form actions and useActionState",
      body: `\`useActionState(action, initialState)\` returns \`[state, formAction, isPending]\`. Pass \`formAction\` to \`<form action>\` (or a button's \`formAction\`). Your action is called as \`action(previousState, formData)\` and whatever it returns (or resolves to) becomes the new \`state\`: typically \`{ errors, message }\` from validation or the server.

Because actions run in a transition, you can call \`await\` inside them and set state afterwards. React 19 also accepts **async functions in \`startTransition\`**, which is what forms use under the hood.

> [!INFO]
> \`useActionState\` was briefly called \`useFormState\` (exported from \`react-dom\`) in React canaries. React 19 renamed it and moved it to \`react\`.`,
      code: {
        language: "tsx",
        code: `const [state, formAction, isPending] = useActionState(
  async (prev: { error?: string }, formData: FormData) => {
    const res = await subscribe(String(formData.get("email")));
    return res.ok ? { error: undefined } : { error: res.message };
  },
  {},
);

<form action={formAction}>
  <input name="email" type="email" required />
  <button disabled={isPending}>Subscribe</button>
  {state.error && <p role="alert">{state.error}</p>}
</form>`,
      },
    },
    {
      title: "useFormStatus for nested submit buttons",
      body: `\`useFormStatus()\` (from \`react-dom\`) returns \`{ pending, data, method, action }\` for the **nearest parent \`<form>\`**. It lets a reusable \`SubmitButton\` show a spinner without receiving props. It must be called in a component **rendered inside** the form; calling it in the component that renders the \`<form>\` itself always reports \`pending: false\`.`,
      code: {
        language: "tsx",
        code: `import { useFormStatus } from "react-dom";

function SubmitButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} aria-busy={pending}>{pending ? "Saving…" : children}</button>;
}`,
      },
    },
    {
      title: "useOptimistic for instant feedback",
      body: `\`useOptimistic(state, updateFn)\` returns \`[optimisticState, addOptimistic]\`. Inside an action (transition) you call \`addOptimistic(value)\`; React immediately renders \`updateFn(state, value)\`. When the action completes, the optimistic value is discarded and the UI shows the real \`state\` again, which now includes the confirmed result, or not, if the request failed. That gives you automatic rollback.`,
      code: {
        language: "tsx",
        code: `const [optimisticTodos, addOptimisticTodo] = useOptimistic(
  todos,
  (current, text: string) => [...current, { id: "temp", text, pending: true }],
);`,
      },
    },
  ],

  syntax: {
    body: "Uncontrolled inputs and the React 19 form action APIs at a glance:",
    code: {
      language: "tsx",
      code: `import { useActionState, useOptimistic, useRef } from "react";
import { useFormStatus } from "react-dom";

<input name="title" defaultValue="Untitled" />            // uncontrolled, initial value
<input type="checkbox" name="public" defaultChecked />    // uncontrolled checkbox
<input ref={inputRef} />                                  // read with inputRef.current.value

const fd = new FormData(formElement);                     // read every named field
fd.get("title"); fd.getAll("tags"); fd.has("public");

const [state, formAction, isPending] = useActionState(action, initialState);
<form action={formAction}>…</form>                        // action(prevState, formData)

const { pending } = useFormStatus();                      // inside a child of <form>
const [optimistic, addOptimistic] = useOptimistic(state, (s, v) => next);`,
    },
  },

  examples: [
    {
      id: "formdata-parse",
      title: "Turning FormData entries into a typed object",
      level: "basic",
      language: "javascript",
      runnable: true,
      code: `// new FormData(form) is iterable as [name, value] pairs.
// Here we model those entries as a plain array (no DOM in this sandbox).
const entries = [
  ["email", "ada@example.com"],
  ["tags", "react"],
  ["tags", "forms"],
  ["subscribe", "on"],      // ticked checkbox
  ["age", "36"],
];

// Naive: Object.fromEntries keeps only the LAST value per name
console.log(Object.fromEntries(entries));

// Explicit parsing: handle repeats, checkboxes and numbers
function parse(entries) {
  const get = (name) => entries.find(([k]) => k === name)?.[1] ?? null;
  const getAll = (name) => entries.filter(([k]) => k === name).map(([, v]) => v);
  return {
    email: get("email"),
    tags: getAll("tags"),
    subscribe: get("subscribe") !== null,
    age: Number(get("age")),
    newsletter: get("newsletter") !== null, // unticked checkbox: absent
  };
}
console.log(parse(entries));`,
      expectedOutput: `{ email: 'ada@example.com', tags: 'forms', subscribe: 'on', age: '36' }
{ email: 'ada@example.com', tags: [ 'react', 'forms' ], subscribe: true, age: 36, newsletter: false }`,
      explanation: "`get` and `getAll` mirror the real `FormData` methods. The output shows two classic traps: `Object.fromEntries` silently drops the first tag, and every value arrives as a string, with unticked checkboxes missing entirely. Always parse FormData into the shape your app expects.",
    },
    {
      id: "action-state-model",
      title: "How useActionState threads state through submissions",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A tiny model of useActionState: actions are queued and each receives the
// previous state; its return value becomes the next state.
function createActionState(action, initialState) {
  let state = initialState;
  let queue = Promise.resolve();
  const log = (label) => console.log(label, JSON.stringify(state));
  function dispatch(payload) {
    queue = queue.then(async () => {
      state = await action(state, payload);
      log("state →");
    });
    return queue;
  }
  return { dispatch, getState: () => state };
}

async function addToCart(prev, formData) {
  await new Promise((r) => setTimeout(r, 10)); // pretend network
  const qty = Number(formData.get("qty"));
  if (!Number.isInteger(qty) || qty < 1) return { ...prev, error: "Invalid quantity" };
  return { count: prev.count + qty, error: null };
}

const fd = (qty) => new Map([["qty", qty]]); // Map has a get() like FormData
const cart = createActionState(addToCart, { count: 0, error: null });

cart.dispatch(fd("2"));
cart.dispatch(fd("abc"));
await cart.dispatch(fd("3"));`,
      expectedOutput: `state → {"count":2,"error":null}
state → {"count":2,"error":"Invalid quantity"}
state → {"count":5,"error":null}`,
      explanation: "Three rapid submissions run **in order**, and each sees the state produced by the previous one, which is how `useActionState` avoids the race conditions of hand-written `isSubmitting` + `setState` code. Validation errors are just another state value returned from the action.",
    },
    {
      id: "uncontrolled-login",
      title: "Uncontrolled login form with useActionState",
      level: "intermediate",
      language: "tsx",
      code: `import { useActionState } from "react";
import { useFormStatus } from "react-dom";

type LoginState = { error: string | null; fields: { email: string } };

async function login(prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Email and password are required", fields: { email } };

  const res = await fetch("/api/login", { method: "POST", body: formData });
  if (!res.ok) return { error: "Invalid credentials", fields: { email } };
  window.location.assign("/dashboard");
  return { error: null, fields: { email: "" } };
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return <button disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>;
}

export function LoginForm() {
  const [state, formAction] = useActionState(login, { error: null, fields: { email: "" } });

  return (
    <form action={formAction}>
      {/* key forces the input to remount with the returned email after a failed attempt */}
      <input key={state.fields.email} name="email" type="email" defaultValue={state.fields.email} autoComplete="email" />
      <input name="password" type="password" autoComplete="current-password" />
      {state.error && <p role="alert">{state.error}</p>}
      <SubmitButton />
    </form>
  );
}`,
      explanation: "No `useState` per field, no `onChange`, no `preventDefault`. Because a successful action **resets** uncontrolled fields automatically, the action returns the email it received so the form can restore it after a failed attempt; the `key` remounts the input so its new `defaultValue` applies.",
    },
    {
      id: "optimistic-comments",
      title: "Advanced: optimistic comments with rollback",
      level: "advanced",
      language: "tsx",
      code: `import { useOptimistic, useState, startTransition } from "react";

type Comment = { id: string; text: string; sending?: boolean };

export function Comments({ initial, postComment }: { initial: Comment[]; postComment: (t: string) => Promise<Comment> }) {
  const [comments, setComments] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [optimistic, addOptimistic] = useOptimistic(comments, (current: Comment[], text: string) => [
    ...current,
    { id: \`temp-\${current.length}\`, text, sending: true },
  ]);

  async function action(formData: FormData) {
    const text = String(formData.get("text") ?? "").trim();
    if (!text) return;
    addOptimistic(text);               // shows immediately
    try {
      const saved = await postComment(text);
      startTransition(() => setComments((prev) => [...prev, saved]));
      setError(null);
    } catch {
      setError("Could not post comment"); // optimistic entry disappears automatically
    }
  }

  return (
    <>
      <ul>
        {optimistic.map((c) => (
          <li key={c.id} style={{ opacity: c.sending ? 0.5 : 1 }}>{c.text}{c.sending && " (sending…)"}</li>
        ))}
      </ul>
      {error && <p role="alert">{error}</p>}
      <form action={action}>
        <input name="text" placeholder="Write a comment" />
        <button>Post</button>
      </form>
    </>
  );
}`,
      explanation: "`addOptimistic` must be called inside a transition; form actions already are one. While the action is pending React renders the optimistic list. When it settles, React drops the optimistic layer and renders `comments`: with the saved comment on success, or without the temporary one on failure, so rollback needs no code. The input is cleared automatically after the action.",
    },
    {
      id: "optimistic-model",
      title: "Real-world: modelling optimistic state and rollback",
      level: "real-world",
      language: "javascript",
      runnable: true,
      code: `// The idea behind useOptimistic: render = confirmed state + pending layer.
function view(confirmed, pending, apply) {
  return pending.reduce(apply, confirmed);
}
const addLike = (likes, delta) => likes + delta;

let confirmed = 10;
let pending = [];

// User clicks "like" twice quickly
pending.push(1);
pending.push(1);
console.log("while pending:", view(confirmed, pending, addLike));

// First request succeeds: fold it into confirmed state
confirmed += pending.shift();
// Second request fails: just drop it (rollback)
pending.shift();
console.log("after settle:", view(confirmed, pending, addLike));`,
      expectedOutput: `while pending: 12
after settle: 11`,
      explanation: "Optimistic UI never mutates the confirmed state on a guess. It renders confirmed state **plus** a list of pending changes; success moves a change into confirmed state, failure simply removes it. `useOptimistic` manages that pending layer for you and clears it when the surrounding transition finishes.",
    },
  ],

  internals: `### What React does with \`<form action={fn}>\`

In React DOM 19, \`action\` (and \`formAction\` on buttons) accepts a function. When the form submits, React intercepts the native \`submit\` event, calls \`preventDefault()\`, creates \`new FormData(form, submitter)\` (so the clicked button's \`name\`/\`value\` is included), and runs your function inside \`startTransition\`. A transition marks the work as non-urgent and lets React track it as *pending*.

\`useFormStatus\` reads that pending state through an internal context that React provides to every host \`<form>\` while its transition runs; that is why it only works in **descendants** of the form.

After the action's promise resolves, React schedules a form reset (\`requestFormReset\`), which calls the native \`form.reset()\`: uncontrolled fields go back to their \`defaultValue\`. Controlled fields are untouched because React re-renders them from state.

### useActionState queueing

\`useActionState\` stores an action queue on the hook. Each dispatch is appended; React runs them **sequentially**, passing the last state into the next call. That gives "last submission wins in order" semantics without race conditions, at the cost of not running submissions in parallel.

### useOptimistic

The optimistic hook keeps a list of pending updates bound to the transition in which they were added. While the transition is pending, renders apply those updates on top of the passed-in state. When the transition completes, the updates are discarded and the hook returns the passed-in state again.

### Server functions

In frameworks that support React Server Components (e.g. Next.js), the \`action\` can be a function marked \`"use server"\`. The form then works **before hydration**: the browser performs a real POST that the framework routes to that function. This is progressive enhancement, and it only works with uncontrolled fields, since there is no React state before JavaScript loads.`,

  mistakes: [
    {
      title: "Expecting defaultValue to update the input",
      explanation: "`defaultValue` is applied only on mount. Changing the prop later (e.g. after data loads) does nothing. Render the input after data is ready, or change its `key` to remount it.",
      wrong: { language: "tsx", code: `<input name="title" defaultValue={post?.title} /> {/* post loads later: stays empty */}` },
      right: { language: "tsx", code: `{post && <input key={post.id} name="title" defaultValue={post.title} />}` },
    },
    {
      title: "Forgetting the name attribute",
      explanation: "`FormData` only includes fields with a `name`. An input without one is silently missing from the submission.",
      wrong: { language: "tsx", code: `<input id="email" type="email" />` },
      right: { language: "tsx", code: `<input id="email" name="email" type="email" />` },
    },
    {
      title: "Calling useFormStatus in the component that renders the form",
      explanation: "`useFormStatus` reads the status of a *parent* form. In the component that renders `<form>` it has no parent form and always returns `pending: false`. Move the button into a child component, or use `isPending` from `useActionState`.",
      wrong: { language: "tsx", code: `function Form() {\n  const { pending } = useFormStatus(); // always false here\n  return <form action={save}><button disabled={pending}>Save</button></form>;\n}` },
      right: { language: "tsx", code: `function SaveButton() {\n  const { pending } = useFormStatus();\n  return <button disabled={pending}>Save</button>;\n}\nfunction Form() {\n  return <form action={save}><SaveButton /></form>;\n}` },
    },
    {
      title: "Trying to control a file input",
      explanation: "Setting `value` on `<input type=\"file\">` throws or is ignored by the browser. Read files from `e.target.files` or `FormData`, and reset with `form.reset()` or a new `key`.",
    },
    {
      title: "Using Object.fromEntries on multi-value fields",
      explanation: "Repeated names (checkbox groups, `<select multiple>`) collapse to the last value. Use `formData.getAll(name)` for those fields.",
    },
  ],

  bestPractices: [
    "Choose uncontrolled + FormData for simple submit-only forms, file uploads and server-function forms; choose controlled when the UI must react to every keystroke.",
    "Always give fields a `name`, and parse FormData explicitly (strings, `getAll` for repeats, `has` for checkboxes); validate again on the server.",
    "Use `useActionState` for submit results and errors instead of hand-written `isSubmitting`/`error` state.",
    "Put pending UI in a reusable `SubmitButton` that uses `useFormStatus`.",
    "Return submitted values from a failed action when you need to repopulate fields, since uncontrolled fields reset after the action.",
    "Use `useOptimistic` only for changes that will very likely succeed, and always show an error when the real request fails.",
  ],

  interview: [
    {
      question: "What is the difference between controlled and uncontrolled components?",
      answer: "In a controlled component React state holds the value and the input displays it via `value`/`checked`, updated through `onChange`. In an uncontrolled component the DOM holds the value; React only sets an initial `defaultValue`, and you read the current value via a ref or `FormData` when needed. Controlled gives per-keystroke control; uncontrolled is simpler and avoids re-renders.",
      level: "beginner",
    },
    {
      question: "Why is a file input always uncontrolled in React?",
      answer: "Browsers forbid script from setting a file input's value, so React cannot write a value into it. You can only read the user's selection (`files`) and clear it via form reset or remounting.",
      level: "intermediate",
    },
    {
      question: "What does React 19 do when you pass a function to a form's action prop?",
      answer: "It intercepts submit, prevents navigation, builds `FormData` (including the submitter button), and calls the function inside a transition. Pending state is exposed via `useFormStatus` and `useActionState`, and on success uncontrolled fields are reset automatically. With server functions the same form can submit before hydration.",
      level: "intermediate",
    },
    {
      question: "How does useActionState differ from managing submit state with useState?",
      answer: "`useActionState` passes the previous state into the action and stores its return value as the new state, tracks `isPending`, and queues multiple submissions so they run sequentially. With `useState` you must manually set pending flags, catch errors, and guard against out-of-order responses from rapid submissions.",
      level: "advanced",
    },
    {
      question: "How does useOptimistic roll back a failed update?",
      answer: "Optimistic values are a temporary layer tied to the pending transition. When the transition ends, React discards the layer and renders the real state. If the request failed and the real state was never updated, the optimistic item simply disappears; there is no manual undo.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "parse-form-entries",
      title: "Parse form entries with a schema",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`parseForm(entries, schema)\`. \`entries\` is an array of \`[name, value]\` string pairs (what iterating \`FormData\` yields). \`schema\` maps each field name to one of:

- \`"string"\`: the first value, or \`""\` if absent
- \`"number"\`: \`Number(firstValue)\`, or \`null\` if absent or \`""\`
- \`"boolean"\`: \`true\` if the name appears at all (ticked checkbox), else \`false\`
- \`"array"\`: every value for that name, in order (\`[]\` if absent)

Return an object with exactly the schema's keys.`,
      requirements: ["Support all four field kinds", "Ignore entries not in the schema", "Handle absent fields with the specified defaults"],
      input: `parseForm([["name","Ada"],["tags","a"],["tags","b"],["vip","on"]], { name: "string", age: "number", vip: "boolean", tags: "array" })`,
      expectedOutput: `{ name: "Ada", age: null, vip: true, tags: ["a", "b"] }`,
      starter: `function parseForm(entries, schema) {
  return Object.fromEntries(entries);
}
`,
      hints: [
        "Loop over `Object.entries(schema)`, not over the form entries.",
        "Collect all values for a field with `entries.filter(([k]) => k === name).map(([, v]) => v)`.",
        "Then switch on the kind to produce the final value.",
      ],
      tests: [
        {
          description: "all kinds",
          call: `parseForm([["name","Ada"],["tags","a"],["tags","b"],["vip","on"]], { name: "string", age: "number", vip: "boolean", tags: "array" })`,
          expected: { name: "Ada", age: null, vip: true, tags: ["a", "b"] },
        },
        {
          description: "numbers convert; empty is null",
          call: `parseForm([["qty","3"],["price",""]], { qty: "number", price: "number" })`,
          expected: { qty: 3, price: null },
        },
        {
          description: "absent fields get defaults and unknown entries are ignored",
          call: `parseForm([["extra","x"]], { title: "string", agree: "boolean", ids: "array" })`,
          expected: { title: "", agree: false, ids: [] },
        },
        {
          description: "string takes first value",
          call: `parseForm([["c","red"],["c","blue"]], { c: "string" })`,
          expected: { c: "red" },
          hidden: true,
        },
      ],
      solution: `function parseForm(entries, schema) {
  const result = {};
  for (const [name, kind] of Object.entries(schema)) {
    const values = entries.filter(([k]) => k === name).map(([, v]) => v);
    if (kind === "string") result[name] = values.length ? values[0] : "";
    else if (kind === "number") result[name] = values.length && values[0] !== "" ? Number(values[0]) : null;
    else if (kind === "boolean") result[name] = values.length > 0;
    else if (kind === "array") result[name] = values;
  }
  return result;
}`,
      explanation: "This mirrors what you do in every form action: `FormData` gives you strings and repeated keys, and your app needs typed values. Driving parsing from the schema (rather than the entries) guarantees every expected key is present and stray fields are ignored; libraries like Zod or Valibot do the same with validation built in.",
    },
    {
      kind: "code",
      id: "optimistic-view",
      title: "Compute an optimistic view",
      difficulty: "medium",
      language: "typescript",
      prompt: `Write \`optimisticTodos(confirmed, pending)\`. \`confirmed\` is an array of \`{ id, text, done }\`. \`pending\` is an ordered array of operations:

- \`{ type: "add", tempId, text }\`: append \`{ id: tempId, text, done: false, pending: true }\`
- \`{ type: "toggle", id }\`: flip \`done\` on that item and mark it \`pending: true\` (ignore unknown ids)
- \`{ type: "remove", id }\`: remove that item

Return the list to render. Do not mutate \`confirmed\`; items without pending operations are returned unchanged (no \`pending\` key).`,
      requirements: ["Apply operations in order", "Never mutate `confirmed`", "Mark affected items with `pending: true`"],
      starter: `type Todo = { id: string; text: string; done: boolean; pending?: boolean };
type Op =
  | { type: "add"; tempId: string; text: string }
  | { type: "toggle"; id: string }
  | { type: "remove"; id: string };

function optimisticTodos(confirmed: Todo[], pending: Op[]): Todo[] {
  return confirmed;
}
`,
      hints: [
        "Use `pending.reduce((list, op) => …, confirmed)`.",
        "For toggle, `list.map(t => t.id === op.id ? { ...t, done: !t.done, pending: true } : t)`.",
        "For remove, `list.filter(t => t.id !== op.id)`.",
      ],
      tests: [
        {
          description: "no pending ops returns confirmed list",
          call: `optimisticTodos([{ id: "1", text: "a", done: false }], [])`,
          expected: [{ id: "1", text: "a", done: false }],
        },
        {
          description: "add and toggle",
          call: `optimisticTodos([{ id: "1", text: "a", done: false }], [{ type: "add", tempId: "t1", text: "b" }, { type: "toggle", id: "1" }])`,
          expected: [{ id: "1", text: "a", done: true, pending: true }, { id: "t1", text: "b", done: false, pending: true }],
        },
        {
          description: "remove",
          call: `optimisticTodos([{ id: "1", text: "a", done: false }, { id: "2", text: "b", done: true }], [{ type: "remove", id: "1" }])`,
          expected: [{ id: "2", text: "b", done: true }],
        },
        {
          description: "does not mutate confirmed",
          call: `(() => { const c = [{ id: "1", text: "a", done: false }]; optimisticTodos(c, [{ type: "toggle", id: "1" }]); return c; })()`,
          expected: [{ id: "1", text: "a", done: false }],
          hidden: true,
        },
        {
          description: "toggle an added temp item",
          call: `optimisticTodos([], [{ type: "add", tempId: "t", text: "x" }, { type: "toggle", id: "t" }])`,
          expected: [{ id: "t", text: "x", done: true, pending: true }],
          hidden: true,
        },
      ],
      solution: `type Todo = { id: string; text: string; done: boolean; pending?: boolean };
type Op =
  | { type: "add"; tempId: string; text: string }
  | { type: "toggle"; id: string }
  | { type: "remove"; id: string };

function optimisticTodos(confirmed: Todo[], pending: Op[]): Todo[] {
  return pending.reduce<Todo[]>((list, op) => {
    switch (op.type) {
      case "add":
        return [...list, { id: op.tempId, text: op.text, done: false, pending: true }];
      case "toggle":
        return list.map((t) => (t.id === op.id ? { ...t, done: !t.done, pending: true } : t));
      case "remove":
        return list.filter((t) => t.id !== op.id);
    }
  }, confirmed);
}`,
      explanation: "This is the update function you would give to `useOptimistic`, generalised to a queue of operations. Each step returns a new array, so `confirmed` stays intact, and when the server responds React simply re-renders from the new confirmed list with no pending layer.",
    },
    {
      kind: "self-check",
      id: "newsletter-action",
      title: "Convert a controlled form to a form action",
      difficulty: "medium",
      language: "tsx",
      prompt: "Take a newsletter form that uses `useState` for `email`, `isSubmitting` and `error`, with an `onSubmit` handler that calls `preventDefault`, awaits `subscribe(email)` and resets the field. Rewrite it with an uncontrolled input, `useActionState` and a `SubmitButton` that uses `useFormStatus`.",
      requirements: ["No useState in the form component", "Errors come from the action's returned state", "The input clears after success without manual code"],
      hints: ["The action signature is `(prevState, formData) => newState`.", "Use `required` and `type=\"email\"` for basic browser validation, but still check in the action."],
      checklist: [
        "The input has `name=\"email\"` and no `value`/`onChange`",
        "`useActionState(action, { error: null, success: false })` provides the state",
        "The action reads `formData.get(\"email\")`, validates it and returns `{ error }` or `{ success: true }`",
        "`SubmitButton` is a separate component calling `useFormStatus()`",
        "No manual reset code: the uncontrolled input clears after a successful action",
      ],
      solution: `import { useActionState } from "react";
import { useFormStatus } from "react-dom";

type State = { error: string | null; success: boolean };

async function subscribeAction(_prev: State, formData: FormData): Promise<State> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email.includes("@")) return { error: "Enter a valid email", success: false };
  try {
    await subscribe(email);
    return { error: null, success: true };
  } catch {
    return { error: "Something went wrong, try again", success: false };
  }
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return <button disabled={pending}>{pending ? "Subscribing…" : "Subscribe"}</button>;
}

export function Newsletter() {
  const [state, formAction] = useActionState(subscribeAction, { error: null, success: false });
  return (
    <form action={formAction}>
      <input name="email" type="email" required placeholder="you@example.com" />
      <SubmitButton />
      {state.error && <p role="alert">{state.error}</p>}
      {state.success && <p>Thanks for subscribing!</p>}
    </form>
  );
}`,
      explanation: "All submit bookkeeping moves into React: pending is tracked by the transition, the result is the action's return value, and uncontrolled fields reset after a successful action. The form component has no local state at all.",
    },
  ],

  quiz: [
    {
      id: "q-default-update",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "A parent renders `<input defaultValue={name} />`. `name` changes from \"Ada\" to \"Grace\" after the input mounted (the user has not typed). What does the input show?",
      options: ["Grace", "Ada", "An empty input", "React throws a warning and shows Grace"],
      answer: 1,
      explanation: "`defaultValue` is applied only when the DOM node is created. Later changes are ignored; remount with a `key` to apply a new default.",
    },
    {
      id: "q-formdata-checkbox",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "An unticked `<input type=\"checkbox\" name=\"terms\" />` is submitted. What does `formData.get(\"terms\")` return?",
      options: ["false", "\"off\"", "null", "\"\""],
      answer: 2,
      explanation: "Unticked checkboxes are not included in the form data at all, so `get` returns `null`. A ticked one without a `value` attribute submits `\"on\"`.",
    },
    {
      id: "q-file-input",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "You can make `<input type=\"file\">` a controlled component by passing `value` and `onChange`.",
      answer: false,
      explanation: "Browsers do not allow setting a file input's value from script, so it is always uncontrolled.",
    },
    {
      id: "q-use-form-status",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "Why does the button never become disabled while saving?",
      code: { language: "tsx", code: `function EditForm() {\n  const { pending } = useFormStatus();\n  return (\n    <form action={saveAction}>\n      <input name="title" />\n      <button disabled={pending}>Save</button>\n    </form>\n  );\n}` },
      options: [
        "saveAction must be synchronous",
        "useFormStatus reads the status of a parent form; here it is called outside the form, in the component that renders it",
        "Buttons need type=\"submit\" for pending to work",
        "useFormStatus must be imported from react, not react-dom",
      ],
      answer: 1,
      explanation: "Move the button into a child component that calls `useFormStatus`, or use `isPending` from `useActionState`.",
    },
    {
      id: "q-action-signature",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "With `const [state, formAction] = useActionState(fn, initial)`, how does React call `fn` when the form is submitted?",
      options: ["fn(formData)", "fn(event)", "fn(previousState, formData)", "fn(formData, previousState)"],
      answer: 2,
      explanation: "The action receives the previous state first and the form data second; its return value becomes the new state.",
    },
    {
      id: "q-choose",
      format: "multiple",
      category: "scenario",
      difficulty: "hard",
      prompt: "Which requirements push you towards a **controlled** input rather than an uncontrolled one? (Select all that apply)",
      options: [
        "Format a phone number as the user types",
        "Upload a profile picture",
        "Show a live preview of markdown while typing",
        "A login form that must work before JavaScript loads (server function)",
        "Disable a field based on another field's current value",
      ],
      answers: [0, 2, 4],
      optionNotes: [null, "File inputs are always uncontrolled.", null, "Before hydration there is no React state, so only uncontrolled fields work.", null],
      explanation: "Per-keystroke formatting, live previews and cross-field dependencies need the value in state on every change. Files and pre-hydration forms require uncontrolled fields.",
    },
  ],

  recap: [
    "Uncontrolled inputs keep their value in the DOM; use `defaultValue`/`defaultChecked` and read with refs or FormData.",
    "FormData includes only named, enabled fields; values are strings, unticked checkboxes are absent, repeats need `getAll`.",
    "File inputs are always uncontrolled.",
    "React 19 `<form action={fn}>` runs `fn(formData)` in a transition and resets uncontrolled fields after success.",
    "`useActionState` gives `[state, formAction, isPending]` and queues submissions; `useFormStatus` exposes pending to children of the form.",
    "`useOptimistic` renders an optimistic layer that disappears automatically when the action settles.",
  ],

  flashcards: [
    { id: "fc-uncontrolled", kind: "definition", front: "Uncontrolled component?", back: "A form element whose value lives in the DOM; React sets only the initial `defaultValue`." },
    { id: "fc-formdata", kind: "syntax", front: "Read all values of a multi-select named `tags`?", back: "`formData.getAll(\"tags\")`" },
    { id: "fc-action-state", kind: "syntax", front: "useActionState return value?", back: "`[state, formAction, isPending]`; the action is called as `action(prevState, formData)`." },
    { id: "fc-form-status", kind: "mistake", front: "useFormStatus always returns pending: false. Why?", back: "It was called in the component that renders the `<form>`, not in a descendant of it." },
    { id: "fc-optimistic", kind: "concept", front: "How does useOptimistic roll back?", back: "The optimistic layer is discarded when the transition ends; React renders the real state again." },
    { id: "fc-reset", kind: "interview", front: "What happens to uncontrolled fields after a successful form action?", back: "React resets the form automatically, restoring each field's default value." },
  ],

  references: [
    { label: "react.dev: <form>", url: "https://react.dev/reference/react-dom/components/form" },
    { label: "react.dev: useActionState", url: "https://react.dev/reference/react/useActionState" },
    { label: "react.dev: useFormStatus", url: "https://react.dev/reference/react-dom/hooks/useFormStatus" },
    { label: "react.dev: useOptimistic", url: "https://react.dev/reference/react/useOptimistic" },
    { label: "MDN: FormData", url: "https://developer.mozilla.org/en-US/docs/Web/API/FormData" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Module                                                                      */
/* -------------------------------------------------------------------------- */

const forms: Module = {
  slug: "forms",
  title: "Forms: Controlled, Uncontrolled and Form Actions",
  level: "intermediate",
  introduction: `Forms are where users give your application data, and where most UI bugs hide. This module compares the two fundamental strategies, letting React state own every keystroke (controlled) or letting the DOM own the value until submit (uncontrolled), and then shows how React 19's form actions, \`useActionState\`, \`useFormStatus\` and \`useOptimistic\` remove the boilerplate of pending flags, error state, resets and optimistic updates.`,
  objectives: [
    "Build controlled inputs of every type with a single, immutable change handler",
    "Derive validation from state and avoid controlled/uncontrolled switches",
    "Read uncontrolled forms with refs and FormData, including files and multi-value fields",
    "Submit forms with React 19 actions and manage results with useActionState",
    "Add pending and optimistic UI with useFormStatus and useOptimistic",
  ],
  lessons: [controlledComponents, uncontrolledAndActions],
  quiz: [
    {
      id: "m5-source-of-truth",
      format: "single",
      category: "concept",
      difficulty: "easy",
      prompt: "In a controlled input, where does the displayed value come from?",
      options: ["The DOM node", "React state passed through `value`", "The browser's autofill", "The `defaultValue` prop"],
      answer: 1,
      explanation: "State is the single source of truth; the DOM reflects it on every render.",
    },
    {
      id: "m5-number",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "What is logged after the user types `7` into `<input type=\"number\" onChange={(e) => console.log(e.target.value + 1)} />`?",
      options: ["8", "71", "NaN", "undefined"],
      answer: 1,
      explanation: "`value` is the string \"7\"; `\"7\" + 1` is string concatenation, giving \"71\".",
    },
    {
      id: "m5-reset",
      format: "boolean",
      category: "concept",
      difficulty: "medium",
      prompt: "After a React 19 form action completes successfully, controlled inputs in that form are reset to empty automatically.",
      answer: false,
      explanation: "Only **uncontrolled** fields are reset (via the native form reset). Controlled fields display state, which the action must update if they should change.",
    },
    {
      id: "m5-object-from-entries",
      format: "single",
      category: "bug",
      difficulty: "medium",
      prompt: "A form has three checkboxes named `topics`. The user ticks two of them, but `Object.fromEntries(new FormData(form)).topics` contains only one value. Why?",
      options: [
        "FormData only includes the first checkbox",
        "Object.fromEntries keeps only the last value for a repeated key; use getAll",
        "Checkboxes need unique names",
        "Ticked checkboxes are submitted as booleans",
      ],
      answer: 1,
      explanation: "Repeated names produce repeated entries. `Object.fromEntries` overwrites earlier ones; `formData.getAll(\"topics\")` returns both.",
    },
    {
      id: "m5-scenario",
      format: "single",
      category: "scenario",
      difficulty: "hard",
      prompt: "A comment form should show the new comment instantly, disable the button while sending, and remove the comment with an error message if the server rejects it. Which combination fits best?",
      options: [
        "useState for the text, useEffect to post it",
        "A form action with useOptimistic for the list, useFormStatus in the submit button, and error state set when the request fails",
        "An uncontrolled input read with a ref on every keystroke",
        "Controlled input plus setTimeout to fake the delay",
      ],
      answer: 1,
      explanation: "The optimistic layer gives instant feedback and automatic rollback; `useFormStatus` provides pending state; the action handles the request and errors.",
    },
  ],
  assignment: {
    title: "Event registration form, two ways",
    brief: "Build the same event registration form twice: once fully controlled and once with an uncontrolled form action, then compare them.",
    requirements: [
      "Fields: name, email, ticket type (select), dietary options (checkbox group), comments (textarea), and a file input for an ID photo",
      "Version A: controlled fields with one change handler, derived validation and errors shown after blur or submit",
      "Version B: uncontrolled fields, `<form action>` with `useActionState`, a `SubmitButton` using `useFormStatus`, and FormData parsed with `getAll` for dietary options",
      "Both versions call the same async `register(payload)` function, which rejects for one specific email to simulate a server error",
      "Version B shows the attendee in a list optimistically with `useOptimistic` and rolls back on error",
    ],
    acceptanceCriteria: [
      "No controlled/uncontrolled warnings in the console",
      "Both versions submit an identical payload shape for the same input",
      "Version B repopulates the name and email after a server error (fields would otherwise reset)",
      "Rapid double submissions in version B are processed in order without duplicated UI state",
      "A short written comparison explains re-render counts and which version you would ship, and why",
    ],
    stretchGoals: [
      "Share one validation function between both versions and a mock server",
      "Measure re-renders per keystroke with React DevTools Profiler in both versions",
    ],
  },
  summary: [
    "Controlled inputs make state the single source of truth: `value`/`checked` in, `onChange` out.",
    "Derive validation and UI flags from values; initialise controlled values so they never switch mode.",
    "Uncontrolled inputs keep values in the DOM; read them with refs or FormData, and use them for files.",
    "React 19 form actions run in transitions, track pending state and reset uncontrolled fields after success.",
    "`useActionState`, `useFormStatus` and `useOptimistic` replace hand-written submit, pending and optimistic logic.",
  ],
};

export default forms;
