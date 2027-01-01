import { expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readStepFingerprint } from "./fingerprints";

async function writeFixture(root: string): Promise<string> {
  await mkdir(join(root, "node_modules/runtime-sdk"), { recursive: true });
  await writeFile(join(root, "node_modules/runtime-sdk/package.json"), JSON.stringify({ name: "runtime-sdk", type: "module", exports: "./index.js", sideEffects: false }));
  await writeFile(join(root, "node_modules/runtime-sdk/index.js"), 'export function connect() { return "native"; }\n');
  await writeFile(join(root, "entry.ts"), 'import { value } from "./relevant";\nimport probe from "./probe.csx" with {type:"text"};\nconsole.log(value, probe);\n');
  await writeFile(join(root, "relevant.ts"), 'import owner from "./owner.csx" with {type:"text"};\nimport serialized from "./serialized.py" with {type:"text"};\nimport { connect } from "runtime-sdk";\nexport function connectRuntime() { return connect(); }\nexport const value = ["stable", owner, serialized];\n');
  await writeFile(join(root, "owner.csx"), 'var token = "native-owner";\n');
  await writeFile(join(root, "serialized.py"), 'print("serialized-input")\n');
  await writeFile(join(root, "probe.csx"), 'public static class Probe { public const int Value = 1; }\n');
  await writeFile(join(root, "unrelated.ts"), 'export const unrelated = 1;\n');
  return join(root, "entry.ts");
}

// This test edits modules between calls, so it reads them from disk each time.
test("fingerprints follow the executable dependency closure", async () => {
  const root = await mkdtemp(join(tmpdir(), "afallon-fingerprint-"));
  try {
    const firstEntry = await writeFixture(join(root, "first"));
    const secondEntry = await writeFixture(join(root, "second"));
    const baseline = await readStepFingerprint(firstEntry);
    const cleanCopy = await readStepFingerprint(secondEntry);
    expect(cleanCopy).toEqual(baseline);
    expect(Object.keys(baseline.probeHashes).sort()).toEqual(["owner.csx", "probe.csx", "serialized.py"]);

    await writeFile(join(root, "first", "unrelated.ts"), 'export const unrelated = 2;\n');
    expect(await readStepFingerprint(firstEntry)).toEqual(baseline);

    await writeFile(join(root, "first", "relevant.ts"), 'export const value = "changed";\n');
    const relevantChange = await readStepFingerprint(firstEntry);
    expect(relevantChange.implementation).not.toBe(baseline.implementation);

    await writeFile(join(root, "second", "probe.csx"), 'public static class Probe { public const int Value = 2; }\n');
    const probeChange = await readStepFingerprint(secondEntry);
    expect(probeChange.probeHashes).not.toEqual(baseline.probeHashes);
    expect(probeChange.implementation).not.toBe(baseline.implementation);
    await writeFile(join(root, "second", "owner.csx"), 'var token = "changed-native-owner";\n');
    const ownerChange = await readStepFingerprint(secondEntry);
    expect(ownerChange.probeHashes["owner.csx"]).not.toBe(probeChange.probeHashes["owner.csx"]);
    expect(ownerChange.implementation).not.toBe(probeChange.implementation);
    await writeFile(join(root, "second", "serialized.py"), 'print("changed-serialized-input")\n');
    const serializedChange = await readStepFingerprint(secondEntry);
    expect(serializedChange.implementation).not.toBe(ownerChange.implementation);
    await writeFile(join(root, "second/node_modules/runtime-sdk/index.js"), 'export function connect() { return "changed-native"; }\n');
    expect((await readStepFingerprint(secondEntry)).implementation).not.toBe(serializedChange.implementation);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
