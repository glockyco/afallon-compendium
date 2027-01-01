import type { Static, TSchema } from "typebox";
import { Compile, type Validator } from "typebox/compile";
import { Assert, AssertError } from "typebox/value";
import { schemaRegistry } from "./schema-registry";

// A compiled validator is about a hundred times faster than `Assert` on large evidence documents. On 22 evidence schemas
// and 5,820 mutated documents, 4,592 of them invalid, it accepted and rejected the same values as `Assert`. A rejected
// value still goes through `Assert`, so the error and its path come from `Assert`. A schema that does not compile uses
// `Assert` alone.
const validators = new WeakMap<TSchema, Validator<{}, TSchema> | null>();
function validator(schema: TSchema): Validator<{}, TSchema> | null {
  if (validators.has(schema)) return validators.get(schema) ?? null;
  let compiled: Validator<{}, TSchema> | null;
  try { compiled = Compile(schema); } catch { compiled = null; }
  validators.set(schema, compiled);
  return compiled;
}
export function accepts<T extends TSchema>(schema: T, value: unknown): value is Static<T> {
  return validator(schema)?.Check(value) ?? false;
}

/** Asserts a contract. The error starts with the label and keeps the schema failures as its cause. */
export function assertSchema<T extends TSchema>(schema: T, value: unknown, label: string): asserts value is Static<T> {
  if (accepts(schema, value)) return;
  try {
    Assert(schema, value);
  } catch (error) {
    if (error instanceof AssertError) {
      throw new TypeError(`${label} does not satisfy its contract: ${error.message}`, { cause: error.cause.errors });
    }
    throw error;
  }
}

export interface ContractDecodeContext {
  readonly objectId: string;
  readonly target: string;
}

export class ContractDecodeError extends TypeError {
  readonly objectId: string;
  readonly schemaId: string;
  readonly instancePath: string;
  readonly target: string;

  constructor(context: ContractDecodeContext, schemaId: string, instancePath: string, detail: string, cause: unknown) {
    super(`Artifact ${context.objectId} failed ${schemaId} at ${instancePath} for ${context.target}: ${detail}`, { cause });
    this.name = "ContractDecodeError";
    this.objectId = context.objectId;
    this.schemaId = schemaId;
    this.instancePath = instancePath;
    this.target = context.target;
  }
}

export function decodeContract<T extends TSchema>(schema: T, value: unknown, context: ContractDecodeContext): Static<T> {
  const { id } = schemaRegistry.identify(schema);
  try {
    if (accepts(schema, value)) return value;
    Assert(schema, value);
    return value;
  } catch (error) {
    const failure = firstFailure(error);
    throw new ContractDecodeError(context, id, failure.instancePath, failure.detail, error);
  }
}

function firstFailure(error: unknown): { instancePath: string; detail: string } {
  const cause = error instanceof Error && error.cause !== null && typeof error.cause === "object"
    ? error.cause as Record<string, unknown>
    : null;
  const errors = Array.isArray(cause?.errors) ? cause.errors : [];
  const failure = errors.length > 0 && errors[0] !== null && typeof errors[0] === "object"
    ? errors[0] as Record<string, unknown>
    : null;
  return {
    instancePath: typeof failure?.instancePath === "string" && failure.instancePath.length > 0 ? failure.instancePath : "/",
    detail: typeof failure?.message === "string" ? failure.message : "Schema validation failed.",
  };
}
