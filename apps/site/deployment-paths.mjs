import { join } from "node:path";

export function deploymentPaths(siteDir = process.cwd()) {
  const root = join(siteDir, ".stage", "production");
  return {
    root,
    staticDir: join(root, "static"),
    // The published data has its own folder, because SvelteKit copies the static folder twice.
    dataDir: join(root, "data"),
    outputDir: join(root, "output"),
    reportDir: join(siteDir, ".stage", "publication-review"),
  };
}
