import '@fontsource-variable/epilogue';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/unbounded/800.css';
import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { BASE, h, RM, url } from './util.js';
import { DEMO, PREVIEW } from './config.js';
import { wallet } from './chain/index.js';
import { nav } from './nav.js';
import { footer } from './footer.js';
import home from './pages/home.js';
import start from './pages/start.js';
import loopPage from './pages/loop.js';
import wall from './pages/wall.js';
import privacy from './pages/privacy.js';

gsap.registerPlugin(ScrollTrigger);
if (RM) document.documentElement.classList.add('rm');

const routes = [
  [/^$/, home, 'Loopshot: one theme, twelve people, one photo each'],
  [/^app$/, start, 'Start a loop · Loopshot'],
  [/^l\/(\d+)$/, loopPage, 'Loop · Loopshot'],
  [/^wall$/, wall, 'Loops · Loopshot'],
  [/^privacy$/, privacy, 'Privacy · Loopshot'],
];
const app = document.getElementById('app');
const foot = footer();
document.body.prepend(h('a.skip', { href: '#app' }, 'Skip to content'), nav());
document.body.append(foot.el);
if (DEMO) document.body.append(h('p.demo.mono', 'Demo: sample loops, nothing goes on-chain'));

const ROOT = new URL(BASE, document.baseURI).pathname;
let here = PREVIEW ? new URL(ROOT, location.href) : null;   // the preview keeps its address in memory
const place = () => here ?? location;
const visit = u => { if (PREVIEW) here = u; else history.pushState(null, '', u.href); render(); };

let leave, turn = 0;
async function render() {
  const mine = ++turn;
  const path = place().pathname.slice(ROOT.length).replace(/\/$/, '');
  const hit = routes.map(([re, page, title]) => ({ m: path.match(re), page, title })).find(r => r.m);
  leave?.(); leave = null;
  document.querySelectorAll('.sheet').forEach(s => s.remove());
  ScrollTrigger.getAll().forEach(t => t.kill());
  const root = h('main.page', { tabindex: '-1' });
  app.replaceChildren(root);
  document.title = hit?.title ?? 'Not found · Loopshot';
  document.body.dataset.page = path.split('/')[0] || 'home';
  scrollTo(0, 0);
  const cleanups = [];
  const ctx = { root, go, params: hit?.m.slice(1), query: new URLSearchParams(place().search), onLeave: f => cleanups.push(f), get live() { return mine === turn; } };
  leave = () => cleanups.forEach(f => f());
  if (!hit) root.append(h('section.empty.tall', h('h1', 'This page is an empty frame.'), h('a.btn', { href: url('/') }, 'Go to the start')));
  else await hit.page(ctx);
  if (mine !== turn) return;
  if (!RM) gsap.from(root, { opacity: 0, duration: .35, clearProps: 'opacity' });
  foot.refresh();
  jump();
}
function jump() {
  const { hash } = place();
  if (!hash) return;
  const el = document.getElementById(hash.slice(1));
  ScrollTrigger.refresh();
  el?.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' });
}
const go = to => visit(new URL(url(to), document.baseURI));

document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (!a || a.target || a.hasAttribute('download') || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  const u = new URL(a.href);
  if (u.origin !== location.origin || !u.pathname.startsWith(ROOT) || a.classList.contains('skip')) return;
  e.preventDefault();
  const samePage = u.pathname === place().pathname && u.search === place().search;
  if (samePage && u.hash) { if (PREVIEW) here = u; else history.replaceState(null, '', u.href); return jump(); }
  visit(u);
});
addEventListener('popstate', render);
await wallet.restore();
await document.fonts.load('800 80px Unbounded').catch(() => {});
render();
