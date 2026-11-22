## ADDED Requirements

### Requirement: Results need only essential map parts

The map SHALL show results, category counts, the total spot count and spot search once every essential map part is loaded and validated, without waiting for geometry or imagery manifests. The canvas SHALL stay in its loading state until map-data readiness. A geometry or imagery failure after results appear SHALL leave the results usable and show a retryable map-data error in the map area.

#### Scenario: Geometry and imagery are still loading
- **WHEN** every essential map part is validated but declared geometry or an imagery manifest for an initial visible map space is pending
- **THEN** results, category counts and the total spot count show their values
- **AND** the canvas shows its loading state and draws no markers

#### Scenario: Geometry fails after results appear
- **WHEN** results are shown and a declared geometry part fails to load
- **THEN** the results remain usable
- **AND** the map area shows a retryable map-data error instead of a loading state
- **AND** a successful retry makes the map ready without reloading the validated map parts

#### Scenario: Results before the canvas reports a camera
- **WHEN** results are shown before the canvas has reported its camera
- **THEN** results list every matching spot
- **AND** after the map is ready they list the matching spots in view
