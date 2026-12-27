import gsap from 'gsap';
import qrcode from 'qrcode-generator';
import { DEMO, PREVIEW, SIZE, LIMITS, NETWORK } from '../config.js';
import { h, svg, url, pad, short, same, left, spotsLeft, date, copy, RM } from '../util.js';
import { Ring } from '../ring.js';
import { note, transact, sheet, lightbox, offline, mini, field, more } from '../ui.js';
import { loop as getLoop, list, addShot, setTitle, hide, curator, wallet } from '../chain/index.js';
import { suggestTitle } from '../api.js';
import { addSheet } from './add.js';
import { byLeft } from './wall.js';
import { fresh } from './start.js';

export default async function loopPage(ctx) {
  const { root, params, onLeave } = ctx;
  const id = Number(params[0]);
  let loop, owner;
  try { loop = await getLoop(id); } catch (e) { console.error(e); root.append(h('section.empty.tall', offline(() => location.reload()))); return; }
  if (!ctx.live) return;
  if (!loop) { root.append(h('section.empty.tall', h('h1', 'There is no loop with this number.'), more('See all loops', '/wall'))); return; }
  document.title = `${loop.title || loop.theme} · Loopshot`;
  const link = PREVIEW ? `https://loopshot.example/l/${id}` : location.origin + url(`/l/${id}`);

  const host = h('div.stage-ring'), centre = h('div.stage-centre.loop-centre');
  const stage = h('section.stage.loop-stage', host, centre);
  const authors = h('ol.authors'), bar = h('div.sticky');
  root.append(stage, h('section.loop-below', h('h2', 'Twelve people'), authors), bar);

  const mine = () => loop.shots.find(s => same(s.author, wallet.address));
  let open;   // the sheet on screen
  const swing = on => { stage.classList.toggle('aside', on); };
  const openSheet = (title, done) => { open?.shut(); open = sheet(title, () => { open = null; swing(false); done?.(); }); swing(true); return open; };

  const ring = new Ring(host, { depth: .25, follow: true, rx: .41, ry: .385, pick: spot => {
    if (loop.shots[spot - 1]) lightbox(loop, spot, hideButton);
    else if (!loop.closed) add();
  } });
  ring.set(loop.shots, { eager: true }); ring.open();
  onLeave(() => ring.destroy());

  function paint(reveal) {
    const me = mine(), n = left(loop);
    const canName = loop.closed && !loop.title && same(loop.starter, wallet.address);
    const act = loop.closed
      ? [canName && h('button.btn.big', { type: 'button', onclick: name }, 'Name this loop'), h('button.btn' + (canName ? '.ghost' : '.big'), { type: 'button', onclick: poster }, 'Download poster')]
      : me ? [h('button.btn.big', { type: 'button', onclick: share }, 'Pass the link on')]
        : [h('button.btn.big', { type: 'button', onclick: add }, 'Add my shot'), h('button.btn.ghost', { type: 'button', onclick: share }, 'Share')];
    centre.replaceChildren(
      h('span.mono.kicker', `Loop ${pad(id)}`, ' · ', loop.closed ? `closed ${date(loop.shots.at(-1).at)}` : [h('i.dot-s', { 'data-tone': n <= 3 ? 'orange' : 'blue' }), spotsLeft(loop)]),
      h('h1.loop-h', loop.closed && loop.title ? loop.title : loop.theme),
      ...[loop.closed && loop.title && h('p.story', loop.story),
        loop.closed && !loop.title && h('p.story', canName ? 'Your ring is full. Give it a name.' : 'The ring is closed. The person who started it can name it.'),
        !loop.closed && me && h('p.story', `You’re spot ${pad(me.spot)}. Pass the link on.`),
        h('div.row', act)].filter(Boolean));
    if (reveal && !RM) gsap.from(centre.children, { opacity: 0, y: 14, duration: .7, stagger: .08, ease: 'power3.out' });
    bar.replaceChildren(...(loop.closed ? [] : [me ? h('button.btn.big', { type: 'button', onclick: share }, 'Pass the link on') : h('button.btn.big', { type: 'button', onclick: add }, 'Add my shot')]));
    authors.replaceChildren(...Array.from({ length: SIZE }, (_, i) => {
      const s = loop.shots[i];
      return h('li' + (s ? '' : '.none'), h('span.mono', pad(i + 1)), s ? h('b', s.hidden ? 'Hidden photo' : s.caption) : h('b', 'Empty'),
        s ? h('a.mono', { href: DEMO ? null : `${NETWORK.explorer}/address/${s.author}`, target: '_blank', rel: 'noopener' }, short(s.author) + (same(s.author, wallet.address) ? ' (you)' : '')) : h('span.mono', '—'));
    }));
  }
  paint();
  wallet.subs.add(paintNow); onLeave(() => wallet.subs.delete(paintNow));
  function paintNow() { paint(); if (!DEMO && wallet.address && owner === undefined) curator().then(a => { owner = a; }, () => {}); }
  paintNow();

  function hideButton(s, close) {
    if (!same(owner, wallet.address)) return null;
    const st = note();
    const b = h('button.btn.ghost', { type: 'button', onclick: async () => { if (await transact(b, st, sent => hide(id, s.spot, !s.hidden, sent))) { close(); refresh(); } } }, s.hidden ? 'Show again' : 'Hide from site');
    return h('div', b, st.el);
  }

  /** Read the loop again and animate whatever changed. */
  async function refresh({ quiet } = {}) {
    const was = loop, next = await getLoop(id).catch(() => null);
    if (!next || !ctx.live) return;
    loop = next;
    ring.set(loop.shots, { animate: true, eager: true });
    if (loop.closed && !was.closed) {
      if (open?.adding && !quiet) justClosed(open);
      stage.classList.add('closing');
      await ring.celebrate(); stage.classList.remove('closing');
      paint(true);
    } else if (loop.shots.length !== was.shots.length || loop.title !== was.title || loop.shots.some((s, i) => s.hidden !== was.shots[i]?.hidden)) paint(loop.title !== was.title);
  }
  if (!DEMO) {
    let busy; const t = setInterval(async () => { if (busy || document.hidden || (loop.closed && loop.title)) return; busy = true; await refresh(); busy = false; }, 6000);
    onLeave(() => clearInterval(t));
  }

  async function justClosed(s) {
    s.adding = false; s.title('The ring just closed');
    const box = h('div.similar');
    s.body.replaceChildren(h('p', 'Someone took the last spot before you. These loops still need photos:'), box);
    const { loops } = await list().catch(() => ({ loops: [] }));
    const near = loops.filter(l => !l.closed && !l.shots.some(x => same(x.author, wallet.address))).sort(byLeft).slice(0, 4);
    if (!near.length) box.append(h('p', 'No other loop is open right now.'), more('Start a loop', '/app'));
    for (const l of near) { const m = mini(l); box.append(m.el); m.ring.measure(); }
  }

  function add() {
    if (mine()) return share();
    const s = openSheet(`Add to “${loop.theme}”`); s.adding = true;
    addSheet(s, {
      spot: () => loop.shots.length + 1,
      send: (photo, caption, sent) => addShot(id, { ...photo, caption }, sent),
      onError: x => {
        if (x.kind === 'closed') { refresh({ quiet: true }); justClosed(s); return true; }
        if (x.kind === 'joined') { s.shut(); refresh().then(share); return true; }
      },
      done: async (spot, preview) => { s.adding = false; await fly(preview, spot, s); await refresh({ quiet: true }); if (!loop.closed) share(); },
    });
  }

  /** The photo lifts out of the sheet and travels to its spot. */
  async function fly(preview, spot, s) {
    const from = preview.getBoundingClientRect();
    const src = preview.toDataURL('image/jpeg', .8);
    s.shut();
    const tile = ring.tiles[spot - 1];
    tile.scrollIntoView({ block: 'center', behavior: 'auto' });
    if (RM) return;
    const { MotionPathPlugin } = await import('gsap/MotionPathPlugin'); const { Flip } = await import('gsap/Flip');
    gsap.registerPlugin(MotionPathPlugin, Flip);
    await new Promise(r => setTimeout(r, 420));   // the ring slides back first
    const to = tile.getBoundingClientRect(), w = ring.w;
    const ghost = h('img.fly', { src, alt: '', style: { left: `${to.left + to.width / 2 - w / 2}px`, top: `${to.top + to.height / 2 - w * .375}px`, width: `${w}px` } });
    const start = h('div', { style: { position: 'fixed', left: `${from.left}px`, top: `${Math.min(from.top, innerHeight - 80)}px`, width: `${from.width}px`, height: `${from.height}px` } });
    document.body.append(start, ghost);
    Flip.fit(ghost, start, { scale: true }); start.remove();
    const x = gsap.getProperty(ghost, 'x'), y = gsap.getProperty(ghost, 'y');
    const c = host.getBoundingClientRect(), mx = c.left + c.width / 2 - to.left, my = c.top + c.height * .8 - to.top;
    await gsap.to(ghost, { motionPath: { path: [{ x, y }, { x: mix(x, 0, .5) + mx * .15, y: mix(y, 0, .5) + my * .25 }, { x: 0, y: 0 }], curviness: 1.3 }, scaleX: 1, scaleY: 1, rotation: -4, duration: 1.15, ease: 'power3.inOut' }).then();
    ghost.remove();
  }

  function share() {
    const s = openSheet(loop.shots.length ? 'Pass it on' : 'Your loop is open');
    const qr = qrcode(0, 'M'); qr.addData(link); qr.make();
    const code = svg(qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }));
    code.setAttribute('role', 'img'); code.setAttribute('aria-label', 'QR code for this loop');
    const b = h('button.btn', { type: 'button', onclick: () => copy(link, b) }, 'Copy link');
    const me = mine();
    s.body.append(h('p', me ? `You’re spot ${pad(me.spot)}. ${left(loop) === 1 ? 'One more person closes the ring.' : `${left(loop)} more people close the ring.`}` : loop.shots.length ? 'Each person can add one photo.' : 'Send this link to eleven people, then add your own shot.'),
      h('div.qr', code), h('p.mono.link', link), h('div.row', b, navigator.share && h('button.btn.ghost', { type: 'button', onclick: () => navigator.share({ title: 'Loopshot', text: `Add one photo to “${loop.theme}”`, url: link }).catch(() => {}) }, 'Share…'),
        !me && !loop.closed && h('button.btn.ghost', { type: 'button', onclick: add }, 'Add my shot')));
  }

  function name() {
    const s = openSheet('Name this loop');
    const st = note();
    const t = field({ label: 'Title', max: LIMITS.title }), y = field({ label: 'Story', max: LIMITS.story, multiline: true });
    const again = h('button.btn.ghost', { type: 'button', onclick: write }, 'Write another');
    const save = h('button.btn.big', { type: 'button', onclick: async () => {
      if (!t.value || !y.value) return st.error('A title and a story are both needed.');
      if (await transact(save, st, sent => setTitle(id, t.value, y.value, sent))) { s.shut(); refresh(); }
    } }, 'Save title');
    s.body.append(h('p', 'AI reads the twelve captions, never the photos. Change anything you like. You can save only once.'), t.el, y.el, h('div.row', again, save), st.el);
    async function write() {
      again.disabled = save.disabled = true; st.busy('Reading twelve captions…');
      try { const r = await suggestTitle(loop); t.value = r.title; y.value = r.story; st.clear(); }
      catch (e) { st.error(e.code === 'off' ? e.message : `${e.message} You can also type your own.`); }
      again.disabled = save.disabled = false;
    }
    write();
  }

  async function poster(e) {
    const b = e.currentTarget, was = b.textContent; b.disabled = true; b.textContent = 'Drawing the poster…';
    try { await (await import('../poster.js')).poster(loop); b.textContent = was; }
    catch (err) { console.error(err); b.textContent = 'Did not work. Try again'; }
    b.disabled = false;
  }

  if (fresh.id === id) { fresh.id = null; share(); }
}
const mix = (a, b, t) => a + (b - a) * t;
