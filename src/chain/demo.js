// Sample loops held in memory. Every rule of the contract applies, nothing leaves the browser.
import { SIZE } from '../config.js';
import { same, wait, url } from '../util.js';
import data from '../samples.json';

const ME = '0xDe300000000000000000000000000000000012F0';
const DAY = 86400, now = () => Math.floor(Date.now() / 1000);
const person = n => { let x = (n + 1) * 2654435761 >>> 0, s = ''; while (s.length < 40) { x = Math.imul(x ^ x >>> 15, 2246822507) + 0x9e3779b9 >>> 0; s += x.toString(16).padStart(8, '0'); } return '0x' + s.slice(0, 40); };

const loops = data.loops.map((l, id) => {
  const born = now() - (data.loops.length - id) * 2 * DAY;
  return {
    id, theme: l.theme, title: l.title ?? '', story: l.story ?? '', sample: l.sample, at: born, closed: l.shots.length === SIZE,
    starter: l.mine ? ME : person(id * 40),
    shots: l.shots.map((s, i) => ({ spot: i + 1, author: person(id * 40 + i), caption: s.caption, at: born + i * 9000, cid: '', hidden: false, srcs: [url(s.src)] })),
  };
});

export const wallet = {
  address: null, chainOk: true, installed: true, subs: new Set(),
  emit() { for (const f of this.subs) f(); },
  async restore() {}, async switchChain() {},
  async connect() { if (!this.address) { this.address = ME; this.emit(); } return ME; },
  disconnect() { this.address = null; this.emit(); },
};
const copyOf = l => l && { ...l, shots: [...l.shots] };
const fail = name => { throw Object.assign(new Error(name), { revert: { name } }); };
const mined = async onSent => { await wallet.connect(); await wait(350); onSent?.(null); await wait(900); };

export const loop = async id => copyOf(loops[id]) ?? null;
export const list = async (limit = 60) => ({ total: loops.length, loops: loops.map(copyOf).reverse().slice(0, limit) });
export const stats = async () => ({ loops: loops.length, shots: loops.reduce((n, l) => n + l.shots.length, 0), closed: loops.filter(l => l.closed).length });
export const curator = async () => null;
export async function start(theme, onSent) {
  await mined(onSent);
  return loops.push({ id: loops.length, theme, title: '', story: '', at: now(), closed: false, starter: ME, shots: [] }) - 1;
}
export async function addShot(id, { caption, src }, onSent) {
  const l = loops[id];
  if (l.closed) fail('LoopClosed');
  if (l.shots.some(s => same(s.author, ME))) fail('AlreadyJoined');
  await mined(onSent);
  l.shots.push({ spot: l.shots.length + 1, author: ME, caption, at: now(), cid: '', hidden: false, srcs: [src] });
  l.closed = l.shots.length === SIZE;
  return l.shots.length;
}
export async function setTitle(id, title, story, onSent) { await mined(onSent); Object.assign(loops[id], { title, story }); }
export const hide = async () => {};
export const sampleTitle = id => loops[id]?.sample;
