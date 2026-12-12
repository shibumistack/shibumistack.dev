/**
 * Project-owned client for shibumi-server.
 *
 * `bun ship:setup` connects this repository to one server and registers the
 * app. Later, `bun ship` checks local work, pushes one commit, triggers it
 * over SSH, and follows status until the app is healthy. `bun ship:webhook`
 * is the opt-in for push-to-deploy; `--off` reverses it.
 *
 * Commit this file and shibumi-server.json. SSH targets stay in machine-local
 * Shibumi config. Webhook secrets stay on the server and pass directly to GitHub CLI.
 */

import { cancel } from "@clack/prompts";
import { runShipCli } from "./cli";
import { runLatestShipClient } from "./update";

export type { StaticSiteConfig } from "./types";
export { appIdForDomain, clientSettingsPath, deploymentModeForTrigger, validateConfig } from "./config";
export { formatDuration, isAgentExecution, latestDeployDuration, shouldAnimateProgress, supportsTerminalColor } from "./ui";
export { parseShipArgs } from "./args";
export { runShipCli } from "./cli";
export { protectedPushBlocked } from "./git";
export { domainFromProject, repositoryFromRemote, repositoryNameFromProject, setupDomain } from "./project";
export { composeFileFromTracked, deploymentFileTemplates, deploymentPlanLine, missingComposeMessage } from "./compose";
export { prepareStaticContext, staticComposeLabels, staticConfigFromCompose, staticDeploymentFileTemplates, staticHttpdConf, staticOutputDirProblem, staticServerSource } from "./static";
export { matchingWebhook, shouldTriggerRedeploy } from "./webhook";
export { composeFrontend, dockerCredentialHelpers, prebuiltImage, prebuiltLabels, removeDockerCredentialHelper, stripDockerDesktopLinks } from "./docker";
export { canFollowDeployment, deploymentStatusSummary, parseDeployStatus, terminalHistory } from "./status";
export { setupPlanLines } from "./setup";
export { runShip } from "./deploy";
export { formatDevStartup } from "./dev";
export { immutableShipSource, shouldCheckForShipUpdate } from "./update";

if (import.meta.main) {
  runLatestShipClient(process.argv.slice(2)).then((ranLatest) => {
    if (!ranLatest) runShipCli();
  }).catch((error) => {
    cancel(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
