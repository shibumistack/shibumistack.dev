// `bun ship:setup`: plan, confirm once, then configure server and repository.

import { cancel, confirm, isCancel, log } from "@clack/prompts";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { agentRun, options } from "./cli";
import { composeCandidates, composeFileFromTracked, type DeploymentDecision, deploymentPlanLine, missingComposeMessage, otherWorktreeCompose, prepareDeployment, writeDeployment } from "./compose";
import { configPath, readConfig, rememberSshTarget, root } from "./config";
import { commitDeploymentFiles, commitEverything, createGitHubRepository, githubOwner, offerSetupCommit, type SetupCommit } from "./git";
import { domainFromProject, projectFacts, repositoryFromRemote, resolveDomain } from "./project";
import { git, run } from "./run";
import { remoteSetup } from "./server";
import { configuredSshTarget, requestSshTarget } from "./ssh";
import type { ClientConfig } from "./types";
import { approve, explain } from "./ui";
import { setDeploymentMode } from "./webhook";

export function planSetup(): boolean {
  return !options.interactive && !options.yes && !agentRun
    && Boolean(process.stdin.isTTY) && Boolean(process.stdout.isTTY);
}

// Setup asks two questions, shows the plan, and runs it on one confirm. That
// confirm answers exactly the steps the plan enumerated and nothing else:
// anything the plan never named keeps asking for itself, including the GitHub
// sign-in (it opens a browser) and the Caddy cutover (it moves public
// traffic). `--setup --interactive` restores the per-step gates.
let planApproved = false;

export async function approvePlanned(message: string): Promise<boolean> {
  return planApproved ? true : approve(message);
}

// One rendered block instead of six questions. Every line names something
// the single "Run setup?" confirm authorises.
export function setupPlanLines(input: {
  target: string;
  domain: string;
  branch: string;
  newRepository?: string;
  visibility: "private" | "public";
  generate?: string;
  commit: boolean;
  trigger: "ship" | "github-push";
}): string[] {
  return [
    ...(input.generate ? [input.generate] : []),
    ...(input.newRepository ? [`Create ${input.visibility} repo ${input.newRepository}, push ${input.branch}`] : []),
    `Connect to ${input.target}, save target for this project`,
    "Install or upgrade shibumi-server (sudo password once)",
    `Register ${input.domain}`,
    ...(input.commit ? ["Commit and push deployment files"] : []),
    `Deploys run on: ${input.trigger === "github-push" ? `git push origin ${input.branch}` : "bun ship"}`,
  ];
}

export async function inferredProject() {
  const packageJson = JSON.parse(await readFile(join(root, "package.json"), "utf8")) as { name?: unknown; version?: unknown; scripts?: Record<string, unknown> };
  const repository = repositoryFromRemote(await git("remote", "get-url", "origin"));
  const branch = await git("branch", "--show-current");
  if (!branch) throw new Error("ship requires a named Git branch");
  const tracked = (await git("ls-files")).split("\n").filter(Boolean);
  if (composeCandidates(tracked).length === 0) throw new Error(missingComposeMessage(branch, await otherWorktreeCompose()));
  const composeFile = composeFileFromTracked(tracked);
  const compose = await readFile(join(root, composeFile), "utf8");
  const domain = domainFromProject(packageJson.name, compose);
  const service = /^services:\s*\n\s{2}([A-Za-z0-9_.-]+):/m.exec(compose)?.[1] ?? "web";
  const healthPath = /https?:\/\/(?:127\.0\.0\.1|localhost):\d+(\/[^\s"'\\]*)/.exec(compose)?.[1] ?? "/healthz";
  return { packageJson, repository, branch, domain, composeFile, service, healthPath };
}

interface SetupResult {
  config: ClientConfig;
  target: string;
  changed: boolean;
  setupCommit?: SetupCommit;
}

export async function setup(force: boolean): Promise<SetupResult | undefined> {
  let config = await readConfig();
  const first = force || !config;
  const previous = config;
  // Projects set up before ship:webhook existed keep their github-push
  // trigger; new ones deploy on bun ship until ship:webhook says otherwise.
  const trigger = previous?.trigger ?? "ship";
  let deployment: { decision: DeploymentDecision; pending: boolean } | undefined;
  if (first) {
    deployment = await prepareDeployment();
    if (!deployment) return undefined;
  }
  let target = await configuredSshTarget(config?.server.hostname);
  if (!target) target = await requestSshTarget(config?.server.hostname);
  if (!target) throw new Error("SSH server is required");
  if (first && deployment) {
    // Question two of two. Everything after this is plan, confirm, run.
    const domain = await resolveDomain(config);
    const facts = await projectFacts();
    if (!facts.origin && agentRun) {
      throw new Error(`This project has no GitHub origin.\n\nAgent: ask user whether to create a repository for ${facts.name}, then run bun ship:setup -y (add --public for a public repo).`);
    }
    const owner = facts.origin ? undefined : await githubOwner();
    const willCommit = !facts.committed || !facts.composeTracked || facts.dirty || deployment.pending || !previous;
    // Rendered in every mode, prompted in none but a plan run: even under
    // --yes the transcript has to say what this run is about to do.
    explain("Plan", setupPlanLines({
      target,
      domain,
      branch: facts.branch,
      newRepository: facts.origin ? undefined : owner ? `${owner}/${facts.name}` : facts.name,
      visibility: options.publicRepo ? "public" : "private",
      generate: deploymentPlanLine(deployment.decision),
      commit: willCommit,
      trigger,
    }).join("\n"));
    if (planSetup()) {
      const accepted = await confirm({ message: "Run setup?", initialValue: true });
      if (isCancel(accepted) || !accepted) {
        cancel("Setup cancelled. Nothing was changed.");
        return undefined;
      }
      planApproved = true;
    }
    if (deployment.pending) await writeDeployment(deployment.decision);
    // A repository needs a commit before it can be pushed, and registration
    // reads the Compose file out of the committed tree. Each approvePlanned()
    // here is answered by the plan confirm; only --interactive asks again.
    if (!facts.committed) {
      if (!await approvePlanned("Commit this project now?")) throw new Error("Next: commit your project, then run bun ship:setup.");
      await commitEverything("Initial commit");
    } else if (!facts.composeTracked || deployment.pending) {
      if (!await approvePlanned("Commit the deployment files now?")) throw new Error("Next: commit the deployment files, then run bun ship:setup.");
      await commitDeploymentFiles();
    }
    if (!facts.origin) {
      if (!await approvePlanned(`Create ${options.publicRepo ? "public" : "private"} repo ${facts.name} and push ${facts.branch}?`)) {
        throw new Error("Next: create the repository, add it as origin, then run bun ship:setup.");
      }
      await createGitHubRepository(facts);
    }
    config = await remoteSetup(target, domain);
  }
  if (!config) throw new Error("deployment setup did not return client configuration");
  await rememberSshTarget(config.server.hostname, target);
  config = await setDeploymentMode({ ...config, trigger }, target, trigger);
  // Persisting is ship:setup's job. A bare `bun ship` that had to run setup
  // leaves the commit to runShip below, exactly as it did before v48.
  let setupCommit: SetupCommit | undefined;
  if (force) {
    await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`);
    log.success(trigger === "ship"
      ? "Deployments run through bun ship"
      : `Deployments run on every push to ${config.branch}`);
    // The plan said commit and push, so this run does both, and runShip is
    // told the outcome so it never asks the same question twice.
    setupCommit = await offerSetupCommit(config);
    if (setupCommit !== "declined") await pushSetupCommit(config.branch);
  }
  return {
    config,
    target,
    setupCommit,
    changed: !previous || JSON.stringify(previous) !== JSON.stringify(config),
  };
}

export async function pushSetupCommit(branch: string): Promise<void> {
  if ((await run(["git", "remote", "get-url", "origin"], { allowFailure: true })).exitCode !== 0) return;
  const ahead = await run(["git", "rev-list", "--count", `origin/${branch}..HEAD`], { allowFailure: true });
  if (ahead.exitCode === 0 && ahead.stdout.trim() === "0") return;
  const push = await run(["git", "push", "origin", branch], { inherit: true, allowFailure: true });
  if (push.exitCode !== 0) {
    log.warn(`Could not push ${branch}.\nNext: git push origin ${branch}, then run bun ship.`);
    return;
  }
  log.success(`Pushed ${branch} to origin`);
}
