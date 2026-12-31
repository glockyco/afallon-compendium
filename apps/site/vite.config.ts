import { sveltekit } from '@sveltejs/kit/vite';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { defineConfig, searchForWorkspaceRoot, type Plugin } from 'vite';
import { deploymentPaths } from './deployment-paths.mjs';

// The contract modules register their schemas in one registry when they first run. A hot update would run a changed
// contract module again against the registry that already holds its schema identities. A contract change therefore
// discards every server module, so the registry and its schemas load again together.
function reloadContracts(): Plugin {
  return {
    name: 'afallon-reload-contracts',
    hotUpdate({ file }) {
      if (!file.includes('/packages/contracts/src/')) return;
      this.environment.moduleGraph.invalidateAll();
      if (this.environment.name === 'client') this.environment.hot.send({ type: 'full-reload' });
      return [];
    },
  };
}

// The published data goes into the client build before SvelteKit renders the pages, because rendering fails on a link to
// a file that the client build lacks. Vite runs in Node, which copies the 12,000 files one by one in about 9 seconds. Bun
// clones the folder in one call on macOS.
function publishedData(): Plugin {
  return {
    name: 'afallon-published-data',
    apply: () => process.env.SITE_STAGE === 'production',
    writeBundle({ dir }) {
      if (this.environment.name !== 'client' || !dir) return;
      execFileSync('bun', ['-e', 'require("node:fs").cpSync(process.argv[1], process.argv[2], { recursive: true })', deploymentPaths(import.meta.dirname).dataDir, join(dir, 'data')], { stdio: 'inherit' });
    },
  };
}

export default defineConfig({
  plugins: [reloadContracts(), publishedData(), sveltekit()],
  server: {
    fs: { allow: [searchForWorkspaceRoot(process.cwd())] },
    // The dev server serves only the staged data under `.stage/production/data`. A production build writes thousands
    // of pages to `.stage/production/output` and to its own SvelteKit folder, accepting an update keeps a rollback copy
    // beside the stage, and the type check and tests write their own generated files. Watching those folders only
    // floods the server with page reloads.
    watch: {
      ignored: ['**/.stage/production/output/**', '**/.stage/production.rollback-*/**', '**/.svelte-kit-check/**', '**/.svelte-kit-build/**', '**/.svelte-kit-test/**'],
    },
  },
});
