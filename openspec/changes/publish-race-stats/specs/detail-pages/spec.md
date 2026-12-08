# Spec Delta

## ADDED Requirements

### Requirement: Race pages show starting stat contributions and growth

A race page SHALL show a Stats table after Playing this race when it has a published stat with a supported nonzero starting contribution or gain per level. The columns SHALL be Stat, Starting, and Per Level. Each row SHALL link to the stat page. The table SHALL show percent signs for percentage contributions and SHALL keep flat and percentage contributions separate. The table SHALL describe the race's contribution, not the character's total.

#### Scenario: A race has flat growth and a percentage bonus to the same stat
- **WHEN** a race has a captured +5% starting Health contribution and a captured +10 flat Health gain per level
- **THEN** the table links Health and shows +5% under Starting and +10 under Per Level without combining the units

#### Scenario: A captured contribution has no published stat page
- **WHEN** a captured stat has no published stat page
- **THEN** the race page does not display a row for that stat

#### Scenario: Race stats were not captured
- **WHEN** an older scan does not capture race stats
- **THEN** the race page omits the Stats table and identifies the unavailable data rather than reporting zero contributions

#### Scenario: Race stats were captured but have no displayable change
- **WHEN** complete evidence contains no supported nonzero contribution with a published stat page
- **THEN** the race page omits the Stats table without labeling the evidence unavailable

#### Scenario: Race stats on a phone
- **WHEN** a reader opens a race with percentage contributions at 390 px
- **THEN** the Stats table shows the percentage sign and fits without horizontal page scroll
