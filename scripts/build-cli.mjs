// Writes dist-cli/p3r-plan, a program that runs without Node installed. It is a copy of the Node
// running this script with the bundled code inside, so it runs on this kind of system only.
import { execFileSync } from 'node:child_process';
import { chmod, copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { inject } from 'postject';

const exe = process.platform === 'win32' ? 'dist-cli/p3r-plan.exe' : 'dist-cli/p3r-plan';
await rm('dist-cli', { recursive: true, force: true });
await mkdir('dist-cli/work', { recursive: true });
await build({
  entryPoints: ['cli/p3r-plan.ts'],
  outfile: 'dist-cli/work/p3r-plan.cjs',
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
});
await writeFile(
  'dist-cli/work/sea.json',
  JSON.stringify({
    main: 'dist-cli/work/p3r-plan.cjs',
    output: 'dist-cli/work/p3r-plan.blob',
    disableExperimentalSEAWarning: true,
  }),
);
execFileSync(process.execPath, ['--experimental-sea-config', 'dist-cli/work/sea.json'], { stdio: 'inherit' });
await copyFile(process.execPath, exe);
await chmod(exe, 0o755);
await inject(exe, 'NODE_SEA_BLOB', await readFile('dist-cli/work/p3r-plan.blob'), {
  sentinelFuse: 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2',
});
await rm('dist-cli/work', { recursive: true });
console.log(`Built ${exe}`);
