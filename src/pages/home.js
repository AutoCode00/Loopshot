import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { h, url, pad, left, date, RM } from '../util.js';
import { SIZE, DEMO } from '../config.js';
import { Ring } from '../ring.js';
import { mini, more, offline } from '../ui.js';
import { list } from '../chain/index.js';
import { byLeft, byClosed, firstOne } from './wall.js';
import samples from '../samples.json';

const sample = samples.loops.find(l => l.shots.length === SIZE);
const sampleShots = sample.shots.map((s, i) => ({ ...s, spot: i + 1, srcs: [url(s.src)] }));
const FAQ = [
  ['Can I delete my photo?', 'No, so choose well. The photo, your caption and your address stay on BOT Chain and IPFS. If something harmful gets through, the curator can hide it from this website, but the record stays.'],
  ['Who sees it?', 'Everyone. Every loop, open or closed, is on the public wall, and anyone with the link can open it.'],
  ['Does AI look at my photo?', 'No, only captions. AI reads them to check them before they are published, and to suggest a title and a two-sentence story when a ring closes.'],
  ['What does it cost?', 'Just gas, paid in BOT. Loopshot takes no fee, and there is no token to buy.'],
];

export default async function home({ root, go, onLeave }) {
  const rings = [];
  const keep = r => { rings.push(r); return r; };
  onLeave(() => rings.forEach(r => r.destroy()));

  /* 1 · Hero */
  const specks = [1, 2, 3].map(n => h(`i.speck.s${n}`));
  const heroHost = h('div.hero-ring', specks);
  const tag = h('a.mono.hero-tag', { href: url('/wall?tab=closed') }, '');
  const hero = h('section.hero', heroHost,
    h('div.hero-mid', h('h1.word', { 'aria-label': 'Loopshot' }, h('span', { 'aria-hidden': 'true' }, 'LOOP'), h('span', { 'aria-hidden': 'true' }, 'SHOT')),
      h('p.hero-sub', 'One theme. Twelve people. One photo each.'), more('Start a loop', '/app', '.big')),
    h('p.two-tone', h('span', 'A ring of photos'), h('span', 'made by twelve people')), tag,
    h('div.strip-bed', { 'aria-hidden': 'true' }), h('p.strip-line.big', { 'aria-hidden': 'true' }, 'Twelve frames, twelve people.'));

  /* 2 · Nearly full */
  const nearGrid = h('div.grid.four');
  const near = h('section.near', h('header', h('h2.big', 'Three spots left.'), h('p.lede', 'These rings are nearly full. The person who takes the last spot closes the loop for everyone.')), nearGrid);

  /* 3 · How */
  const howHost = h('div.how-ring');
  const steps = [['Pick a theme', 'Type it, or let AI suggest three. Starting a loop is one transaction.'], ['Pass it on', 'Send the link. Each person adds one photo and one caption, in the order they arrive.'], ['Close the ring', 'Photo twelve locks it for good. Then it gets a title, a story and a poster.']]
    .map(([t, p], i) => h('li', h('span.mono', String(i + 1)), h('h3', t), h('p', p)));
  const howTitle = h('div.how-title', h('b', sample.title), h('span.mono', sample.theme));
  const how = h('section.how', { id: 'how' }, h('h2.big', 'How a loop closes'), h('div.how-stage', h('div.strip-bed'), howHost, howTitle), h('ol.steps', steps));

  /* 4 · Closed */
  const closedGrid = h('div.grid.three');
  const closed = h('section.closed', h('header', h('h2.big', 'Closed for good'), more('See the wall', '/wall?tab=closed', '.white')), closedGrid);

  /* 5 · Themes */
  const peek = h('div.peek', { 'aria-hidden': 'true' }, samples.themes.map(t => h('img', { src: url(t.src), alt: '', loading: 'lazy' })));
  const themes = h('section.themes', h('h2.big', 'Theme ideas'),
    h('ol.theme-list', samples.themes.map((t, i) => h('li', h('a', { href: url('/app?theme=' + encodeURIComponent(t.theme)), 'data-i': i }, h('span', pad(i + 1)), h('b', t.theme), h('i', 'Start this one'))))), peek);

  /* 6 · FAQ */
  const faq = h('section.faq', { id: 'faq' }, h('h2.big', 'Before you add yours'), h('div', FAQ.map(([q, a], i) => h('details', { open: i === 0, name: 'faq' }, h('summary', q), h('p', a)))));

  /* 7 · Close */
  const lastHost = h('div.last-ring');
  const last = h('section.last', lastHost, h('div.last-mid', h('h2.huge', 'Start the first shot.'), more('Start a loop', '/app', '.big')));

  root.append(hero, near, how, closed, themes, faq, last);

  const narrow = () => innerWidth < 760;
  const heroRing = keep(new Ring(heroHost, {
    get rx() { return narrow() ? .41 : .425; }, get ry() { return narrow() ? .39 : .365; }, get under() { return narrow(); },   // on phones every photo stays behind the wordmark
    size: (w, hh) => narrow() ? w * .21 : Math.min(w * .125, hh * .24),
    depth: 1, skew: -.6, drift: 140, follow: true, dot: false, stripY: .1,
  }));
  const howRing = keep(new Ring(howHost, { get rx() { return narrow() ? .37 : Math.min(.36, 520 / innerWidth); }, ry: .39, size: (w, hh) => narrow() ? w * .21 : Math.min(170, hh * .22), stripY: 0 }));
  const lastRing = keep(new Ring(lastHost, { get rx() { return narrow() ? .4 : .42; }, ry: .39, size: (w, hh) => narrow() ? w * .2 : Math.min(w * .11, hh * .2), depth: .5, follow: true }));
  lastRing.set([]);

  heroRing.set(sampleShots, { eager: true });
  heroRing.open(.15);
  tag.textContent = DEMO ? `“${sample.title}”, a sample ring` : 'A sample ring, until the first one closes';
  if (!RM) gsap.from(hero.querySelectorAll('.word span, .hero-sub, .hero-mid .btn'), { y: 40, opacity: 0, duration: 1.1, stagger: .07, delay: .1, ease: 'expo.out', clearProps: 'transform,opacity' });

  // Three dots circle the wordmark: behind the letters on the far side, in front on the near side.
  const orbit = t => {
    if (heroRing.flat > .5) return;
    const W = heroHost.clientWidth, H = heroHost.clientHeight, small = narrow();
    specks.forEach((el, i) => {
      const a = t * [.42, .3, .36][i] + i * 2.1, tilt = [-.12, .1, .03][i];
      const x = Math.cos(a) * W * (small ? .36 : [.33, .29, .31][i]), y = Math.sin(a) * H * (small ? .11 : [.1, .12, .085][i]) - H * (small ? .1 : .075);
      const near = (Math.sin(a) + 1) / 2;
      el.style.transform = `translate(${x - heroRing.mx * 30 * near}px,${y + x * tilt}px) scale(${.5 + near * .6})`;
      el.style.zIndex = near > .5 ? 13 : 5;
    });
  };
  orbit(1.2);
  if (!RM) { gsap.ticker.add(orbit); onLeave(() => gsap.ticker.remove(orbit)); }

  const ctx = gsap.context(() => {
    if (RM) { howRing.set(sampleShots); howRing.point(SIZE); howTitle.classList.add('on'); steps.forEach(s => s.classList.add('on')); return; }

    // Hero: the ring flattens into a film strip.
    heroRing.pan = 0;
    gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: '+=110%', pin: true, scrub: .6 }, defaults: { ease: 'none' } })
      .to(hero.querySelector('.hero-mid'), { opacity: 0, y: -90, duration: .3 }, 0)
      .to(hero.querySelectorAll('.two-tone, .hero-tag, .speck'), { opacity: 0, duration: .2 }, 0)
      .to(heroRing, { flat: 1, duration: .62, ease: 'power2.inOut' }, .05)
      .fromTo(hero.querySelector('.strip-bed'), { opacity: 0, scaleX: .7 }, { opacity: 1, scaleX: 1, duration: .25 }, .42)
      .fromTo(hero.querySelector('.strip-line'), { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: .25 }, .5)
      .to(heroRing, { pan: 1, duration: .5 }, .5);

    // How: the strip fills frame by frame, then bends back into a ring and closes.
    howRing.flat = 1; howRing.pan = 0; howRing.set([]);
    let n = 0;
    const s = { p: 0 };
    const frame = () => {
      const want = Math.round(gsap.utils.clamp(0, 1, (s.p - .1) / .5) * SIZE);
      if (want !== n) { n = want; howRing.set(sampleShots.slice(0, n), { animate: true }); }
      howRing.pan = gsap.utils.clamp(0, 1, (s.p - .14) / .42);
      howRing.flat = 1 - gsap.parseEase('power2.inOut')(gsap.utils.clamp(0, 1, (s.p - .64) / .24));
      howRing.draw();
      const step = s.p < .1 ? 0 : s.p < .62 ? 1 : 2;
      steps.forEach((el, i) => el.classList.toggle('on', i === step));
      how.classList.toggle('bent', s.p > .66); howTitle.classList.toggle('on', s.p > .88);
    };
    frame();
    gsap.to(s, { p: 1, ease: 'none', onUpdate: frame, scrollTrigger: { trigger: how, start: 'top top', end: '+=230%', pin: true, scrub: .4 } });

    root.querySelectorAll('.near h2, .closed h2, .themes h2, .faq h2, .last h2').forEach(el => gsap.from(el, { y: 60, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } }));
    gsap.from('.theme-list li', { opacity: 0, y: 18, stagger: .035, duration: .6, ease: 'power3.out', scrollTrigger: { trigger: '.theme-list', start: 'top 82%' } });
    // Dot keeps circling the last, empty ring.
    lastRing.dotAt = 0;
    gsap.to(lastRing, { dotAt: SIZE, duration: 14, ease: 'none', repeat: -1 });
  }, root);
  onLeave(() => ctx.revert());

  /* Theme preview follows the cursor */
  if (matchMedia('(hover:hover)').matches) {
    const px = gsap.quickTo(peek, 'x', { duration: RM ? 0 : .5, ease: 'power3' }), py = gsap.quickTo(peek, 'y', { duration: RM ? 0 : .5, ease: 'power3' });
    const listEl = themes.querySelector('.theme-list');
    listEl.addEventListener('pointermove', e => { const r = themes.getBoundingClientRect(); px(e.clientX - r.left + 28); py(e.clientY - r.top - 90); });
    listEl.addEventListener('pointerover', e => { const a = e.target.closest('a'); if (!a) return; peek.classList.add('on'); [...peek.children].forEach((m, i) => m.classList.toggle('on', i === Number(a.dataset.i))); });
    listEl.addEventListener('pointerleave', () => peek.classList.remove('on'));
  }

  /* Contract data arrives after the first paint */
  const put = (grid, loops, dark) => { grid.replaceChildren(...loops.map(l => { const m = mini(l, { dark }); keep(m.ring); requestAnimationFrame(() => m.ring.measure()); return m.el; })); };
  async function load() {
    try {
      const { loops } = await list();
      const open = loops.filter(l => !l.closed).sort(byLeft), done = loops.filter(l => l.closed).sort(byClosed);
      const tight = open.filter(l => left(l) <= 3);
      if (open.length) { const show = (tight.length ? tight : open).slice(0, 4); nearGrid.classList.toggle('three', show.length < 4); put(nearGrid, show); } else nearGrid.replaceChildren(firstOne('No loops are open yet.', onLeave));
      if (done.length) put(closedGrid, done.slice(0, 6), true); else closedGrid.replaceChildren(firstOne('No ring has closed yet.', onLeave, true));
      const top = done.find(l => !l.shots.some(s => s.hidden));
      if (top && !DEMO) { heroRing.set(top.shots, { eager: true }); tag.href = url(`/l/${top.id}`); tag.textContent = `“${top.title || top.theme}”, closed ${date(top.shots.at(-1).at)}`; }
      if (DEMO && top) { const l = done.find(x => x.theme === sample.theme); if (l) tag.href = url(`/l/${l.id}`); }
    } catch (e) { console.error(e); nearGrid.replaceChildren(offline(load)); closedGrid.replaceChildren(); }
    ScrollTrigger.refresh();
  }
  nearGrid.append(...Array.from({ length: 4 }, () => h('div.ghost-card')));
  load();
}
