import { LIMITS } from '../config.js';
import { h, len } from '../util.js';
import { Ring } from '../ring.js';
import { note, transact } from '../ui.js';
import { suggestThemes } from '../api.js';
import { start } from '../chain/index.js';

/** The loop just started here, if any. */
export const fresh = { id: null };

export default function ({ root, go, query, onLeave }) {
  const host = h('div.stage-ring');
  const status = note();
  const count = h('span.mono.count', `0/${LIMITS.theme}`);
  const input = h('textarea.theme-in', { rows: '2', placeholder: 'Something round', 'aria-label': 'Theme for your loop', enterkeyhint: 'done' });
  const go1 = h('button.btn.big', { type: 'submit' }, 'Start loop');
  const chips = h('div.chips');
  const seen = [];
  const sync = () => {
    input.value = input.value.replace(/\n/g, ' ');
    if (len(input.value) > LIMITS.theme) input.value = [...input.value].slice(0, LIMITS.theme).join('');
    count.textContent = `${len(input.value)}/${LIMITS.theme}`;
  };
  const use = t => { input.value = t; sync(); input.focus(); };
  const ideas = h('button.btn.ghost', { type: 'button', onclick: async () => {
    ideas.disabled = true; status.busy('Thinking of three themes…');
    try {
      const list = await suggestThemes(seen);
      seen.push(...list); status.clear(); ideas.textContent = 'Three more';
      chips.replaceChildren(...list.map(t => h('button.chip', { type: 'button', onclick: () => use(t) }, t)));
    } catch (e) { status.error(`${e.message} You can always type your own theme.`); }
    ideas.disabled = false;
  } }, 'Suggest themes');
  input.addEventListener('input', sync);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); form.requestSubmit(); } });

  const form = h('form.stage-centre', { onsubmit: async e => {
    e.preventDefault();
    const theme = input.value.trim();
    if (!theme) { status.error('Type a theme first.'); return input.focus(); }
    const id = await transact(go1, status, sent => start(theme, sent));
    if (id === undefined) return;
    fresh.id = id;   // the loop page opens the share sheet for a brand new loop
    go(`/l/${id}`);
  } }, h('h1.stage-h', 'Pick a theme'), input, count, h('div.row', ideas, go1), chips, status.el);

  root.append(h('section.stage', host, form));
  const ring = new Ring(host, { depth: .25, follow: true, rx: .41, ry: .385 });
  ring.set([]); ring.open();
  onLeave(() => ring.destroy());
  if (query.get('theme')) use(query.get('theme')); else if (matchMedia('(hover:hover)').matches) input.focus({ preventScroll: true });
}
