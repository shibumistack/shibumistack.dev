// CLI dispatch. `options` and `agentRun` live here because runShipCli
// assigns them, and ES module bindings are read-only to importers.

import { cancel } from "@clack/prompts";
import { parseShipArgs } from "./args";
import { rollbackShip, runShip } from "./deploy";
import { runDev } from "./dev";
import { runEnv } from "./env";
import { showLogs, showStatus } from "./status";
import type { ShipOptions } from "./types";
import { isAgentExecution } from "./ui";
import { updateShipClient } from "./update";
import { runWebhook } from "./webhook";

export let options: ShipOptions = { setup: false, update: false, rollback: false, logs: false, status: false, dev: false, webhook: false, off: false, rebuild: false, yes: false, interactive: false, publicRepo: false, staticSite: false, spa: false };
export let agentRun = false;

export function runShipCli(): void {
  const rawArgs = process.argv.slice(2);
  if (rawArgs[0] === "--env") {
    agentRun = isAgentExecution();
    runEnv(rawArgs.slice(1)).catch((error) => {
      cancel(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    });
    return;
  }
  try {
    options = parseShipArgs(process.argv.slice(2));
    agentRun = isAgentExecution();
  } catch (error) {
    cancel(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
    return;
  }
  const action = options.update ? updateShipClient()
    : options.rollback ? rollbackShip()
    : options.logs ? showLogs()
    : options.status ? showStatus()
    : options.dev ? runDev()
    : options.webhook ? runWebhook()
    : runShip();
  action.catch((error) => {
    cancel(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
