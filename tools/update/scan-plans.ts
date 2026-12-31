// Operator tool: runs scan plans one after the other, each in a fresh game, and quits the game after the last one.
// The game keeps memory from every scene it has loaded: it held 4 GB after nine scenes and 20 GB after thirteen. Give a
// plan at most four scenes. A guard ends the game when it uses too much memory. Every finished plan stays stored, so a
// failed one costs only itself, and the tool prints the plans that are still missing.
// usage: bun tools/update/scan-plans.ts CONFIG PLAN...
import { openSync } from "node:fs";
import { access, mkdir } from "node:fs/promises";
import { connect } from "node:net";
import { basename, dirname, join, resolve } from "node:path";
import { loadConfig } from "../../apps/compendium-cli/src/config";

const MAX_GAME_GB = 20, MIN_FREE_PERCENT = 25, START_FREE_PERCENT = 40, WINE = "/Applications/CrossOver.app/Contents/SharedSupport/CrossOver/bin/wine";
const [configPath, ...plans] = Bun.argv.slice(2);
if (!configPath || plans.length === 0) throw new Error("usage: scan-plans CONFIG PLAN...");
const config = await loadConfig(configPath);
const endpoint = new URL(config.hotreplUrl), port = Number(endpoint.port);
const drive = config.gamePath.lastIndexOf("/drive_c/");
if (drive < 0) throw new Error("gamePath must be inside a CrossOver bottle.");
const bottle = config.gamePath.slice(0, drive);
const repository = resolve(import.meta.dir, "../..");

const text = async (...command: string[]) => new Response(Bun.spawn(command, { stdout: "pipe", stderr: "ignore" }).stdout).text();
const freePercent = async () => Number(/free percentage: (\d+)/.exec(await text("memory_pressure"))?.[1] ?? 0);
const listening = () => new Promise<boolean>((done) => {
  const socket = connect({ host: endpoint.hostname, port });
  socket.once("connect", () => { socket.destroy(); done(true); });
  socket.once("error", () => done(false));
});
async function until(what: string, seconds: number, ready: () => Promise<boolean>): Promise<void> {
  const deadline = Date.now() + seconds * 1000;
  while (!await ready()) {
    if (Date.now() > deadline) throw new Error(`Gave up waiting for ${what} after ${seconds} seconds.`);
    await Bun.sleep(2000);
  }
}
/** The game's own process: the wine server listens on the same port. */
async function gamePid(): Promise<string | undefined> {
  for (const pid of (await text("lsof", "-nP", "-t", `-iTCP:${port}`, "-sTCP:LISTEN")).split("\n").filter(Boolean))
    if ((await text("ps", "-p", pid, "-o", "command=")).includes("Afallon.exe")) return pid;
  return undefined;
}
async function gameGigabytes(pid: string): Promise<number> {
  const size = (await text("top", "-l", "1", "-pid", pid, "-stats", "mem")).trim().split("\n").at(-1) ?? "";
  return parseFloat(size) / (size.includes("G") ? 1 : 1024);
}
async function run(...args: string[]): Promise<number> {
  return Bun.spawn(["bun", ...args], { cwd: process.cwd(), stdout: log, stderr: "inherit" }).exited;
}
async function quit(): Promise<void> {
  if (await listening()) await run(join(repository, "tools/update/quit-game.ts"), resolve(configPath!));
  await until("the old game to close", 120, async () => !await listening());
}

await mkdir(join(config.outputRoot, ".work"), { recursive: true });
const log = openSync(join(config.outputRoot, ".work", "scan-plans.log"), "w");
const appLocalRuntime = await access(join(config.gamePath, "msvcp140.dll")).then(() => ";msvcp140=n,b;vcruntime140=n,b;vcruntime140_1=n,b", () => "");
for (const [index, plan] of plans.entries()) {
  await quit();
  await until(`${START_FREE_PERCENT} % free memory`, 3600, async () => await freePercent() >= START_FREE_PERCENT);
  Bun.spawn([WINE, "--dll", `version=n,b;winecoreaudio.drv=d${appLocalRuntime}`, "cmd.exe", "/d", "/c", `set HOTREPL_PORT=${port}&&Afallon.exe -batchmode -screen-width 1920 -screen-height 1080 -mute-audio`],
    { cwd: config.gamePath, env: { ...process.env, CX_BOTTLE: dirname(bottle).endsWith("/Bottles") ? basename(bottle) : bottle, WINEPREFIX: bottle, DOTNET_ROOT: "C:\\Program Files\\dotnet" }, stdout: "ignore", stderr: "ignore" }).unref();
  await until("the game to answer", 300, listening);
  let peak = 0, stopped = "";
  const guard = setInterval(async () => {
    const pid = await gamePid();
    if (!pid || stopped) return;
    const used = await gameGigabytes(pid), free = await freePercent();
    peak = Math.max(peak, used);
    if (used < MAX_GAME_GB && free >= MIN_FREE_PERCENT) return;
    stopped = ` The guard ended the game at ${used} GB with ${free} % of memory free.`;
    process.kill(Number(pid), "SIGKILL");
  }, 5000);
  const started = Date.now();
  // The menu needs a moment after the port opens.
  await Bun.sleep(25000);
  const failed = await run(join(repository, "tools/update/load-character.ts"), resolve(configPath)) !== 0
    || await run(join(repository, "apps/compendium-cli/src/cli.ts"), "scan", "--config", resolve(configPath), "--plan", resolve(plan), "--candidate") !== 0;
  clearInterval(guard);
  console.log(`${basename(plan)}: ${failed ? "FAILED" : "done"} in ${Math.round((Date.now() - started) / 1000)} s, at most ${peak.toFixed(1)} GB.${stopped}`);
  if (failed) {
    await quit().catch((error) => console.error(`The game may still be open: ${error}`));
    throw new Error(`Run again with: ${plans.slice(index).join(" ")}`);
  }
}
await quit();
