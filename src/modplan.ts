// Writes plan.txt for the in-game mod (see mod/README.md). Plain ASCII, one block per day.
import { bring, describe, extras } from './describe.ts';
import type { Action, Result } from './engine.ts';

const plain = (s: string) =>
  s
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2019/g, "'")
    .replace(/\u00a5(\d+(?:,\d{3})*)/g, '$1 yen')
    .replace(/[^\x20-\x7e]/g, '');
const weekday = (date: string) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date(`${date}T00:00Z`));

function slot(kind: 'D' | 'E', a: Action | undefined): string[] {
  if (!a) return [];
  const { title, note, persona } = describe(a);
  const out = [`${kind} ${title}`];
  if (note) out.push(`- ${note}`);
  if (persona) out.push(`- ${bring(persona)}`);
  if (a.kind === 'rank' && a.answers)
    if (!a.answers.length) out.push('- Say anything');
    else for (const q of a.answers) out.push(`- Say ${q.map((x) => `"${x.text}"`).join(' or ')}`);
  return out;
}

export function modPlan(result: Result): string {
  const lines: string[] = [];
  for (const d of result.days) {
    lines.push(`@${d.date}`, `T ${weekday(d.date)}`);
    if (d.classAnswer) lines.push(`C "${d.classAnswer.text}"`);
    lines.push(...slot('D', d.day), ...slot('E', d.evening));
    for (const x of extras(d)) {
      // The answer already has a line of its own.
      if (/^(Class|Exam) answer|^Answer the teacher/.test(x)) continue;
      lines.push(`N ${x.replace(/^Also: /, '')}`);
    }
  }
  return lines.map(plain).join('\n') + '\n';
}
