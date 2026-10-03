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
