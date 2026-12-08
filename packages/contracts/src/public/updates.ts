import { Type, type Static } from "typebox";
import { ContentIdentitySchema } from "../lifecycle";
import { PublicPageKindSchema } from "./documents";
import { calendarDate, count, resourceReference, StaticResourceIdentityFields, text } from "./primitives";

const UpdateReleaseSchema = Type.Object({ ...StaticResourceIdentityFields, version: text }, { additionalProperties: false });
const ComparisonCoverageSchema = Type.Object({
  compared: Type.Array(Type.Object({ kind: PublicPageKindSchema, count }, { additionalProperties: false })),
  gaps: Type.Array(Type.Object({ kind: PublicPageKindSchema, facts: Type.Array(text, { minItems: 1, uniqueItems: true }) }, { additionalProperties: false })),
}, { additionalProperties: false });
const UpdateLinkSchema = Type.Object({ key: text, kind: PublicPageKindSchema, slug: text }, { additionalProperties: false });
const UpdateChangeSchema = Type.Object({
  status: Type.Union([Type.Literal("added"), Type.Literal("removed"), Type.Literal("changed")]),
  kind: PublicPageKindSchema,
  name: text,
  link: Type.Optional(UpdateLinkSchema),
  facts: Type.Array(Type.Object({ label: text, before: Type.Array(text), after: Type.Array(text) }, { additionalProperties: false })),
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