import { Type, type Static } from "typebox";
import { ContentIdentitySchema, type ContentIdentity } from "../lifecycle";
import { tileSize } from "../public/primitives";

const text = Type.String({ minLength: 1 });
const id = Type.String({ pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" });
const integer = Type.Integer();
const count = Type.Integer({ minimum: 0 });
const positive = Type.Number({ exclusiveMinimum: 0 });
const relativePath = Type.String({ minLength: 1, pattern: "^(?!/)(?![A-Za-z]:)[^\\u0000-\\u001f\\u007f]+$" });
const hash = Type.String({ pattern: "^[a-f0-9]{64}$" });
export const TilePlanSchema = Type.Object({
  schemaVersion: Type.Literal("compendium.tile-plan.v3"),
  buildId: text,
  mapSpaceId: Type.Literal("world-surface"),
  profile: ContentIdentitySchema,
  sources: Type.Array(ContentIdentitySchema, { minItems: 1, maxItems: 4096 }),
  tileSize: Type.Optional(Type.Integer({ minimum: 1, maximum: 2048 })),
  format: Type.Optional(Type.Literal("webp")),
}, { additionalProperties: false });
export type TilePlan = Static<typeof TilePlanSchema>;

export const TileCoverageSchema = Type.Object({
  state: Type.Union([Type.Literal("captured"), Type.Literal("empty"), Type.Literal("partial"), Type.Literal("missing")]),
  coveredPixels: count,
  emptyPixels: count,
  missingPixels: count,
  sourceTileIds: Type.Array(text),
});
export type TileCoverage = Static<typeof TileCoverageSchema>;
export type TileBounds = { min: { x: number; y: number }; max: { x: number; y: number }; width: number; height: number };

export const TileFileSchema = Type.Object({
  z: integer,
  x: integer,
  y: integer,
  width: Type.Integer({ minimum: 1 }),
  height: Type.Integer({ minimum: 1 }),
  coverage: TileCoverageSchema,
  path: relativePath,
  bytes: count,
  sha256: hash,
  mediaType: Type.Literal("image/webp"),
});
export type TileFile = Static<typeof TileFileSchema>;

export const TileLevelSchema = Type.Object({
  z: integer,
  tiles: Type.Array(TileFileSchema),
});
export type TileLevel = Static<typeof TileLevelSchema>;

export const TileSourceProvenanceSchema = Type.Object({
  manifest: ContentIdentitySchema,
  runId: text,
  captureSet: ContentIdentitySchema,
  sceneNativeId: count,
  scenePath: text,
  mapSpaceId: id,
  completeImagery: Type.Literal(false),
  width: Type.Integer({ minimum: 1 }),
  height: Type.Integer({ minimum: 1 }),
  tiles: Type.Array(Type.Object({
    id: text,
    compatibilityKey: hash,
    status: Type.Union([Type.Literal("captured"), Type.Literal("reused")]),
    empty: Type.Boolean(),
    origin: Type.Object({ runId: text, ownerToken: text, captureKey: text }),
    verticalBounds: Type.Object({ minY: Type.Number(), maxY: Type.Number() }),
    image: ContentIdentitySchema,
    raster: ContentIdentitySchema,
    readiness: ContentIdentitySchema,
    restoration: ContentIdentitySchema,
    nativeContext: Type.Array(ContentIdentitySchema, { minItems: 1 }),
    cleanup: Type.Object({ capture: ContentIdentitySchema, sweep: ContentIdentitySchema }),
  })),
});
export type TileSourceProvenance = Static<typeof TileSourceProvenanceSchema>;

export const TilePyramidSchema = Type.Object({
  schemaVersion: Type.Literal("compendium.tile-pyramid.v4"),
  buildId: text,
  mapSpaceId: id,
  plan: ContentIdentitySchema,
  profile: ContentIdentitySchema,
  coordinateSystem: Type.Literal("map-space-xy"),
  pixelConvention: Type.Literal("top-left-edges"),
  extent: Type.Tuple([Type.Number(), Type.Number(), Type.Number(), Type.Number()]),
  minZoom: integer,
  maxZoom: integer,
  format: Type.Literal("webp-lossless"),
  tileSize,
  levels: Type.Array(TileLevelSchema, { minItems: 1 }),
  sources: Type.Array(TileSourceProvenanceSchema, { minItems: 1 }),
  coverage: Type.Object({
    complete: Type.Boolean(),
    blocker: Type.Boolean(),
    reasons: Type.Array(text),
    missingPositions: Type.Array(Type.Object({ z: integer, x: integer, y: integer })),
    emptyPositions: Type.Array(Type.Object({ z: integer, x: integer, y: integer })),
    partialPositions: Type.Array(Type.Object({ z: integer, x: integer, y: integer })),
  }),
  totals: Type.Object({ files: count, bytes: count }),
});
export type TilePyramid = Static<typeof TilePyramidSchema>;
export interface TileGenerationResult {
  manifest: ContentIdentity;
  manifestPath: string;
  index: ContentIdentity;
  imagery: ContentIdentity;
  files: number;
  bytes: number;
  complete: boolean;
}
