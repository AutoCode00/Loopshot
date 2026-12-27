// One interface for the page code, two sources behind it: the contract, or the labelled demo.
import { DEMO } from '../config.js';
const impl = await (DEMO ? import('./demo.js') : import('./live.js'));
export const { wallet, list, loop, stats, start, addShot, setTitle, hide, curator } = impl;

/** Turns wallet and contract errors into something a person can act on. */
export function explain(e) {
  const code = e?.revert?.name ?? e?.code ?? e?.info?.error?.code;
  const map = {
    LoopClosed: ['closed', 'The ring just closed.'],
    AlreadyJoined: ['joined', 'You are already in this loop.'],
    AlreadyTitled: ['titled', 'This loop already has a title.'],
    NotStarter: ['starter', 'Only the person who started this loop can name it.'],
    BadText: ['text', 'That text is empty or too long.'],
    ACTION_REJECTED: ['rejected', 'You cancelled in your wallet. Nothing was sent.'],
    4001: ['rejected', 'You cancelled in your wallet. Nothing was sent.'],
    '-32002': ['pending', 'Your wallet already has a request open. Check MetaMask.'],
    INSUFFICIENT_FUNDS: ['funds', 'You need a little BOT in your wallet to pay for gas.'],
    CALL_EXCEPTION: ['failed', 'BOT Chain did not accept the transaction. Try again.'],
    NO_WALLET: ['nowallet', 'Install MetaMask to add to a loop. You can browse without it.'],
  };
  if (/insufficient funds/i.test(e?.message ?? '')) return { kind: 'funds', text: map.INSUFFICIENT_FUNDS[1] };
  const [kind, text] = map[code] ?? ['failed', 'Something went wrong. Try again.'];
  if (kind === 'failed') console.error(e);
  return { kind, text };
}
