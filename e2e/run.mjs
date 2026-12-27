// Plays the whole story in a real browser against the real contract on a local chain with BOT Chain's id.
// The wallet, the Worker and IPFS are stand-ins; the site code, contract calls and errors are real.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ganache from 'ganache';
import { BrowserProvider, ContractFactory } from 'ethers';
const { chromium } = createRequire(import.meta.url)('playwright');

const chain = ganache.server({ logging: { quiet: true }, chain: { hardfork: 'merge', chainId: 677 }, wallet: { totalAccounts: 16 } });
await chain.listen(8599);
const abi = JSON.parse(fs.readFileSync('src/chain/abi.json')), { bytecode } = JSON.parse(fs.readFileSync('contracts/LoopRing.bytecode.json'));
const provider = new BrowserProvider(chain.provider);
const acc = await provider.send('eth_accounts', []);
const c = await new ContractFactory(abi, bytecode, await provider.getSigner(acc[0])).deploy(); await c.waitForDeployment();
const as = async i => c.connect(await provider.getSigner(acc[i]));
const CID = i => 'b' + 'abcdefghijklmnop'[i].repeat(58);
const shot = async (id, i) => (await (await as(i)).addShot(id, CID(i), `caption ${i}`)).wait();

const vite = spawn('npx', ['vite', '--port', '5199', '--strictPort'], { env: { ...process.env, VITE_CONTRACT: await c.getAddress(), VITE_RPC: 'http://localhost:8599', VITE_WORKER: 'https://worker.test' }, detached: true });
await new Promise(r => vite.stdout.on('data', d => /ready/.test(d) && r()));
const browser = await chromium.launch();
let failed = 1;
try {
  const page = await browser.newPage({ viewport: { width: 1300, height: 860 }, acceptDownloads: true });
  page.setDefaultTimeout(12000);
  page.on('pageerror', e => { console.log('page error:', e.message); });
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const seen = { upload: 0, title: null }; let uploadFails = false;
  await page.route('https://worker.test/**', r => {
    const p = new URL(r.request().url()).pathname, headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers });
    if (p.startsWith('/ipfs/')) return r.fulfill({ body: png, contentType: 'image/png', headers });
    if (p === '/upload') { seen.upload++; return uploadFails ? r.fulfill({ status: 422, json: { code: 'flagged', error: 'This caption cannot be published. Try other words.' }, headers }) : r.fulfill({ json: { cid: CID(1) }, headers }); }
    if (p === '/loop/themes') return r.fulfill({ json: { themes: ['Something round', 'A door', 'Your cup'] }, headers });
    if (p === '/loop/title') { seen.title = r.request().postDataJSON(); return r.fulfill({ json: { title: 'Round trip', story: 'Twelve round things. All of them turn.' }, headers }); }
  });
  await page.addInitScript(me => {
    if (sessionStorage.nowallet) return;
    let on = '0x1'; const subs = {};
    window.ethereum = { on: (e, f) => { subs[e] = f; }, request: async ({ method, params }) => {
      if (method === 'eth_requestAccounts' || method === 'eth_accounts') return [me];
      if (method === 'eth_chainId') return on;
      if (method === 'wallet_switchEthereumChain') { if (!window.added) throw { code: 4902, message: 'unknown chain' }; on = params[0].chainId; subs.chainChanged?.(on); return null; }
      if (method === 'wallet_addEthereumChain') { window.added = params[0]; on = params[0].chainId; subs.chainChanged?.(on); return null; }
      if (method === 'eth_sendTransaction' && sessionStorage.reject) { sessionStorage.removeItem('reject'); throw { code: 4001, message: 'User rejected' }; }
      const r = await (await fetch('http://localhost:8599', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json();
      if (r.error) throw r.error; return r.result;
    } };
  }, acc[1]);
  const at = p => page.goto('http://localhost:5199' + p);
  const text = t => page.getByText(t, { exact: false }).first().waitFor();
  const step = async (name, f) => { await f(); console.log('ok  ' + name); };
  const pick = async cap => { await page.setInputFiles('.drop input', { name: 'a.png', mimeType: 'image/png', buffer: png }); await page.fill('.add .field input', cap); await page.check('.tick input'); };

  await step('no loops yet: empty ring with a way to start', async () => { await at('/wall'); await text('Start the first one'); });
  await step('connect adds BOT Chain (677) and shows the short address', async () => {
    await page.click('.connect'); await page.waitForFunction(a => document.querySelector('.connect').textContent.startsWith(a), acc[1].slice(0, 6), {}).catch(async () => assert.fail(await page.textContent('.connect')));
    assert.equal((await page.evaluate(() => window.added)).chainId, '0x2a5');
  });
  await step('AI themes, then starting a loop opens the share sheet', async () => {
    await at('/app'); await page.click('text=Suggest themes'); await page.click('.chip >> nth=0'); await page.click('text=Start loop');
    await text('Your loop is open'); assert.match(page.url(), /\/l\/0$/); await page.waitForSelector('.qr svg'); await page.click('.sheet .x');
  });
  await step('wrong file type and oversized files are refused in place', async () => {
    await page.click('.loop-centre >> text=Add my shot');
    await page.setInputFiles('.drop input', { name: 'a.gif', mimeType: 'image/gif', buffer: png }); await text('Only JPG, PNG and WebP');
    await page.setInputFiles('.drop input', { name: 'a.png', mimeType: 'image/png', buffer: Buffer.alloc(5242881) }); await text('The limit is 5 MB');
  });
  await step('a flagged caption stops before any transaction', async () => {
    uploadFails = true; await pick('bad words'); await page.click('text=Add to the loop'); await text('This caption cannot be published'); uploadFails = false; assert.equal(await c.shotsAdded(), 0n);
  });
  await step('rejected transaction keeps the photo; retry does not upload again', async () => {
    await page.fill('.add .field input', 'my plate'); await page.evaluate(() => sessionStorage.setItem('reject', 1)); const n = seen.upload;
    await page.click('text=Add to the loop'); await text('You cancelled in your wallet'); await page.click('text=Add to the loop'); await text('spot 01'); assert.equal(seen.upload, n + 1);
    assert.equal((await c.shotsOf(0))[0].caption, 'my plate');
  });
  await step('others join while the page is open; the ring closes by itself', async () => {
    for (let i = 2; i <= 12; i++) await shot(0, i);
    await page.waitForSelector('.loop-centre >> text=Name this loop', { timeout: 20000 });
  });
  await step('AI title from captions only, saved by the starter', async () => {
    await page.click('.sheet .x').catch(() => {}); await page.click('.loop-centre >> text=Name this loop'); await page.waitForFunction(() => document.querySelector('.sheet .field input')?.value === 'Round trip');
    assert.deepEqual(Object.keys(seen.title).sort(), ['captions', 'theme']); assert.equal(seen.title.captions.length, 12);
    await page.click('text=Save title'); await page.waitForSelector('h1 >> text=Round trip'); assert.equal((await c.getLoop(0))[0].title, 'Round trip');
  });
  await step('poster downloads', async () => {
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 25000 }), page.click('text=Download poster')]); assert.equal(d.suggestedFilename(), 'loopshot-00.png'); assert.ok(fs.statSync(await d.path()).size > 20000);
  });
  await step('losing the race for the last spot shows other open loops', async () => {
    await (await (await as(2)).start('A race')).wait(); await (await (await as(2)).start('Still open')).wait();
    for (let i = 3; i <= 13; i++) await shot(1, i);
    await at('/l/1'); await page.click('.loop-centre >> text=Add my shot'); await pick('late'); await shot(1, 14); await page.click('text=Add to the loop');
    await text('The ring just closed'); await page.waitForSelector('.similar .mini');
  });
  await step('hidden photos are not shown, the caption neither', async () => { await (await c.hide(1, 1, true)).wait(); await at('/l/1'); await page.waitForSelector('.authors >> text=Hidden photo'); assert.equal(await page.locator('.ring .tile.hid img').count(), 0); });
  await step('wall, footer counts and explorer link come from the contract', async () => {
    await at('/wall?tab=closed'); await page.waitForSelector('.mini >> nth=1'); await text('3 loops started · 24 shots added · 2 rings closed');
    assert.equal(await page.getAttribute('.f-centre .btn', 'href'), 'https://scan.botchain.ai/address/' + await c.getAddress());
    const links = await page.$$eval('.foot a', a => a.map(x => x.href)); assert.ok(!links.some(l => /github|x\.com|twitter/.test(l)));
  });
  await step('without MetaMask: browsing works, adding asks to install it', async () => {
    await page.evaluate(() => sessionStorage.setItem('nowallet', 1)); await at('/l/2'); await page.click('.loop-centre >> text=Add my shot'); await pick('x'); await page.click('text=Add to the loop'); await text('Get MetaMask');
  });
  await step('unknown loop and unknown page', async () => { await at('/l/999'); await text('no loop with this number'); await at('/nope'); await text('empty frame'); });
  failed = 0;
} catch (e) { console.log('FAILED', e.message); const p = browser.contexts()[0]?.pages()[0]; await p?.screenshot({ path: process.env.SHOT ?? 'e2e-fail.png' }); }
finally { await browser.close(); process.kill(-vite.pid); await chain.close(); process.exit(failed); }
