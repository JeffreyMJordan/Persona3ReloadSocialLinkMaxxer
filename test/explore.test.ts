import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { search, type Result, type Start } from '../src/engine.ts';
import { fillPage, recorder } from '../src/explore.ts';

const fresh: Start = {
  date: '2009-04-21',
  next: 'day',
  yen: 5000,
  level: 1,
  stats: { academics: 0, charm: 0, courage: 0 },
  links: {},
};
const tries: [Result, boolean][] = [];
const { result, tried } = search(fresh, { tartarusPerMoon: 2, personas: true }, 600, 1, undefined, (r, ok) =>
  tries.push([r, ok]),
);
const views = (most?: number) => {
  const seen = recorder(most);
  for (const t of tries) seen.add(...t);
  return seen.finish(result);
};

test('the tree splits only where routes differ, and its attempts add up', () => {
  const { tree } = views();
  const slots = tree.dates.length * 2;
  assert.equal(tree.attempts, tries.length);
  assert.equal(tries.length, tried - 1); // the starting weights aren't an attempt
  assert.equal(tree.branches[0].tries, tree.attempts);
  assert.equal(tree.branches.filter((b) => b.leaf).length, tree.found);
  tree.branches.forEach((b, i) => {
    const end = b.from + b.picks.length;
    const kids = tree.branches.filter((k) => k.parent === i);
    if (b.leaf) return assert.ok(end === slots && !kids.length);
    assert.ok(kids.length > 1 && kids.every((k) => k.from === end));
    assert.equal(new Set(kids.map((k) => k.picks[0])).size, kids.length);
    assert.equal(
      kids.reduce((n, k) => n + k.tries, 0),
      b.tries,
    );
  });
  assert.equal(tree.routes[tree.plan].score, Math.max(...tree.routes.map((r) => r.score)));
});
test('a long search shows fewer routes, and always the plan', () => {
  const { tree } = views(20);
  assert.ok(tree.found > 21);
  assert.ok(tree.routes.length >= 20 && tree.routes.length <= 21);
  assert.equal(tree.routes[tree.plan].score, Math.round(result.score * 10) / 10);
});
test('the calendar counts every attempt once in every slot', () => {
  const { calendar } = views();
  assert.equal(
    calendar.sizes.reduce((a, b) => a + b, 0),
    tries.length,
  );
  calendar.counts.forEach((slots, step) => {
    assert.equal(slots.length, calendar.dates.length * 2);
    for (const c of slots)
      assert.equal(
        c.reduce((n, x, i) => n + (i % 2 ? x : 0), 0),
        calendar.sizes[step],
      );
  });
});
test('both pages have one place for their data, and text in it stays data', () => {
  const v = views();
  v.tree.choices[0].name = '</script><b>';
  for (const name of ['tree', 'calendar'] as const) {
    const page = readFileSync(`src/${name}.html`, 'utf8');
    const html = fillPage(page, v[name]);
    assert.equal(html.match(/<\/script/g)!.length, page.match(/<\/script/g)!.length);
    assert.throws(() => fillPage(html, v[name]));
  }
});
