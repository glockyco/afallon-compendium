# Afallon Compendium

Afallon Compendium is an interactive world map and searchable reference for players of the single-player RPG [Afallon](https://store.steampowered.com/app/2597810/Afallon/). It uses the game's own data to show where to find things and how they relate. This is an unofficial fan project, not affiliated with the game's developer or publisher.

[Open the compendium](https://afallon.compendiums.org/) · [Steam Guide](https://steamcommunity.com/sharedfiles/filedetails/?id=3800843227) · [Project page](https://glockyco.com/projects/afallon/)

![Afallon Compendium showing the world map, interior maps, category filters, and search results](assets/afallon-compendium-map.png)

The map combines the game's maps with searchable placements and category filters.

See the [project roadmap](ROADMAP.md) for priorities, release checks and deferred work.

## Use the compendium

- Open Getting Started for the Oakenvale walkthrough and profession guides.
- Use the Crafting Planner to calculate materials and costs for a batch. Shared links include the recipe and quantity.
- Explore the overworld and interiors to find creatures, merchants, quest givers, resources, containers, and entrances. Each enabled placement has its own marker. Zoom in to separate crowded pins or use the results list. Markers stay at their recorded coordinates and keep the size you choose. On mobile, tap a marker to inspect it. Use "Focus on map" to bring it into view above or beside the panel.
- Level and gear comparisons reset when you leave a page. Map links carry filters and coordinates. The site does not read character saves or keep a player profile.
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

The [game-update procedure](.agents/skills/game-update/SKILL.md) covers installing a build, preparing plans, scanning, capturing maps, reviewing game rules, building a candidate, comparing it with the accepted data, and accepting it. Use that procedure rather than treating extraction as a single export command. The CLI lists its commands and arguments with:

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
- [`openspec/changes`](openspec/changes/) holds a proposal and a task list for each larger piece of work. Behavior that must keep working belongs in a test, and the reason for it in a comment beside the code.
- [`.agents/skills`](.agents/skills/) holds procedures for [game updates](.agents/skills/game-update/SKILL.md), [runtime inspection](.agents/skills/hotrepl-runtime-inspection/SKILL.md), and [native analysis](.agents/skills/native-analysis/SKILL.md).

### Write page text

Start from what a player wants to find out or do. `bun run --cwd apps/site check` covers casing. Check these points yourself:

- Write sentences in sentence case with straight quotes, and use no semicolons or em dashes. Keep quoted game text as the game has it.
- Use the game's own words. Leave out record IDs, internal type names and terms of the pipeline, such as captured, authored or source row, and say plainly when something is unknown.
- Say "the map", not "the atlas". Call the pages under `/mechanics/` Mechanics, and keep Guides for the walkthroughs under Getting Started. Say "creature" only for NPCs that players fight.
- Compare items, quests, recipes and builds by their recorded facts. Do not call one best or recommended.
- Mention a chance only when the page shows or names it.
- Give mechanics sections topic headings, not numbers or steps. Put the answer most readers come for first, and don't repeat the overview in a section.
- Give every control a target of at least 24 by 24 CSS pixels.
- Link the Steam Guide without describing its contents. Name maintainers or link their projects only with details they provided.

## License

The code is licensed under the [MIT License](LICENSE). Afallon's names, artwork, and game assets belong to their respective rights holders.

## Check reader journeys after a patch

Run `bun run test` for the small discovery, crafting and map fixtures without an installed game. The staged site uses the selected game publication. Run `bun run build:production` followed by `bun run --cwd apps/site assert:deployment`. The latter checks the search destinations, heading fragments and Oakenvale acquisition link against rendered pages and reports the coverage gaps and page data sizes.

For browser checks, serve the production output using `cd apps/site && bun scripts/preview-production.ts`. In another terminal, from the repository root, run the following with the preview origin and installed Chromium executable. Append a directory path for screenshots.

```sh
node apps/site/scripts/verify-journeys.mjs http://127.0.0.1:4173 /path/to/chromium
node apps/site/scripts/verify-map-interactions.mjs http://127.0.0.1:4173 /path/to/chromium
node apps/site/scripts/verify-tailoring.mjs http://127.0.0.1:4173 /path/to/chromium
```

Search loads the mechanics headings on demand from the prerendered discovery index. Keep common player terms in `apps/site/src/lib/discovery.ts`. Review destinations when route names or heading IDs change. No queries or feedback are submitted to a service.

Starter routes in `apps/site/src/lib/server/walkthrough.ts` select examples by slug and project the requirements, prices and placement IDs from the staged documents. Confirm each chosen stop on the drawn map and in the world before replacing a route. A possible resource spawn does not guarantee a particular item. Unresolved ingredients, changing vendor prerequisites or a missing landmark require review before release.

The crafting projection is scoped to the planner route. Only a verified product with materials and a positive yield expands into crafting steps. Review the output and recipe teachers after updates. The planner quotes individual vendor alternatives and base experience. It does not infer a cheapest route or guarantee a skill gain.

## Profession guide checks

Review the [runtime evidence](apps/site/planning-evidence.md) before updating the guides. Run the additional browser suite with the same arguments as the Tailoring checks.

```sh
node apps/site/scripts/verify-professions.mjs http://127.0.0.1:4173 /path/to/chromium
```
