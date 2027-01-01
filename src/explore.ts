// Records every route a search tries, and turns them into data for the tree and calendar views.
// Shared by the page and the command line.
import { describe } from './describe.ts';
import { hasExtras, type Action, type Result } from './engine.ts';
import { CHAIN } from './episodes.ts';
import { LINKS, RULE } from './rules.ts';

/** The calendar's slider has this many equal steps. */
const STEPS = 40;
/** Drawing many more routes than this makes the tree slow to move around. */
const MOST_ROUTES = 3000;

interface Choice {
  name: string;
  group: string;
}
/** One distinct route. Different weights often play out the same way, so it may have several attempts. */
interface Route {
  /** One character per slot: the choice's number plus 256. */
  picks: string;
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
/** The stretch of slots that some routes share. It ends where they differ. */
interface Branch {
  parent: number;
  from: number;
  picks: string;
  tries: number;
  /** How many of those attempts are full routes. */
  full: number;
  /** The best-scoring route through here. */
  best: number;
  leaf: boolean;
}
export interface TreeData {
  dates: string[];
  choices: Choice[];
  /** Attempts and distinct routes in the whole search. The tree may show fewer. */
  attempts: number;
  found: number;
  plan: number;
  routes: Omit<Route, 'picks'>[];
  branches: Branch[];
}
export interface CalendarData {
  dates: string[];
  choices: Choice[];
  plan: number[];
  /** counts[step][slot] is a flat list: choice, times picked, choice, times picked... */
  counts: number[][][];
  sizes: number[];
  scores: number[];
  accepted: number[];
}
export interface Views {
  tree: TreeData;
  calendar: CalendarData;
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

/** A name without ranks or episode numbers, so "Maya" is one choice however far along she is. */
const plain = (a: Action | undefined) =>
  a?.kind === 'rank'
    ? RULE[a.link].name
    : a?.kind === 'episode'
      ? `${CHAIN[a.who].name}'s Linked Episode`
      : describe(a).title;

/** Tells choices apart as their names do, but quicker. This runs for every slot of every attempt. */
function key(a: Action | undefined): string {
  switch (a?.kind) {
    case 'rank':
      return a.link + a.to;
    case 'boost':
      return a.where + a.link;
    case 'activity':
      return a.id;
    case 'episode':
      return a.who + a.number;
    case 'story':
      return a.text;
    default:
      return a?.kind ?? '';
  }
}

export function recorder(mostRoutes = MOST_ROUTES) {
  const choices: (Choice & { plain: string })[] = [];
  const ids = new Map<string, number>();
  const routes = new Map<string, Route & { id: number }>();
  const attempts: { route: number; score: number; accepted: boolean }[] = [];

  const id = (a: Action | undefined) => {
    const k = key(a);
    let n = ids.get(k);
    if (n === undefined) {
      n = choices.push({ name: describe(a).title, group: group(a), plain: plain(a) }) + 255;
      ids.set(k, n);
    }
    return n;
  };
  function route(r: Result) {
    let picks = '';
    for (const d of r.days) picks += String.fromCharCode(id(d.day), id(d.evening));
    let found = routes.get(picks);
    if (!found) {
      found = {
        id: routes.size,
        picks,
        tries: 0,
        score: Math.round(r.score * 10) / 10,
        short: LINKS.filter((l) => r.ranks[l.id] < 10).map((l) => [l.name, r.ranks[l.id]]),
        episodes: r.missingEpisodes,
        christmas: r.christmas,
        full: !r.missing && hasExtras(r),
        done: r.missing ? undefined : Object.values(r.finished).sort().at(-1),
      };
      routes.set(picks, found);
    }
    return found;
  }

  return {
    add(r: Result, accepted: boolean) {
      const to = route(r);
      to.tries++;
      attempts.push({ route: to.id, score: to.score, accepted });
    },
    /** Call once, with the search's final plan. */
    finish(result: Result): Views {
      // The starting weights aren't an attempt, so the plan may be new here if they were never beaten.
      const plan = route(result);
      const all = [...routes.values()];
      const dates = result.days.map((d) => d.date);
      return {
        tree: tree(all, plan, dates, choices, attempts.length, mostRoutes),
        calendar: calendar(all, plan, dates, choices, attempts),
      };
    },
  };
}

function tree(
  found: Route[],
  plan: Route,
  dates: string[],
  choices: Choice[],
  attempts: number,
  most: number,
): TreeData {
  // Too many to draw: take them evenly from the whole search, always keeping the plan.
  const every = Math.max(1, found.length / most);
  const all = every === 1 ? found : found.filter((r, i) => r === plan || i % every < 1);
  const branches: Branch[] = [];
  const sum = (list: number[]) => list.reduce((n, i) => n + all[i].tries, 0);
  const grow = (through: number[], parent: number, from: number): void => {
    const first = all[through[0]].picks;
    let to = from;
    while (to < first.length && through.every((i) => all[i].picks[to] === first[to])) to++;
    const leaf = to === first.length;
    const me =
      branches.push({
        parent,
        from,
        picks: first.slice(from, to),
        tries: sum(through),
        full: sum(through.filter((i) => all[i].full)),
        best: through.reduce((a, b) => (all[b].score > all[a].score ? b : a)),
        leaf,
      }) - 1;
    if (leaf) return;
    const forks = new Map<string, number[]>();
    for (const i of through) {
      const c = all[i].picks[to];
      if (!forks.has(c)) forks.set(c, []);
      forks.get(c)!.push(i);
    }
    for (const part of forks.values()) grow(part, me, to);
  };
  grow([...all.keys()], -1, 0);
  return {
    dates,
    choices: choices.map(({ name, group }) => ({ name, group })),
    attempts,
    found: found.length,
    plan: all.indexOf(plan),
    routes: all.map(({ tries, score, short, episodes, christmas, full, done }) => ({
      tries,
      score,
      short,
      episodes,
      christmas,
      full,
      done,
    })),
    branches,
  };
}

function calendar(
  all: Route[],
  plan: Route,
  dates: string[],
  named: (Choice & { plain: string })[],
  attempts: { route: number; score: number; accepted: boolean }[],
): CalendarData {
  const choices: Choice[] = [];
  const ids = new Map<string, number>();
  const plainId = named.map(({ plain, group }) => {
    if (!ids.has(plain)) ids.set(plain, choices.push({ name: plain, group }) - 1);
    return ids.get(plain)!;
  });
  const at = (r: Route, slot: number) => plainId[r.picks.charCodeAt(slot) - 256];
  const slots = dates.map((_, i) => [i * 2, i * 2 + 1]).flat();
  const counts: number[][][] = [];
  const sizes: number[] = [];
  const steps = Math.min(STEPS, Math.max(1, attempts.length));
  for (let step = 0; step < steps; step++) {
    const part = attempts.slice(
      Math.floor((step * attempts.length) / steps),
      Math.floor(((step + 1) * attempts.length) / steps),
    );
    sizes.push(part.length);
    counts.push(
      slots.map((slot) => {
        const n = new Map<number, number>();
        for (const a of part) {
          const c = at(all[a.route], slot);
          n.set(c, (n.get(c) ?? 0) + 1);
        }
        return [...n].flat();
      }),
    );
  }
  return {
    dates,
    choices,
    plan: slots.map((slot) => at(plan, slot)),
    counts,
    sizes,
    scores: attempts.map((a) => a.score),
    accepted: attempts.map((a) => +a.accepted),
  };
}

/** Puts a view's data into its page, tree.html or calendar.html, which then works as a file of its own. */
export function fillPage(page: string, data: TreeData | CalendarData): string {
  const [before, after, extra] = page.split('/*DATA*/ null');
  if (after === undefined || extra !== undefined)
    throw new Error('That page has no single place for its data.');
  return before + JSON.stringify(data).replaceAll('<', '\\u003c') + after;
}
