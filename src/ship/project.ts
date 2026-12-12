// Repository facts: name, origin, and the domain the project ships to.

import { isCancel, text } from "@clack/prompts";
import { join } from "node:path";
import { agentRun, options } from "./cli";
import { composeCandidates } from "./compose";
import { DOMAIN, root } from "./config";
import { run } from "./run";
import type { ClientConfig } from "./types";

export function repositoryFromRemote(remote: string): string {
  const match = /github\.com[/:]([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)(?:\.git)?$/.exec(remote);
  if (!match) throw new Error("origin must be a GitHub repository");
  return match[1];
}

// Infer safe defaults from owned project files. Interactive server setup still
// previews these values before changing Caddy, systemd, or server config.
export function setupDomain(explicit: string | undefined, configured: string | undefined, inferred: string | undefined): string | undefined {
  return explicit ?? configured ?? inferred;
}

export function domainFromProject(packageName: unknown, compose: string): string | undefined {
  if (typeof packageName === "string" && DOMAIN.test(packageName)) return packageName;
  const siteUrlDomain = /^\s*(?:-\s*)?SITE_URL(?:=|:\s*)["']?https:\/\/([^/:\s"']+)/m.exec(compose)?.[1]?.toLowerCase();
  return siteUrlDomain && DOMAIN.test(siteUrlDomain) ? siteUrlDomain : undefined;
}

// ── Repository facts ───────────────────────────────────────────────────
// Setup runs before a project necessarily has commits or a GitHub origin, so
// these read the repository defensively. inferredProject below assumes both
// and only runs once the plan has supplied them.

export interface ProjectFacts {
  name: string;
  branch: string;
  origin?: string;
  committed: boolean;
  composeTracked: boolean;
  dirty: boolean;
}

export function repositoryNameFromProject(packageName: unknown, directory: string): string {
  const candidate = typeof packageName === "string" && packageName ? packageName.replace(/^@[^/]+\//, "") : directory;
  return candidate.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^[._-]+|[._-]+$/g, "") || "app";
}

export async function projectFacts(): Promise<ProjectFacts> {
  if ((await run(["git", "rev-parse", "--git-dir"], { allowFailure: true })).exitCode !== 0) {
    throw new Error("This project is not a Git repository.\n\nNext: run git init, then bun ship:setup.");
  }
  const packageJson = await Bun.file(join(root, "package.json")).json().catch(() => ({})) as { name?: unknown };
  const remote = await run(["git", "remote", "get-url", "origin"], { allowFailure: true });
  let origin: string | undefined;
  if (remote.exitCode === 0 && remote.stdout.trim()) {
    try {
      origin = repositoryFromRemote(remote.stdout.trim());
    } catch {
      throw new Error(`origin ${remote.stdout.trim()} is not a GitHub repository.\n\nNext: point origin at GitHub, then run bun ship:setup.`);
    }
  }
  const branch = (await run(["git", "branch", "--show-current"], { allowFailure: true })).stdout.trim();
  if (!branch) throw new Error("ship requires a named Git branch");
  const tracked = (await run(["git", "ls-files"], { allowFailure: true })).stdout.split("\n").filter(Boolean);
  return {
    name: repositoryNameFromProject(packageJson.name, root.split("/").pop() ?? "app"),
    branch,
    origin,
    committed: (await run(["git", "rev-parse", "--verify", "HEAD"], { allowFailure: true })).exitCode === 0,
    composeTracked: composeCandidates(tracked).length > 0,
    dirty: Boolean((await run(["git", "status", "--porcelain"], { allowFailure: true })).stdout.trim()),
  };
}

// The domain question comes before the plan, so it cannot wait for
// inferredProject (which needs a tracked Compose file and an origin).
async function inferredDomain(): Promise<string | undefined> {
  const packageJson = await Bun.file(join(root, "package.json")).json().catch(() => ({})) as { name?: unknown };
  let compose = "";
  for (const name of ["compose.yaml", "compose.yml", "docker-compose.yml", "docker-compose.yaml"]) {
    const file = Bun.file(join(root, name));
    if (await file.exists()) {
      compose = await file.text();
      break;
    }
  }
  return domainFromProject(packageJson.name, compose);
}

export async function resolveDomain(current?: ClientConfig): Promise<string> {
  const known = setupDomain(options.domain, current?.domain, await inferredDomain());
  if (known) return known;
  if (agentRun || options.yes) throw new Error("App domain could not be inferred.\n\nAgent: ask user for the app domain, then run bun ship:setup --domain <domain>");
  const answer = await text({
    message: "App domain",
    placeholder: "example.com",
    validate: (value) => value && DOMAIN.test(value) ? undefined : "Use a lowercase public hostname",
  });
  if (isCancel(answer)) throw new Error("setup cancelled");
  return answer;
}
