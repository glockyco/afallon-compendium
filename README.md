# Afallon Compendium

Afallon Compendium is an interactive world map and searchable reference for players of the single-player RPG [Afallon](https://store.steampowered.com/app/2597810/Afallon/). It uses the game's own data to show where to find things and how they relate. This is an unofficial fan project, not affiliated with the game's developer or publisher.

[Open the compendium](https://afallon.compendiums.org/) · [Steam Guide](https://steamcommunity.com/sharedfiles/filedetails/?id=3800843227) · [Project page](https://glockyco.com/projects/afallon/)

![Afallon Compendium showing the world map, interior maps, category filters, and search results](assets/afallon-compendium-map.png)

The map combines the game's maps with searchable placements and category filters.

## Use the compendium

- Open Getting Started for the Oakenvale checklist, profession guides and saved map stops. The checklist and stop order stay in browser storage. Clearing site data removes them.
- Open Character Progress from Getting Started to try a sample or inspect a character file. The reader matches quests, kill counts, recipes and discoveries in the current tab. Clear Save or reload to forget the selection.
- Use the Crafting Planner to work back from a finished batch. Shared links include the recipe and quantity. Owned stock stays in the open planner.
- Explore the overworld and interiors to find creatures, merchants, quest givers, resources, containers, and entrances.
- Search reference pages for items, NPCs, quests, places, classes, skills, and abilities. Follow their links to drops, shops, requirements, and locations.
- Read the mechanics pages for progression, crafting, gathering, corruption, loot, and World Quests.
- Check the site's release information and Coverage page before relying on data that may be incomplete.

You do not need a game installation to use the published site. The source checkout is for changing the site or rebuilding its data.

## Setup

Use the Bun version declared in [`package.json`](package.json). The default Nix shell provides the site and pipeline tools:

```sh
nix develop
bun install --frozen-lockfile
```

Without Nix, install the tools declared in [`flake.nix`](flake.nix). Runtime extraction also needs a local Afallon installation with [HotRepl](https://github.com/glockyco/HotRepl) loaded. [`config.example.json`](config.example.json) documents the local paths and connection settings.

### Run and build the site

The repository does not include a publication of extracted game data. You need a selected publication root and the accepted publication directory used as its comparison baseline. Obtain those from an existing local extraction or follow the pipeline procedure below.

From the repository root, replace the placeholders with your local directories:

```sh
bun run stage:production <publication-root> <accepted-publication-directory>
bun run dev
```

Staging validates the publication and checks for unexplained losses against the baseline. It writes the staged files into this checkout, so stage separately in every checkout where you run the site.

To build and preview the staged production site:

```sh
bun run build:production
bun run compendium preview
```

The preview command rebuilds the site and serves it with its production response headers. Neither the built site nor the published site needs a database or game connection at runtime.

## Extract and publish game data

```mermaid
flowchart LR
  game["Afallon with HotRepl"] -->|scan and capture| evidence[(Evidence store)]
  evidence -->|catalog| catalog[(SQLite catalog)]
  catalog -->|publish| publication["Static JSON and images"]
  publication -->|stage and build| site["Prerendered site"]
  site -->|deploy| cloudflare["Cloudflare Static Assets"]
```

HotRepl runs the probes in [`packages/scan`](packages/scan/) and [`packages/capture`](packages/capture/) inside the game. Scans read game records and authored world objects. Captures produce map imagery. The evidence store keeps immutable objects and manifests, and the catalog records unresolved facts as coverage issues rather than guessing them.

The [game-update procedure](.agent/skills/game-update/SKILL.md) covers installing a build, preparing plans, scanning, capturing maps, reviewing game rules, building a candidate, comparing it with the accepted data, and accepting it. Use that procedure rather than treating extraction as a single export command. The CLI lists its commands and arguments with:

```sh
bun run compendium --help
```

Game binaries, saves, recovered code, raw evidence, and extracted artwork stay out of Git. The pipeline writes its evidence under the ignored `artifacts/` directory. Read the update procedure before accepting data or removing stored evidence.

### Deploy the site

Authenticate Wrangler from `apps/site` before deploying:

```sh
cd apps/site
bunx wrangler login
cd ../..
```

After accepting the update, run this from the repository root:

```sh
bun run compendium deploy
```

This command stages the accepted publication, checks it against the release it replaced, builds and validates the site, publishes its static files to Cloudflare, and smoke-tests production. `bun run rollback:production` uses Wrangler to roll back the deployed site.

## Change the project

The checks are:

```sh
bun run check
bun run check:dependencies
bun run test
bun run --cwd apps/site check
```

The Python tests use uv. For browser work, stage a publication built from the current schemas and inspect the affected pages in a browser.

- [`apps/site`](apps/site/) contains the SvelteKit pages, search, map, and deployment scripts.
- [`apps/compendium-cli`](apps/compendium-cli/) is the pipeline command line. The packages under [`packages/`](packages/) implement evidence storage, runtime access, extraction, catalog construction, and publication.
- [`openspec/specs`](openspec/specs/) holds behavior requirements, including reader presentation and data contracts.
- [`.agent/skills`](.agent/skills/) holds procedures for [game updates](.agent/skills/game-update/SKILL.md), [runtime inspection](.agent/skills/hotrepl-runtime-inspection/SKILL.md), and [native analysis](.agent/skills/native-analysis/SKILL.md).

## License

The code is licensed under the [MIT License](LICENSE). Afallon's names, artwork, and game assets belong to their respective rights holders.

## Check reader journeys after a patch

Run `bun run test` for the small discovery, crafting and map fixtures without an installed game. The staged site uses the selected game publication. Run `bun run build:production` followed by `bun run --cwd apps/site assert:deployment`. The latter checks the search destinations, heading fragments and Oakenvale acquisition link against rendered pages and reports the coverage gaps and page data sizes.

For browser checks, serve the production output using `cd apps/site && bun scripts/preview-production.ts`. In another terminal, from the repository root, run the following with the preview origin and installed Chromium executable. Append a directory path for screenshots.

```sh
node apps/site/scripts/verify-journeys.mjs http://127.0.0.1:4173 /path/to/chromium
node apps/site/scripts/verify-progress.mjs http://127.0.0.1:4173 /path/to/chromium
node apps/site/scripts/verify-tailoring.mjs http://127.0.0.1:4173 /path/to/chromium
```

Search loads the mechanics headings on demand from the prerendered discovery index. Keep common player terms in `apps/site/src/lib/discovery.ts`. Review destinations when route names or heading IDs change. No queries or feedback are submitted to a service.

Starter routes in `apps/site/src/lib/server/walkthrough.ts` select examples by slug and project the requirements, prices and placement IDs from the staged documents. Confirm each chosen stop on the drawn map and in the world before replacing a route. A possible resource spawn does not guarantee a particular item. Unresolved ingredients, changing vendor prerequisites or a missing landmark require review before release.

The crafting projection is scoped to the planner route. Only a verified product with materials and a positive yield expands into crafting steps. Review the output and recipe teachers after updates. The planner quotes individual vendor alternatives and base experience. It does not infer a cheapest route or guarantee a skill gain.

The progress check exercises the sample, malformed replacement, clearing, reload, browser storage and network activity. To replay the controlled cases, append a screenshot directory followed by paths to disposable saves in the final state described in [the observation log](openspec/changes/show-save-progress/observations-27015156.md). Keep saves outside the repository. Run this against the production output because development mode loads worker code on demand.

## Character planning and evidence updates

Open the Character Planner from Getting Started or a class page. The three views share one browser-local character collection. A link contains a build and omits the character name. Opening a link creates a separate preview. Saving a copy creates a new character. A progress file can supply race, class and level for setup. It cannot supply an ordered talent purchase history. Character backups contain names and should stay private.

Run the additional browser suite with the same arguments as the guide checks.

```sh
node apps/site/scripts/verify-planners.mjs http://127.0.0.1:4173 /path/to/chromium
```

The planner uses the character store, export and link format from the character planner work, with a projection derived from the accepted publication. The archived 0.16.7 catalog database was unavailable. The current projection uses the published class anchors, equipment, races and recruitment facts. It also checks a separate, build-bound rank cost table. See [the runtime evidence and limits](apps/site/planning-evidence.md) before updating the catalog or guides.
