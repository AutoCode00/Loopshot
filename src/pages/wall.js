import { PREVIEW } from '../config.js';
import { h, left } from '../util.js';
import { list } from '../chain/index.js';
import { mini, offline, more } from '../ui.js';
import { Ring } from '../ring.js';

const ended = l => l.shots.at(-1)?.at ?? l.at;
export const byLeft = (a, b) => left(a) - left(b) || b.at - a.at;
export const byClosed = (a, b) => ended(b) - ended(a);

/** The empty ring shown when there is nothing yet. */
export function firstOne(text, onLeave, theme) {
  const face = h('div.first-face');
  const el = h('div.first' + (theme ? '.on-dark' : ''), face, h('div.first-in', h('p', text), more('Start the first one', '/app', theme ? '.white' : '')));
  const r = new Ring(face, { rx: .4, ry: .4, size: w => w * .15 }); r.set([]);
  onLeave(() => r.destroy());
  return el;
}

export default async function wall({ root, onLeave, query }) {
  let tab = query.get('tab') === 'closed' ? 'closed' : 'open', limit = 60, data, minis = [];
  const grid = h('div.grid', { role: 'tabpanel', id: 'wall-panel', 'aria-live': 'polite' });
  const foot = h('div.row.centre');
  const tabs = ['open', 'closed'].map(t => h('button.tab', { type: 'button', role: 'tab', 'aria-controls': 'wall-panel', onclick: () => { tab = t; if (!PREVIEW) history.replaceState(null, '', t === 'closed' ? '?tab=closed' : location.pathname); paint(); } }));
  root.append(h('section.wall', h('header.wall-top', h('h1.big', 'The wall'), h('div.tabs', { role: 'tablist' }, tabs)), grid, foot));
  const clear = () => { minis.forEach(m => m.ring.destroy()); minis = []; };
  onLeave(clear);

  function paint() {
    const open = data.loops.filter(l => !l.closed).sort(byLeft), closed = data.loops.filter(l => l.closed).sort(byClosed);
    ['open', 'closed'].forEach((t, i) => { tabs[i].setAttribute('aria-selected', String(t === tab)); tabs[i].replaceChildren(t === 'open' ? 'Open' : 'Closed', h('sup.mono', String((t === 'open' ? open : closed).length))); });
    clear();
    const show = tab === 'open' ? open : closed;
    grid.classList.toggle('none', !show.length);
    if (!show.length) grid.replaceChildren(firstOne(tab === 'open' ? 'No open loops right now.' : 'No ring has closed yet.', onLeave));
    else {
      grid.replaceChildren(...show.map(l => { const box = h('div'); return box; }));
      show.forEach((l, i) => { const m = mini(l); minis.push(m); grid.children[i].replaceWith(m.el); m.ring.measure(); });
    }
    foot.replaceChildren(...(data.total > data.loops.length ? [h('button.btn.ghost', { type: 'button', onclick: () => { limit += 60; load(); } }, 'Older loops')] : []));
  }
  async function load() {
    if (!data) grid.replaceChildren(...Array.from({ length: 4 }, () => h('div.ghost-card')));
    try { data = await list(limit); paint(); } catch (e) { console.error(e); grid.replaceChildren(offline(load)); }
  }
  load();
}
