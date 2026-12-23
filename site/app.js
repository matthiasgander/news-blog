'use strict';

const $ = (id) => document.getElementById(id);
const DAYS_IN_LIST = 14;
const MAX_WEEKS = 53;

let days = [];          // neueste zuerst: { date, sources, summary }
let shown = null;       // aktuell angezeigtes Datum

// Datum immer aus lokalen Teilen bauen, toISOString() würde in Wien den Tag verschieben.
const pad = (n) => String(n).padStart(2, '0');
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
const format = (key, options) => new Intl.DateTimeFormat('de-AT', options).format(fromKey(key));
const longDate = (key) => format(key, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const sourcesLabel = (n) => (n === 1 ? '1 Quelle' : `${n} Quellen`);
const level = (n) => (n >= 16 ? 4 : n >= 11 ? 3 : n >= 6 ? 2 : 1);

async function loadIndex() {
  const res = await fetch('index.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`index.json: ${res.status}`);
  days = (await res.json()).days;
}

function drawGrid() {
  const grid = $('grid');
  const css = getComputedStyle(document.documentElement);
  const step = parseFloat(css.getPropertyValue('--cell')) + parseFloat(css.getPropertyValue('--gap'));
  const weeks = Math.max(8, Math.min(MAX_WEEKS, Math.floor((grid.clientWidth - 24) / step)));
  const byDate = new Map(days.map((d) => [d.date, d]));

  const today = new Date();
  const todayKey = toKey(today);
  const mondayOffset = (today.getDay() + 6) % 7;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - mondayOffset - (weeks - 1) * 7);

  const nodes = [];
  const place = (node, row, column) => {
    node.style.gridRow = row;
    node.style.gridColumn = column;
    nodes.push(node);
  };
  [['Mo', 2], ['Mi', 4], ['Fr', 6]].forEach(([name, row]) =>
    place(el('span', { className: 'weekday', textContent: name }), row, 1));

  let lastLabel = -9;
  // Ein angeschnittener erster Monat bekommt keine Beschriftung, sonst verdrängt er den nächsten.
  let lastMonth = start.getDate() > 14 ? start.getMonth() : -1;
  for (let w = 0; w < weeks; w++) {
    for (let r = 0; r < 7; r++) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + r);
      if (r === 0 && date.getMonth() !== lastMonth) {
        // Beschriftung nur, wenn Platz zum vorigen Monat und zum rechten Rand ist.
        if (w - lastLabel >= 3 && w <= weeks - 2) {
          const name = new Intl.DateTimeFormat('de-AT', { month: 'short' }).format(date);
          place(el('span', { className: 'month', textContent: name }), 1, w + 2);
          lastLabel = w;
        }
        lastMonth = date.getMonth();
      }
      const key = toKey(date);
      const day = byDate.get(key);
      if (key > todayKey && !day) continue;
      let cell;
      if (day) {
        const label = `${longDate(key)}: ${sourcesLabel(day.sources)}`;
        cell = el('a', { className: 'cell', href: `#${key}`, title: label });
        cell.setAttribute('aria-label', label);
        cell.dataset.level = level(day.sources);
        cell.dataset.date = key;
      } else {
        cell = el('span', { className: 'cell', title: `${longDate(key)}: kein Briefing` });
      }
      place(cell, r + 2, w + 2);
    }
  }
  grid.style.gridTemplateColumns = `24px repeat(${weeks}, var(--cell))`;
  grid.replaceChildren(...nodes);
  markCurrent();
}

function drawList() {
  // Die Liste folgt dem angezeigten Tag, damit man beliebig weit zurückgehen kann.
  const at = Math.max(0, days.findIndex((d) => d.date === shown));
  const from = Math.max(0, Math.min(at - Math.floor(DAYS_IN_LIST / 2), days.length - DAYS_IN_LIST));
  $('days').replaceChildren(...days.slice(from, from + DAYS_IN_LIST).map((d) => {
    const link = el('a', { href: `#${d.date}` },
      format(d.date, { weekday: 'short', day: 'numeric', month: 'short' }));
    if (d.summary) link.append(el('small', { textContent: d.summary }));
    link.dataset.date = d.date;
    return el('li', {}, link);
  }));
  // Am Handy ist die Liste ein waagrechter Streifen: gewählten Tag in die Mitte holen.
  const strip = document.querySelector('.days');
  const current = strip.querySelector(`[data-date="${shown}"]`);
  if (current) strip.scrollLeft = current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2;
}

function markCurrent() {
  document.querySelectorAll('[data-date]').forEach((node) => {
    if (node.dataset.date === shown) node.setAttribute('aria-current', 'date');
    else node.removeAttribute('aria-current');
  });
}

function setStep(id, day) {
  if (day) $(id).href = `#${day.date}`;
  else $(id).removeAttribute('href');
}

function render(md) {
  // Inhalte stammen aus Web-Recherche, daher immer bereinigen.
  const html = DOMPurify.sanitize(marked.parse(md), { FORBID_TAGS: ['style', 'form', 'input', 'button'], FORBID_ATTR: ['style', 'id', 'class'] });
  const article = $('article');
  article.innerHTML = html;
  article.querySelector('h1')?.remove(); // das Datum steht schon im Seitentitel
  const lead = article.querySelector('p');
  const label = lead?.querySelector('strong');
  if (label?.textContent.startsWith('Heute in einem Satz')) {
    label.remove();
    lead.className = 'lead';
  }
  article.querySelectorAll('a[href]').forEach((a) => { a.target = '_blank'; a.rel = 'noopener noreferrer'; });
}

async function show() {
  const wanted = location.hash.slice(1);
  if (wanted === 'briefing') return;
  if (!days.length) {
    $('title').textContent = 'Noch kein Briefing';
    $('article').replaceChildren(el('p', { className: 'note', textContent: 'Das erste Briefing erscheint hier, sobald die tägliche Aufgabe gelaufen ist.' }));
    return;
  }
  const isDate = /^\d{4}-\d{2}-\d{2}$/.test(wanted);
  let at = isDate ? days.findIndex((d) => d.date === wanted) : 0;
  const missing = at < 0;
  if (missing) at = 0;
  const day = days[at];
  shown = day.date;

  $('title').textContent = longDate(day.date).replace(/(\d+\.) (\S+) (\d+)$/, '$1\u00a0$2\u00a0$3'); // nur nach dem Wochentag umbrechen
  document.title = `${format(day.date, { day: 'numeric', month: 'long' })} - KI-Briefing`;
  setStep('older', days[at + 1]);
  setStep('newer', days[at - 1]);
  drawList();
  markCurrent();

  try {
    const res = await fetch(`content/${day.date}.md`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    const md = await res.text();
    if (shown !== day.date) return; // inzwischen wurde ein anderer Tag gewählt
    render(md);
    if (missing) $('article').prepend(el('p', { className: 'note', textContent: 'Für den gewählten Tag gibt es kein Briefing, hier ist das neueste.' }));
  } catch {
    if (shown === day.date) $('article').replaceChildren(el('p', { className: 'note', textContent: 'Das Briefing konnte nicht geladen werden. Lade die Seite neu, um es noch einmal zu versuchen.' }));
  }
}

async function refresh() {
  await loadIndex();
  $('count').textContent = days.length === 1 ? '1 Briefing' : `${days.length} Briefings`;
  drawGrid();
  await show();
}

addEventListener('hashchange', show);
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  const id = { ArrowLeft: 'older', ArrowRight: 'newer' }[e.key];
  if (id && $(id).hasAttribute('href')) location.hash = $(id).hash;
});
let lastWidth = innerWidth;
addEventListener('resize', () => { if (innerWidth !== lastWidth) { lastWidth = innerWidth; drawGrid(); } });

// Offener Tab: beim Zurückkehren nachsehen, ob es ein neues Briefing gibt.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) return;
  const newest = days[0]?.date;
  try { await loadIndex(); } catch { return; }
  if (days[0]?.date !== newest) refresh();
});

refresh().catch(() => {
  $('title').textContent = 'Übersicht nicht erreichbar';
  $('article').replaceChildren(el('p', { className: 'note', textContent: 'Lade die Seite neu, um es noch einmal zu versuchen.' }));
});
