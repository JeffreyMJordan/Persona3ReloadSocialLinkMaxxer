// Reads a Persona 3 Reload save. Never writes one.
import { arcanaOf } from './arcana.ts';
import type { EpisodeId } from './episodes.ts';
import type { RomanceId } from './romance.ts';
import type { LinkId } from './rules.ts';

const KEY = new TextEncoder().encode('ae5zeitaix1joowooNgie3fahP5Ohph');
const GVAS = 'GVAS';

export interface SaveInfo {
  date: string; // ISO date inside the game's 2009-10 calendar
  timeOfDay: string;
  playerLevel: number;
  playSeconds: number;
  /** Arcana of the Personas in stock, leaving out those without a Social Link to plan. */
  held: LinkId[];
  yen: number;
  stats: { academics: number; charm: number; courage: number };
  links: Record<LinkId, { rank: number; points: number }>;
  /** Introduction steps finished before a link opens, such as Chihiro's three chats. */
  setups: Partial<Record<LinkId, number>>;
  examBonus: 1 | 1.21 | 1.51;
  /** Activities already done that unlock others, such as a first visit to a restaurant. */
  done: string[];
  /** How many times the dorm's shared PC has been used, and software bought but not used yet. */
  pcUses: number;
  unusedSoftware: string[];
  /** Software already run. Undefined if the save's shop stock can't be read, so the player has to say. */
  usedSoftware?: string[];
  /** Linked Episodes seen per character, and characters whose chain the game has closed. */
  episodes: Record<EpisodeId, number>;
  closedEpisodes: EpisodeId[];
  /** Links on the romance route so far, and those already dating. */
  romanceOpen: RomanceId[];
  dating: RomanceId[];
}

export class SaveError extends Error {}

const magic = (b: Uint8Array) => String.fromCharCode(...b.subarray(0, 4));

/** Steam saves are XORed with a repeating key, then have two bit pairs swapped. */
export function decrypt(input: Uint8Array): Uint8Array {
  if (magic(input) === GVAS) return input;
  const out = new Uint8Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const x = input[i] ^ KEY[i % KEY.length];
    out[i] = ((x >> 4) & 0x03) | ((x & 0x03) << 4) | (x & 0xcc);
  }
  if (magic(out) !== GVAS) throw new SaveError("This doesn't look like a Persona 3 Reload save.");
  return out;
}

// Word positions inside the game's flat SaveDataArea array (current save format).
const WORD = { academics: 5356, charm: 5358, courage: 5360, yen: 7261, firstLink: 5304 };

// Social Links are stored in Arcana order, two words apart.
const LINK_ORDER: LinkId[] = [
  'fool',
  'magician',
  'priestess',
  'empress',
  'emperor',
  'hierophant',
  'lovers',
  'chariot',
  'justice',
  'hermit',
  'fortune',
  'strength',
  'hangedMan',
  'death',
  'temperance',
  'devil',
  'tower',
  'star',
  'moon',
  'sun',
  'judgement',
  'aeon',
];

// Yes/no flags are packed 32 to a word. Each group starts at a fixed word.
// Names in the comments are the game's own, from the modding community's lists.
const EVENT_FLAGS = 4;
const COMMUNITY_FLAGS = 103;
const FIELD_FLAGS = 202;
// Counters sit in a block of their own, one word each.
const COUNTERS = 422;
const PC_USED = 182; // CNT_PC_USED
/** [progress counter, field flag for a chain that can't continue]: CNT_HUKABORI_* and FLD_*_LOCK. */
const EPISODE_PROGRESS: Record<EpisodeId, [number, number]> = {
  junpei: [133, 207],
  akihiko: [134, 208],
  koromaru: [135, 209],
  ken: [136, 210],
  shinjiro: [137, 211],
  ryoji: [168, 206],
};
/**
 * Software leaves the bag when it runs, so a copy still in the bag is unused.
 * These are positions in the one-byte-per-item bag.
 */
const ITEM_BAG = 5372;
const SOFTWARE_ITEMS: Record<string, number> = {
  etiquette: 0xf5e,
  diet: 0xf5f,
  cram: 0xf61,
  language: 0xf62,
  othello: 0xf64,
  ghoul: 0xf65,
  revenge: 0xf74,
};
/**
 * The net cafe's stock, one word per item: the item's ID in the low half, how many are left in the
 * low byte of the high half. Each program is sold once, so none left means it was bought.
 * Found by comparing 15 saves made before and after buying three programs.
 */
const SHOP = { first: 17140, last: 17170 };
/** An item's ID is its bag position, except that the bag packs the categories closer together. */
const itemId = (bag: number) => 0x4000 + bag - 0xe00;
const bagPosition = (id: number) => id - 0x4000 + 0xe00;
const FLAG = {
  examTop: 50, // EVT_EXAM_RESULT_TOP
  examGood: 51, // EVT_EXAM_RESULT_GOOD
  // Set once you've ordered from the secret menu. The flags for entering a shop don't show that you ate there.
  hagakureSecret: 443, // FLD_RAMEN_UNLOCK_DONE
  wakatsuSecret: 444, // FLD_DINER_UNLOCK_DONE
  bigEaterWon: 3465, // FLD_QUEST_019_EVENT_DONE
};
/** One flag per introduction step, in the same order as the steps in rules.ts. */
const SETUP_FLAGS: Partial<Record<LinkId, number[]>> = {
  hierophant: [469], // LOCATE_TREE
  justice: [513, 514, 515], // CONTACT_1ST, CONTACT_2ND, CONTACT_3RD
  hangedMan: [580], // OPEN_OK
  devil: [628, 630, 632], // PAYMENT_01, PAYMENT_02, PAYMENT_03
  tower: [645], // DELIVERYMISSION_SUCCESS
  moon: [679], // FOOD_OK, the step after the quiz
};

/**
 * [dating, an earlier answer opened the route, picked the answer that starts it]:
 * CMM_*_KOIBITO, CMM_*_KOIBITO_TRIGGER and CMM_*_KOIBITO_SELECT.
 */
const ROMANCE_FLAGS: Record<RomanceId, [number, number, number]> = {
  priestess: [336, 342, 348],
  empress: [337, 343, 349],
  lovers: [338, 344, 350],
  justice: [339, 345, 351],
  strength: [340, 346, 352],
  aeon: [341, 347, 353],
};

/** Persona stock: 12 slots of 12 words. The first word holds a used flag, then the Persona's ID. */
const STOCK = { first: 13090, slots: 12, words: 12 };

const ascii = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));

function indexOf(hay: Uint8Array, needle: Uint8Array, from = 0): number {
  outer: for (let i = hay.indexOf(needle[0], from); i !== -1; i = hay.indexOf(needle[0], i + 1)) {
    if (i + needle.length > hay.length) return -1;
    for (let j = 1; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
    return i;
  }
  return -1;
}

/** Value of a top-level 4-byte property such as Month or PlayTime. */
function int(b: Uint8Array, view: DataView, name: string, type: string): number {
  const head = ascii(`${name}\0`);
  const kind = ascii(`${type}\0`);
  const at = indexOf(b, head);
  // name, type length (4), type, size (4), array index (4), guid flag (1), value
  const value = at + head.length + 4 + kind.length + 9;
  if (at < 0 || indexOf(b, kind, at) !== at + head.length + 4 || value + 4 > b.length)
    throw new SaveError(`This save has no readable "${name}" field.`);
  return view.getUint32(value, true);
}

/** Programs that were bought and are no longer in the bag, plus the free one if it was run. */
function readUsedSoftware(
  w: (i: number) => number,
  quantity: (item: number) => number,
  pcUses: number,
): string[] | undefined {
  const gone = new Set<number>();
  const listed = new Set<number>();
  for (let i = SHOP.first; i <= SHOP.last; i++) {
    const id = w(i) & 0xffff;
    if (!id) continue;
    const bag = bagPosition(id);
    listed.add(id);
    if (((w(i) >>> 16) & 0xff) === 0 && quantity(bag) === 0) gone.add(id);
  }
  const sold = Object.entries(SOFTWARE_ITEMS).filter(([name]) => name !== 'cram');
  // Another game version may keep the stock elsewhere, so check that these are the items expected.
  if (!sold.every(([, bag]) => listed.has(itemId(bag)))) return undefined;
  const used = sold.filter(([, bag]) => gone.has(itemId(bag))).map(([name]) => name);
  // Digital Cram School is free and has no stock. A PC session the shop can't explain must be it.
  if (pcUses > gone.size && quantity(SOFTWARE_ITEMS.cram) === 0) used.unshift('cram');
  return used;
}

export function readSave(raw: Uint8Array): SaveInfo {
  if (raw.length < 1024) throw new SaveError('That file is too small to be a save.');
  const b = decrypt(raw);
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);

  const words = new Map<number, number>();
  const tag = ascii('SaveDataArea\0\x0f\0\0\0UInt32Property\0\x04\0\0\0');
  for (let at = indexOf(b, tag); at !== -1; at = indexOf(b, tag, at + tag.length)) {
    const p = at + tag.length;
    if (p + 9 > b.length) break;
    words.set(view.getUint32(p, true), view.getUint32(p + 5, true));
  }
  if (!words.size) throw new SaveError('This save has no game data in it.');
  const w = (i: number) => words.get(i) ?? 0;

  const flag = (group: number, id: number) => ((w(group + (id >>> 5)) >>> (id & 31)) & 1) === 1;

  const month = int(b, view, 'Month', 'IntProperty');
  const day = int(b, view, 'Day', 'IntProperty');
  const text = new TextDecoder('latin1').decode(b.subarray(0, 8192));
  const links = {} as SaveInfo['links'];
  LINK_ORDER.forEach((id, i) => {
    const v = w(WORD.firstLink + i * 2);
    links[id] = { rank: v & 0xffff, points: v >>> 16 };
  });
  const setups: SaveInfo['setups'] = {};
  for (const [id, flags] of Object.entries(SETUP_FLAGS))
    setups[id as LinkId] = flags.filter((f) => flag(COMMUNITY_FLAGS, f)).length;
  const done: string[] = [];
  if (flag(FIELD_FLAGS, FLAG.wakatsuSecret)) done.push('wakatsu');
  if (flag(FIELD_FLAGS, FLAG.hagakureSecret)) done.push('hagakure');
  if (flag(FIELD_FLAGS, FLAG.bigEaterWon)) done.push('bigeater');
  const quantity = (item: number) => (w(ITEM_BAG + (item >>> 2)) >>> ((item & 3) * 8)) & 0xff;
  const unusedSoftware = Object.keys(SOFTWARE_ITEMS).filter((id) => quantity(SOFTWARE_ITEMS[id]) > 0);
  const pcUses = w(COUNTERS + PC_USED);
  const usedSoftware = readUsedSoftware(w, quantity, pcUses);
  const chains = Object.entries(EPISODE_PROGRESS) as [EpisodeId, [number, number]][];
  const episodes = Object.fromEntries(
    chains.map(([id, [counter]]) => [id, Math.min(5, w(COUNTERS + counter))]),
  ) as SaveInfo['episodes'];
  const closedEpisodes = chains.filter(([, [, lock]]) => flag(FIELD_FLAGS, lock)).map(([id]) => id);
  const romances = Object.entries(ROMANCE_FLAGS) as [RomanceId, [number, number, number]][];
  const romanceOpen = romances
    .filter(([, flags]) => flags.some((f) => flag(COMMUNITY_FLAGS, f)))
    .map(([id]) => id);
  const dating = romances.filter(([, [on]]) => flag(COMMUNITY_FLAGS, on)).map(([id]) => id);
  const held = new Set<LinkId>();
  for (let i = 0; i < STOCK.slots; i++) {
    const v = w(STOCK.first + i * STOCK.words);
    const id = v & 1 ? arcanaOf(v >>> 16) : undefined;
    if (id) held.add(id);
  }
  const stats = { academics: w(WORD.academics), charm: w(WORD.charm), courage: w(WORD.courage) };

  // The array is unlabelled, so refuse numbers the game could never produce.
  const sane =
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= 31 &&
    Object.values(links).every((l) => l.rank <= 10) &&
    Object.values(stats).every((s) => s < 1000) &&
    w(WORD.yen) <= 9_999_999;
  if (!sane)
    throw new SaveError(
      'The save layout is not one this tool knows. It may be an Episode Aigis save or a newer game version.',
    );

  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${month >= 4 ? 2009 : 2010}-${pad(month)}-${pad(day)}`,
    timeOfDay: /ECldTimeZone::(\w+)/.exec(text)?.[1] ?? 'Unknown',
    playerLevel: int(b, view, 'PlayerLevel', 'UInt32Property'),
    playSeconds: Math.floor(int(b, view, 'PlayTime', 'UInt32Property') / 30),
    held: [...held],
    yen: w(WORD.yen),
    stats,
    links,
    setups,
    examBonus: flag(EVENT_FLAGS, FLAG.examTop) ? 1.51 : flag(EVENT_FLAGS, FLAG.examGood) ? 1.21 : 1,
    done,
    pcUses,
    unusedSoftware,
    usedSoftware,
    episodes,
    closedEpisodes,
    romanceOpen,
    dating,
  };
}
