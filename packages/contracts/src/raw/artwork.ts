import { Type, type Static } from "typebox";
import { SourceAssetKeySchema } from "./database";

const integer = Type.Integer();
const text = Type.String();
const hash = Type.String({ pattern: "^[a-f0-9]{64}$" });

// One sprite read from the running game. `image` names the PNG the collector wrote beside its
// JSON; the scan host registers those bytes as evidence objects under `artwork/<sha256>.png`.
const artworkV1Record = Type.Object({
  family: text,
  nativeId: integer,
  role: Type.Union([Type.Literal("icon"), Type.Literal("portrait"), Type.Literal("artwork")]),
  sourceName: text,
  sourceFieldPath: text,
  status: Type.Union([Type.Literal("extracted"), Type.Literal("unsupported"), Type.Literal("missing")]),
  reason: Type.Union([text, Type.Null()]),
  image: Type.Union([Type.Null(), Type.Object({ sha256: hash, bytes: integer, width: integer, height: integer, file: text })]),
});
export const ArtworkV1Schema = Type.Object({
  schemaVersion: Type.Literal("compendium.artwork.v1"),
  frame: integer,
  totals: Type.Object({ extracted: integer, unsupported: integer, missing: integer, families: Type.Record(text, integer) }),
  records: Type.Array(artworkV1Record),
});
export const ArtworkRecordSchema = Type.Union([
  Type.Object({ ...artworkV1Record.properties, family: Type.String({ pattern: "^(?!regions$)" }), sourceKey: Type.Null() }),
  Type.Object({ ...artworkV1Record.properties, family: Type.Literal("regions"), sourceKey: SourceAssetKeySchema,
    nativeId: Type.Union([Type.Integer({ minimum: 0 }), Type.Null()]) }),
]);
export const ArtworkSchema = Type.Object({
  ...ArtworkV1Schema.properties, schemaVersion: Type.Literal("compendium.artwork.v2"), records: Type.Array(ArtworkRecordSchema),
});
export type ArtworkRecord = Static<typeof ArtworkRecordSchema> | Static<typeof artworkV1Record>;
export type Artwork = Static<typeof ArtworkSchema> | Static<typeof ArtworkV1Schema>;
