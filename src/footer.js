import gsap from 'gsap';
import { CONTRACT_ADDRESS, LINKS, NETWORK, SIZE } from './config.js';
import { h, url, pad, short, copy, RM } from './util.js';
import { photo } from './ring.js';
import { list, stats } from './chain/index.js';

export function footer() {
  const spots = Array.from({ length: SIZE - 1 }, (_, i) => h('div.f-spot', { style: { '--i': i } }, h('span.tile-n', pad(i + 1))));
  const bot = h('a.f-spot.f-bot', { href: LINKS.bot, target: '_blank', rel: 'noopener', 'aria-label': 'BOT Chain website (opens in a new tab)', style: { '--i': SIZE - 1 } },
    h('img', { src: url('/botchain.svg'), alt: 'BOT Chain' }));
  const ring = h('div.f-ring', spots, bot);

  // Hover: every photo moves one spot along. The BOT Chain tile keeps spot 12, so it stays under the cursor and clickable.
  let busy;
  bot.addEventListener('pointerenter', () => {
    if (RM || busy) return;
    busy = true;
    const from = spots.map(s => s.getBoundingClientRect());
    const cards = spots.map(s => s.querySelector('img'));
    cards.forEach((c, i) => {
      const j = (i + 1) % cards.length;
      if (c) { spots[j].append(c); gsap.fromTo(c, { x: from[i].left - from[j].left, y: from[i].top - from[j].top }, { x: 0, y: 0, duration: .8, ease: 'power3.inOut' }); }
    });
    gsap.delayedCall(.85, () => { busy = false; });
  });

  const live = h('p.mono.f-live', 'Reading the contract…');
  const c = h('button.mono.f-copy', { type: 'button', title: 'Copy the contract address', onclick: () => copy(CONTRACT_ADDRESS, c) }, `LoopRing · ${short(CONTRACT_ADDRESS)}`);
  const centre = h('div.f-centre',
    CONTRACT_ADDRESS
      ? [c, h('a.btn.white', { href: `${NETWORK.explorer}/address/${CONTRACT_ADDRESS}`, target: '_blank', rel: 'noopener' }, 'View on explorer ↗')]
      : [h('span.mono', 'LoopRing · not deployed yet'), h('a.btn.white', { href: NETWORK.explorer, target: '_blank', rel: 'noopener' }, 'Open the explorer ↗')],
    live);

  const out = (t, href) => h('a', { href, target: '_blank', rel: 'noopener' }, t);
  const el = h('footer.foot', h('div.f-stage', ring, centre),
    h('div.f-links', h('a', { href: url('/wall') }, 'Loops'), h('a', { href: url('/#how') }, 'How it works'), h('a', { href: url('/#faq') }, 'FAQ'),
      out('BOT Chain docs', LINKS.docs), out('Faucet', LINKS.faucet), out('Telegram', LINKS.telegram), h('a', { href: url('/privacy') }, 'Privacy')),
    h('p.f-end', '© 2026 Loopshot · made by twelve people at a time'));

  async function refresh() {
    try {
      const [s, { loops }] = await Promise.all([stats(), list(12)]);
      const n = (x, one, many) => `${x} ${x === 1 ? one : many}`;
      live.textContent = `${n(s.loops, 'loop', 'loops')} started · ${n(s.shots, 'shot', 'shots')} added · ${n(s.closed, 'ring', 'rings')} closed`;
      const latest = loops.flatMap(l => l.shots).filter(x => !x.hidden).sort((a, b) => b.at - a.at).slice(0, SIZE - 1);
      spots.forEach((sp, i) => { sp.querySelector('img')?.remove(); if (latest[i]) sp.append(photo(latest[i])); });
    } catch { live.textContent = 'BOT Chain is not answering right now'; }
  }
  return { el, refresh };
}
