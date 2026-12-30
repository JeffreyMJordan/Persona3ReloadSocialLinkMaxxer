// Turns plan entries into words. Shared by the page and the in-game mod's plan file.
import { activityById, type Action, type PlanDay } from './engine.ts';
import { CHAIN } from './episodes.ts';
import { RULE, STATS } from './rules.ts';

export const yen = (n: number) => `¥${n.toLocaleString('en-US')}`;

export function describe(a: Action | undefined): {
  title: string;
  note: string;
  persona?: string;
  muted?: boolean;
} {
  if (!a) return { title: 'Already spent', note: '', muted: true };
  switch (a.kind) {
    case 'rank': {
      const l = RULE[a.link];
      return { title: `${l.name}, rank ${a.to}`, note: l.place, persona: a.persona ? l.arcana : undefined };
    }
    case 'boost': {
      const l = RULE[a.link];
      return {
        title: a.where === 'shrine' ? `Shrine fortune for ${l.name}` : `Spend time with ${l.name}`,
        note:
          a.where === 'shrine'
            ? 'Naganaki Shrine, adds points toward the next rank'
            : `${l.place}, adds points toward the next rank`,
        persona: a.persona ? l.arcana : undefined,
      };
    }
    case 'activity': {
      const x = activityById(a.id);
      return {
        title: x.name,
        note: [
          x.yen ? yen(x.yen) : 'Free',
          ...STATS.filter((s) => x.gain[s]).map((s) => `+${x.gain[s]} ${s}`),
        ].join(', '),
      };
    }
    case 'episode':
      return {
        title: `${CHAIN[a.who].name}, Linked Episode ${a.number}`,
        note: a.note ? `${a.effect} (${a.note})` : a.effect,
      };
    case 'date':
      return { title: `Christmas Eve with ${RULE[a.link].name}`, note: 'Say yes when she invites you out' };
    case 'tartarus':
      return { title: 'Tartarus', note: 'Climb and earn yen' };
    case 'reserved':
      return { title: 'Kept free', note: 'You asked to leave this open' };
    case 'story':
      return { title: a.text, note: '', muted: true };
    default:
      return { title: 'Free', note: '', muted: true };
  }
}
const classLine = (d: PlanDay) =>
  d.classAnswer
    ? [`${d.auto.some((x) => x.startsWith('Answer')) ? 'Class' : 'Exam'} answer: “${d.classAnswer.text}”`]
    : [];
export const extras = (d: PlanDay) => [
  ...d.auto,
  ...classLine(d),
  ...d.setups.map((s) => `Also: ${s.text}`),
  ...(d.freeEpisodes ?? []).map(
    (e) => `${CHAIN[e.who].name}, Linked Episode ${e.number}: ${e.effect}${e.note ? ` (${e.note})` : ''}`,
  ),
];

export const bring = (persona: string) => `Bring ${/^[AEIOU]/.test(persona) ? 'an' : 'a'} ${persona} Persona`;
