// Everything the planner believes about the game lives here and in points.ts.
import { POINTS } from './points.ts';
import { romancePoints } from './romance.ts';

export type Stat = 'academics' | 'charm' | 'courage';
export type LinkId =
  | 'fool'
  | 'magician'
  | 'priestess'
  | 'empress'
  | 'emperor'
  | 'hierophant'
  | 'lovers'
  | 'chariot'
  | 'justice'
  | 'hermit'
  | 'fortune'
  | 'strength'
  | 'hangedMan'
  | 'death'
  | 'temperance'
  | 'devil'
  | 'tower'
  | 'star'
  | 'moon'
  | 'sun'
  | 'judgement'
  | 'aeon';

export const STATS: Stat[] = ['academics', 'charm', 'courage'];
export const STAT_TIERS: Record<Stat, number[]> = {
  academics: [0, 20, 55, 100, 155, 230],
  charm: [0, 15, 30, 45, 70, 100],
  courage: [0, 15, 30, 45, 60, 80],
};
export const tier = (s: Stat, points: number) => STAT_TIERS[s].filter((t) => points >= t).length;

export interface LinkRule {
  id: LinkId;
  arcana: string;
  name: string;
  place: string;
  slot: 'day' | 'evening';
  weekdays: number[]; // 0 = Sunday
  from: string;
  school?: boolean; // closed on days off and during exam weeks
  beforeExams?: true; // stays open in the week before exams
  extraDates?: string[];
  notOn?: string[];
  stat?: [Stat, number]; // tier needed
  link?: [LinkId, number]; // another link's rank needed
  setup?: {
    days: number[];
    from: string;
    steps: string[];
    school?: boolean;
    link?: [LinkId, number];
    stat?: [Stat, number];
    when: 'day' | 'evening';
  };
  examBonus?: boolean;
}

const [SU, MO, TU, WE, TH, FR, SA] = [0, 1, 2, 3, 4, 5, 6];

export const LINKS: LinkRule[] = [
  {
    id: 'magician',
    arcana: 'Magician',
    name: 'Kenji Tomochika',
    place: 'Classroom 2-F',
    slot: 'day',
    weekdays: [TU, TH, FR],
    from: '2009-04-23',
    school: true,
    examBonus: true,
  },
  {
    id: 'chariot',
    arcana: 'Chariot',
    name: 'Kazushi Miyamoto',
    place: 'Classroom 2-F',
    slot: 'day',
    weekdays: [MO, TU, TH, FR],
    from: '2009-04-23',
    school: true,
    examBonus: true,
  },
  {
    id: 'strength',
    arcana: 'Strength',
    name: 'Yuko Nishiwaki',
    place: '2F classroom hallway',
    slot: 'day',
    weekdays: [WE, SA],
    from: '2009-04-24',
    school: true,
    link: ['chariot', 2],
    examBonus: true,
  },
  {
    id: 'hierophant',
    arcana: 'Hierophant',
    name: 'Bunkichi and Mitsuko',
    place: 'Bookworms, Iwatodai Strip Mall',
    slot: 'day',
    weekdays: [TU, WE, TH, FR, SA, SU],
    from: '2009-04-26',
    notOn: ['2009-09-12'],
    setup: {
      when: 'day',
      from: '2009-04-25',
      days: [TU, WE, TH, FR, SA, SU],
      steps: ['Talk to them at Bookworms and fetch the Persimmon Leaf from the school corridor'],
    },
  },
  {
    id: 'emperor',
    arcana: 'Emperor',
    name: 'Hidetoshi Odagiri',
    place: 'Student Council Room',
    slot: 'day',
    weekdays: [MO, WE, FR],
    from: '2009-04-27',
    school: true,
    notOn: ['2009-11-06', '2009-11-11', '2009-11-13'],
    examBonus: true,
  },
  {
    id: 'hermit',
    arcana: 'Hermit',
    name: 'Maya',
    place: 'Your dorm room computer',
    slot: 'day',
    weekdays: [SU],
    from: '2009-04-29',
    extraDates: [
      '2009-04-29',
      '2009-05-04',
      '2009-05-05',
      '2009-09-21',
      '2009-09-22',
      '2009-09-23',
      '2009-10-12',
      '2009-11-23',
      '2009-12-23',
      '2010-01-11',
    ],
  },
  {
    id: 'justice',
    arcana: 'Justice',
    name: 'Chihiro Fushimi',
    place: '2F classroom hallway',
    slot: 'day',
    weekdays: [TU, TH, SA],
    from: '2009-04-28',
    school: true,
    notOn: ['2009-11-07', '2009-11-10', '2009-11-12', '2009-12-24'],
    examBonus: true,
    setup: {
      when: 'day',
      from: '2009-04-28',
      days: [TU, TH, SA],
      school: true,
      link: ['emperor', 1],
      steps: ['Talk to Chihiro (1 of 3)', 'Talk to Chihiro (2 of 3)', 'Talk to Chihiro (3 of 3)'],
    },
  },
  {
    id: 'hangedMan',
    arcana: 'Hanged Man',
    name: 'Maiko Oohashi',
    place: 'Naganaki Shrine',
    slot: 'day',
    weekdays: [MO, WE, SA],
    from: '2009-05-06',
    notOn: ['2009-10-21'], // missing in Tartarus
    setup: {
      when: 'day',
      from: '2009-05-06',
      days: [MO, WE, SA],
      steps: ['Give Maiko a Mad Bull and Weird Takoyaki at Naganaki Shrine'],
    },
  },
  {
    id: 'temperance',
    arcana: 'Temperance',
    name: 'Bebe',
    place: 'Home Economics Room',
    slot: 'day',
    weekdays: [TU, WE, FR],
    from: '2009-05-08',
    school: true,
    stat: ['academics', 2],
    link: ['hierophant', 3],
    examBonus: true,
  },
  {
    id: 'moon',
    arcana: 'Moon',
    name: 'Nozomi Suemitsu',
    place: 'Paulownia Mall',
    slot: 'day',
    weekdays: [SU, MO, TU, WE, TH, FR, SA],
    from: '2009-04-28',
    stat: ['charm', 2],
    examBonus: true,
    setup: {
      when: 'day',
      from: '2009-04-28',
      days: [TU, TH, FR],
      school: true,
      link: ['magician', 3],
      stat: ['charm', 2],
      steps: [
        "Ask Kenji about the Gourmet King, pass Nozomi's quiz (Pheromone Coffee, Red, Hagakure Bowl), then give him an Odd Morsel from Tartarus",
      ],
    },
  },
  {
    id: 'fortune',
    arcana: 'Fortune',
    name: 'Keisuke Hiraga',
    place: 'Art room',
    slot: 'day',
    weekdays: [TU, WE, TH],
    from: '2009-06-17',
    school: true,
    notOn: ['2009-09-08'],
    examBonus: true,
  },
  {
    id: 'priestess',
    arcana: 'Priestess',
    name: 'Fuuka Yamagishi',
    place: '2F classroom hallway',
    slot: 'day',
    weekdays: [MO, FR, SA],
    from: '2009-06-19',
    school: true,
    notOn: ['2009-11-06', '2009-12-07'],
    stat: ['courage', 6],
    link: ['fortune', 2],
    examBonus: true,
  },
  {
    id: 'lovers',
    arcana: 'Lovers',
    name: 'Yukari Takeba',
    place: 'Classroom 2-F',
    slot: 'day',
    weekdays: [MO, WE, TH, SA],
    from: '2009-07-25',
    school: true,
    notOn: ['2009-12-24'],
    stat: ['charm', 6],
    examBonus: true,
  },
  {
    id: 'star',
    arcana: 'Star',
    name: 'Mamoru Hayase',
    place: 'Iwatodai Strip Mall',
    slot: 'day',
    weekdays: [WE, FR, SU],
    from: '2009-08-05',
    stat: ['courage', 4],
  },
  {
    id: 'sun',
    arcana: 'Sun',
    name: 'Akinari Kamiki',
    place: 'Naganaki Shrine',
    slot: 'day',
    weekdays: [SU],
    from: '2009-08-23',
    stat: ['academics', 4],
    link: ['hangedMan', 3],
  },
  {
    id: 'empress',
    arcana: 'Empress',
    name: 'Mitsuru Kirijo',
    place: '1F faculty office hallway',
    slot: 'day',
    weekdays: [MO, TU, WE, TH, FR, SA],
    from: '2009-11-21',
    school: true,
    beforeExams: true,
    // No Mondays or Fridays after Christmas.
    notOn: [
      '2009-12-24',
      '2009-12-25',
      '2010-01-08',
      '2010-01-15',
      '2010-01-18',
      '2010-01-22',
      '2010-01-25',
      '2010-01-29',
    ],
    stat: ['academics', 6],
    examBonus: true,
  },
  {
    id: 'aeon',
    arcana: 'Aeon',
    name: 'Aigis',
    place: 'Classroom 2-F',
    slot: 'day',
    weekdays: [MO, TU, WE, TH, FR, SA],
    from: '2010-01-08',
    school: true,
    notOn: ['2010-01-25'],
    examBonus: true,
  },
  {
    id: 'devil',
    arcana: 'Devil',
    name: 'President Tanaka',
    place: 'Paulownia Mall',
    slot: 'evening',
    weekdays: [TU, SA],
    from: '2009-05-16',
    notOn: ['2009-10-03'],
    setup: {
      when: 'evening',
      from: '2009-05-16',
      days: [TU, SA],
      stat: ['charm', 4],
      link: ['hermit', 4],
      steps: ['Give Tanaka 20,000 yen', 'Give Tanaka 10,000 yen', 'Give Tanaka 10,000 yen again'],
    },
  },
  {
    id: 'tower',
    arcana: 'Tower',
    name: 'Mutatsu',
    place: 'Club Escapade',
    slot: 'evening',
    weekdays: [TH, FR, SA, SU],
    from: '2009-05-23',
    setup: {
      when: 'evening',
      from: '2009-05-23',
      days: [TH, FR, SA, SU],
      link: ['strength', 4],
      stat: ['courage', 4],
      steps: [
        'Ask Yuko about the monk at school (Wed or Sat), then order at Club Escapade: Margarita, Bloody Mary, Screwdriver, Oolong Tea',
      ],
    },
  },
];
export const RULE = Object.fromEntries(LINKS.map((l) => [l.id, l])) as Record<LinkId, LinkRule>;

/** These rank up on their own as the story moves. */
export const STORY_LINKS: { id: LinkId; name: string }[] = [
  { id: 'fool', name: 'SEES' },
  { id: 'death', name: 'Pharos' },
  { id: 'judgement', name: 'Nyx Annihilation Team' },
];

/** Points needed before the rank-up from `rank` can happen. Sun and Devil never need any. */
export const pointsNeeded = (id: LinkId, rank: number) => (rank === 0 ? 0 : (POINTS[id]?.[rank - 1][0] ?? 0));
export const answerPoints = (id: LinkId, rank: number, mult: number, romance = false) =>
  ((romance && romancePoints(id, rank)) || (POINTS[id]?.[rank][1] ?? [])).reduce(
    (sum, p) => sum + Math.floor(p * mult),
    0,
  );

export interface Activity {
  id: string;
  name: string;
  yen: number;
  gain: Partial<Record<Stat, number>>;
  weekdays?: number[];
  dates?: string[];
  from?: string;
  eveningOnly?: boolean;
  once?: boolean;
  stat?: [Stat, number];
  after?: string; // another activity that must have been done first
  /** Secret menus: the regular dish only counts if eaten on an evening when the special one is sold. */
  regularOn?: number[];
}

const software = (id: string, name: string, yen: number, stat: Stat, from = '2009-04-29'): Activity => ({
  id,
  name: `Dorm PC software: ${name}`,
  yen,
  gain: { [stat]: 4 },
  from,
  once: true,
  eveningOnly: true,
});

export const ACTIVITIES: Activity[] = [
  {
    id: 'wakatsu',
    name: 'Wakatsu Kitchen: Prodigy Platter',
    yen: 680,
    gain: { academics: 3 },
    weekdays: [MO, WE, TH, FR, SA, SU],
    regularOn: [MO, TH, FR, SU],
  },
  {
    id: 'wakatsu2',
    name: 'Wakatsu Kitchen: Seafood Full Course',
    yen: 900,
    gain: { academics: 4 },
    weekdays: [MO, TH, FR, SU],
    eveningOnly: true,
    stat: ['charm', 3],
    after: 'wakatsu',
  },
  {
    id: 'parade-a',
    name: 'Game Parade: academics game',
    yen: 3000,
    gain: { academics: 4 },
    weekdays: [WE, SA],
  },
  {
    id: 'study',
    name: 'Study with the dorm group',
    yen: 0,
    gain: { academics: 4 },
    eveningOnly: true,
    dates: [
      '2009-05-15',
      '2009-05-16',
      '2009-07-09',
      '2009-07-10',
      '2009-10-08',
      '2009-10-09',
      '2009-10-11',
      '2009-12-09',
      '2009-12-11',
      '2009-12-12',
    ],
  },
  {
    id: 'study2',
    name: 'Study with the whole dorm',
    yen: 0,
    gain: { academics: 5 },
    eveningOnly: true,
    dates: ['2009-05-17', '2009-07-13', '2009-10-12', '2009-12-13'],
  },
  software('cram', 'Digital Cram School', 0, 'academics'),
  software('language', 'Language Made Easy', 1200, 'academics'),
  { id: 'chagall', name: 'Chagall Cafe', yen: 500, gain: { charm: 2 }, eveningOnly: true },
  {
    id: 'hagakure',
    name: 'Hagakure Ramen',
    yen: 900,
    gain: { charm: 3 },
    weekdays: [MO, TU, WE, TH, FR],
    regularOn: [TU, WE, FR],
  },
  {
    id: 'hagakure2',
    name: 'Hagakure Ramen: special bowl',
    yen: 1200,
    gain: { charm: 4 },
    weekdays: [TU, WE, FR],
    eveningOnly: true,
    stat: ['courage', 3],
    after: 'hagakure',
  },
  { id: 'parade-ch', name: 'Game Parade: charm game', yen: 1500, gain: { charm: 4 }, weekdays: [MO, TH] },
  software('diet', 'Virtual Diet', 1200, 'charm'),
  software('etiquette', 'Lessons in Etiquette', 1200, 'charm'),
  { id: 'parade-co', name: 'Game Parade: courage game', yen: 3000, gain: { courage: 4 }, weekdays: [TU, FR] },
  {
    id: 'bigeater',
    name: "Wilduck Burger: Big Eater Challenge (Elizabeth's request)",
    yen: 1800,
    gain: { academics: 4, charm: 4, courage: 4 },
    from: '2009-05-10',
    weekdays: [MO, TU, WE, FR, SA, SU],
    eveningOnly: true,
    once: true,
    stat: ['courage', 4],
  },
  {
    id: 'mystery',
    name: 'Wilduck Burger: Mystery Burger',
    yen: 1000,
    gain: { courage: 3 },
    weekdays: [SU, MO, TU, WE, FR, SA],
  },
  {
    id: 'karaoke',
    name: 'Mandragora: solo karaoke',
    yen: 800,
    gain: { courage: 2 },
    weekdays: [MO, TU, WE, TH, FR, SA],
  },
  {
    id: 'wilduck',
    name: 'Wilduck Burger: weekend set',
    yen: 1200,
    gain: { courage: 4 },
    weekdays: [SA, SU],
    eveningOnly: true,
    after: 'bigeater',
  },
  software('ghoul', 'Typin Ghoul', 1200, 'courage'),
  software('othello', 'Animal Othello', 1200, 'courage'),
  software('revenge', 'Revenge site note', 500, 'courage', '2009-06-23'),
];

// ---- Calendar -------------------------------------------------------------

export const END = '2010-01-30';

function range(from: string, to: string): string[] {
  const out: string[] = [];
  for (let t = Date.parse(`${from}T00:00Z`); t <= Date.parse(`${to}T00:00Z`); t += 864e5)
    out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

const DAYS_OFF = new Set([
  '2009-04-29',
  '2009-05-04',
  '2009-05-05',
  ...range('2009-08-03', '2009-08-31'),
  ...range('2009-09-21', '2009-09-23'),
  '2009-11-23',
  '2009-12-23',
  ...range('2009-12-28', '2010-01-07'),
  '2010-01-11',
]);
/** Exams and the week before them. Mitsuru is the one school link open in the week before. */
const EXAM_WEEKS = new Set([
  ...range('2009-05-11', '2009-05-16'),
  ...range('2009-05-18', '2009-05-22'),
  ...range('2009-07-08', '2009-07-17'),
  ...range('2009-10-06', '2009-10-16'),
  ...range('2009-12-07', '2009-12-12'),
  ...range('2009-12-14', '2009-12-18'),
]);

/** Daytime already spoken for by the story. */
const DAY_BLOCKED = new Map<string, string>();
const block = (map: Map<string, string>, why: string, ...dates: string[]) =>
  dates.forEach((d) => map.set(d, why));
block(
  DAY_BLOCKED,
  'Story',
  ...range('2009-04-07', '2009-04-20'),
  '2009-05-01',
  '2009-06-20',
  '2009-07-18',
  '2009-07-23',
  '2009-08-16',
  '2009-09-02',
  '2009-11-04',
  '2009-11-05',
  '2009-11-09',
  '2009-12-03',
  '2010-01-01',
  '2010-01-21',
);
block(DAY_BLOCKED, 'Kenji asks you out (rank 1)', '2009-04-22');
block(
  DAY_BLOCKED,
  'Full moon operation',
  '2009-05-09',
  '2009-06-08',
  '2009-07-07',
  '2009-08-06',
  '2009-09-05',
  '2009-10-04',
  '2009-11-03',
  '2009-12-31',
);
block(
  DAY_BLOCKED,
  'Exams',
  ...range('2009-05-18', '2009-05-22'),
  ...range('2009-07-14', '2009-07-17'),
  ...range('2009-10-13', '2009-10-16'),
  ...range('2009-12-14', '2009-12-18'),
);
block(DAY_BLOCKED, 'School trip', ...range('2009-07-20', '2009-07-22'), ...range('2009-11-17', '2009-11-20'));
block(DAY_BLOCKED, 'Track training', ...range('2009-07-27', '2009-08-02'));
block(DAY_BLOCKED, 'Summer school', ...range('2009-08-10', '2009-08-15'));
block(DAY_BLOCKED, 'Typhoon and recovery', ...range('2009-09-18', '2009-09-20'));
block(DAY_BLOCKED, 'Internship', ...range('2009-11-24', '2009-11-27'));
block(DAY_BLOCKED, "Shinjiro's memorial", '2009-10-05');

const EVENING_BLOCKED = new Set([
  ...range('2009-04-07', '2009-04-20'),
  '2009-05-09',
  '2009-06-08',
  '2009-06-13',
  '2009-07-07',
  '2009-08-06',
  '2009-09-05',
  '2009-10-04',
  '2009-11-03',
  '2009-11-04',
  '2009-12-31',
  ...range('2009-05-18', '2009-05-22'),
  ...range('2009-07-14', '2009-07-17'),
  ...range('2009-10-13', '2009-10-16'),
  ...range('2009-12-14', '2009-12-18'),
  ...range('2009-07-20', '2009-07-22'),
  ...range('2009-08-10', '2009-08-14'),
  '2009-08-16',
  ...range('2009-09-18', '2009-09-20'),
  ...range('2009-11-17', '2009-11-19'),
  ...range('2009-11-24', '2009-11-26'),
]);

const NO_TARTARUS = new Set([
  '2009-04-29',
  '2009-05-05',
  '2009-05-16',
  '2009-05-17',
  '2009-05-25',
  '2009-05-30',
  '2009-06-01',
  ...range('2009-06-09', '2009-06-12'),
  '2009-06-21',
  '2009-06-28',
  ...range('2009-07-08', '2009-07-13'),
  '2009-07-19',
  '2009-07-23',
  '2009-07-29',
  '2009-08-02',
  '2009-08-07',
  '2009-08-15',
  ...range('2009-09-06', '2009-09-09'),
  '2009-10-05',
  '2009-10-06',
  '2009-10-12',
  '2009-11-05',
  '2009-11-20',
  '2009-11-22',
  '2009-11-30',
  ...range('2009-12-02', '2009-12-13'),
]);
export const FULL_MOONS = [
  '2009-05-09',
  '2009-06-08',
  '2009-07-07',
  '2009-08-06',
  '2009-09-05',
  '2009-10-04',
  '2009-11-03',
  '2009-12-02',
  '2009-12-31',
  '2010-01-31',
];

const md = (s: string) => s.split(' ').map((d) => (d < '04' ? `2010-${d}` : `2009-${d}`));
const QUESTIONS = new Set(
  md(
    '04-27 05-06 05-13 05-15 06-15 06-17 06-22 06-25 06-29 07-03 07-08 07-09 07-10 07-11 09-01 09-10 09-11 09-14 09-26 10-07 10-10 10-19 10-22 10-26 10-30 11-07 11-12 11-30 12-07 12-09 12-11 12-22 01-08 01-18',
  ),
);
const STAY_AWAKE = new Set(
  md(
    '04-21 04-30 05-11 05-16 05-25 05-28 05-29 06-02 06-10 07-13 07-25 09-12 09-24 09-28 10-01 10-03 10-09 10-23 10-29 11-09 11-14 11-16 11-21 12-12 12-21 12-24 12-26 01-12 01-15 01-22 01-25 01-28',
  ),
);
/** Only offered after school on the day after exploring Tartarus, so the engine decides when it applies. */
export const MEDICINE: Bonus = {
  text: "Take Mr. Edogawa's medicine at the nurse's office",
  gain: { courage: 2 },
};
/** Results day: [academics tier for top of class, tier for top ten, day whose stats count]. */
export const EXAM_RESULTS: Record<string, [number, number, string]> = {
  '2009-05-25': [3, 2, '2009-05-18'],
  '2009-07-24': [4, 3, '2009-07-17'],
  '2009-10-19': [5, 4, '2009-10-12'],
  '2009-12-21': [6, 5, '2009-12-14'],
};

export interface Bonus {
  text: string;
  gain: Partial<Record<Stat, number>>;
}
export interface Day {
  date: string;
  weekday: number;
  dayBlocked?: string;
  eveningBlocked: boolean;
  tartarus: boolean;
  auto: Bonus[];
  nurse: boolean; // the nurse's office can be visited after school
  open: Set<LinkId>; // links whose calendar allows this day
  setupOpen: Set<LinkId>;
}

export const DAYS: Day[] = range('2009-04-07', END).map((date) => {
  const weekday = new Date(`${date}T00:00Z`).getUTCDay();
  const off = weekday === 0 || DAYS_OFF.has(date);
  const exam = EXAM_WEEKS.has(date);
  const auto: Day['auto'] = [];
  if (STAY_AWAKE.has(date)) auto.push({ text: 'Stay awake in class', gain: { academics: 2 } });
  if (QUESTIONS.has(date)) auto.push({ text: "Answer the teacher's question correctly", gain: { charm: 2 } });
  if (DAY_BLOCKED.get(date) === 'Summer school') auto.push({ text: 'Summer school', gain: { academics: 3 } });
  const open = new Set<LinkId>();
  const setupOpen = new Set<LinkId>();
  for (const l of LINKS) {
    const blocked = l.slot === 'day' ? DAY_BLOCKED.has(date) : EVENING_BLOCKED.has(date);
    if (
      !blocked &&
      date >= l.from &&
      !l.notOn?.includes(date) &&
      !(l.school && (off || (exam && !l.beforeExams))) &&
      (l.weekdays.includes(weekday) || l.extraDates?.includes(date))
    )
      open.add(l.id);
    const s = l.setup;
    const setupBlocked = s?.when === 'day' ? DAY_BLOCKED.has(date) : EVENING_BLOCKED.has(date);
    if (s && !setupBlocked && date >= s.from && !(s.school && (off || exam)) && s.days.includes(weekday))
      setupOpen.add(l.id);
  }
  return {
    date,
    weekday,
    dayBlocked: DAY_BLOCKED.get(date),
    eveningBlocked: EVENING_BLOCKED.has(date),
    tartarus: !EVENING_BLOCKED.has(date) && !NO_TARTARUS.has(date),
    auto,
    nurse: !off && !DAY_BLOCKED.has(date),
    open,
    setupOpen,
  };
});
export const isDayOff = (d: Day) => d.weekday === 0 || DAYS_OFF.has(d.date);
