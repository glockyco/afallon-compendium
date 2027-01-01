import type { PublicationView } from "./publication-parity";

// Cloudflare ignores the static rules of a _redirects file after this many.
export const REDIRECT_LIMIT = 2_000;

/** The entity keys behind each page address, with the key of the page itself first. */
export type PageAddresses = ReadonlyMap<string, readonly string[]>;

interface Document { ref: { key: string; kind: string; slug?: string }; variants?: { key: string }[]; versions?: { keys: string[] }[] }

/** Reads the addresses by stable fields, because a baseline can have the schemas of an earlier release. */
export function pageAddresses({ publication, resources }: Pick<PublicationView, "publication" | "resources">): PageAddresses {
  const routes = new Map((publication as { kinds: { kind: string; route: string }[] }).kinds.map(({ kind, route }) => [kind, route]));
  const addresses = new Map<string, string[]>();
  for (const resource of resources.values()) {
    const { document } = resource as { document?: Document };
    if (!document?.ref?.slug) continue;
    const { ref, variants = [], versions = [] } = document;
    addresses.set(`/${routes.get(ref.kind)}/${ref.slug}/`, [ref.key, ...variants.map(({ key }) => key), ...versions.flatMap(({ keys }) => keys)]);
  }
  return addresses;
}

/**
 * The redirects that the new publication needs. Each one points straight to a current page. Staging an update again
 * with its own result as the record changes nothing.
 * @param recorded the redirects of all earlier updates
 */
export function updateRedirects(before: PageAddresses, after: PageAddresses, recorded: ReadonlyMap<string, string>): Map<string, string> {
  const current = new Map([...after].flatMap(([address, keys]) => keys.map((key) => [key, address] as const)));
  const shares = (a: readonly string[] = [], b: readonly string[] = []) => a.some((key) => b.includes(key));
  const taken = (source: string, target: string) => new Error(`${source} moved to ${target}, but ${after.get(source)![0]} now uses the old address. Give one of them another address.`);
  const moved = new Map<string, string>();
  for (const [address, keys] of before) {
    if (shares(after.get(address), keys)) continue;
    const key = keys.find((entry) => current.has(entry));
    if (!key) continue;
    if (after.has(address)) throw taken(address, current.get(key)!);
    moved.set(address, current.get(key)!);
  }
  const redirects = new Map(moved);
  for (const [source, target] of recorded) {
    if (after.has(source)) {
      // The page has its earlier address again, so the redirect would hide it.
      if (before.has(source) || shares(before.get(target), after.get(source))) continue;
      throw taken(source, target);
    }
    if (moved.has(source)) continue;
    const destination = moved.get(target) ?? target;
    if (after.has(destination)) redirects.set(source, destination);
    // A redirect to a page that this update removes goes away with it.
    else if (!before.has(target)) throw new Error(`The redirect from ${source} leads to ${target}, which is not a page. Correct it in apps/site/static/_redirects, or undo the changes that an earlier candidate made to that file.`);
  }
  return redirects;
}

export function parseRedirects(contents: string): Map<string, string> {
  return new Map(contents.split("\n").filter(Boolean).map((line) => {
    const [source, destination, status] = line.split(" ");
    if (!source || !destination || status !== "301") throw new Error(`Write this line of _redirects as "/old/ /new/ 301": ${line}`);
    return [source, destination];
  }));
}

export function formatRedirects(redirects: ReadonlyMap<string, string>): string {
  return [...redirects].sort(([a], [b]) => a < b ? -1 : 1).map(([source, destination]) => `${source} ${destination} 301\n`).join("");
}

export function assertRedirectLimit(contents: string): void {
  const count = contents.trim().split("\n").length;
  if (count > REDIRECT_LIMIT) throw new Error(`The site needs ${count} redirects, but Cloudflare reads only ${REDIRECT_LIMIT} from _redirects.`);
}
