import type { Project } from "@/types/content";

const adminDashboard: Project = {
  slug: "admin-dashboard",
  title: "Admin Dashboard",
  difficulty: "medium",
  tier: "intermediate",
  summary:
    "Build a responsive React admin dashboard with KPI cards, charts, a server-paginated data table with sorting/filtering, CRUD forms and role-aware navigation, against a mock REST API.",
  description: `Admin dashboards are where most frontend developers spend their working lives: data tables, filters, forms, charts and permissions. In this project you build one for a fictional SaaS — **users, orders and products** — with a layout of sidebar + top bar + content, KPI cards and charts on the overview page, and full CRUD screens.

The backend is a **mock REST API** you run locally (MSW in the browser or \`json-server\`), seeded with a few thousand realistic records from \`@faker-js/faker\`. That is enough data to make you deal with real problems: **server-side pagination**, debounced filtering, **caching and invalidation** with TanStack Query, optimistic updates and slow/failed requests.

> [!TIP]
> Treat the mock API like a real one: add artificial latency (300–800 ms) and a 5% random failure rate in development. Your loading and error states will only be good if you see them constantly.`,
  technologies: ["React", "TypeScript", "Vite", "React Router", "TanStack Query", "TanStack Table", "React Hook Form", "Zod", "Recharts", "MSW", "Vitest", "Playwright"],
  courses: ["react", "typescript", "css", "rest-apis", "javascript"],
  objectives: [
    "Structure a medium-sized React app by feature with a shared layout and routing",
    "Fetch, cache, paginate and invalidate server data with TanStack Query",
    "Build a reusable, accessible data table with server-side sorting, filtering and pagination",
    "Build validated create/edit forms with React Hook Form + Zod",
    "Visualise metrics with charts and responsive CSS Grid layouts",
    "Implement role-based UI (admin vs viewer) and mock the backend with MSW",
  ],
  features: [
    "App shell: collapsible sidebar, top bar with search and user menu, breadcrumbs, dark mode",
    "Overview page: 4 KPI cards (revenue, orders, new users, conversion) with change vs previous period",
    "Charts: revenue over time (line), orders by status (bar), date range selector (7/30/90 days)",
    "Users and Orders tables: server-side pagination, column sorting, text search and status filters — synced to the URL",
    "Create / edit / delete users with validated forms, confirmation dialogs and toast notifications",
    "Optimistic status change on orders with rollback on failure",
    "Role-based UI: `viewer` cannot see edit/delete actions or the Settings page",
    "Export the current filtered table view to CSV",
  ],
  steps: [
    {
      title: "Scaffold the app and the mock API",
      detail: `\`\`\`bash
npm create vite@latest admin -- --template react-ts && cd admin
npm install react-router-dom @tanstack/react-query @tanstack/react-table react-hook-form zod @hookform/resolvers recharts
npm install -D msw @faker-js/faker vitest @testing-library/react jsdom @playwright/test
npx msw init public/
\`\`\`

Create \`src/mocks/db.ts\` that generates 2,000 users and 10,000 orders with a **fixed faker seed** (\`faker.seed(42)\`) so data is the same every run — essential for tests. Then define handlers that implement a real-looking API:

\`\`\`ts
http.get("/api/users", async ({ request }) => {
  await delay(400);
  const url = new URL(request.url);
  const page = Number(url.searchParams.get("page") ?? 1);
  const pageSize = Number(url.searchParams.get("pageSize") ?? 20);
  const result = queryUsers(db.users, { page, pageSize, q: url.searchParams.get("q"), sort: url.searchParams.get("sort") });
  return HttpResponse.json({ data: result.items, meta: { page, pageSize, total: result.total } });
});
\`\`\``,
    },
    {
      title: "Build the layout and routing",
      detail: `Use nested routes with a layout route rendering the shell and an \`<Outlet />\`.

\`\`\`text
/                → Overview
/users           → UsersTable
/users/:id       → UserDetail (edit form)
/orders          → OrdersTable
/settings        → Settings (admin only)
\`\`\`

Layout with CSS Grid: \`grid-template-columns: auto 1fr; grid-template-rows: 56px 1fr;\`. The sidebar collapses to icons below 1024px and becomes an off-canvas drawer below 768px. Store the collapsed state and theme in localStorage. Use \`NavLink\` for active styles and lazy-load each page with \`React.lazy\`.`,
    },
    {
      title: "Set up the API client and query layer",
      detail: `Write one typed \`apiFetch\` that throws an \`ApiError\` with status on non-2xx. Wrap every endpoint in a hook with a **query key factory**, so invalidation is precise:

\`\`\`ts
export const userKeys = {
  all: ["users"] as const,
  list: (params: UserListParams) => [...userKeys.all, "list", params] as const,
  detail: (id: string) => [...userKeys.all, "detail", id] as const,
};

export function useUsers(params: UserListParams) {
  return useQuery({ queryKey: userKeys.list(params), queryFn: () => api.users.list(params), placeholderData: keepPreviousData });
}
\`\`\`

\`keepPreviousData\` keeps the old page visible while the next loads, so the table does not flash empty on every page change.`,
    },
    {
      title: "Build a reusable server-side data table",
      detail: `Use TanStack Table in **manual** mode — the server sorts and paginates, the table only renders.

\`\`\`ts
const table = useReactTable({
  data: query.data?.data ?? [], columns,
  manualPagination: true, manualSorting: true, manualFiltering: true,
  rowCount: query.data?.meta.total ?? 0,
  state: { pagination, sorting },
  onPaginationChange: setPagination, onSortingChange: setSorting,
  getCoreRowModel: getCoreRowModel(),
});
\`\`\`

Keep \`page\`, \`pageSize\`, \`sort\`, \`q\` and \`status\` in the **URL search params** (\`useSearchParams\`), so filters survive reload and can be shared. Debounce the search box by 300 ms. Accessibility: a real \`<table>\`, \`<th scope="col">\` with \`aria-sort\`, and sortable headers as \`<button>\`s.`,
    },
    {
      title: "Build forms and mutations",
      detail: `One \`UserForm\` component serves both create and edit, using React Hook Form with a Zod resolver. On submit, call a \`useMutation\` and on success invalidate \`userKeys.all\` and show a toast.

For the order status dropdown, use an **optimistic update**:

\`\`\`ts
useMutation({
  mutationFn: api.orders.updateStatus,
  onMutate: async (vars) => {
    await qc.cancelQueries({ queryKey: orderKeys.all });
    const previous = qc.getQueriesData({ queryKey: orderKeys.all });
    qc.setQueriesData({ queryKey: orderKeys.all }, (old) => patchOrderInPage(old, vars));
    return { previous };
  },
  onError: (_e, _v, ctx) => ctx?.previous.forEach(([key, data]) => qc.setQueryData(key, data)),
  onSettled: () => qc.invalidateQueries({ queryKey: orderKeys.all }),
});
\`\`\`

Map server validation errors (HTTP 422 with field errors) back onto the form with \`setError\`.`,
    },
    {
      title: "Build the overview page with KPIs and charts",
      detail: `Add a \`GET /api/stats?from&to\` handler that aggregates orders into daily revenue, counts by status, and KPIs for the current and previous period. The KPI card shows the value plus a percentage change with an up/down indicator (do not rely on colour alone — include an arrow and text).

Use Recharts' \`ResponsiveContainer\` with \`LineChart\` and \`BarChart\`. Format axis ticks with \`Intl.NumberFormat\` / \`Intl.DateTimeFormat\`. Each chart gets its own loading skeleton and error state so one failing widget does not blank the page.`,
    },
    {
      title: "Add role-based UI and CSV export",
      detail: `Add a fake "current user" with a role switcher in the user menu (dev only). A \`<Can permission="users:write">\` component and a \`useCan()\` hook hide actions; a route guard redirects viewers away from \`/settings\`.

\`\`\`ts
const PERMISSIONS = { admin: ["users:read", "users:write", "orders:write", "settings"], viewer: ["users:read"] } as const;
\`\`\`

CSV export: fetch all rows for the current filters (\`pageSize=all\` endpoint), escape values containing commas/quotes/newlines (wrap in quotes, double inner quotes), create a \`Blob\` and download it via a temporary \`<a download>\`.`,
    },
    {
      title: "Test the critical flows",
      detail: `Reuse the MSW handlers in tests (\`msw/node\` \`setupServer\`) so component tests hit the same mock API as the browser. Use \`server.use(...)\` to override a handler with a 500 error for error-state tests. Then add Playwright tests for the main journeys.`,
    },
  ],
  starter: `### Folder structure

\`\`\`text
admin/
├── src/
│   ├── app/            # router, providers (QueryClient, theme), layout shell
│   ├── features/
│   │   ├── overview/   # KpiCard, RevenueChart, useStats
│   │   ├── users/      # UsersPage, UserForm, api.ts, keys.ts, hooks.ts
│   │   └── orders/
│   ├── components/     # DataTable, ConfirmDialog, Toast, Can
│   ├── lib/            # apiFetch, csv, format, permissions
│   └── mocks/          # db.ts (faker seed), handlers.ts, browser.ts, node.ts
└── e2e/
\`\`\`

### Commands

\`\`\`bash
npm create vite@latest admin -- --template react-ts
npm install react-router-dom @tanstack/react-query @tanstack/react-table react-hook-form zod @hookform/resolvers recharts
npm install -D msw @faker-js/faker vitest @testing-library/react @testing-library/user-event jsdom @playwright/test
npx msw init public/
npm run dev
\`\`\`

### Libraries

- **TanStack Query** — caching, background refetch, pagination and mutations; replaces hand-written \`useEffect\` fetching.
- **TanStack Table** — headless table logic; you own the markup and styles.
- **React Hook Form + Zod** — performant forms with schema validation shared with the API types.
- **MSW** — intercepts \`fetch\` at the network level, so the same mocks work in the browser and in tests.
- **Recharts** — declarative React charts.`,
  acceptanceCriteria: [
    "Table pagination, sorting and filtering are performed by the API (only 20 rows are fetched per page) and reflected in the URL",
    "Changing pages keeps the previous rows visible with a loading indicator instead of an empty table",
    "Creating or editing a user immediately updates every list and detail view that shows that user",
    "An order status change appears instantly and reverts with an error toast when the API fails",
    "Every data widget has distinct loading, empty and error states; an error in one chart does not break the page",
    "A `viewer` sees no edit/delete buttons and is redirected from /settings",
    "The layout is usable at 375px, 768px and 1440px widths",
    "CSV export of a filtered view contains exactly the filtered rows and opens correctly in a spreadsheet app",
  ],
  testing: [
    "Unit: `queryUsers` mock-API logic, CSV escaping, permission helpers, number/date formatters",
    "Component (RTL + MSW): DataTable sorting click → request with `sort` param; empty and error states via `server.use` overrides",
    "Component: UserForm validation messages and mapping of 422 field errors",
    "E2E (Playwright): filter users → edit one → toast → updated row; switch to viewer → actions hidden",
  ],
  architecture: `Feature-based React app; all server state goes through TanStack Query; the API is mocked at the network boundary.

\`\`\`text
 URL (search params) ─┐
                      ▼
 Page component ──▶ useUsers(params) ──▶ QueryClient cache ──▶ apiFetch ──▶ /api/*
      │                                         ▲                             │
      ▼                                         │ invalidate / optimistic     ▼
 DataTable / Charts / Forms ──useMutation───────┘                  MSW handlers ──▶ mocks/db.ts
                                                                   (latency, errors)  (faker seed 42)
\`\`\`

| Layer | Examples |
|---|---|
| Routes / pages | \`UsersPage\`, \`OverviewPage\` — compose features, read URL params |
| Feature hooks | \`useUsers\`, \`useUpdateOrderStatus\` — query keys, cache logic |
| Shared components | \`DataTable\`, \`KpiCard\`, \`ConfirmDialog\`, \`Can\` |
| lib | \`apiFetch\`, \`toCsv\`, \`permissions\` |

API contract: list endpoints return \`{ data: T[], meta: { page, pageSize, total } }\`; errors return \`{ error: { code, message, fields? } }\`.`,
  challenges: [
    "Replace MSW with your real `rest-api-app` backend without changing any component code",
    "Add column visibility, resizing and saved views (persisted per user)",
    "Virtualise a 10,000-row client-side table with TanStack Virtual and measure the difference",
    "Add a global command palette (Ctrl/Cmd+K) to search users and navigate",
    "Add an audit log page that records who changed what, with a diff view",
  ],
  estimatedHours: 30,
};

export default adminDashboard;
