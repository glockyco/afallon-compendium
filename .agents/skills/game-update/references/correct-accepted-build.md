# Correct the data of the accepted build

Use this when the game has no new build, but the published data is wrong.

A correction of the accepted build starts from the small store in `artifacts/`. Copy it with `cp -cR`, and publish its catalog with the changed code or presentation. The store lists the accepted runs in `sealed-runs.json`, so the checks don't ask for the raw scans behind them. New scans or changed rules need a new catalog, and a new catalog needs all scans of the build. Put the captured tiles of the accepted publication into the store, register its `compendium.static-imagery.v2` file of the world map, and name it in `publishedImagery` of the publish plan. Staging fails when a map loses its game map or its photographs.

The store of build 27015156 lacks the original pictures and game maps. For a correction of that build, register the imagery files of all maps in `publishedImagery` and `updates/27015156/published-artwork.json` as `publishedArtwork`, and put the published pictures and tiles into the store. `keep-release.ts` keeps the originals of later builds.

Then go on with [building the publication](../SKILL.md#build-the-publication) and the steps after it. Leave `comparison` out of the publish plan and name the published comparison file (`compendium.static-update.v1`) in `publishedUpdates`. The page "What changed" then stays as it is, also when the older catalog is gone. Use `compendium.update-report.v2` for the report of such a publication.
