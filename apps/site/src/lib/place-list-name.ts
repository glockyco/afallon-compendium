// A place's level range already appears beside its name on browse surfaces.
export function placeListName(name: string, range: string | null): string {
  const suffix = range ? ` (Level ${range})` : '';
  return suffix && name.endsWith(suffix) ? name.slice(0, -suffix.length) : name;
}

/** Leave a qualifier in place when the shortened labels would name two different destinations. */
export function distinctPlaceListNames(places: Iterable<{ name: string; range: string | null }>): ReadonlyMap<string, string> {
  const shortened = new Map<string, string>();
  const seen = new Set<string>(), repeated = new Set<string>();
  for (const { name, range } of places) {
    const label = placeListName(name, range);
    if (label !== name) shortened.set(name, label);
    if (seen.has(label)) repeated.add(label);
    seen.add(label);
  }
  for (const [name, label] of shortened) if (repeated.has(label)) shortened.delete(name);
  return shortened;
}
