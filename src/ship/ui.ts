// Terminal output: color, agent detection, spinners, confirms, durations.

import { confirm, isCancel, log, spinner as animatedSpinner } from "@clack/prompts";
import { agentRun, options } from "./cli";
import type { HistoryEntry } from "./types";

export function supportsTerminalColor(env: NodeJS.ProcessEnv = process.env, isTTY = Boolean(process.stdout.isTTY)): boolean {
  return isTTY && !("NO_COLOR" in env) && env.TERM !== "dumb";
}

export const accent = (value: string) => supportsTerminalColor()
  ? `\x1b[38;5;208m${value}\x1b[0m`
  : value;

export function isAgentExecution(env: NodeJS.ProcessEnv = process.env, stdinTTY = Boolean(process.stdin.isTTY), stdoutTTY = Boolean(process.stdout.isTTY)): boolean {
  return !stdinTTY || !stdoutTTY || env.PI_CODING_AGENT === "true" || env.CLAUDECODE === "1"
    || Object.keys(env).some((key) => /^(?:CODEX_|CURSOR_AGENT|AIDER_)/.test(key));
}

export function shouldAnimateProgress(agentExecution: boolean, stdoutTTY: boolean): boolean {
  return !agentExecution && stdoutTTY;
}

type ShipSpinner = {
  start(message?: string): void;
  message(message?: string): void;
  stop(message?: string, code?: number): void;
};

export function spinner(): ShipSpinner {
  if (shouldAnimateProgress(agentRun, Boolean(process.stdout.isTTY))) {
    // Clack 1.x split error stops into error(); 0.7 (pinned by older installers)
    // only has stop(message, code). Support both at runtime.
    const animated = animatedSpinner() as ShipSpinner & { error?: (message?: string) => void };
    return {
      start: (message) => animated.start(message),
      message: (message) => animated.message(message),
      stop: (message, code) => code && typeof animated.error === "function"
        ? animated.error(message)
        : animated.stop(message, code),
    };
  }
  const write = (message?: string, error = false) => {
    if (message) (error ? process.stderr : process.stdout).write(`${message}\n`);
  };
  return {
    start: (message) => write(message),
    message: (message) => write(message),
    stop: (message, code) => write(message, Boolean(code)),
  };
}

export function formatDuration(milliseconds: number): string {
  const seconds = Math.max(1, Math.round(milliseconds / 1_000));
  if (seconds < 60) return `${seconds} second${seconds === 1 ? "" : "s"}`;
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes} minute${minutes === 1 ? "" : "s"}${remainder ? ` ${remainder} second${remainder === 1 ? "" : "s"}` : ""}`;
}

export function latestDeployDuration(history: HistoryEntry[]): number | undefined {
  return [...history].reverse().find((entry) => entry.kind === "webhook" && entry.state === "succeeded"
    && Number.isInteger(entry.durationMs) && entry.durationMs! > 0)?.durationMs;
}

export async function approve(message: string): Promise<boolean> {
  if (options.yes || agentRun) return true;
  const accepted = await confirm({ message, initialValue: true });
  return !isCancel(accepted) && accepted;
}

export function explain(title: string, message: string): void {
  log.info(`${title}\n${message}`);
}
