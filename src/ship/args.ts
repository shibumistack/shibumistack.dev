// Command-line flag parsing.

import { DOMAIN, SSH_TARGET } from "./config";
import { staticOutputDirProblem } from "./static";
import type { ShipOptions } from "./types";

export function parseShipArgs(args: string[]): ShipOptions {
  const parsed: ShipOptions = { setup: false, update: false, rollback: false, logs: false, status: false, dev: false, webhook: false, off: false, rebuild: false, yes: false, interactive: false, publicRepo: false, staticSite: false, spa: false };
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--") continue;
    if (argument === "--setup") parsed.setup = true;
    else if (argument === "--update") parsed.update = true;
    else if (argument === "--rollback") parsed.rollback = true;
    else if (argument === "--logs") parsed.logs = true;
    else if (argument === "--status") parsed.status = true;
    else if (argument === "--dev") parsed.dev = true;
    else if (argument === "--webhook") parsed.webhook = true;
    else if (argument === "--off") parsed.off = true;
    else if (argument === "--rebuild") parsed.rebuild = true;
    else if (argument === "--yes" || argument === "-y") parsed.yes = true;
    else if (argument === "--interactive") parsed.interactive = true;
    else if (argument === "--public") parsed.publicRepo = true;
    else if (argument === "--static") parsed.staticSite = true;
    else if (argument === "--spa") parsed.spa = true;
    else if (argument === "--no-spa") parsed.noSpa = true;
    else if (argument === "--runtime") parsed.runtime = true;
    else if (argument === "-f" || argument === "--follow") parsed.follow = true;
    else if (argument === "--tail") {
      const value = args[index + 1];
      if (!value || !/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 2_000) {
        throw new Error("--tail must be an integer between 1 and 2000");
      }
      parsed.tail = Number(value);
      index += 1;
    }
    else if (argument === "--server" || argument === "--domain" || argument === "--output-dir" || argument === "--build-script") {
      const value = args[index + 1];
      if (!value || value.startsWith("-")) throw new Error(`${argument} requires a value`);
      if (argument === "--server") parsed.server = value;
      else if (argument === "--domain") parsed.domain = value;
      else if (argument === "--output-dir") parsed.outputDir = value;
      else parsed.buildScript = value;
      index += 1;
    } else throw new Error(`unknown ship option: ${argument}`);
  }
  if ([parsed.setup, parsed.update, parsed.rollback, parsed.logs, parsed.status, parsed.dev, parsed.webhook].filter(Boolean).length > 1) throw new Error("choose only one ship action");
  if (parsed.rebuild && (parsed.setup || parsed.update || parsed.rollback || parsed.logs || parsed.status || parsed.dev || parsed.webhook)) throw new Error("--rebuild applies only to shipping");
  if (parsed.off && !parsed.webhook) throw new Error("--off requires --webhook");
  if ((parsed.runtime || parsed.follow || parsed.tail !== undefined) && !parsed.logs) throw new Error("--runtime, --follow, and --tail require --logs");
  if ((parsed.follow || parsed.tail !== undefined) && !parsed.runtime) throw new Error("--follow and --tail require --runtime");
  if (parsed.interactive && !parsed.setup) throw new Error("--interactive requires --setup");
  if (parsed.publicRepo && !parsed.setup) throw new Error("--public requires --setup");
  if (parsed.interactive && parsed.yes) throw new Error("--interactive and --yes are mutually exclusive");
  if (parsed.spa && parsed.noSpa) throw new Error("--spa and --no-spa are mutually exclusive");
  if ((parsed.staticSite || parsed.outputDir || parsed.buildScript || parsed.spa || parsed.noSpa) && !parsed.setup) throw new Error("--static, --output-dir, --build-script, and --spa require --setup");
  if ((parsed.outputDir || parsed.buildScript || parsed.spa || parsed.noSpa) && !parsed.staticSite) throw new Error("--output-dir, --build-script, and --spa require --static");
  if (parsed.outputDir) {
    const problem = staticOutputDirProblem(parsed.outputDir);
    if (problem) throw new Error(problem);
  }
  if (parsed.buildScript && !/^[A-Za-z0-9][A-Za-z0-9:_-]*$/.test(parsed.buildScript)) throw new Error("--build-script must be a package.json script name");
  if (parsed.server && !SSH_TARGET.test(parsed.server)) throw new Error("--server must be an SSH host or user@host without spaces");
  if (parsed.domain && !DOMAIN.test(parsed.domain)) throw new Error("--domain must be a lowercase public hostname");
  return parsed;
}
