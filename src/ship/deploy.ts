// `bun ship`: preflight checks, push, trigger, follow; and rollback.

import { cancel, confirm, intro, isCancel, log, outro, text } from "@clack/prompts";
import { agentRun, options } from "./cli";
import { COMMIT, readConfig, SERVER_CLI } from "./config";
import { buildAndUpload, localBuildFrontend } from "./docker";
import { githubBranchIsProtected, offerSetupCommit } from "./git";
import { git, run } from "./run";
import { projectTarget } from "./server";
import { inferredProject, pushSetupCommit, setup } from "./setup";
import { closeSshControl, ssh } from "./ssh";
import { canFollowDeployment, completeCutover, estimatedDeployDuration, followStatus, parseDeployStatus } from "./status";
import type { ClientConfig } from "./types";
import { accent, approve, formatDuration, spinner } from "./ui";
import { shouldTriggerRedeploy } from "./webhook";

// Refuse ambiguous deploys: wrong origin, wrong branch, dirty work, or remote
// work not present locally. Run project-owned checks before every deployment.
async function preflight(config: ClientConfig): Promise<number> {
  const project = await inferredProject();
  if (`github:${project.repository}` !== config.repository) throw new Error(`origin does not match ${config.repository}`);
  if (project.branch !== config.branch) throw new Error(`current branch must be ${config.branch}`);
  const status = await git("status", "--short");
  if (status) {
    const canPrompt = !options.yes && !agentRun && Boolean(process.stdin.isTTY) && Boolean(process.stdout.isTTY);
    if (!canPrompt) {
      throw new Error(`Ship paused: working tree has uncommitted changes.\n\n${status}\n\nNext: commit or stash these changes, then run bun ship.`);
    }
    const rawPorcelain = (await run(["git", "status", "--porcelain", "-z"])).stdout;
    const entries = rawPorcelain.split("\0").filter(Boolean);
    const stageable: string[] = [];
    const skippedEnv: string[] = [];
    let hasUntracked = false;
    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      const xy = entry.slice(0, 2);
      const path = entry.slice(3);
      if (xy.startsWith("R") || xy.startsWith("C")) i += 1;
      const base = path.split("/").pop() ?? path;
      if (/^\.env(?:\.|$)/.test(base) && !/^\.env\.(?:example|sample)$/.test(base)) {
        skippedEnv.push(path);
        continue;
      }
      if (xy === "??") hasUntracked = true;
      stageable.push(path);
    }
    log.warn(`Working tree has uncommitted changes:\n${status}`);
    if (skippedEnv.length > 0) {
      log.warn(`Skipping local env file(s) so secrets are never committed: ${skippedEnv.join(", ")}`);
    }
    if (stageable.length === 0) {
      throw new Error("Only local env files are uncommitted. Add them to .gitignore, then run bun ship.");
    }
    const commitNow = await confirm({
      message: "Commit these changes and ship?",
      initialValue: !hasUntracked,
    });
    if (isCancel(commitNow) || !commitNow) {
      throw new Error(`Ship paused: working tree has uncommitted changes.\n\nNext: commit or stash these changes, then run bun ship.`);
    }
    const message = await text({
      message: "Commit message",
      placeholder: "Update app",
      validate: (value) => (value?.trim() ? undefined : "Enter a commit message"),
    });
    if (isCancel(message)) {
      throw new Error("Ship cancelled.");
    }
    await run(["git", "add", "--", ...stageable]);
    await run(["git", "commit", "-m", message.trim()]);
    log.success(`Committed ${stageable.length} file${stageable.length === 1 ? "" : "s"}`);
  }

  const progress = spinner();
  progress.start(`Fetching origin/${config.branch}`);
  await run(["git", "fetch", "origin", config.branch]);
  const counts = (await git("rev-list", "--left-right", "--count", `HEAD...origin/${config.branch}`)).split(/\s+/).map(Number);
  if (counts[1] > 0) {
    progress.stop("Branch is behind or diverged", 1);
    throw new Error(`pull origin/${config.branch} before shipping`);
  }
  if (counts[0] > 0 && await githubBranchIsProtected(config)) {
    progress.stop(`${config.branch} is protected`, 1);
    throw new Error(`Ship cannot push ${counts[0]} local commit${counts[0] === 1 ? "" : "s"} directly to protected branch ${config.branch}.\n\nNext: push a feature branch, merge its pull request, update local ${config.branch}, then run bun ship.`);
  }
  progress.stop(counts[0] > 0
    ? `${counts[0]} commit${counts[0] === 1 ? "" : "s"} ready to push`
    : "Current commit already pushed and ready to deploy");

  const scripts = project.packageJson.scripts ?? {};
  for (const name of ["test", "check"]) {
    if (typeof scripts[name] !== "string") continue;
    const check = spinner();
    check.start(`Running bun run ${name}`);
    const result = await run(["bun", "run", name], { allowFailure: true });
    if (result.exitCode !== 0) {
      check.stop(`${name} failed`, 1);
      process.stderr.write(result.stderr || result.stdout);
      throw new Error(`bun run ${name} failed`);
    }
    check.stop(`${name} passed`);
  }
  return counts[0];
}

export async function rollbackShip(): Promise<void> {
  intro("渋み  ship rollback");
  try {
    const config = await readConfig();
    if (!config) throw new Error("Shibumi setup is missing.\n\nNext: run bun ship:setup.");
    const target = await projectTarget(config);
    const status = await ssh(target, [
      "env", "SHIBUMI_SKIP_UPDATE_CHECK=1", SERVER_CLI, "status", config.appId, "--json",
    ], { allowFailure: true });
    if (status.exitCode === 0 && status.stdout.trim() && status.stdout.trim() !== "null") {
      const current = parseDeployStatus(JSON.parse(status.stdout))!;
      if (current.state === "accepted" || current.state === "running") {
        throw new Error(`Deployment ${current.commit?.slice(0, 7) ?? ""} is still ${current.state}.\n\nNext: wait for it to finish, then retry bun ship --rollback.`);
      }
    }
    if (!await approve(`Restore the previous retained image for ${config.domain}?`)) {
      cancel("Rollback cancelled");
      return;
    }
    const startedAt = Date.now();
    const progress = spinner();
    progress.start("Restoring previous image");
    const rollback = await ssh(target, [
      "env", "SHIBUMI_SKIP_UPDATE_CHECK=1", SERVER_CLI, "rollback", config.appId, "--yes",
    ], { allowFailure: true });
    if (rollback.exitCode !== 0) {
      progress.stop("Rollback failed", 1);
      throw new Error(rollback.stderr.trim() || rollback.stdout.trim() || "server rollback failed");
    }
    progress.stop(`Rolled back in ${formatDuration(Date.now() - startedAt)}`);
    outro(`https://${config.domain}`);
  } finally {
    await closeSshControl();
  }
}

// Setup exits after configuration changes so user can review and commit them.
// Normal ship reaches push only when configuration is already stable.
export async function runShip(): Promise<void> {
  intro("渋み  ship");
  try {
    const forceSetup = options.setup;
    const result = await setup(forceSetup);
    if (!result) return;
    // ship:setup already committed and pushed; asking again would prompt
    // twice and, on a decline, commit without pushing.
    const setupCommit = result.setupCommit ?? await offerSetupCommit(result.config);
    if (setupCommit === "declined") {
      outro(`${accent("Next:")} review and commit Shibumi setup files, then run bun ship.`);
      return;
    }
    const firstRun = forceSetup || result.changed;
    if (firstRun) {
      // Setup succeeded with everything committed, so the first deploy is one
      // Enter away. Offer it here instead of ending on "Next: bun ship".
      // Only for direct-ship triggers in an interactive run: github-push
      // deploys on push, and agent runs never reach setup.
      const shipNow = result.config.trigger === "ship" && !agentRun && process.stdin.isTTY && process.stdout.isTTY
        ? await confirm({ message: "Ship now?", initialValue: true })
        : false;
      if (shipNow !== true || isCancel(shipNow)) {
        // A commit made just above still has to reach origin; leaving here
        // must not leave "commit and push" half done.
        if (setupCommit === "committed") await pushSetupCommit(result.config.branch);
        outro(result.config.trigger === "github-push"
          ? `${accent("Next:")} git push origin ${result.config.branch} to deploy`
          : `${accent("Next:")} bun ship\n      Prefer push-to-deploy? bun ship:webhook`);
        return;
      }
    }
    const compose = await localBuildFrontend(result.config);
    const estimateMs = await estimatedDeployDuration(result.config, result.target);
    const startedAt = Date.now();
    const ahead = await preflight(result.config);
    const commit = await git("rev-parse", "HEAD");
    if (!COMMIT.test(commit)) throw new Error("cannot determine shipped commit");
    await buildAndUpload(result.config, result.target, commit, compose);
    if (ahead > 0) await run(["git", "push", "origin", result.config.branch], { inherit: true });
    if (shouldTriggerRedeploy(result.config.trigger, ahead)) {
      const redeploy = await ssh(result.target, [
        "env", "SHIBUMI_SKIP_UPDATE_CHECK=1", SERVER_CLI, "redeploy", result.config.appId, commit,
      ], { allowFailure: true });
      if (redeploy.exitCode !== 0) {
        const current = await ssh(result.target, [
          "env", "SHIBUMI_SKIP_UPDATE_CHECK=1", SERVER_CLI, "status", result.config.appId, "--commit", commit, "--json",
        ], { allowFailure: true });
        const status = current.exitCode === 0 && current.stdout.trim() && current.stdout.trim() !== "null"
          ? parseDeployStatus(JSON.parse(current.stdout))
          : undefined;
        if (!canFollowDeployment(status, commit)) throw new Error(redeploy.stderr.trim() || "redeploy request failed");
        log.info("Deployment already running for this commit. Following its progress.");
      }
    }
    await followStatus(result.config, result.target, commit, estimateMs);
    const changed = await completeCutover(result.config, result.target);
    if (changed) log.info("Updated shibumi-server.json after Caddy cutover");
    const complete = spinner();
    complete.start("Finishing ship");
    complete.stop(`Shipped in ${formatDuration(Date.now() - startedAt)} (--rollback if needed)`);
    outro(firstRun && result.config.trigger === "ship"
      ? `Live at https://${result.config.domain}\n      Deploys run on: bun ship. Prefer push-to-deploy? bun ship:webhook`
      : `https://${result.config.domain}`);
  } finally {
    await closeSshControl();
  }
}
