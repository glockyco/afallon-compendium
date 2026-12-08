import { Type, type Static } from "typebox";
import { ContentIdentitySchema } from "../lifecycle";
import { EffectScalingSchema, EntityRefSchema, PriceSchema, PublicPageKindSchema, RefSchema, RequirementGroupSchema } from "./documents";
import { calendarDate, count, number, resourceReference, StaticResourceIdentityFields, text } from "./primitives";

const UpdateReleaseSchema = Type.Object({ ...StaticResourceIdentityFields, version: text }, { additionalProperties: false });
const ComparisonCoverageSchema = Type.Object({
  compared: Type.Array(Type.Object({ kind: PublicPageKindSchema, count }, { additionalProperties: false })),
  gaps: Type.Array(Type.Object({ kind: PublicPageKindSchema, facts: Type.Array(Type.Object({
    id: text, label: text, reason: Type.Union([Type.Literal("unavailable"), Type.Literal("notCompared")]),
  }, { additionalProperties: false }), { minItems: 1 }) }, { additionalProperties: false })),
}, { additionalProperties: false });
const units = Type.Union([Type.Literal("number"), Type.Literal("signed"), Type.Literal("percent"),
  Type.Literal("signedPercent"), Type.Literal("seconds"), Type.Literal("metres"), Type.Literal("degrees"),
  Type.Literal("chancePerHit"), Type.Literal("count")]);
const value = <const K extends string, const P extends Parameters<typeof Type.Object>[0]>(kind: K, properties: P) =>
  Type.Object({ kind: Type.Literal(kind), ...properties }, { additionalProperties: false });
const UpdateValueSchema = Type.Union([
  value("text", { text }),
  value("category", { label: text }),
  value("boolean", { value: Type.Boolean() }),
  value("quantity", { amount: number, unit: units }),
  value("range", { min: number, max: number, unit: units }),
  value("price", { price: PriceSchema }),
  value("entity", { ref: RefSchema }),
  value("requirements", { groups: Type.Array(RequirementGroupSchema, { minItems: 1 }) }),
  value("scaling", { formula: EffectScalingSchema }),
  value("effectTarget", { target: text }),
]);
export type UpdateValue = Static<typeof UpdateValueSchema>;

const transition = { before: Type.Union([UpdateValueSchema, Type.Null()]), after: Type.Union([UpdateValueSchema, Type.Null()]) };
const UpdateAttributeSchema = Type.Object({ field: text, label: text, ...transition }, { additionalProperties: false });
const status = Type.Union([Type.Literal("added"), Type.Literal("removed"), Type.Literal("changed")]);
const UpdateEntrySchema = Type.Object({
  id: text, status, subject: RefSchema, attributes: Type.Array(UpdateAttributeSchema),
  relatedChange: Type.Optional(text),
}, { additionalProperties: false });
const identity = { id: text, field: text, label: text,
  scope: Type.Optional(Type.Object({
    members: Type.Optional(Type.Array(RefSchema, { minItems: 1 })),
    ranks: Type.Optional(Type.Array(Type.Integer({ minimum: 1 }), { minItems: 1, uniqueItems: true })),
    threshold: Type.Optional(count),
  }, { additionalProperties: false })) };
const UpdateFactSchema = Type.Union([
  Type.Object({ kind: Type.Literal("scalar"), ...identity, ...transition }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("entries"), ...identity, entries: Type.Array(UpdateEntrySchema, { minItems: 1 }) }, { additionalProperties: false }),
]);
export type UpdateFact = Static<typeof UpdateFactSchema>;

const UpdateChangeSchema = Type.Object({
  id: text, status, kind: PublicPageKindSchema, name: text,
  link: Type.Optional(EntityRefSchema), facts: Type.Array(UpdateFactSchema),
}, { additionalProperties: false });

export const StaticUpdateSchema = Type.Object({
  schemaVersion: Type.Literal("compendium.static-update.v1"),
  ...StaticResourceIdentityFields,
  current: UpdateReleaseSchema,
  previous: UpdateReleaseSchema,
  releaseNotes: ContentIdentitySchema,
  patchNotes: Type.Object({
    title: text,
    url: Type.String({ pattern: "^https://store\\.steampowered\\.com/news/app/2597810/view/[1-9][0-9]*$" }),
    date: calendarDate,
  }, { additionalProperties: false }),
  changes: Type.Array(UpdateChangeSchema),
  coverage: ComparisonCoverageSchema,
}, { additionalProperties: false });
export type StaticUpdate = Static<typeof StaticUpdateSchema>;

export const StaticUpdateIndexSchema = Type.Array(Type.Object({
  current: UpdateReleaseSchema,
  previous: UpdateReleaseSchema,
  resource: resourceReference("compendium.static-update.v1"),
}, { additionalProperties: false }));