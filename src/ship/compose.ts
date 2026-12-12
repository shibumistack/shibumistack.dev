// Deployment files: Compose discovery, generated Dockerfile/compose
// templates, and the server-vs-static deployment decision.

import { confirm, isCancel, log, outro, select } from "@clack/prompts";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { agentRun, options } from "./cli";
import { root } from "./config";
import { git, run } from "./run";
import { planSetup } from "./setup";
import { staticDeploymentFileTemplates, staticDeploymentInputs, staticServerSource } from "./static";
import type { StaticSiteConfig } from "./types";

export function composeCandidates(files: string[]): string[] {
  return files.filter((file) => /(^|\/)(?:compose\.ya?ml|docker-compose\.ya?ml)$/.test(file));
}

export function deploymentFileTemplates(hasBuildScript: boolean): Record<string, string> {
  return {
    Dockerfile: `FROM oven/bun:alpine

WORKDIR /app

COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile

COPY . .
${hasBuildScript ? "RUN bun run build\n\n" : ""}ENV HOST=0.0.0.0
ENV PORT=9001
EXPOSE 9001

CMD ["bun", "run", "start"]
`,
    "compose.yaml": `services:
  app:
    build: .
    ports:
      - "127.0.0.1:\${SHIBUMI_PORT:-9001}:9001"
    environment:
      HOST: 0.0.0.0
      PORT: "9001"
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "bun", "-e", "fetch('http://127.0.0.1:9001/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 10s
    deploy:
      resources:
        limits:
          cpus: "1.0"
          memory: 512M
`,
    ".dockerignore": `.git
node_modules
.env
.env.*
!.env.example
data
*.log
`,
  };
}

export function composeFileFromTracked(files: string[]): string {
  const candidates = composeCandidates(files);
  for (const preferred of ["compose.yaml", "compose.yml", "docker-compose.yml", "docker-compose.yaml"]) {
    if (candidates.includes(preferred)) return preferred;
  }
  if (candidates.length === 1) return candidates[0];
  if (candidates.length === 0) throw new Error("no Compose file found");
  throw new Error(`multiple Compose files found:\n${candidates.map((file) => `  ${file}`).join("\n")}\n\nNext: keep one deployment Compose file or configure the intended path explicitly.`);
}

interface WorktreeCompose {
  branch: string;
  path: string;
  composeFile: string;
}

export function missingComposeMessage(branch: string, alternatives: WorktreeCompose[]): string {
  const heading = `no tracked Compose file found on current branch ${branch}.`;
  if (alternatives.length === 0) return `${heading}\n\nNext: add compose.yaml, or run ship from a branch containing deployment files.`;
  const rows = alternatives.map((item) => `  ${item.branch} → ${join(item.path, item.composeFile)}`).join("\n");
  const next = alternatives.length === 1
    ? `cd '${alternatives[0].path.replaceAll("'", "'\\''")}' and rerun installer.`
    : "choose one listed worktree, cd to it, and rerun installer.";
  return `${heading}\n\nCompose found in another local worktree:\n${rows}\n\nNext: ${next}`;
}

export async function otherWorktreeCompose(): Promise<WorktreeCompose[]> {
  const listed = await run(["git", "worktree", "list", "--porcelain", "-z"], { allowFailure: true });
  if (listed.exitCode !== 0) return [];
  const alternatives: WorktreeCompose[] = [];
  for (const record of listed.stdout.split("\0\0")) {
    const fields = record.split("\0");
    const path = fields.find((field) => field.startsWith("worktree "))?.slice(9);
    const branch = fields.find((field) => field.startsWith("branch refs/heads/"))?.slice(18);
    if (!path || !branch || resolve(path) === resolve(root)) continue;
    const tracked = await run(["git", "-C", path, "ls-files"], { allowFailure: true });
    if (tracked.exitCode !== 0) continue;
    for (const composeFile of composeCandidates(tracked.stdout.split("\n").filter(Boolean))) {
      alternatives.push({ branch, path, composeFile });
    }
  }
  return alternatives;
}

// Deciding what to deploy is separated from writing it, so a plan run can
// state "Generate deployment files (static, dist/)" and mean it: nothing is
// on disk until the plan is approved, and cancelling really changed nothing.
export type DeploymentDecision =
  | { kind: "tracked" }
  | { kind: "untracked"; file: string }
  | { kind: "static"; config: StaticSiteConfig }
  | { kind: "server"; dockerfileExists: boolean; hasBuildScript: boolean };

export function deploymentPlanLine(decision: { kind: string; config?: StaticSiteConfig }): string | undefined {
  if (decision.kind === "static" && decision.config) {
    const build = decision.config.buildScript ? `, bun run ${decision.config.buildScript}` : "";
    return `Generate deployment files (static, ${decision.config.outputDir}/${build})`;
  }
  if (decision.kind === "server") return "Generate deployment files (Bun server app)";
  return undefined;
}

async function decideDeployment(): Promise<DeploymentDecision> {
  const branch = await git("branch", "--show-current");
  if (!branch) throw new Error("ship requires a named Git branch");
  const tracked = (await git("ls-files")).split("\n").filter(Boolean);
  if (composeCandidates(tracked).length > 0) return { kind: "tracked" };
  const alternatives = await otherWorktreeCompose();
  if (alternatives.length > 0) throw new Error(missingComposeMessage(branch, alternatives));

  const names = ["compose.yaml", "compose.yml", "docker-compose.yml", "docker-compose.yaml"];
  const existing = (await Promise.all(names.map(async (name) => await Bun.file(join(root, name)).exists() ? name : undefined))).find(Boolean);
  if (existing) return { kind: "untracked", file: existing };

  if (agentRun && !options.yes) {
    throw new Error("Compose deployment files are missing.\n\nAgent: ask user for permission to generate deployment files, then run bun ship:setup -y (add --static --output-dir <dir> for static output).");
  }
  let wantStatic = options.staticSite;
  if (!options.yes && !options.staticSite) {
    const kind = await select({
      message: "What are you shipping?",
      options: [
        { value: "server", label: "Bun server app: container runs your start script" },
        { value: "static", label: "Static site: prebuilt files from any framework" },
      ],
    });
    if (isCancel(kind)) throw new Error(missingComposeMessage(branch, []));
    wantStatic = kind === "static";
  }
  return wantStatic ? { kind: "static", config: await staticDeploymentInputs() } : await serverDeploymentInputs();
}

async function serverDeploymentInputs(): Promise<DeploymentDecision> {
  const packageJson = JSON.parse(await readFile(join(root, "package.json"), "utf8")) as { scripts?: Record<string, unknown> };
  const dockerfileExists = await Bun.file(join(root, "Dockerfile")).exists();
  if (!dockerfileExists && typeof packageJson.scripts?.start !== "string") {
    throw new Error("Dockerfile generation requires a package.json start script.\n\nNext: add a start script that binds to 0.0.0.0 and reads PORT, then run bun ship:setup.");
  }
  return { kind: "server", dockerfileExists, hasBuildScript: typeof packageJson.scripts?.build === "string" };
}

export async function writeDeployment(decision: DeploymentDecision): Promise<string[]> {
  const written: string[] = [];
  if (decision.kind === "static") {
    // Script-less generators (Jekyll) have no package.json; create a minimal
    // one so bun ship commands and an optional build script have a home.
    const packagePath = join(root, "package.json");
    if (!await Bun.file(packagePath).exists()) {
      const name = root.split("/").pop()?.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^[._-]+|[._-]+$/g, "") || "static-site";
      await writeFile(packagePath, `${JSON.stringify({ name, private: true, scripts: { ...SHIP_SCRIPTS } }, null, 2)}\n`, { mode: 0o644 });
      written.push("package.json");
      log.success("Created minimal package.json");
    }
    for (const [name, contents] of Object.entries(staticDeploymentFileTemplates(decision.config))) {
      await writeFile(join(root, name), contents, { mode: 0o644 });
      written.push(name);
    }
    if (decision.config.spa) {
      await mkdir(join(root, "scripts"), { recursive: true });
      await writeFile(join(root, "scripts", "static-server.ts"), staticServerSource(decision.config.outputDir), { mode: 0o644 });
      written.push("scripts/static-server.ts");
    }
  } else if (decision.kind === "server") {
    for (const [name, contents] of Object.entries(deploymentFileTemplates(decision.hasBuildScript))) {
      if (name === "Dockerfile" && decision.dockerfileExists) continue;
      if (await Bun.file(join(root, name)).exists()) continue;
      await writeFile(join(root, name), contents, { mode: 0o644 });
      written.push(name);
    }
  }
  if (written.length > 0) log.success(`Generated ${written.join(", ")}`);
  if (decision.kind === "server") log.info("Verify the app binds to 0.0.0.0 and reads PORT before shipping.");
  return written;
}

// Plan runs defer every write to plan execution. The other modes keep the
// v47 behavior: generate now, offer to commit, otherwise stop for review.
export async function prepareDeployment(): Promise<{ decision: DeploymentDecision; pending: boolean } | undefined> {
  const decision = await decideDeployment();
  if (decision.kind === "tracked") return { decision, pending: false };
  if (planSetup()) return { decision, pending: decision.kind !== "untracked" };
  if (decision.kind === "untracked") {
    outro(`Found uncommitted ${decision.file}.\n\nNext: review it, commit and push it, then run bun ship:setup.`);
    return undefined;
  }
  const written = await writeDeployment(decision);
  if (await offerGeneratedCommit(written)) return { decision, pending: false };
  outro(decision.kind === "server"
    ? "Review generated deployment files and verify app binds to 0.0.0.0 and reads PORT.\n\nNext: commit and push these changes, then run bun ship:setup."
    : "Review generated deployment files.\n\nNext: commit and push these changes, then run bun ship:setup.");
  return undefined;
}

const SHIP_SCRIPTS = {
  ship: "bun scripts/ship.ts",
  "ship:setup": "bun scripts/ship.ts --setup",
  "ship:update": "bun scripts/ship.ts --update",
  "ship:status": "bun scripts/ship.ts --status",
  "ship:logs": "bun scripts/ship.ts --logs",
  "ship:webhook": "bun scripts/ship.ts --webhook",
};

// After generating deployment files interactively, offer to commit and push
// them in the same run so setup continues without a manual rerun. Returns
// true when the files are committed. A project with no origin yet cannot be
// pushed to; setup creates the repository and pushes a few steps later.
async function offerGeneratedCommit(files: string[]): Promise<boolean> {
  if (agentRun || !process.stdin.isTTY || !process.stdout.isTTY) return false;
  const accepted = await confirm({ message: "Commit the generated files, then continue setup?", initialValue: true });
  if (isCancel(accepted) || !accepted) return false;
  const present: string[] = [];
  for (const file of files) if (await Bun.file(join(root, file)).exists()) present.push(file);
  await run(["git", "add", "--", ...present]);
  await run(["git", "commit", "--only", "-m", "Add deployment configuration", "--", ...present], { inherit: true });
  if ((await run(["git", "remote", "get-url", "origin"], { allowFailure: true })).exitCode !== 0) {
    log.success("Committed deployment files");
    return true;
  }
  await run(["git", "push"], { inherit: true, allowFailure: true });
  log.success("Committed and pushed deployment files");
  return true;
}
