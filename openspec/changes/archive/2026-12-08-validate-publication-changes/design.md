# Design

## Context

Staging verifies the selected graph before parity and only then replaces the staged site. Acceptance invokes the same stage in its rollback transaction. Deployment stages the accepted selection again against its rollback publication before building.

## Goals / Non-Goals

- Record what changed even when the candidate cannot be staged.
- Check the small set of shared pages rather than taking screenshots or rereading every rendered detail page.
- Do not let an explanation bypass existing parity or turn a broken card into an allowed data change.

## Decisions

- Use the verified search documents and list parts for page and row identities. Count actual standalone routes, not every source key grouped onto a page. Report missing art and level on new entries and previously complete entries. Report exact visible-name collisions and distinguish the publisher's generated zone qualifier from a distinct authored name.
- Apply the current home selection to both datasets during staging so the comparison isolates publication changes. Replay the former selection for the historical release audit only. Compare full home sections in the report and initial visible cards in the built HTML.
- Require allow entries naming an exact change and its digest, plus a reason. Bind the file to both publication hashes and reject unmatched entries. Retain the file as a verified store object on acceptance and have deploy reload it by identity.
- Keep reports out of web output. Parse HTML through the parser already used by the deployment checks. Compare rendered sections against the candidate counts and distinguish illustrated cards from deliberately text-only guides and table rows.

## Risks / Trade-offs

- Candidate data and rendered markup are checked separately. A markup check can fail even when the data gate has no unexplained changes.
- The historical audit must replay the earlier home rule rather than treating the corrected route as evidence of what production rendered before this change.
