// Runs one search on a save and writes two pages about what it tried: a tree of every route, and a
// calendar of how often each choice was picked.
//   npm run explore -- SaveData001.sav --romance empress --episodes ken --seconds 4
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { search, type Options } from '../src/engine.ts';
import { CHAIN, EPISODES, type EpisodeId } from '../src/episodes.ts';
import { fillPage, recorder } from '../src/explore.ts';
import { christmasPossible, episodeProblem, nextSlot, plannable, startFrom } from '../src/request.ts';
import { ROMANCES, type RomanceId } from '../src/romance.ts';
import { readSave } from '../src/save.ts';

const OUT = 'dist-explore';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    romance: { type: 'string' },
    episodes: { type: 'string', default: '' },
    seconds: { type: 'string', default: '4' },
  },
});
if (positionals.length !== 1) throw new Error('Give one save file.');
const seconds = Number(values.seconds);
if (!(seconds > 0 && seconds <= 60)) throw new Error('--seconds needs a number up to 60');
const romance = values.romance as RomanceId | undefined;
if (romance && !ROMANCES.some((r) => r.id === romance))
  throw new Error(`--romance needs one of: ${ROMANCES.map((r) => r.id).join(', ')}`);
const asked = values.episodes.split(',').filter(Boolean) as EpisodeId[];
for (const id of asked)
  if (!EPISODES.some((e) => e.id === id))
    throw new Error(`--episodes needs any of: ${EPISODES.map((e) => e.id).join(', ')}`);

const save = plannable(readSave(new Uint8Array(readFileSync(positionals[0]))));
const opt: Options = {
  tartarusPerMoon: 2,
  personas: true,
  reserved: [],
  episodes: asked.filter((id) => !episodeProblem(CHAIN[id], save)),
  romance,
  christmas: christmasPossible(romance, save),
};

const seen = recorder();
const { result, tried } = search(
  startFrom(save, nextSlot(save), []),
  opt,
  seconds * 1000,
  1,
  undefined,
  seen.add,
);
const views = seen.finish(result);

mkdirSync(OUT, { recursive: true });
for (const name of ['tree', 'calendar'] as const) {
  const page = readFileSync(new URL(`../src/${name}.html`, import.meta.url), 'utf8');
  writeFileSync(`${OUT}/${name}.html`, fillPage(page, views[name]));
}
console.log(
  `Wrote ${OUT}/tree.html and ${OUT}/calendar.html: ${tried} attempts, ${views.tree.found} different routes`,
);
