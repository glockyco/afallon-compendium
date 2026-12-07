# Spec Delta

## ADDED Requirements

### Requirement: Class pages show starting stats and growth

A class page SHALL show a Stats table immediately after At a Glance when it has a published stat with a nonzero starting value or gain per level. The columns SHALL be Stat, Starting, and Per Level. The table SHALL show one row per qualifying stat, link its stat page, and use the same starting value and growth as the Class Stats table on that page. Percentage stats SHALL display a percent sign.

#### Scenario: Assassin health growth
- **WHEN** a reader opens Assassin with a Health gain of 12 per level
- **THEN** the Stats table links Health and shows +12 under Per Level

#### Scenario: No starting stats or growth
- **WHEN** a class has no published stat with a nonzero starting value or gain per level
- **THEN** the class page omits the Stats section

#### Scenario: Percentage stat on a phone
- **WHEN** a reader opens a class with a percentage stat at 390 px
- **THEN** the table shows the percentage with its percent sign and fits without horizontal page scroll
