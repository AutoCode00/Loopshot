import test from 'node:test';
import assert from 'node:assert/strict';
import { sniff, strip } from '../src/clean.js';
import { clip } from '../src/ai.js';
import { loopshot } from '../src/index.js';

const enc = s => [...s].map(c => c.charCodeAt(0));
const seg = (m, data) => [0xff, m, (data.length + 2) >> 8, (data.length + 2) & 255, ...data];
const JPEG = new Uint8Array([0xff, 0xd8, ...seg(0xe0, enc('JFIF\0')), ...seg(0xe1, enc('Exif\0\0GPS-SECRET')), ...seg(0xe2, enc('ICC_PROFILE\0x')), ...seg(0xfe, enc('COMMENT-SECRET')), ...seg(0xdb, [1, 2]), ...seg(0xda, [3]), 9, 0xff, 0, 9, 0xff, 0xd0, 7, 0xff, 0xd9, ...enc('TRAILER-SECRET')]);
const text = b => String.fromCharCode(...b);

test('jpeg: location, comments and trailing data go; picture data stays', () => {
  const s = text(strip(JPEG, sniff(JPEG)));
  assert.doesNotMatch(s, /SECRET/); assert.match(s, /JFIF/); assert.match(s, /ICC_PROFILE/);
  assert.ok(s.endsWith('\x09\xff\x00\x09\xff\xd0\x07\xff\xd9'));
});
test('png and webp metadata go', () => {
  const ch = (t, d) => [0, 0, 0, d.length, ...enc(t), ...d, 0, 0, 0, 0];
  const png = new Uint8Array([0x89, ...enc('PNG\r\n\x1a\n'), ...ch('IHDR', [1]), ...ch('eXIf', enc('SECRET')), ...ch('IDAT', [5]), ...ch('IEND', [])]);
  assert.equal(sniff(png), 'image/png'); assert.doesNotMatch(text(strip(png, 'image/png')), /SECRET|eXIf/);
  const wc = (t, d) => [...enc(t), d.length, 0, 0, 0, ...d, ...(d.length & 1 ? [0] : [])];
  const inner = [...enc('WEBP'), ...wc('VP8X', [0x1c, 0, 0, 0, 0, 0, 0, 0, 0, 0]), ...wc('VP8 ', [1, 2, 3]), ...wc('EXIF', enc('SECRET'))];
  const w = strip(new Uint8Array([...enc('RIFF'), inner.length, 0, 0, 0, ...inner]), 'image/webp');
  assert.doesNotMatch(text(w), /SECRET/); assert.equal(w[20], 0x10); assert.equal(w[4], w.length - 8);
});
test('clip keeps whole words', () => { assert.equal(clip('one two three', 9), 'one two'); assert.equal(clip('ok', 9), 'ok'); });

const env = { ALLOWED_ORIGINS: 'https://a.test', PINATA_JWT: 'j' };
const deps = { captionOk: async (_, c) => { if (c === 'down') throw new Error('x'); return c !== 'nasty'; }, title: async () => ({ title: 't', story: 's' }), themes: async () => ({ themes: ['a', 'b', 'c'] }) };
const call = (path, body, origin = 'https://a.test', d = deps) => loopshot(new Request('https://w.test' + path, { method: 'POST', headers: { Origin: origin }, body }), env, {}, d);
const form = (bytes, caption) => { const f = new FormData(); f.append('file', new File([bytes], 'x')); f.append('caption', caption); return f; };

test('upload rules', async () => {
  let pinned = 0; const real = globalThis.fetch;
  globalThis.fetch = async () => { pinned++; return Response.json({ data: { cid: 'b' + 'a'.repeat(58) } }); };
  try {
    assert.equal((await call('/upload', form(JPEG, 'ok'), 'https://evil.test')).status, 403);
    assert.equal((await call('/upload', form(new Uint8Array(enc('<svg>')), 'ok'))).status, 415);
    assert.equal((await call('/upload', form(new Uint8Array(5 * 1024 * 1024 + 1), 'ok'))).status, 413);
    assert.equal((await call('/upload', form(JPEG, 'nasty'))).status, 422);
    assert.equal((await call('/upload', form(JPEG, 'down'))).status, 502);
    assert.equal((await call('/upload', form(JPEG, 'x'.repeat(61)))).status, 400);
    assert.equal(pinned, 0, 'nothing is pinned until every check passes');
    const ok = await call('/upload', form(JPEG, 'fine')); assert.equal(ok.status, 200); assert.match((await ok.json()).cid, /^b/); assert.equal(pinned, 1);
  } finally { globalThis.fetch = real; }
});
test('title needs 12 captions; unknown paths fall through', async () => {
  assert.equal((await call('/loop/title', JSON.stringify({ theme: 't', captions: ['a'] }))).status, 400);
  assert.equal((await call('/loop/title', JSON.stringify({ theme: 't', captions: Array(12).fill('a') }))).status, 200);
  assert.equal((await call('/loop/title', 'null')).status, 400);
  assert.equal(await call('/other', '{}'), null);
});
test('photo proxy refuses anything that is not a photo', async () => {
  const real = globalThis.fetch; globalThis.fetch = async () => new Response('<script>', { headers: { 'Content-Type': 'text/html' } });
  try { const r = p => loopshot(new Request('https://w.test' + p), env, {}); assert.equal((await r('/ipfs/b' + 'a'.repeat(58))).status, 404); assert.equal((await r('/ipfs/..%2Fx')).status, 404); }
  finally { globalThis.fetch = real; }
});
