// Shared shapes: project config, command results, deploy status, CLI options.

export interface ClientConfig {
  version: 1;
  provider: "shibumi-server";
  server: { hostname: string };
  domain: string;
  appId: string;
  repository: `github:${string}`;
  branch: string;
  webhookUrl: string;
  service: string;
  port: number;
  healthPath: string;
  deploymentMode: "build" | "prebuilt";
  trigger: "ship" | "github-push";
  platform?: `linux/${string}`;
  cutoverRequired: boolean;
}

export interface Result {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export interface DeployStatus {
  commit: string;
  state: "accepted" | "running" | "succeeded" | "failed";
  stage: string;
  message?: string;
  output?: string;
  url?: string;
  queuedCommit?: string;
  updatedAt: string;
}

export interface HistoryEntry {
  commit?: string;
  kind?: string;
  state?: string;
  stage?: string;
  durationMs?: number;
}

export interface ShipOptions {
  setup: boolean;
  update: boolean;
  rollback: boolean;
  logs: boolean;
  status: boolean;
  dev: boolean;
  webhook: boolean;
  off: boolean;
  rebuild: boolean;
  yes: boolean;
  interactive: boolean;
  publicRepo: boolean;
  server?: string;
  domain?: string;
  staticSite: boolean;
  outputDir?: string;
  buildScript?: string;
  spa: boolean;
  noSpa?: boolean;
  runtime?: boolean;
  follow?: boolean;
  tail?: number;
}

export interface StaticSiteConfig {
  outputDir: string;
  buildScript?: string;
  spa: boolean;
}
