## 1. Extract Map Decisions

- [x] 1.1 Move initial link and camera intent into pure helpers and verify inbound, explicit-view, and missing-placement cases with unit tests.
- [x] 1.2 Move result filtering and count decisions into pure helpers and verify search, category, entity, stable pan results, and accessible pagination with unit tests and browser flows.
- [x] 1.3 Move selection context into a pure helper and test related-spot order and exact-overlap member selection.
- [x] 1.4 Frame item source, place, and node inbound links without an explicit view and test their published spot sets and imagery-detail bounds.

## 2. Public Selection Panel

- [x] 2.1 Build a shared player-facing selection panel with map context, spot navigation, group members, and optional page link; retain inspection and JSON only in development builds. Verify via unit tests and browser spot selection.
- [x] 2.2 Reserve desktop column and position phone sheet over results, preserve map dimensions and marker visibility, move keyboard focus to panel on keyboard selection and restore focus on Escape. Verify at 1440, 1100, and 390 in Chromium and Firefox with screenshots.
- [x] 2.3 Keep dense highlight rings readable at default and close zoom. Compare browser screenshots for an item with many sources.
- [x] 2.4 Keep selected spot facts visible when the phone sheet scrolls to Previous or Next; check both browsers at 390px.
- [x] 2.5 Label item-only selections as sources of the named item and keep the item context when a spot is chosen; check the 92-source item in both browsers.

## 3. Validate And Publish Change

- [x] 3.1 Validate both OpenSpec deltas strictly, run scoped tests and a production build, check entity/placement/search/category/overlap/hover and page-link paths in both browsers, inspect screenshots and staged verify script status 0.

## 4. Redesign Kind-Specific Selection

- [x] 4.1 Derive verified per-kind first answers from selected placement, matched publication documents and reverse relations: creature/boss combat and per-kill drops, merchant stock, quest-giver roles, banker service, flight routes, container contents, conditional gathering yields, crafting stations, places, travel markers, mechanics objects, and property facts. Leave unsupported quests, destinations, fares, node identities and costs absent.
- [x] 4.2 Resolve an inbound item's exact published source row and placement IDs; display its chance with event denominator, quantity, restrictions and requested item before other rewards. Scope Previous/Next to that row, disable ends, keep co-located members distinct, and preserve item/source URL, selected highlight, camera targeting, focus and panel scroll on steps.
- [x] 4.3 Keep the desktop panel as a stable right column with scrollable facts and persistent full-page action. Implement phone peek, half and near-full sheet states, independent content scroll, safe-area spacing, reduced-motion transitions and accessible controls; leave the canvas size unchanged and adjust the camera only when the sheet occludes the selected marker.
- [x] 4.4 Verify the changed selection and source-row paths against published creature, container, generic gathering and item-source examples in the running map at desktop and phone sizes; confirm history restoration, same-position choices, absent relations, page-less objects, keyboard/close behavior and development-only inspector. Strictly validate both deltas and run scoped checks after implementation is integrated.

## 5. Complete Generic Resources and Consistent Map UI

- [x] 5.1 Join generic resource markers to published node options by exact placement ID; display linked exact or relative spawn chances at the visible remembered skill level, bound Other Spots to the matched place, and link each node's own page without inventing a spawner page. Test uncertainty and partial document failures.
- [x] 5.2 Replace unexplained co-located marker numbers, align answer headings, status/results counts and map label casing, and keep item quantities with names beside a fixed-width chance column.
- [x] 5.3 Verify every marker kind at 1440px and 390px in Firefox and Chromium, inspect screenshots at full resolution, verify production build and deployment assertion, and strictly validate the change.

## 6. Refine Contextual Actions and Movement

- [x] 6.1 Show a single chance-per-spawn column label with one-line percentages and linked node icons, and replace the slider with the shared level control once available on main.
- [x] 6.2 Open only the selected entity or inbound item's own page as the primary action; keep page-less selections usable without a generic list or contained-item action. Preserve container contents when an effective per-open chance is unknown.
- [x] 6.3 Give place and map names an explicit separator, keep selected roaming boundaries subtle and explain them in the panel, and inspect updated screenshots in Firefox and Chromium with a production build and strict change validation.

## 7. Match Flight Identity and Panel Copy

- [x] 7.1 Name flight masters by their matched NPC, describe the selected stop rather than another stop, and show direct destinations first without repeated origins or destination labels.
- [x] 7.2 Use sentence case for phrase-like panel headings and disclosures; verify a page-less purse retains its linked contents without a primary Gold action in Firefox and Chromium.

## 8. Complete Detail Links and Search Activation

- [x] 8.1 Choose and frame the first published spot for an entity-only map link, preserving its entity filter, selected spot URL, full panel answer, and same-entity stepper.
- [x] 8.2 Make Search Enter select and frame the first loaded result, and clicking a result frame that selected spot.
- [x] 8.3 Name flight points by the linked NPC in results and hover preview, with each stop distinguishable in secondary context.
- [x] 8.4 Open Bandit from its detail-page map link, search Skywarden with Enter and click, and inspect 1440px and phone screenshots in Firefox and Chromium. Validate the production build and deployment assertion.

## 9. Polish Stop Context and Selection Layout

- [x] 9.1 Compare all eight published Skywarden stops with their matched flight routes, and name the stop and area together when they differ without repeating a place line.
- [x] 9.2 Put the place above its muted map name on separate lines, use quiet highlighted rows for co-located choices, and leave at least 8px between the close control and kind-row separator. Inspect Firefox and Chromium screenshots at 1440px and 390px, then validate the production build and deployment assertion.

## 10. Complete Item-Only Arrivals and Keyboard Focus

- [x] 10.1 Select and frame the first source spot from an item-page link, retain the item and source-specific first answer, and step through all published item spots when no source row is specified. Preserve exact row scope when one is specified; keep the item named through chest, merchant, and altar sources.
- [x] 10.2 Focus the selected heading for keyboard readers without a visible outline on static text, and mark the selected co-located row with a quiet left accent. Verify Firefox and Chromium at desktop and phone sizes with production build, deployment assertion, and strict change validation.

## 11. Match Travel, Fact Links, Arrivals and Cyclic Navigation

- [x] 11.1 Verify a published travel transition's target against the exporter and game data, name its resolved destination place and map, mark disabled transitions, and frame a published destination doorway or exact arrival area without selecting an unrelated marker.
- [x] 11.2 Reuse EntityLink and its nonblocking hover tooltip for published items, bosses, quests, places and gathering nodes in primary and expanded panel rows. Inspect both browser layouts and movement among adjacent links.
- [x] 11.3 Cap automatic selected and multi-spot arrivals at zoom -1 unless a wider fit is needed, retaining explicit URL views and manual fit behavior. Inspect Bandit, an item source and a dungeon place at desktop and phone widths.
- [x] 11.4 Wrap Previous and Next between first and last published spots, including exact item-source rows. Keep both buttons enabled for two or more spots, and test URL, item context and focus across the wrap in Firefox and Chromium.
