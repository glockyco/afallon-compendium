/** One tab of a tab set: its key in the address, its reader-facing label, and the anchors that its panel renders. */
export interface TabSpec {
  key: string;
  alias?: string;
  label: string;
  anchors?: readonly string[];
}

/** The tab that the address selects, and whether the address must replace the value of its tab set to name that tab. */
export interface TabSelection {
  key: string;
  replace: boolean;
}

/**
 * The element id that a URL fragment names. A malformed escape such as `#%` is a valid address but not valid percent
 * encoding, so it names the id with its raw text instead of failing.
 */
export function fragmentId(hash: string): string {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** The tab whose panel renders the anchor, or undefined when no tab owns it. */
export function tabOwningAnchor(tabs: readonly TabSpec[], anchor: string): string | undefined {
  if (!anchor) return undefined;
  return tabs.find((tab) => tab.anchors?.includes(anchor))?.key;
}

/** The visible panel renders its own targets. For every other anchor, use the same first owner as selectTab. */
export function hiddenTabAnchors(tabs: readonly TabSpec[], selected: string): Map<string, string[]> {
  const claimed = new Set(tabs.find(tab => tab.key === selected)?.anchors);
  const targets = new Map<string, string[]>();
  for (const tab of tabs) {
    if (tab.key === selected) continue;
    const anchors: string[] = [];
    for (const anchor of tab.anchors ?? []) {
      if (!anchor || claimed.has(anchor)) continue;
      claimed.add(anchor);
      anchors.push(anchor);
    }
    targets.set(tab.key, anchors);
  }
  return targets;
}

/** Whether the tab with this key renders the anchor. */
export function tabOwnsAnchor(tabs: readonly TabSpec[], key: string, anchor: string): boolean {
  return Boolean(anchor) && tabs.some((tab) => tab.key === key && tab.anchors?.includes(anchor));
}

/**
 * The tab that the address selects. `param` is the query field of the tab set, so tab sets with different fields choose
 * independently. A fragment that a tab owns wins over the field, unless the requested tab owns it too: two views of the
 * same content, such as a diagram and a list, both render its anchors, and a link keeps the reader's view. Without such a
 * fragment, a known value selects its tab, and an absent or unknown value selects the first tab. The address must then
 * name the selected tab when its value is unknown or names another tab than the one that shows the fragment.
 */
export function selectTab(tabs: readonly TabSpec[], url: URL, param: string): TabSelection {
  const raw = url.searchParams.get(param);
  const requested = raw === null ? null : tabs.find((tab) => tab.key === raw || tab.alias === raw)?.key ?? null;
  const anchor = fragmentId(url.hash);
  const owner = requested !== null && tabOwnsAnchor(tabs, requested, anchor) ? requested : tabOwningAnchor(tabs, anchor);
  if (owner !== undefined) return { key: owner, replace: raw !== owner };
  if (requested) return { key: requested, replace: raw !== requested };
  return { key: tabs[0]?.key ?? '', replace: raw !== null };
}

/**
 * The address with `key` as the value of `param`. Other query fields keep their values. `clearHash` removes the
 * fragment, because an anchor of another view no longer names a visible target after an explicit tab choice.
 */
export function withTab(url: URL, param: string, key: string, clearHash: boolean): URL {
  const next = new URL(url.href);
  next.searchParams.set(param, key);
  if (clearHash) next.hash = '';
  return next;
}
