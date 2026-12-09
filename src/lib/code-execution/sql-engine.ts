import type { PGlite } from "@electric-sql/pglite";
import { rowsEqual } from "./deep-equal";
import { formatValue } from "./format";
import { SQL_SEED } from "./sql-seed";
import type { RunResult, TestSpec } from "./types";

const MAX_ROWS = 500;

/**
 * Execute learner SQL against a freshly seeded database.
 * Shared by the browser SQL worker and the Node content validator.
 */
export async function executeSql(db: PGlite, sql: string, tests: TestSpec[] = []): Promise<RunResult> {
  const start = Date.now();
  await db.exec(SQL_SEED);

  try {
    const results = await db.exec(sql);
    const statements = results.map((r) => ({ command: r.command ?? "", rowCount: r.rowCount ?? r.affectedRows ?? r.rows.length }));
    const lastWithRows = [...results].reverse().find((r) => r.fields.length > 0);
    const table = lastWithRows
      ? {
          columns: lastWithRows.fields.map((f) => f.name),
          rows: lastWithRows.rows.slice(0, MAX_ROWS).map((row) => lastWithRows.fields.map((f) => (row as Record<string, unknown>)[f.name])),
          rowCount: lastWithRows.rows.length,
          command: lastWithRows.command,
        }
      : undefined;

    const actualRows = (lastWithRows?.rows ?? []) as Record<string, unknown>[];
    const testResults = tests.map((t) => {
      const expected = Array.isArray(t.expected) ? (t.expected as Record<string, unknown>[]) : [];
      const passed = rowsEqual(actualRows, expected, Boolean(t.orderMatters));
      return {
        description: t.description,
        passed,
        expected: summariseRows(expected),
        actual: summariseRows(actualRows),
        hidden: t.hidden,
      };
    });

    return { logs: [], table, statements, tests: tests.length ? testResults : undefined, durationMs: Date.now() - start };
  } catch (err) {
    const e = err as Error & { position?: string };
    return {
      logs: [],
      error: { name: "SQL Error", message: e.message },
      tests: tests.length ? tests.map((t) => ({ description: t.description, passed: false, expected: "", actual: "—", error: e.message, hidden: t.hidden })) : undefined,
      durationMs: Date.now() - start,
    };
  }
}

function summariseRows(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "(0 rows)";
  const shown = rows.slice(0, 5).map((r) => formatValue(r)).join("\n");
  return rows.length > 5 ? `${shown}\n… ${rows.length - 5} more rows (${rows.length} total)` : `${shown}\n(${rows.length} row${rows.length === 1 ? "" : "s"})`;
}
