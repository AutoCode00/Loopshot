import { DEMO, NETWORK } from './config.js';
import { h, url, logo, short, copy } from './util.js';
import { wallet, explain } from './chain/index.js';

export function nav() {
  const btn = h('button.btn.connect', { type: 'button' });
  const pop = h('div.pop', { hidden: true });
  const paint = () => {
    btn.textContent = !wallet.address ? 'Connect wallet' : wallet.chainOk ? short(wallet.address) : 'Switch to BOT Chain';
    btn.classList.toggle('mono', !!wallet.address && wallet.chainOk);
    if (!wallet.address) pop.hidden = true;
  };
  const say = (...kids) => { pop.replaceChildren(...kids); pop.hidden = false; };
  btn.onclick = async () => {
    if (wallet.address && wallet.chainOk) {
      if (!pop.hidden) { pop.hidden = true; return; }
      const c = h('button', { type: 'button', onclick: () => copy(wallet.address, c) }, 'Copy address');
      return say(h('span.mono', DEMO ? 'Demo wallet' : NETWORK.name), c, h('button', { type: 'button', onclick: () => wallet.disconnect() }, 'Disconnect'));
    }
    btn.disabled = true;
    try { await (wallet.address ? wallet.switchChain() : wallet.connect()); pop.hidden = true; }
    catch (e) {
      const x = explain(e);
      say(h('p', x.text), x.kind === 'nowallet' && h('a', { href: 'https://metamask.io/download/', target: '_blank', rel: 'noopener' }, 'Get MetaMask ↗'));
    } finally { btn.disabled = false; paint(); }
  };
  document.addEventListener('click', e => { if (!pop.hidden && !e.target.closest('.nav-wallet')) pop.hidden = true; });
  wallet.subs.add(paint); paint();

  const links = h('div.nav-links', { id: 'menu' },
    h('a.pill', { href: url('/wall') }, 'Loops'), h('a.pill', { href: url('/#how') }, 'How it works'), h('a.pill', { href: url('/#faq') }, 'FAQ'));
  const burger = h('button.pill.burger', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'menu', onclick: () => toggle() }, 'Menu');
  const toggle = on => burger.setAttribute('aria-expanded', String(el.classList.toggle('open', on)));
  links.onclick = () => toggle(false);
  const el = h('nav.nav', { 'aria-label': 'Main' },
    h('a.brand', { href: url('/'), 'aria-label': 'Loopshot home' }, h('span.brand-mark', logo()), h('span.brand-text', h('b', 'Loopshot'), h('small', 'twelve shots'))),
    links, h('div.nav-wallet', btn, pop), burger);
  return el;
}
