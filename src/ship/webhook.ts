// Opt-in GitHub push-to-deploy webhook (`bun ship:webhook`, `--off`).

import { intro, log, outro } from "@clack/prompts";
import { writeFile } from "node:fs/promises";
import { agentRun, options } from "./cli";
import { configPath, deploymentModeForTrigger, readConfig, SERVER_CLI, validateConfig } from "./config";
import { offerSetupCommit } from "./git";
import { run } from "./run";
import { projectTarget } from "./server";
import { closeSshControl, ssh } from "./ssh";
import type { ClientConfig } from "./types";
import { approve, explain } from "./ui";

export function shouldTriggerRedeploy(trigger: ClientConfig["trigger"], ahead: number): boolean {
  return trigger === "ship" || ahead === 0;
}

interface GitHubWebhook { id: number; active: boolean; needsRepair: boolean }

export function matchingWebhook(value: unknown, webhookUrl: string): GitHubWebhook | undefined {
  if (!Array.isArray(value)) return undefined;
  const hook = value.find((item) => item && typeof item === "object"
    && (item as { config?: { url?: unknown } }).config?.url === webhookUrl) as { id?: unknown; active?: unknown; last_response?: { code?: unknown } } | undefined;
  if (!hook || typeof hook.id !== "number" || typeof hook.active !== "boolean") return undefined;
  const code = hook.last_response?.code;
  return { id: hook.id, active: hook.active, needsRepair: !hook.active || (typeof code === "number" && code !== 0 && (code < 200 || code >= 300)) };
}

export async function ensureGitHubAuth(): Promise<void> {
  const status = await run(["gh", "auth", "status", "-h", "github.com"], { allowFailure: true });
  if (status.exitCode === 0) return;
  explain("GitHub sign-in required", "GitHub CLI stores your credentials. Shibumi never reads them.");
  if (agentRun || options.yes) throw new Error("GitHub sign-in required.\n\nAgent: ask user to run gh auth login -h github.com -p https -w, then retry.");
  if (!await approve("Sign in to GitHub now?")) throw new Error("Next: run gh auth login -h github.com -p https -w, then rerun this command.");
  const login = await run(["gh", "auth", "login", "-h", "github.com", "-p", "https", "-w"], { inherit: true, allowFailure: true });
  if (login.exitCode !== 0 || (await run(["gh", "auth", "status", "-h", "github.com"], { allowFailure: true })).exitCode !== 0) {
    throw new Error("GitHub sign-in did not complete.\n\nNext: run gh auth login -h github.com -p https -w, then rerun this command.");
  }
}

async function authorizeWebhookAccess(): Promise<void> {
  explain("GitHub webhook access required", "GitHub CLI needs admin:repo_hook to create or repair this repository webhook.");
  if (agentRun || options.yes) throw new Error("GitHub webhook access required.\n\nAgent: ask user to run gh auth refresh -h github.com -s admin:repo_hook, then retry.");
  if (!await approve("Authorize webhook access now?")) throw new Error("Next: run gh auth refresh -h github.com -s admin:repo_hook, then rerun bun ship:webhook.");
  const refresh = await run(["gh", "auth", "refresh", "-h", "github.com", "-s", "admin:repo_hook"], { inherit: true, allowFailure: true });
  if (refresh.exitCode !== 0) throw new Error("GitHub webhook authorization did not complete.\n\nNext: run gh auth refresh -h github.com -s admin:repo_hook, then rerun bun ship:webhook.");
}

async function findWebhook(config: ClientConfig): Promise<GitHubWebhook | undefined> {
  const repository = config.repository.slice("github:".length);
  await ensureGitHubAuth();
  let hooks = await run(["gh", "api", `repos/${repository}/hooks?per_page=100`], { allowFailure: true });
  if (hooks.exitCode !== 0) {
    await authorizeWebhookAccess();
    hooks = await run(["gh", "api", `repos/${repository}/hooks?per_page=100`], { allowFailure: true });
  }
  if (hooks.exitCode !== 0) throw new Error(`${hooks.stderr.trim() || "GitHub CLI could not read repository webhooks"}\n\nNext: confirm repository admin access, then rerun bun ship:webhook.`);
  return matchingWebhook(JSON.parse(hooks.stdout), config.webhookUrl);
}

// Fetch the secret only when GitHub needs it. It moves through process memory
// from server output to `gh` input and is never printed or written locally.
// Returns true when this run created the hook, which is the only case where
// a later failure may take it back down.
async function ensureWebhook(config: ClientConfig, target: string, assumeApproved = false): Promise<boolean> {
  const existing = await findWebhook(config);
  if (existing && !existing.needsRepair) {
    log.success("GitHub webhook is active");
    return false;
  }
  const repository = config.repository.slice("github:".length);
  explain(
    existing ? "GitHub webhook needs repair" : "GitHub webhook is missing",
    `Repository  ${repository}\nPayload URL ${config.webhookUrl}\nEvents      push\n\nThe secret travels from server to GitHub CLI through memory only.`,
  );
  if (!existing && !assumeApproved && !await approve("Create webhook with GitHub CLI?")) throw new Error(`Next: review ${config.webhookUrl} at https://github.com/${repository}/settings/hooks`);
  if (existing) log.info("Refreshing webhook secret from server configuration");
  const secretResult = await ssh(target, ["env", "SHIBUMI_SKIP_UPDATE_CHECK=1", SERVER_CLI, "webhook-secret", config.appId]);
  const secretValue: unknown = JSON.parse(secretResult.stdout);
  const secret = secretValue && typeof secretValue === "object" ? (secretValue as { secret?: unknown }).secret : undefined;
  if (typeof secret !== "string" || !/^[a-f0-9]{64}$/.test(secret)) throw new Error("server returned an invalid webhook secret");
  const args = existing
    ? ["gh", "api", "-X", "PATCH", `repos/${repository}/hooks/${existing.id}/config`, "--input", "-"]
    : ["gh", "api", "-X", "POST", `repos/${repository}/hooks`, "--input", "-"];
  const input = existing
    ? JSON.stringify({ secret })
    : JSON.stringify({ name: "web", active: true, events: ["push"], config: { url: config.webhookUrl, content_type: "json", insecure_ssl: "0", secret } });
  let result = await run(args, { input, allowFailure: true });
  if (result.exitCode !== 0) {
    await authorizeWebhookAccess();
    result = await run(args, { input, allowFailure: true });
  }
  if (result.exitCode !== 0) throw new Error(`${result.stderr.trim() || "GitHub CLI could not configure webhook"}\n\nNext: confirm repository admin access, then rerun bun ship:webhook.`);
  const hookId = existing?.id ?? (JSON.parse(result.stdout) as { id?: unknown }).id;
  if (typeof hookId !== "number") throw new Error("GitHub returned an invalid webhook");
  if (existing && !existing.active) {
    result = await run(["gh", "api", "-X", "PATCH", `repos/${repository}/hooks/${hookId}`, "--input", "-"], {
      input: JSON.stringify({ active: true, events: ["push"] }), allowFailure: true,
    });
    if (result.exitCode !== 0) throw new Error(`${result.stderr.trim() || "GitHub CLI could not enable webhook"}\n\nNext: confirm repository admin access, then rerun bun ship:webhook.`);
  }
  const ping = await run(["gh", "api", "-X", "POST", `repos/${repository}/hooks/${hookId}/pings`], { allowFailure: true });
  if (ping.exitCode !== 0) throw new Error(`${ping.stderr.trim() || "GitHub CLI could not test webhook"}\n\nNext: review https://github.com/${repository}/settings/hooks.`);
  for (let attempt = 0; attempt < 10; attempt += 1) {
    await Bun.sleep(1_000);
    const checked = await run(["gh", "api", `repos/${repository}/hooks/${hookId}`], { allowFailure: true });
    if (checked.exitCode === 0 && (JSON.parse(checked.stdout) as { last_response?: { code?: unknown } }).last_response?.code === 200) {
      log.success(existing ? "GitHub webhook repaired and tested" : "GitHub webhook created and tested");
      return !existing;
    }
  }
  throw new Error(`GitHub webhook is configured but not reachable yet.\n\nNext: confirm ${config.domain} DNS and TLS, then run bun ship:webhook. For proxied Cloudflare domains, use Full (strict) SSL/TLS mode. Prefer deploying with bun ship? Run bun ship:webhook --off.\n\nGitHub: https://github.com/${repository}/settings/hooks`);
}

async function disableWebhook(config: ClientConfig, assumeApproved = false): Promise<void> {
  const repository = config.repository.slice("github:".length);
  const settings = `https://github.com/${repository}/settings/hooks`;
  if (!Bun.which("gh") || (await run(["gh", "auth", "status", "-h", "github.com"], { allowFailure: true })).exitCode !== 0) {
    log.warn(`Direct shipping enabled. GitHub webhook cleanup skipped because GitHub CLI is not authenticated.\nNext: disable ${config.webhookUrl} at ${settings}, or rerun bun ship:webhook --off after GitHub sign-in.`);
    return;
  }
  const hooks = await run(["gh", "api", `repos/${repository}/hooks?per_page=100`], { allowFailure: true });
  if (hooks.exitCode !== 0) {
    log.warn(`Direct shipping enabled. GitHub webhook cleanup could not reach GitHub.\nNext: disable ${config.webhookUrl} at ${settings}, or rerun bun ship:webhook --off later.`);
    return;
  }
  const existing = matchingWebhook(JSON.parse(hooks.stdout), config.webhookUrl);
  if (!existing || !existing.active) {
    log.success("GitHub webhook is disabled");
    return;
  }
  if (!assumeApproved) {
    explain("Disable deploy-on-push", `Repository  ${repository}\nPayload URL ${config.webhookUrl}\n\nGit pushes will stop changing production. Run bun ship to deploy.`);
    if (!await approve("Disable GitHub webhook?")) throw new Error("webhook change cancelled");
  }
  const result = await run(["gh", "api", "-X", "PATCH", `repos/${repository}/hooks/${existing.id}`, "--input", "-"], {
    input: JSON.stringify({ active: false }), allowFailure: true,
  });
  if (result.exitCode !== 0) {
    log.warn(`Direct shipping enabled. GitHub webhook cleanup failed.\nNext: disable ${config.webhookUrl} at ${settings}, or rerun bun ship:webhook --off later.`);
    return;
  }
  log.success("GitHub webhook disabled");
}

export async function setDeploymentMode(config: ClientConfig, target: string, trigger: ClientConfig["trigger"]): Promise<ClientConfig> {
  const mode = deploymentModeForTrigger(trigger);
  if (config.deploymentMode === mode) return config;
  const changed = await ssh(target, [
    "env", "SHIBUMI_SKIP_UPDATE_CHECK=1", SERVER_CLI, "deployment-mode", config.appId, mode,
  ], { allowFailure: true });
  if (changed.exitCode !== 0) throw new Error(`${changed.stderr.trim() || `could not enable ${mode} deployments`}\n\nNext: update shibumi-server, then rerun bun ship:setup.`);
  const downloaded = await ssh(target, [
    "env", "SHIBUMI_SKIP_UPDATE_CHECK=1", SERVER_CLI, "client-config", config.appId, "--server-hostname", config.server.hostname,
  ]);
  return { ...validateConfig(JSON.parse(downloaded.stdout)), trigger };
}

// Opt-in push-to-deploy. Setup never creates a webhook: with the default
// `bun ship` trigger it buys nothing, and it costs a GitHub sign-in plus an
// admin:repo_hook grant. This command pays that cost only when asked, and
// --off reverses both halves (webhook and trigger).
export async function runWebhook(): Promise<void> {
  intro(`渋み  ship webhook${options.off ? " --off" : ""}`);
  try {
    const config = await readConfig();
    if (!config) throw new Error("Shibumi setup is missing.\n\nNext: run bun ship:setup.");
    const target = await projectTarget(config);
    if (options.off) {
      // Runs whatever the recorded trigger says: a hook can outlive the
      // trigger that installed it, and that hook is the thing to switch off.
      const updated = config.trigger === "github-push"
        ? await setDeploymentMode({ ...config, trigger: "ship" }, target, "ship")
        : config;
      await writeFile(configPath, `${JSON.stringify(updated, null, 2)}\n`);
      await disableWebhook(updated, true);
      await offerSetupCommit(updated);
      outro("Pushes no longer deploy. Deploys run on: bun ship");
      return;
    }
    if (!Bun.which("gh")) throw new Error("Push-to-deploy needs the GitHub CLI.\n\nNext: install gh from https://cli.github.com, then run bun ship:webhook.");
    const already = config.trigger === "github-push";
    explain(
      already ? "Push-to-deploy: repair" : "Push-to-deploy",
      `Every push to ${config.branch} deploys ${config.domain} automatically.\nThe webhook secret travels from server to GitHub CLI through memory only.`,
    );
    await ensureGitHubAuth();
    if (!await approve(already ? "Repair the webhook and keep push-to-deploy?" : "Install webhook and switch to push-to-deploy?")) {
      throw new Error("Next: run bun ship:webhook when you want pushes to deploy.");
    }
    // Hook first, then the trigger: if the trigger switch fails, the hook is
    // taken back down, so an active hook always means trigger github-push.
    const created = await ensureWebhook(config, target, true);
    let updated: ClientConfig;
    try {
      updated = await setDeploymentMode({ ...config, trigger: "github-push" }, target, "github-push");
    } catch (error) {
      // Only undo what this run did: a hook that was already there (repair
      // path) stays, and its project keeps deploying on push.
      if (created) await disableWebhook(config, true);
      throw error;
    }
    await writeFile(configPath, `${JSON.stringify(updated, null, 2)}\n`);
    await offerSetupCommit(updated);
    outro(`git push origin ${updated.branch} now deploys. Undo: bun ship:webhook --off`);
  } finally {
    await closeSshControl();
  }
}
