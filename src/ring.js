// The ring: twelve spots on an ellipse, filled or still empty, with Dot travelling along it.
// It can also flatten into a straight film strip (flat: 0 → 1).
import gsap from 'gsap';
import { SIZE } from './config.js';
import { h, pad, RM, tone } from './util.js';

const LEAN = [-7, 4, -3, 6, -5, 3, -6, 5, -2, 7, -4, 3];   // each frame's own small tilt, in degrees
const rad = d => d * Math.PI / 180;
const mix = (a, b, t) => a + (b - a) * t;

/** An <img> that tries each gateway in turn. */
export function photo(shot, eager) {
  const img = h('img', { alt: shot.caption, draggable: false, decoding: 'async', loading: eager ? 'eager' : 'lazy' });
  let n = 0;
  if (/^https?:/.test(shot.srcs[0] ?? '')) img.crossOrigin = 'anonymous';
  img.onerror = () => { if (++n < shot.srcs.length) img.src = shot.srcs[n]; else img.closest('.tile')?.classList.add('lost'); };
  img.src = shot.srcs[0] ?? '';
  return img;
}

export class Ring {
  /**
   * @param o.rx,o.ry  radii as a share of the host's width and height
   * @param o.size     (W, H) => frame width in px
   * @param o.depth    how much nearer frames grow, 0 to 1
   * @param o.drift    seconds per lap, 0 = still
   * @param o.follow   lean towards the cursor
   * @param o.pick     (spot) => void; makes the frames focusable buttons
   */
  constructor(host, o = {}) {
    this.host = host;
    this.o = { rx: .42, ry: .39, size: (w, hh) => w < 600 ? w * .175 : Math.min(w * .13, hh * .23), depth: 0, drift: 0, follow: false, dot: true, turn: 0, ...o };
    this.phase = 0; this.flat = 0; this.lift = 0; this.mx = 0; this.my = 0; this.tx = 0; this.ty = 0;
    this.out = Array(SIZE).fill(1);
    this.shots = [];
    this.el = h('div.ring', { role: this.o.pick ? 'group' : null, 'aria-label': this.o.pick ? 'Photo ring. Use the arrow keys to move between spots.' : null });
    this.tiles = Array.from({ length: SIZE }, (_, i) => {
      const inner = h('div.tile-in', h('span.tile-n', pad(i + 1)));
      const t = h((this.o.pick ? 'button' : 'div') + '.tile', { type: this.o.pick ? 'button' : null, tabindex: this.o.pick ? (i ? '-1' : '0') : null, 'aria-label': this.o.pick ? `Spot ${i + 1}, empty` : null }, inner);
      if (this.o.pick) t.onclick = () => this.o.pick(i + 1);
      this.el.append(t);
      return t;
    });
    if (this.o.pick) this.el.addEventListener('keydown', e => this.keys(e));
    this.dot = h('i.dot'); this.dotAt = -1; this.dotOut = this.o.dot ? 1 : 0;
    if (this.o.dot) this.el.append(this.dot);
    host.append(this.el);
    this.ro = new ResizeObserver(() => this.measure()); this.ro.observe(host);
    this.measure();
    this.move = e => { const r = host.getBoundingClientRect(); this.tx = (e.clientX - r.left) / r.width - .5; this.ty = (e.clientY - r.top) / r.height - .5; };
    if (this.o.follow && !RM) addEventListener('pointermove', this.move, { passive: true });
    this.seen = true;
    this.io = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; }); this.io.observe(host);
    this.tick = (t, dt) => {
      if (!this.seen) return;
      if (this.o.drift && !RM) this.phase += dt / 1000 * 360 / this.o.drift * (1 - this.flat) * (this.hold ? .15 : 1);
      this.mx += (this.tx - this.mx) * .06; this.my += (this.ty - this.my) * .06;
      this.draw();
    };
    if (this.o.drift || this.o.follow) gsap.ticker.add(this.tick);
  }
  measure() {
    this.W = this.host.clientWidth; this.H = this.host.clientHeight;
    this.w = Math.round(this.o.size(this.W, this.H));
    this.el.style.setProperty('--w', this.w + 'px');
    this.draw();
  }
  /** Where a (possibly fractional) spot index sits right now. */
  at(i, out = 1) {
    const { W, H, w, o } = this;
    const a = rad(-90 + i * 30 + this.phase + o.turn);
    const near = (Math.sin(a - (o.skew ?? 0)) + 1) / 2;
    const swing = this.mx * .1;
    const cx = Math.cos(a) * W * o.rx * out, cy = Math.sin(a) * H * o.ry * out;
    let x = cx * Math.cos(swing) - cy * Math.sin(swing) - this.mx * 46 * (near - .3);
    let y = cx * Math.sin(swing) + cy * Math.cos(swing) - this.my * 34 * (near - .3);
    let s = mix(1, .5 + near * .72, o.depth) * mix(.3, 1, out);
    const k = this.flat;
    if (k) {
      // On narrow screens the strip is wider than the page and slides past as it flattens.
      const step = Math.max(W / SIZE, 104);
      const slide = (step * SIZE - W) / 2;
      x = mix(x, (i - (SIZE - 1) / 2) * step + slide * (1 - 2 * (this.pan ?? .5)), k);
      y = mix(y, H * (o.stripY ?? .08), k);
      s = mix(s, step * .93 / w, k);
    }
    return { x, y, s, near, k };
  }
  draw() {
    if (!this.W) return;
    this.tiles.forEach((t, i) => {
      const p = this.at(i, this.out[i]);
      const r = LEAN[i] * (1 - p.k);
      t.style.transform = `translate(-50%,-50%) translate(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px) rotate(${r.toFixed(2)}deg) scale(${p.s.toFixed(4)})`;
      if (this.o.depth) { t.style.zIndex = p.k > .5 ? 12 : Math.round(p.near * (this.o.under ? 9 : 20)); t.style.setProperty('--near', (p.near * (1 - p.k)).toFixed(2)); }
    });
    if (this.o.dot && this.dotAt >= 0) {
      const p = this.at(this.dotAt, 1);
      this.dot.style.transform = `translate(-50%,-50%) translate(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px)`;
    }
  }
  fill(i, shot, eager) {
    const t = this.tiles[i], inner = t.firstChild;
    t.classList.toggle('full', !!shot); t.classList.toggle('hid', !!shot?.hidden); t.classList.remove('lost');
    inner.querySelector('img')?.remove();
    if (shot && !shot.hidden) inner.prepend(photo(shot, eager));
    if (this.o.pick) t.setAttribute('aria-label', shot ? `Spot ${i + 1}: ${shot.hidden ? 'hidden photo' : shot.caption}` : `Spot ${i + 1}, empty`);
  }
  /** Show these shots. New ones pop in when `animate` is set. */
  set(shots, { animate = false, eager = false } = {}) {
    for (let i = 0; i < SIZE; i++) {
      const a = this.shots[i], b = shots[i];
      if (a === b || (a && b && a.srcs[0] === b.srcs[0] && a.hidden === b.hidden)) continue;
      this.fill(i, b, eager);
      if (animate && b && !RM) gsap.from(this.tiles[i].firstChild, { scale: .4, opacity: 0, duration: .7, ease: 'back.out(1.7)' });
    }
    this.shots = [...shots];
    this.point(shots.length, animate);
  }
  /** Dot goes forward along the ring to the next empty spot. */
  point(n, animate) {
    if (!this.o.dot) return;
    this.dot.dataset.tone = tone(SIZE - n);
    const to = n >= SIZE ? SIZE - 1 : n;
    gsap.killTweensOf(this, 'dotAt');
    if (!animate || RM || this.dotAt < 0) { this.dotAt = to; this.draw(); this.dot.classList.toggle('gone', n >= SIZE); return; }
    this.dot.classList.remove('gone');
    if (n >= SIZE) { gsap.delayedCall(.5, () => { if (this.shots.length >= SIZE) this.dot.classList.add('gone'); }); return; }
    gsap.to(this, { dotAt: to, duration: 1, ease: 'power3.inOut', onUpdate: () => this.draw() });
  }
  /** Dot runs one lap and the frames pulse in order. */
  celebrate() {
    if (RM) return Promise.resolve();
    this.dot.classList.remove('gone'); this.dot.dataset.tone = 'yellow';
    this.dotAt = SIZE - 1;
    const tl = gsap.timeline();
    tl.to(this, { dotAt: SIZE * 2 - 1, duration: 2.4, ease: 'power1.inOut', onUpdate: () => this.draw() });
    this.tiles.forEach((t, i) => tl.to(t.firstChild, { scale: 1.16, duration: .16, yoyo: true, repeat: 1, ease: 'power2.out' }, .14 + i * .18));
    tl.add(() => this.dot.classList.add('gone'), '>');
    return tl.then();
  }
  /** Frames fly out from the centre to their spots. */
  open(delay = 0) {
    if (RM) return;
    this.out.fill(0); this.draw();
    const s = { v: 0 };
    this.out.forEach((_, i) => {
      const o = { v: 0 };
      gsap.to(o, { v: 1, duration: 1.5, delay: delay + i * .055, ease: 'expo.out', onUpdate: () => { this.out[i] = o.v; if (!this.o.drift) this.draw(); } });
      gsap.fromTo(this.tiles[i].firstChild, { opacity: 0 }, { opacity: 1, duration: .4, delay: delay + i * .055 });
    });
    return s;
  }
  keys(e) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const i = this.tiles.indexOf(document.activeElement);
    if (!step || i < 0) return;
    e.preventDefault();
    const n = this.tiles[(i + step + SIZE) % SIZE];
    this.tiles[i].tabIndex = -1; n.tabIndex = 0; n.focus();
  }
  destroy() {
    gsap.ticker.remove(this.tick); removeEventListener('pointermove', this.move);
    this.ro.disconnect(); this.io.disconnect(); gsap.killTweensOf(this); this.el.remove();
  }
}
