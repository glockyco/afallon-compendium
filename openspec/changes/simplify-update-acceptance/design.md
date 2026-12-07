# Design

## Context

The accepted descriptor points at a publish run and the retained selection that it replaced. A publish run's root output records the store identities for all resources and imagery, while the static graph supplies their destination paths.

## Goals / Non-Goals

Reuse publication and parity verification for the accepted selection. Keep the report, selection and stage rollback behavior. Do not change document generation or publish the site as a side effect of acceptance.

## Decisions

- Register both descriptor versions with one shared field definition. The root comes from the v2 descriptor. The explicit root bootstraps earlier descriptors without rewriting them.
- Reconstruct the path-to-object mapping from the static resource edges and the publish output's identity references, then use the publication materializer. This avoids depending on a scratch candidate directory and keeps the selected pointer unchanged until the directory is ready.
- Resolve deployment parity from the retained rollback selection instead of relying on an operator path or an environment variable. Check that the current selection matches acceptance before staging modifies the site.
- Read the accepted presentation through its publish run. Reuse the publication provider analysis for the catalog warnings. Keep missing seed and graph validation checks in publication, where the candidate's reviewed presentation is authoritative.

## Risks / Trade-offs

A mismatched or damaged publication cannot safely be promoted. Surface its integrity failure rather than falling back to an arbitrary local directory.

## Migration Plan

On the first acceptance with a v1 prior descriptor, pass the accepted root. Later acceptances and deployments read it from the v2 descriptor. The retained v1 descriptor needs no migration for clean.
