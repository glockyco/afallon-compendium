import { Type, type Static } from "typebox";
import { ContentIdentitySchema, SHA256_PATTERN } from "./lifecycle";

const buildId = Type.String({ minLength: 1 });
const catalogId = Type.String({ pattern: SHA256_PATTERN });

export const ComparisonCatalogSchema = Type.Object({
  buildId,
  catalog: Type.Object({ catalogId, manifest: ContentIdentitySchema, object: ContentIdentitySchema }, { additionalProperties: false }),
}, { additionalProperties: false });
export type ComparisonCatalog = Static<typeof ComparisonCatalogSchema>;

export const ComparisonInputSchema = Type.Object({
  ...ComparisonCatalogSchema.properties,
  publication: Type.Object({
    manifest: ContentIdentitySchema,
    root: Type.Object({ ...ContentIdentitySchema.properties, path: Type.String({ minLength: 1 }), schemaId: Type.String({ pattern: "^compendium\\.static-root\\.v[0-9]+$" }) }, { additionalProperties: false }),
  }, { additionalProperties: false }),
}, { additionalProperties: false });
export type ComparisonInput = Static<typeof ComparisonInputSchema>;

export const ComparisonPlanSchema = Type.Object({
  previous: ComparisonInputSchema,
  current: Type.Optional(ComparisonInputSchema),
}, { additionalProperties: false });

export const ComparisonSourceSchema = Type.Object({
  current: Type.Object({ ...ComparisonCatalogSchema.properties, publication: Type.Optional(ComparisonInputSchema.properties.publication) }, { additionalProperties: false }),
  previous: ComparisonInputSchema,
  releaseNotes: ContentIdentitySchema,
}, { additionalProperties: false });
export type ComparisonSource = Static<typeof ComparisonSourceSchema>;

export const ComparisonSourcesSchema = Type.Array(ComparisonSourceSchema);
