## Why
A selected map spot now has a public panel, but its generic fact line does not answer why a reader selected a creature, merchant, chest, resource, travel marker, or exact item source. On a phone the panel's useful details compete with map space. The development-only inspector cannot serve readers, and its raw placement data must remain private to development.

## What Changes
- Keep the extracted URL camera intent, result filtering, and selection context and redesign the public selection panel around each marker kind's published answer: combat and drops, stock, quests, services, container contents, conditional resources, station recipes, travel, place, and mechanics or property facts where verified.
- Join item-source links to their exact published source row and placement IDs. Preserve requested item, source chance, quantity, restrictions, and per-kill/per-open/per-gather denominator; never borrow data from a coincident marker or infer a missing destination, quest, or generic node identity.
- Keep source-specific Previous and Next, same-coordinate member choices, publication URLs, highlight and camera coordinated, with disabled ends and stable focus and panel scroll.
- Retain raw documents, coordinates, and authoring inspection only in development builds. Keep the desktop canvas stable in a reserved right-column layout and present phone selection as a map-preserving peek, half, or full sheet with a persistent action and independently scrolling content.
- Retain inbound framing, readable dense highlights, and camera-independent results with accessible pagination and fixed-height search feedback.

## Capabilities
### Modified Capabilities
- `interactive-map`: Selection opens a kind-specific, accessible public panel; exact source navigation, phone sheet states, and stable desktop layout preserve map context.
- `static-publication`: The public selection panel uses verified published player-facing facts and exact source-row relations while authoring details remain development-only.

## Impact
MapExplorer, its selection panel, supporting map components and pure helpers, styling, scoped checks and browser verification, and the two specification deltas. No publication schema or dynamic service changes.
