---
name: game-update
description: Update the compendium to a new Afallon Steam build, from saving the old build through Steam install, code comparison, scans, catalog, publication, checks and approved release. Use when the game has a new patch or when a step of an update fails.
---

# Update to a new version of Afallon

Read the common rules first: `skill://game-update-steps`. If your agent can't open that address, read [the same file on GitHub](https://github.com/glockyco/omp-agent-setup/blob/main/plugin/skills/game-update-steps/SKILL.md). If you can read neither, the steps below are enough. Ask the maintainer before you publish anything.

An update turns a new Steam build into an accepted catalog and publication. Each step writes immutable, content-addressed evidence, and later steps cite earlier runs by run ID. Record every run ID in `local/<release>/runs.md` as you go, because the report in step 6 needs them.

- Run the CLI from the main checkout. It holds the ignored `artifacts/`, `local/`, `research/`, and `.recovered/`. Code changes go to the working branch; fast-forward the main checkout before you run changed code.
- Use a new file name for every authored input. Never overwrite an input, a report, or research evidence.
- Use a configuration with every field of `config.example.json`. `local/config.json` can be stale; check before use. Its `mapSpaceProfile` names one build's profile: scans ignore it, but captures fail with "The spatial profile belongs to another game build" until a copy of the configuration names the new build's profile ([step 3](#map-spaces-and-imagery)).

Two things have their own instructions: [correcting the data of the accepted build](references/correct-accepted-build.md) without a new build, and [finding out why a capture is slow](references/slow-capture.md).

## 1. Keep the old version and install the new one

### Check that the old version is saved

Do this before Steam replaces the game:

- The code is in `~/Library/Application Support/diffodil/builds/2597810/<accepted build>`. If the folder is missing, run `diffodil keep`. If the command is missing, install it from [diffodil.glockyco.com](https://diffodil.glockyco.com). On the maintainer's Mac an hourly job saves each installed build.
- The accepted catalog and pages are in `artifacts/` of the main checkout, and only there. Git doesn't have them. `artifacts/accepted-build.json` names the accepted build.
- The authored inputs are in Git under `updates/<accepted build>/`: the scan plans, the map-space profile, the presentation, the mechanics rules, the coverage policy and the runs of that update. Git keeps them, unlike `local/`.
- The older declarations are in `.recovered/`.

Start from a clean state: no unaccepted candidate and no open data change. An update compares against the accepted build in `artifacts/accepted-build.json`.

### Save the patch notes

Save the Steam news item as JSON: `curl -s 'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=2597810&count=5&maxlength=0&format=json'`, then select the item by title. Name the risk areas that the notes give. The update report must classify each of them, and only them. The notes say what to check. The new build shows which records changed and how many.

### Prepare the scan folder

Raw scan output is large and nothing needs it after acceptance. Keep it and a copy of the game outside `~/src`, which is backed up every night. Build 27015156 used `~/.local/share/afallon-scan/<build>/` with `artifacts` as `outputRoot`. Start that store as a copy of the `artifacts/` of the main checkout, so that the comparison finds the accepted build. Run the tools of `tools/update/` from that folder, because they read `artifacts/` below the current folder.

### Install the build

1. Close Afallon. Then look for other running games, because all games in the Steam bottle share one Steam. If one is running, wait or ask.
2. End the CrossOver session of the Steam bottle: kill every process whose open files are under `Bottles/Steam` (`lsof -p <pid>`), including old `services.exe`, `winedevice.exe`, and `wineserver` processes. Orphaned sessions survive for weeks and make a new Steam client hang without writing a log line.
3. `bun run compendium update --config <config> --version <release>`. It starts Steam, requests a validation of app 2597810, and waits for the scheduler result and a fully installed manifest (`StateFlags` 4). It registers the Steam log ranges as an update receipt run.
4. If it fails with "Steam did not become ready", Steam wrote no logon line. End the session again as in 2. Do not raise the timeout.
5. Compare the installed build with the public one, for example on [SteamDB](https://steamdb.info/app/2597810/patchnotes/). An old Steam client can show an old build as current.
6. Run `diffodil keep` to save the code of the new build.

## 2. List what changed

Compare the code before the scans, because it shows which readers can break. The data is compared at the end of step 3.

### Compare the methods

1. Run `nice -n 15 diffodil check` in the main checkout. [`diffodil.toml`](../../../diffodil.toml) lists the texts, probes and rules that it links to the changes.
2. Look at the number of methods it compared. Then read the changes linked to our files with `diffodil show --linked` and the others with `diffodil show --not-linked`.
3. Treat each entry as a lead. Afallon is an IL2CPP game, so Diffodil names methods that possibly changed and shows no C#. In its tests, about half of such entries were false alarms. It lists no new data fields for these games. To find out what a method does now, follow the [native-analysis skill](../native-analysis/SKILL.md).
4. Mark what you have handled with `diffodil done <name>... --note "<what you did>"`. The old build stays the base of the comparison until everything is done. Diffodil compares no data here, so close that part with `diffodil done --accept-unchecked --note "..."` after the comparison of the catalogs.

Never publish `.diffodil/`, because it holds code of the game. Git ignores it.

### Compare the declarations

Diffodil doesn't replace this comparison. It shows new and changed fields, and the update report cites it.

1. Get the pinned Cpp2IL (`CPP2IL_VERSION` in `apps/compendium-cli/src/recover.ts`). The download of the pinned build has expired, so build it from its commit. Clone `https://github.com/SamboyCoding/Cpp2IL`, check out `5fb20304df698ffd3d0e664b2a698cd911dc9d57`, and run in its `Cpp2IL/` folder: `V=/p:VersionSuffix=development.1736+5fb2030; GITHUB_ACTIONS=true nix shell nixpkgs#dotnet-sdk_10 -c sh -c "dotnet restore -r osx-arm64 $V; dotnet publish -c Release -f net10.0 -r osx-arm64 $V --no-restore --self-contained"`. Its `--version` must print the pinned version. If the package source `nuget.samboy.dev` is down, add `~/.nuget/packages` as a source in `nuget.config`. Keep the binary in `local/tools/`.
2. `bun run compendium recover --config <config> --cpp2il <binary>` writes `.recovered/steam-<build>-<metadata>` and keeps the previous snapshot.
3. `bun tools/update/compare-declarations.ts <previous> <current> <domains.json> <output>`. Run it once with `{}` as domains, read the member changes, then write the reviewed domain classifications and run it again to a new output.
4. Register the snapshot receipt (`--schema compendium.cpp2il-snapshot-receipt.v1`), the comparison, and the release notes with `bun run compendium register --store artifacts --build <build> --file <file>`.

The comparison tells you which collectors and decoders can break. Fix those before scanning.

### Read the patch notes

Name the risk areas that the notes give. The update report must classify each of them, and only them. The notes say what to check. The new build shows which records changed and how many. Decide for each line what it means for the site, and keep the list for the card in step 6.

## 3. Read the game's data again

### Scan

Follow the [runtime inspection skill](../hotrepl-runtime-inspection/SKILL.md) for anything that you do in the running game.

1. Copy the accepted build's scan plans from `updates/<accepted build>/scan-plans/`. Plans use `compendium.scan-plan.v2`. The first plan holds the overworld scene alone and names it as `artworkTarget`; the catalog reads canonical facts and artwork only from that target. A scene's number can change between builds (the overworld was 44 and is 47 since 27015156), so read it from the new scene list. When the number of the overworld changed, change `OVERWORLD_SCENE` in `packages/contracts/src/public/helpers.ts`. The tools of this step, the publication and the site all read it there. The other plans name no artwork target and hold at most four scenes each. Run `tools/update/author-scan-arrivals.ts <accepted catalog.sqlite> <plans...>`; it rewrites the given plans in place. A stream target can get a new ID when the game moves its parent, even if the scenery stays in place.
2. `bun tools/update/scan-plans.ts <config> <plans...>` runs the plans one after the other. The game keeps memory from every scene it loads: on build 27015156 it held 4 GB after nine scenes and 20 GB after thirteen, and at most 8.6 GB with four scenes per plan. The tool therefore starts a fresh game for each plan, loads the research character with `load-character.ts`, scans, and quits the game. It waits for 35 % free memory before each start and ends the game at 20 GB. Every finished plan stays stored. After a failure it prints the plans that are still missing. A plan with streamed sources needs a character that starts in the overworld, because the sources exist only while it is loaded. A game that was ended during a scan can leave the character's save in another scene, so copy the original save back first. Read each outcome. A failed target is not a gap to skip. A scene target takes about a minute, and the artwork target takes about two more.
3. `tools/update/check-scan-arrivals.ts` checks the arrivals that the scans used.
4. New scenes need new plan targets. Compare the scene list of the new scans with the accepted catalog.

Time the steps from the run manifests (`timestamps`) and, inside a scan, from the write times of the `targets/NNN/*.context.json` objects. A step that grows with each target of a run points to a cost that scales with the run's size.

### Map spaces and imagery

1. `author-map-profile.ts` and `verify-map-profile.ts` author and check the map-space profile. Register it.
2. `sweep-map-zones.ts`, `author-game-map-plans.ts`, then `bun run compendium game-map` produce the game maps. `extract-overworld-texture.py` needs `UnityPy` (`uv run --with UnityPy`); `author-overworld-plan.ts` uses its image. The sweep of build 27015156 is kept in `~/.local/share/afallon-scan/mapzones-27015156`, so a correction of that build needs no new sweep.
3. `author-capture-plans.ts` re-authors the reviewed terrain plans, `capture-plans.ts` captures each plan in its own sweep, and `bun run compendium pyramid` builds the tiles. Remove `tileSize` from a tile plan that you copy from build 27015156. It says 256, and the command now builds tiles of 512 px and rejects any other size. The twelve world-surface plans of build 25434619 captured in about 10 minutes; run them in the background and record each run.

### Catalog

1. Copy the accepted coverage policy to the new build id and register it (`--schema compendium.coverage-policy.v1`): the review references the policy object, and the catalog fails with ENOENT on that object when it is not registered. `author-bootstrap-review.ts` writes the open review from the policy. Register the review (`--schema compendium.coverage-review.v1`), author the plan with `author-catalog-plan.ts` (`--canonical-scan` is the run of the artwork plan, `--canonical-target` is its artwork target), and run `bun run compendium catalog --store artifacts --plan <plan> --candidate`.
   - The command stops with "The gameplay records differ from the fields that packages/catalog/src/decoders.ts reads" when a field of the game's records was renamed, added or removed. It names each field with its kind and one example record. Look up in the code comparison what the field means now, then change its schema and the code that reads it. Put a new field that no page needs into the `ignored` list of its schema.
2. `author-coverage-review.ts` writes the complete review from that catalog. Register it and build the final catalog.
3. The plan names the reviewed mechanics rules. Rules cite evidence of one build: review each rule against the new build and register a new rules record for it, as the [native-analysis skill](../native-analysis/SKILL.md#turn-a-finding-into-a-published-rule) describes. Publish a system only when its data has a stable source in the game files. When it exists only in a save or a session, record it in the update report as outside the catalog. Diffodil's list shows where to look first. It doesn't replace the review.

### Compare the data

`compare-catalogs.ts <accepted> <candidate>` lists what changed. Explain every removal before you publish. The recorded height of an object can differ between two scans of the same build, so a difference in height alone is not a game change. Look also for fields that are suddenly empty and for lists that grew a lot, because our probes cause that more often than the game does.

## 4. Fix what is affected and look for new things

### Correct our texts

Search for every changed name, number and rule in all of these places, because no command finds a sentence that became wrong:

- `packages/publication/src/guide-sections.ts` has the introductions of the guides and the facts that come from patch notes.
- `updates/<build>/mechanics-rules.json` has the checked rules. They come from the catalog, so a changed sentence needs a new catalog.
- `apps/site/src/routes/controls/` and `apps/site/src/routes/start/` are written by hand, and so are `QuestDirections.svelte` and `QuarryStep.svelte` in `apps/site/src/lib/detail/sections/`.
- `apps/site/src/routes/auction-house/` and `apps/site/src/lib/server/auction-goods.ts` have the rules and goods of the auction house. `apps/site/planning-evidence.md` names the methods and settings behind them.
- `apps/site/src/lib/challenge-goals.ts`, `quest-spots.ts`, `camp.ts` and `pet-abilities.ts` have goals, map spots and users of abilities.
- `apps/site/src/lib/server/walkthrough.ts` and `tailoring.ts` have the beginner guides of the skills. When a recipe, vendor or resource changed, review the Crafting Planner and these routes, and confirm a changed stop in the game.
- `apps/site/src/routes/coverage/+page.svelte` has notes for a single build number.
- `apps/site/src/lib/discovery.ts` has the search destinations. Review it when a page address or heading changed.
- `apps/site/src/lib/text-links.ts` has the names and topics that our texts link. Add new ones there.

### Look for new things

- Look for new kinds of records, scenes and mechanics in the comparisons that have no page yet.
- When the build holds content that has not shipped, such as a region that the notes say is still coming, ask whether to withhold it. `bun tools/update/list-unreleased-candidates.ts <candidate catalog> <accepted catalog>` lists the new records that nothing provides. Put the reviewed ones in an `unreleasedContent` group as seeds, with one evidence text for the group. Run the tool again with the presentation as a third argument: it lists everything the groups withhold and every new record that stays published. Publication withholds the same set.
- Read the catalog command's JSON warnings. A seed that gains a placement, a spawn, or a published provider appears there with its group. Publication rejects a presentation that still withholds it. When the content ships, remove the group.

### Build the publication

1. Register the reviewed presentation (`compendium.publication-presentation.v3`: world offsets, bounds, exclusions, unreleased content groups) for the new build. Its `buildId` must name the new build. A rebuilt catalog of the same build needs no new presentation.
2. Set `comparison.previous` in the publish plan to the previous accepted build's `buildId`, `catalog`, and `publication` from its accepted descriptor. Use `comparison.current` only when first adding a comparison to a build that was already accepted. In that case, use the retained current release that supplied the facts and follow its rollback descriptors to the preceding distinct build. A same-build publication otherwise retains the existing comparison without these fields.
3. Use the already registered Steam news item as `release.releaseNotes`. A comparison requires app `2597810` and the complete title `Afallon <version>` without any other text.
4. `bun run compendium publish --store artifacts --output <candidate root> --plan <plan> --candidate`, then write the candidate selection to `<candidate root>/selected.json`. Keep this root separate from the accepted root.

## 5. Check the result

1. Get the baseline directory from the accepted root's `selected.json`. Run `bun run stage:production <candidate root> <accepted publication directory> --verified-update --report-dir local/<release>/publication-review`. Read `publication-diff.md` for the summary and `publication-diff.json` for the affected entries.
   - Verified-update staging reads `<accepted publication directory>.reader.json`. `bun run compendium deploy` saves this summary from the live site. For a legacy deployment without it, capture reader counts and search link behavior from the deployed site and confirm its publication ID before creating the summary. Do not generate the baseline with the candidate's display rules.
   - A correction of the accepted build lists every map spot that goes away as `removed map spots:<map>`. Find the object in the scan or the game files before you write a reason, because two scans of one build can differ for a reason that is not in the game.
   - When a page has a new address, staging adds a redirect to `apps/site/static/_redirects`. Commit that file with the update, because `deploy` stops without it. Before you stage another candidate, undo uncommitted changes to it.
   - Fix unexpected differences and stage the corrected candidate. For intentional differences, author and review `local/<release>/expected-changes.json` with `baseline` and `candidate` set to the report's publication IDs and a `changes` array. Each entry has the exact `id` and `sha256` from the report and a `reason` that explains why the change belongs in the release. Then stage with `--expected-changes <file>`. Leave this flag out when there are no differences.
2. Stage in every checkout whose development server is used, including the main checkout. Check the dev site in a browser at 1440 and 390 px: map, search, each entity kind, relations, artwork, coverage, What changed, and every risk area of the notes. Incomplete coverage belongs in the metadata, the reports and the Coverage page, not in a banner on the map.
3. Build the production site and run the [checks of the built site](../../../CONTRIBUTING.md#check-the-built-site). `assert:deployment` also names each page that a guide mentions without a link.
4. Run `bun run test`, `bun run check` and `bun run check:dependencies`.
5. Check in the game what code and data can't settle. Use the research character, never Johann's own.

## 6. Show one card

Prepare the release completely before you ask:

1. Author the [update report](../../../packages/contracts/src/update-report.ts). Use `compendium.update-report.v3` for a publication with a current comparison. In `readerComparison`, record the two input releases from the publish run's `update-inputs.json` and the comparison resource's byte count and hash from the root `updates` index. When the current input is the candidate, use the candidate publication's manifest and root. Keep the installation identities and the declaration comparison separate. The other evidence pointers must name the current build. When two bounds in the game data contradict each other, check the original record. Correct them only with evidence from this build, or leave the range out and report it.
2. Rehearse the acceptance first, because it changes the selected publication. In a worktree, copy the scan store and the accepted publication root with `cp -cR`, which takes no space on this Mac, and run `accept-update` and `keep-release.ts` from [step 7](#7-publish-and-say-that-it-is-up-to-date) on the copies.
3. Save the new inputs and run IDs to `updates/<build>/` in Git and delete the folder of the previous build there.
4. Mark the last changes with `diffodil done`, until `diffodil check` shows nothing open, and commit `diffodil.done.json`. There is no code of the game in it.
5. Keep a preview of the built site running while the card is open.

Then ask once on one card (`skill://question-cards`) for accepting the update, pushing and deploying. It has:

- the old and the new version with their build numbers
- each changed page with its full address, the old and the new value and the line of the patch notes behind it. `publication-diff.md` lists the changed entries. A change on many pages gets one example.
- content that is withheld, with the reason
- the lines of the patch notes that changed nothing on the site, in one list
- what you couldn't check, such as anything not tried in the game
- the commit that gets pushed and deployed, and that the public data release and the commit of `published-data.json` come on top of it

The compendium has no mod, so the card needs no part about mods.

## 7. Publish and say that it is up to date

1. Run this in the main checkout, at the commit to deploy: `bun run compendium accept-update --store <scan store> --report <report> --expected <sha256 of its accepted-build.json>`. If candidate staging used `--expected-changes`, pass the same flag and reviewed file. If the prior descriptor has no `publicationRoot`, add `--publication-root <accepted root>`. Acceptance materializes the candidate from the store, reruns parity and publication review against the prior selection, and retains the exact reviewed file.
2. Move the old `artifacts/` out of the repository, because `deploy` stops at untracked files, and run `bun tools/update/keep-release.ts <scan store> artifacts`. It copies the accepted catalog, the pages and the reviewed inputs, about 1.6 GB for build 27015156. `deploy` reads the accepted build from there.
3. Run `bun run --cwd apps/site release:data`. It uploads the accepted data as a public GitHub release, and the map pictures only when they changed. Commit `published-data.json` and push it with the commits that the card names. `deploy` needs a clean checkout of the newest commit on `origin/main`.
4. Run `bun run compendium deploy`. GitHub builds the site, runs all checks of the built site and uploads it, and the command then checks the live site. After its smoke check passes, open production and check that the home page and footer show the accepted release version, patch date, data date, and Patch Notes link. The footer and the home page name the version that players see, and they come from the accepted data.
5. When the live page is right, delete the old `artifacts/`, the scan store and the copy of the game. Keep Diffodil's saved builds, because they are small and can't be downloaded again.

`bun run compendium clean` shrinks a store that you want to go on using. Run it with no other store command, read the report and repeat it with `--apply`. It keeps the scans that the accepted report cites, so it does not replace 2.
