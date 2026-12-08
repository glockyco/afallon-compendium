# Spec Delta

## MODIFIED Requirements

### Requirement: NPC effects and portraits reflect their game identity

NPC pages SHALL link published effects whose appliers name that NPC through an ability or an adventurer invitation.

#### Scenario: Adventurer invitation
- **WHEN** Brughan Redthorn's roster invitation applies a Pet effect that names him as the summon and has an authored pet duration of 3,600 seconds
- **THEN** his page says "Inviting Brughan Redthorn adds them to your party with no time limit. See the Brughan Redthorn effect." and links the effect by name

#### Scenario: NPC ability applies an effect
- **WHEN** a creature's phase ability applies a published effect
- **THEN** the creature page links both the ability and the effect, reflecting the effect page's NPC applier

#### Scenario: Game-authored portrait shared by adventurers
- **WHEN** Brughan Redthorn and unrelated roster adventurers share the Avatar human female portrait
- **THEN** their NPC pages and previews display the game's authored portrait

#### Scenario: Content-free NPC
- **WHEN** AemonGold the Trader has no place, service, ability, drops, stock, quest, or description in published source data
- **THEN** no empty NPC page is published, and any reference to the record remains readable without a link

#### Scenario: Unreachable quest giver
- **WHEN** an NPC has a quest-giver flag but no known location, quest, description, stock, or ability
- **THEN** its role flag alone does not force the publication of an empty page

#### Scenario: NPC effects and portraits reflect their game identity
- **WHEN** A published effect's applier names an NPC through an ability.
- **THEN** The NPC page links the published effect.

### Requirement: Adventurer invitations describe summons and duration

An NPC page SHALL say that inviting the roster adventurer adds them to your party with no time limit and link their effect. The corresponding effect page SHALL identify the summon without presenting the authored Pet Duration as an invitation timer. The catalog SHALL retain the authored value.

#### Scenario: Adventurer invitations describe summons and duration
- **WHEN** a roster invitation's Pet effect names the adventurer as the summon and has an authored pet duration of 7,200 seconds
- **THEN** the NPC page links the effect without saying the adventurer joins for 2 hours
- **AND** the effect page links the summoned adventurer and does not display Pet Duration or say the summon lasts 2 hours

#### Scenario: Timed pet summon outside the roster
- **WHEN** a Pet effect is not a roster invitation and has a positive authored Pet Duration
- **THEN** its effect page keeps the summon duration
