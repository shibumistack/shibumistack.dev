// Ship client self-update from the reviewed latest source.
// updateShipClient rewrites import.meta.path, so it only makes sense in the
// built single-file client (scripts/ship.ts), never when running src/ship.

import { confirm, intro, isCancel, log, outro } from "@clack/prompts";
import { chmod, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseShipArgs } from "./args";
import { CURRENT_SOURCE, LATEST_SOURCE, root } from "./config";
import type { ShipOptions } from "./types";
import { isAgentExecution } from "./ui";

export function immutableShipSource(source: string): string | undefined {
  return /const CURRENT_SOURCE = "(https:\/\/shibumistack\.dev\/ship\/v\d+\.ts)";/.exec(source)?.[1];
}

export function shouldCheckForShipUpdate(value: ShipOptions): boolean {
  return !(value.setup || value.update || value.rollback || value.logs || value.status || value.dev || value.webhook);
}

export async function runLatestShipClient(args: string[]): Promise<boolean> {
  if (process.env.SHIBUMI_SHIP_LATEST === "1") return false;
  let parsed: ShipOptions;
  try {
    parsed = parseShipArgs(args);
  } catch {
    return false;
  }
  if (!shouldCheckForShipUpdate(parsed)) return false;

  const sourcePath = join(root, "scripts/ship.ts");
  let current: string;
  let latest: string;
  try {
    current = await readFile(sourcePath, "utf8");
    const [latestResponse, reviewedResponse] = await Promise.all([
      fetch(LATEST_SOURCE, { headers: { accept: "text/plain" } }),
      fetch(CURRENT_SOURCE, { headers: { accept: "text/plain" } }),
    ]);
    if (!latestResponse.ok || !reviewedResponse.ok || await reviewedResponse.text() !== current) return false;
    latest = await latestResponse.text();
    if (latest === current || !latest.startsWith("#!/usr/bin/env bun") || !latest.includes("export function runShipCli")) return false;
    const immutable = immutableShipSource(latest);
    if (!immutable) return false;
    const immutableResponse = await fetch(immutable, { headers: { accept: "text/plain" } });
    if (!immutableResponse.ok || await immutableResponse.text() !== latest) return false;
  } catch {
    return false;
  }

  const latestVersion = immutableShipSource(latest)?.match(/v(\d+)\.ts$/)?.[1] ?? "latest";
  if (!(parsed.yes || isAgentExecution())) {
    const accepted = await confirm({
      message: `Ship client v${latestVersion} is available. Use it now and save it after a successful deployment?`,
      initialValue: true,
    });
    if (isCancel(accepted) || !accepted) return false;
  }

  log.info(`Using ship client v${latestVersion} for this deployment`);
  const temporaryDirectory = await mkdtemp("/tmp/shibumi-ship-client-");
  const temporarySource = join(temporaryDirectory, "ship.ts");
  try {
    await writeFile(temporarySource, latest, { mode: 0o644 });
    const child = Bun.spawn([process.execPath, temporarySource, ...args], {
      cwd: root,
      env: { ...process.env, SHIBUMI_SHIP_LATEST: "1" },
      stdin: "inherit",
      stdout: "inherit",
      stderr: "inherit",
    });
    const exitCode = await child.exited;
    if (exitCode !== 0) {
      process.exitCode = exitCode;
      return true;
    }
    let sourceUnchanged = false;
    try {
      sourceUnchanged = await readFile(sourcePath, "utf8") === current;
    } catch {}
    if (sourceUnchanged) {
      const temporaryUpdate = `${sourcePath}.tmp-${process.pid}`;
      await writeFile(temporaryUpdate, latest, { mode: 0o644 });
      await chmod(temporaryUpdate, 0o644);
      await rename(temporaryUpdate, sourcePath);
      log.success(`Updated scripts/ship.ts to v${latestVersion}. Review and commit it.`);
    }
    return true;
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
}

export async function updateShipClient(): Promise<void> {
  intro("渋み  ship update");
  const response = await fetch(LATEST_SOURCE, { headers: { accept: "text/plain" } });
  if (!response.ok) throw new Error(`ship client returned HTTP ${response.status}`);
  const source = await response.text();
  if (!source.startsWith("#!/usr/bin/env bun") || !source.includes("export function runShipCli")) {
    throw new Error("downloaded ship client is invalid");
  }
  const current = await readFile(import.meta.path, "utf8");
  if (source === current) {
    outro("Ship client is current");
    return;
  }
  const reviewed = await fetch(CURRENT_SOURCE, { headers: { accept: "text/plain" } });
  if (!reviewed.ok || await reviewed.text() !== current) {
    throw new Error(`scripts/ship.ts contains owned changes.\n\nNext: review and merge ${LATEST_SOURCE} manually.`);
  }
  const temporary = `${import.meta.path}.tmp-${process.pid}`;
  await writeFile(temporary, source, { mode: 0o644 });
  await chmod(temporary, 0o644);
  await rename(temporary, import.meta.path);
  outro("Ship client updated. Review and commit scripts/ship.ts.");
}
