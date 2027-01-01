// Plays the calendar forward. The same legality checks drive the search and the final plan.
//
// Reading order: `run` plays one whole route, day by day. `search` calls it thousands of times with
// different priorities and keeps the best. Short names used throughout:
//   s = current game state, d = the day being played, i = that day's index, w = priority weights.
import { canCarry, MOON_LEVELS } from './arcana.ts';
import { CLASS_ANSWERS, LINK_ANSWERS } from './answers.ts';
import { CHAIN, EPISODES, episodeOpen, type EpisodeId } from './episodes.ts';
import { CHRISTMAS_EVE, ROMANCE, romanceScene, type RomanceId } from './romance.ts';
import {
  ACTIVITIES,
  DAYS,
  EXAM_RESULTS,
  FULL_MOONS,
  LINKS,
  MEDICINE,
  RULE,
  STATS,
  STAT_TIERS,
  answerPoints,
  isDayOff,
  pointsNeeded,
  tier,
  type Activity,
  type Day,
  type LinkId,
  type Stat,
} from './rules.ts';

export interface Start {
  date: string;
  /** What is still free on the save's own date. */
  next: 'day' | 'evening' | 'tomorrow';
  yen: number;
  level: number; // the player's own level, which limits what can be fused
  held?: LinkId[]; // arcana of the Personas already in stock
  stats: Record<Stat, number>;
  links: Partial<Record<LinkId, { rank: number; points: number }>>;
  setups?: Partial<Record<LinkId, number>>; // introduction steps already done
  done?: string[]; // one-time or prerequisite activities already done
  examBonus?: 1 | 1.21 | 1.51;
  episodes?: Partial<Record<EpisodeId, number>>; // Linked Episodes already seen
}
export interface Options {
  tartarusPerMoon: number;
  personas: boolean; // the player will carry matching Personas when asked, once their level allows it
  reserved?: string[]; // daytime dates to leave free
  episodes?: EpisodeId[]; // Linked Episode chains to fit in
  romance?: RomanceId; // everyone else stays a friend
  christmas?: boolean; // spend Christmas Eve with them, which fills the whole day
}

export interface Answer {
  option: number; // counted from the top
  text: string;
  points?: number;
  why?: string;
}

export type Action =
  | { kind: 'rank'; link: LinkId; to: number; persona: boolean; answers?: Answer[][] }
  | { kind: 'boost'; link: LinkId; persona: boolean; where: 'shrine' | 'club' }
  | { kind: 'activity'; id: string; yen: number }
  | { kind: 'episode'; who: EpisodeId; number: number; effect: string; note?: string }
  | { kind: 'date'; link: RomanceId }
  | { kind: 'tartarus' }
  | { kind: 'free' }
  | { kind: 'reserved' }
  | { kind: 'story'; text: string };

export interface PlanDay {
  date: string;
  auto: string[];
  /** The day's teacher question or exam. */
  classAnswer?: Answer;
  setups: { link: LinkId; text: string; when: 'day' | 'evening' }[];
  /** Linked Episodes that don't use up a time slot. */
  freeEpisodes?: { who: EpisodeId; number: number; effect: string; note?: string }[];
  day?: Action;
  evening?: Action;
  /** Player level this plan counts on for the day. */
  level: number;
  stats: Record<Stat, number>;
}
export interface Result {
  days: PlanDay[];
  ranks: Record<string, number>;
  finished: Record<string, string>;
  missing: number;
  /** Episodes seen by the end, for the chains that were asked for. */
  episodes: Partial<Record<EpisodeId, number>>;
  missingEpisodes: number;
  /** Whether the Christmas Eve date happens. Left out when it wasn't asked for or isn't possible. */
  christmas?: boolean;
  spareDays: number;
  yen: number;
  stats: Record<Stat, number>;
  score: number;
}

export interface State {
  rank: Record<string, number>;
  points: Record<string, number>;
  stats: Record<Stat, number>;
  setups: Record<string, number>;
  done: Set<string>;
  exam: number;
  /** Has come top of the class at least once, which Mitsuru asks for. */
  topped: boolean;
  romance?: RomanceId;
}

export type Weights = Record<string, number>;

const ACT = Object.fromEntries(ACTIVITIES.map((a) => [a.id, a])) as Record<string, Activity>;
const SETUP_YEN: Partial<Record<LinkId, number[]>> = { devil: [20000, 10000, 10000] };

export function initial(start: Start, romance?: RomanceId): State {
  const s: State = {
    rank: {},
    points: {},
    stats: { ...start.stats },
    setups: {},
    done: new Set(start.done),
    exam: start.examBonus ?? 1,
    topped: start.examBonus === 1.51 || (start.links.empress?.rank ?? 0) > 0,
    romance,
  };
  for (const l of LINKS) {
    const have = start.links[l.id];
    s.rank[l.id] = have?.rank ?? 0;
    s.points[l.id] = have?.points ?? 0;
    const steps = l.setup?.steps.length ?? 0;
    s.setups[l.id] = s.rank[l.id] > 0 ? steps : Math.min(steps, start.setups?.[l.id] ?? 0);
  }
  return s;
}

export const multiplier = (s: State, id: LinkId) =>
  (tier('charm', s.stats.charm) === 6 ? 1.51 : 1) * (RULE[id].examBonus ? s.exam : 1);
const setupDone = (s: State, id: LinkId) => s.setups[id] >= (RULE[id].setup?.steps.length ?? 0);
const met = (s: State, stat?: [Stat, number], link?: [LinkId, number]) =>
  (!stat || tier(stat[0], s.stats[stat[0]]) >= stat[1]) && (!link || s.rank[link[0]] >= link[1]);

/** `sameDay` lists introductions completed today, which usually open the link tomorrow. */
export function canRank(s: State, d: Day, id: LinkId, sameDay?: Set<LinkId>): boolean {
  const l = RULE[id];
  if (!d.open.has(id) || s.rank[id] >= 10 || !setupDone(s, id)) return false;
  if (sameDay?.has(id) && l.slot === 'day' && id !== 'moon') return false;
  if (!met(s, l.stat, l.link)) return false;
  if (id === 'empress' && !s.topped) return false;
  // Nozomi can only be started on a school day.
  if (id === 'moon' && s.rank.moon === 0 && isDayOff(d)) return false;
  return s.points[id] >= pointsNeeded(id, s.rank[id]);
}
export const canBoost = (s: State, id: LinkId) =>
  s.rank[id] > 0 && s.rank[id] < 10 && s.points[id] < pointsNeeded(id, s.rank[id]);

export function canDo(s: State, d: Day, a: Activity, evening: boolean, yen: number): boolean {
  if (evening ? d.eveningBlocked : !!d.dayBlocked || a.eveningOnly) return false;
  if (a.weekdays && !a.weekdays.includes(d.weekday)) return false;
  if (a.dates && !a.dates.includes(d.date)) return false;
  if ((a.from && d.date < a.from) || (a.once && s.done.has(a.id)) || (a.after && !s.done.has(a.after)))
    return false;
  return a.yen <= yen && met(s, a.stat);
}

/** Marks an activity as done, if doing it now counts toward what it unlocks. */
function finish(s: State, d: Day, a: Activity, evening: boolean) {
  if (!a.regularOn || (evening && a.regularOn.includes(d.weekday))) s.done.add(a.id);
}

/** Whether a matching Persona would earn points that matter on this visit. */
const wantsPersona = (s: State, id: LinkId) => {
  const m = multiplier(s, id);
  if (s.points[id] < pointsNeeded(id, s.rank[id]))
    return Math.floor(10 * m) < pointsNeeded(id, s.rank[id]) - s.points[id];
  const from = s.rank[id];
  return from > 0 && from < 9 && answerPoints(id, from, m, s.romance === id) < pointsNeeded(id, from + 1);
};

export function rankUp(s: State, id: LinkId, personas: boolean): boolean {
  const from = s.rank[id];
  const m = multiplier(s, id);
  const romance = s.romance === id;
  const plain = answerPoints(id, from, m, romance);
  const boosted = answerPoints(id, from, m * 1.51, romance);
  const persona = personas && wantsPersona(s, id) && boosted > plain;
  s.points[id] = persona ? boosted : plain;
  s.rank[id] = from + 1;
  return persona;
}
export function boost(s: State, id: LinkId, personas: boolean): boolean {
  const m = multiplier(s, id);
  const persona = personas && wantsPersona(s, id);
  s.points[id] += Math.floor(10 * m * (persona ? 1.51 : 1));
  return persona;
}
const gain = (s: State, g: Partial<Record<Stat, number>>) => {
  for (const k of STATS) s.stats[k] += g[k] ?? 0;
};

// ---- Look-ahead tables ----------------------------------------------------

const N = DAYS.length;
export const INDEX = Object.fromEntries(DAYS.map((d, i) => [d.date, i])) as Record<string, number>;
/** openLeft[link][i] = days from i to the end on which the link can be seen. */
const openLeft: Record<string, number[]> = {};
for (const l of LINKS) {
  const a = (openLeft[l.id] = new Array(N + 1).fill(0));
  for (let i = N - 1; i >= 0; i--) a[i] = a[i + 1] + (DAYS[i].open.has(l.id) ? 1 : 0);
}
const CHRISTMAS = INDEX[CHRISTMAS_EVE];
const nextMoon = DAYS.map((d) => FULL_MOONS.findIndex((m) => m >= d.date));
const tartarusLeft = DAYS.map((_, i) => {
  let n = 0;
  for (let j = i; j < N && nextMoon[j] === nextMoon[i]; j++) n += DAYS[j].tartarus ? 1 : 0;
  return n;
});

/** episodeLeft[who][n][i] = days from i on which episode n could still be seen. */
const episodeLeft = Object.fromEntries(
  EPISODES.map((c) => [
    c.id,
    c.episodes.map((e) => {
      const a = new Array(N + 1).fill(0);
      for (let i = N - 1; i >= 0; i--) {
        const d = DAYS[i];
        const blocked = c.slot === 'day' ? !!d.dayBlocked : d.eveningBlocked;
        a[i] = a[i + 1] + (!blocked && !e.free && episodeOpen(e, d.date, d.weekday) ? 1 : 0);
      }
      return a;
    }),
  ]),
) as Record<EpisodeId, number[][]>;

const GOALS: { key: string; stat: Stat; tier: number; by: number; unless: (s: State) => boolean }[] = [
  { key: 'g-charm2', stat: 'charm', tier: 2, by: INDEX['2009-05-06'], unless: (s) => s.rank.moon >= 10 },
  {
    key: 'g-acad2',
    stat: 'academics',
    tier: 2,
    by: INDEX['2009-05-08'],
    unless: (s) => s.rank.temperance >= 10,
  },
  {
    key: 'g-cour4',
    stat: 'courage',
    tier: 4,
    by: INDEX['2009-08-05'],
    unless: (s) => s.rank.star > 0 && s.rank.tower > 0,
  },
  { key: 'g-charm4', stat: 'charm', tier: 4, by: INDEX['2009-06-20'], unless: (s) => s.rank.devil >= 10 },
  {
    key: 'g-cour6',
    stat: 'courage',
    tier: 6,
    by: INDEX['2009-06-26'],
    unless: (s) => s.rank.priestess >= 10,
  },
  { key: 'g-charm6', stat: 'charm', tier: 6, by: INDEX['2009-07-25'], unless: (s) => s.rank.lovers >= 10 },
  { key: 'g-acad4', stat: 'academics', tier: 4, by: INDEX['2009-08-23'], unless: (s) => s.rank.sun >= 10 },
  { key: 'g-acad5', stat: 'academics', tier: 5, by: INDEX['2009-10-12'], unless: (s) => s.topped },
  {
    key: 'g-acad6',
    stat: 'academics',
    tier: 6,
    by: INDEX['2009-11-21'],
    unless: (s) => s.rank.empress >= 10,
  },
];

function demand(s: State, i: number, w: Weights): Record<Stat, number> {
  const out = { academics: 0, charm: 0, courage: 0 };
  for (const g of GOALS) {
    const gap = STAT_TIERS[g.stat][g.tier - 1] - s.stats[g.stat];
    if (gap <= 0 || g.unless(s)) continue;
    out[g.stat] = Math.max(out[g.stat], (w[g.key] * gap) / Math.max(4, g.by - i));
  }
  return out;
}

const visitCache = new Map<string, number>();
/** Slots still needed to reach a rank, counting trips spent only on points. */
function visitsLeft(s: State, id: LinkId, personas: boolean, target = 10): number {
  if (id === 'devil' || id === 'sun') return target - s.rank[id];
  const m = multiplier(s, id);
  const romance = s.romance === id;
  const key = `${id}|${s.rank[id]}|${s.points[id]}|${m}|${personas}|${romance}|${target}`;
  const hit = visitCache.get(key);
  if (hit !== undefined) return hit;
  let n = 0,
    rank = s.rank[id],
    pts = s.points[id];
  const best = personas ? m * 1.51 : m;
  while (rank < target) {
    const need = pointsNeeded(id, rank);
    while (pts < need) {
      pts += Math.floor(10 * best);
      n++;
    }
    pts = answerPoints(id, rank, best, romance);
    rank++;
    n++;
  }
  visitCache.set(key, n);
  return n;
}

export const WEIGHT_KEYS = [
  ...LINKS.map((l) => l.id as string),
  ...GOALS.map((g) => g.key),
  'power',
  'boost',
  'daystat',
  'evestat',
  'tartarus',
  'thrift',
  'episode',
  'wait',
];
export const defaultWeights = (): Weights => ({
  ...Object.fromEntries(WEIGHT_KEYS.map((k) => [k, 1])),
  daystat: 0.1,
  tartarus: 0.2,
  boost: 0.6,
  thrift: 0.3,
  wait: 0.7,
});

const UNLOCKS: Partial<Record<LinkId, [number, LinkId][]>> = {
  magician: [[3, 'moon']],
  hierophant: [[3, 'temperance']],
  chariot: [[2, 'strength']],
  strength: [[4, 'tower']],
  hermit: [[4, 'devil']],
  hangedMan: [[3, 'sun']],
  fortune: [[2, 'priestess']],
  emperor: [[1, 'justice']],
};

/**
 * Rates a finished route. Higher is better. The aim is every link maxed, with every episode and date that was
 * asked for, and any route that manages it beats any that doesn't. Failing that, link ranks give way first.
 * Tartarus nights, slack, free days and yen only choose between routes that are otherwise equal or close.
 * Misses have finite costs so the search can tell which routes come closer.
 */
export function rate(r: {
  missedExtras: number; // episodes and the Christmas Eve date
  missing: number; // link ranks
  unfinished: number; // links
  skippedClimbs: number;
  slack: number; // up to 1 per link finished with days to spare
  spareDays: number;
  spent: number;
}): number {
  return (
    // More than every link rank together
    -r.missedExtras * 30000 -
    // More than every Tartarus night together
    (r.missing ? 5000 : 0) -
    r.missing * 100 -
    r.unfinished * 20 -
    r.skippedClimbs * 30 +
    r.slack * 4 +
    r.spareDays * 0.5 -
    r.spent / 8000
  );
}

/** Whether a route has every Linked Episode and the Christmas Eve date, where those were asked for. */
export const hasExtras = (r: Pick<Result, 'missingEpisodes' | 'christmas'>) =>
  !r.missingEpisodes && r.christmas !== false;

export function run(start: Start, opt: Options, w: Weights, record = false): Result {
  const s = initial(start, opt.romance);
  const first = INDEX[start.date];
  if (first === undefined)
    throw new Error('The save date is outside the part of the game this planner covers.');
  const days: PlanDay[] = [];
  const finished: Record<string, string> = {};
  let purse = start.yen,
    spent = 0,
    funded = opt.tartarusPerMoon === 0,
    spareDays = 0,
    quota = opt.tartarusPerMoon,
    moon = -1;
  const history: Record<string, number> = {};
  const reserved = new Set(opt.reserved);
  let slack = 0;
  const held = new Set(start.held);
  // Tartarus nights carry the level toward what the next full moon calls for.
  let level = start.level,
    levelBefore = level; // at the start of this full moon's stretch
  const carries = (id: LinkId) => opt.personas && canCarry(id, level, held);
  const seen: Partial<Record<EpisodeId, number>> = {};
  for (const id of opt.episodes ?? []) seen[id] = start.episodes?.[id] ?? 0;
  let skippedClimbs = 0;
  let climbed = false; // whether the plan spent the previous night in Tartarus

  // Christmas Eve, if it's wanted and still ahead with its afternoon free.
  const partner = opt.christmas && opt.romance ? ROMANCE[opt.romance] : undefined;
  const dateRank =
    partner?.christmasRank && (first < CHRISTMAS || (first === CHRISTMAS && start.next === 'day'))
      ? partner.christmasRank
      : undefined;
  let christmas = dateRank === undefined ? undefined : false;
  /** Days left in a look-ahead table, not counting Christmas Eve when it's taken. */
  const daysLeft = (left: number[], i: number) =>
    left[i] - (dateRank !== undefined && i <= CHRISTMAS ? left[CHRISTMAS] - left[CHRISTMAS + 1] : 0);

  /** The most pressing Linked Episode for this slot. A score of Infinity means now or never. */
  const pickEpisode = (d: Day, i: number, slot: 'day' | 'evening') => {
    let who: EpisodeId | undefined,
      top = 0;
    for (const id of opt.episodes ?? []) {
      const c = CHAIN[id];
      const n = seen[id]!;
      const e = c.episodes[n];
      if (!e || e.free || c.slot !== slot || !episodeOpen(e, d.date, d.weekday)) continue;
      // Later episodes need days of their own, so look down the chain for the tightest one.
      let spare = Infinity;
      for (let k = n; k < c.episodes.length; k++)
        if (!c.episodes[k].free) spare = Math.min(spare, daysLeft(episodeLeft[id][k], i) - (k - n + 1));
      const v = spare <= 0 ? Infinity : (2 * w.episode) / spare;
      if (v > top) {
        top = v;
        who = id;
      }
    }
    return { who, top };
  };
  const watch = (id: EpisodeId): Action => {
    const number = seen[id]! + 1;
    const e = CHAIN[id].episodes[number - 1];
    if (e.gain) gain(s, e.gain);
    seen[id] = number;
    return { kind: 'episode', who: id, number, effect: e.effect, ...(e.note && { note: e.note }) };
  };

  const urgency = (id: LinkId, i: number): number => {
    const left = Math.max(1, daysLeft(openLeft[id], i));
    let u = Math.pow(visitsLeft(s, id, opt.personas) / left, w.power);
    // A Christmas Eve date is an earlier deadline for one link.
    if (id === partner?.id && dateRank !== undefined && i < CHRISTMAS && s.rank[id] < dateRank) {
      const before = Math.max(1, openLeft[id][i] - openLeft[id][CHRISTMAS]);
      u = Math.max(u, Math.pow(visitsLeft(s, id, opt.personas, dateRank) / before, w.power));
    }
    for (const [rank, other] of UNLOCKS[id] ?? [])
      if (s.rank[id] < rank && s.rank[other] < 10)
        u += (0.8 * w[other] * (10 - s.rank[other])) / Math.max(1, openLeft[other][i]);
    // Going without a Persona that would help is worth putting off, by an amount the search decides.
    if (opt.personas && !carries(id) && wantsPersona(s, id)) u *= Math.min(1, w.wait);
    return w[id] * u;
  };
  const pay = (yen: number) => {
    spent += yen;
    if (!funded) purse -= yen;
  };

  for (let i = first; i < N; i++) {
    const d = DAYS[i];
    const today = i === first;
    if (today && start.next === 'tomorrow') continue;
    if (nextMoon[i] !== moon) {
      if (i > first) {
        skippedClimbs += quota;
        // The full moon boss is beaten, so assume its recommended level by now.
        if (moon >= 0) level = Math.max(level, MOON_LEVELS[moon]);
        levelBefore = level;
      }
      moon = nextMoon[i];
      quota = opt.tartarusPerMoon;
    }
    const out: PlanDay = { date: d.date, auto: [], setups: [], level: Math.floor(level), stats: s.stats };

    if (!today) {
      const exam = EXAM_RESULTS[d.date];
      if (exam) {
        const t = tier('academics', history[exam[2]] ?? s.stats.academics);
        s.exam = t >= exam[0] ? 1.51 : t >= exam[1] ? 1.21 : 1;
        if (t >= exam[0]) s.topped = true;
        gain(s, { charm: t >= exam[0] ? 4 : t >= exam[1] ? 3 : 2 });
        if (record)
          out.auto.push(
            `Exam results: ${t >= exam[0] ? 'top of the class' : t >= exam[1] ? 'top ten' : 'average'}`,
          );
      }
      for (const a of climbed && d.nurse ? [...d.auto, MEDICINE] : d.auto) {
        if (a.gain.courage && tier('courage', s.stats.courage) === 6) continue;
        if (a.gain.academics && a.text !== 'Summer school' && tier('academics', s.stats.academics) === 6)
          continue;
        gain(s, a.gain);
        if (record) out.auto.push(a.text);
      }
      if (d.date === '2009-04-22' && s.rank.magician === 0) s.rank.magician = 1;
    }

    const sameDay = new Set<LinkId>();
    const setups = (when: 'day' | 'evening') => {
      for (const id of d.setupOpen) {
        const set = RULE[id].setup!;
        if (set.when !== when || setupDone(s, id) || !met(s, set.stat, set.link)) continue;
        const yen = SETUP_YEN[id]?.[s.setups[id]] ?? 0;
        if (yen && !funded && yen > purse) continue;
        if (yen) pay(yen);
        if (record) out.setups.push({ link: id, text: set.steps[s.setups[id]], when });
        s.setups[id]++;
        sameDay.add(id);
      }
    };
    const act = (id: LinkId, evening: boolean): Action => {
      if (canRank(s, d, id, sameDay)) {
        const persona = rankUp(s, id, carries(id));
        if (s.rank[id] === 10) {
          finished[id] = d.date;
          slack += Math.min(4, openLeft[id][i + 1]) / 4;
        }
        return { kind: 'rank', link: id, to: s.rank[id], persona };
      }
      return {
        kind: 'boost',
        link: id,
        persona: boost(s, id, carries(id)),
        where: evening ? 'club' : 'shrine',
      };
    };

    const onDate = i === CHRISTMAS && dateRank !== undefined && s.rank[partner!.id] >= dateRank;
    if (onDate) christmas = true;

    // Daytime
    if (onDate) out.day = { kind: 'date', link: partner!.id };
    else if (!today || start.next === 'day') {
      if (d.dayBlocked) out.day = { kind: 'story', text: d.dayBlocked };
      else {
        setups('day');
        if (reserved.has(d.date)) out.day = { kind: 'reserved' };
        else {
          let best: LinkId | undefined,
            bestAct: Activity | undefined,
            top = 0;
          for (const l of LINKS) {
            if (l.slot !== 'day' && l.id !== 'tower') continue;
            let v = 0;
            if (l.slot === 'day' && canRank(s, d, l.id, sameDay)) v = urgency(l.id, i);
            else if (canBoost(s, l.id)) v = urgency(l.id, i) * w.boost;
            if (v > top) {
              top = v;
              best = l.id;
            }
          }
          const episode = pickEpisode(d, i, 'day');
          const need = demand(s, i, w);
          for (const a of ACTIVITIES) {
            if (a.eveningOnly) continue;
            let v = 0;
            for (const k of STATS) v += (a.gain[k] ?? 0) * need[k];
            v *= w.daystat;
            if (v > top && canDo(s, d, a, false, funded ? Infinity : purse)) {
              top = v;
              bestAct = a;
            }
          }
          if (episode.who && episode.top > top) out.day = watch(episode.who);
          else if (bestAct) {
            gain(s, bestAct.gain);
            pay(bestAct.yen);
            finish(s, d, bestAct, false);
            out.day = { kind: 'activity', id: bestAct.id, yen: bestAct.yen };
          } else if (best) out.day = act(best, false);
          else {
            out.day = { kind: 'free' };
            spareDays++;
          }
        }
      }
    }

    // Evening
    if (onDate) out.evening = { kind: 'date', link: partner!.id };
    else if (d.eveningBlocked) out.evening = { kind: 'story', text: d.dayBlocked ?? 'Story' };
    else {
      setups('evening');
      const episode = pickEpisode(d, i, 'evening');
      const nightTaken =
        dateRank !== undefined && i < CHRISTMAS && nextMoon[i] === nextMoon[CHRISTMAS] ? 1 : 0;
      const mustClimb = quota > 0 && d.tartarus && tartarusLeft[i] - nightTaken <= quota;
      let best: LinkId | undefined,
        bestAct: Activity | undefined,
        top = 0;
      if (!mustClimb) {
        for (const id of ['devil', 'tower'] as LinkId[]) {
          let v = 0;
          if (canRank(s, d, id, sameDay)) v = urgency(id, i) * 2;
          else if (id === 'tower' && d.open.has(id) && canBoost(s, id)) v = urgency(id, i) * w.boost;
          if (v > top) {
            top = v;
            best = id;
          }
        }
        const need = demand(s, i, w);
        for (const a of ACTIVITIES) {
          let v = 0;
          for (const k of STATS) v += (a.gain[k] ?? 0) * need[k];
          if (!v) continue;
          v = v * w.evestat * (1 - Math.min(0.5, (w.thrift * a.yen) / 6000));
          if (v > top && canDo(s, d, a, true, funded ? Infinity : purse)) {
            top = v;
            bestAct = a;
          }
        }
      }
      const watchNow = episode.who && (episode.top === Infinity || (!mustClimb && episode.top > top));
      const climb = mustClimb || (quota > 0 && d.tartarus && (top === 0 || top < w.tartarus * 0.1));
      if (watchNow) out.evening = watch(episode.who!);
      else if (climb) {
        quota--;
        const gap = Math.max(0, MOON_LEVELS[moon] - levelBefore);
        level = Math.max(level, levelBefore + gap * (1 - quota / opt.tartarusPerMoon));
        funded = true;
        out.evening = { kind: 'tartarus' };
      } else if (bestAct) {
        gain(s, bestAct.gain);
        pay(bestAct.yen);
        finish(s, d, bestAct, true);
        out.evening = { kind: 'activity', id: bestAct.id, yen: bestAct.yen };
      } else if (best) out.evening = act(best, true);
      else out.evening = { kind: 'free' };
    }
    climbed = out.evening?.kind === 'tartarus';
    for (const id of opt.episodes ?? []) {
      const c = CHAIN[id];
      const e = c.episodes[seen[id]!];
      // Shinjiro's last one needs an ordinary evening at the dorm. The rest come with the story.
      if (!e?.free || !episodeOpen(e, d.date, d.weekday) || (e.from !== e.to && d.eveningBlocked)) continue;
      const seenNow = watch(id);
      if (record && seenNow.kind === 'episode') {
        const { kind: _, ...details } = seenNow;
        (out.freeEpisodes ??= []).push(details);
      }
    }
    history[d.date] = s.stats.academics;
    if (record) {
      out.stats = { ...s.stats };
      days.push(out);
    }
  }

  let missing = 0;
  for (const l of LINKS) missing += 10 - s.rank[l.id];
  let missingEpisodes = 0;
  for (const id of opt.episodes ?? []) missingEpisodes += CHAIN[id].episodes.length - seen[id]!;
  const score = rate({
    missedExtras: missingEpisodes + (christmas === false ? 1 : 0),
    missing,
    unfinished: LINKS.filter((l) => s.rank[l.id] < 10).length,
    skippedClimbs,
    slack,
    spareDays,
    spent,
  });
  return {
    days,
    ranks: s.rank,
    finished,
    missing,
    episodes: seen,
    missingEpisodes,
    ...(christmas !== undefined && { christmas }),
    spareDays,
    yen: spent,
    stats: s.stats,
    score,
  };
}

/** Adds what to say to a finished plan. For links: one list per question, any entry in it is fine. */
function addAnswers(result: Result, romance?: RomanceId): Result {
  for (const d of result.days) {
    const inClass = CLASS_ANSWERS[d.date];
    if (inClass && d.day) d.classAnswer = { option: inClass[0], text: inClass[1] };
    for (const a of [d.day, d.evening]) {
      if (a?.kind !== 'rank') continue;
      const special = a.link === romance ? romanceScene(a.link, a.to - 1) : undefined;
      const questions = special ?? LINK_ANSWERS[a.link]?.[a.to - 1] ?? [];
      a.answers = questions.map((q) =>
        q.map(([option, text, points, why]) => ({ option, text, points, ...(why && { why }) })),
      );
    }
  }
  return result;
}

export const activityById = (id: string) => ACT[id];

// ---- Search ---------------------------------------------------------------

export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Repeatedly nudges the priorities and keeps what plays out better. */
export function search(
  start: Start,
  opt: Options,
  ms: number,
  seed = 1,
  onProgress?: (done: number, best: Result) => void,
  /** Sees every route tried, with its days filled in. Recording them makes the search a little slower. */
  onAttempt?: (attempt: Result, accepted: boolean) => void,
): { result: Result; tried: number } {
  const rand = rng(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  const t0 = performance.now();
  let bestW = defaultWeights(),
    best = run(start, opt, bestW),
    tried = 1;
  let curW = bestW,
    cur = best,
    last = t0,
    stale = 0;
  for (let now = t0; now - t0 < ms; now = performance.now()) {
    const heat = 1 - (now - t0) / ms;
    const next = { ...curW };
    const n = 1 + Math.floor(rand() * 5);
    for (let k = 0; k < n; k++) {
      const key = WEIGHT_KEYS[Math.floor(rand() * WEIGHT_KEYS.length)];
      next[key] *= Math.exp(gauss() * 0.7);
    }
    const r = run(start, opt, next, !!onAttempt);
    tried++;
    const accepted = r.score >= cur.score || rand() < Math.exp((r.score - cur.score) / (40 * heat + 0.1));
    onAttempt?.(r, accepted);
    if (accepted) {
      cur = r;
      curW = next;
    }
    if (r.score > best.score) {
      best = r;
      bestW = next;
      stale = 0;
    } else if (++stale > 3000) {
      cur = best;
      curW = bestW;
      stale = 0;
    }
    if (onProgress && now - last > 120) {
      last = now;
      onProgress((now - t0) / ms, best);
    }
  }
  return { result: addAnswers(run(start, opt, bestW, true), opt.romance), tried };
}
