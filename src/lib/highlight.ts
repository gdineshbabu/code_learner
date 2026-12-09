import { classHighlighter, highlightCode } from "@lezer/highlight";
import type { Parser } from "@lezer/common";
import { javascriptLanguage } from "@codemirror/lang-javascript";
import { cssLanguage } from "@codemirror/lang-css";
import { htmlLanguage } from "@codemirror/lang-html";
import { pythonLanguage } from "@codemirror/lang-python";
import { PostgreSQL } from "@codemirror/lang-sql";
import { StreamLanguage } from "@codemirror/language";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import { yaml } from "@codemirror/legacy-modes/mode/yaml";
import { dockerFile } from "@codemirror/legacy-modes/mode/dockerfile";
import type { CodeLanguage } from "@/types/content";

export interface Token {
  text: string;
  cls: string;
}
export type HighlightedLine = Token[];

const parserCache = new Map<string, Parser | null>();

function getParser(language: CodeLanguage): Parser | null {
  if (parserCache.has(language)) return parserCache.get(language) ?? null;
  let parser: Parser | null = null;
  switch (language) {
    case "javascript":
    case "json":
      parser = javascriptLanguage.parser;
      break;
    case "jsx":
      parser = javascriptLanguage.parser.configure({ dialect: "jsx" });
      break;
    case "typescript":
    case "graphql":
      parser = javascriptLanguage.parser.configure({ dialect: "ts" });
      break;
    case "tsx":
      parser = javascriptLanguage.parser.configure({ dialect: "ts jsx" });
      break;
    case "css":
      parser = cssLanguage.parser;
      break;
    case "html":
      parser = htmlLanguage.parser;
      break;
    case "python":
      parser = pythonLanguage.parser;
      break;
    case "sql":
      parser = PostgreSQL.language.parser;
      break;
    case "bash":
      parser = StreamLanguage.define(shell).parser;
      break;
    case "yaml":
      parser = StreamLanguage.define(yaml).parser;
      break;
    case "dockerfile":
      parser = StreamLanguage.define(dockerFile).parser;
      break;
    default:
      parser = null;
  }
  parserCache.set(language, parser);
  return parser;
}

/**
 * Highlight code into lines of class-tagged tokens. Works on the server and
 * the client; classes map to `.tok-*` rules in globals.css.
 */
export function highlight(code: string, language: CodeLanguage): HighlightedLine[] {
  const source = code.replace(/\s+$/, "");
  const parser = getParser(language);
  if (!parser) {
    return source.split("\n").map((line) => [{ text: line, cls: "" }]);
  }
  const lines: HighlightedLine[] = [[]];
  try {
    const tree = parser.parse(source);
    highlightCode(
      source,
      tree,
      classHighlighter,
      (text, classes) => {
        lines[lines.length - 1].push({ text, cls: classes });
      },
      () => {
        lines.push([]);
      },
    );
    return lines;
  } catch {
    return source.split("\n").map((line) => [{ text: line, cls: "" }]);
  }
}

export const LANGUAGE_LABELS: Record<CodeLanguage, string> = {
  javascript: "JavaScript",
  typescript: "TypeScript",
  jsx: "JSX",
  tsx: "TSX",
  json: "JSON",
  html: "HTML",
  css: "CSS",
  sql: "SQL",
  python: "Python",
  bash: "Shell",
  yaml: "YAML",
  dockerfile: "Dockerfile",
  graphql: "GraphQL",
  text: "Text",
};
