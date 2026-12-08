# Design

## Context

The public documents currently project an NPC invitation and its effect ranks separately. Both use a Pet duration field that describes authored data, not the recruitment timer. See the proposal for the correction's scope.

## Goals / Non-Goals

Identify roster invitations before projecting rank actions. Preserve catalog data, summon links and duration for other Pet effects. Leave guide rules to the registered rules record.

## Decisions

- Match the catalog invitation relationship and `npcInvitation` world sources by effect key. Neither an effect name nor its summoned target distinguishes a roster invitation from an ordinary summon.
- Leave the authored Pet duration in the catalog. Omit it from the NPC invitation row and its corresponding effect actions instead of hiding individual labels in one page component.
- Share summon wording between the effect's linked answer and its plain-text summary so the answer and rank comparison use the same duration when the projection provides one.

## Risks / Trade-offs

The finding is limited to the timer. The page does not promise that death, dismissal or other game events cannot remove an adventurer. Verify the candidate against Eldeth Goldvein and a timed Pet effect before release.
