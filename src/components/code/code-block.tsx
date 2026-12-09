import { highlight, LANGUAGE_LABELS } from "@/lib/highlight";
import type { CodeLanguage } from "@/types/content";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

interface CodeBlockProps {
  code: string;
  language: CodeLanguage;
  filename?: string;
  className?: string;
  showLineNumbers?: boolean;
  /** Extra header actions (e.g. save-to-bookmarks). */
  actions?: React.ReactNode;
}

/** Static, syntax-highlighted code block. Renders on the server or client. */
export function CodeBlock({ code, language, filename, className, showLineNumbers, actions }: CodeBlockProps) {
  const lines = highlight(code, language);
  const numbered = showLineNumbers ?? lines.length > 4;
  return (
    <div className={cn("group/code not-prose overflow-hidden rounded-lg border border-code-line bg-code", className)}>
      <div className="flex items-center justify-between gap-2 border-b border-code-line px-3 py-1.5">
        <span className="truncate font-mono text-[11px] text-[#8c97ab]">{filename ?? LANGUAGE_LABELS[language]}</span>
        <div className="flex items-center gap-1">
          {actions}
          <CopyButton text={code} />
        </div>
      </div>
      <pre className="code-surface overflow-x-auto py-3 font-mono text-[13px] leading-[1.65]">
        <code className="grid min-w-max">
          {lines.map((line, i) => (
            <span key={i} className="flex px-4">
              {numbered && (
                <span aria-hidden className="mr-4 inline-block w-6 shrink-0 select-none text-right text-[#4f5a70]">
                  {i + 1}
                </span>
              )}
              <span>
                {line.length === 0 ? " " : line.map((t, j) => (t.cls ? <span key={j} className={t.cls}>{t.text}</span> : t.text))}
              </span>
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
