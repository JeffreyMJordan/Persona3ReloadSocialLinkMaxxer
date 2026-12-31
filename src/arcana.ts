// Which arcana the player can carry, and from when.
//
// The game won't fuse a Persona above the player's level, so an arcana is out of reach until the level
// of its weakest Persona. Level is the only limit modelled: starting from Orpheus, Pixie, Apsaras and
// Nekomata, every Persona below can be fused by the time the player reaches its level.
import { FULL_MOONS, type LinkId } from './rules.ts';

/** Weakest Persona of each arcana, leaving out paid extras and ones the story or a request unlocks. */
export const WEAKEST: Partial<Record<LinkId, { name: string; level: number }>> = {
  magician: { name: 'Nekomata', level: 3 },
  priestess: { name: 'Apsaras', level: 2 },
  empress: { name: 'Leanan Sidhe', level: 21 },
  emperor: { name: 'Forneus', level: 7 },
  hierophant: { name: 'Omoikane', level: 7 },
  lovers: { name: 'Pixie', level: 2 },
  chariot: { name: 'Ara Mitama', level: 6 },
  justice: { name: 'Angel', level: 4 },
  hermit: { name: 'Onmoraki', level: 8 },
  fortune: { name: 'Fortuna', level: 15 },
  strength: { name: 'Valkyrie', level: 10 },
  hangedMan: { name: 'Inugami', level: 10 },
  temperance: { name: 'Nigi Mitama', level: 12 },
  devil: { name: 'Lilim', level: 8 },
  tower: { name: 'Eligor', level: 31 },
  star: { name: 'Neko Shogun', level: 17 },
  moon: { name: 'Gurulu', level: 14 },
  sun: { name: 'Yatagarasu', level: 24 },
  aeon: { name: 'Nidhoggr', level: 47 },
};

/**
 * The level guides recommend for each full moon, in the order of FULL_MOONS.
 * December has no full moon boss, so those two are evenly spaced guesses.
 */
export const MOON_LEVELS = [10, 16, 24, 31, 39, 46, 54, 61, 68, 76];
if (MOON_LEVELS.length !== FULL_MOONS.length) throw new Error('Every full moon needs a level.');

/** The game's Persona ID numbers by arcana, for reading the ones held in a save. */
const IDS: Partial<Record<LinkId, number[]>> = {
  magician: [66, 70, 94, 108, 109, 117, 144, 162, 200, 302, 311],
  priestess: [43, 73, 75, 97, 112, 148, 149, 192, 305, 314],
  empress: [47, 71, 113, 153, 175, 189, 201, 306, 315],
  emperor: [58, 61, 79, 126, 139, 154, 161, 170, 304, 313],
  hierophant: [62, 90, 102, 125, 134, 163, 167, 180],
  lovers: [77, 80, 91, 111, 129, 132, 140, 156, 198, 303, 312],
  chariot: [45, 60, 76, 89, 104, 122, 135, 182, 301, 310],
  justice: [35, 50, 56, 123, 136, 155, 164, 185, 307, 316],
  hermit: [44, 67, 82, 84, 124, 138, 145, 187, 199],
  fortune: [39, 83, 86, 100, 146, 160, 196, 197],
  strength: [37, 52, 68, 101, 105, 151, 173, 178, 195],
  hangedMan: [38, 48, 51, 63, 127, 166, 168, 177],
  temperance: [57, 88, 114, 119, 142, 159, 181, 194],
  devil: [42, 49, 92, 150, 152, 169, 186, 202, 203],
  tower: [55, 81, 103, 110, 118, 158, 174, 176, 319],
  star: [69, 72, 74, 95, 120, 143, 171, 205, 308, 317],
  moon: [78, 85, 99, 121, 130, 131, 147, 191, 320],
  sun: [36, 53, 87, 98, 107, 172, 190],
  aeon: [40, 54, 141, 184],
};
const ARCANA = new Map(Object.entries(IDS).flatMap(([id, list]) => list.map((n) => [n, id as LinkId])));
export const arcanaOf = (persona: number) => ARCANA.get(persona);

export const canCarry = (id: LinkId, level: number, held?: ReadonlySet<LinkId>) =>
  !!held?.has(id) || level >= (WEAKEST[id]?.level ?? 0);
