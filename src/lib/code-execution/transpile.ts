import { transform } from "sucrase";

export interface PreparedCode {
  code: string;
  error?: { name: string; message: string; line?: number };
}

/**
 * Prepare learner code for the sandbox:
 * - TypeScript: types are stripped with Sucrase (no type checking, exactly
 *   like `tsc` emit with isolatedModules). Enums and parameter properties are
 *   compiled to JavaScript.
 * - `export` keywords on declarations are removed so module-style snippets
 *   run as scripts. `import` statements are not supported.
 */
export function prepareCode(language: "javascript" | "typescript", source: string): PreparedCode {
  if (/^\s*import\s+[\w*{][^;]*from\s+['"]/m.test(source) || /^\s*import\s+['"]/m.test(source)) {
    return {
      code: "",
      error: {
        name: "SandboxError",
        message: "import statements are not available in the sandbox. Everything you need is built in: define helpers in the same snippet.",
      },
    };
  }
  let code = source
    .replace(/^(\s*)export\s+default\s+(?=(async\s+)?(function|class)\b)/gm, "$1")
    .replace(/^(\s*)export\s+(?=(const|let|var|function|class|async|interface|type|enum|abstract|declare)\b)/gm, "$1")
    .replace(/^\s*export\s*\{[^}]*\};?\s*$/gm, "");

  if (language === "typescript") {
    try {
      code = transform(code, {
        transforms: ["typescript"],
        disableESTransforms: true,
        keepUnusedImports: false,
      }).code;
    } catch (err) {
      const e = err as Error & { loc?: { line: number } };
      return { code: "", error: { name: "SyntaxError", message: e.message.replace(/\s*\(\d+:\d+\)\s*$/, ""), line: e.loc?.line } };
    }
  }
  return { code };
}
