/**
 * The Chromium arguments for a check of the site at `origin`. The pages load logos from compendiums.org, and a check must
 * not wait for them or fail because of them, so only the host of the site resolves. On a Mac the map uses the graphics
 * card. It starts in a second there, and the processor needs up to a minute when other programs are busy.
 */
export const browserArguments = (origin) => [
  `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE ${new URL(origin).hostname}`,
  ...(process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader']),
];
