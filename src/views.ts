// The tabs over a finished plan: the plan itself, and two pages showing what the search tried.
import { fillPage, type Views } from './explore.ts';

// Defined only by the single-file build, where there are no other pages to load.
declare const VIEW_PAGES: Record<keyof Views, string> | undefined;

async function pageFor(name: keyof Views): Promise<string> {
  if (typeof VIEW_PAGES === 'object') return VIEW_PAGES[name];
  const r = await fetch(new URL(`../${name}.html`, import.meta.url));
  if (!r.ok) throw new Error(`${name}.html: ${r.status}`);
  return r.text();
}

const tabs = [...document.querySelectorAll<HTMLButtonElement>('#views [role=tab]')];
const panel = (tab: HTMLButtonElement) => document.getElementById(tab.getAttribute('aria-controls')!)!;
let views: Views | undefined;

/** Starts again on the plan, with new data behind the other tabs. */
export function setViews(v: Views): void {
  views = v;
  for (const t of tabs) if (t.dataset.view) panel(t).replaceChildren();
  open(tabs[0]);
}

function open(tab: HTMLButtonElement): void {
  for (const t of tabs) {
    t.setAttribute('aria-selected', String(t === tab));
    t.tabIndex = t === tab ? 0 : -1;
    panel(t).hidden = t !== tab;
  }
  const name = tab.dataset.view as keyof Views | undefined;
  // Each view is built the first time it's opened, once it has a size to draw at.
  if (name && views && !panel(tab).hasChildNodes()) void build(name, views, panel(tab), tab.textContent!);
}

async function build(name: keyof Views, from: Views, into: HTMLElement, title: string) {
  const frame = document.createElement('iframe');
  frame.title = title;
  frame.className = name;
  into.replaceChildren(frame);
  try {
    const html = fillPage(await pageFor(name), from[name]);
    if (!frame.isConnected) return; // a newer plan replaced it
    frame.addEventListener('load', () => {
      const body = frame.contentDocument?.body;
      // The calendar grows with the day that's open, so it never needs a scroll bar of its own.
      if (body && name === 'calendar')
        new ResizeObserver(() => (frame.style.height = `${body.offsetHeight}px`)).observe(body);
    });
    frame.srcdoc = html;
  } catch {
    const p = document.createElement('p');
    p.className = 'error';
    p.textContent = "This view didn't load. Check your connection, then make the plan again.";
    into.replaceChildren(p);
  }
}

for (const [i, t] of tabs.entries()) {
  t.addEventListener('click', () => open(t));
  t.addEventListener('keydown', (e) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length];
    open(next);
    next.focus();
  });
}
