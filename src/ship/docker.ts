// Local Docker builds: credential helpers, engine diagnostics, prebuilt
// image build and upload.

import { confirm, isCancel, log } from "@clack/prompts";
import { chmod, copyFile, mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { agentRun, options } from "./cli";
import { COMMIT, SERVER_CLI } from "./config";
import { git, run } from "./run";
import { inferredProject } from "./setup";
import { ssh } from "./ssh";
import { prepareStaticContext, staticConfigFromCompose } from "./static";
import type { ClientConfig } from "./types";
import { spinner } from "./ui";

export function stripDockerDesktopLinks(value: string): string {
  return value.split(/\r?\n/).filter((line) => !/docker-desktop:\/\//i.test(line)).join("\n");
}

export function dockerCredentialHelpers(value: unknown): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  const config = value as Record<string, unknown>;
  const helpers = new Set<string>();
  if (typeof config.credsStore === "string" && config.credsStore) helpers.add(config.credsStore);
  if (config.credHelpers && typeof config.credHelpers === "object" && !Array.isArray(config.credHelpers)) {
    for (const helper of Object.values(config.credHelpers)) if (typeof helper === "string" && helper) helpers.add(helper);
  }
  return [...helpers];
}

export function removeDockerCredentialHelper(value: Record<string, unknown>, helper: string): void {
  if (value.credsStore === helper) delete value.credsStore;
  if (!value.credHelpers || typeof value.credHelpers !== "object" || Array.isArray(value.credHelpers)) return;
  const helpers = value.credHelpers as Record<string, unknown>;
  for (const [registry, configured] of Object.entries(helpers)) if (configured === helper) delete helpers[registry];
  if (Object.keys(helpers).length === 0) delete value.credHelpers;
}

export function prebuiltImage(appId: string, commit: string): string {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(appId) || !COMMIT.test(commit)) throw new Error("invalid prebuilt image identity");
  return `localhost/shibumi-server/upload/${appId}:${commit}`;
}

export function prebuiltLabels(appId: string, commit: string, repository: string, sourceTree: string, version?: unknown): Record<string, string> {
  prebuiltImage(appId, commit);
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository) || !COMMIT.test(sourceTree)) throw new Error("invalid prebuilt image source");
  return {
    "dev.shibumistack.app-id": appId,
    "dev.shibumistack.source-tree": sourceTree,
    "org.opencontainers.image.revision": commit,
    "org.opencontainers.image.source": `https://github.com/${repository}`,
    ...(typeof version === "string" && version.length <= 128 ? { "org.opencontainers.image.version": version } : {}),
  };
}

export function composeFrontend(plugin: boolean, standalone: boolean): string[] | undefined {
  if (plugin) return ["docker", "compose"];
  if (standalone) return ["docker-compose"];
  return undefined;
}

async function verifyDockerCredentialHelpers(): Promise<void> {
  const path = join(process.env.DOCKER_CONFIG || join(homedir(), ".docker"), "config.json");
  let value: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(await readFile(path, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("expected object");
    value = parsed as Record<string, unknown>;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw new Error(`Docker CLI config is invalid: ${path}\n\nNext: fix its JSON, verify docker info, then run bun ship.`);
  }
  for (const helper of dockerCredentialHelpers(value)) {
    const executable = `docker-credential-${helper}`;
    if (Bun.which(executable)) continue;
    const canOfferRepair = !agentRun && !options.yes && process.stdin.isTTY && process.stdout.isTTY;
    const accepted = canOfferRepair && await confirm({
      message: `${executable} is configured but unavailable. Remove its stale entries from ${path}?`,
      initialValue: true,
    });
    if (accepted && !isCancel(accepted)) {
      const backup = `${path}.shibumi-backup`;
      const temporary = `${path}.tmp-${process.pid}`;
      removeDockerCredentialHelper(value, helper);
      await copyFile(path, backup);
      await chmod(backup, 0o600);
      await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
      await chmod(temporary, 0o600);
      await rename(temporary, path);
      log.success(`Removed stale ${executable} entries; backup saved to ${backup}`);
      continue;
    }
    const next = helper === "desktop"
      ? `edit ${path}, remove \"credsStore\": \"desktop\" and any credHelpers entries set to \"desktop\"`
      : `install ${executable} or remove its stale entry from ${path}`;
    throw new Error(`Docker credential helper ${executable} is configured but unavailable.\n\nNext: ${next}; verify docker pull oven/bun:alpine, then run bun ship.`);
  }
}

// Distinguish a socket permission problem from a stopped engine so the
// message points at the real fix. The common case is a shell session that
// predates a docker group change: the account is a member in /etc/group,
// but the session's groups froze at login, so the socket still denies it.
async function dockerGroupAdvice(): Promise<string> {
  const me = process.env.USER || process.env.LOGNAME || "";
  if (!me || me === "root") return "";
  const current = await run(["id", "-nG"], { allowFailure: true });
  const sessionHasGroup = current.exitCode === 0 && /(?:^|\s)docker(?:\s|$)/.test(current.stdout);
  const groupLine = (await run(["getent", "group", "docker"], { allowFailure: true })).stdout.trim();
  const members = new Set((groupLine.split(":")[3] ?? "").split(",").filter(Boolean));
  if (members.has(me) && !sessionHasGroup) {
    return `\n\n${me} is in the docker group, but this shell session started before that group change and still lacks it. Log out and back in, or rerun the ship command in a docker-group shell (newgrp docker, or sg docker -c 'bun scripts/ship.ts').`;
  }
  if (!members.has(me)) {
    return `\n\n${me} is not in the docker group, which owns the Docker socket. Add your account, then log out and back in:\n\n  sudo usermod -aG docker ${me}`;
  }
  return "";
}

async function dockerEngineErrorMessage(detail: string): Promise<string> {
  const next = "\n\nNext: start or restart it, then run docker info. When docker info shows Server details, run bun ship again.\n\nKiri: kiri engine restart\nColima: colima restart\nPodman: podman machine restart\nDocker Desktop: open or restart Docker Desktop\n\nHelp: https://shibumistack.dev/docs/ship/troubleshooting#docker-engine";
  if (!Bun.which("docker")) {
    return `Docker CLI is not installed or not on your PATH (${detail || "docker: command not found"}).\n\nNext: install Docker, verify docker info, then run bun ship.\n\nHelp: https://shibumistack.dev/docs/ship/troubleshooting#docker-engine`;
  }
  if (/permission denied/i.test(detail)) {
    const advice = await dockerGroupAdvice();
    return `Docker cannot reach your container engine: the Docker socket refused your user (${detail}).${advice}\n\nVerify with docker info (Client and Server sections), then run bun ship again.\n\nHelp: https://shibumistack.dev/docs/ship/troubleshooting#docker-engine`;
  }
  if (/cannot connect to the docker daemon|connection refused|no such file or directory/i.test(detail)) {
    return `Docker cannot reach your container engine.${next}`;
  }
  return `Docker cannot reach your container engine (${detail}).${next}`;
}

export async function localBuildFrontend(config: ClientConfig): Promise<string[] | undefined> {
  if (config.deploymentMode !== "prebuilt") return undefined;
  if (!config.platform) throw new Error("server image platform is missing.\n\nNext: run bun ship:setup.");
  const docker = await run(["docker", "info"], { allowFailure: true });
  if (docker.exitCode !== 0) throw new Error(await dockerEngineErrorMessage(docker.stderr.trim() || docker.stdout.trim()));
  const plugin = await run(["docker", "compose", "version"], { allowFailure: true });
  const standalone = plugin.exitCode === 0
    ? undefined
    : await run(["docker-compose", "version"], { allowFailure: true });
  const compose = composeFrontend(plugin.exitCode === 0, standalone?.exitCode === 0);
  if (!compose) throw new Error("Docker Compose is unavailable.\n\nNext: install docker compose or docker-compose, verify its version, then run bun ship.");
  await verifyDockerCredentialHelpers();
  const buildx = await run(["docker", "buildx", "version"], { allowFailure: true });
  if (buildx.exitCode !== 0) {
    const detail = buildx.stderr.trim() || buildx.stdout.trim() || "docker buildx version failed";
    const next = process.platform === "darwin"
      ? 'brew install docker-buildx; mkdir -p "${DOCKER_CONFIG:-$HOME/.docker}/cli-plugins"; ln -sfn "$(brew --prefix docker-buildx)/bin/docker-buildx" "${DOCKER_CONFIG:-$HOME/.docker}/cli-plugins/docker-buildx"'
      : "install Docker Buildx plugin for your Docker CLI";
    throw new Error(`Buildx is unavailable: ${detail}\n\nNext: ${next}; verify docker buildx version, then run bun ship.`);
  }
  return compose;
}

export async function buildAndUpload(config: ClientConfig, target: string, commit: string, compose?: string[]): Promise<void> {
  if (config.deploymentMode !== "prebuilt") return;
  if (!compose) throw new Error("Docker Compose preflight was not completed");
  const submodules = (await git("ls-files", "--stage")).split("\n").filter((line) => line.startsWith("160000 "));
  if (submodules.length > 0) throw new Error("Prebuilt shipping does not support Git submodules yet.\n\nNext: remove the submodule dependency or use server build mode.");

  const project = await inferredProject();
  const temporary = await mkdtemp("/tmp/shibumi-build-");
  const context = join(temporary, "context");
  const sourceArchive = join(temporary, "source.tar");
  const imageArchive = join(temporary, "image.tar");
  const override = join(temporary, "compose.prebuilt.yaml");
  const image = prebuiltImage(config.appId, commit);
  const progress = spinner();
  try {
    progress.start(`Building ${config.platform} image from ${commit.slice(0, 7)}`);
    await mkdir(context);
    await run(["git", "archive", "--format=tar", "--output", sourceArchive, commit]);
    await run(["tar", "-xf", sourceArchive, "-C", context]);
    const staticConfig = staticConfigFromCompose(await readFile(join(context, project.composeFile), "utf8"));
    if (staticConfig) {
      progress.message(staticConfig.buildScript ? `Building static output with bun run ${staticConfig.buildScript}` : `Verifying committed ${staticConfig.outputDir}/`);
      await prepareStaticContext(context, staticConfig, (args, cwd) => run(args, { cwd, allowFailure: true }));
      progress.message(`Verified static output in ${staticConfig.outputDir}/`);
    }
    const sourceTree = (await git("rev-parse", `${commit}^{tree}`)).toLowerCase();
    const labels = prebuiltLabels(config.appId, commit, project.repository, sourceTree, project.packageJson.version);
    const buildLabels = Object.entries(labels).map(([name, value]) => `        ${JSON.stringify(name)}: ${JSON.stringify(value)}`).join("\n");
    await writeFile(override, `services:\n  ${JSON.stringify(config.service)}:\n    image: ${JSON.stringify(image)}\n    platform: ${JSON.stringify(config.platform)}\n    build:\n      labels:\n${buildLabels}\n`);
    // An older ship client may have left this exact tag pointing at an unlabeled image.
    // Remove only the temporary upload tag so Compose must export current identity labels;
    // BuildKit layer cache remains available unless --rebuild was requested.
    await run(["docker", "image", "rm", image], { allowFailure: true });
    await run([
      ...compose,
      "--project-name", `shibumi-build-${config.appId}`,
      "--file", join(context, project.composeFile),
      "--file", override,
      "build", ...(options.rebuild ? ["--no-cache"] : []), config.service,
    ], { cwd: context });
    const inspected = await run(["docker", "image", "inspect", "--format", "{{.Id}} {{.Os}}/{{.Architecture}}", image]);
    const [imageId, platform] = inspected.stdout.trim().split(/\s+/, 2);
    if (platform !== config.platform) throw new Error(`built image platform is ${platform || "unknown"}; ${config.platform} required`);
    progress.message("Packing image for SSH upload");
    await run(["docker", "image", "save", "--output", imageArchive, image]);
    progress.message(`Uploading image to ${target}`);
    const archiveBytes = (await stat(imageArchive)).size;
    const loaded = await ssh(target, [
      "env", "SHIBUMI_SKIP_UPDATE_CHECK=1", SERVER_CLI, "image-load", config.appId, commit, String(archiveBytes),
    ], { inputFile: imageArchive, allowFailure: true });
    if (loaded.exitCode !== 0) throw new Error(loaded.stderr.trim() || loaded.stdout.trim() || "server rejected prebuilt image");
    progress.stop(`Built and uploaded ${commit.slice(0, 7)} (${Math.ceil(archiveBytes / 1024 ** 2)} MiB, ${imageId?.replace(/^sha256:/, "").slice(0, 12) || "unknown digest"})`);
    await run(["docker", "image", "rm", image], { allowFailure: true });
  } catch (error) {
    progress.stop("Prebuilt image failed", 1);
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(message.includes("\n\nNext:")
      ? message
      : `${message}\n\nNext: fix the local Docker or Compose error above, verify docker compose build, then run bun ship.`);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}
