# Contributing

## Set up

With Nix, the default shell provides every tool:

```sh
nix develop
bun install --frozen-lockfile
```

Without Nix, install the tools declared in [`flake.nix`](flake.nix) and the Bun version in [`package.json`](package.json).

## Check a change

These checks need neither the game nor its data. CI runs them too:

```sh
bun run check
bun run check:dependencies
bun run test
bun run --cwd apps/site check
```

CI also [builds the site](#run-the-site) from the published data and runs every check of the built site, including the browser checks.

The Python tests use uv. The browser check of guide photos and level controls also runs without game data. Pass the path to Chromium:

```sh
cd apps/site
node scripts/verify-fixtures.mjs /path/to/chromium
```

## Run the site

The site needs a publication, which is the data and images extracted from the game. The repository contains none. [`published-data.json`](apps/site/published-data.json) names the one that belongs to your commit, and a GitHub release holds it in two archives, about 410 MB. Download it from the repository root:

```sh
bun run --cwd apps/site download:publication "$PWD/local/live-publication"
```

The command prints the directory of the publication. Pass the folder to the staging command as the publication root, and that directory as the accepted publication. If you have [extracted the game](#extract-game-data) yourself, pass your own publication root and the accepted publication that it is compared with:

```sh
bun run stage:production <publication-root> <accepted-publication-directory>
bun run dev
```

Staging checks the publication for unexplained losses and copies it into this checkout. Each checkout needs its own.

To build the production site and serve it with its production headers:

```sh
bun run compendium preview
```

### Check the built site

The preview command leaves its build in place. To build without serving, run `bun run build:production`. Then check the search destinations, headings and internal links of the rendered pages:

```sh
bun run --cwd apps/site assert:deployment
```

Then run the browser checks. The command serves the build, runs all of them and stops the server. Name one or more checks to run only those:

```sh
bun run --cwd apps/site verify:site /path/to/chromium
bun run --cwd apps/site verify:site /path/to/chromium navigation reference
```

To keep screenshots of one check, start `bun scripts/preview-production.ts` in `apps/site` and run the check with the preview address, the path to Chromium and a directory.

| Check | Covers |
| --- | --- |
| `verify-journeys.mjs` | Search, crafting and map journeys |
| `verify-map-interactions.mjs` | Markers, panel, filters and history on the map |
| `verify-navigation.mjs` | Moving between pages, Back from the map and failed downloads |
| `verify-onboarding.mjs` | The beginner guide |
| `verify-professions.mjs`, `verify-tailoring.mjs` | The profession guides |
| `verify-reference.mjs` | Tables, item comparison and links between guides and the map |

## Find your way around

| Path | Contents |
| --- | --- |
| [`apps/site`](apps/site/) | The SvelteKit pages, search, map and deployment scripts |
| [`apps/compendium-cli`](apps/compendium-cli/) | The command line of the pipeline |
| [`packages`](packages/) | Extraction, evidence store, catalog and publication |
| [`.agents/skills`](.agents/skills/) | Procedures for game updates, runtime inspection and native analysis |

Behavior that must keep working belongs in a test, and the reason for it in a comment beside the code. Take work from the [roadmap](ROADMAP.md).

## Write page text

Start from what a player wants to find out or do. `assert:deployment` checks the casing of a built site. Check the rest yourself:

- Use the game's own words. Leave out record IDs, internal type names and words of the pipeline, such as captured, authored or source row. Say plainly when something is unknown.
- Write sentences in sentence case with straight quotes and without semicolons or em dashes. Keep quoted game text as the game has it.
- Say "the map", not "the atlas". Call the pages under `/mechanics/` Mechanics, and keep Guides for the walkthroughs under Getting Started. Say "creature" only for NPCs that players fight.
- Compare items, quests, recipes and builds by their facts. Do not call one best or recommended.
- Mention a chance only when the page shows or names it.
- Put the answer most readers come for first. Give the sections of a mechanics page topic headings, not numbers or steps, and don't repeat the overview in them.
- Give every control a target of at least 24 by 24 CSS pixels.
- Check what players, patch notes or the developer say in the game data or in the running game before you write it on a page. Leave it out if you can't. For build 27015156, a player's tip about jumping and two lines of the patch notes turned out to be wrong.
- Link the Steam Guide without describing it. Name maintainers or link their projects only with details they provided.

The beginner and profession guides describe routes that were played in the game. Before you change one, read the [notes from those runs](apps/site/planning-evidence.md) and confirm each stop on the map and in the world. A spot where a resource can spawn does not guarantee that item.

## Extract game data

```mermaid
flowchart LR
  game["Afallon with HotRepl"] -->|scan and capture| evidence[("Evidence store")]
  evidence -->|catalog| catalog[("SQLite catalog")]
  catalog -->|publish| publication["Static JSON and images"]
  publication -->|stage and build| site["Prerendered site"]
  site -->|deploy| cloudflare["Cloudflare"]
```

Extraction needs Afallon with [HotRepl](https://github.com/glockyco/HotRepl) loaded. Copy [`config.example.json`](config.example.json) to `local/config.json` and set your paths. HotRepl runs the probes in [`packages/scan`](packages/scan/) and [`packages/capture`](packages/capture/) inside the game.

Follow the [game update procedure](.agents/skills/game-update/SKILL.md) from installing a build to accepting its data. There is no single export command. `bun run compendium --help` lists the commands and their arguments.

Keep game files, saves, recovered code, raw evidence and extracted artwork out of Git. The pipeline writes them to the ignored `artifacts/` directory.

## Deploy

Ask before you deploy. A deployment needs the accepted build in `artifacts/`, a signed-in `gh` and the newest commit of `main` on GitHub. Run this from the repository root:

```sh
bun run compendium deploy
```

The command starts the workflow [`deploy.yml`](.github/workflows/deploy.yml). GitHub builds and checks the site from the published data and uploads it to Cloudflare. The command waits for it and then checks the live site from your computer, because Cloudflare refuses requests from GitHub's servers. When GitHub doesn't work, `bun run compendium deploy --direct` builds and uploads from your computer. It needs `bunx wrangler login` in `apps/site` once, and so does a change to the domain in `wrangler.toml`.

After you accept new data, run `bun run --cwd apps/site release:data` and commit `published-data.json`. It uploads the data as a public GitHub release. The map pictures have their own archive, which is uploaded again only when they change. Keep the old releases, because older commits are built from them.

The workflow reads the secret `CLOUDFLARE_API_TOKEN` and the variable `CLOUDFLARE_ACCOUNT_ID` from the GitHub environment `cloudflare`, which only `main` may use. The token may only edit the Worker `afallon-compendium-site`.

`bun run rollback:production` returns to the previous version.
