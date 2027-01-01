// dist/ is the website: plain HTML, CSS and one readable .js file per .ts file.
// With --single it also writes dist-single/, one HTML file that opens without a web server.
import { execFileSync } from 'node:child_process';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
execFileSync('npx', ['tsc', '-p', 'tsconfig.build.json'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
execFileSync('npx', ['prettier', '--log-level', 'warn', '--write', 'dist/js/*.js'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
for (const page of ['index', 'tree', 'calendar']) await cp(`src/${page}.html`, `dist/${page}.html`);
await cp('src/style.css', 'dist/style.css');
console.log('Built dist/');

if (process.argv.includes('--single')) {
  const { build } = await import('esbuild');
  const bundle = async (entry, define) =>
    (
      await build({
        entryPoints: [entry],
        bundle: true,
        write: false,
        format: 'iife',
        target: 'es2022',
        define,
        logOverride: { 'empty-import-meta': 'silent' },
      })
    ).outputFiles[0].text;
  const worker = await bundle('src/worker.ts');
  const views = {
    tree: await readFile('src/tree.html', 'utf8'),
    calendar: await readFile('src/calendar.html', 'utf8'),
  };
  const app = (
    await bundle('src/ui.ts', { WORKER_SOURCE: JSON.stringify(worker), VIEW_PAGES: JSON.stringify(views) })
  ).replaceAll('</script', '<\\/script');
  const css = await readFile('src/style.css', 'utf8');
  let html = await readFile('src/index.html', 'utf8');
  const swap = (tag, text) => {
    if (!tag.test(html)) throw new Error(`src/index.html has no tag matching ${tag}`);
    html = html.replace(tag, () => text);
  };
  swap(/<link\s+rel="stylesheet"[^>]*>/, `<style>\n${css}</style>`);
  swap(/<script\s+type="module"[^>]*><\/script>/, `<script>\n${app}</script>`);
  await mkdir('dist-single', { recursive: true });
  await writeFile('dist-single/p3r-link-planner.html', html);
  console.log('Built dist-single/p3r-link-planner.html');
}
