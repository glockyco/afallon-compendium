import { renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { deploymentPaths } from './deployment-paths.mjs';

const production = process.env.SITE_STAGE === 'production';
const stage = deploymentPaths(import.meta.dirname);

// The adapter would copy the client build with all published data to the output. Moving it takes no time, and nothing
// reads the client build after the adapter.
/** @type {() => import('@sveltejs/kit').Adapter} */
function movingAdapter() {
  const site = adapter({ strict: true, pages: stage.outputDir, assets: stage.outputDir });
  return {
    ...site,
    adapt: (builder) => site.adapt({
      ...builder,
      writeClient(target) {
        renameSync(builder.getClientDirectory(), target);
        rmSync(join(target, '.vite'), { recursive: true });
        return [];
      },
    }),
  };
}

export default {
  preprocess: vitePreprocess(),
  kit: {
    // The type check (`.svelte-kit-check`), builds and previews (`.svelte-kit-build`), and tests that start Vite
    // (`.svelte-kit-test`) generate their files in folders of their own. None of them therefore rewrites the generated
    // modules and pages that a running dev server serves from `.svelte-kit`.
    outDir: process.env.SVELTE_KIT_OUT_DIR ?? '.svelte-kit',
    adapter: production ? movingAdapter() : adapter({ strict: true }),
    ...(production ? { files: { assets: stage.staticDir } } : {}),
    // An open page notices a new version and loads the next page in full (routes/+layout.svelte).
    version: { pollInterval: 300_000 },
    paths: { base: process.env.BASE_PATH ?? '', relative: false },
  },
};
