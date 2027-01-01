---
name: game-update
description: Update the compendium to a new Afallon Steam build, from Steam install through scans, catalog, publication, and accept-update. Use when the game has a new patch or when a step of an update fails.
---

# Afallon game update

An update turns a new Steam build into an accepted catalog and publication. Each step writes immutable, content-addressed evidence, and later steps cite earlier runs by run ID. Work through the steps in order and record every run ID in `local/<release>/runs.md` as you go. The report at the end needs them.

## Before you start

- Run the CLI from the main checkout. It holds the ignored `artifacts/`, `local/`, `research/`, and `.recovered/`. Code changes go to the working branch; fast-forward the main checkout before you run changed code.
- Start from a clean state: no unaccepted candidate and no open data change. An update compares against the accepted build in `artifacts/accepted-build.json`.
- Read the release notes first. Save the Steam news item as JSON: `curl -s 'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=2597810&count=5&maxlength=0&format=json'`, then select the item by title. Name the risk areas that the notes give. The update report must classify each of them, and only them. The notes say what to check. The new build shows which records changed and how many.
- Take the authored inputs of the accepted build from `updates/<accepted build>/`. It holds the scan plans, the map-space profile, the presentation, the mechanics rules, the coverage policy and the runs of that update. Git keeps it, unlike `local/`. The accepted catalog is in `artifacts/`, which holds only what a deployment and the next update need.
- Raw scan output is large and nothing needs it after acceptance. Keep it and a copy of the game outside `~/src`, which is backed up every night. Build 27015156 used `~/.local/share/afallon-scan/<build>/` with `artifacts` as `outputRoot`. Start that store as a copy of the `artifacts/` of the main checkout, so that the comparison finds the accepted build. Run the tools of `tools/update/` from that folder, because they read `artifacts/` below the current folder.
- Use a new file name for every authored input. Never overwrite an input, a report, or research evidence.
- Use a configuration with every field of `config.example.json`. `local/config.json` can be stale; check before use. Its `mapSpaceProfile` names one build's profile: scans ignore it, but captures fail with "The spatial profile belongs to another game build" until a copy of the configuration names the new build's profile (step 4).

## 1. Install the build

1. Close the game. End the CrossOver session of the Steam bottle: kill every process whose open files are under `Bottles/Steam` (`lsof -p <pid>`), including old `services.exe`, `winedevice.exe`, and `wineserver` processes. Orphaned sessions survive for weeks and make a new Steam client hang without writing a log line.
2. `bun run compendium update --config <config> --version <release>`. It starts Steam, requests a validation of app 2597810, and waits for the scheduler result and a fully installed manifest (`StateFlags` 4). It registers the Steam log ranges as an update receipt run.
3. If it fails with "Steam did not become ready", Steam wrote no logon line. Repeat step 1; do not raise the timeout.

## 2. Compare declarations

1. Get the pinned Cpp2IL (`CPP2IL_VERSION` in `apps/compendium-cli/src/recover.ts`). The download of the pinned build has expired, so build it from its commit. Clone `https://github.com/SamboyCoding/Cpp2IL`, check out `5fb20304df698ffd3d0e664b2a698cd911dc9d57`, and run in its `Cpp2IL/` folder: `V=/p:VersionSuffix=development.1736+5fb2030; GITHUB_ACTIONS=true nix shell nixpkgs#dotnet-sdk_10 -c sh -c "dotnet restore -r osx-arm64 $V; dotnet publish -c Release -f net10.0 -r osx-arm64 $V --no-restore --self-contained"`. Its `--version` must print the pinned version. If the package source `nuget.samboy.dev` is down, add `~/.nuget/packages` as a source in `nuget.config`. Keep the binary in `local/tools/`.
2. `bun run compendium recover --config <config> --cpp2il <binary>` writes `.recovered/steam-<build>-<metadata>` and keeps the previous snapshot.
3. `bun tools/update/compare-declarations.ts <previous> <current> <domains.json> <output>`. Run it once with `{}` as domains, read the member changes, then write the reviewed domain classifications and run it again to a new output.
4. Register the snapshot receipt (`--schema compendium.cpp2il-snapshot-receipt.v1`), the comparison, and the release notes with `bun run compendium register --store artifacts --build <build> --file <file>`.

The comparison tells you which collectors and decoders can break. Fix those before scanning.

## 3. Scan

1. Copy the accepted build's scan plans from `updates/<accepted build>/scan-plans/`. Plans use `compendium.scan-plan.v2`. The first plan holds the overworld scene alone and names it as `artworkTarget`; the catalog reads canonical facts and artwork only from that target. A scene's number can change between builds (the overworld was 44 and is 47 since 27015156), so read it from the new scene list. The other plans name no artwork target and hold at most four scenes each. Run `tools/update/author-scan-arrivals.ts <accepted catalog.sqlite> <plans...>`; it rewrites the given plans in place. A stream target can get a new ID when the game moves its parent, even if the scenery stays in place.
2. `bun tools/update/scan-plans.ts <config> <plans...>` runs the plans one after the other. The game keeps memory from every scene it loads: on build 27015156 it held 4 GB after nine scenes and 20 GB after thirteen, and at most 8.6 GB with four scenes per plan. The tool therefore starts a fresh game for each plan, loads the research character with `load-character.ts`, scans, and quits the game. It waits for 35 % free memory before each start and ends the game at 20 GB. Every finished plan stays stored. After a failure it prints the plans that are still missing. A plan with streamed sources needs a character that starts in the overworld, because the sources exist only while it is loaded. A game that was ended during a scan can leave the character's save in another scene, so copy the original save back first. Read each outcome. A failed target is not a gap to skip. A scene target takes about a minute, and the artwork target takes about two more.
3. `tools/update/check-scan-arrivals.ts` checks the arrivals that the scans used.
4. New scenes need new plan targets. Compare the scene list of the new scans with the accepted catalog.

Time the steps from the run manifests (`timestamps`) and, inside a scan, from the write times of the `targets/NNN/*.context.json` objects. A step that grows with each target of a run points to a cost that scales with the run's size.

## 4. Map spaces and imagery

1. `author-map-profile.ts` and `verify-map-profile.ts` author and check the map-space profile. Register it.
2. `sweep-map-zones.ts`, `author-game-map-plans.ts`, then `bun run compendium game-map` produce the game maps. `extract-overworld-texture.py` needs `UnityPy` (`uv run --with UnityPy`); `author-overworld-plan.ts` uses its image. The sweep of build 27015156 is kept in `~/.local/share/afallon-scan/mapzones-27015156`, so a correction of that build needs no new sweep.
3. `author-capture-plans.ts` re-authors the reviewed terrain plans, `capture-plans.ts` captures each plan in its own sweep, and `bun run compendium pyramid` builds the tiles. The twelve world-surface plans of build 25434619 captured in about 10 minutes; run them in the background and record each run.

A correction of the accepted build starts from the small store in `artifacts/`. Copy it with `cp -cR`, and publish its catalog with the changed code or presentation. The store lists the accepted runs in `sealed-runs.json`, so the checks don't ask for the raw scans behind them. New scans or changed rules need a new catalog, and a new catalog needs all scans of the build. Put the captured tiles of the accepted publication into the store, register its `compendium.static-imagery.v2` file of the world map, and name it in `publishedImagery` of the publish plan. Staging fails when a map loses its game map or its photographs.

The store of build 27015156 lacks the original pictures and game maps. For a correction of that build, register the imagery files of all maps in `publishedImagery` and `updates/27015156/published-artwork.json` as `publishedArtwork`, and put the published pictures and tiles into the store. `keep-release.ts` keeps the originals of later builds.

To diagnose a slow capture, run `bun run compendium capture --config FILE --plan FILE --candidate --timing-trace FILE`. Set `--timing-trace` to a new file in an existing directory outside the artifact store. Timing is off without the flag. A timed run samples idle Unity frame progress over ten seconds before it starts capture. Trace lines are written as the command runs and are not capture artifacts. Each JSON line has `schemaVersion`, `event`, `hostMs` (monotonic milliseconds since opening the trace), and optional `details`. Native events include Unity `frame`, Stopwatch `ticks`, and `ticksPerSecond` in `details`. Compare native timestamps only with other native timestamps, not with `hostMs`.

## 5. Catalog

1. Copy the accepted coverage policy to the new build id and register it (`--schema compendium.coverage-policy.v1`): the review references the policy object, and the catalog fails with ENOENT on that object when it is not registered. `author-bootstrap-review.ts` writes the open review from the policy. Register the review (`--schema compendium.coverage-review.v1`), author the plan with `author-catalog-plan.ts` (`--canonical-scan` is the run of the artwork plan, `--canonical-target` is its artwork target), and run `bun run compendium catalog --store artifacts --plan <plan> --candidate`.
2. `author-coverage-review.ts` writes the complete review from that catalog. Register it and build the final catalog.
3. The plan names the reviewed mechanics rules. Rules cite evidence of one build: review each rule against the new build and register a new rules record for it, as the [native-analysis skill](../native-analysis/SKILL.md#turn-a-finding-into-a-published-rule) describes. Publish a system only when its data has a stable source in the game files. When it exists only in a save or a session, record it in the update report as outside the catalog.
4. `compare-catalogs.ts <accepted> <candidate>` lists what changed. Explain every removal before you publish. The recorded height of an object can differ between two scans of the same build, so a difference in height alone is not a game change.

## 6. Publish and check

1. Register the reviewed presentation (`compendium.publication-presentation.v3`: world offsets, bounds, exclusions, unreleased content groups) for the new build. Its `catalogId` must match the catalog, or publish fails with "Static resource catalog mismatch".
   - When the build holds content that has not shipped, such as a region that the notes say is still coming, ask whether to withhold it. `bun tools/update/list-unreleased-candidates.ts <candidate catalog> <accepted catalog>` lists the new records that nothing provides. Put the reviewed ones in an `unreleasedContent` group as seeds, with one evidence text for the group. Run the tool again with the presentation as a third argument: it lists everything the groups withhold and every new record that stays published. Publication withholds the same set.
   - Read the catalog command's JSON warnings. A seed that gains a placement, a spawn, or a published provider appears there with its group. Publication rejects a presentation that still withholds it. When the content ships, remove the group.
2. Set `comparison.previous` in the publish plan to the previous accepted build's `buildId`, `catalog`, and `publication` from its accepted descriptor. Use `comparison.current` only when first adding a comparison to a build that was already accepted. In that case, use the retained current release that supplied the facts and follow its rollback descriptors to the preceding distinct build. A same-build publication otherwise retains the existing comparison without these fields.
3. Use the already registered Steam news item as `release.releaseNotes`. A comparison requires app `2597810` and the complete title `Afallon <version>` without any other text.
4. `bun run compendium publish --store artifacts --output <candidate root> --plan <plan> --candidate`, then write the candidate selection to `<candidate root>/selected.json`. Keep this root separate from the accepted root.
5. Get the baseline directory from the accepted root's `selected.json`. Run `bun run stage:production <candidate root> <accepted publication directory> --verified-update --report-dir local/<release>/publication-review`. Read `publication-diff.md` for the summary and `publication-diff.json` for the affected entries.
   - Verified-update staging reads `<accepted publication directory>.reader.json`. Deployment saves this summary after its production smoke check. For a legacy deployment without it, capture reader counts and search link behavior from the deployed site and confirm its publication ID before creating the summary. Do not generate the baseline with the candidate's display rules.
   - A correction of the accepted build lists every map spot that goes away as `removed map spots:<map>`. Find the object in the scan or the game files before you write a reason, because two scans of one build can differ for a reason that is not in the game.
   - Fix unexpected differences and stage the corrected candidate. For intentional differences, author and review `local/<release>/expected-changes.json` with `baseline` and `candidate` set to the report's publication IDs and a `changes` array. Each entry has the exact `id` and `sha256` from the report and a `reason` that explains why the change belongs in the release. Then stage with `--expected-changes <file>`. Leave this flag out when there are no differences.
   - Stage in every checkout whose development server is used, including the main checkout. Check the dev site in a browser at 1440 and 390 px: map, search, each entity kind, relations, artwork, coverage, What changed, and every risk area of the notes. Incomplete coverage belongs in the metadata, the reports and the Coverage page, not in a banner on the map.
   - Build the production site and run the [checks of the built site](../../../CONTRIBUTING.md#check-the-built-site). When a page address or heading changed, review the search destinations in `apps/site/src/lib/discovery.ts`. When a recipe, vendor or resource changed, review the Crafting Planner and the starter routes in `apps/site/src/lib/server/walkthrough.ts`, and confirm a changed stop in the game.

## 7. Accept and deploy

1. Author the [update report](../../../packages/contracts/src/update-report.ts). Use `compendium.update-report.v3` for a publication with a current comparison. In `readerComparison`, record the two input releases from the publish run's `update-inputs.json` and the comparison resource's byte count and hash from the root `updates` index. When the current input is the candidate, use the candidate publication's manifest and root. Keep the installation identities and the declaration comparison separate. The other evidence pointers must name the current build. When two bounds in the game data contradict each other, check the original record. Correct them only with evidence from this build, or leave the range out and report it.
2. Rehearse the acceptance first, because it changes the selected publication. In a worktree, copy the scan store and the accepted publication root with `cp -cR`, which takes no space on this Mac, and run step 4 on the copies.
3. Ask before accepting the update, pushing and deploying.
4. Run this in the main checkout, at the commit to deploy: `bun run compendium accept-update --store <scan store> --report <report> --expected <sha256 of its accepted-build.json>`. If candidate staging used `--expected-changes`, pass the same flag and reviewed file. If the prior descriptor has no `publicationRoot`, add `--publication-root <accepted root>`. Acceptance materializes the candidate from the store, reruns parity and publication review against the prior selection, and retains the exact reviewed file.
5. Move the old `artifacts/` of the main checkout aside and run `bun tools/update/keep-release.ts <scan store> artifacts`. It copies the accepted catalog, the pages and the reviewed inputs, about 1.6 GB for build 27015156. `deploy` reads the accepted build from there.
6. Run `bun run compendium deploy`. It reuses the accepted review evidence and checks the prerendered home and list pages, search index, and map shell before uploading. After its smoke check passes, open production and check that the home page and footer show the accepted release version, patch date, data date, and Patch Notes link.
7. Save the new inputs and run IDs to `updates/<build>/` in Git and delete the folder of the previous build there. Delete the old `artifacts/`, the scan store and the copy of the game.

`bun run compendium clean` shrinks a store that you want to go on using. Run it with no other store command, read the report and repeat it with `--apply`. It keeps the scans that the accepted report cites, so it does not replace step 5.
