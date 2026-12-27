import { WORKER_URL, DEMO } from './config.js';
import { wait } from './util.js';
import samples from './samples.json';

export class ApiError extends Error { constructor(code, message) { super(message); this.code = code; } }

async function post(path, body) {
  if (!WORKER_URL) throw new ApiError('off', 'The Loopshot helper is not connected yet.');
  let res;
  try {
    const form = body instanceof FormData;
    res = await fetch(WORKER_URL + path, { method: 'POST', body: form ? body : JSON.stringify(body), headers: form ? {} : { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(60_000) });
  } catch { throw new ApiError('network', 'No answer from the server. Check your connection and try again.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.code ?? 'upstream', data.error ?? 'That did not work. Try again.');
  return data;
}

export async function suggestThemes(avoid) {
  if (DEMO && !WORKER_URL) {
    await wait(500);
    return samples.themes.map(t => t.theme).filter(t => !avoid.includes(t)).sort(() => Math.random() - .5).slice(0, 3);
  }
  return (await post('/loop/themes', { avoid })).themes;
}
export async function suggestTitle(loop) {
  if (DEMO && !WORKER_URL) {
    await wait(900);
    const { sampleTitle } = await import('./chain/demo.js');
    const s = sampleTitle(loop.id);
    if (!s) throw new ApiError('off', 'The demo has no AI connected for this loop. Type your own title.');
    return s;
  }
  return post('/loop/title', { theme: loop.theme, captions: loop.shots.map(s => s.caption) });
}
/** Checks the caption, removes metadata and pins the photo. Resolves only when the photo is pinned. */
export async function upload(blob, caption) {
  if (DEMO) { await wait(700); return { src: URL.createObjectURL(blob) }; }
  const f = new FormData();
  f.append('file', blob, 'shot.jpg'); f.append('caption', caption);
  return post('/upload', f);
}
