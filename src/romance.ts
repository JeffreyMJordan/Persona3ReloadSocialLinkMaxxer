// Romance routes. Six links can end as a romance or a friendship, depending on a few answers.
// Everyone not chosen keeps the friendship answers in answers.ts.
import type { Choice } from './answers.ts';
import type { LinkId } from './rules.ts';

export type RomanceId = 'strength' | 'justice' | 'priestess' | 'lovers' | 'empress' | 'aeon';

export interface Romance {
  id: RomanceId;
  /** Ranks held when an earlier answer opens the route. The confession is always at rank 8. */
  forks: number[];
  /** Rank needed to be invited out on Christmas Eve. Aigis's link starts too late for it. */
  christmasRank?: number;
}
export const CONFESSION = 8;
export const CHRISTMAS_EVE = '2009-12-24';

export const ROMANCES: Romance[] = [
  { id: 'strength', forks: [2, 4, 6], christmasRank: 10 },
  { id: 'justice', forks: [4], christmasRank: 10 },
  { id: 'priestess', forks: [6], christmasRank: 9 },
  { id: 'lovers', forks: [4], christmasRank: 9 },
  { id: 'empress', forks: [7], christmasRank: 9 },
  { id: 'aeon', forks: [7] },
];
export const ROMANCE = Object.fromEntries(ROMANCES.map((r) => [r.id, r])) as Record<RomanceId, Romance>;

const OPENS = 'opens the romance';
const STARTS = 'starts the romance';

/** Scenes that differ from the friendship route, in the same format as LINK_ANSWERS. */
export const ROMANCE_ANSWERS: Record<RomanceId, Record<number, Choice[][]>> = {
  strength: {
    2: [[[2, "Don't worry about it", 5]], [[1, "I'm honored", 5, OPENS]]],
    4: [[[3, "It's because you teach so well", 10]], [[3, 'I trust whatever you decide Yuko', 5, OPENS]]],
    6: [[[1, 'Wanna make that true?', 0, OPENS]], [[2, 'Are you relieved?', 5]], [[1, "Let's do it", 15]]],
    7: [
      [
        [1, 'A boy', 5],
        [2, 'A girl', 5],
      ],
    ],
    8: [
      [[2, 'An instructor?', 15]],
      [[1, "It's because I love you", 5, STARTS]],
      [
        [1, 'I love you, Yuko', 5],
        [2, "It's not a dream", 5],
      ],
    ],
    9: [
      [
        [1, 'Is it important?', 5],
        [2, 'What is it?', 5],
      ],
      [
        [1, 'Yeah', 5],
        [2, 'Not really', 5],
      ],
      [[2, 'What does that mean?', 5]],
    ],
  },
  justice: {
    4: [
      [[1, "I'm all ears", 10]],
      [[1, "Yeah, she's in love", 15, OPENS]],
      [[1, 'Happy to help', 10]],
      [[1, 'Hold her hand', 15, 'kissing her here can set the link back']],
    ],
    8: [
      [[1, "Don't worry, she'll help us", 5]],
      [
        [1, 'Chihiro is innocent', 5],
        [2, 'You need to tell her yourself', 5],
      ],
      [[1, "What's gotten into you?", 5]],
      [[1, 'I feel the same, Chihiro', 0, STARTS]],
    ],
    9: [[[1, 'Thank you', 15]]],
  },
  priestess: {
    6: [[[3, "That's messed up", 5]], [[1, 'Is that the only reason?', 0, OPENS]]],
    7: [
      [
        [1, 'I believe in myself', 5],
        [2, "It's just my personality", 5],
        [3, "I've never thought about it", 5],
      ],
      [
        [1, 'Not at all', 5],
        [2, "We'll see each other in the dorm", 5],
      ],
    ],
    8: [[[1, 'I love you, Fuuka', 15, STARTS]]],
    9: [[[2, "I'm always here for you", 15]], [[1, 'I love them!', 15]]],
  },
  lovers: {
    4: [[[1, 'Her boyfriend', 0, OPENS]], [[1, "I'm sorry", 15]]],
    8: [[[2, '....', 15]], [[1, 'I love you', 0, STARTS]]],
    9: [[[1, 'Too late', 15]]],
  },
  empress: {
    7: [
      [
        [1, 'Vent all you want', 5],
        [2, "This isn't like you", 5],
      ],
      [[1, "That's up to you", 0, OPENS]],
      [[2, "Don't insult her father!", 15]],
      [[1, "Don't give in", 15]],
      [[2, 'You were awesome', 15]],
    ],
    8: [[[3, 'It made me happy', 15]], [[1, 'I love you too', 15, STARTS]]],
    9: [
      [
        [1, 'Impressive', 5],
        [2, 'Looks like fun', 5],
      ],
    ],
  },
  aeon: {
    7: [[[2, "I'm doing it now", 15]], [[1, "It's love", 0, OPENS]]],
    8: [[[1, "You're right", 15]], [[1, 'I love you, too', 0, STARTS]]],
    9: [],
  },
};

const isRomance = (id: LinkId): id is RomanceId => id in ROMANCE;

/** The romance version of a scene, or undefined if it plays the same on both routes. */
export const romanceScene = (id: LinkId, rank: number): Choice[][] | undefined =>
  isRomance(id) ? ROMANCE_ANSWERS[id][rank] : undefined;

/** Best points per question in a romance scene, in the same form as the POINTS table. */
export const romancePoints = (id: LinkId, rank: number): number[] | undefined =>
  romanceScene(id, rank)?.map((q) => q[0][2]);
