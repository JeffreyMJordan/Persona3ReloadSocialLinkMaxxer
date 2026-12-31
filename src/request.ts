// Turns a save and the player's choices into something to solve. Shared by the page and the command line.
import type { Options, Start } from './engine.ts';
import type { EpisodeChain } from './episodes.ts';
import { CHRISTMAS_EVE, CONFESSION, ROMANCE, type RomanceId } from './romance.ts';
import { ACTIVITIES, END, RULE, type Activity } from './rules.ts';
import { SaveError, type SaveInfo } from './save.ts';

export const SOFTWARE = 'Dorm PC software: ';

const short = (d: string) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(
    new Date(`${d}T00:00Z`),
  );

/** The save as planning sees it. Free time starts on April 21, so earlier saves are planned from there. */
export function plannable(s: SaveInfo): SaveInfo {
  if (s.date >= END) throw new SaveError('This save is too late in the game to plan any more days.');
  return s.date < '2009-04-21' ? { ...s, date: '2009-04-21', timeOfDay: 'AfterSchool' } : s;
}

/** What is still free on the save's date. Night is the free evening slot. Midnight and Shadow come after it. */
export const nextSlot = ({ timeOfDay: z }: SaveInfo): Start['next'] =>
  z === 'Night' ? 'evening' : z === 'Midnight' || z === 'Shadow' ? 'tomorrow' : 'day';

export const startFrom = (s: SaveInfo, next: Start['next'], usedSoftware: string[]): Start => ({
  date: s.date,
  next,
  yen: s.yen,
  level: s.playerLevel,
  held: s.held,
  stats: s.stats,
  links: s.links,
  setups: s.setups,
  done: [...s.done, ...usedSoftware],
  examBonus: s.examBonus,
  episodes: s.episodes,
});

/**
 * Software the player may have run already. The save counts dorm PC sessions but doesn't seem to say
 * which programs were run. So this is empty when the count is zero, and leaves out anything still in the bag.
 */
export const maybeUsedSoftware = (s: SaveInfo): Activity[] =>
  s.pcUses === 0
    ? []
    : ACTIVITIES.filter(
        (a) => a.name.startsWith(SOFTWARE) && s.date >= (a.from ?? '') && !s.unusedSoftware.includes(a.id),
      );

export const christmasPossible = (id: RomanceId | undefined, s: SaveInfo) =>
  !!id && !!ROMANCE[id].christmasRank && s.date <= CHRISTMAS_EVE;

/** A warning if the save looks like the romance was already turned down. */
export function romanceProblem(id: RomanceId | undefined, s: SaveInfo): string | undefined {
  if (!id || s.dating.includes(id)) return undefined;
  const { rank } = s.links[id];
  const { name } = RULE[id];
  if (rank > CONFESSION)
    return `This save doesn't show you dating ${name}, and the confession at rank 9 has passed. You may need an older save.`;
  if (rank > ROMANCE[id].forks[0] && !s.romanceOpen.includes(id))
    return `This save doesn't show the earlier answer that opens the romance with ${name}. If you gave a friendly answer, you may need an older save.`;
  return undefined;
}

/** Why a chain can't be finished from this save, if it can't. */
export function episodeProblem(c: EpisodeChain, s: SaveInfo): string | undefined {
  const next = c.episodes[s.episodes[c.id]];
  if (!next) return 'All five seen';
  if (s.closedEpisodes.includes(c.id)) return 'Closed: an earlier episode was missed';
  if (next.to < s.date) return `Missed: episode ${s.episodes[c.id] + 1} ended ${short(next.to)}`;
  return undefined;
}

export function parseReserved(text: string): NonNullable<Options['reserved']> {
  return text
    .split(/[,;\s]+/)
    .filter(Boolean)
    .map((t) => {
      const m = /^(\d{1,2})\/(\d{1,2})$/.exec(t);
      if (!m || +m[1] < 1 || +m[1] > 12 || +m[2] < 1 || +m[2] > 31)
        throw new Error(`"${t}" isn't a date. Write it like 5/12.`);
      return `${+m[1] >= 4 ? 2009 : 2010}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
    });
}
