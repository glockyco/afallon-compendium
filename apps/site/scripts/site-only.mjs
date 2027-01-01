/**
 * The Chromium argument that reaches only the host of the checked site. The pages load logos from compendiums.org, and a
 * check must not wait for them or fail because of them.
 */
export const siteOnly = (origin) => `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE ${new URL(origin).hostname}`;
