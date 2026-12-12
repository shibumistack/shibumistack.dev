import { describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import packageJson from "../package.json";
import { buildShip, checkShip, shipParity, snapshotPath, topLevelChunks } from "../scripts/build-ship";

const root = resolve(import.meta.dir, "..");
const client = await readFile(join(root, "scripts/ship.ts"), "utf8");
const built = await buildShip();

describe("modular ship client (src/ship)", () => {
  test("type checks cleanly together with the build script", () => {
    const result = Bun.spawnSync([process.execPath, "check", "--no-script", "src/ship", "scripts/build-ship.ts"], { cwd: root, stdout: "pipe", stderr: "pipe" });
    expect(result.stdout.toString() + result.stderr.toString()).toContain("No type errors");
    expect(result.exitCode).toBe(0);
  });

  test("builds one readable Bun script", () => {
    expect(built.startsWith("#!/usr/bin/env bun\n\n/**\n * Project-owned client for shibumi-server.")).toBeTrue();
    expect(built).toContain('} from "@clack/prompts";');
    expect(built).not.toMatch(/from "\.\//);
    expect(built).toContain("\nif (import.meta.main) {\n");
    expect(built.split("\n").length).toBeGreaterThan(2000);
    // Exported for sibling modules only: private again in the single file.
    expect(built).toContain("\nasync function run(args: string[]");
    expect(built).not.toContain("export async function run(");
  });

  test("matches scripts/ship.ts statement for statement", async () => {
    expect(await checkShip()).toEqual([]);
    expect(shipParity(built, client)).toEqual([]);
  });

  test("parity catches drift between src/ship and scripts/ship.ts", () => {
    const drifted = built.replace('const SERVER_CLI = "~/.local/bin/shibumi-server";', 'const SERVER_CLI = "shibumi-server";');
    expect(shipParity(drifted, client)).toContain('only in src/ship: const SERVER_CLI = "shibumi-server";');
    expect(shipParity(built.replace("\nlet agentRun = false;\n", "\n"), client)).toContain("only in scripts/ship.ts: let agentRun = false;");
    expect(shipParity(built.replace(", text } from \"@clack/prompts\"", " } from \"@clack/prompts\""), client)).toContain("missing import: text as text from @clack/prompts");
    expect(shipParity(built.replace('import { createConnection } from "node:net";', 'import type { createConnection } from "node:net";'), client)).toContain("extra import: type createConnection as createConnection from node:net");
  });

  test("buildShip rejects aliased local imports instead of silently dropping bindings", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ship-alias-test-"));
    try {
      await writeFile(join(dir, "helper.ts"), "/** Helper */\n\nexport function foo() { return 1; }\n");
      await writeFile(join(dir, "index.ts"), '/**\n * Test\n */\n\nimport { foo as bar } from "./helper";\n\nexport function run() { return bar(); }\n');
      await expect(buildShip(dir)).rejects.toThrow('aliased local import "foo as bar"');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("scripts/ship.ts is byte-identical to its immutable snapshot", async () => {
    const snapshot = snapshotPath(client);
    expect(snapshot).toBe(join(root, "public/ship/v52.ts"));
    expect(await readFile(snapshot!, "utf8")).toBe(client);
  });

  test("statement chunks ignore code-shaped lines inside template literals", () => {
    const chunks = topLevelChunks(client);
    const server = chunks.find((chunk) => chunk.includes("export function staticServerSource"));
    expect(server).toContain('import { join, normalize } from "node:path";');
    expect(server).toContain("const ROOT = ");
    expect(chunks.some((chunk) => chunk.startsWith("const ROOT"))).toBeFalse();
  });

  test("built file, src/ship, and scripts/ship.ts expose the same API", async () => {
    const out = join(root, ".build/ship-test.ts");
    await mkdir(join(root, ".build"), { recursive: true });
    await writeFile(out, built);
    const clients = [await import(out), await import("../src/ship/index"), await import("../scripts/ship")];
    const [bundle, modular, reference] = clients.map((module) => Object.keys(module).sort());
    expect(bundle).toEqual(reference);
    expect(modular).toEqual(reference);
    for (const ship of clients) {
      expect(ship.appIdForDomain("my-app.example.com")).toBe("my--app-example-com");
      expect(ship.parseShipArgs(["--setup", "-y"])).toMatchObject({ setup: true, yes: true });
      expect(ship.immutableShipSource('const CURRENT_SOURCE = "https://shibumistack.dev/ship/v52.ts";')).toBe("https://shibumistack.dev/ship/v52.ts");
    }
  });

  test("package scripts wire the build and the parity check", () => {
    expect(packageJson.scripts["build:ship"]).toBe("bun scripts/build-ship.ts");
    expect(packageJson.scripts.check).toContain("bun scripts/build-ship.ts --check");
    expect(packageJson.scripts.test).toContain("test/ship-build.test.ts");
  });
});
