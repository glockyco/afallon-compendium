import { schemaRegistry } from "../schema-registry";
import {
  CanonicalSchema,
  CanonicalV4Schema,
  CanonicalV5Schema,
  CanonicalV6Schema,
  CanonicalV7Schema,
  LocalizationSchema,
  LootRulesSchema,
  ObservationContextSchema,
  QuestLevelsSchema,
  RelationshipsSchema,
  RelationshipsV1Schema,
  RelationshipsV2Schema,
  SupportSchema,
  SupportV1Schema,
  SupportV2Schema,
  SupportV3Schema,
  SupportV4Schema,
  SupportV5Schema,
} from "./database";
import { ArtworkSchema, ArtworkV1Schema } from "./artwork";
import { FactionRolesSchema } from "./faction-roles";
import { CorruptionCaptureSchema, CorruptionCaptureV1Schema, CorruptionCaptureV2Schema } from "./corruption";
import { NpcProducersSchema } from "./npc-producers";
import { AddressableGraphSchema, PlacementIdentityResultSchema, PlacementSnapshotSchema, SceneSourceIssuesSchema, SerializedAssetIndexSchema } from "./placement";
import { RuntimeScanStateSchema, ScanCollectorDispositionSchema, ScanCoverageSchema, ScanEvidenceArtifactSchema, ScanPlanSchema, ScanPlanningEvidenceSchema, ScanSourceEvidenceSchema, ScanTargetEnvelopeSchema, ScanTargetSchema, SceneVisitSchema, StreamCleanupSchema, StreamVisitSchema, TraversalPlanSchema } from "./traversal";
import { WorldInventorySchema } from "./world-inventory";
import { WorldSourcesSchema, WorldSourcesV8Schema, WorldSourcesV9Schema, WorldSourcesV10Schema, WorldSourcesV11Schema } from "./world-sources";

schemaRegistry.register("compendium.observation-context.v1", ObservationContextSchema);
schemaRegistry.register("compendium.canonical.v4", CanonicalV4Schema);
schemaRegistry.register("compendium.canonical.v5", CanonicalV5Schema);
schemaRegistry.register("compendium.canonical.v6", CanonicalV6Schema);
schemaRegistry.register("compendium.canonical.v7", CanonicalV7Schema);
schemaRegistry.register("compendium.canonical.v8", CanonicalSchema);
schemaRegistry.register("compendium.localization.v1", LocalizationSchema);
schemaRegistry.register("compendium.quest-levels.v1", QuestLevelsSchema);
schemaRegistry.register("compendium.corruption-capture.v1", CorruptionCaptureV1Schema);
schemaRegistry.register("compendium.corruption-capture.v2", CorruptionCaptureV2Schema);
schemaRegistry.register("compendium.corruption-capture.v3", CorruptionCaptureSchema);
schemaRegistry.register("compendium.support.v1", SupportV1Schema);
schemaRegistry.register("compendium.support.v2", SupportV2Schema);
schemaRegistry.register("compendium.support.v3", SupportV3Schema);
schemaRegistry.register("compendium.support.v4", SupportV4Schema);
schemaRegistry.register("compendium.support.v5", SupportV5Schema);
schemaRegistry.register("compendium.support.v6", SupportSchema);
schemaRegistry.register("compendium.artwork.v1", ArtworkV1Schema);
schemaRegistry.register("compendium.artwork.v2", ArtworkSchema);
schemaRegistry.register("compendium.relationships.v1", RelationshipsV1Schema);
schemaRegistry.register("compendium.relationships.v2", RelationshipsV2Schema);
schemaRegistry.register("compendium.relationships.v3", RelationshipsSchema);
schemaRegistry.register("compendium.loot-rules.v1", LootRulesSchema);
schemaRegistry.register("compendium.faction-roles.v1", FactionRolesSchema);
schemaRegistry.register("compendium.npc-producers.v3", NpcProducersSchema);
schemaRegistry.register("compendium.addressable-locations.v1", AddressableGraphSchema);
schemaRegistry.register("compendium.scene-source-issues.v2", SceneSourceIssuesSchema);
schemaRegistry.register("compendium.serialized-assets.v2", SerializedAssetIndexSchema);
schemaRegistry.register("compendium.placement-snapshot.v1", PlacementSnapshotSchema);
schemaRegistry.register("compendium.placement-identities.v1", PlacementIdentityResultSchema);
schemaRegistry.register("compendium.traversal-plan.v1", TraversalPlanSchema);
schemaRegistry.register("compendium.scan-target.v1", ScanTargetSchema);
schemaRegistry.register("compendium.scan-plan.v2", ScanPlanSchema);
schemaRegistry.register("compendium.scan-planning-evidence.v1", ScanPlanningEvidenceSchema);
schemaRegistry.register("compendium.scan-collector-disposition.v1", ScanCollectorDispositionSchema);
schemaRegistry.register("compendium.scan-coverage.v1", ScanCoverageSchema);
schemaRegistry.register("compendium.scan-evidence-artifact.v2", ScanEvidenceArtifactSchema);
schemaRegistry.register("compendium.runtime-scan-state.v1", RuntimeScanStateSchema);
schemaRegistry.register("compendium.scan-source-evidence.v1", ScanSourceEvidenceSchema);
schemaRegistry.register("compendium.scan-target-envelope.v2", ScanTargetEnvelopeSchema);
schemaRegistry.register("compendium.scene-visit.v2", SceneVisitSchema);
schemaRegistry.register("compendium.stream-visit.v1", StreamVisitSchema);
schemaRegistry.register("compendium.stream-cleanup.v1", StreamCleanupSchema);
schemaRegistry.register("compendium.world-inventory.v2", WorldInventorySchema);
schemaRegistry.register("compendium.world-sources.v8", WorldSourcesV8Schema);
schemaRegistry.register("compendium.world-sources.v9", WorldSourcesV9Schema);
schemaRegistry.register("compendium.world-sources.v10", WorldSourcesV10Schema);
schemaRegistry.register("compendium.world-sources.v11", WorldSourcesV11Schema);
schemaRegistry.register("compendium.world-sources.v12", WorldSourcesSchema);

export * from "./artwork";
export * from "./database";
export * from "./corruption";
export * from "./faction-roles";
export * from "./npc-producers";
export * from "./placement";
export * from "./traversal";
export * from "./world-inventory";
export * from "./world-sources";
