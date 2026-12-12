// Git and GitHub operations: setup commits, branch protection, env-file
// hygiene, and repository creation.

import { log } from "@clack/prompts";
import { join } from "node:path";
import { options } from "./cli";
import { root } from "./config";
import { type ProjectFacts, repositoryFromRemote } from "./project";
import { git, run } from "./run";
import { approvePlanned } from "./setup";
import type { ClientConfig } from "./types";
import { ensureGitHubAuth } from "./webhook";

const setupFiles = ["package.json", "bun.lock", "scripts/ship.ts", "shibumi-server.json"];

export type SetupCommit = "none" | "committed" | "declined";

export async function offerSetupCommit(config: ClientConfig): Promise<SetupCommit> {
  const changed: string[] = [];
  for (const file of setupFiles) {
    const status = await run(["git", "status", "--porcelain", "--", file]);
    if (status.stdout.trim()) changed.push(file);
  }
  if (changed.length === 0) return "none";
  const updateOnly = changed.length === 1 && changed[0] === "scripts/ship.ts";
  if (await githubBranchIsProtected(config)) {
    log.warn(`Branch ${config.branch} is protected. Ship will not commit setup changes directly.\nNext: git switch -c shibumi/setup, commit the Shibumi files, then open a pull request.`);
    return "declined";
  }
  const trackedConfig = (await run(["git", "ls-files", "--error-unmatch", "shibumi-server.json"], { allowFailure: true })).exitCode === 0;
  if (!await approvePlanned(updateOnly ? "Commit ship client update now?" : "Commit deployment setup now?")) return "declined";
  await run(["git", "add", "--", ...changed]);
  await run(["git", "commit", "--only", "-m", trackedConfig ? "Update Shibumi deployment" : "Add Shibumi deployment", "--", ...changed], { inherit: true });
  log.success(updateOnly ? "Committed ship client update" : "Committed Shibumi deployment setup");
  return "committed";
}

export function protectedPushBlocked(value: unknown, login?: string, admin = false): boolean | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const protection = value as {
    enforce_admins?: { enabled?: unknown };
    required_pull_request_reviews?: {
      bypass_pull_request_allowances?: { users?: Array<{ login?: unknown }> };
    } | null;
  };
  const reviews = protection.required_pull_request_reviews;
  if (!reviews) return false;
  const bypassed = login && reviews.bypass_pull_request_allowances?.users
    ?.some((user) => user.login === login);
  if (bypassed || (admin && protection.enforce_admins?.enabled === false)) return false;
  return true;
}

const branchProtection = new Map<string, boolean | undefined>();

export async function githubBranchIsProtected(config: ClientConfig): Promise<boolean> {
  const repository = config.repository.slice("github:".length);
  const key = `${repository}#${config.branch}`;
  if (!branchProtection.has(key)) {
    const endpoint = `repos/${repository}/branches/${encodeURIComponent(config.branch)}/protection`;
    try {
      if (Bun.which("gh")) {
        const details = await run(["gh", "api", endpoint], { allowFailure: true });
        if (details.exitCode === 0) {
          const protection: unknown = JSON.parse(details.stdout);
          if (protectedPushBlocked(protection) === false) branchProtection.set(key, false);
          else {
            const [viewer, repo] = await Promise.all([
              run(["gh", "api", "user", "--jq", ".login"], { allowFailure: true }),
              run(["gh", "api", `repos/${repository}`, "--jq", ".permissions.admin"], { allowFailure: true }),
            ]);
            branchProtection.set(key, protectedPushBlocked(
              protection,
              viewer.exitCode === 0 ? viewer.stdout.trim() : undefined,
              repo.exitCode === 0 && repo.stdout.trim() === "true",
            ));
          }
        }
      }
      if (!branchProtection.has(key)) {
        const response = await fetch(`https://api.github.com/${endpoint}`, {
          headers: { Accept: "application/vnd.github+json", "User-Agent": "shibumi-ship" },
          signal: AbortSignal.timeout(5_000),
        });
        branchProtection.set(key, response.status === 404 ? false : response.ok ? protectedPushBlocked(await response.json()) : undefined);
      }
    } catch {
      branchProtection.set(key, undefined);
    }
  }
  return branchProtection.get(key) === true;
}

// A local .env holds exactly what must never reach a repository, and the next
// step of this plan pushes. Templates gitignore it, but an adopted project may
// not, so the pathspec keeps it out of the index no matter what git thinks.
// glob magic on purpose: without it git matches the pathspec with slashes
// fair game, so ":(exclude)*.env.*" also drops src/schema.env.ts and
// src/config.env.json out of the commit. With it, "**/" walks directories and
// "*" stops at the separator, so only real dotenv basenames match.
const ENV_EXCLUDES = [":(exclude,glob)**/.env", ":(exclude,glob)**/.env.*"];
const ENV_GLOBS = [":(glob)**/.env", ":(glob)**/.env.*"];

// The three conventional names for the file that lists the variables and none
// of their values.
const ENV_EXAMPLE_NAMES = [".env.example", ".env.sample", ".env.template"];
const ENV_EXAMPLE_GLOBS = ENV_EXAMPLE_NAMES.map((name) => `:(glob)**/${name}`);

function isEnvExample(path: string): boolean {
  return ENV_EXAMPLE_NAMES.some((name) => path === name || path.endsWith(`/${name}`));
}

async function untrackedEnvFiles(): Promise<string[]> {
  const listed = await run(["git", "ls-files", "--others", "--exclude-standard", "--", ...ENV_GLOBS], { allowFailure: true });
  return listed.stdout.split("\n").filter(Boolean).filter((path) => !isEnvExample(path));
}

// The example files document the variable names and hold none of the values,
// so they ride along after the blanket exclude took them out.
async function addEnvExamples(): Promise<void> {
  const listed = await run(["git", "ls-files", "--others", "--modified", "--exclude-standard", "--", ...ENV_EXAMPLE_GLOBS], { allowFailure: true });
  const examples = [...new Set(listed.stdout.split("\n").filter(Boolean))];
  if (examples.length > 0) await run(["git", "add", "--", ...examples], { allowFailure: true });
}

// The first commit belongs to the user, so create-shibumi never makes one;
// approving the plan is where the user makes it.
export async function commitEverything(message: string): Promise<boolean> {
  const secrets = await untrackedEnvFiles();
  await run(["git", "add", "-A", "--", ".", ...ENV_EXCLUDES]);
  await addEnvExamples();
  if ((await run(["git", "diff", "--cached", "--quiet"], { allowFailure: true })).exitCode === 0) return false;
  const commit = await run(["git", "commit", "-m", message], { inherit: true, allowFailure: true });
  if (commit.exitCode !== 0) throw new Error("git commit failed.\n\nNext: fix the git error above (identity, hooks), then run bun ship:setup.");
  log.success(`Committed: ${message}`);
  if (secrets.length > 0) {
    log.warn(`Left ${secrets.join(", ")} out of the commit.\nNext: add ${secrets.length === 1 ? "it" : "them"} to .gitignore, and set production values with bun ship:env set KEY=VALUE.`);
  }
  return true;
}

// A repository with history gets a path-scoped commit instead, so unrelated
// work in progress is never swept into a deployment commit.
const DEPLOYMENT_FILES = ["Dockerfile", "compose.yaml", "compose.yml", ".dockerignore", "scripts/static-server.ts", "package.json", "bun.lock"];

export async function commitDeploymentFiles(): Promise<boolean> {
  const present: string[] = [];
  for (const file of DEPLOYMENT_FILES) if (await Bun.file(join(root, file)).exists()) present.push(file);
  if (present.length === 0) return false;
  await run(["git", "add", "--", ...present]);
  if ((await run(["git", "diff", "--cached", "--quiet", "--", ...present], { allowFailure: true })).exitCode === 0) return false;
  const commit = await run(["git", "commit", "--only", "-m", "Add deployment configuration", "--", ...present], { inherit: true, allowFailure: true });
  if (commit.exitCode !== 0) throw new Error("git commit failed.\n\nNext: fix the git error above (identity, hooks), then run bun ship:setup.");
  log.success("Committed deployment configuration");
  return true;
}

// No GitHub origin is not an error: setup offers to create the repository.
// Private by default; --public opts out. There is no visibility question.
export async function createGitHubRepository(facts: ProjectFacts): Promise<string> {
  if (!Bun.which("gh")) {
    throw new Error("Creating the GitHub repository needs the GitHub CLI.\n\nNext: install gh from https://cli.github.com, or add an origin remote yourself, then run bun ship:setup.");
  }
  await ensureGitHubAuth();
  const created = await run([
    "gh", "repo", "create", facts.name, options.publicRepo ? "--public" : "--private",
    "--source", ".", "--remote", "origin", "--push",
  ], { allowFailure: true });
  if (created.exitCode !== 0) {
    throw new Error(`${created.stderr.trim() || "gh repo create failed"}\n\nNext: create the repository yourself, add it as origin, then run bun ship:setup.`);
  }
  const origin = repositoryFromRemote(await git("remote", "get-url", "origin"));
  log.success(`Created ${options.publicRepo ? "public" : "private"} repo ${origin} and pushed ${facts.branch}`);
  return origin;
}

export async function githubOwner(): Promise<string | undefined> {
  if (!Bun.which("gh")) return undefined;
  const login = await run(["gh", "api", "user", "--jq", ".login"], { allowFailure: true });
  return login.exitCode === 0 && login.stdout.trim() ? login.stdout.trim() : undefined;
}
