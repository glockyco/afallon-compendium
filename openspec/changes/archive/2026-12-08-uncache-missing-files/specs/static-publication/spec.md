## ADDED Requirements

### Requirement: Missing addresses are not cached

A request for an address with no static file SHALL receive the custom 404 page with status 404 and a policy that forbids storing the response, including under folders whose files are cached as immutable. Files that exist SHALL keep their cache policies and SHALL be served without request-time code.

#### Scenario: A browser requests a hashed file that does not exist
- **WHEN** a browser requests a missing file under `/_app/immutable/` or `/data/resources/`
- **THEN** the response has status 404 and `Cache-Control: no-store`
- **AND** a later deployment that adds that file serves it to the same browser

#### Scenario: A visitor requests an unknown page
- **WHEN** a visitor requests an address with no page
- **THEN** the response is the custom 404 page with status 404, noindex and `Cache-Control: no-store`
