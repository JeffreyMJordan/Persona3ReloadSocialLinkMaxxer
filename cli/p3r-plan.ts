// p3r-plan: a save on stdin, the mod's plan.txt on stdout. Warnings and errors go to stderr.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { search, type Options, type Start } from '../src/engine.ts';
import { CHAIN, EPISODES } from '../src/episodes.ts';
import { modPlan } from '../src/modplan.ts';
import {
  SOFTWARE,
  christmasPossible,
  episodeProblem,
  maybeUsedSoftware,
  nextSlot,
  parseReserved,
  plannable,
  romanceProblem,
  startFrom,
} from '../src/request.ts';
import { ROMANCE, ROMANCES } from '../src/romance.ts';
import { ACTIVITIES, RULE } from '../src/rules.ts';
import { SaveError, readSave } from '../src/save.ts';

const USAGE = `Usage: p3r-plan [options] < SaveData001.sav > plan.txt

Reads a Persona 3 Reload save and writes a day-by-day plan for the P3R Today mod.

  --romance NAME      yuko, chihiro, fuuka, yukari, mitsuru, aigis or none
                      (default: whoever the save shows you dating)
  --no-christmas      don't plan a Christmas Eve date
  --episodes NAMES    Linked Episodes to fit in, such as ken,junpei
  --tartarus N        Tartarus nights before each full moon, 1 to 5 (default: 2)
  --no-personas       don't count on matching Personas
  --reserve DATES     afternoons to keep free, such as 5/12,8/18
  --software NAMES    dorm PC software you've already run, if the save doesn't show it:
                      ${ACTIVITIES.filter((a) => a.name.startsWith(SOFTWARE))
                        .map((a) => a.id)
                        .join(', ')}
  --next WHEN         what's still free on the save's date: day, evening or tomorrow
                      (default: from the save)
  --seconds N         search time (default: 4)
  -h, --help          show this help

Exit status: 0 if a plan was written, 1 if the save can't be planned, 2 for a usage mistake.
`;

class UsageError extends Error {}

const warn = (message: string) => process.stderr.write(`p3r-plan: ${message}\n`);

/** Finds an ID by itself or by a character's first name. */
function pick<T extends string>(option: string, text: string, choices: { id: T; name: string }[]): T {
  const t = text.trim().toLowerCase();
  const found = choices.find((c) => c.id.toLowerCase() === t || c.name.toLowerCase().split(' ')[0] === t);
  if (!found)
    throw new UsageError(
      `--${option}: "${text}" isn't one of ${choices.map((c) => c.name.toLowerCase().split(' ')[0]).join(', ')}`,
    );
  return found.id;
}

const list = (text = '') => text.split(/[,\s]+/).filter(Boolean);

function number(option: string, text: string, ok: (n: number) => boolean, want: string): number {
  const n = text.trim() ? Number(text) : NaN;
  if (!ok(n)) throw new UsageError(`--${option} needs ${want}, not "${text}"`);
  return n;
}

function options(args: string[]) {
  try {
    return parseArgs({
      args,
      options: {
        romance: { type: 'string' },
        'no-christmas': { type: 'boolean', default: false },
        episodes: { type: 'string' },
        tartarus: { type: 'string', default: '2' },
        'no-personas': { type: 'boolean', default: false },
        reserve: { type: 'string', default: '' },
        software: { type: 'string' },
        next: { type: 'string' },
        seconds: { type: 'string', default: '4' },
        help: { type: 'boolean', short: 'h', default: false },
      },
    }).values;
  } catch (e) {
    throw new UsageError((e as Error).message);
  }
}

function reservedDates(text: string) {
  try {
    return parseReserved(text);
  } catch (e) {
    throw new UsageError(`--reserve: ${(e as Error).message}`);
  }
}

function main(args: string[]): void {
  const o = options(args);
  if (o.help) {
    process.stdout.write(USAGE);
    return;
  }

  // Check every option before reading, so a typo fails at once.
  const tartarusPerMoon = number('tartarus', o.tartarus, (n) => [1, 2, 3, 4, 5].includes(n), '1 to 5');
  const seconds = number('seconds', o.seconds, (n) => n > 0 && n <= 3600, 'a number of seconds up to 3600');
  const reserved = reservedDates(o.reserve);
  const asked =
    o.romance === undefined || o.romance.toLowerCase() === 'none'
      ? undefined
      : pick(
          'romance',
          o.romance,
          ROMANCES.map(({ id }) => ({ id, name: RULE[id].name })),
        );
  const episodes = [...new Set(list(o.episodes).map((x) => pick('episodes', x, EPISODES)))];
  const programs = ACTIVITIES.filter((a) => a.name.startsWith(SOFTWARE));
  const used = list(o.software).map((x) =>
    pick(
      'software',
      x,
      programs.map(({ id }) => ({ id, name: id })),
    ),
  );
  if (o.next !== undefined && !['day', 'evening', 'tomorrow'].includes(o.next))
    throw new UsageError(`--next: "${o.next}" isn't one of day, evening, tomorrow`);
  if (process.stdin.isTTY) throw new UsageError('no save given. Try: p3r-plan < SaveData001.sav');

  const save = plannable(readSave(new Uint8Array(readFileSync(0))));

  const romance = o.romance === undefined && save.dating.length === 1 ? save.dating[0] : asked;
  const problem = romanceProblem(romance, save);
  if (problem) warn(problem);
  const possible = episodes.filter((id) => {
    const why = episodeProblem(CHAIN[id], save);
    if (why) warn(`leaving out ${CHAIN[id].name}'s Linked Episodes. ${why}`);
    return !why;
  });
  const unsure = maybeUsedSoftware(save);
  if (unsure.length && o.software === undefined)
    warn(
      `the save shows dorm PC use, but not which programs. If you ran any of these, list them with --software: ${unsure.map((a) => a.id).join(', ')}`,
    );

  const opt: Options = {
    tartarusPerMoon,
    personas: !o['no-personas'],
    reserved,
    episodes: possible,
    romance,
    christmas: christmasPossible(romance, save) && !o['no-christmas'],
  };
  const start = startFrom(save, (o.next as Start['next'] | undefined) ?? nextSlot(save), used);
  const { result } = search(start, opt, seconds * 1000);

  if (result.missingEpisodes)
    warn(`no route found with every Linked Episode. This plan misses ${result.missingEpisodes}.`);
  if (romance && result.christmas === false)
    warn(
      `no route found with the Christmas Eve date. It needs rank ${ROMANCE[romance].christmasRank} by then.`,
    );
  if (result.missing) warn(`this plan misses ${result.missing} ranks. Try a longer search with --seconds.`);
  process.stdout.write(modPlan(result));
}

// A reader such as `head` may close the pipe early. That isn't an error worth a stack trace.
process.stdout.on('error', (e: NodeJS.ErrnoException) => {
  if (e.code !== 'EPIPE') warn(e.message);
  process.exitCode = 1;
});

try {
  main(process.argv.slice(2));
} catch (e) {
  if (e instanceof UsageError) {
    warn(`${e.message}\nRun p3r-plan --help for the options.`);
    process.exitCode = 2;
  } else {
    warn(e instanceof SaveError ? e.message : `could not make a plan: ${(e as Error).message}`);
    process.exitCode = 1;
  }
}
