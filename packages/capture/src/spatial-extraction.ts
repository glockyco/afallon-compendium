import { dirname, resolve } from "node:path";
import { Assert } from "typebox/value";
import { MapSpaceProfileSchema } from "@afallon/contracts"

export function resolveEvidencePointer(value: unknown, pointer: string): unknown {
  if (pointer !== "" && !pointer.startsWith("/")) throw new Error(`Evidence has an invalid JSON pointer: ${pointer}`);
  for (const encoded of pointer === "" ? [] : pointer.slice(1).split("/")) {
    if (/~(?:[^01]|$)/.test(encoded)) throw new Error(`Evidence has an invalid JSON pointer: ${pointer}`);
    const key = encoded.replaceAll("~1", "/").replaceAll("~0", "~");
    if (value === null || typeof value !== "object" || !Object.hasOwn(value, key)) throw new Error(`Evidence pointer is absent: ${pointer}`);
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}

export async function loadSpatialProfile(path: string | undefined) {
  if (path === undefined) return null;
  const bytes = await Bun.file(path).bytes();
  const profile: unknown = JSON.parse(new TextDecoder().decode(bytes));
  Assert(MapSpaceProfileSchema, profile);
  const observed = new Map<string, { sha256: string; value: unknown }>();
  const evidenceBytes: Uint8Array[] = [];
  for (const binding of profile.bindings) {
    for (const evidence of binding.evidence) {
      const target = resolve(dirname(path), evidence.path);
      let source = observed.get(target);
      if (source === undefined) {
        const content = await Bun.file(target).bytes();
        source = { sha256: new Bun.CryptoHasher("sha256").update(content).digest("hex"), value: JSON.parse(new TextDecoder().decode(content)) };
        observed.set(target, source);
        evidenceBytes.push(content);
      }
      if (source.sha256 !== evidence.sha256) throw new Error(`Spatial review evidence changed: ${evidence.path}`);
      resolveEvidencePointer(source.value, evidence.pointer);
    }
  }
  return { profile, bytes, evidence: evidenceBytes, sha256: new Bun.CryptoHasher("sha256").update(bytes).digest("hex") };
}
