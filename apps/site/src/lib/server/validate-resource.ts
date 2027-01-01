import { Compile, type Validator } from 'typebox/compile';
import { Errors } from 'typebox/value';
import type { TSchema } from 'typebox';
import { StaticRootManifestSchema, staticResourceSchema } from '@afallon/contracts/public';
import type { ValidateResource } from '../map-data';

const validators = new WeakMap<TSchema, Validator>();

/** Checks a published file against its schema. Only the root file has no reference that names one. */
export const validateResource: ValidateResource = (value, path, schemaId) => {
  const schema: TSchema = schemaId === undefined ? StaticRootManifestSchema : staticResourceSchema(schemaId);
  const validator = validators.get(schema) ?? Compile(schema);
  validators.set(schema, validator);
  if (validator.Check(value)) return;
  // A schema identity mismatch means that the staged publication was built for another version of the site.
  const [first] = Errors(schema, value);
  const stale = first !== undefined && /\/schema(?:Version|Id)$/.test(first.instancePath)
    ? ' The staged publication was built for another version of the site. Stage a publication built from this commit with apps/site/scripts/stage-publication.ts.'
    : '';
  throw new Error(`Map resource does not match its schema: ${path}${first ? ` at ${first.instancePath || '/'}: ${first.message}` : ''}.${stale}`);
};
