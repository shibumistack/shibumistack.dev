// `bun dev`: local development server on a free port.

import { confirm, isCancel, log, select } from "@clack/prompts";
import { createConnection } from "node:net";
import { readConfig, root } from "./config";
import { run } from "./run";
import { supportsTerminalColor } from "./ui";

function portIsBusy(port: number): Promise<boolean> {
  return new Promise((resolveBusy) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    socket.setTimeout(500);
    socket.once("connect", () => { socket.destroy(); resolveBusy(true); });
    socket.once("timeout", () => { socket.destroy(); resolveBusy(false); });
    socket.once("error", () => resolveBusy(false));
  });
}

export function formatDevStartup(port: number, domain: string | undefined, time: string, color = false): string {
  const paint = (code: string, value: string) => color ? `\x1b[${code}m${value}\x1b[0m` : value;
  const row = (label: string, url: string) => `${paint("2", "┃")} ${label.padEnd(8)} ${paint("34", url)}`;
  return [
    `${paint("38;5;208", "渋み")}  ship dev`,
    row("Local", `http://localhost:${port}/`),
    ...(domain ? [row("Remote", `https://${domain}`)] : []),
    `${paint("2", time)} starting app dev server...`,
  ].join("\n");
}

function localTime(date = new Date()): string {
  return [date.getHours(), date.getMinutes(), date.getSeconds()].map((value) => String(value).padStart(2, "0")).join(":");
}

async function nextFreeLocalPort(start: number): Promise<number | undefined> {
  for (let candidate = start; candidate <= start + 20; candidate += 1) {
    if (!await portIsBusy(candidate)) return candidate;
  }
  return undefined;
}

export async function runDev(): Promise<void> {
  // Dev must work on a fresh scaffold, before any server exists: without
  // setup, fall back to the Shibumi port convention (registered apps get the
  // first free port above 9000) and skip the Remote row.
  const config = await readConfig();
  let port = config?.port ?? 9001;
  if (await portIsBusy(port)) {
    const fallback = await nextFreeLocalPort(port + 1);
    if (!process.stdin.isTTY || !process.stdout.isTTY) {
      if (fallback !== undefined) {
        log.info(`Port ${port} is in use; using ${fallback}`);
        port = fallback;
      } else {
        throw new Error(`Port ${port} is already in use.\n\nNext: stop that process, then run bun dev again.`);
      }
    } else {
      const lsof = Bun.which("lsof");
      const fuser = Bun.which("fuser");
      const found = lsof
        ? await run([lsof, "-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"], { allowFailure: true })
        : fuser
          ? await run([fuser, "-n", "tcp", String(port)], { allowFailure: true })
          : undefined;
      const pids = found
        ? [...new Set(`${found.stdout} ${found.stderr}`.split(/\s+/).filter((value) => /^\d+$/.test(value)).map(Number))]
        : [];
      const details = pids.length > 0
        ? await run(["ps", "-o", "pid=,comm=", "-p", pids.join(",")], { allowFailure: true })
        : undefined;
      log.warn(`Port ${port} is in use${details?.stdout.trim() ? `:\n${details.stdout.trim()}` : ""}`);
      if (fallback !== undefined) {
        const action = await select({
          message: `Port ${port} is busy`,
          options: [
            { value: "fallback", label: `Use port ${fallback} instead` },
            ...(pids.length > 0 ? [{ value: "stop", label: `Stop process on ${port} and take it` }] : []),
            { value: "cancel", label: "Cancel" },
          ],
        });
        if (isCancel(action) || action === "cancel") return;
        if (action === "fallback") {
          port = fallback;
        } else {
          for (const pid of pids) process.kill(pid, "SIGTERM");
          const deadline = Date.now() + 5_000;
          while (await portIsBusy(port) && Date.now() < deadline) await Bun.sleep(100);
          if (await portIsBusy(port)) throw new Error(`Port ${port} did not stop.\n\nNext: stop PID ${pids.join(", ")} manually, then run bun dev again.`);
        }
      } else {
        if (pids.length === 0) throw new Error(`Port ${port} is already in use.\n\nNext: stop that process, then run bun dev again.`);
        const accepted = await confirm({ message: "Stop it and start this project?", initialValue: false });
        if (isCancel(accepted) || !accepted) return;
        for (const pid of pids) process.kill(pid, "SIGTERM");
        const deadline = Date.now() + 5_000;
        while (await portIsBusy(port) && Date.now() < deadline) await Bun.sleep(100);
        if (await portIsBusy(port)) throw new Error(`Port ${port} did not stop.\n\nNext: stop PID ${pids.join(", ")} manually, then run bun dev again.`);
      }
    }
  }
  process.stdout.write(`${formatDevStartup(port, config?.domain, localTime(), supportsTerminalColor())}\n`);
  const child = Bun.spawn([process.execPath, "run", "dev:app"], {
    cwd: root,
    env: { ...process.env, PORT: String(port), SHIBUMI_PORT: String(port) },
    stdin: "inherit",
    stdout: "inherit",
    stderr: "inherit",
  });
  process.exitCode = await child.exited;
}
