// Linked Episodes: five scenes each for the party members who have no Social Link.
// They run in order, and missing a window ends that character's chain.
import type { Stat } from './rules.ts';

export type EpisodeId = 'junpei' | 'akihiko' | 'koromaru' | 'ken' | 'shinjiro' | 'ryoji';

export interface Episode {
  from: string;
  to: string;
  weekdays?: number[]; // 0 = Sunday
  dates?: string[]; // only these days, when the pattern isn't weekly
  effect: string;
  gain?: Partial<Record<Stat, number>>;
  /** Happens without using up an afternoon or evening. */
  free?: true;
  note?: string;
}
export interface EpisodeChain {
  id: EpisodeId;
  name: string;
  slot: 'day' | 'evening';
  place: string;
  unlocks: string;
  episodes: Episode[];
}

const [SU, MO, TU, WE, TH, FR, SA] = [0, 1, 2, 3, 4, 5, 6];
const charm = { effect: '+2 charm', gain: { charm: 2 } };
const courage = { effect: '+2 courage', gain: { courage: 2 } };
const academics = { effect: '+2 academics', gain: { academics: 2 } };

export const EPISODES: EpisodeChain[] = [
  {
    id: 'junpei',
    name: 'Junpei Iori',
    slot: 'day',
    place: 'Classroom 2-F (episode 2: Iwatodai Strip Mall)',
    unlocks: 'Surt fusion',
    episodes: [
      {
        from: '2009-05-12',
        to: '2009-07-03',
        weekdays: [TU, FR],
        effect: "+3 Strength for Junpei's Persona",
      },
      {
        from: '2009-08-09',
        to: '2009-08-28',
        dates: ['2009-08-09', '2009-08-18', '2009-08-21', '2009-08-25', '2009-08-28'],
        ...charm,
      },
      {
        from: '2009-11-07',
        to: '2009-11-13',
        dates: ['2009-11-07', '2009-11-10', '2009-11-11', '2009-11-13'],
        ...academics,
      },
      {
        from: '2009-12-19',
        to: '2009-12-26',
        dates: ['2009-12-19', '2009-12-22', '2009-12-25', '2009-12-26'],
        ...courage,
      },
      {
        from: '2010-01-15',
        to: '2010-01-29',
        dates: [
          '2010-01-15',
          '2010-01-18',
          '2010-01-22',
          '2010-01-23',
          '2010-01-25',
          '2010-01-26',
          '2010-01-28',
          '2010-01-29',
        ],
        effect: 'Baseball Glove, lets you fuse Surt',
      },
    ],
  },
  {
    id: 'akihiko',
    name: 'Akihiko Sanada',
    slot: 'evening',
    place: 'Iwatodai Station',
    unlocks: 'Horus fusion',
    episodes: [
      { from: '2009-05-29', to: '2009-07-10', weekdays: [MO, FR], effect: '+5 max HP or +3 max SP for you' },
      {
        from: '2009-07-24',
        to: '2009-08-31',
        weekdays: [MO, FR],
        effect: '+2 charm and healing items',
        gain: { charm: 2 },
      },
      { from: '2009-10-09', to: '2009-11-02', weekdays: [MO, FR], ...charm },
      { from: '2009-12-12', to: '2009-12-26', weekdays: [MO, FR], effect: '+3 max SP for you' },
      {
        from: '2010-01-04',
        to: '2010-01-29',
        weekdays: [MO, TU, SA],
        effect: 'Hand Wraps, lets you fuse Horus',
      },
    ],
  },
  {
    id: 'koromaru',
    name: 'Koromaru',
    slot: 'day',
    place: 'Outside the dorm',
    unlocks: 'Byakko fusion',
    episodes: [
      {
        from: '2009-08-22',
        to: '2010-01-30',
        dates: ['2009-08-22', '2010-01-28', '2010-01-30'],
        weekdays: [TU, WE, FR],
        ...charm,
      },
      {
        from: '2009-09-04',
        to: '2010-01-30',
        dates: ['2010-01-28', '2010-01-30'],
        weekdays: [TU, WE, FR],
        ...courage,
      },
      {
        from: '2009-09-15',
        to: '2010-01-30',
        dates: ['2010-01-28', '2010-01-30'],
        weekdays: [TU, WE, FR],
        effect: "+3 Agility for Koromaru's Persona",
      },
      {
        from: '2009-09-16',
        to: '2010-01-30',
        dates: ['2010-01-28', '2010-01-30'],
        weekdays: [TU, WE, FR],
        ...courage,
      },
      {
        from: '2010-01-05',
        to: '2010-01-30',
        dates: ['2010-01-28', '2010-01-30'],
        weekdays: [TU, WE, FR],
        effect: "Koromaru's Collar, lets you fuse Byakko",
      },
    ],
  },
  {
    id: 'ken',
    name: 'Ken Amada',
    slot: 'evening',
    place: 'The dorm',
    unlocks: 'Michael fusion',
    episodes: [
      { from: '2009-09-08', to: '2009-09-30', weekdays: [TU, WE], ...academics },
      { from: '2009-09-15', to: '2009-09-30', weekdays: [TU, WE], ...courage },
      { from: '2009-11-10', to: '2009-12-02', weekdays: [TU, WE], ...charm },
      { from: '2009-12-22', to: '2009-12-30', weekdays: [MO, TU, WE, FR, SA], effect: '+3 max SP for you' },
      {
        from: '2010-01-19',
        to: '2010-01-27',
        weekdays: [TU, WE],
        effect: 'Silver Key, lets you fuse Michael',
      },
    ],
  },
  {
    id: 'shinjiro',
    name: 'Shinjiro Aragaki',
    slot: 'day',
    place: 'Port Island Station Outskirts',
    unlocks: 'Hell Biker fusion',
    episodes: [
      {
        from: '2009-09-04',
        to: '2009-10-02',
        note: 'talk to Mitsuru outside the faculty office first',
        ...courage,
        dates: [
          '2009-09-04',
          '2009-09-11',
          '2009-09-13',
          '2009-09-14',
          '2009-09-16',
          '2009-09-17',
          '2009-09-21',
          '2009-09-22',
          '2009-09-24',
          '2009-09-25',
          '2009-09-27',
          '2009-09-28',
          '2009-09-29',
          '2009-09-30',
          '2009-10-02',
        ],
      },
      { from: '2009-09-11', to: '2009-10-02', weekdays: [SU, MO, TU, WE, TH, FR], ...charm },
      { from: '2009-09-13', to: '2009-10-02', weekdays: [SU, MO, TU, WE, TH, FR], ...academics },
      {
        from: '2009-09-14',
        to: '2009-10-02',
        weekdays: [MO, TU, WE, FR, SA],
        note: 'talk to Mitsuru first and choose "Wait a minute"',
        ...courage,
      },
      {
        from: '2009-10-05',
        to: '2009-10-31',
        free: true,
        effect: 'Incomplete Form, lets you fuse Hell Biker',
        note: 'check the desk in his room at the dorm',
      },
    ],
  },
  {
    id: 'ryoji',
    name: 'Ryoji Mochizuki',
    slot: 'day',
    place: 'School',
    unlocks: 'Saturnus fusion',
    episodes: [
      {
        from: '2009-11-09',
        to: '2009-11-09',
        free: true,
        effect: '+1 to all stats of your equipped Persona',
        note: 'happens on its own',
      },
      {
        from: '2009-11-12',
        to: '2009-11-16',
        dates: ['2009-11-12', '2009-11-14', '2009-11-16'],
        effect: '+1 to all stats of your equipped Persona',
      },
      {
        from: '2009-11-19',
        to: '2009-11-19',
        free: true,
        effect: '+1 to all stats of your equipped Persona',
        note: 'on the Kyoto trip, talk to him the night before and promise to meet',
      },
      {
        from: '2009-12-01',
        to: '2009-12-01',
        dates: ['2009-12-01'],
        effect: '+1 to all stats of your equipped Persona',
        note: 'in the music room',
      },
      {
        from: '2009-12-31',
        to: '2009-12-31',
        free: true,
        effect: 'Music Box, lets you fuse Saturnus',
        note: 'happens on its own',
      },
    ],
  },
];
export const CHAIN = Object.fromEntries(EPISODES.map((c) => [c.id, c])) as Record<EpisodeId, EpisodeChain>;

/** Whether the calendar allows this episode on a date, ignoring story-blocked days. */
export function episodeOpen(e: Episode, date: string, weekday: number): boolean {
  if (date < e.from || date > e.to) return false;
  if (!e.dates && !e.weekdays) return true;
  return !!e.dates?.includes(date) || !!e.weekdays?.includes(weekday);
}
