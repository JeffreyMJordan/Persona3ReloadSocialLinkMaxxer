import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fakeSave } from './fake-save.ts';

const cli = (args: string[], input: Uint8Array = new Uint8Array()) => {
  const r = spawnSync(
    process.execPath,
    ['--no-warnings', '--experimental-strip-types', 'cli/p3r-plan.ts', ...args],
    { input, encoding: 'utf8' },
  );
  return { code: r.status, out: r.stdout, err: r.stderr };
};

test('writes only the plan to stdout, in the format the mod reads', () => {
  const { code, out } = cli(['--seconds', '0.2'], fakeSave({ 7261: 5000 }));
  assert.equal(code, 0);
  assert.match(out, /^@2009-06-09\n/);
  for (const line of out.trimEnd().split('\n')) assert.match(line, /^(@\d{4}-\d\d-\d\d|[TCDEN-] .+)$/);
});
test('failures leave stdout empty and set the exit status', () => {
  const bad = cli([], new Uint8Array(2000));
  assert.deepEqual([bad.code, bad.out], [1, '']);
  assert.match(bad.err, /doesn't look like a Persona 3 Reload save/);
  for (const args of [
    ['--romance', 'junpei'],
    ['--tartarus', '9'],
    ['--reserve', 'x'],
    ['--nope'],
    ['stray'],
  ]) {
    const r = cli(args, fakeSave({ 7261: 5000 }));
    assert.deepEqual([r.code, r.out], [2, ''], args.join(' '));
  }
});
test('takes choices by first name, and leaves out episodes that were missed', () => {
  const { code, out, err } = cli(
    ['--seconds', '1', '--romance', 'Mitsuru', '--episodes', 'ken,junpei', '--reserve', '6/10'],
    // Every link nearly done and top stats, so the date fits in a short search.
    fakeSave({
      ...Object.fromEntries([...Array(22)].map((_, i) => [5304 + i * 2, i === 3 ? 0 : 10])),
      5356: 230,
      5358: 100,
      5360: 80,
      [4 + (50 >>> 5)]: 1 << (50 & 31),
      [422 + 133]: 5,
    }),
  );
  assert.equal(code, 0, err);
  assert.match(out, /D Christmas Eve with Mitsuru/);
  assert.match(out, /Ken Amada, Linked Episode 1/);
  assert.doesNotMatch(out, /Junpei Iori, Linked Episode/);
  assert.match(err, /leaving out Junpei Iori/);
});
