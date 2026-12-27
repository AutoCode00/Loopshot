import { SIZE } from './config.js';

/** h('div.card', { onclick }, 'text', node). Strings always become text nodes, so on-chain text cannot inject markup. */
export function h(sel, props = {}, ...kids) {
  if (props instanceof Node || typeof props !== 'object' || props === null || Array.isArray(props)) { kids.unshift(props); props = {}; }
  const [tag, ...cls] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(x => x != null && x !== false));
  return el;
}
/** Trusted, static SVG only. */
export const svg = s => { const t = document.createElement('template'); t.innerHTML = s.trim(); return t.content.firstChild; };

export const BASE = import.meta.env.BASE_URL;
export const url = p => BASE + p.replace(/^\//, '');
export const short = a => a ? a.slice(0, 6) + '…' + a.slice(-4) : '';
export const pad = n => String(n).padStart(2, '0');
export const same = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
export const len = s => [...s].length;
export const left = l => SIZE - l.shots.length;
export const spotsLeft = l => left(l) === 1 ? '1 spot left' : `${left(l)} spots left`;
export const tone = n => n === 0 ? 'yellow' : n <= 3 ? 'orange' : 'blue';
export const date = t => new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = ms => new Promise(r => setTimeout(r, ms));

export async function copy(text, btn) {
  const was = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; } catch { btn.textContent = 'Copy failed'; }
  setTimeout(() => { btn.textContent = was; }, 1400);
}

/** 12 dots in a circle, one missing. */
export const logo = (fill = '#fff') => svg(`<svg viewBox="0 0 32 32" aria-hidden="true">${Array.from({ length: 11 }, (_, i) => {
  const a = (i + 1) * Math.PI / 6 - Math.PI / 2;
  return `<circle cx="${(16 + 9.5 * Math.cos(a)).toFixed(2)}" cy="${(16 + 9.5 * Math.sin(a)).toFixed(2)}" r="1.75" fill="${fill}"/>`;
}).join('')}</svg>`);
