import { toPng } from 'html-to-image';
import { DEMO, PREVIEW } from './config.js';
import { h, short, pad, date, logo } from './util.js';
import { Ring } from './ring.js';

export async function poster(loop) {
  const host = h('div.po-ring');
  const node = h('div.poster', 
    h('header', h('span.po-brand', logo('#131313'), 'LOOPSHOT'), h('span.mono', `Loop ${pad(loop.id)}`)),
    h('div.po-stage', host, h('div.po-centre', h('h1', loop.title || loop.theme), loop.title && h('span.mono', loop.theme))),
    h('p.po-story' + (loop.story.length > 200 ? '.long' : ''), loop.story),
    h('ol', loop.shots.map(s => h('li', h('span.mono', pad(s.spot)), h('b', s.hidden ? 'Hidden photo' : s.caption), h('span.mono', short(s.author))))),
    h('footer.mono', h('span', DEMO ? 'Sample loop, not on-chain' : `Closed on BOT Chain, ${date(loop.shots.at(-1).at)}`), h('span', 'One theme. Twelve people. One photo each.')));
  const wrap = h('div.po-wrap', { 'aria-hidden': 'true' }, node);
  document.body.append(wrap);
  const ring = new Ring(host, { rx: .405, ry: .385, size: w => w * .185, dot: false, depth: .15 });
  try {
    ring.set(loop.shots, { eager: true });
    await Promise.all([document.fonts.ready, ...[...node.querySelectorAll('img')].map(i => i.decode().catch(() => {}))]);
    const png = await toPng(node, { pixelRatio: 2, backgroundColor: '#FCFCFA', width: 1080, height: 1440 });
    if (PREVIEW) { const d = h('dialog.po-view', { onclick: () => d.remove() }, h('img', { src: png, alt: `Poster for ${loop.title || loop.theme}` })); document.body.append(d); return d.showModal(); }
    h('a', { href: png, download: `loopshot-${pad(loop.id)}.png` }).click();
  } finally { ring.destroy(); wrap.remove(); }
}
