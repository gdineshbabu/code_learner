export type LogLevel = "log" | "info" | "warn" | "error" | "debug";

export interface LogEntry {
  level: LogLevel;
  text: string;
  /** Milliseconds since the run started. */
  t: number;
}

export interface ExecError {
  name: string;
  message: string;
  line?: number;
}

export interface TestSpec {
  description: string;
  call?: string;
  expected: unknown;
  orderMatters?: boolean;
  hidden?: boolean;
}

export interface TestResult {
  description: string;
  passed: boolean;
  expected: string;
  actual: string;
  error?: string;
  hidden?: boolean;
}

export interface RunResult {
  logs: LogEntry[];
  error?: ExecError;
  tests?: TestResult[];
  durationMs: number;
  timedOut?: boolean;
  truncated?: boolean;
  /** SQL only: tabular result of the last statement that returned rows. */
  table?: { columns: string[]; rows: unknown[][]; rowCount: number; command?: string };
  /** SQL only: summary of each executed statement. */
  statements?: { command: string; rowCount: number }[];
}

export interface RunRequest {
  language: "javascript" | "typescript" | "sql";
  code: string;
  tests?: TestSpec[];
  timeoutMs?: number;
}
