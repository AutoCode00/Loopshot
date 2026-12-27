// Loopshot Worker. To mount it in a shared Worker:
//   import { loopshot } from './loopshot/index.js';
//   const res = await loopshot(request, env, ctx); if (res) return res;
import * as ai from './ai.js';
import { sniff, strip } from './clean.js';

const MAX_FILE = 5 * 1024 * 1024;
const CID = /^(Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{50,90})$/;
const chars = s => [...s].length;

class Bad extends Error { constructor(code, message, status = 400) { super(message); this.code = code; this.status = status; } }

export async function loopshot(request, env, ctx, deps = ai) {
  const { pathname } = new URL(request.url);
  const route = `${request.method} ${pathname}`;
  const known = ['/loop/themes', '/loop/title', '/upload'].includes(pathname);
  if (!known && !pathname.startsWith('/ipfs/')) return null;

  if (pathname.startsWith('/ipfs/')) return photo(request, env, ctx, pathname.slice(6));

  const origin = request.headers.get('Origin') ?? '';
  const allowed = (env.ALLOWED_ORIGINS ?? '').split(',').map(s => s.trim()).includes(origin);
  const cors = { 'Access-Control-Allow-Origin': allowed ? origin : 'null', Vary: 'Origin' };
  const json = (body, status = 200) => Response.json(body, { status, headers: cors });

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '86400' } });
  if (!allowed) return json({ code: 'origin', error: 'This site may not use this Worker.' }, 403);

  try {
    if (env.LIMIT) {
      const { success } = await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'local' });
      if (!success) throw new Bad('slow', 'Too many requests. Try again in a minute.', 429);
    }
    if (route === 'POST /loop/themes') {
      const { avoid } = await body(request);
      return json(await deps.themes(env, Array.isArray(avoid) ? avoid.filter(t => typeof t === 'string') : []));
    }
    if (route === 'POST /loop/title') {
      const { theme, captions } = await body(request);
      const text = (s, max) => typeof s === 'string' && s.trim() && chars(s) <= max;
      if (!text(theme, 60) || !Array.isArray(captions) || captions.length !== 12 || !captions.every(c => text(c, 60)))
        throw new Bad('input', 'A theme and 12 captions are needed.');
      return json(await deps.title(env, theme, captions));
    }
    if (route === 'POST /upload') return json(await upload(request, env, deps));
    return json({ code: 'method', error: 'Use POST.' }, 405);
  } catch (e) {
    if (e instanceof Bad) return json({ code: e.code, error: e.message }, e.status);
    console.error(route, e?.status ?? '', e?.message);
    return json({ code: 'upstream', error: 'That did not work. Try again.' }, 502);
  }
}

const body = r => r.json().catch(() => { throw new Bad('input', 'Send JSON.'); }).then(b => b ?? {});

async function upload(request, env, deps) {
  if (Number(request.headers.get('Content-Length')) > MAX_FILE + 20_000) throw new Bad('size', 'The photo is over 5 MB.', 413);
  const form = await request.formData().catch(() => { throw new Bad('input', 'Send a form with a photo.'); });
  const file = form.get('file');
  const caption = String(form.get('caption') ?? '').trim();
  if (!file || typeof file === 'string') throw new Bad('input', 'No photo was sent.');
  if (file.size > MAX_FILE) throw new Bad('size', 'The photo is over 5 MB.', 413);
  if (!caption || chars(caption) > 60) throw new Bad('caption', 'The caption needs 1 to 60 characters.');

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniff(bytes);
  if (!type) throw new Bad('type', 'Only JPG, PNG and WebP photos work.', 415);
  let clean;
  try { clean = strip(bytes, type); } catch { throw new Bad('type', 'This photo file looks damaged.', 415); }

  // If the check itself fails we stop here: nothing is pinned unless the caption passed.
  if (!(await deps.captionOk(env, caption))) throw new Bad('flagged', 'This caption cannot be published. Try other words.', 422);

  const out = new FormData();
  out.append('file', new File([clean], 'shot.' + type.slice(6), { type }));
  out.append('network', 'public');
  const res = await fetch('https://uploads.pinata.cloud/v3/files', { method: 'POST', headers: { Authorization: `Bearer ${env.PINATA_JWT}` }, body: out });
  if (!res.ok) throw new Error(`pin failed ${res.status}`);
  const cid = (await res.json())?.data?.cid;
  if (!CID.test(cid ?? '')) throw new Error('pin returned no CID');
  return { cid };
}

async function photo(request, env, ctx, cid) {
  if (request.method !== 'GET' || !CID.test(cid)) return new Response('Not found', { status: 404 });
  const cache = globalThis.caches?.default;
  const hit = await cache?.match(request);
  if (hit) return hit;
  const res = await fetch((env.IPFS_GATEWAY || 'https://ipfs.io/ipfs/') + cid);
  const type = (res.headers.get('Content-Type') ?? '').split(';')[0];
  // Anyone can put any CID on-chain, so only real photo types are passed through.
  if (!res.ok || !['image/jpeg', 'image/png', 'image/webp'].includes(type)) return new Response('Not a photo', { status: 404, headers: { 'Access-Control-Allow-Origin': '*' } });
  const out = new Response(res.body, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=31536000, immutable', 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' } });
  if (cache) ctx?.waitUntil(cache.put(request, out.clone()));
  return out;
}

export default {
  fetch: async (request, env, ctx) => (await loopshot(request, env, ctx)) ?? new Response('Not found', { status: 404 }),
};
