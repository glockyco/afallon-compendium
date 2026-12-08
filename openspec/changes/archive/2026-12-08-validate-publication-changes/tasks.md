# Tasks

## 1. Publication comparison

- [x] 1.1 Compute deterministic publication and home summaries, write both reports, and validate exact reviewed allowances.
- [x] 1.2 Gate stage replacement and acceptance. Retain the reviewed evidence and pass it to deploy from the accepted descriptor.

## 2. Built output and release procedure

- [x] 2.1 Check the shared pages and search index after prerendering and before upload.
- [x] 2.2 Document how to review changes, accept them, and deploy the reviewed publication.

## 3. Verification

- [x] 3.1 Cover the growth regression, exact allowances, acceptance handoff, and broken prerendered output with fixtures.
- [x] 3.2 Replay the retained 0.16.7 pair and save the rejected report in the release research folder. Run focused checks and strict OpenSpec validation.
  - Evidence: `local/research-0-16-7/release-diff/publication-diff.md` rejects `e26a3234` to `ef039ed1` on 10 unexplained differences. Places grows from 32 to 115 pages and the home grid grows from 17 to 72 cards, 55 without artwork. Three zone titles differ from existing places by the generated qualifier.
  - Evidence: Verified-update staging rejected the same pair before creating a private stage. The retained prerendered pages also expose the repeated "Abandoned Quarry" title and blank artwork frames for "Aradia's Camp" and "Blackmire Citadel".
