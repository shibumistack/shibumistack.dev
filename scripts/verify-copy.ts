// Site copy gate (release checklist): command and script tables on the site
// must match what create-shibumi actually generates. Runs against the sibling
// checkout so the gate is fixture-backed, not hand-maintained.
//
//   bun run verify:copy [path-to-create-shibumi]
//
// Fails (exit 1) on any drift, listing every finding. The create-shibumi
// checkout defaults to ../shibumi-create (repo/package name stays create-shibumi).
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const SITE = resolve(import.meta.dir, "..");
const CLI_REPO = resolve(process.argv[2] ?? join(SITE, "..", "shibumi-create"));

const findings: string[] = [];
function drift(finding: string): void {
  findings.push(finding);
}

if (!existsSync(join(CLI_REPO, "package.json"))) {
  console.error(`create-shibumi checkout not found at ${CLI_REPO}; pass its path as the first argument.`);
  process.exit(1);
}

function read(path: string): string {
  return readFileSync(path, "utf8");
}

function scriptsOf(template: string): Record<string, string> {
  return (
    JSON.parse(read(join(CLI_REPO, "src", "templates", template, "package.json"))) as {
      scripts: Record<string, string>;
    }
  ).scripts;
}

// 0. the shipped template set is exactly what the site claims ------------------
// A resurrected or renamed template must fail here before any copy is checked.

const TEMPLATES = ["blog", "full-stack", "static"];
const templatesPresent = readdirSync(join(CLI_REPO, "src", "templates"), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
if (templatesPresent.join(",") !== TEMPLATES.join(",")) {
  drift(`shipped templates are ${templatesPresent.join(", ")}; the site documents ${TEMPLATES.join(", ")}`);
}

// 1. dx.md generated-commands block must equal the full-stack scripts ----------
// minus the db:* additions, which the prose claims separately.

const dbExtras = ["db:migrate", "db:backup", "db:restore", "db:status"];
const fullScripts = scriptsOf("full-stack");
const dx = read(join(SITE, "src", "content", "dx.md"));
const dxBlock = dx.match(/## Generated commands[\s\S]*?```json\n([\s\S]*?)```/);
if (!dxBlock) {
  drift("dx.md: generated-commands JSON block not found");
} else {
  const documented = (JSON.parse(dxBlock[1]!) as { scripts: Record<string, string> }).scripts;
  const baseline = Object.fromEntries(
    Object.entries(fullScripts).filter(([key]) => !dbExtras.includes(key))
  );
  const keys = new Set([...Object.keys(documented), ...Object.keys(baseline)]);
  for (const key of keys) {
    if (documented[key] !== baseline[key]) {
      drift(`dx.md scripts["${key}"] = ${JSON.stringify(documented[key])}, full-stack template has ${JSON.stringify(baseline[key])}`);
    }
  }
}

// 2. db:* additions exist and are named in dx.md -------------------------------

for (const key of dbExtras) {
  if (!(key in fullScripts)) drift(`full-stack is missing documented script "${key}"`);
  if (!dx.includes(`\`${key}\``)) drift(`dx.md does not mention full-stack script "${key}"`);
}

// 3. Static and blog pinned ship:setup, and the script surface ----------------

const staticScripts = scriptsOf("static");
if (staticScripts["ship:setup"] !== "bun scripts/ship.ts --setup --static --output-dir public --no-spa") {
  drift(`static template ship:setup changed: ${staticScripts["ship:setup"]}`);
}
if (staticScripts.shibumi) drift("static template unexpectedly carries the shibumi script");

const blogScripts = scriptsOf("blog");
if (blogScripts["ship:setup"] !== "bun scripts/ship.ts --setup --static --output-dir dist --build-script build --no-spa") {
  drift(`blog template ship:setup changed: ${blogScripts["ship:setup"]}`);
}
if (blogScripts.shibumi) drift("blog template unexpectedly carries the shibumi script");

// 3b. ship:webhook is the opt-in for push-to-deploy in every template, and the
// site has to document it rather than the setup-time trigger question it replaced.

for (const template of TEMPLATES) {
  const scripts = scriptsOf(template);
  if (scripts["ship:webhook"] !== "bun scripts/ship.ts --webhook") {
    drift(`${template} template ship:webhook = ${JSON.stringify(scripts["ship:webhook"])}, expected "bun scripts/ship.ts --webhook"`);
  }
}
const shipPage = read(join(SITE, "src", "content", "ship.md"));
for (const [file, content] of [["dx.md", dx], ["ship.md", shipPage]] as const) {
  if (!content.includes("bun ship:webhook")) drift(`${file}: opt-in webhook command missing`);
}
for (const relative of [
  "src/content/dx.md",
  "src/content/ship.md",
  "src/content/server.md",
  "src/content/docs/faq.md",
  "src/content/docs/server/ship.md",
  "src/pages/ship.html",
  "src/pages/server.html",
]) {
  if (read(join(SITE, relative)).includes("--trigger")) {
    drift(`${relative}: names the removed ship:setup --trigger flag`);
  }
}

// 3c. the web template is gone; no current-state surface may still offer it ----
// Matching the bare phrase, not just "Bun web app": the first pass at this gate
// only caught the exact old strings, and building.md's own paraphrase ("a Bun,
// Hono, Zod, and Alpine web app") sailed through it. Blog posts are dated
// records and stay exempt.

const WEB_TEMPLATE_CLAIMS = [/\bweb apps?\b/i, /\bweb (?:project|template)s?\b/i, /\bBun web\b/i];
// "build any web app without React" is the hero line about the whole product,
// not an offer of the deleted template.
const ALLOWED_WEB_APP_PHRASES = [/build any web app without React/gi];
for (const relative of [
  "src/content/index.md",
  "src/content/docs.md",
  "src/content/dx.md",
  "src/content/building.md",
  "src/content/docs/index.md",
  "src/content/docs/cli/index.md",
  "src/pages/index.html",
  "src/pages/docs.html",
  "src/pages/building.html",
  "src/pages/getnotified.html",
  "public/llms.txt",
]) {
  let content = read(join(SITE, relative));
  for (const allowed of ALLOWED_WEB_APP_PHRASES) content = content.replace(allowed, "");
  const match = WEB_TEMPLATE_CLAIMS.map((pattern) => pattern.exec(content)).find(Boolean);
  if (match) drift(`${relative} still offers the deleted web template ("${match[0]}")`);
}

// 4. Homepage and docs/cli command lines ---------------------------------------

const index = read(join(SITE, "src", "content", "index.md"));
const indexHtml = read(join(SITE, "src", "pages", "index.html"));
const docsCli = read(join(SITE, "src", "content", "docs", "cli", "index.md"));
for (const [file, content] of [
  ["index.md", index],
  ["index.html", indexHtml],
  ["docs/cli/index.md", docsCli],
] as const) {
  if (!content.includes("bun create shibumi@latest")) {
    drift(`${file}: canonical create command missing`);
  }
}
for (const [file, content] of [["index.md", index], ["docs/cli/index.md", docsCli]] as const) {
  if (!content.includes("bun shi add auth")) {
    drift(`${file}: printed extension command missing`);
  }
}
for (const command of ["bun test", "bun run check", "bun run build", "bun install --frozen-lockfile"]) {
  if (!docsCli.includes(command)) drift(`docs/cli acceptance block missing "${command}"`);
}
if (/(^|\s)bun check(\s|$)/m.test(docsCli)) drift('docs/cli says "bun check"; generated projects use "bun run check"');

// 5. Extensions copy vs the shipped bundle list --------------------------------

const lock = JSON.parse(read(join(CLI_REPO, "scripts", "shibumi.lock.json"))) as {
  extensions: Array<{ name: string; version: string }>;
};
const shipped = new Set(lock.extensions.map((entry) => entry.name));
const extensionsMd = read(join(SITE, "src", "content", "docs", "cli", "extensions.md"));
const headings = new Map<string, { planned: boolean }>();
for (const match of extensionsMd.matchAll(/^###[ \t]+`?(\w[\w-]*)`?(?:[ \t]+(\(planned\)))?[ \t]*$/gim)) {
  const name = match[1]!.toLowerCase();
  const planned = match[2] !== undefined;
  headings.set(name, { planned });
  if (!planned && !shipped.has(name)) {
    drift(`extensions.md claims "${name}" without marking it planned, but the package does not ship it`);
  }
  if (planned && shipped.has(name)) {
    drift(`extensions.md marks shipped extension "${name}" as planned`);
  }
}
for (const name of shipped) {
  if (!headings.has(name)) drift(`extensions.md has no section for shipped extension "${name}"`);
}
if (!extensionsMd.includes("bun shi add <name>")) drift("extensions.md: add command missing");
if (!extensionsMd.includes("bun shi list")) drift("extensions.md: list command missing");
// Every shipped extension must have an entry on both pages (checked above via
// lock.extensions); a "(planned)" section must NOT name a shipped extension
// (checked against the lock in the extensions loop).

// 6. Manifest example fields must exist in the real manifest schema ------------

const authManifest = JSON.parse(read(join(CLI_REPO, "src", "extensions", "auth", "manifest.json"))) as Record<string, unknown>;
const exampleBlocks = [...extensionsMd.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => m[1]!);
for (const block of exampleBlocks) {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(block) as Record<string, unknown>;
  } catch {
    drift(`extensions.md JSON example does not parse: ${block.slice(0, 60)}...`);
    continue;
  }
  for (const key of Object.keys(parsed)) {
    if (!(key in authManifest)) {
      drift(`extensions.md example uses manifest field "${key}" that real manifests do not have`);
    }
  }
  const hooks = parsed.hooks as Array<Record<string, unknown>> | undefined;
  for (const hook of hooks ?? []) {
    for (const key of Object.keys(hook)) {
      if (!["file", "find", "insert", "replace"].includes(key)) {
        drift(`extensions.md hook example uses unknown field "${key}"`);
      }
    }
  }
}

// 7. Vendored Ship version shown on /ship is at least the CLI's lock -----------
// Site-first Ship releases deploy vN+1 before create-shibumi re-locks to vN+1,
// so allow the site to be equal to or newer than the CLI's lock while still
// failing if the site lags behind.

const shipMd = read(join(SITE, "src", "content", "ship.md"));
const shipLock = JSON.parse(read(join(CLI_REPO, "scripts", "ship.lock.json"))) as { url: string };
const cliShipMatch = shipLock.url.match(/\/ship\/v(\d+)\.ts$/);
const siteShipMatch = shipMd.match(/https:\/\/shibumistack\.dev\/ship\/v(\d+)\.ts/);
if (!cliShipMatch || !siteShipMatch) {
  if (!shipMd.includes(shipLock.url)) {
    drift(`ship.md does not reference the CLI's vendored Ship source ${shipLock.url}`);
  }
} else if (Number(siteShipMatch[1]) < Number(cliShipMatch[1])) {
  drift(`ship.md references older Ship v${siteShipMatch[1]} than CLI lock ${shipLock.url}`);
}

// 8. Onboarding advertises the same Bun floor enforced by the CLI --------------
const cliEngine = (JSON.parse(read(join(CLI_REPO, "package.json"))) as { engines: { bun: string } }).engines.bun;
const siteEngine = (JSON.parse(read(join(SITE, "package.json"))) as { engines: { bun: string } }).engines.bun;
if (siteEngine !== cliEngine) drift(`site Bun engine ${siteEngine} differs from CLI ${cliEngine}`);
for (const path of ["src/parts/install-dialog.html", "src/pages/index.html", "src/content/index.md", "src/content/docs/index.md", "src/content/docs/cli/index.md"]) {
  if (!read(join(SITE, path)).includes(cliEngine.replace(/^>=/, ""))) drift(`${path} does not show the CLI's minimum Bun version ${cliEngine}`);
}

if (findings.length > 0) {
  console.error(`Copy gate: ${findings.length} drift finding(s)\n`);
  for (const finding of findings) console.error(`  - ${finding}`);
  process.exit(1);
}
console.log("Copy gate green: site tables match generated output.");
