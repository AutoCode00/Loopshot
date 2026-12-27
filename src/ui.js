import { SIZE, DEMO, NETWORK } from './config.js';
import { h, url, spotsLeft, left, tone, len, short, pad, date } from './util.js';
import { Ring, photo } from './ring.js';
import { explain } from './chain/index.js';

/** Small ring that links to its loop. Turns one step on hover (CSS). */
export function mini(loop, { dark } = {}) {
  const face = h('div.mini-face');
  const el = h('a.mini', { href: url(`/l/${loop.id}`) }, face,
    h('div.mini-text',
      h('b', loop.closed && loop.title ? loop.title : loop.theme),
      h('span.mono', loop.closed ? (loop.title ? loop.theme : 'Closed, waiting for a title') : [h('i.dot-s', { 'data-tone': tone(left(loop)) }), spotsLeft(loop)])));
  if (dark) el.classList.add('on-dark');
  const ring = new Ring(face, { rx: .4, ry: .4, size: w => w * .185, dot: !loop.closed });
  ring.set(loop.shots);
  return { el, ring };
}

export const more = (label, href, cls = '') => h('a.btn' + cls, { href: url(href) }, label);

export function field({ label, max, multiline, value = '', placeholder, oninput }) {
  const count = h('span.mono.count');
  const input = h(multiline ? 'textarea' : 'input', { placeholder, rows: multiline ? '4' : null, type: multiline ? null : 'text', autocomplete: 'off' });
  const sync = () => {
    if (len(input.value) > max) input.value = [...input.value].slice(0, max).join('');
    count.textContent = `${len(input.value)}/${max}`;
    oninput?.(input.value);
  };
  input.addEventListener('input', sync);
  const el = h('label.field', h('span.field-top', h('span', label), count), input);
  input.value = value; count.textContent = `${len(value)}/${max}`;
  return { el, input, get value() { return input.value.trim(); }, set value(v) { input.value = v; sync(); } };
}

/** Status line under a form. */
export function note() {
  const el = h('p.note', { role: 'status', 'aria-live': 'polite' });
  const show = (text, kind = '', extra) => { el.className = 'note ' + kind; el.replaceChildren(...[text, extra].filter(Boolean)); };
  return { el, show, clear: () => show(''), busy: t => show(t, 'busy'), error: (t, x) => show(t, 'error', x) };
}

/** Runs a transaction and keeps the status line and button in step with it. Returns undefined when it failed. */
export async function transact(btn, status, run, onError) {
  btn.disabled = true;
  status.busy(DEMO ? 'Demo: pretending to ask your wallet…' : 'Confirm in MetaMask…');
  try {
    const r = await run(hash => status.show('Waiting for BOT Chain…', 'busy', hash && h('a', { href: `${NETWORK.explorer}/tx/${hash}`, target: '_blank', rel: 'noopener' }, 'View transaction ↗')));
    status.clear();
    return r ?? true;
  } catch (e) {
    const x = explain(e);
    if (!onError?.(x)) status.error(x.text, x.kind === 'nowallet' && h('a', { href: 'https://metamask.io/download/', target: '_blank', rel: 'noopener' }, 'Get MetaMask ↗'));
  } finally { btn.disabled = false; }
}

/** Side sheet on desktop, bottom sheet on phones. */
export function sheet(title, onClose) {
  const body = h('div.sheet-body');
  const prev = document.activeElement;
  const shut = () => { if (!el.isConnected) return; removeEventListener('keydown', esc); el.classList.remove('in'); setTimeout(() => el.remove(), 380); prev?.focus?.({ preventScroll: true }); onClose?.(); };
  const esc = e => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) shut(); };
  const head = h('h2', title);
  const x = h('button.x', { type: 'button', 'aria-label': 'Close', onclick: shut }, '×');
  const el = h('aside.sheet', { role: 'dialog', 'aria-label': title }, h('header', head, x), body);
  document.body.append(el); addEventListener('keydown', esc);
  el.offsetWidth; el.classList.add('in'); x.focus({ preventScroll: true });
  return { el, body, shut, title: t => { head.textContent = t; } };
}

export function lightbox(loop, spot, extra) {
  const shots = loop.shots; let i = spot - 1;
  const frame = h('div.lb-frame'), text = h('div.lb-text');
  const show = () => {
    const s = shots[i];
    const tile = h('div.tile.full'); tile.append(s.hidden ? h('p', 'This photo is hidden on the site. The on-chain record stays.') : photo(s, true));
    frame.replaceChildren(tile);
    text.replaceChildren(h('span.mono', `${pad(s.spot)} / ${SIZE}`), h('b', s.hidden ? 'Hidden photo' : s.caption),
      h('a.mono', { href: DEMO ? null : `${NETWORK.explorer}/address/${s.author}`, target: '_blank', rel: 'noopener' }, short(s.author)), h('span.mono', date(s.at)), extra?.(s, () => d.close()) ?? '');
  };
  const go = n => { i = (i + n + shots.length) % shots.length; show(); };
  const d = h('dialog.lb', { 'aria-label': 'Photo', onclick: e => { if (e.target === d) d.close(); }, onclose: () => d.remove(), onkeydown: e => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); } },
    frame, h('div.lb-bar', h('button.btn.ghost', { type: 'button', 'aria-label': 'Previous photo', onclick: () => go(-1) }, '←'), text,
      h('button.btn.ghost', { type: 'button', 'aria-label': 'Next photo', onclick: () => go(1) }, '→'), h('button.btn', { type: 'button', onclick: () => d.close() }, 'Close')));
  document.body.append(d); show(); d.showModal();
}

export const offline = retry => h('div.empty', h('p', 'BOT Chain is not answering right now.'), h('button.btn', { type: 'button', onclick: retry }, 'Try again'));
