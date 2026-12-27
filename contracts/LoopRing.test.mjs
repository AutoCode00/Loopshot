import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ganache from 'ganache';
import { BrowserProvider, ContractFactory } from 'ethers';

const abi = JSON.parse(fs.readFileSync('src/chain/abi.json'));
const { bytecode } = JSON.parse(fs.readFileSync('contracts/LoopRing.bytecode.json'));
const provider = new BrowserProvider(ganache.provider({ logging: { quiet: true }, chain: { hardfork: 'merge', chainId: 677 }, wallet: { totalAccounts: 14 } }));
const who = await Promise.all((await provider.send('eth_accounts', [])).map(a => provider.getSigner(a)));
const c = await new ContractFactory(abi, bytecode, who[0]).deploy();
await c.waitForDeployment();
const as = i => c.connect(who[i]);
const send = async p => (await p).wait();
const fails = async (fn, name) => {
  try { await fn(); } catch (e) { const d = e.data ?? e.info?.error?.data?.result ?? e.info?.error?.data; const n = e.revert?.name ?? c.interface.parseError(typeof d === 'string' ? d : d?.result)?.name; assert.equal(n, name); return; }
  assert.fail('expected ' + name);
};

test('text limits count characters, not bytes', async () => {
  await fails(() => c.start.staticCall(''), 'BadText');
  await fails(() => c.start.staticCall('x'.repeat(61)), 'BadText');
  assert.equal(await c.start.staticCall('📷'.repeat(60)), 0n);
  await fails(() => c.start.staticCall('📷'.repeat(61)), 'BadText');
});

test('full life of a loop', async () => {
  await send(as(1).start('Something round'));
  await fails(() => c.addShot.staticCall(9, 'bafy', 'x'), 'NoSuchLoop');
  for (let i = 1; i <= 12; i++) {
    if (i === 12) await fails(() => as(1).setTitle.staticCall(0, 't', 's'), 'LoopStillOpen');
    const r = await send(as(i).addShot(0, 'bafy' + i, 'cap ' + i));
    const names = r.logs.map(l => c.interface.parseLog(l));
    assert.equal(names[0].args.spot, BigInt(i));
    assert.equal(names.some(n => n.name === 'Closed'), i === 12);
    if (i === 1) await fails(() => as(1).addShot.staticCall(0, 'b', 'again'), 'AlreadyJoined');
  }
  await fails(() => as(13).addShot.staticCall(0, 'b', 'late'), 'LoopClosed');
  const [loop, count] = await c.getLoop(0);
  assert.equal(loop.closed, true); assert.equal(count, 12n);
  assert.equal((await c.shotsOf(0))[3].author, who[4].address);
  await fails(() => as(2).setTitle.staticCall(0, 't', 's'), 'NotStarter');
  await send(as(1).setTitle(0, 'Round trip', 'Two sentences. Here.'));
  await fails(() => as(1).setTitle.staticCall(0, 'again', 's'), 'AlreadyTitled');
  assert.equal(await c.ringsClosed(), 1n); assert.equal(await c.shotsAdded(), 12n);
});

test('only the curator hides, and the record stays', async () => {
  await fails(() => as(1).hide.staticCall(0, 1, true), 'NotCurator');
  await fails(() => c.hide.staticCall(0, 13, true), 'NoSuchSpot');
  await fails(() => c.hide.staticCall(0, 0, true), 'NoSuchSpot');
  await send(c.hide(0, 12, true)); assert.equal(await c.hiddenMask(0), 1n << 11n);
  assert.equal((await c.shotsOf(0))[11].cid, 'bafy12');
  await send(c.hide(0, 12, false)); assert.equal(await c.hiddenMask(0), 0n);
});
