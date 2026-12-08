## 1. Worker

- [x] 1.1 Add the miss-only Worker that serves the 404 page with status 404, `Cache-Control: no-store` and the security headers of `_headers`, with a unit test.
- [x] 1.2 Configure `wrangler.toml` to run the Worker for misses in place of `not_found_handling`, and verify locally with `wrangler dev` that existing files keep their headers and misses get the Worker response.

## 2. Deployment

- [x] 2.1 Extend the production smoke test to require 404 with `no-store` for a missing page and a missing hashed script, then deploy and verify production.
