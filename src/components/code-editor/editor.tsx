"use client";

import { useMemo } from "react";
import CodeMirror, { EditorView, keymap, type Extension } from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { sql, PostgreSQL } from "@codemirror/lang-sql";
import { python } from "@codemirror/lang-python";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { StreamLanguage, syntaxHighlighting } from "@codemirror/language";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import { yaml } from "@codemirror/legacy-modes/mode/yaml";
import { dockerFile } from "@codemirror/legacy-modes/mode/dockerfile";
import { classHighlighter } from "@lezer/highlight";
import type { CodeLanguage } from "@/types/content";

/**
 * CodeMirror 6 editor themed to match static code blocks (same tok-* classes).
 * Loaded lazily (see ./lazy-editor.tsx) so pages without editors stay light.
 */

function languageExtension(language: CodeLanguage): Extension {
  switch (language) {
    case "javascript":
    case "json":
      return javascript();
    case "jsx":
      return javascript({ jsx: true });
    case "typescript":
    case "graphql":
      return javascript({ typescript: true });
    case "tsx":
      return javascript({ typescript: true, jsx: true });
    case "sql":
      return sql({ dialect: PostgreSQL });
    case "python":
      return python();
    case "html":
      return html();
    case "css":
      return css();
    case "bash":
      return StreamLanguage.define(shell);
    case "yaml":
      return StreamLanguage.define(yaml);
    case "dockerfile":
      return StreamLanguage.define(dockerFile);
    default:
      return [];
  }
}

const baseTheme = EditorView.theme(
  {
    "&": { backgroundColor: "var(--code-bg)", color: "var(--code-text)", height: "100%" },
    ".cm-content": { fontFamily: "var(--font-mono)", padding: "10px 0", caretColor: "#c8d3f5" },
    ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.65" },
    ".cm-gutters": { backgroundColor: "var(--code-bg)", color: "#4f5a70", border: "none" },
    ".cm-activeLine": { backgroundColor: "rgba(255,255,255,0.035)" },
    ".cm-activeLineGutter": { backgroundColor: "transparent", color: "#8c97ab" },
    "&.cm-focused .cm-cursor": { borderLeftColor: "#c8d3f5" },
    "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: "rgba(131,148,230,0.28) !important" },
    ".cm-matchingBracket": { backgroundColor: "rgba(131,148,230,0.25)", outline: "none" },
    "&.cm-focused": { outline: "none" },
    ".cm-tooltip": { backgroundColor: "#1c2230", border: "1px solid #2a3245", color: "#d7dce6" },
    ".cm-tooltip-autocomplete ul li[aria-selected]": { backgroundColor: "#2f3a5c" },
  },
  { dark: true },
);

export interface CodeEditorProps {
  value: string;
  onChange?: (value: string) => void;
  language: CodeLanguage;
  readOnly?: boolean;
  fontSize?: number;
  minHeight?: string;
  maxHeight?: string;
  onRun?: () => void;
  ariaLabel?: string;
}

export default function CodeEditor({ value, onChange, language, readOnly, fontSize = 14, minHeight = "120px", maxHeight = "520px", onRun, ariaLabel }: CodeEditorProps) {
  const extensions = useMemo<Extension[]>(() => {
    const ext: Extension[] = [
      languageExtension(language),
      syntaxHighlighting(classHighlighter),
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ "aria-label": ariaLabel ?? "Code editor" }),
      EditorView.theme({ "&": { fontSize: `${fontSize}px` } }),
    ];
    if (onRun) {
      ext.push(
        keymap.of([
          { key: "Mod-Enter", run: () => (onRun(), true), preventDefault: true },
          { key: "Shift-Enter", run: () => (onRun(), true), preventDefault: true },
        ]),
      );
    }
    return ext;
  }, [language, fontSize, onRun, ariaLabel]);

  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      theme={baseTheme}
      extensions={extensions}
      readOnly={readOnly}
      editable={!readOnly}
      minHeight={minHeight}
      maxHeight={maxHeight}
      basicSetup={{ foldGutter: false, highlightActiveLine: !readOnly, autocompletion: true, tabSize: 2, highlightSelectionMatches: true }}
      className="code-surface text-[13px]"
    />
  );
}
