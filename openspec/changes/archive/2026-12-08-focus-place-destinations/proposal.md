# Proposal

## Why

The home level grid treats villages, camps, and other bounded areas as separate destinations, even when their ranges repeat the surrounding zone. Three overworld zones also have two pages each, splitting artwork and lore from creatures, quests, areas, and map facts.

## What Changes

- Use one destination policy on home and Places By Level. Leave dungeons in their own section and Afallon as the world overview.
- Keep areas in the complete Places table, search, and verified zone links. Make the Type facet directly reachable from By Level.
- Publish one page for each of the three reviewed scene and overworld region pairs. Keep the short URLs, preserve zone tabs and map links, and redirect the redundant URLs permanently.
- Attribute Heroic Consoles to their verified zones and keep their spot links.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `compendium-hub`: Recommend destinations instead of all ranged place records.
- `progression-overviews`: Separate destination progression from the complete Places reference.
- `detail-pages`: Retain sourced place artwork and descriptions after a verified consolidation.
- `entity-identity`: Define reviewed public place consolidation without merging catalog identities.
- `overworld-zones`: Keep the region authoritative for zone content and verified area and console attribution.

## Impact

Publication references and place documents, static redirects, same-build parity, home, and Places navigation change. No catalog migration, game inspection, or new extracted data is needed.
