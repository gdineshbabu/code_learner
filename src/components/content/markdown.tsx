import { Fragment, type ReactNode } from "react";
import { AlertTriangle, Info, Lightbulb, StickyNote } from "lucide-react";
import { CodeBlock } from "@/components/code/code-block";
import type { CodeLanguage } from "@/types/content";
import { cn } from "@/lib/utils";

/**
 * Minimal, dependency-free Markdown renderer for course content.
 * Supported: h3/h4, paragraphs, lists, fenced code, callouts, tables, and
 * inline code / bold / italic / links. Anything else is rendered as text.
 */

type Block =
  | { type: "heading"; level: 3 | 4; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "code"; language: CodeLanguage; code: string; filename?: string }
  | { type: "callout"; kind: CalloutKind; text: string }
  | { type: "table"; header: string[]; rows: string[][] };

type CalloutKind = "note" | "tip" | "warning" | "info";

const LANG_ALIASES: Record<string, CodeLanguage> = {
  js: "javascript",
  javascript: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  ts: "typescript",
  typescript: "typescript",
  jsx: "jsx",
  tsx: "tsx",
  json: "json",
  html: "html",
  xml: "html",
  css: "css",
  sql: "sql",
  psql: "sql",
  py: "python",
  python: "python",
  bash: "bash",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  console: "bash",
  yaml: "yaml",
  yml: "yaml",
  dockerfile: "dockerfile",
  docker: "dockerfile",
  graphql: "graphql",
  gql: "graphql",
};

function toLanguage(raw: string): CodeLanguage {
  return LANG_ALIASES[raw.trim().toLowerCase()] ?? "text";
}

const isTableRow = (line: string) => /^\s*\|.*\|\s*$/.test(line);
const splitRow = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, "|"));

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    // Fenced code
    const fence = line.match(/^\s*```\s*([\w+-]*)\s*(?:title=["']?([^"']+)["']?)?\s*$/);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        body.push(lines[i]);
        i++;
      }
      i++; // closing fence
      blocks.push({ type: "code", language: toLanguage(fence[1] || "text"), code: body.join("\n"), filename: fence[2] });
      continue;
    }

    // Headings (#, ## are demoted to h3 to keep hierarchy inside lessons)
    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      blocks.push({ type: "heading", level: heading[1].length >= 4 ? 4 : 3, text: heading[2] });
      i++;
      continue;
    }

    // Callouts / blockquotes
    if (/^\s*>/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        body.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      let kind: CalloutKind = "note";
      const marker = body[0]?.match(/^\[!(NOTE|TIP|WARNING|INFO|IMPORTANT|CAUTION)\]\s*/i);
      if (marker) {
        const m = marker[1].toUpperCase();
        kind = m === "TIP" ? "tip" : m === "WARNING" || m === "CAUTION" ? "warning" : m === "INFO" ? "info" : "note";
        body[0] = body[0].slice(marker[0].length);
      }
      blocks.push({ type: "callout", kind, text: body.join("\n").trim() });
      continue;
    }

    // Tables
    if (isTableRow(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const header = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && isTableRow(lines[i])) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      blocks.push({ type: "table", header, rows });
      continue;
    }

    // Lists
    const listMatch = line.match(/^\s*([-*]|\d+[.)])\s+/);
    if (listMatch) {
      const ordered = /\d/.test(listMatch[1]);
      const items: string[] = [];
      while (i < lines.length) {
        const current = lines[i];
        const item = current.match(/^\s*([-*]|\d+[.)])\s+(.*)$/);
        if (item && /\d/.test(item[1]) === ordered) {
          items.push(item[2]);
          i++;
        } else if (current.trim() && /^\s{2,}\S/.test(current) && items.length) {
          // continuation line of the previous item
          items[items.length - 1] += " " + current.trim();
          i++;
        } else {
          break;
        }
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }

    // Paragraph: consume until blank line or another block start
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*```/.test(lines[i]) &&
      !/^#{1,4}\s/.test(lines[i]) &&
      !/^\s*>/.test(lines[i]) &&
      !/^\s*([-*]|\d+[.)])\s+/.test(lines[i]) &&
      !(isTableRow(lines[i]) && para.length === 0)
    ) {
      para.push(lines[i].trim());
      i++;
    }
    if (para.length === 0) {
      // Defensive: unknown construct, treat the line as text.
      para.push(lines[i].trim());
      i++;
    }
    blocks.push({ type: "paragraph", text: para.join(" ") });
  }
  return blocks;
}

/* ----------------------------- Inline ------------------------------ */

const INLINE = /(`+)([\s\S]*?)\1|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\s][^*]*?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

export function renderInline(text: string, keyPrefix = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  // matchAll iterates a private copy of the regex. Sharing INLINE's lastIndex would let the
  // recursive calls below (bold, italic, link text) reset the outer loop and spin forever.
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) out.push(text.slice(last, match.index));
    const key = `${keyPrefix}-${n++}`;
    if (match[1]) {
      out.push(<code key={key}>{match[2].trim() || match[2]}</code>);
    } else if (match[3] || match[4]) {
      out.push(<strong key={key}>{renderInline(match[3] ?? match[4], key)}</strong>);
    } else if (match[5]) {
      out.push(<em key={key}>{renderInline(match[5], key)}</em>);
    } else if (match[6]) {
      const href = match[7];
      const external = /^https?:\/\//.test(href);
      out.push(
        <a key={key} href={href} {...(external ? { target: "_blank", rel: "noreferrer noopener" } : {})}>
          {renderInline(match[6], key)}
        </a>,
      );
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/* ----------------------------- Render ------------------------------ */

const CALLOUT_STYLE: Record<CalloutKind, { icon: typeof Info; cls: string; label: string }> = {
  note: { icon: StickyNote, cls: "border-accent/30 bg-accent-soft", label: "Note" },
  info: { icon: Info, cls: "border-teal/30 bg-teal-soft", label: "Info" },
  tip: { icon: Lightbulb, cls: "border-success/30 bg-success-soft", label: "Tip" },
  warning: { icon: AlertTriangle, cls: "border-warning/40 bg-warning-soft", label: "Warning" },
};

export function Markdown({ source, className }: { source: string; className?: string }) {
  const blocks = parseMarkdown(source ?? "");
  return (
    <div className={cn("prose-lesson", className)}>
      {blocks.map((block, idx) => (
        <Fragment key={idx}>{renderBlock(block, idx)}</Fragment>
      ))}
    </div>
  );
}

function renderBlock(block: Block, idx: number): ReactNode {
  const key = `b${idx}`;
  switch (block.type) {
    case "heading":
      return block.level === 3 ? <h3>{renderInline(block.text, key)}</h3> : <h4>{renderInline(block.text, key)}</h4>;
    case "paragraph":
      return <p>{renderInline(block.text, key)}</p>;
    case "list": {
      const items = block.items.map((item, i) => <li key={i}>{renderInline(item, `${key}-${i}`)}</li>);
      return block.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
    }
    case "code":
      return <CodeBlock code={block.code} language={block.language} filename={block.filename} />;
    case "callout": {
      const style = CALLOUT_STYLE[block.kind];
      const Icon = style.icon;
      return (
        <div className={cn("flex gap-3 rounded-lg border px-4 py-3 text-[0.93rem]", style.cls)} role="note">
          <Icon className="mt-1 size-4 shrink-0 text-fg-2" aria-hidden />
          <div className="min-w-0 space-y-2">
            {block.text.split(/\n{2,}/).map((p, i) => (
              <p key={i} className="text-fg-2">
                {renderInline(p.replace(/\n/g, " "), `${key}-${i}`)}
              </p>
            ))}
          </div>
        </div>
      );
    }
    case "table":
      return (
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                {block.header.map((h, i) => (
                  <th key={i}>{renderInline(h, `${key}-h${i}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c}>{renderInline(cell, `${key}-${r}-${c}`)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

/** Strip markdown syntax for search indexing and previews. */
export function stripMarkdown(source: string): string {
  return source
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^>\s?\[![A-Z]+\]/gm, "")
    .replace(/^[#>\-*|\s]+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}
