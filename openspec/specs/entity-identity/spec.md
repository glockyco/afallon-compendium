# entity-identity Specification

## Purpose

Define how game records become published entities: which records share a page, how variants and ability versions keep their own references, and how names, slugs, and qualifiers read.

## Requirements

### Requirement: NPC and ability names identify pages

The publication SHALL group NPC and ability records by a normalized name. Normalization SHALL apply NFKC, lowercase letters, fold curly apostrophes into straight apostrophes, and collapse whitespace. The page key SHALL be its member with the lowest native ID. The title SHALL use the most frequent formatted spelling. Ties SHALL use the spelling of the lowest-native-ID member.

#### Scenario: Records with different casing
- **WHEN** NPC records have the names “Lysander blazeborn” and “Lysander Blazeborn”
- **THEN** they share one page and retain separate record keys

#### Scenario: Equal spelling frequencies
- **WHEN** two members of one normalized group have different formatted spellings with equal frequencies
- **THEN** the title uses the formatted spelling of the lowest-native-ID member

### Requirement: Published names use readable casing

The publication SHALL format entity names, map labels, region names, area labels, object and container labels, and quest chain names.

#### Scenario: Mixed spelling and a short word
- **WHEN** a source names an entity "march into the Web"
- **THEN** its formatted name is "March into the Web"

#### Scenario: Existing uppercase letters
- **WHEN** a source names an entity "DEV RING" and another "Bolstering Kit II"
- **THEN** their formatted names are "Dev Ring" and "Bolstering Kit II"

#### Scenario: Abbreviations and apostrophes
- **WHEN** sources name entities "Gold npc", "Aoe blood ground", and "Ward’s Observatory"
- **THEN** their formatted names are "Gold NPC", "AoE Blood Ground", and "Ward's Observatory"

#### Scenario: Published names use readable casing
- **WHEN** The publication includes entity names, map labels, region names, area labels, object and container labels, and quest chain names.
- **THEN** All of those names and labels receive name formatting.

### Requirement: Words begin with capitals

The formatter SHALL start each word with a capital letter, except already lowercase short words inside a name.

#### Scenario: Words begin with capitals
- **WHEN** A source name is "silver forest".
- **THEN** The formatted name is "Silver Forest".

### Requirement: All-capital words become readable words

A word that the source writes in capitals only SHALL read as a word, except a roman numeral.

#### Scenario: All-capital words become readable words
- **WHEN** A source name is "IRON GUARD III".
- **THEN** The formatted name is "Iron Guard III".

### Requirement: Abbreviations use canonical spellings

The abbreviations NPC, AoE, and CC SHALL take these spellings in any source spelling.

#### Scenario: Abbreviations use canonical spellings
- **WHEN** Source labels contain "npc", "AOE", and "cc".
- **THEN** The abbreviations are rendered as "NPC", "AoE", and "CC".

### Requirement: Internal capitals remain unchanged

Other capitals inside a word SHALL stay.

#### Scenario: Internal capitals remain unchanged
- **WHEN** A source name contains the word "SunBlade".
- **THEN** The formatted word remains "SunBlade".

### Requirement: Lowercase interior short words remain lowercase

Already lowercase short words such as "of", "the", and "into" SHALL stay lowercase inside a name.

#### Scenario: Lowercase interior short words remain lowercase
- **WHEN** A source name is "hall of the king".
- **THEN** The formatted name is "Hall of the King".

### Requirement: Apostrophes use straight characters

Typographic apostrophes SHALL become straight apostrophes.

#### Scenario: Apostrophes use straight characters
- **WHEN** A source name contains a typographic apostrophe between "Ward" and "s".
- **THEN** The formatted name uses "Ward's" with a straight apostrophe.

### Requirement: Unresolved labels retain source text

Unresolved reference labels SHALL retain their available source text.

#### Scenario: Unresolved labels retain source text
- **WHEN** A reference cannot be resolved but has available source text "Lost Shrine".
- **THEN** Its label retains "Lost Shrine".

### Requirement: Enum qualifiers use title-case categories

Native enum qualifiers SHALL use title-case category labels.

#### Scenario: Enum qualifiers use title-case categories
- **WHEN** A native enum qualifier has the category label "HEAVY ARMOR".
- **THEN** The qualifier uses the category label "Heavy Armor".

### Requirement: Creature variants retain record identity

Each grouped NPC document SHALL retain each member's key, anchor, label, optional level, optional differing portrait, and differing record facts. Shared facts SHALL appear once. A versions table SHALL appear when `variantFields` is nonempty or a drop row has version attribution. Otherwise, the rows of the Where to find table SHALL hold the version anchors, and the table SHALL NOT show a Version column. A version without a known location SHALL retain an anchor in the unplaced list.

#### Scenario: Records differ only in their locations
- **WHEN** all members share record facts and drops but appear in different places
- **THEN** the page shows no versions table
- **AND** the Where to find rows hold the anchors of the members
- **AND** the Where to find table has no Version column

#### Scenario: Record facts differ
- **WHEN** two records differ in health or ability phases
- **THEN** the page shows a versions table with the differing facts

#### Scenario: Stats in another order
- **WHEN** two records list the same stats in a different order, and one record adds a stat of zero
- **THEN** the page shows no versions table for their stats

#### Scenario: Drops are attributed between variants with drops
- **WHEN** two variants have different drop rows and both have at least one drop
- **THEN** a drop row exclusive to one version names that version
- **AND** the page shows a versions table

#### Scenario: Only one variant has drops
- **WHEN** one variant has drops and every other variant has no drop rows or differing record facts
- **THEN** the drop rows have no version attribution
- **AND** the page anchors versions in Where to find instead of showing a versions table

### Requirement: Record references resolve to the right section

A reference to one NPC member SHALL link to its page and variant anchor. It SHALL append a variant label to its name only when `variantFields` is nonempty. A merged reference to several variants of the same page SHALL link to the page without a variant anchor.

#### Scenario: Two records with different facts
- **WHEN** an objective targets one Cragborn Alpha record among records with different health
- **THEN** its reference links to that record's anchor and names the variant

#### Scenario: Several records of one page
- **WHEN** one relation names two members of the same creature page
- **THEN** its merged reference links to the page without a variant anchor

### Requirement: Ability versions group identical rank texts

An ability page SHALL group records with identical rank indexes and rank texts into one version. Each version SHALL provide its ranks, creatures that use it, items that teach it, and an icon when it differs from the page icon. A record reference SHALL link to its version anchor when the page has multiple versions.

#### Scenario: Three ability records with two sets of texts
- **WHEN** two Cleave records share their rank texts and a third has different rank texts
- **THEN** the page shows two versions
- **AND** each version lists the users and teaching items of its member records

### Requirement: Slugs follow formatted display names

A page slug SHALL derive from its formatted name and qualifier. A native-ID suffix SHALL resolve a slug collision. Earlier publication slugs SHALL NOT be retained and redirects SHALL NOT be published.

#### Scenario: Records share one page
- **WHEN** Fenric Doryn records form one page
- **THEN** the page slug is `fenric-doryn`
- **AND** the old per-record page slug is not published

### Requirement: Separate entities use readable qualifiers

Same-name items SHALL use differing rarity, gear type, damage, level requirement, or stats when possible.

#### Scenario: Two different chest items
- **WHEN** two Peasant Chest items differ in armor type
- **THEN** their qualifiers distinguish cloth from leather without native IDs

#### Scenario: Two entrances from one area
- **WHEN** places of the same name need the same entrance area to distinguish them
- **THEN** their qualifiers include distinct ordinals

#### Scenario: Place level is not a closed range
- **WHEN** a place has no closed positive level range
- **THEN** its qualifier does not use that level

#### Scenario: Place without a readable qualifier
- **WHEN** two places are named Glacier Cave, only the second has a level range, and no other fact tells them apart
- **THEN** the first is named "Glacier Cave (1)"
- **AND** the second is named "Glacier Cave (Level 20–30)"

#### Scenario: Variant without a readable label
- **WHEN** the second and third variants of a page share place, area, level, and type
- **THEN** their labels are "Version 2" and "Version 3"

#### Scenario: Records without a name
- **WHEN** two NPC records have no name
- **THEN** they have separate pages named "Unnamed NPC (1)" and "Unnamed NPC (2)"

#### Scenario: Separate entities use readable qualifiers
- **WHEN** Two same-name items differ in rarity but otherwise have identical qualifying facts.
- **THEN** Their qualifiers distinguish their rarities.

### Requirement: Same-name places use place facts

Distinct same-name places SHALL use type, parent, closed level range, or entrance area with an ordinal. A matching name alone SHALL NOT establish place identity.

#### Scenario: Same-name places use place facts
- **WHEN** two distinct same-name places are distinguished by different parents
- **THEN** their qualifiers use their parents

### Requirement: Level qualifiers use the Level prefix

A level qualifier SHALL read "Level" and the level or range, such as "Level 20-30".

#### Scenario: Level qualifiers use the Level prefix
- **WHEN** A qualifier uses the closed level range from 20 to 30.
- **THEN** The qualifier reads "Level 20-30".

### Requirement: Creature versions use readable distinguishing facts

Creature version labels SHALL use place, area, level, or type other than MOB when possible.

#### Scenario: Creature versions use readable distinguishing facts
- **WHEN** Two creature versions can be distinguished by place.
- **THEN** Their version labels use their places.

### Requirement: Ordinals provide fallback distinctions

An ordinal SHALL be the fallback.

#### Scenario: Ordinals provide fallback distinctions
- **WHEN** Same-name entities have no readable distinguishing facts.
- **THEN** An ordinal provides the fallback distinction.

### Requirement: Unlabeled versions use page positions

A version without a readable label SHALL be labeled "Version N", where N is the position of the version on its page.

#### Scenario: Unlabeled versions use page positions
- **WHEN** The fourth version on a page has no readable label.
- **THEN** Its label is "Version 4".

### Requirement: Unqualified pages use same-name positions

A page without a readable qualifier SHALL add its position among the pages of the same name.

#### Scenario: Unqualified pages use same-name positions
- **WHEN** The first of two same-name pages has no readable qualifier.
- **THEN** The first page adds its position among those pages.

### Requirement: Matching qualified names add positions

When two qualified names of one kind still match, each SHALL add its position among them.

#### Scenario: Matching qualified names add positions
- **WHEN** Two item names still match after qualification.
- **THEN** Each qualified item name adds its position among the matching names.

### Requirement: Nameless records receive kind-based names

A record without a name SHALL be named "Unnamed" with its kind.

#### Scenario: Nameless records receive kind-based names
- **WHEN** An NPC record has no name.
- **THEN** Its name includes "Unnamed NPC".

### Requirement: Nameless records have separate pages

A record without a name SHALL NOT share a page with another record.

#### Scenario: Nameless records have separate pages
- **WHEN** Two NPC records have no name.
- **THEN** The two records have separate pages.

### Requirement: Display labels exclude internal identifiers

Names, qualifiers, and labels SHALL NOT display a native ID, level zero, or an internal scene object name.

#### Scenario: Display labels exclude internal identifiers
- **WHEN** A record has a native ID, level zero, and an internal scene object name.
- **THEN** None of those values appears in its names, qualifiers, or labels.

### Requirement: Talent references resolve to their class page row

A reference to a talent of a published class SHALL link to the class page and to the anchor of the talent's row. A reference on a class page SHALL resolve to a row of the same class. The tooltip of a talent reference SHALL show the talent tree, the tier, and the effect of the talent at its first rank and at its last rank. A reference to a talent of a class without a page SHALL show the talent name without a link.

#### Scenario: Requirement between two talents
- **WHEN** the Aegis Discipline row on the Shieldmaster page requires rank 4 of Weighted Strikes
- **THEN** the requirement links to the Weighted Strikes row on the Shieldmaster page

#### Scenario: Talent of a class without a page
- **WHEN** a reference names a talent of a class that no race offers
- **THEN** the reference shows the talent name without a link

### Requirement: Reviewed exclusions keep internal records unpublished

The publication SHALL NOT publish a record that the reviewed exclusion list names.

#### Scenario: Test item
- **WHEN** the exclusion list names Scythe Test
- **THEN** no page, list row, search entry, or count includes Scythe Test
- **AND** the catalog still retains its record

#### Scenario: Requirement names an excluded recipe
- **WHEN** a world condition requires the excluded recipe Oakenvale tavern level 2
- **THEN** the requirement shows the recipe name without a link

#### Scenario: Name shared only with excluded records
- **WHEN** a published place shares its name only with excluded scene records
- **THEN** the name of the published place has no qualifier

#### Scenario: Evidence no longer holds
- **WHEN** an excluded item has a source in a new catalog
- **THEN** the publication fails and names the exclusion entry

#### Scenario: Entry names an unknown key
- **WHEN** an exclusion entry names a key that the catalog lacks
- **THEN** the publication fails and names the entry

#### Scenario: Reviewed exclusions keep internal records unpublished
- **WHEN** The reviewed exclusion list names a catalog record.
- **THEN** The publication does not publish that record.

### Requirement: Excluded records have no publication surfaces

An excluded record SHALL have no page, list row, or search entry, and SHALL NOT count toward a published count.

#### Scenario: Excluded records have no publication surfaces
- **WHEN** An excluded record would otherwise appear on a page, in a list, in search, and in a count.
- **THEN** It has no page, list row, or search entry and contributes nothing to the published count.

### Requirement: Relations omit excluded counterparts

A relation row whose counterpart is an excluded record SHALL NOT appear.

#### Scenario: Relations omit excluded counterparts
- **WHEN** A published record has a relation whose counterpart is excluded.
- **THEN** The relation row does not appear.

### Requirement: Requirements render excluded names without links

A requirement that names an excluded record SHALL show the formatted record name as text without a reference, so no document holds a link to it.

#### Scenario: Requirements render excluded names without links
- **WHEN** A requirement names an excluded record.
- **THEN** The requirement shows the formatted record name as text without a reference, and no document links to the excluded record.

### Requirement: Excluded records do not affect qualification

Excluded records SHALL NOT take part in name qualification.

#### Scenario: Excluded records do not affect qualification
- **WHEN** A published record shares its name only with excluded records.
- **THEN** Those excluded records do not cause a qualifier to be added.

### Requirement: Exclusions identify keys and justification

Each exclusion SHALL name a catalog key, a reason, and its evidence.

#### Scenario: Exclusions identify keys and justification
- **WHEN** An exclusion is recorded for a catalog record.
- **THEN** The exclusion names the record's catalog key, a reason, and supporting evidence.

### Requirement: Unknown exclusion keys fail publication

The publication SHALL fail when an entry names a key that the catalog lacks.

#### Scenario: Unknown exclusion keys fail publication
- **WHEN** An exclusion entry names a key absent from the catalog.
- **THEN** Publication fails.

### Requirement: Invalid exclusion evidence fails publication

The publication SHALL fail when the recorded evidence no longer holds in the catalog.

#### Scenario: Invalid exclusion evidence fails publication
- **WHEN** The catalog no longer supports the evidence recorded for an exclusion.
- **THEN** Publication fails.

### Requirement: Recipe references resolve to the Crafting section of their product

Recipes SHALL have no detail pages.

#### Scenario: Recipe of a crafted item
- **WHEN** the Used in recipes row of Bolt of Runeweave names Runeweave Regalia
- **THEN** the row links to `/items/runeweave-regalia/#crafting` and its preview shows a compact equation

#### Scenario: Recipe name differs from the product
- **WHEN** a reader searches for Ring of Bleed Damage
- **THEN** search offers Bloodthrall Signet and its Crafting section names the recipe

#### Scenario: Recipe without a product
- **WHEN** a reference names Demonic Bulwark Looted without a published product
- **THEN** it links to its anchored row on the Smithing page

#### Scenario: Recipe references resolve to the Crafting section of their product
- **WHEN** A recipe is published through its product's crafting information.
- **THEN** The recipe has no detail page of its own.

### Requirement: Recipe references link to published products

A recipe reference with a published product SHALL link to its item's `crafting` anchor.

#### Scenario: Recipe references link to published products
- **WHEN** A recipe reference has a published product item.
- **THEN** The reference links to the product item's `crafting` anchor.

### Requirement: Productless recipe references link to skill rows

A recipe reference without a product SHALL link to the anchored recipe row on its skill page when that page exists.

#### Scenario: Productless recipe references link to skill rows
- **WHEN** A recipe has no published product but has an anchored recipe row on a published skill page.
- **THEN** The recipe reference links to that anchored skill-page row.

### Requirement: Recipe hover cards remain compact

A recipe reference's hover card SHALL preview the recipe as a compact equation and at most one line of context, without a full crafting block, experience-band table, product tooltip duplication, or rule prose.

#### Scenario: Recipe hover cards remain compact
- **WHEN** A reader hovers over a recipe reference.
- **THEN** The hover card shows a compact equation and at most one context line, with no full crafting block, experience-band table, duplicated product tooltip, or rule prose.

### Requirement: Complete crafting facts remain on owning pages

The complete crafting facts SHALL remain on the product or skill page.

#### Scenario: Complete crafting facts remain on owning pages
- **WHEN** A recipe is presented on its product page.
- **THEN** The product page retains the complete crafting facts.

### Requirement: Product documents retain recipe keys

The product document SHALL retain the recipe key.

#### Scenario: Product documents retain recipe keys
- **WHEN** A product document includes crafting information for a recipe.
- **THEN** The product document retains that recipe's key.

### Requirement: Craft search supports product and recipe names

Search SHALL find crafts by product name and, when different, by recipe name.

#### Scenario: Craft search supports product and recipe names
- **WHEN** A craft's recipe name differs from its product name.
- **THEN** Searching by either name finds the craft.

### Requirement: Recipes without target pages remain unlinked

A recipe whose product and skill have no page SHALL show its name without a broken link.

#### Scenario: Recipes without target pages remain unlinked
- **WHEN** Neither a recipe's product nor its skill has a page.
- **THEN** The recipe reference shows its name without a broken link.

### Requirement: Relation labels and ranges remain intelligible

A relation row or preview SHALL use a reader-facing identity supported by its source and context, rather than display an internal record label as if it were a character or place name.

#### Scenario: For-sale object in an item source
- **WHEN** an authored object named `For Sale 2500 Gold` appears among an item's source objects
- **THEN** the reader sees a contextual, truthful object label and place rather than a misleading unqualified sale price
- **AND** an unresolved source identity is recorded instead of invented

#### Scenario: Internal ability name
- **WHEN** an NPC references the authored ability `SkeletonAttack1 NPC`
- **THEN** the reader sees a verified readable ability label or an explicit unresolved identity, not an unexamined internal name

#### Scenario: Inverted gold range
- **WHEN** Barrowdeep Deathguard's gold bounds are authored as minimum 15 and maximum 3
- **THEN** the reader does not see `15–3`, a silently swapped `3–15`, or an invented payout
- **AND** the source discrepancy is documented until verified correction is available

#### Scenario: Relation labels and ranges remain intelligible
- **WHEN** A place preview has a verified reader-facing name and an internal record label.
- **THEN** The preview uses the verified reader-facing name, not the internal record label.

### Requirement: Undisambiguated authored labels disclose their limitation

If the authored label cannot be disambiguated without invention, the publication SHALL identify that limitation in its coverage or update report and present a truthful contextual label.

#### Scenario: Undisambiguated authored labels disclose their limitation
- **WHEN** A relation's authored label cannot be disambiguated without inventing an identity.
- **THEN** The publication presents a truthful contextual label and identifies the limitation in its coverage or update report.

### Requirement: Numeric ranges have ordered bounds

A numeric range SHALL have an ordered lower and upper bound.

#### Scenario: Numeric ranges have ordered bounds
- **WHEN** A verified numeric range has a lower bound of 4 and an upper bound of 9.
- **THEN** The displayed range has 4 as its lower bound and 9 as its upper bound.

### Requirement: Conflicting bounds require source investigation

Conflicting authored bounds SHALL be investigated at their source and either corrected with evidence or marked unavailable and reported.

#### Scenario: Conflicting bounds require source investigation
- **WHEN** Conflicting authored bounds are investigated at their source but no correction can be supported by evidence.
- **THEN** The range is marked unavailable and the conflict is reported.

### Requirement: Invalid ranges are not silently repaired

The site SHALL NOT silently reverse the bounds or show an impossible range.

#### Scenario: Invalid ranges are not silently repaired
- **WHEN** A source supplies a lower bound of 12 and an upper bound of 5.
- **THEN** The site neither silently reverses the bounds nor displays the impossible range.

### Requirement: Code-named abilities and effects read as words

An ability or effect name word that joins capitalized words, optionally followed by a number, such as BoarAttack1 or HealingPotion, SHALL read as separate words: Boar Attack 1 and Healing Potion. Its slug SHALL follow the spaced name. A word whose capital ends it, such as AoE or DoT, SHALL stay one word. Names of other kinds SHALL keep the spelling that the game shows.

#### Scenario: Code-named creature attack
- **WHEN** an effect is named BoarAttack1
- **THEN** its page and every link to it read Boar Attack 1, and its slug is boar-attack-1

#### Scenario: Abbreviation in a name
- **WHEN** an ability is named AoE Cursed
- **THEN** it keeps the name AoE Cursed

#### Scenario: Item name
- **WHEN** an item is named Large FirePlace
- **THEN** it keeps the name Large FirePlace

### Requirement: Unreleased content groups withhold their seeds

The reviewed presentation SHALL be able to name unreleased content groups. Each group SHALL have an identifier, a label, one evidence text, and at least one seed record key. The publication SHALL withhold every seed. A key SHALL NOT be both a seed and a reviewed exclusion, and SHALL NOT be a seed of two groups.

#### Scenario: Sylvan Thickets NPCs are seeds
- **WHEN** the presentation names the group Sylvan Thickets with the unplaced NPC Captain Sabine Crowe, the Briar Queen as a seed
- **THEN** no page, list row, search entry, or count includes that NPC
- **AND** the catalog still retains the record

#### Scenario: A seed repeats a reviewed exclusion
- **WHEN** a key is both a seed and an entry of the reviewed exclusion list
- **THEN** the presentation is rejected and names the key

### Requirement: Records that only withheld records provide are withheld

The publication SHALL withhold a record that a seed provides, directly or through other records, when every provider of the record is a seed, a record withheld this way, or a record that the reviewed exclusion list names. A placed or spawning world source SHALL count as a provider that is never withheld. A record with no known provider SHALL NOT be withheld for that reason.

#### Scenario: Quest given only by an unreleased NPC
- **WHEN** the seed NPC Tide-Mother Ssarith is the only giver of the quest The Tide-Mother, and that quest is the only provider of its reward item
- **THEN** the quest and the reward item are withheld

#### Scenario: Released item also sold by an unreleased merchant
- **WHEN** a seed NPC sells Major health Potion and a placed released merchant also sells it
- **THEN** Major health Potion stays published
- **AND** its page shows no row for the seed NPC

#### Scenario: Item with no known source
- **WHEN** an item has no provider in the catalog and no group seed names it
- **THEN** the item stays published

#### Scenario: Unbound loot table as a seed
- **WHEN** the group names the loot table World loot lvl 31-40, which no binding, effect, or game action rolls, and its items are otherwise rewarded only by withheld quests
- **THEN** the table and those items are withheld

### Requirement: Unreleased seeds are checked against each catalog

The publication SHALL fail and name the group and the seed when a seed has a placement, is a spawn candidate, or has a provider that is not withheld. It SHALL fail when the catalog lacks a seed key.

#### Scenario: The region ships
- **WHEN** a later catalog places the seed NPC Briarmaw in Coalway outdoors
- **THEN** the publication fails and names the Sylvan Thickets group and Briarmaw

#### Scenario: A published record starts to provide a seed
- **WHEN** a published quest starts to reward a seed item
- **THEN** the publication fails and names the group and the item

### Requirement: Published pages do not name withheld unreleased records

A published document SHALL NOT name a record that an unreleased content group withholds, with or without a link. The publication SHALL fail and name the published record and the withheld record instead.

#### Scenario: A released quest requires an unreleased item
- **WHEN** a published quest's requirement names an item that the Sylvan Thickets group withholds
- **THEN** the publication fails and names the quest and the item

### Requirement: Every catalog reference has a declared provider direction

The publication SHALL classify each reference between catalog records by whether it makes the referenced record available to players. The publication SHALL fail and name the reference family when the catalog holds a reference that has no classification.

#### Scenario: A requirement does not provide its subject
- **WHEN** a seed quest requires the published item Pumpkin
- **THEN** the requirement does not make Pumpkin a record that only withheld records provide

#### Scenario: A new reference family appears
- **WHEN** a catalog adds a reference field that the classification does not name
- **THEN** the publication fails and names the field

### Requirement: Region templates keep their source identity

Each observed region template SHALL have a stable entity key derived from its string dictionary key. Its runtime ID SHALL NOT identify it. Region instances and artwork SHALL resolve through the same template key. Distinct templates SHALL stay distinct even when they share a name or runtime ID. Missing or ambiguous source keys SHALL produce an explicit coverage issue instead of a guessed link. A reader SHALL see a formatted name and a readable qualifier, not the source key.

#### Scenario: Two region templates share a runtime ID
- **WHEN** two templates have different dictionary keys and the same runtime ID
- **THEN** the catalog keeps two entities with distinct keys
- **AND** each observed instance resolves to the template that it references

#### Scenario: Region template has no usable source key
- **WHEN** an observed region instance cannot resolve to one dictionary key
- **THEN** the publication does not assign it to a guessed zone
- **AND** a coverage issue records the unresolved link

#### Scenario: Region names match
- **WHEN** two region templates have the same display name
- **THEN** their published references use readable qualifiers to tell them apart
- **AND** neither reference exposes its dictionary key

### Requirement: Verified place consolidation retains public addresses

The publication SHALL consolidate a scene and a region only through an explicit reviewed pair that verifies they represent the same reader destination. It SHALL retain both source identities in the catalog and publish the canonical region reference at the established short scene URL. The redundant region URL SHALL redirect permanently to the canonical page. Incoming entity and map spot links SHALL remain usable.

#### Scenario: Reader opens either address of a reviewed pair
- **WHEN** a reader opens the previous scene URL or the previous qualified region URL
- **THEN** the short scene URL serves the canonical region and the previous qualified region URL redirects to it

#### Scenario: Unreviewed same-name area and scene
- **WHEN** a separate area and scene have the same authored name and no verified identity pair
- **THEN** their pages and search references remain separate
