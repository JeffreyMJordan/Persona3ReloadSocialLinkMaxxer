// Runs one search on a save and writes two pages about what it tried: a tree of every route, and a
// calendar of how often each choice was picked.
//   npm run explore -- SaveData001.sav --romance empress --episodes ken --seconds 4
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { describe } from '../src/describe.ts';
import { hasExtras, search, type Action, type Options, type Result } from '../src/engine.ts';
import { CHAIN, EPISODES, type EpisodeId } from '../src/episodes.ts';
import { christmasPossible, episodeProblem, nextSlot, plannable, startFrom } from '../src/request.ts';
import { ROMANCES, type RomanceId } from '../src/romance.ts';
import { LINKS, RULE } from '../src/rules.ts';
import { readSave } from '../src/save.ts';

/** The search is cut into this many equal steps for the slider. */
const STEPS = 40;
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

interface Choice {
  name: string;
  group: string;
}
const group = (a: Action | undefined) =>
  a?.kind === 'rank' || a?.kind === 'boost'
    ? 'link'
    : a?.kind === 'activity'
      ? 'stat'
      : a?.kind === 'episode' || a?.kind === 'date'
        ? 'episode'
        : a?.kind === 'tartarus'
          ? 'tartarus'
          : 'none';

/** Numbers each differently named choice in the order it turns up. */
function numbered(name: (a: Action | undefined) => string) {
  const choices: Choice[] = [];
  const ids = new Map<string, number>();
  const id = (a: Action | undefined) => {
    const n = name(a);
    if (!ids.has(n)) ids.set(n, choices.push({ name: n, group: group(a) }) - 1);
    return ids.get(n)!;
  };
  return { choices, picks: (r: Result) => r.days.flatMap((d) => [id(d.day), id(d.evening)]) };
}

// The calendar leaves out ranks and episode numbers, so "Maya" is one choice however far along she is.
const { choices, picks } = numbered((a) =>
  a?.kind === 'rank'
    ? RULE[a.link].name
    : a?.kind === 'episode'
      ? `${CHAIN[a.who].name}'s Linked Episode`
      : describe(a).title,
);
const named = numbered((a) => describe(a).title);

/** One distinct route. Different weights often play out the same way, so it may have several attempts. */
interface Route {
  picks: number[];
  tries: number;
  score: number;
  /** Links that end short of rank 10, with the rank they reach. */
  short: [string, number][];
  episodes: number;
  christmas?: boolean;
  /** Maxes every link and has every episode and date asked for. */
  full: boolean;
  /** When the last link reached rank 10, if they all did in this plan. */
  done?: string;
}
const routes = new Map<string, Route>();
function addRoute(r: Result, tries: number): Route {
  const p = named.picks(r);
  const key = p.join();
  let route = routes.get(key);
  if (!route) {
    route = {
      picks: p,
      tries: 0,
      score: Math.round(r.score * 10) / 10,
      short: LINKS.filter((l) => r.ranks[l.id] < 10).map((l) => [l.name, r.ranks[l.id]]),
      episodes: r.missingEpisodes,
      christmas: r.christmas,
      full: !r.missing && hasExtras(r),
      done: r.missing ? undefined : Object.values(r.finished).sort().at(-1),
    };
    routes.set(key, route);
  }
  route.tries += tries;
  return route;
}

const attempts: { picks: number[]; score: number; accepted: boolean }[] = [];
const { result } = search(
  startFrom(save, nextSlot(save), []),
  opt,
  seconds * 1000,
  1,
  undefined,
  (r, accepted) => {
    attempts.push({ picks: picks(r), score: r.score, accepted });
    addRoute(r, 1);
  },
);

const plan = picks(result);
// counts[step][slot] is a flat list: choice, times picked, choice, times picked...
const counts: number[][][] = [];
const sizes: number[] = [];
for (let step = 0; step < STEPS; step++) {
  const from = Math.floor((step * attempts.length) / STEPS);
  const part = attempts.slice(from, Math.floor(((step + 1) * attempts.length) / STEPS));
  sizes.push(part.length);
  counts.push(
    plan.map((_, slot) => {
      const n = new Map<number, number>();
      for (const a of part) n.set(a.picks[slot], (n.get(a.picks[slot]) ?? 0) + 1);
      return [...n].flat();
    }),
  );
}

const data = {
  dates: result.days.map((d) => d.date),
  choices,
  plan,
  counts,
  sizes,
  scores: attempts.map((a) => Math.round(a.score * 10) / 10),
  accepted: attempts.map((a) => +a.accepted),
};

// The tree. Each branch is the stretch of slots its routes share, and it ends where they differ.
interface Branch {
  parent: number;
  from: number;
  /** One character per slot: the choice's number plus 256. */
  picks: string;
  tries: number;
  /** How many of those attempts are full routes. */
  full: number;
  /** The best-scoring route through here. */
  best: number;
  leaf: boolean;
}
// The starting weights aren't an attempt, so the plan is added in case they were never beaten.
const planRoute = addRoute(result, 0);
const all = [...routes.values()];
const branches: Branch[] = [];
function grow(through: number[], parent: number, from: number): void {
  const first = all[through[0]].picks;
  let to = from;
  while (to < first.length && through.every((i) => all[i].picks[to] === first[to])) to++;
  const sum = (list: number[]) => list.reduce((n, i) => n + all[i].tries, 0);
  const me =
    branches.push({
      parent,
      from,
      picks: String.fromCharCode(...first.slice(from, to).map((c) => c + 256)),
      tries: sum(through),
      full: sum(through.filter((i) => all[i].full)),
      best: through.reduce((a, b) => (all[b].score > all[a].score ? b : a)),
      leaf: to === first.length,
    }) - 1;
  if (to === first.length) return;
  const forks = new Map<number, number[]>();
  for (const i of through) {
    const c = all[i].picks[to];
    if (!forks.has(c)) forks.set(c, []);
    forks.get(c)!.push(i);
  }
  for (const part of forks.values()) grow(part, me, to);
}
grow([...all.keys()], -1, 0);

const tree = {
  dates: data.dates,
  choices: named.choices,
  attempts: attempts.length,
  plan: all.indexOf(planRoute),
  routes: all.map(({ picks: _, ...r }) => r),
  branches,
};

mkdirSync(OUT, { recursive: true });
for (const [name, json] of [
  ['explore', data],
  ['tree', tree],
] as const) {
  const page = readFileSync(new URL(`./${name}.html`, import.meta.url), 'utf8');
  const text = JSON.stringify(json).replaceAll('<', '\\u003c');
  writeFileSync(
    `${OUT}/${name}.html`,
    page.replace('/*DATA*/ null', () => text),
  );
}
const full = all.filter((r) => r.full).length;
console.log(
  `Wrote ${OUT}/tree.html and ${OUT}/explore.html: ${attempts.length} attempts, ${all.length} different routes, ${full} fit everything`,
);
