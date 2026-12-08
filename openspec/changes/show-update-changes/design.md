## Context

The first comparison is Afallon 0.16.7, Steam build `27015156`, against 0.16.3, build `25653798`. The calculation baseline for 0.16.7 is catalog `3cb7d335ffd5d9c5b685353b33d86ddda333552acb5b6e041b31a1a20d3b11d7` (publication `835d1b20`). Its rollback descriptor identifies the retained 0.16.3 catalog `d5b0b4b3e2161010e0de6fff10a2be305063990eb7c139080a9eb844edee0e15` (publication `71ccdd12`). The selected 0.16.7 publication is `e26a3234` with catalog `14902c742ba26a83d76243b03fc26b08a14d4eb54509f8abed430ee1dc949ba1`. It contains three additional Combat examples. Use that selection for staging parity and rollback, not as the previous game build or as evidence that the game changed. Read-only SQLite counts find 4,154 shared canonical keys, 367 added, and zero removed in the comparison pair. Both catalogs have populated `progression_facts`. Neither raw key counts nor table presence establish what changed for readers.

Both `local/update-0-16-7/update-report-27015156-3.json` and `local/followups-0-16-7/update-report-27015156-followups-1.json` conform to the shape in `packages/contracts/src/update-report.ts:64-85`. `previous` and `current` identify installations by `buildId` and `inputHashes`. The first report's `previous.buildId` is `25653798`, while both follow-up installation IDs are `27015156`. Both reports point at the same Cpp2IL declaration comparison in `artifacts.buildComparison`. It is not a catalog row diff or a reader comparison. Catalog row reconciliation is a separate operator check in the [game-update procedure](../../../.agent/skills/game-update/SKILL.md).

Publication already pairs the report's registered `artifacts.releaseNotes` with the publish plan's `release.releaseNotes` object and verifies the root's release at acceptance (`apps/compendium-cli/src/accept-update.ts:118-136`). The 0.16.7 accepted root links "Afallon 0.16.7" at `https://store.steampowered.com/news/app/2597810/view/1850460852998840`. `packages/contracts/src/public/resources.ts:331-358` builds the public article URL from the registered news item's `appid` and `gid`, not its feed URL. The hub and footer already read `release.patchNotes` (`apps/site/src/routes/+page.svelte:74-76` and `apps/site/src/lib/PageShell.svelte:149-152`).

`packages/publication/src/build.ts:83-92,119-135` computes reviewed and unreleased exclusions before projection and records both in the static exclusions resource. The 0.16.7 evidence includes 107 unreleased seeds and 260 unreleased dependents. The 0.16.3 publication has a v1 exclusions resource. Both roots and their referenced resources are separately identifiable from their catalogs.

## Goals / Non-Goals

**Goals:**
- Generate a stable, useful comparison from two verified catalogs before acceptance.
- Preserve comparison pages for accepted builds when future publications replace the current one.
- Keep patch notes separate from catalog evidence and from the operator report.

**Non-Goals:**
- Automatic deployment or remote fetches during a reader request.
- Claims that every release-note change appears in static authored data.
- A patch-history page for a build with no verified previous catalog.

## Decisions

### Compare stable page and fact projections, not SQLite bytes

Verify both sealed catalog inputs and the accepted publication evidence for each comparison. Derive named, typed facts using the same reader-facing projection on both catalogs. Use stable entity keys and the matching member keys of grouped NPC and ability pages (`packages/publication/src/grouping.ts`). Report a split or merge as a membership change. Compare labels, descriptions, stats, rewards, crafting inputs and products, and supported authored source relations. Normalize display labels and sort unordered relations. Report a kind or field as not comparable if its meaning is not supported on both sides. A difference in page coverage due only to the site's projections or an exclusion policy is not a game addition or removal.

Use the verified publication cohort and exclusions for each side, including grouped member and embedded keys where relevant. Apply the publisher's exclusions before comparing candidates and read historical coverage and exclusions using their recorded versions. Omit records withheld on either side from entries, references, old values, and coverage counts. Recompute the public facts of released pages without the withheld participants. For example, an unreleased merchant cannot create a change to a released item's sources. Retained comparison pages must also omit records withheld by the publication serving them. Recheck retained entries and their values against the current withheld set without reading names or links from the operator report into the site.

Do not compare build IDs, scan coordinates, placement/source identities, provenance, scan timestamps, file paths, or image hashes. A merchant source can still change. Compare the item, stable merchant identity, currency, price, and other proven authored facts rather than an `item_sources.source_key` or a placement ID. Use the same typed relation that supplies the reader's `soldBy` rows (`packages/catalog/src/queries.ts:616` and `packages/publication/src/documents/items.ts:286-289`). Show old and new values when known. A removed page keeps its prior readable name without a dead link. Resolve links from the serving publication, not guessed slugs.

Alternative: compare published JSON documents from two releases. That mixes site changes, captured map positions, and document schema changes with game changes. The catalog projection separates the authored facts from presentation.

### Make the update document a publication resource

Extend the publish plan with verified references to retained comparison inputs. For a new build, use the candidate catalog and its projected cohort for the current side before sealing the publication. For the 0.16.7 backfill, use both retained comparison inputs. Neither build's comparison requires the candidate root's hash while the publisher is generating it. Generate one typed resource for each retained accepted comparison and index it by build in the static root. Its payload names the two compared builds and catalogs and records coverage, grouped changes, and the matching Steam article. The outer identity always matches the root serving it (`packages/contracts/src/public/graph.ts:38-44`). On later builds, retain verified comparisons, apply the current withholding rules, and rebind links and the outer identity to the new root. A same-build republication carries forward the comparison with the previous game build, not a comparison of the build with itself. No rejected candidate enters the archive. Traverse the new edges during graph verification and enforce the existing document budget. Do not generate a comparison for an unverified baseline.

Alternative: fetch two SQLite files in SvelteKit when a reader opens the page. That breaks static staging and sends catalogs to the browser. The operator report is not a substitute because it includes non-public and scan-level evidence.

### Reuse the registered release notes

Read the already registered Steam news item and the root's derived patch metadata. Require the exact title `Afallon ${releaseVersion}` and app `2597810` for an update comparison. Reject a missing or mismatched item before the comparison can be accepted. Do not add a separate Steam fetch, use the feed URL, or compare the news body as game facts. The current comparison uses the same article as the existing footer and hub.

### Bind comparison to update acceptance

Extend the report with a reader comparison reference and the verified catalog and publication identities of both comparison inputs. Keep the current installation identities, evidence pointers, check areas, and note-risk dispositions distinct from those comparison inputs. In particular, do not put a previous-build object into the current-build evidence list (`packages/contracts/src/update-report.ts:133-153`). Keep `artifacts.buildComparison` for declarations. Preserve the ability to read retained v2 reports, and make the new comparison evidence discoverable by acceptance and cleanup (`apps/compendium-cli/src/accept-update.ts:101-112,208-220`). For same-build backfill, the report's two installation identities still describe the same installation, while the comparison names two distinct game builds.

Verify the comparison and its report bindings before accepting. A new-build comparison uses the prior accepted build as its baseline. For the 0.16.7 backfill, follow the retained descriptor chain to the previous distinct build instead. Reuse `accept-update` to materialize the candidate from stored publish outputs, stage against the selected publication, and select the catalog and publication together. Preserve compare-and-swap and rollback. See the [game-update procedure](../../../.agent/skills/game-update/SKILL.md#7-accept-and-deploy) for the operator steps.

## Risks / Trade-offs

- Presence of a table does not prove that earlier records express the same fact. Test each comparison family with a known populated row and report unavailable coverage without inventing an addition.
- Page grouping can change. Compare member keys under the same grouping rules to distinguish genuine membership changes from projection changes.
- A source can acquire different placement IDs without changing an authored relation. Test both a coordinate-only rescan and a real merchant change.
- A withheld participant could leak through a relation, an old value, a subtotal, or a retained comparison. Apply exclusion checks to all four.
- Keep the root index small and enforce a per-resource budget for retained comparisons.

## Migration Plan

Backfill with the two retained release inputs. Build the publication candidate using the selected 0.16.7 catalog without rescanning or rebuilding an unchanged catalog. Verify published and withheld controls against the retained evidence. Stage for browser review at 1440 px and 390 px, then use the existing acceptance workflow. Deployment is separate.
