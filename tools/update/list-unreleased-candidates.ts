// Operator tool: lists the records that are new since the accepted catalog and that no placed source, spawner, world
// source, or other record provides. These are the seed candidates of an unreleased content group. With a presentation,
// it also runs the publication's own computation for that presentation's groups and lists what they withhold and every
// new record that stays published, so the review sees exactly what publish will do.
// usage: bun tools/update/list-unreleased-candidates.ts CANDIDATE_CATALOG_SQLITE ACCEPTED_CATALOG_SQLITE [PRESENTATION_JSON]
import { Database } from "bun:sqlite";
import { assertPublicationPresentation } from "../../packages/contracts/src/public";
import { queryCatalogSnapshot } from "../../packages/publication/src/index-resources";
import { buildProviderGraph, unreleasedExclusions } from "../../packages/publication/src/unreleased";

const [candidatePath, acceptedPath, presentationPath] = Bun.argv.slice(2);
if (!candidatePath || !acceptedPath) throw new Error("usage: list-unreleased-candidates CANDIDATE_CATALOG ACCEPTED_CATALOG [PRESENTATION]");
const candidate = new Database(candidatePath, { readonly: true }), accepted = new Database(acceptedPath, { readonly: true });
try {
  const acceptedKeys = new Set(accepted.query<{ entity_key: string }, []>("SELECT entity_key FROM canonical_entities").all().map((row) => row.entity_key));
  const catalog = queryCatalogSnapshot(candidate);
  const input = { entities: catalog.entities.records, facts: catalog.facts.records, relations: catalog.relations.records, spawnCandidates: new Set(catalog.spawnCandidates.records) };
  const graph = buildProviderGraph(input);
  const fresh = input.entities.filter((entity) => !acceptedKeys.has(entity.entityKey));
  const placedScenes = new Set(input.relations.placements.map((placement) => placement.sceneKey));
  const mapped = new Set(input.facts.places.filter((place) => place.mapSpaceIds.length > 0).map((place) => place.entityKey));
  const candidates = fresh.filter((entity) => (graph.providers.get(entity.entityKey)?.size ?? 0) === 0 && !placedScenes.has(entity.entityKey) && !mapped.has(entity.entityKey))
    .map((entity) => ({ key: entity.entityKey, name: entity.name }));
  const report: Record<string, unknown> = { buildId: catalog.entities.buildId, newRecords: fresh.length, seedCandidates: candidates };
  if (presentationPath) {
    const presentation: unknown = await Bun.file(presentationPath).json();
    assertPublicationPresentation(presentation);
    const withheld = unreleasedExclusions({ ...input, groups: presentation.unreleasedContent, exclusions: presentation.exclusions }, graph);
    const withheldKeys = new Set(withheld.map((entry) => entry.key)), reviewed = new Set(presentation.exclusions.map((entry) => entry.key));
    const names = new Map(input.entities.map((entity) => [entity.entityKey, entity.name]));
    report.withheld = withheld.map((entry) => ({ ...entry, name: names.get(entry.key) ?? null, new: !acceptedKeys.has(entry.key) }));
    report.newRecordsPublished = fresh.filter((entity) => !withheldKeys.has(entity.entityKey) && !reviewed.has(entity.entityKey))
      .map((entity) => ({ key: entity.entityKey, name: entity.name, providers: [...graph.providers.get(entity.entityKey) ?? []].sort() }));
    report.releasedRecordsWithheld = withheld.filter((entry) => acceptedKeys.has(entry.key)).map((entry) => entry.key);
  }
  console.log(JSON.stringify(report, null, 2));
} finally {
  candidate.close();
  accepted.close();
}
