## Why

`_headers` gives hashed folders a year-long immutable cache, and Cloudflare applies it to the 404 page too. A browser that once got a 404 for a hashed file keeps it for a year, so it breaks when that name becomes valid after a rollback, a redeploy or version skew between Cloudflare locations.

## What Changes

- Add a Worker that runs only when no static file matches. It answers with the custom 404 page, status 404, `Cache-Control: no-store` and the site's security headers. Existing files are still served without code.
- Replace `not_found_handling = "404-page"` with that Worker, because the setting answers misses before a Worker runs.
- The production smoke test checks that a missing page and a missing hashed script return 404 without a cacheable policy.

## Capabilities

### New Capabilities

### Modified Capabilities

- `static-publication`: missing addresses are not cacheable.

## Impact

`apps/site/wrangler.toml`, a new `apps/site/worker/not-found.ts` with its test, and the smoke test in `apps/site/scripts/deploy-production.ts`. The Worker runs only for missing addresses.
