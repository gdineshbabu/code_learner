import type { Project } from "@/types/content";

const formBuilder: Project = {
  slug: "form-builder",
  title: "Drag-and-Drop Form Builder",
  difficulty: "hard",
  tier: "advanced",
  summary:
    "Build a Typeform/Google Forms-style builder: drag fields onto a canvas, configure validation and conditional logic, publish a shareable form and analyse responses.",
  description: `A form builder is a great advanced frontend project because the **data model drives everything**. The builder edits a JSON schema; the renderer turns the same schema into a working, accessible form; the backend validates submissions against it; and the results page aggregates answers by field type.

You will build a React/Next.js app where authors drag field types (text, email, number, select, checkbox, date, rating) onto a canvas, reorder them, configure labels and validation rules, add **conditional logic** ("show *Company name* only if *Are you employed?* is Yes"), preview live, and publish. Respondents fill in the form at a public URL; authors see responses in a table and simple charts and can export CSV.

> [!TIP]
> The key design decision is to keep a single source of truth — the form schema — and generate validation (Zod) from it on both client and server.`,
  technologies: ["Next.js (App Router)", "React", "TypeScript", "dnd-kit", "Zustand", "Zod", "PostgreSQL (JSONB)", "Vitest", "React Testing Library", "Playwright"],
  courses: ["react", "nextjs", "typescript", "html", "css", "postgresql", "javascript"],
  objectives: [
    "Design a versioned, serialisable JSON schema for dynamic forms",
    "Implement accessible drag-and-drop reordering with keyboard support",
    "Manage complex editor state with a store, undo/redo and autosave",
    "Generate runtime validation from data (schema → Zod) and share it between client and server",
    "Evaluate conditional visibility rules safely without `eval`",
    "Store flexible documents in PostgreSQL JSONB and query them for analytics",
  ],
  features: [
    "Field palette: short text, long text, email, number, single select, multi select, checkbox, date, rating (1–5)",
    "Drag fields from the palette to the canvas and reorder them by drag or keyboard",
    "Field inspector: label, help text, placeholder, required, min/max, regex pattern, options",
    "Conditional logic: show/hide a field based on another field's answer (equals, not equals, contains, greater than)",
    "Live preview side by side with the editor; undo/redo (Ctrl+Z / Ctrl+Shift+Z)",
    "Autosave drafts; publish creates an immutable version with a public URL",
    "Public form renderer with accessible errors, multi-page support and a thank-you screen",
    "Responses table, per-field summaries (counts, averages, charts) and CSV export",
  ],
  steps: [
    {
      title: "Design the form schema",
      detail: `Everything depends on this type, so design it first and write it in \`lib/schema.ts\`:

\`\`\`ts
type FieldType = "text" | "textarea" | "email" | "number" | "select" | "multiselect" | "checkbox" | "date" | "rating";
interface Field {
  id: string;            // stable, never reuse (answers are keyed by it)
  type: FieldType;
  label: string;
  helpText?: string;
  required: boolean;
  validation?: { min?: number; max?: number; pattern?: string };
  options?: { id: string; label: string }[];
  visibleIf?: Condition;
}
interface Condition { fieldId: string; op: "eq" | "neq" | "contains" | "gt" | "lt"; value: string | number | boolean }
interface FormSchema { version: 1; title: string; pages: { id: string; fields: Field[] }[] }
\`\`\`

Include a \`version\` number so you can migrate old schemas later. Answers are stored keyed by **field id**, never by label or position — labels change, ids do not.`,
    },
    {
      title: "Build the editor store with undo/redo",
      detail: `Use Zustand (or \`useReducer\`) with pure actions: \`addField\`, \`moveField\`, \`updateField\`, \`removeField\`, \`addPage\`. For undo/redo keep \`past\`, \`present\`, \`future\` arrays of schemas; because updates are immutable, snapshots are cheap.

\`\`\`ts
commit(next) {
  set((s) => ({ past: [...s.past, s.present].slice(-100), present: next, future: [] }));
}
\`\`\`

Coalesce rapid typing in the inspector into one undo step (e.g. commit on blur or after 500 ms of inactivity), otherwise every keystroke is an undo entry.`,
    },
    {
      title: "Implement drag-and-drop with dnd-kit",
      detail: `Use \`@dnd-kit/core\` + \`@dnd-kit/sortable\`. The palette items are draggable sources; the canvas is a \`SortableContext\` of field ids. In \`onDragEnd\`, distinguish "new field from palette" from "reorder existing field".

Enable the \`KeyboardSensor\` with \`sortableKeyboardCoordinates\` so keyboard users can pick up a field with Space, move with arrows and drop with Space, and provide screen-reader announcements.

> [!WARNING]
> Do not use array indexes as React keys or dnd ids. Reordering would then re-mount inputs and scramble focus and state.`,
    },
    {
      title: "Build the inspector and conditional logic editor",
      detail: `The inspector edits the selected field. Show only the options that make sense for the type (min/max for number, options list for select, pattern for text).

The condition editor offers fields that appear **earlier** in the form only — this prevents cycles (A depends on B depends on A). Evaluate conditions with a small pure function:

\`\`\`ts
export function isVisible(field: Field, answers: Record<string, unknown>): boolean {
  const c = field.visibleIf;
  if (!c) return true;
  const v = answers[c.fieldId];
  switch (c.op) {
    case "eq": return v === c.value;
    case "neq": return v !== c.value;
    case "contains": return Array.isArray(v) ? v.includes(c.value) : String(v ?? "").includes(String(c.value));
    case "gt": return Number(v) > Number(c.value);
    case "lt": return Number(v) < Number(c.value);
  }
}
\`\`\``,
    },
    {
      title: "Generate Zod validation from the schema",
      detail: `Write \`buildValidator(schema, answers)\` that returns a Zod object containing only **visible** fields. Hidden fields are not required, and their values are dropped on submit.

\`\`\`ts
function fieldToZod(f: Field) {
  let s: z.ZodTypeAny;
  switch (f.type) {
    case "email": s = z.string().email(); break;
    case "number": s = z.coerce.number().min(f.validation?.min ?? -Infinity).max(f.validation?.max ?? Infinity); break;
    case "multiselect": s = z.array(z.string()); break;
    default: s = z.string();
  }
  return f.required ? s : s.optional();
}
\`\`\`

Use the **same function** in the browser (instant feedback) and in the submission route handler (trust boundary).`,
    },
    {
      title: "Build the public renderer",
      detail: `Render fields with proper semantics: \`<label for>\`, \`<fieldset>\`/\`<legend>\` for radio and checkbox groups, \`aria-describedby\` linking help text and errors, \`aria-invalid\` on errors, and move focus to the first invalid field on submit. Support multiple pages with a progress bar and validate per page before moving on.

The renderer must work from the **published version** of the schema, so editing a draft never breaks a live form.`,
    },
    {
      title: "Persistence: drafts, versions and responses",
      detail: `Tables: \`forms\` (\`id\`, \`owner_id\`, \`draft jsonb\`, \`published_version_id\`), \`form_versions\` (\`id\`, \`form_id\`, \`version\`, \`schema jsonb\`, \`published_at\`), \`responses\` (\`id\`, \`form_version_id\`, \`answers jsonb\`, \`submitted_at\`).

Autosave the draft with a debounced Server Action (1 s). Publishing copies the draft into a new immutable \`form_versions\` row. Add a GIN index on \`answers\` if you plan to filter by answer values.`,
    },
    {
      title: "Results, analytics and CSV export",
      detail: `For each field compute a summary by type: counts per option for selects, average and distribution for rating/number, latest 20 answers for text. Do it in SQL where possible:

\`\`\`sql
SELECT answers->>$2 AS option, count(*)
FROM responses WHERE form_version_id = $1
GROUP BY 1 ORDER BY 2 DESC;
\`\`\`

CSV export: one column per field id (header = label), escape quotes and commas correctly, and stream the response for large forms. Watch out for CSV injection — prefix cells starting with \`=\`, \`+\`, \`-\`, \`@\` with a single quote.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
form-builder/
├── src/
│   ├── app/
│   │   ├── forms/[id]/edit/page.tsx      # builder
│   │   ├── forms/[id]/results/page.tsx
│   │   ├── f/[publicId]/page.tsx         # public renderer
│   │   └── api/forms/[id]/responses/route.ts
│   ├── components/builder/               # Palette, Canvas, Inspector, ConditionEditor
│   ├── components/renderer/              # FormRenderer, FieldInput
│   └── lib/
│       ├── schema.ts        # types + migrations
│       ├── store.ts         # Zustand editor store, undo/redo
│       ├── conditions.ts    # isVisible
│       ├── validation.ts    # schema → Zod
│       └── csv.ts
└── tests/
\`\`\`

### Commands

\`\`\`bash
npx create-next-app@latest form-builder --ts --app
npm install @dnd-kit/core @dnd-kit/sortable zustand zod pg nanoid
npm install -D vitest @testing-library/react @testing-library/user-event jsdom @playwright/test
docker run -d --name forms-db -e POSTGRES_PASSWORD=dev -p 5432:5432 postgres:16
\`\`\`

### Libraries

- **dnd-kit** — modern, accessible drag-and-drop with keyboard sensors.
- **Zustand** — minimal store; easy to implement undo/redo outside React.
- **Zod** — validators generated at runtime from the schema.
- **nanoid** — short, URL-safe ids for fields and public form links.`,
  acceptanceCriteria: [
    "Fields can be added, reordered and removed with both mouse and keyboard",
    "Undo/redo restores the exact previous schema for at least 50 steps",
    "A field with `visibleIf` appears and disappears live in the preview as answers change",
    "Hidden required fields do not block submission and their values are not stored",
    "The server rejects a submission that bypasses client validation (tested with a raw HTTP request)",
    "Editing a draft does not change the currently published form until it is re-published",
    "Results show option counts for selects and averages for ratings; CSV export opens correctly in a spreadsheet",
    "The public form passes an axe accessibility scan with no critical violations",
  ],
  testing: [
    "Unit tests for `isVisible`, `buildValidator`, schema migrations and CSV escaping",
    "Unit tests for the editor store: add/move/remove, undo/redo, coalesced edits",
    "Component tests (React Testing Library) for the renderer: required errors, focus on first error, multi-page navigation",
    "Integration tests for the submission route: valid, invalid, hidden-field and unknown-field payloads",
    "Playwright e2e: build a form with conditional logic, publish, submit as a respondent, verify results",
    "Automated accessibility check with `@axe-core/playwright` on the public form",
  ],
  architecture: `\`\`\`text
           ┌──────────── Builder (client) ────────────┐
           │ Palette ─drag─▶ Canvas ◀─select─ Inspector │
           │        Zustand store (past/present/future) │
           └───────────────┬─────────────────────────────┘
                           │ debounced autosave (Server Action)
                           ▼
 PostgreSQL: forms.draft (jsonb) ──publish──▶ form_versions.schema (immutable)
                                                   │
                       public /f/:id  ◀────────────┘
                       FormRenderer + buildValidator(schema)
                           │ POST answers
                           ▼
           route handler: buildValidator again ─▶ responses.answers (jsonb)
                                                   │
                                     results page: SQL aggregates, CSV
\`\`\`

| Module | Pure? | Used by |
|---|---|---|
| \`schema.ts\` | yes | everything |
| \`conditions.ts\` | yes | preview, renderer, server |
| \`validation.ts\` | yes | renderer, server |
| \`store.ts\` | no (state) | builder only |`,
  challenges: [
    "Add calculated fields (e.g. total = quantity × price) with a safe expression parser",
    "Support file-upload fields stored in a local MinIO bucket via pre-signed URLs",
    "Real-time collaborative editing of a form using Yjs (CRDT)",
    "Add branching logic: jump to a different page based on an answer",
    "Export and import forms as JSON with schema-version migration",
  ],
  estimatedHours: 40,
};

export default formBuilder;
