# Proposal

## Why

Publication parity caught unexplained losses but let the 0.16.7 Places by Level grid grow from 17 cards to 72. Release review needs to see what the candidate adds or changes before selection and verify that the built shared pages agree with it.

## What Changes

- Compare the candidate and accepted publications at staging, report reader-facing counts and differences in JSON and Markdown, and stop on differences that no reviewed allow file explains.
- Require acceptance to pass the same staging gate and retain the accepted review so deployment can repeat it.
- Check the prerendered home, list pages, search data, and map shell before uploading. Keep structural rendering failures separate from allowed data changes.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `game-update-workflow`: Require release difference review for staging and acceptance and reuse the accepted evidence during deployment.
- `static-publication`: Check the shared pages and search index in the built output before deployment.

## Impact

Affects publication staging, `accept-update`, deployment checks, accepted-build evidence retention, and the game-update procedure. No game data or reader-facing wording changes.
