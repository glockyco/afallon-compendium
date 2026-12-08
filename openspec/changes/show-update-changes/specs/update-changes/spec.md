## Purpose

Explain changes in published game content between accepted Afallon builds without confusing a new scan or a new site feature with a game update.

## ADDED Requirements

### Requirement: Every retained accepted comparison has its own page

The publication SHALL provide `/updates/<build-id>` for each accepted build with a retained comparison. The page SHALL identify its current build, compared build, game version, and comparison coverage. The site SHALL link the current page from the hub or footer and SHALL offer links to retained accepted comparisons. It SHALL not create a comparison page for an unaccepted candidate or for a build without a retained baseline.

#### Scenario: Current accepted build
- **WHEN** a reader opens the current build's What changed link
- **THEN** the page names the current and compared builds and shows its comparison

#### Scenario: Candidate fails acceptance
- **WHEN** a candidate publication fails a required acceptance check
- **THEN** the selected site's update pages and links remain unchanged

#### Scenario: Same-build republication
- **WHEN** a later site change republishes the same accepted game build
- **THEN** its comparison with the previous game build remains available without a new same-build comparison

### Requirement: Changes describe published pages and facts

The page SHALL group added, removed, and changed pages by published kind.

#### Scenario: A quest reward changes
- **WHEN** a published quest exists in both catalogs and its reward changes
- **THEN** the quest appears under Changed with a named old reward and new reward

#### Scenario: A grouped page changes members
- **WHEN** one NPC record moves into or out of a published NPC page
- **THEN** the comparison reports the page or its membership without losing the other records

#### Scenario: A historical fact is unavailable
- **WHEN** the previous catalog has no supported representation of a published fact
- **THEN** the page labels that fact as not comparable and does not call it added

#### Scenario: Changes describe published pages and facts
- **WHEN** The comparison contains added quests, removed NPC pages, and changed item pages.
- **THEN** The page groups the added, removed, and changed pages by their published kinds.

### Requirement: Changed pages show named fact values

A changed page SHALL show reader-facing fact names and old and new values when both are known.

#### Scenario: Changed pages show named fact values
- **WHEN** A published item's weight changes and both weight values are known.
- **THEN** The changed page shows the reader-facing weight fact name and its old and new values.

### Requirement: Comparison uses stable identity and grouped records

The page SHALL compare records by stable game identity and account for pages that group multiple records.

#### Scenario: Comparison uses stable identity and grouped records
- **WHEN** A published page groups two records whose stable game identities are unchanged between catalogs.
- **THEN** The page compares the records by their stable game identities and accounts for both records in the grouped page.

### Requirement: Current page links require existing pages

The page SHALL link a current page only when that page exists.

#### Scenario: Current page links require existing pages
- **WHEN** A comparison entry has no existing current page.
- **THEN** The entry does not link to a current page.

### Requirement: Removed pages retain readable names

Removed pages SHALL retain readable names without broken links.

#### Scenario: Removed pages retain readable names
- **WHEN** A published item page has been removed.
- **THEN** The removed page entry retains a readable name without a broken link.

### Requirement: Historical comparison gaps are identified

The page SHALL identify any kind or fact that the older catalog cannot compare instead of treating missing historical capture as a game addition.

#### Scenario: Historical comparison gaps are identified
- **WHEN** The older catalog cannot compare a published kind because historical capture is missing.
- **THEN** The page identifies that kind as not comparable rather than treating the missing historical capture as a game addition.

### Requirement: Scan changes do not become game changes

The comparison SHALL include differences in published authored facts and relations. It SHALL exclude differences caused only by scan timing, coordinates, placement identities, source identities, capture paths, or evidence provenance. A scan-only difference SHALL not create an added, removed, or changed page. A real change to a reader-facing source relation SHALL remain reportable when its scan identity changes.

#### Scenario: Placement moves after a rescan
- **WHEN** a rescan changes a placement coordinate without changing its authored content
- **THEN** the page does not list a game change

#### Scenario: An item gains a merchant
- **WHEN** a published item gains an authored merchant source
- **THEN** the item appears under Changed even if its source identity also changes

### Requirement: Withheld records stay out of update pages

The comparison SHALL NOT disclose records withheld in either compared publication or in the publication serving it. Withheld records SHALL NOT appear in additions, removals, changed values, group members, links, or counts.

#### Scenario: A released item gains an unreleased merchant
- **WHEN** a released item's other sources remain unchanged and a withheld merchant starts selling it
- **THEN** the merchant is not named or counted and the item is not listed as changed

#### Scenario: A previously published record is withheld
- **WHEN** a candidate withholds a record the baseline published
- **THEN** it does not list the record as removed or name it on a retained comparison page

### Requirement: Patch notes match the accepted version

The update page SHALL link to the same verified Steam article as the release's existing Patch Notes link. The item SHALL identify app `2597810` and the complete accepted release version. The page SHALL NOT infer catalog changes from patch-note text or guess a link.

#### Scenario: Similar release titles
- **WHEN** a comparison is prepared for Afallon 0.16.7 but the Steam news item is titled "Afallon 0.16.7.1"
- **THEN** the comparison fails verification and neither the update page nor the existing Patch Notes link is replaced

### Requirement: The static publication owns the comparison

The selected publication SHALL contain its update pages as verified static resources. Each comparison SHALL bind its current and previous catalog identities, game build identities, and matched news evidence. The publication graph SHALL reject missing resources, wrong build identities, duplicate build pages, and links to unpublished current pages. The update page SHALL not query SQLite or Steam from a reader's browser.

#### Scenario: Publication loses an update resource
- **WHEN** a candidate root references an absent comparison document
- **THEN** publication verification fails before the candidate can be accepted
