// Serves the built site and runs every browser check against it, one after the other.
// usage: bun run verify:site CHROMIUM [CHECK...], for example: bun run verify:site /path/to/chromium navigation reference
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { deploymentPaths } from '../deployment-paths.mjs';

const [chromium, ...chosen] = Bun.argv.slice(2);
if (!chromium) throw new Error('usage: verify-site CHROMIUM [CHECK...]');
// verify-fixtures mounts components without a build, and CI runs it.
const available = readdirSync(import.meta.dirname).flatMap((name) => /^verify-(.+)\.mjs$/.exec(name)?.[1] ?? []).filter((name) => name !== 'fixtures').sort();
const unknown = chosen.filter((name) => !available.includes(name));
if (unknown.length) throw new Error(`Unknown check ${unknown.join(', ')}. Available: ${available.join(', ')}.`);

// The checks block this process, so the server runs in its own.
const server = Bun.spawn(['bun', resolve(import.meta.dirname, 'preview-production.ts'), deploymentPaths(resolve(import.meta.dirname, '..')).outputDir, '0'], { stdout: 'pipe', stderr: 'inherit' });
const failed: string[] = [];
try {
  let text = '', origin: string | undefined;
  for await (const chunk of server.stdout) {
    text += new TextDecoder().decode(chunk);
    origin = /http:\/\/[\d.]+:\d+/.exec(text)?.[0];
    if (origin) break;
  }
  if (!origin) throw new Error('The preview server did not start. Build the site first.');
  for (const name of chosen.length ? chosen : available) {
    const started = Date.now();
    const result = spawnSync('node', [resolve(import.meta.dirname, `verify-${name}.mjs`), origin, chromium], { stdio: ['ignore', 'inherit', 'inherit'] });
    if (result.status !== 0) failed.push(name);
    process.stdout.write(`${name}: ${result.status === 0 ? 'passed' : 'FAILED'} in ${Math.round((Date.now() - started) / 1000)} s\n`);
  }
} finally { server.kill(); }
if (failed.length) throw new Error(`Failed: ${failed.join(', ')}.`);
