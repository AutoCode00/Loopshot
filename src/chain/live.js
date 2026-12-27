import { JsonRpcProvider, BrowserProvider, Contract } from 'ethers';
import abi from './abi.json';
import { CONTRACT_ADDRESS, NETWORK, GATEWAYS } from '../config.js';

const rpc = new JsonRpcProvider(NETWORK.rpc, NETWORK.chainId, { staticNetwork: true, batchMaxCount: 40 });
const read = new Contract(CONTRACT_ADDRESS, abi, rpc);
const HEX = '0x' + NETWORK.chainId.toString(16);
const isCid = c => /^(Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{50,90})$/.test(c);

/* ---------- wallet ---------- */
const found = [];
addEventListener('eip6963:announceProvider', e => found.push(e.detail));
dispatchEvent(new Event('eip6963:requestProvider'));
const eth = () => found.find(p => p.info.rdns === 'io.metamask')?.provider ?? window.ethereum ?? found[0]?.provider;

let hooked;
export const wallet = {
  address: null, chainOk: true, subs: new Set(),
  get installed() { return !!eth(); },
  emit() { for (const f of this.subs) f(); },
  async sync(method = 'eth_accounts') {
    const p = eth();
    if (!p) return;
    const [a] = await p.request({ method });
    this.address = a ?? null;
    this.chainOk = (await p.request({ method: 'eth_chainId' })).toLowerCase() === HEX;
    if (hooked !== p) {
      hooked = p;
      p.on?.('accountsChanged', ([x]) => { this.address = x ?? null; this.emit(); });
      p.on?.('chainChanged', c => { this.chainOk = c.toLowerCase() === HEX; this.emit(); });
    }
    this.emit();
  },
  async restore() { if (localStorage.getItem('loopshot:wallet')) await this.sync().catch(() => {}); },
  async connect() {
    if (!eth()) throw Object.assign(new Error('no wallet'), { code: 'NO_WALLET' });
    await this.sync('eth_requestAccounts');
    localStorage.setItem('loopshot:wallet', '1');
    if (!this.chainOk) await this.switchChain();
    return this.address;
  },
  async switchChain() {
    const p = eth();
    try { await p.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: HEX }] }); }
    catch (e) {
      if (e.code !== 4902 && e.data?.originalError?.code !== 4902) throw e;
      await p.request({ method: 'wallet_addEthereumChain', params: [{ chainId: HEX, chainName: NETWORK.name, nativeCurrency: NETWORK.currency, rpcUrls: [NETWORK.rpc], blockExplorerUrls: [NETWORK.explorer] }] });
    }
    await this.sync();
  },
  disconnect() { this.address = null; localStorage.removeItem('loopshot:wallet'); this.emit(); },
};

/* ---------- reading ---------- */
const shape = (id, [l, , hidden], shots) => ({
  id, starter: l.starter, theme: l.theme, title: l.title, story: l.story, at: Number(l.at), closed: l.closed,
  shots: shots.map((s, i) => ({
    spot: i + 1, author: s.author, caption: s.caption, at: Number(s.at), cid: s.cid,
    hidden: !!(Number(hidden) >> i & 1) || !isCid(s.cid),
    srcs: isCid(s.cid) ? GATEWAYS.map(g => g + s.cid) : [],
  })),
});
export async function loop(id) {
  if (!Number.isSafeInteger(id) || id < 0) return null;
  try { return shape(id, ...await Promise.all([read.getLoop(id), read.shotsOf(id)])); }
  catch (e) { if (e.revert?.name === 'NoSuchLoop') return null; throw e; }
}
/** Newest loops first. */
export async function list(limit = 60) {
  const total = Number(await read.total());
  const ids = Array.from({ length: Math.min(limit, total) }, (_, i) => total - 1 - i);
  return { total, loops: await Promise.all(ids.map(loop)) };
}
export async function stats() {
  const [a, b, c] = await Promise.all([read.total(), read.shotsAdded(), read.ringsClosed()]);
  return { loops: Number(a), shots: Number(b), closed: Number(c) };
}
export const curator = () => read.curator();

/* ---------- writing ---------- */
async function send(method, args, onSent) {
  await wallet.connect();
  const signer = await new BrowserProvider(eth()).getSigner();
  const c = new Contract(CONTRACT_ADDRESS, abi, signer);
  // Ask our own node first, so contract errors come back readable whatever the wallet does with them.
  await read[method].staticCall(...args, { from: wallet.address });
  const tx = await c[method](...args);
  onSent?.(tx.hash);
  return rpc.waitForTransaction(tx.hash, 1, 120_000).then(async r => {
    if (!r) throw new Error('timed out');
    if (r.status === 0) {
      await read[method].staticCall(...args, { from: wallet.address });   // throws the reason, for example LoopClosed
      throw Object.assign(new Error('reverted'), { code: 'CALL_EXCEPTION' });
    }
    return r.logs.map(l => { try { return read.interface.parseLog(l); } catch { return null; } }).filter(Boolean);
  });
}
export const start = async (theme, onSent) => Number((await send('start', [theme], onSent)).find(l => l.name === 'Started').args.id);
export const addShot = async (id, { cid, caption }, onSent) => Number((await send('addShot', [id, cid, caption], onSent)).find(l => l.name === 'ShotAdded').args.spot);
export const setTitle = (id, title, story, onSent) => send('setTitle', [id, title, story], onSent);
export const hide = (id, spot, on, onSent) => send('hide', [id, spot, on], onSent);
