# Spec Delta

## ADDED Requirements

### Requirement: Built shared pages agree with publication review

Before upload, deployment SHALL validate the prerendered home and each registered list page, the staged search index, and the map shell. Rendered entries SHALL match the reported counts for the view that is rendered, including any initial card limit. Illustrated cards SHALL have an image or a visible placeholder. Cards in the same view SHALL NOT repeat a visible title. The search index SHALL retain its reported entries and the map SHALL retain its prerendered shell.

#### Scenario: The build loses a fallback or repeats a visible card
- **WHEN** the prerendered markup omits card artwork without a placeholder, duplicates a card title, or renders a different number of cards from the report
- **THEN** the deployment check fails even if the publication differences were explained

#### Scenario: The uploaded site would be missing a shared surface
- **WHEN** a listed route, the search corpus, or the map shell is missing from the built output
- **THEN** deployment fails before upload
