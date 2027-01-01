import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canRank,
  initial,
  hasExtras,
  rate,
  run,
  search,
  defaultWeights,
  type PlanDay,
  type Start,
} from '../src/engine.ts';
import { canCarry, MOON_LEVELS, WEAKEST } from '../src/arcana.ts';
import { bring, personaList } from '../src/describe.ts';
import { CHAIN, EPISODES, episodeOpen } from '../src/episodes.ts';
import { POINTS } from '../src/points.ts';
import { modPlan } from '../src/modplan.ts';
import { CHRISTMAS_EVE, ROMANCES, ROMANCE_ANSWERS, type RomanceId } from '../src/romance.ts';
import { fakeSave } from './fake-save.ts';
import { LINK_ANSWERS } from '../src/answers.ts';
import {
  ACTIVITIES,
  DAYS,
  LINKS,
  RULE,
  answerPoints,
  pointsNeeded,
  tier,
  type LinkId,
  type Stat,
} from '../src/rules.ts';
import { decrypt, readSave, SaveError } from '../src/save.ts';

const fresh: Start = {
  date: '2009-04-21',
  next: 'day',
  yen: 5000,
  level: 1,
  stats: { academics: 0, charm: 0, courage: 0 },
  links: {},
};

const KEY = Buffer.from('ae5zeitaix1joowooNgie3fahP5Ohph');
const encrypt = (b: Uint8Array) =>
  b.map((v, i) => (((v >> 4) & 3) | ((v & 3) << 4) | (v & 0xcc)) ^ KEY[i % KEY.length]);

test('reads plain and encrypted saves the same way', () => {
  const plain = fakeSave({ 5306: (10 << 16) | 2, 5356: 41, 5358: 16, 5360: 30, 7261: 12345 });
  const a = readSave(plain);
  assert.equal(a.date, '2009-06-09');
  assert.equal(a.playerLevel, 17);
  assert.equal(a.playSeconds, 100);
  assert.equal(a.timeOfDay, 'Night');
  assert.deepEqual(a.links.magician, { rank: 2, points: 10 });
  assert.deepEqual(a.stats, { academics: 41, charm: 16, courage: 30 });
  assert.equal(a.yen, 12345);
  assert.deepEqual(readSave(encrypt(plain)), a);
});
test('reads introduction progress and exam results from the flags', () => {
  const community = (id: number) => ({ word: 103 + (id >>> 5), bit: 1 << (id & 31) });
  const [one, two] = [community(513), community(514)];
  assert.equal(one.word, two.word);
  const s = readSave(
    fakeSave({
      [one.word]: one.bit | two.bit,
      [4 + (50 >>> 5)]: 1 << (50 & 31),
      [202 + (444 >>> 5)]: 1 << (444 & 31),
    }),
  );
  assert.equal(s.setups.justice, 2);
  assert.equal(s.setups.moon, 0);
  assert.equal(s.examBonus, 1.51);
  assert.deepEqual(s.done, ['wakatsu']);
});
test('works out which dorm PC software was used from what the net cafe has left', () => {
  // Etiquette, diet, language, othello, ghoul and the revenge site note, in the save's own form.
  const shop = (left: number[]) =>
    Object.fromEntries(
      [0x415e, 0x415f, 0x4162, 0x4164, 0x4165, 0x4174].map((id, i) => [
        17140 + i,
        ((0x0100 | left[i]) << 16) | id,
      ]),
    );
  const used = (left: number[], pcUses: number, bag = {}) =>
    readSave(fakeSave({ ...shop(left), [422 + 182]: pcUses, ...bag })).usedSoftware;
  assert.deepEqual(used([1, 1, 1, 1, 1, 1], 0), []);
  assert.deepEqual(used([1, 1, 1, 1, 1, 1], 1), ['cram']);
  assert.deepEqual(used([0, 0, 0, 1, 1, 1], 4)?.sort(), ['cram', 'diet', 'etiquette', 'language']);
  // Bought but still in the bag, so not used yet. Virtual Diet is item 0xf5f.
  assert.deepEqual(used([1, 0, 1, 1, 1, 1], 0, { [5372 + (0xf5f >>> 2)]: 1 << 24 }), []);
  // Without the stock there is no telling, so the player is asked.
  assert.equal(readSave(fakeSave({ [422 + 182]: 2 })).usedSoftware, undefined);
});
test('counts dorm PC sessions and spots software still in the bag', () => {
  // Virtual Diet is item 0xf5f, one byte per item, four to a word.
  const s = readSave(fakeSave({ [422 + 182]: 2, [5372 + (0xf5f >>> 2)]: 1 << 24 }));
  assert.equal(s.pcUses, 2);
  assert.deepEqual(s.unusedSoftware, ['diet']);
});
test('rejects files that are not saves', () => {
  assert.throws(() => decrypt(new Uint8Array(4096)), SaveError);
  assert.throws(() => readSave(new Uint8Array(3)), SaveError);
  assert.throws(() => readSave(fakeSave({ 5306: 99 })), SaveError);
});

/** Stats going into a slot: the day's final stats, less whatever was earned from that slot on. */
function before(p: PlanDay, when: 'day' | 'evening') {
  const stats = { ...p.stats };
  for (const a of when === 'day' ? [p.day, p.evening] : [p.evening])
    if (a?.kind === 'activity')
      for (const [k, v] of Object.entries(ACTIVITIES.find((x) => x.id === a.id)!.gain)) stats[k as Stat] -= v;
  return stats;
}
test('secret menus need the right stat', () => {
  const need = (id: string) => ACTIVITIES.find((a) => a.id === id)!.stat;
  assert.deepEqual(need('wakatsu2'), ['charm', 3]);
  assert.deepEqual(need('hagakure2'), ['courage', 3]);
});
test('every step of a plan is legal when checked separately', () => {
  const { result } = search(fresh, { tartarusPerMoon: 2, personas: true, reserved: ['2009-05-12'] }, 1500);
  const rank: Record<string, number> = Object.fromEntries(LINKS.map((l) => [l.id, 0]));
  let stats = { ...fresh.stats };
  const done = new Set<string>();
  let nights = 0;
  for (const p of result.days) {
    const d = DAYS.find((x) => x.date === p.date)!;
    if (p.date === '2009-04-22') rank.magician = 1;
    if (p.date === '2009-05-12') assert.equal(p.day?.kind, 'reserved');
    for (const [when, a] of [
      ['day', p.day],
      ['evening', p.evening],
    ] as const) {
      if (!a) continue;
      if (when === 'day' ? d.dayBlocked : d.eveningBlocked) assert.equal(a.kind, 'story', p.date);
      if (a.kind === 'rank') {
        const l = RULE[a.link];
        assert.ok(l.weekdays.includes(d.weekday) || l.extraDates?.includes(p.date), `${p.date} ${a.link}`);
        assert.ok(p.date >= l.from);
        assert.equal(l.slot, when);
        assert.equal(a.to, rank[a.link] + 1);
        if (l.stat) assert.ok(tier(l.stat[0], p.stats[l.stat[0]]) >= l.stat[1], `${p.date} ${a.link} stat`);
        if (l.link) assert.ok(rank[l.link[0]] >= l.link[1], `${p.date} ${a.link} needs ${l.link}`);
        rank[a.link]++;
      }
      if (a.kind === 'boost')
        assert.ok(rank[a.link] > 0 && rank[a.link] < 10 && pointsNeeded(a.link, rank[a.link]) > 0);
      if (a.kind === 'activity') {
        const x = ACTIVITIES.find((y) => y.id === a.id)!;
        assert.ok(!x.weekdays || x.weekdays.includes(d.weekday));
        assert.ok(!x.dates || x.dates.includes(p.date));
        if (x.once) assert.ok(!done.has(x.id));
        if (x.after) assert.ok(done.has(x.after));
        if (x.stat)
          assert.ok(tier(x.stat[0], before(p, when)[x.stat[0]]) >= x.stat[1], `${p.date} ${x.id} stat`);
        if (when === 'day') assert.ok(!x.eveningOnly);
        if (!x.regularOn || (when === 'evening' && x.regularOn.includes(d.weekday))) done.add(x.id);
      }
      if (a.kind === 'tartarus') {
        assert.ok(d.tartarus);
        nights++;
      }
    }
    for (const k of ['academics', 'charm', 'courage'] as const) assert.ok(p.stats[k] >= stats[k]);
    stats = p.stats;
  }
  assert.deepEqual(rank, result.ranks);
  assert.ok(nights >= 16);
  assert.equal(result.missing, 0);
});
test('never spends yen it does not have before the first Tartarus night', () => {
  const r = run({ ...fresh, yen: 700 }, { tartarusPerMoon: 1, personas: true }, defaultWeights(), true);
  let spent = 0;
  for (const p of r.days) {
    if (p.evening?.kind === 'tartarus') break;
    for (const a of [p.day, p.evening]) if (a?.kind === 'activity') spent += a.yen;
  }
  assert.ok(spent <= 700);
});
test('links are closed on the days the game closes them', () => {
  const open = (date: string, id: LinkId) => DAYS.find((d) => d.date === date)!.open.has(id);
  // The week before the December exams is Mitsuru's alone among school links.
  for (const day of ['07', '09', '11']) {
    assert.ok(!open(`2009-12-${day}`, 'emperor'));
    assert.ok(open(`2009-12-${day}`, 'empress'));
  }
  assert.ok(!open('2009-12-16', 'empress'));
  // September 21 to 23 are holidays, so school links are closed and Maya is around.
  assert.ok(
    !open('2009-09-22', 'temperance') && !open('2009-09-23', 'strength') && open('2009-09-22', 'hermit'),
  );
  assert.ok(!open('2009-11-13', 'emperor') && open('2009-11-16', 'emperor'));
  assert.ok(open('2009-12-21', 'empress') && !open('2010-01-18', 'empress') && open('2010-01-19', 'empress'));
});
test('Mamoru and Mutatsu need Courage 4, and Mitsuru needs a top exam result', () => {
  assert.deepEqual(RULE.star.stat, ['courage', 4]);
  assert.deepEqual(RULE.tower.setup!.stat, ['courage', 4]);
  const genius: Start = { ...fresh, stats: { academics: 230, charm: 100, courage: 80 } };
  const day = DAYS.find((d) => d.date === '2009-11-21')!;
  assert.ok(canRank(initial({ ...genius, examBonus: 1.51 }), day, 'empress'));
  assert.ok(!canRank(initial({ ...genius, examBonus: 1.21 }), day, 'empress'));
});
test('points needed match the game table where sources used to differ', () => {
  // Index i holds the points needed for rank i + 2.
  assert.equal(POINTS.chariot[5][0], 15);
  assert.equal(POINTS.lovers[4][0], 0);
  assert.equal(POINTS.priestess[8][0], 55);
  assert.equal(POINTS.temperance[6][0], 10);
});
test('late starts are reported as incomplete, not as success', () => {
  const r = search({ ...fresh, date: '2009-11-01' }, { tartarusPerMoon: 1, personas: true }, 300).result;
  assert.ok(r.missing > 0);
});

test("Mr. Edogawa's medicine is only planned on school days after a Tartarus night", () => {
  const medicine = (p: PlanDay) => p.auto.some((x) => x.includes('Edogawa'));
  // Fixed priorities, because some good routes never need the medicine.
  const { days } = run(fresh, { tartarusPerMoon: 5, personas: true }, defaultWeights(), true);
  assert.ok(days.some(medicine));
  days.forEach((p, i) => {
    const d = DAYS.find((x) => x.date === p.date)!;
    const climbed = days[i - 1]?.evening?.kind === 'tartarus';
    if (medicine(p)) assert.ok(climbed && d.nurse, p.date);
    else if (climbed && d.nurse) assert.equal(tier('courage', p.stats.courage), 6, p.date);
  });
  const without = run(fresh, { tartarusPerMoon: 0, personas: true }, defaultWeights(), true);
  assert.ok(!without.days.some(medicine));
});

test('finished plans say what to answer', () => {
  const { result } = search(fresh, { tartarusPerMoon: 2, personas: true }, 300);
  const day = (date: string) => result.days.find((d) => d.date === date)!;
  assert.deepEqual(day('2009-04-27').classAnswer, { option: 1, text: 'A' });
  assert.equal(day('2009-05-22').classAnswer?.text, 'Jomon');
  for (const d of result.days)
    for (const a of [d.day, d.evening]) if (a?.kind === 'rank') assert.ok(Array.isArray(a.answers), d.date);
  const kazushi = result.days
    .map((d) => d.day)
    .find((a) => a?.kind === 'rank' && a.link === 'chariot' && a.to === 1);
  assert.ok(kazushi?.kind === 'rank' && kazushi.answers!.flat().some((x) => x.why));
});
test('listed answers add up to the points the solver counts on', () => {
  for (const [id, scenes] of Object.entries(LINK_ANSWERS))
    for (const [rank, questions] of Object.entries(scenes))
      assert.equal(
        questions.reduce((n, q) => n + q[0][2], 0),
        answerPoints(id as LinkId, Number(rank), 1),
        `${id} ${rank}`,
      );
});

test('romance answers mark each fork and add up to the points used', () => {
  for (const { id, forks } of ROMANCES) {
    const marked = Object.entries(ROMANCE_ANSWERS[id])
      .filter(([, qs]) => qs.flat().some((c) => /romance$/.test(c[3] ?? '')))
      .map(([rank]) => Number(rank));
    assert.deepEqual(marked, [...forks, 8], id);
    for (const [rank, questions] of Object.entries(ROMANCE_ANSWERS[id]))
      assert.equal(
        questions.reduce((n, q) => n + q[0][2], 0),
        answerPoints(id, Number(rank), 1, true),
        `${id} ${rank}`,
      );
  }
});
test('every romance fits beside every link, with its date and only its own romance answers', () => {
  for (const { id, christmasRank } of ROMANCES) {
    const opt = { tartarusPerMoon: 2, personas: true, romance: id, christmas: true };
    const { result } = search(fresh, opt, 2500);
    assert.equal(result.missing, 0, id);
    assert.equal(result.christmas, christmasRank ? true : undefined, id);
    let rank = 0;
    for (const d of result.days)
      for (const a of [d.day, d.evening]) {
        if (a?.kind === 'date') {
          assert.equal(d.date, CHRISTMAS_EVE);
          assert.equal(a.link, id);
          assert.ok(rank >= christmasRank!, `${id} is only rank ${rank}`);
        }
        if (a?.kind !== 'rank') continue;
        if (a.link === id) rank = a.to;
        const whys = a.answers!.flat().map((x) => x.why ?? '');
        assert.ok(!whys.some((x) => (a.link === id ? /friendship/ : /romance/).test(x)), `${id} ${a.link}`);
      }
    const eve = result.days.find((d) => d.date === CHRISTMAS_EVE)!;
    if (christmasRank) assert.ok(eve.day?.kind === 'date' && eve.evening?.kind === 'date');
  }
});
test('no date unless asked for, or when the rank is out of reach', () => {
  const opt = { tartarusPerMoon: 1, personas: true, romance: 'empress' as RomanceId };
  const without = run(fresh, opt, defaultWeights(), true);
  assert.equal(without.christmas, undefined);
  assert.ok(without.days.every((d) => d.day?.kind !== 'date'));
  const late = { ...fresh, date: '2009-12-20', stats: { academics: 230, charm: 100, courage: 80 } };
  const missed = run(late, { ...opt, christmas: true }, defaultWeights(), true);
  assert.equal(missed.christmas, false);
  assert.ok(missed.days.every((d) => d.day?.kind !== 'date'));
  const after = run({ ...late, date: '2009-12-25' }, { ...opt, christmas: true }, defaultWeights());
  assert.equal(after.christmas, undefined);
});
test('a date or episode that was asked for is never traded for link ranks', () => {
  // Early December with far more ranks left than days, so every day spent on the date costs other links.
  const start: Start = {
    ...fresh,
    date: '2009-12-01',
    yen: 200000,
    level: 60,
    stats: { academics: 230, charm: 100, courage: 80 },
    links: {
      ...Object.fromEntries(LINKS.map((l) => [l.id, { rank: 5, points: 0 }])),
      empress: { rank: 7, points: 0 },
    },
  };
  const opt = { tartarusPerMoon: 1, personas: true, romance: 'empress' as RomanceId };
  const { result } = search(start, { ...opt, christmas: true }, 1500);
  assert.ok(result.missing > 0);
  assert.equal(result.christmas, true);

  assert.ok(hasExtras(result));
  // One day isn't enough for the two ranks she still needs.
  const missed = run({ ...start, date: '2009-12-23' }, { ...opt, christmas: true }, defaultWeights());
  assert.equal(missed.christmas, false);
  assert.ok(!hasExtras(missed));
});
test('a route with everything asked for beats any other, and link ranks give way before extras', () => {
  const best = {
    missedExtras: 0,
    missing: 0,
    unfinished: 0,
    skippedClimbs: 0,
    slack: 19,
    spareDays: 100,
    spent: 0,
  };
  // Everything asked for, but the worst of everything else.
  const rough = { ...best, skippedClimbs: 50, slack: 0, spareDays: 0, spent: 2_000_000 };
  const oneRankShort = { ...best, missing: 1, unfinished: 1 };
  const noLinks = { ...rough, missing: 190, unfinished: 19 };
  const oneExtraShort = { ...best, missedExtras: 1 };
  const order = [best, rough, oneRankShort, noLinks, oneExtraShort].map(rate);
  assert.deepEqual(
    order,
    [...order].sort((a, b) => b - a),
  );
  assert.equal(new Set(order).size, order.length);
});
test('reads romance flags from the save', () => {
  const words: Record<number, number> = {};
  for (const id of [337, 346, 350, 353]) words[103 + (id >>> 5)] |= 1 << (id & 31);
  const s = readSave(fakeSave(words));
  assert.deepEqual(s.dating, ['empress']);
  assert.deepEqual(s.romanceOpen.sort(), ['aeon', 'empress', 'lovers', 'strength']);
  assert.deepEqual(readSave(fakeSave({ 5306: 1 })).romanceOpen, []);
});

test('ticked Linked Episodes run in order, inside their windows, alongside every link', () => {
  const episodes = EPISODES.map((c) => c.id);
  const { result } = search(fresh, { tartarusPerMoon: 2, personas: true, episodes }, 4000);
  assert.equal(result.missing, 0);
  assert.equal(result.missingEpisodes, 0);
  const seen: Record<string, number> = {};
  for (const d of result.days) {
    const day = DAYS.find((x) => x.date === d.date)!;
    const today = [
      ...[d.day, d.evening].flatMap((a) =>
        a?.kind === 'episode' ? [{ ...a, slot: a === d.day ? 'day' : 'evening' }] : [],
      ),
      ...(d.freeEpisodes ?? []).map((e) => ({ ...e, slot: 'free' })),
    ];
    for (const e of today) {
      const episode = CHAIN[e.who].episodes[e.number - 1];
      assert.equal(e.number, (seen[e.who] ?? 0) + 1, `${d.date} ${e.who}`);
      assert.ok(episodeOpen(episode, d.date, day.weekday), `${d.date} ${e.who} ${e.number}`);
      assert.equal(e.slot, episode.free ? 'free' : CHAIN[e.who].slot);
      seen[e.who] = e.number;
    }
  }
  assert.deepEqual(seen, Object.fromEntries(episodes.map((id) => [id, 5])));
});
test('episodes are left alone unless asked for, and saved progress is respected', () => {
  const opt = { tartarusPerMoon: 1, personas: true };
  const none = run(fresh, opt, defaultWeights(), true);
  assert.ok(
    none.days.every((d) => d.day?.kind !== 'episode' && d.evening?.kind !== 'episode' && !d.freeEpisodes),
  );
  const some = run(
    { ...fresh, episodes: { junpei: 1 } },
    { ...opt, episodes: ['junpei'] },
    defaultWeights(),
    true,
  );
  const first = some.days.find((d) => d.day?.kind === 'episode')!;
  assert.ok(first.date >= '2009-08-09' && first.day?.kind === 'episode' && first.day.number === 2);
  const s = readSave(fakeSave({ [422 + 133]: 2, [202 + (208 >>> 5)]: 1 << (208 & 31) }));
  assert.equal(s.episodes.junpei, 2);
  assert.deepEqual(s.closedEpisodes, ['akihiko']);
});

test('the mod plan file is plain ASCII with one block per day', () => {
  const { result } = search(fresh, { tartarusPerMoon: 2, personas: true }, 300);
  const text = modPlan(result);
  assert.match(text, /^[\n\x20-\x7e]+$/);
  assert.equal(text.match(/^@/gm)!.length, result.days.length);
  for (const line of text.trimEnd().split('\n')) assert.match(line, /^(@\d{4}-\d\d-\d\d|[TCDEN-] .+)$/);
  assert.doesNotMatch(text, /, yen|\ba [AEIOU]\w+ Persona/);
  assert.match(text, /\d yen, /);
  assert.match(text, /@2009-05-06\nT Wed, May 6\nC "A pantograph"/);
});

test('only asks for a Persona the player could have by then', () => {
  const opt = { tartarusPerMoon: 2, personas: true };
  const { result } = search(fresh, opt, 1500);
  let asked = 0;
  for (const p of result.days)
    for (const a of [p.day, p.evening])
      if ((a?.kind === 'rank' || a?.kind === 'boost') && a.persona) {
        asked++;
        assert.ok(p.level >= WEAKEST[a.link]!.level, `${p.date} ${a.link} at level ${p.level}`);
      }
  assert.ok(asked > 0);
  for (let i = 1; i < result.days.length; i++) assert.ok(result.days[i].level >= result.days[i - 1].level);
  assert.ok(result.days.at(-1)!.level <= MOON_LEVELS.at(-1)!);
});
test('a Persona already in stock counts at any level', () => {
  assert.equal(canCarry('moon', 12), false);
  assert.equal(canCarry('moon', 14), true);
  assert.equal(canCarry('moon', 12, new Set<LinkId>(['moon'])), true);
  // Only Nozomi left, at rank 4 with rank 5 ready, as on May 16.
  const start: Start = {
    ...fresh,
    date: '2009-05-16',
    level: 12,
    links: {
      ...Object.fromEntries(LINKS.map((l) => [l.id, { rank: 10, points: 0 }])),
      moon: { rank: 4, points: 15 },
    },
  };
  const moonAt = (s: Start, before: string) =>
    run(s, { tartarusPerMoon: 0, personas: true }, defaultWeights(), true).days.some(
      (d) => d.date < before && d.day?.kind === 'rank' && d.day.link === 'moon' && d.day.persona,
    );
  assert.equal(moonAt(start, '2009-06-08'), false);
  assert.equal(moonAt({ ...start, held: ['moon'] }, '2009-06-08'), true);
});
test('reads which arcana are in stock', () => {
  // Gurulu in slot 1, Orpheus in slot 2, and an unused slot that still names Angel.
  const s = readSave(fakeSave({ 13090: (85 << 16) | 1, 13102: (64 << 16) | 1, 13114: 56 << 16 }));
  assert.deepEqual(s.held, ['moon']);
});
test('lists each arcana once, from the first day it is needed', () => {
  const { days } = run(fresh, { tartarusPerMoon: 2, personas: true }, defaultWeights(), true);
  const list = personaList(days);
  assert.equal(new Set(list.map((x) => x.link)).size, list.length);
  assert.deepEqual(
    list.map((x) => x.date),
    list.map((x) => x.date).sort(),
  );
  assert.equal(bring('moon'), 'Bring a Moon Persona (lowest: Gurulu, level 14)');
});
