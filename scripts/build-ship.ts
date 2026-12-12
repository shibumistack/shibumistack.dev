#!/usr/bin/env bun

/**
 * Build the single-file Ship client from the modules in src/ship/.
 *
 * Ship is distributed as one readable Bun script that a project commits as
 * scripts/ship.ts (zero lock-in: no package, no bundler at the user's end).
 * The modules are the place to edit; this script concatenates them back into
 * that one file. It is a plain text transform, not a bundler: each module's
 * body is copied verbatim in ES module evaluation order, local imports are
 * dropped, external imports are merged into one header, and `export` is kept
 * only on the names src/ship/index.ts re-exports.
 *
 *   bun run build:ship                 write .build/ship.ts
 *   bun run build:ship --out <path>    write elsewhere (e.g. scripts/ship.ts
 *                                      when cutting a new Ship version)
 *   bun run build:ship --check         verify, write nothing
 *
 * --check proves the modules and the published client are the same program:
 * the built file must contain exactly the top-level statements of
 * scripts/ship.ts (text-identical, order-independent) with the same header
 * and imports, and scripts/ship.ts must be byte-identical to the immutable
 * public/ship/vN.ts snapshot its CURRENT_SOURCE names.
 *
 * Module conventions the build relies on (it fails loudly otherwise):
 * - every module starts with a doc comment, then its imports, then its body;
 *   index.ts's doc comment becomes the doc header of the built file;
 * - imports use the named form: `import { a, b as c } from "x"`;
 * - top-level names are unique across modules (they share one scope);
 * - index.ts holds only public re-exports and the `import.meta.main` entry.
 */

import { mkdir, readdir, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";

const repo = resolve(import.meta.dir, "..");
export const SHIP_SOURCE_DIR = join(repo, "src/ship");
export const SHIP_CLIENT = join(repo, "scripts/ship.ts");
const SHEBANG = "#!/usr/bin/env bun";

// ── Top-level statement chunks ─────────────────────────────────────────
// A small scanner (comments, strings, template literals, regex literals,
// bracket depth) finds which lines start at top level, so a template
// literal containing `import` or `const` at column 0 is never mistaken for
// a statement. A chunk is one top-level statement with the comment lines
// directly above it; standalone comment blocks are chunks of their own.

interface LineInfo {
  top: boolean;
  previous: string;
}

const REGEX_PREFIX = new Set("(,=:[!&|?{};+-*%<>~^".split(""));
const REGEX_KEYWORDS = new Set(["return", "typeof", "case", "in", "of", "delete", "void", "throw", "new", "else", "do", "yield", "await"]);

function scanLines(source: string): LineInfo[] {
  type Frame = { kind: "code"; depth: number } | { kind: "template" };
  const stack: Frame[] = [{ kind: "code", depth: 0 }];
  const info: LineInfo[] = [];
  let previous = "";
  let word = "";
  let i = 0;
  const atLineStart = () => {
    const frame = stack[stack.length - 1];
    info.push({ top: stack.length === 1 && frame.kind === "code" && frame.depth === 0, previous });
  };
  atLineStart();
  while (i < source.length) {
    const ch = source[i];
    const frame = stack[stack.length - 1];
    if (ch === "\n") {
      i++;
      atLineStart();
      continue;
    }
    if (frame.kind === "template") {
      if (ch === "\\") {
        if (source[i + 1] === "\n") { i += 2; atLineStart(); } else i += 2;
      } else if (ch === "`") { stack.pop(); previous = "`"; i++; }
      else if (ch === "$" && source[i + 1] === "{") { stack.push({ kind: "code", depth: 0 }); i += 2; }
      else i++;
      continue;
    }
    if (ch === "/" && source[i + 1] === "/") {
      while (i < source.length && source[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && source[i + 1] === "*") {
      const end = source.indexOf("*/", i + 2);
      const stop = end === -1 ? source.length : end + 2;
      for (let j = i; j < stop; j++) if (source[j] === "\n") atLineStart();
      i = stop;
      continue;
    }
    if (ch === "\"" || ch === "'") {
      i++;
      while (i < source.length && source[i] !== ch && source[i] !== "\n") i += source[i] === "\\" ? 2 : 1;
      if (source[i] === ch) i++;
      previous = ch;
      word = "";
      continue;
    }
    if (ch === "`") {
      stack.push({ kind: "template" });
      i++;
      continue;
    }
    if (ch === "/" && (previous === "" || REGEX_PREFIX.has(previous) || REGEX_KEYWORDS.has(word))) {
      i++;
      let inClass = false;
      while (i < source.length && source[i] !== "\n") {
        const c = source[i];
        if (c === "\\") { i += 2; continue; }
        if (c === "[") inClass = true;
        else if (c === "]") inClass = false;
        else if (c === "/" && !inClass) break;
        i++;
      }
      if (source[i] === "/") i++;
      while (/[a-z]/.test(source[i] ?? "")) i++;
      previous = "/";
      word = "";
      continue;
    }
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[\w$]/.test(ch)) {
      const start = i;
      while (i < source.length && /[\w$]/.test(source[i])) i++;
      word = source.slice(start, i);
      previous = source[i - 1];
      continue;
    }
    if (frame.kind === "code") {
      if (ch === "{" || ch === "(" || ch === "[") frame.depth++;
      else if (ch === "}" || ch === ")" || ch === "]") {
        if (ch === "}" && frame.depth === 0 && stack.length > 1) {
          stack.pop();
          i++;
          continue;
        }
        frame.depth--;
      }
    }
    previous = ch;
    word = "";
    i++;
  }
  return info;
}

const isCommentLine = (line: string) => /^\s*(\/\/|\/\*|\*)/.test(line);

/** Split source into top-level statement chunks (text without surrounding blank lines). */
export function topLevelChunks(source: string): string[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const info = scanLines(lines.join("\n"));
  if (info.length !== lines.length) throw new Error("statement scanner lost track of lines");
  const chunks: string[][] = [];
  let current: string[] = [];
  let hasCode = false;
  const flush = () => {
    if (current.length) chunks.push(current);
    current = [];
    hasCode = false;
  };
  for (const [index, line] of lines.entries()) {
    const { top, previous } = info[index];
    if (top && line.trim() === "") {
      flush();
      continue;
    }
    const startsStatement = top && /^[A-Za-z_$/@#]/.test(line) && (previous === "" || previous === ";" || previous === "}");
    if (startsStatement && hasCode) flush();
    current.push(line);
    if (!isCommentLine(line)) hasCode = true;
  }
  flush();
  return chunks.map((chunk) => chunk.join("\n"));
}

const codeOf = (chunk: string) => chunk.split("\n").filter((line) => !isCommentLine(line)).join("\n");
const isCommentChunk = (chunk: string) => codeOf(chunk).trim() === "";
const isImportChunk = (chunk: string) => /^import\s/.test(codeOf(chunk));

// ── Imports ────────────────────────────────────────────────────────────

interface ImportSpec {
  from: string;
  names: { imported: string; local: string }[];
  typeOnly: boolean;
}

function parseImport(chunk: string, file: string): ImportSpec {
  const match = codeOf(chunk).match(/^import\s+(type\s+)?\{([^}]*)\}\s+from\s+"([^"]+)";?\s*$/);
  if (!match) throw new Error(`${file}: unsupported import form (use \`import { a } from "x"\`):\n${chunk}`);
  const names = match[2].split(",").map((part) => part.trim()).filter(Boolean).map((part) => {
    const [imported, local = imported] = part.replace(/^type\s+/, "").split(/\s+as\s+/);
    return { imported, local };
  });
  return { from: match[3], names, typeOnly: Boolean(match[1]) };
}

const byName = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base" }) || (a < b ? -1 : a > b ? 1 : 0);

function renderImports(imports: Map<string, Map<string, string>>): string {
  const sources = [...imports.keys()].sort((a, b) => Number(a.startsWith("node:")) - Number(b.startsWith("node:")) || byName(a, b));
  return sources.map((from) => {
    const names = [...imports.get(from)!].sort(([a], [b]) => byName(a, b)).map(([imported, local]) => (imported === local ? imported : `${imported} as ${local}`));
    return `import { ${names.join(", ")} } from "${from}";`;
  }).join("\n");
}

// ── Modules ────────────────────────────────────────────────────────────

const DECLARATION = /^(export\s+)?(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|var|interface|type|class|enum)\s+([A-Za-z_$][\w$]*)/;
const REEXPORT = /^export\s+(type\s+)?\{([^}]*)\}\s+from\s+"(\.\/[^"]+)";?\s*$/;

interface Module {
  name: string;
  doc: string;
  imports: ImportSpec[];
  body: string[];
}

async function readModule(dir: string, name: string): Promise<Module> {
  const file = join(dir, `${name}.ts`);
  const chunks = topLevelChunks(await Bun.file(file).text());
  if (!chunks.length || !isCommentChunk(chunks[0])) throw new Error(`src/ship/${name}.ts: must start with a doc comment`);
  let index = 1;
  const imports: ImportSpec[] = [];
  while (index < chunks.length && isImportChunk(chunks[index])) imports.push(parseImport(chunks[index++], file));
  return { name, doc: chunks[0], imports, body: chunks.slice(index) };
}

const localModule = (from: string) => (from.startsWith("./") ? basename(from).replace(/\.ts$/, "") : undefined);

/** Build the single-file client text from src/ship/. */
export async function buildShip(dir = SHIP_SOURCE_DIR): Promise<string> {
  const files = (await readdir(dir)).filter((file) => file.endsWith(".ts")).map((file) => file.slice(0, -3));
  if (!files.includes("index")) throw new Error("src/ship/index.ts is missing");
  const modules = new Map<string, Module>();
  for (const name of files) modules.set(name, await readModule(dir, name));

  // ES module evaluation order: depth-first over imports, post-order.
  const order: string[] = [];
  const visiting = new Set<string>();
  const visit = (name: string) => {
    if (visiting.has(name)) return;
    visiting.add(name);
    const module = modules.get(name);
    if (!module) throw new Error(`src/ship/${name}.ts is imported but does not exist`);
    for (const spec of module.imports) {
      const local = localModule(spec.from);
      if (local) visit(local);
    }
    order.push(name);
  };
  visit("index");
  const unused = files.filter((name) => !order.includes(name));
  if (unused.length) throw new Error(`src/ship modules not reachable from index.ts: ${unused.join(", ")}`);

  // Public surface: what index.ts re-exports.
  const index = modules.get("index")!;
  const publicNames = new Set<string>();
  const entry: string[] = [];
  for (const chunk of index.body) {
    const match = codeOf(chunk).match(REEXPORT);
    if (!match) {
      entry.push(chunk);
      continue;
    }
    for (const part of match[2].split(",").map((value) => value.trim()).filter(Boolean)) {
      if (/\sas\s/.test(part)) throw new Error(`src/ship/index.ts: renamed re-exports are not supported (${part})`);
      publicNames.add(part.replace(/^type\s+/, ""));
    }
  }

  const external = new Map<string, Map<string, string>>();
  const declared = new Map<string, string>();
  const bodies: string[] = [];
  for (const name of order) {
    const module = modules.get(name)!;
    for (const spec of module.imports) {
      if (localModule(spec.from)) {
        for (const { imported, local } of spec.names) {
          if (imported !== local) {
            throw new Error(`src/ship/${name}.ts: aliased local import "${imported} as ${local}" from "${spec.from}" is not supported`);
          }
        }
        continue;
      }
      if (spec.typeOnly) throw new Error(`src/ship/${name}.ts: external type-only imports are not supported`);
      const names = external.get(spec.from) ?? new Map<string, string>();
      for (const { imported, local } of spec.names) {
        const existing = names.get(imported);
        if (existing && existing !== local) throw new Error(`"${imported}" from "${spec.from}" is imported as both ${existing} and ${local}`);
        names.set(imported, local);
      }
      external.set(spec.from, names);
    }
    for (const chunk of name === "index" ? entry : module.body) {
      const code = codeOf(chunk);
      const match = code.match(DECLARATION);
      if (!match) {
        bodies.push(chunk);
        continue;
      }
      const declaredName = match[2];
      const owner = declared.get(declaredName);
      if (owner) throw new Error(`top-level name ${declaredName} is declared in both src/ship/${owner}.ts and src/ship/${name}.ts`);
      declared.set(declaredName, name);
      if (match[1] && !publicNames.has(declaredName)) {
        // Exported only for sibling modules: private again in the single file.
        const lines = chunk.split("\n");
        const at = lines.findIndex((line) => !isCommentLine(line));
        lines[at] = lines[at].replace(/^export\s+/, "");
        bodies.push(lines.join("\n"));
      } else {
        bodies.push(chunk);
      }
    }
  }
  const missing = [...publicNames].filter((name) => !declared.has(name));
  if (missing.length) throw new Error(`src/ship/index.ts re-exports undeclared names: ${missing.join(", ")}`);

  return [SHEBANG, index.doc, renderImports(external), ...bodies].join("\n\n") + "\n";
}

// ── Parity ─────────────────────────────────────────────────────────────

interface ClientParts {
  shebang: string;
  doc: string;
  imports: string[];
  body: string[];
}

function clientParts(source: string): ClientParts {
  const chunks = topLevelChunks(source);
  const [shebang = "", doc = ""] = chunks;
  let index = 2;
  const imports: string[] = [];
  while (index < chunks.length && isImportChunk(chunks[index])) {
    const spec = parseImport(chunks[index++], "client");
    for (const { imported, local } of spec.names) {
      imports.push(`${spec.typeOnly ? "type " : ""}${imported} as ${local} from ${spec.from}`);
    }
  }
  return { shebang, doc, imports: imports.sort(), body: chunks.slice(index) };
}

const firstCodeLine = (chunk: string) => codeOf(chunk).split("\n").find((line) => line.trim()) ?? chunk.split("\n")[0];

function multisetDifference(left: string[], right: string[]): string[] {
  const counts = new Map<string, number>();
  for (const item of right) counts.set(item, (counts.get(item) ?? 0) + 1);
  const extra: string[] = [];
  for (const item of left) {
    const count = counts.get(item) ?? 0;
    if (count) counts.set(item, count - 1);
    else extra.push(item);
  }
  return extra;
}

/** Problems that make `built` a different program from `reference`; empty means parity. */
export function shipParity(built: string, reference: string): string[] {
  if (built === reference) return [];
  const a = clientParts(built);
  const b = clientParts(reference);
  const problems: string[] = [];
  if (a.shebang !== SHEBANG) problems.push(`built client must start with ${SHEBANG}`);
  if (b.shebang !== SHEBANG) problems.push(`reference client must start with ${SHEBANG}`);
  if (a.doc !== b.doc) problems.push("doc header differs (src/ship/index.ts doc comment)");
  for (const name of multisetDifference(a.imports, b.imports)) problems.push(`extra import: ${name}`);
  for (const name of multisetDifference(b.imports, a.imports)) problems.push(`missing import: ${name}`);
  for (const chunk of multisetDifference(a.body, b.body)) problems.push(`only in src/ship: ${firstCodeLine(chunk)}`);
  for (const chunk of multisetDifference(b.body, a.body)) problems.push(`only in scripts/ship.ts: ${firstCodeLine(chunk)}`);
  return problems;
}

/** The immutable snapshot scripts/ship.ts claims to be, from its CURRENT_SOURCE. */
export function snapshotPath(client: string): string | undefined {
  const version = client.match(/const CURRENT_SOURCE = "https:\/\/shibumistack\.dev\/ship\/(v\d+)\.ts"/)?.[1];
  return version ? join(repo, "public/ship", `${version}.ts`) : undefined;
}

/** Run every check; returns problems (empty means clean). */
export async function checkShip(): Promise<string[]> {
  const client = await Bun.file(SHIP_CLIENT).text();
  const problems = shipParity(await buildShip(), client);
  const snapshot = snapshotPath(client);
  if (!snapshot) problems.push("scripts/ship.ts has no CURRENT_SOURCE pointing at a vN.ts snapshot");
  else if (!await Bun.file(snapshot).exists()) problems.push(`missing snapshot ${snapshot.slice(repo.length + 1)}`);
  else if (await Bun.file(snapshot).text() !== client) problems.push(`scripts/ship.ts is not byte-identical to ${snapshot.slice(repo.length + 1)}`);
  return problems;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args.includes("--check")) {
    const problems = await checkShip();
    if (problems.length) {
      console.error(`Ship client parity failed:\n${problems.map((problem) => `  - ${problem}`).join("\n")}`);
      process.exit(1);
    }
    console.log("Ship client parity: src/ship matches scripts/ship.ts");
  } else {
    const at = args.indexOf("--out");
    const out = resolve(at === -1 ? join(repo, ".build/ship.ts") : args[at + 1] ?? "");
    if (at !== -1 && !args[at + 1]) throw new Error("--out needs a path");
    const built = await buildShip();
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, built, { mode: 0o755 });
    console.log(`Built ${out.startsWith(repo) ? out.slice(repo.length + 1) : out} (${built.split("\n").length - 1} lines)`);
  }
}
