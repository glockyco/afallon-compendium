# Spec Delta

## ADDED Requirements

### Requirement: Race pages show starting stat contributions and growth

A race page SHALL show Stats after Playing this race for nonzero contributions to published stats. Its Stat, Starting, and Per Level columns SHALL link each stat and keep flat and percentage rows separate, with percent signs for percentages. Values SHALL use the selected custom list, from the stat list template when selected, and exclude legacy rows and the character's other stat sources.

#### Scenario: A race has flat growth and a percentage bonus to the same stat
- **WHEN** a race has a captured +5% starting Health contribution and a captured +10 flat Health gain per level
- **THEN** the table links Health and shows +5% under Starting and +10 under Per Level without combining the units

#### Scenario: A captured contribution has no published stat page
- **WHEN** a captured stat has no published stat page
- **THEN** the race page does not display a row for that stat

#### Scenario: Race stats were not captured
- **WHEN** an older scan does not capture race stats
- **THEN** the race page omits the Stats table and identifies the unavailable data rather than reporting zero contributions

#### Scenario: Only some race stats were captured
- **WHEN** a capture is missing some rows of the selected custom stat list
- **THEN** the race page displays the supported rows and identifies the unavailable data

#### Scenario: Race stats were captured but have no displayable change
- **WHEN** complete evidence contains no supported nonzero contribution with a published stat page
- **THEN** the race page omits the Stats table without labeling the evidence unavailable

#### Scenario: Race stats on a phone
- **WHEN** a reader opens a race with percentage contributions at 390 px
- **THEN** the Stats table shows the percentage sign and fits without horizontal page scroll

## MODIFIED Requirements

### Requirement: Class pages show starting stats and growth

The Stats table SHALL follow At a Glance and link each published stat with nonzero contributions. Its Stat, Starting, and Per Level columns SHALL agree with Class Stats on stat pages. Both pages and the update comparison SHALL use only the selected custom list, from the stat list template when selected. Starting is `addedValue` and Per Level is `valuePerLevel`. Values SHALL be grouped by stat and mode, with percent signs for percentages on both pages.

#### Scenario: Assassin health growth
- **WHEN** a reader opens Assassin with a Health gain of 12 per level
- **THEN** the Stats table links Health and shows +12 under Per Level

#### Scenario: Druid health excludes legacy rows
- **WHEN** Druid has custom Health values of 0 starting and +20 per level and legacy values of +120 starting and +18 per level
- **THEN** the class table and the Health page's Class Stats use Starting 0 and Per Level +20, not +120 and +38, as supported by [session 1, B07 and D05](../../../../../local/research-0-16-7/session-1/results.md#druid-fixture)

#### Scenario: No starting stats or growth
- **WHEN** a class has no published stat with a nonzero starting value or gain per level
- **THEN** the class page omits the Stats section

#### Scenario: Percentage stat on a phone
- **WHEN** a reader opens a class with a percentage stat at 390 px
- **THEN** the table shows the percentage with its percent sign and fits without horizontal page scroll
