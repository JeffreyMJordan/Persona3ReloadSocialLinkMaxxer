import { activityById, type Action, type Options, type PlanDay, type Result, type Start } from './engine.ts';
import { CHAIN, EPISODES, type EpisodeChain, type EpisodeId } from './episodes.ts';
import {
  ACTIVITIES,
  END,
  FULL_MOONS,
  LINKS,
  RULE,
  STATS,
  STAT_TIERS,
  STORY_LINKS,
  tier,
  type LinkId,
} from './rules.ts';
import { CHRISTMAS_EVE, CONFESSION, ROMANCE, ROMANCES, type RomanceId } from './romance.ts';
import { readSave, SaveError, type SaveInfo } from './save.ts';

import { WEAKEST } from './arcana.ts';
import { bring, describe, extras, personaList, yen } from './describe.ts';
import { modPlan } from './modplan.ts';
import { startWorker } from './spawn.ts';

const SOFTWARE = 'Dorm PC software: ';
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, text = '', cls = '') => {
  const n = document.createElement(tag);
  n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const fmt = (d: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o }).format(new Date(`${d}T00:00Z`));
const short = (d: string) => fmt(d, { month: 'short', day: 'numeric' });

let save: SaveInfo | undefined;
let worker: Worker | undefined;
let plan: Result | undefined;

function fail(message: string) {
  const e = $('error');
  e.textContent = message;
  e.hidden = false;
}

async function load(file: File) {
  $('error').hidden = true;
  try {
    if (file.size > 20_000_000) throw new SaveError('That file is too large to be a save.');
    show(readSave(new Uint8Array(await file.arrayBuffer())));
  } catch (e) {
    fail(e instanceof SaveError ? e.message : 'That file could not be read as a Persona 3 Reload save.');
  }
}

function show(s: SaveInfo) {
  if (s.date >= END) return fail('This save is too late in the game to plan any more days.');
  // Free time starts on April 21, so earlier saves are planned from there.
  save = s.date < '2009-04-21' ? { ...s, date: '2009-04-21', timeOfDay: 'AfterSchool' } : s;
  worker?.terminate();
  $('plan').hidden = true;
  $('setup').hidden = false;
  $('status').textContent = '';
  $('progress').hidden = true;
  $<HTMLButtonElement>('run').disabled = false;
  const box = $('summary');
  box.replaceChildren();
  const add = (k: string, v: string) => {
    const d = el('div');
    d.append(el('span', k), el('strong', v));
    box.append(d);
  };
  add('Date', fmt(save.date, { weekday: 'long', month: 'long', day: 'numeric' }));
  add('Level', String(save.playerLevel));
  add('Yen', save.yen.toLocaleString('en-US'));
  for (const k of STATS) {
    const t = tier(k, save.stats[k]);
    const next = STAT_TIERS[k][t];
    add(
      k[0].toUpperCase() + k.slice(1),
      next === undefined ? `${save.stats[k]} (max)` : `${save.stats[k]} of ${next} for rank ${t + 1}`,
    );
  }
  const p = el('p', '', 'links');
  const have = [...STORY_LINKS, ...LINKS].filter((l) => save!.links[l.id].rank > 0);
  have.forEach((l, i) =>
    p.append(i ? ', ' : 'Links: ', l.name, ' ', el('b', String(save!.links[l.id].rank))),
  );
  if (!have.length) p.textContent = 'No Social Links yet.';
  box.append(p);
  if (save.held.length)
    box.append(
      el('p', `Persona arcana in stock: ${save.held.map((id) => RULE[id].arcana).join(', ')}`, 'links'),
    );

  const met = LINKS.filter((l) => l.setup && save!.links[l.id].rank === 0 && (save!.setups[l.id] ?? 0) > 0);
  if (met.length)
    box.append(
      el(
        'p',
        `Introductions under way: ${met.map((l) => `${l.name} (${save!.setups[l.id]} of ${l.setup!.steps.length})`).join(', ')}`,
        'links',
      ),
    );

  listSoftware(save);
  listEpisodes(save);
  if (save.dating.length === 1) $<HTMLSelectElement>('romance').value = save.dating[0];
  showRomance();

  // Night is the free evening slot. Midnight and Shadow come after it.
  const z = save.timeOfDay;
  $<HTMLSelectElement>('next').value =
    z === 'Night' ? 'evening' : z === 'Midnight' || z === 'Shadow' ? 'tomorrow' : 'day';
}

/**
 * The save counts dorm PC sessions but doesn't seem to say which programs were run.
 * So only ask when the count is above zero, and leave out anything still in the bag.
 */
function listSoftware(s: SaveInfo) {
  const box = $('software');
  box.replaceChildren();
  const possible = ACTIVITIES.filter(
    (a) => a.name.startsWith(SOFTWARE) && s.date >= (a.from ?? '') && !s.unusedSoftware.includes(a.id),
  );
  box.hidden = s.pcUses === 0 || !possible.length;
  if (box.hidden) return;
  const times = s.pcUses === 1 ? 'once' : `${s.pcUses} times`;
  box.append(el('p', `You've used the dorm PC ${times}. Tick what you ran, if it's listed.`));
  for (const a of possible) {
    const label = el('label', '', 'check');
    const tick = document.createElement('input');
    tick.type = 'checkbox';
    tick.value = a.id;
    label.append(tick, a.name.slice(SOFTWARE.length));
    box.append(label);
  }
}

for (const r of ROMANCES)
  $<HTMLSelectElement>('romance').add(new Option(`${RULE[r.id].name} (${RULE[r.id].arcana})`, r.id));

const romanceWanted = () => ($<HTMLSelectElement>('romance').value || undefined) as RomanceId | undefined;
const christmasPossible = (id: RomanceId | undefined, s: SaveInfo) =>
  !!id && !!ROMANCE[id].christmasRank && s.date <= CHRISTMAS_EVE;

/** Shows the Christmas option, and warns if the save looks like the romance was already turned down. */
function showRomance() {
  if (!save) return;
  const id = romanceWanted();
  $('christmasRow').hidden = !christmasPossible(id, save);
  const note = $('romanceNote');
  note.textContent = '';
  if (id && !save.dating.includes(id)) {
    const { rank } = save.links[id];
    const name = RULE[id].name;
    if (rank > CONFESSION)
      note.textContent = `This save doesn't show you dating ${name}, and the confession at rank 9 has passed. You may need an older save.`;
    else if (rank > ROMANCE[id].forks[0] && !save.romanceOpen.includes(id))
      note.textContent = `This save doesn't show the earlier answer that opens the romance with ${name}. If you gave a friendly answer, you may need an older save.`;
  }
  note.hidden = !note.textContent;
}
$('romance').addEventListener('change', showRomance);

/** Why a chain can't be finished from this save, if it can't. */
function episodeProblem(c: EpisodeChain, s: SaveInfo): string | undefined {
  const next = c.episodes[s.episodes[c.id]];
  if (!next) return 'All five seen';
  if (s.closedEpisodes.includes(c.id)) return 'Closed: an earlier episode was missed';
  if (next.to < s.date) return `Missed: episode ${s.episodes[c.id] + 1} ended ${short(next.to)}`;
  return undefined;
}

function listEpisodes(s: SaveInfo) {
  const box = $('episodes');
  const ticked = new Set(episodesWanted());
  box.replaceChildren();
  for (const c of EPISODES) {
    const problem = episodeProblem(c, s);
    const seen = s.episodes[c.id];
    const row = el('div', '', 'episode');
    const label = el('label', '', 'check');
    const tick = document.createElement('input');
    tick.type = 'checkbox';
    tick.value = c.id;
    tick.disabled = !!problem;
    tick.checked = !problem && ticked.has(c.id);
    const about = el('span');
    about.append(
      el('strong', c.name),
      el('small', `${c.slot === 'day' ? 'Afternoons' : 'Evenings'}. Reward for all five: ${c.unlocks}`),
    );
    if (problem || seen) about.append(el('small', problem ?? `${seen} of 5 seen`, problem ? 'problem' : ''));
    label.append(tick, about);
    const more = document.createElement('details');
    more.append(el('summary', 'Dates and effects'));
    const list = el('ol');
    c.episodes.forEach((e, i) => {
      const dates = e.from === e.to ? short(e.from) : `${short(e.from)} to ${short(e.to)}`;
      const item = el('li', `${dates}: ${e.effect}`, i < seen ? 'muted' : '');
      if (e.note) item.append(el('small', e.note[0].toUpperCase() + e.note.slice(1)));
      if (e.free) item.append(el('small', "Doesn't use up a time slot"));
      list.append(item);
    });
    more.append(list, el('small', c.place));
    row.append(label, more);
    box.append(row);
  }
}
const episodesWanted = () =>
  [...document.querySelectorAll<HTMLInputElement>('#episodes input:checked')].map(
    (x) => x.value as EpisodeId,
  );

function parseReserved(text: string): string[] {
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

function solve(ev: Event) {
  ev.preventDefault();
  if (!save) return;
  const status = $('status');
  let reserved: string[];
  try {
    reserved = parseReserved($<HTMLInputElement>('reserved').value);
  } catch (e) {
    status.textContent = (e as Error).message;
    return;
  }
  const used = [...document.querySelectorAll<HTMLInputElement>('#software input:checked')].map(
    (x) => x.value,
  );
  const start: Start = {
    date: save.date,
    next: $<HTMLSelectElement>('next').value as Start['next'],
    yen: save.yen,
    level: save.playerLevel,
    held: save.held,
    stats: save.stats,
    links: save.links,
    setups: save.setups,
    done: [...save.done, ...used],
    examBonus: save.examBonus,
    episodes: save.episodes,
  };
  const opt: Options = {
    tartarusPerMoon: Number($<HTMLSelectElement>('tartarus').value),
    personas: $<HTMLInputElement>('personas').checked,
    reserved,
    episodes: episodesWanted(),
    romance: romanceWanted(),
    christmas: christmasPossible(romanceWanted(), save) && $<HTMLInputElement>('christmas').checked,
  };
  const btn = $<HTMLButtonElement>('run');
  const bar = $<HTMLProgressElement>('progress');
  btn.disabled = true;
  bar.hidden = false;
  bar.value = 0;
  status.textContent = 'Trying routes…';
  worker?.terminate();
  worker = startWorker();
  const finish = (msg: string) => {
    btn.disabled = false;
    bar.hidden = true;
    status.textContent = msg;
    worker?.terminate();
  };
  worker.onerror = () => finish('The solver stopped unexpectedly. Try again.');
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'progress') {
      bar.value = m.progress;
      status.textContent = m.missing
        ? `Best so far misses ${m.missing} ranks`
        : m.missingEpisodes
          ? `Links all fit, ${m.missingEpisodes} episodes don't yet`
          : m.christmas === false
            ? "Links all fit, the Christmas Eve date doesn't yet"
            : 'Found a full route, making it safer';
    } else if (m.type === 'error') finish(m.message);
    else {
      plan = m.result;
      finish(`Compared ${m.tried.toLocaleString('en-US')} routes.`);
      render(m.result, opt);
    }
  };
  worker.postMessage({ start, opt, ms: Number($<HTMLSelectElement>('ms').value) });
}

function slot(a: Action | undefined, when: string) {
  const x = describe(a);
  const d = el('div', '', x.muted ? 'slot muted' : 'slot');
  d.dataset.when = when;
  d.append(el('span', x.title));
  if (x.note) d.append(el('small', x.note));
  if (x.persona) d.append(el('mark', bring(x.persona)));
  const say = answerList(a);
  if (say) d.append(say);
  return d;
}
/** Options within one question are interchangeable. Questions not listed don't matter. */
function answerList(a: Action | undefined): HTMLElement | undefined {
  if (a?.kind !== 'rank' || !a.answers) return undefined;
  if (!a.answers.length) return el('small', 'Say anything');
  const list = el('ul', '', 'say');
  for (const q of a.answers) {
    const why = q.find((x) => x.why)?.why;
    list.append(el('li', q.map((x) => `“${x.text}”`).join(' or ') + (why ? ` (${why})` : '')));
  }
  return list;
}
function render(r: Result, opt: Options) {
  $('plan').hidden = false;
  const v = $('verdict');
  v.replaceChildren();
  const short_ = LINKS.filter((l) => r.ranks[l.id] < 10);
  const early = r.days.filter((d) => d.day?.kind === 'free' && d.date < '2009-12-19').length;
  v.append(
    el(
      'h2',
      r.missing
        ? `Best route found misses ${short_.length} link${short_.length > 1 ? 's' : ''}`
        : 'Yes, you can still max every link',
    ),
  );
  v.append(
    el(
      'p',
      r.missing
        ? `Short of rank 10: ${short_.map((l) => `${l.name} (${r.ranks[l.id]})`).join(', ')}. A longer search may do better. This doesn't prove it's impossible.`
        : `${early} afternoon${early === 1 ? '' : 's'} left over before December 19, and ${r.spareDays - early} after, in this route${opt.personas ? '' : ', without ever needing a matching Persona'}.`,
    ),
  );
  if (opt.romance) {
    const { name } = RULE[opt.romance];
    const date =
      r.christmas === undefined
        ? ''
        : r.christmas
          ? ' You spend Christmas Eve together.'
          : ` The Christmas Eve date doesn't fit, because it needs rank ${ROMANCE[opt.romance].christmasRank} by then. Try a longer search.`;
    v.append(el('p', `Romance answers for ${name}, friendship answers for everyone else.${date}`));
  }
  if (opt.episodes?.length) {
    const lost = opt.episodes.filter((id) => r.episodes[id]! < 5);
    v.append(
      el(
        'p',
        lost.length
          ? `Linked Episodes that don't fit: ${lost.map((id) => `${CHAIN[id].name} (stops after ${r.episodes[id]})`).join(', ')}. Try a longer search or untick one.`
          : `Every Linked Episode you ticked fits: ${opt.episodes.map((id) => CHAIN[id].name).join(', ')}.`,
      ),
    );
  }
  v.append(
    el(
      'p',
      `Costs about ${yen(r.yen)} in total. ${r.days.some((d) => d.evening?.kind === 'tartarus') ? 'Until the first Tartarus night, the plan only spends yen you already have.' : ''}`,
    ),
  );
  if (r.days.some((d) => d.day?.kind === 'rank' && d.day.link === 'hangedMan' && d.day.to >= 6))
    v.append(
      el(
        'p',
        'Maiko goes missing partway through. Rescue her from Tartarus before the deadline or her link stops.',
      ),
    );

  const t = $('today');
  t.replaceChildren(el('h2', 'Next three days'));
  const g = el('div', '', 'next');
  for (const d of r.days.slice(0, 3)) {
    const c = el('div');
    c.append(el('h3', fmt(d.date, { weekday: 'long', month: 'short', day: 'numeric' })));
    for (const [k, a] of [
      ['Afternoon', d.day],
      ['Evening', d.evening],
    ] as const) {
      if (!a) continue;
      const x = describe(a);
      const p = el('p', `${k}: ${x.title}`);
      if (x.persona) p.append(' ', el('mark', bring(x.persona)));
      c.append(p);
      const say = answerList(a);
      if (say) c.append(say);
    }
    for (const e of extras(d)) c.append(el('p', e, 'muted'));
    g.append(c);
  }
  t.append(g);

  const list = $('days');
  list.replaceChildren();
  const months = new Map<string, PlanDay[]>();
  for (const d of r.days) {
    const k = d.date.slice(0, 7);
    if (!months.has(k)) months.set(k, []);
    months.get(k)!.push(d);
  }
  let shown = 0;
  for (const [m, ds] of months) {
    const box = document.createElement('details');
    box.open = shown < 7;
    shown += ds.length;
    const s = el('summary', fmt(`${m}-01`, { month: 'long' }) + ' ');
    const e = ds[ds.length - 1].stats;
    s.append(el('span', `ends at academics ${e.academics}, charm ${e.charm}, courage ${e.courage}`));
    box.append(s);
    for (const d of ds) {
      const row = el('div', '', FULL_MOONS.includes(d.date) ? 'd moon' : 'd');
      const time = el('time', fmt(d.date, { weekday: 'short', day: 'numeric' })) as HTMLTimeElement;
      time.dateTime = d.date;
      row.append(time, slot(d.day, 'Afternoon'), slot(d.evening, 'Evening'));
      const x = extras(d);
      if (x.length) row.append(el('div', x.join('. '), 'auto'));
      box.append(row);
    }
    list.append(box);
  }
  const f = $('finish');
  f.replaceChildren();
  const when = (id: LinkId) => r.finished[id] ?? (r.ranks[id] >= 10 ? '0' : '9');
  for (const l of [...LINKS].sort((a, b) => when(a.id).localeCompare(when(b.id)))) {
    const li = el('li', '', r.ranks[l.id] < 10 ? 'no' : '');
    li.append(
      el('span', l.name),
      el(
        'span',
        r.finished[l.id] ? short(r.finished[l.id]) : r.ranks[l.id] >= 10 ? 'Done' : `Rank ${r.ranks[l.id]}`,
      ),
    );
    f.append(li);
  }
  listPersonas(r, opt);
  $('plan').scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
}

/** What to fuse or keep, and by when, with the levels the plan counts on. */
function listPersonas(r: Result, opt: Options) {
  const wanted = personaList(r.days);
  $('personaPlan').hidden = !opt.personas || !wanted.length;
  $('fuse').replaceChildren(
    ...wanted.map(({ link, date }) => {
      const li = el('li');
      const w = WEAKEST[link];
      const name = el('span', RULE[link].arcana);
      name.append(
        el(
          'small',
          save?.held.includes(link)
            ? 'You have one. Keep it.'
            : w
              ? `${w.name}, level ${w.level}, or higher`
              : '',
        ),
      );
      li.append(name, el('span', short(date)));
      return li;
    }),
  );
  const moons = r.days
    .filter((d) => FULL_MOONS.includes(d.date))
    .map((d) => `${d.level} by ${short(d.date)}`);
  $('levels').textContent = moons.length
    ? `This counts on you reaching level ${moons.join(', ')}. If you fall behind, load a newer save.`
    : '';
}

$<HTMLInputElement>('file').addEventListener('change', (e) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (f) void load(f);
});
$('form').addEventListener('submit', solve);
$('blank').addEventListener('click', () => {
  $('error').hidden = true;
  const links = Object.fromEntries(
    [...STORY_LINKS, ...LINKS].map((l) => [l.id, { rank: 0, points: 0 }]),
  ) as SaveInfo['links'];
  show({
    date: '2009-04-21',
    timeOfDay: 'AfterSchool',
    playerLevel: 1,
    playSeconds: 0,
    held: [],
    yen: 5000,
    stats: { academics: 0, charm: 0, courage: 0 },
    links,
    setups: {},
    examBonus: 1,
    done: [],
    pcUses: 0,
    unusedSoftware: [],
    episodes: { junpei: 0, akihiko: 0, koromaru: 0, ken: 0, shinjiro: 0, ryoji: 0 },
    closedEpisodes: [],
    romanceOpen: [],
    dating: [],
  });
});
function download(name: string, type: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$('mod').addEventListener('click', () => {
  if (plan) download('plan.txt', 'text/plain', modPlan(plan));
});
$('json').addEventListener('click', () => {
  if (plan) download('p3r-plan.json', 'application/json', JSON.stringify({ version: 3, ...plan }, null, 2));
});
document.addEventListener('dragover', (e) => {
  e.preventDefault();
  document.body.classList.add('over');
});
document.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) document.body.classList.remove('over');
});
document.addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('over');
  const f = e.dataTransfer?.files[0];
  if (f) void load(f);
});
