#!/usr/bin/env bun

import { chmod, mkdir, rename } from "node:fs/promises";
import { join, resolve } from "node:path";

const root = process.cwd();
const packagePath = join(root, "package.json");
const sourcePath = join(root, "scripts/ship.ts");
const sourceUrl = "https://shibumistack.dev/ship/v52.ts";
const knownSourceHashes = new Set([
  "d4210fd31e0aea625c479c83f74e1d8f6299328a8cdf283bd5c9dceca9ea4b3d",
  "1faf5c7770705567f7d301ea8824eba8edcaf7cf536424c17a5359a4a08d771b",
  "2bc8d26da0bc86c82d1c85d9fbc05e4bd4b31275a333298c8f61f29531dd7af8",
  "eaa46a5535adc6ea5232dfb8f0bd664d3b3c478dd73b6e0865cd30a18b114e51",
  "37da80e9ff046c19af82db6a068ee5a676622c5e8522ebda126116922658e85b",
  "2a8c1a76512f47a26554b2ac095a6a2b065389995b73dbcf247ca819286d9ef1",
  "9422aab473558304f0f49ed883fe5e7117e617529499a87f22f1e3dbe92fbee0",
  "af2fa78e4d7b55f1a68fac75b577341e5883a553760b91ea770a6ff15d1436b3",
  "5a7b79ef5bb0f4bc1cf801319d9c7d3a115b58b290e79fa3233904e1417cf67a",
  "9ddf35c51c1ca619507ff976f675e6f0cdbb66c75a7090fbee4983adfb4ec4d2",
  "21e9b9fb6d1383703eea04099b380b39d9ca45ed6699e4eb670f09d50af6893b",
  "32903bb3092800de3d27db59996a1f6b462ff96f1872ee788570459ad38b0fce",
  "03477e88985a4e6da3acf8869e1d738526360c53e6d15dd4d5ce002d9f0b6143",
  "4029a3793c24b1dab8be8a93e3c423d424c5f663b263941430934042c48e9511",
  "01f2c0c4e618450628c5b5669a4a4c775e6008550c1b56b973a616baf91c4ccc",
  "21430ef23072f99b092b95484b84241dd770c7ca3134ab7aa45f34ef3101f577",
  "cca1474885693da8f83803e6fff152196ed0f84544c0aecc8ace0c3a66dfb32f",
  "79c48192236b4ebe68ff536744801b8c9cedb41c3736a6bb213cbd3f7ac800ba",
  "cc0e2e09fc19d259ade1d73857ccc409f7255aafb4fc0c06765d88498515ca50",
  "2672056570b0371d8555bcbe3d9318387bff968fdeac04207c538da9ef8f033a",
  "037f6b41762f5074fa79dddc1361622d59dd2054b640050d5c9a04735703c5d6",
  "da3971106ecbe26e362378934e56f250092f7ad78fd07aeaba793f153b011662",
  "dbedadfa99662f53cb628e3bcd14533e15bbe7fcbd989c89870a9aeb6d2df9ca",
  "7945ccadc387169a192c502c202f2107de21d08555468d88ec0dc2e349d016bb",
  "4c0a6298765473a7077f3c911c98040a82fa066e17998b716304eb6908244402",
  "9755d84b296ca308192cc870816bdb36b0c74f8336ee4d00ac0171226ef8fd5c",
  "c60bbe204662a7a4328149ba348e074b2432b65e428f994f36606e423da8e333",
  "900498fea7658b6bd0349919b64a92a70b2e14aad49a1b6e906e6db68bf50410",
  "089cebd9514c6bac9409f424f6aa7246777a90f85724b1953fb1d03709d11dea",
  "3bf1c3673f3f797351a068c7a3d992c66ffe3436d28a7cbacef390cbe4ef03c9",
  "b1ee3e53268dc9c4ccbf61c27e177e2face7d84604fd32aa170895477d91bd5e",
  "77db8f7f5a829f8353e6db6a0f42e606a5dd05101f0529f34f542e91e93babb4",
  "463892742330445873189052283b2e4387bba76ec1de8f5d2b01622679d8062f",
  "2b72555cc851c5cfed653e9a20de3d41f03007afd5f90ed4692b0d88ef34b4c6",
  "9556364e710f8e1cfc216db95eda3748ce8c5710730c660c369fc13145b221e9",
  "a4370041e41bb308839a6165760e055c3e961f206af2a7d45ab3a8c6c7a34166",
  "08616fd18a7c5822c1edfe3b0eb42c97dc407d006a6169cbdb46a989f37c85cb",
  "d76bf876aa4f444f03a0f037d4e728bdbafea5014a52110b684ee15a91a6753a",
  "bef52b9135b74330b83313ba273140cbcd8f7ba1f2d717ea772e0f16a6e0a408",
  "649764b655697daa55f2c163e9c8743be6124767c43698954f6b97737efa9095",
  "a319cd23e85e4add4d0ab1753a936349af136a97d3ca9907beca79cf05442f86",
  "d24fbec6439a0349548527bf775443dbd3cfc37649b29a8f121cf204b00b6c20",
  "d9bad68786b288d027bb00b2183583905e266069f4506c34e364d3e93ce77cb5",
  "bf1a6efb177a8a5e20e36b7e2c0bcec6bc5a8598dfd4f86e7ff129af92a0e648",
  "7c4bee760498bea9f857934088e9fc1e3c1b835dfd49deb382d103248adedc63",
  "425a8ca3d0b9b8b27660906ea38ec9acb3441a0e0fcf0bd3be191a8e3bd5bea6",
  "9c9de7cbb7c2d82ce18e429edf216c4c61df24d16a9781035db56bf70d3fad78",
  "73f45cbea9a8b7b1c71b80921728d4e700859e8f85cb4fcf1885f0e370fafe51",
  "5fb6a16dd46e4e08861c14b515ed29dda303cd8b226cfb603083fef834701386",
]);
const expectedScripts = {
  ship: "bun scripts/ship.ts",
  "ship:setup": "bun scripts/ship.ts --setup",
  "ship:update": "bun scripts/ship.ts --update",
  "ship:logs": "bun scripts/ship.ts --logs",
  "ship:status": "bun scripts/ship.ts --status",
  "ship:webhook": "bun scripts/ship.ts --webhook",
};
const devScript = "bun scripts/ship.ts --dev";

async function command(args: string[], inherit = false): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  const child = Bun.spawn(args, {
    cwd: root,
    stdin: inherit ? "inherit" : "ignore",
    stdout: inherit ? "inherit" : "pipe",
    stderr: inherit ? "inherit" : "pipe",
  });
  const [exitCode, stdout, stderr] = await Promise.all([
    child.exited,
    inherit ? Promise.resolve("") : new Response(child.stdout).text(),
    inherit ? Promise.resolve("") : new Response(child.stderr).text(),
  ]);
  return { exitCode, stdout, stderr };
}

function hash(value: string): string {
  return new Bun.CryptoHasher("sha256").update(value).digest("hex");
}

function fail(message: string): never {
  process.stderr.write(`shibumi ship installer failed: ${message}\n`);
  process.exit(1);
}

const packageFile = Bun.file(packagePath);
if (!await packageFile.exists()) fail("package.json not found.\nNext: run this command from Bun project root.");

const gitRoot = await command(["git", "rev-parse", "--show-toplevel"]);
if (gitRoot.exitCode !== 0 || resolve(gitRoot.stdout.trim()) !== resolve(root)) {
  fail("current directory is not Git repository root.\nNext: cd to project root and rerun installer.");
}
const dirty = await command(["git", "status", "--short"]);
if (dirty.exitCode !== 0) fail("could not inspect Git worktree.\nNext: verify Git, then rerun installer.");
if (dirty.stdout.trim()) fail(`working tree has uncommitted changes.\n\n${dirty.stdout.trim()}\n\nNext: commit or stash these changes, then rerun installer.`);

let packageJson: { scripts?: Record<string, unknown> };
try {
  packageJson = JSON.parse(await packageFile.text());
} catch {
  fail("package.json is invalid JSON.\nNext: repair package.json and rerun installer.");
}

for (const [name, expected] of Object.entries(expectedScripts)) {
  const current = packageJson.scripts?.[name];
  if (current !== undefined && current !== expected) {
    fail(`package.json script ${name} already has another value.\nNext: review that script before installing Shibumi ship.`);
  }
}
const currentDev = packageJson.scripts?.dev;
const savedDev = packageJson.scripts?.["dev:app"];
if (currentDev !== undefined && typeof currentDev !== "string") fail("package.json script dev must be a string.");
if (savedDev !== undefined && typeof savedDev !== "string") fail("package.json script dev:app must be a string.");
if (currentDev !== devScript && savedDev !== undefined && savedDev !== currentDev) {
  fail("package.json script dev:app already has another value.\nNext: review dev and dev:app before installing Shibumi ship.");
}

const response = await fetch(sourceUrl, { headers: { accept: "text/plain" } });
if (!response.ok) fail(`ship source returned ${response.status}.\nNext: retry when shibumistack.dev is available.`);
const source = await response.text();
if (!source.startsWith("#!/usr/bin/env bun") || !source.includes("export function runShipCli")) {
  fail("downloaded ship source is invalid.\nNext: retry from https://shibumistack.dev/ship.");
}

const existingFile = Bun.file(sourcePath);
const existingInstall = await existingFile.exists() && await Bun.file(join(root, "shibumi-server.json")).exists();
if (await existingFile.exists()) {
  const existing = await existingFile.text();
  if (existing !== source && !knownSourceHashes.has(hash(existing))) {
    fail("scripts/ship.ts contains owned changes.\nNext: review and merge https://shibumistack.dev/ship/v52.ts manually.");
  }
}

// Keep Clack in project dependencies for every future ship run.
const dependency = await command([process.execPath, "add", "--dev", "@clack/prompts@^1.7.0"]);
if (dependency.exitCode !== 0) fail(dependency.stderr.trim() || "could not install @clack/prompts.\nNext: run bun install, then retry.");

await mkdir(join(root, "scripts"), { recursive: true });
const temporarySource = `${sourcePath}.tmp-${process.pid}`;
await Bun.write(temporarySource, source);
await chmod(temporarySource, 0o644);
await rename(temporarySource, sourcePath);

packageJson = JSON.parse(await Bun.file(packagePath).text());
packageJson.scripts = { ...packageJson.scripts, ...expectedScripts };
if (currentDev && currentDev !== devScript) packageJson.scripts["dev:app"] = currentDev;
if (packageJson.scripts["dev:app"]) packageJson.scripts.dev = devScript;
await Bun.write(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`);

if (existingInstall) {
  process.stdout.write("Updated scripts/ship.ts and added bun ship:update. Review and commit the changes.\n");
} else {
  // First installation runs setup with Clack from project dependencies.
  const setup = await command([process.execPath, sourcePath, "--setup", ...process.argv.slice(2)], true);
  if (setup.exitCode !== 0) {
    fail("ship setup is incomplete. Setup files were kept so setup can resume.\nNext: complete the action above, then run bun ship:setup.");
  }
}
