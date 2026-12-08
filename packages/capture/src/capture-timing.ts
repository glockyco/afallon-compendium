import { appendFileSync, closeSync, openSync, realpathSync } from "node:fs";
import { basename, dirname, isAbsolute, relative, resolve, sep } from "node:path";
import type { RuntimeTiming } from "@afallon/runtime";

export function openCaptureTiming(path: string, storeRoot: string): { record: RuntimeTiming; close: () => void } {
  const requested = resolve(path);
  const destination = resolve(realpathSync(dirname(requested)), basename(requested));
  const suffix = relative(realpathSync(storeRoot), destination);
  if (suffix === "" || (!isAbsolute(suffix) && suffix !== ".." && !suffix.startsWith(`..${sep}`))) {
    throw new Error("--timing-trace must name a file outside the artifact store.");
  }
  const fd = openSync(destination, "wx", 0o600);
  const origin = performance.now();
  let failed = false;
  const warn = (error: unknown) => console.warn(`Capture timing trace ${destination}: ${error instanceof Error ? error.message : String(error)}`);
  return {
    record(event, details) {
      if (failed) return;
      try {
        // Write each line immediately so it survives termination without a close or sweep receipt.
        appendFileSync(fd, `${JSON.stringify({ schemaVersion: "compendium.capture-timing.v1", event, hostMs: performance.now() - origin, details })}\n`);
      } catch (error) {
        failed = true;
        warn(error);
      }
    },
    close() {
      try { closeSync(fd); }
      catch (error) { warn(error); }
    },
  };
}
