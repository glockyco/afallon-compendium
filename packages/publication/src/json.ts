// Narrowing for the opaque gameplay and source payloads that the catalog stores as JSON, and for its nullable numbers.

export type JsonRecord = Record<string, unknown>;

export function record(value: unknown): JsonRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : null;
}

export function integer(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

/** A whole number of at least zero, or undefined for a value that the page leaves out. */
export function optionalCount(value: number | null): number | undefined {
  return value !== null && Number.isInteger(value) && value >= 0 ? value : undefined;
}

/** A percentage from 0 to 100, or undefined for a value that the page leaves out. */
export function optionalChance(value: number | null): number | undefined {
  return value !== null && Number.isFinite(value) && value >= 0 && value <= 100 ? value : undefined;
}
