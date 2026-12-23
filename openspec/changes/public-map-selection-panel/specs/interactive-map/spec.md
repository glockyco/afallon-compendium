## ADDED Requirements

### Requirement: Inbound item links frame their published spots

A map link naming an item without an explicit camera view SHALL frame the item's published source spots, or the linked source row's spots when supplied, no closer than the map imagery's available detail. A valid item link SHALL list and show its published sources even if their marker categories are otherwise hidden. A link to a place or a specific gathering node place SHALL frame its published spots when available. An explicit camera view SHALL remain authoritative. Changing selections after arrival SHALL NOT reposition the live camera.

#### Scenario: A reader follows an item source link
- **WHEN** an item page opens the map with its item key and no explicit camera coordinates
- **THEN** the camera frames the item's published source spots rather than the whole world
- **AND** a linked source row narrows the frame to that row's spots when specified
- **AND** the linked sources remain in the results when their ordinary marker categories are hidden

#### Scenario: A reader follows a place link
- **WHEN** a place or gathering node place link names published spots without explicit camera coordinates
- **THEN** the map frames those spots without zooming beyond the imagery detail

### Requirement: Dense highlights preserve individual markers

Highlights for several nearby sources SHALL remain distinguishable without accumulating an opaque patch over the map or hiding marker icons. The same readable emphasis SHALL work at the default and close zoom levels.

#### Scenario: An item has many nearby sources
- **WHEN** an item link highlights several sources close together
- **THEN** their individual markers remain visible and the combined highlight does not form an opaque white area

### Requirement: Map results stay available while panning

Camera gestures SHALL NOT add or remove entries from the keyboard-accessible results list. For a list larger than its initial rendered portion, the reader SHALL be able to reveal more spots without a category or camera change until every matching spot is reachable.

#### Scenario: A reader pans with search results open
- **WHEN** a reader pans or zooms with the results list open
- **THEN** the listed spots remain in place instead of appearing or disappearing with the viewport

#### Scenario: More spots match than are initially rendered
- **WHEN** a result list exceeds its initial rendered portion
- **THEN** the reader can reveal the remaining matching spots and select them by keyboard

#### Scenario: Search starts on input focus
- **WHEN** the reader focuses search while its published index is loading
- **THEN** feedback appears beside or inside the search input without changing the input's height or adding a shifting results paragraph

## MODIFIED Requirements

### Requirement: Production selections keep the map full width

Production SHALL offer a public selection panel with the selected spot's player-facing facts, location context, published page link when available, other published spots of the same entity, and independently selectable members at precisely the same position. The panel SHALL NOT expose raw document data, coordinates, development detail, or authoring controls. Its first answer SHALL vary by selected kind: creature and boss combat facts and per-kill drops; merchant stock and prices; quest-giver starts and turn-ins; banker service; flight-master routes and published fares; container contents and per-open chances; conditional gathering-node requirements and yields; crafting-station recipes; place range and notable contents; verified travel-point destinations and disabled state without an invented route; and verified altar, challenge-stone, heroic-console, and property facts where a matching published relation exists. The panel SHALL show only facts supported by the selected placement and joined publication documents, with linked full pages and expandable secondary lists where available. Chance SHALL state its applicable per-kill, per-open, or per-gather denominator, and node yield SHALL NOT be misrepresented as generic spawner odds. An inbound item-source row SHALL retain the item and exact source-row identity and SHALL navigate only that row's published placement IDs, show the requested item's chance, quantity, restrictions, and denominator before other rewards, and count co-located placements separately from distinct positions. Other entity spots SHALL use that entity's published spots; same-position different entities SHALL remain independently selectable, not masquerade as distinct travel destinations. Previous and Next SHALL wrap between the first and last published spot when at least two exist and SHALL update selection, URL, highlight, and camera together without losing item-source context, focus, or sheet scroll position. On desktop a permanently reserved right-hand column SHALL prevent selection from resizing or shifting the canvas, with independently scrollable content and a persistent page action when a relevant detail page exists. On phones the panel SHALL open at a useful half-sheet state and support peek, half, and near-full states; its content SHALL scroll independently of the map, retain a persistent page action when available, honor safe areas and reduced motion, and keep visible map context. A phone half-sheet MAY overlay the lower canvas and results without resizing the canvas; selection SHALL leave the live camera untouched while the selected marker is visible and adjust the camera only as needed to reveal an occluded selected marker. Automatic arrivals SHALL frame the selected spot or matching spots no closer than zoom -1 while preserving a wider fit and an explicit URL camera. Closing the panel SHALL leave the camera untouched. Selection, filtering, hover, search, and URL state SHALL continue; a stale or failed selection SHALL explain the problem and offer clear or retry. Keyboard selection SHALL focus the panel and Escape SHALL close it and return focus to the selection origin.

For a generic resource marker, the panel SHALL identify the node options proven at that placement by the published node documents. It SHALL show exact per-spawn chances only when one verified spawner group and the reader's displayed skill level establish those chances; otherwise it SHALL describe relative likelihood without converting a node's per-gather yield into spawn odds. The reader SHALL be able to change the remembered skill level in the panel. Generic resource spots SHALL navigate a relevant published place subset and link each possible node to its own page. Every marker kind SHALL keep a consistent identity, answer, location context and nearby-marker frame. A primary page action SHALL open the selected entity's own page, or the selected item's page for an inbound item source, and SHALL be absent when the selected marker has no page; a generic catalog or container contents SHALL NOT stand in for the selected thing. A flight master SHALL show the matched NPC's name and selected stop; when the stop lies in a differently named published area, the summary SHALL state their relationship without repeating a place line. Direct published destinations SHALL precede indirect destinations without repeating the origin on each row. Co-located markers SHALL name their distinguishing facts when possible, or identify the repeated kind of marker rather than showing unexplained ordinal numbers. Published references in panel answers and secondary lists SHALL use the site's EntityLink with its keyboard-accessible, nonblocking hover tooltip beside the link. The map status and results header SHALL describe the same set of matching results in plain language.

#### Scenario: A reader selects a generic resource marker
- **WHEN** a generic spawner has node documents linked by that exact placement ID
- **THEN** the answer lists the possible nodes, their links, and exact spawn chances at the displayed skill level only when supported by one verified spawner group
- **AND** other spots stay within the proven area, the node names link to their own pages, and changing the skill level updates the odds

#### Scenario: A selected stop lies within a differently named area
- **WHEN** a flight master's selected stop is Aradia's Camp and its published area is Coalway Swamp
- **THEN** the panel says the flight master is at Aradia's Camp, in Coalway Swamp
- **AND** it does not show a duplicate place line

#### Scenario: A place has a map name
- **WHEN** the selected marker has both a place and a map name
- **THEN** its place appears on the first line and its muted map name on the next line without a technical prefix
- **AND** the close control clears the kind-row separator, while co-located choices use quiet rows with the current choice highlighted

#### Scenario: A reader chooses co-located markers
- **WHEN** two markers share the same position and name
- **THEN** the chooser distinguishes their level, spawn chance, or contents when those facts differ
- **AND** otherwise names the repeated marker type without implying two different destinations

#### Scenario: A production reader selects a marker
- **WHEN** a marker is selected in production
- **THEN** the map retains its selection, highlight, and URL state
- **AND** the public panel shows the selected spot without changing the canvas dimensions, and leaves the camera in place unless a phone sheet would occlude the selected marker

#### Scenario: A stale link is opened in production
- **WHEN** the selected placement is absent from the publication
- **THEN** the map explains the missing selection and offers to clear it
- **AND** it does not select an unrelated placement

#### Scenario: A reader navigates an entity's spots
- **WHEN** an entity has several published spots and the reader chooses Previous or Next in the panel
- **THEN** the selected spot changes in deterministic published order, the camera moves to reveal it, and Previous on the first and Next on the last wrap to the opposite end

#### Scenario: A phone reader steps between spots
- **WHEN** a reader uses Previous or Next in the phone sheet
- **THEN** the selected spot's facts remain visible with its title while the spot navigation stays usable and sheet scroll position and focus remain stable

#### Scenario: An entity map link chooses a spot
- **WHEN** a reader follows Show on Map from an entity page without a selected spot
- **THEN** the first published spot is selected, framed, and shown with its kind-specific answer, page action, and other spots
- **AND** the entity filter and selected spot remain in the URL

#### Scenario: Search Enter selects the first result
- **WHEN** a reader searches for an entity and presses Enter before or after search results finish loading
- **THEN** the first matching map result becomes the selected spot with its answer visible and the map framed around it

#### Scenario: Search selection moves focus without a decorative heading ring
- **WHEN** a search action selects a spot and focuses the panel heading for screen readers
- **THEN** the heading receives focus without drawing a visible outline around non-interactive text

#### Scenario: Search result activation selects and frames a spot
- **WHEN** a reader clicks or keyboard-activates a search result
- **THEN** that result becomes the selected map spot and the map frames it rather than leaving the camera on the whole world
- **AND** a flight master's result and hover preview use the same NPC name as its selection panel while distinguishing the stop

#### Scenario: An item link has no selected spot
- **WHEN** a reader opens Show on Map from an item page without a selected spot or source row
- **THEN** the first published source spot is selected and framed with the item named and its matching item-source answer visible
- **AND** the item and selected spot remain in the URL, while the stepper covers all the item's published source spots

#### Scenario: The selected marker shares a location
- **WHEN** several markers occupy the same position and one is selected
- **THEN** their chooser uses quiet rows with a subtle left accent on the selected row rather than a full highlighted border

#### Scenario: A reader selects an overlapping spot
- **WHEN** several published spots share exactly one position
- **THEN** each member is separately selectable from the panel and by keyboard

#### Scenario: A phone reader closes a selected spot
- **WHEN** the public sheet is open and the reader presses Escape
- **THEN** the sheet closes and focus returns to the originating control when it remains available
- **AND** closing leaves the camera untouched and restores the unobstructed map view

#### Scenario: A reader inspects a creature or service marker
- **WHEN** a creature, boss, merchant, quest giver, banker, or flight master is selected
- **THEN** the first answer uses its verified combat, drops, wares, quests, service, or routes respectively rather than one generic metadata list
- **AND** a quest objective, route, fare, or item link appears only when the corresponding published relation supports it

#### Scenario: A reader inspects an object or place
- **WHEN** a container, gathering spawner, crafting station, travel point, place, altar, challenge stone, heroic console, or property sign is selected
- **THEN** the first answer uses exact matched published contents, conditional yields, recipes, place facts, or mechanics as applicable
- **AND** a generic spawner does not promise a particular node, and an unlinked travel point or challenge stone does not acquire an invented destination or cost

#### Scenario: A resolved travel point leads to a named map place
- **WHEN** a reader selects a Cave travel point whose teleport action resolves inside Glacier Cave
- **THEN** the panel names Glacier Cave and its destination map rather than saying no destination is available
- **AND** its action selects and frames a published destination doorway in the containing area, or frames the exact arrival position when no doorway is published
- **AND** a disabled transition is plainly marked Disabled without hiding its destination

#### Scenario: A reader hovers linked map facts
- **WHEN** a reader hovers or keyboard-focuses a published item, NPC, place, quest, or node in the answer or expanded facts
- **THEN** the site's entity tooltip opens beside that link, to the right when space permits and otherwise to the left
- **AND** the tooltip does not intercept movement into neighboring fact rows

#### Scenario: A reader arrives at a map spot
- **WHEN** an entity, item, place, quest, node, or search result frames its selected map spot
- **THEN** its camera stops at zoom -1 or a wider fit required to show several spots
- **AND** an explicit URL camera remains authoritative

#### Scenario: A reader follows an exact item-source row
- **WHEN** the map opens with an item and a published source-row identity, and the reader steps through its spots
- **THEN** the requested item's chance, quantity, availability, and correct event denominator appear before unrelated rewards when published
- **AND** Previous and Next traverse only that source row's published placement IDs, preserve the item and row in the URL, and wrap between the ends

#### Scenario: A reader changes phone sheet state
- **WHEN** the reader opens a selected marker on a phone and moves the sheet between half, peek, and full
- **THEN** half initially shows the kind-specific answer, peek retains identity and one useful fact, and full leaves a narrow strip of map context
- **AND** sheet content scrolls independently with a persistent page action, without chaining content scroll into map gestures

#### Scenario: A desktop reader opens and closes selection
- **WHEN** a reader selects and then closes a marker on desktop
- **THEN** the reserved panel column keeps the same width and the map canvas does not shift
- **AND** when the selected entity has a page, its action remains visible as the panel content scrolls
