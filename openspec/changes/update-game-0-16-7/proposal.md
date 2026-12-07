## Why

Afallon 0.16.7 (Steam build 27015156) is installed. The compendium still publishes build 25653798 (0.16.3). The patch changes database values that the site shows: Assassin abilities become physical and Strength-scaled, Druids and Shieldmasters regain Resurrect as a talent, Nature's Grasp becomes a Stellar Balance talent, Prismatic Bolt deals Arcane damage, Assassins and Dwarves gain Health per level, enchant tooltips change, and the Hallowed Ground challenge needs fewer graves. The Coalway world also moves its streamed scenery and loses hidden walkable areas.

## What Changes

- Record the Steam update receipt, recover the 0.16.7 declarations, and compare them with 0.16.3. No database record type changes, so the collectors, raw contracts, and catalog schemas stay as they are.
- Scan every scene and streamed source of build 27015156 and rebuild the build-bound reviewed inputs: map-space profile, map-zone sweep and game maps, terrain captures and tile pyramid, coverage review, mechanics rules, and presentation.
- Re-verify every mechanics rule against the 0.16.7 binary and register a rules record for build 27015156. Restate the rules whose native code changed.
- Assemble the candidate catalog and publication, check the site against them, and author an update report that classifies each risk area of the 0.16.7 notes. Accept catalog and publication together after approval. Acceptance does not deploy.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The update uses the existing workflow and contracts.

## Impact

- Ignored operator inputs and evidence under `local/`, `research/`, and `artifacts/` for build 27015156.
- The accepted-build descriptor and the local production stage after acceptance.
- `publish-ability-scaling` task 2.3 names Assassin examples whose damage family and scaling stat 0.16.7 changes.
