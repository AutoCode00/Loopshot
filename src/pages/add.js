import { LIMITS } from '../config.js';
import { h, pad } from '../util.js';
import { field, note, transact } from '../ui.js';
import { upload } from '../api.js';

const W = 1600, H = 1200;

/** Upload → crop to 4:3 → caption → consent → pin → transaction. */
export function addSheet(s, { spot, send, onError, done }) {
  const st = note();
  let img, pinned, view = { z: 1, x: 0, y: 0 };
  const canvas = h('canvas', { width: W, height: H, tabindex: '0', 'aria-label': 'Your photo. Drag, or use the arrow keys, to choose the crop.' });
  const g = canvas.getContext('2d');

  function draw() {
    const k = Math.max(W / img.width, H / img.height) * view.z;
    const w = img.width * k, hh = img.height * k;
    view.x = Math.min(0, Math.max(W - w, view.x)); view.y = Math.min(0, Math.max(H - hh, view.y));
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    g.drawImage(img, view.x, view.y, w, hh);
    pinned = null;   // a new crop is a new photo
  }
  const zoom = h('input', { type: 'range', min: '1', max: '3', step: '0.01', value: '1', 'aria-label': 'Zoom', oninput: () => {
    const z = Number(zoom.value), f = z / view.z;
    view = { z, x: W / 2 - (W / 2 - view.x) * f, y: H / 2 - (H / 2 - view.y) * f }; draw();
  } });
  let drag;
  canvas.onpointerdown = e => { if (go.disabled) return; drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if (!drag) return; const k = W / canvas.clientWidth; view.x += (e.clientX - drag[0]) * k; view.y += (e.clientY - drag[1]) * k; drag = [e.clientX, e.clientY]; draw(); };
  canvas.onpointerup = canvas.onpointercancel = () => { drag = null; };
  canvas.onkeydown = e => { const d = { ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 30], ArrowDown: [0, -30] }[e.key]; if (!d || go.disabled) return; e.preventDefault(); view.x += d[0]; view.y += d[1]; draw(); };

  async function take(file) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return st.error('Only JPG, PNG and WebP photos work.');
    if (file.size > LIMITS.file) return st.error(`This photo is ${(file.size / 1048576).toFixed(1)} MB. The limit is 5 MB.`);
    try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { return st.error('This photo could not be opened. Try another one.'); }
    st.clear();
    const k = Math.max(W / img.width, H / img.height);
    view = { z: 1, x: (W - img.width * k) / 2, y: (H - img.height * k) / 2 }; zoom.value = 1; draw();
    drop.hidden = true; crop.hidden = false;
  }
  const file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', onchange: () => { take(file.files[0]); file.value = ''; } });
  const drop = h('label.drop', { ondragover: e => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: e => { e.preventDefault(); drop.classList.remove('over'); take(e.dataTransfer.files[0]); } },
    file, h('span.tile-n', pad(spot())), h('b', 'Choose a photo'), h('span', 'or drop it here. JPG, PNG or WebP, up to 5 MB'));
  const again = h('button.btn.ghost.small', { type: 'button', onclick: () => file.click() }, 'Other photo');
  const crop = h('div.crop', { hidden: true }, canvas, h('div.crop-bar', h('span.mono', 'Zoom'), zoom, again));

  const cap = field({ label: 'Caption', max: LIMITS.caption, placeholder: 'What are we looking at?', oninput: () => { pinned = null; } });
  const ok = h('input', { type: 'checkbox' });
  const go = h('button.btn.big', { type: 'submit' }, 'Add to the loop');
  const freeze = on => { for (const x of [cap.input, zoom, again, ok, go]) x.disabled = on; };

  s.body.append(h('form.add', { onsubmit: async e => {
    e.preventDefault();
    if (!img) return st.error('Choose a photo first.');
    if (!cap.value) { st.error('Write a short caption.'); return cap.input.focus(); }
    if (!ok.checked) { st.error('Tick the box to confirm the photo can be public for good.'); return ok.focus(); }
    freeze(true);
    try {
      if (!pinned) {
        st.busy('Uploading your photo…');
        const blob = await new Promise((yes, no) => canvas.toBlob(b => b ? yes(b) : no(new Error('This photo could not be prepared. Try another one.')), 'image/jpeg', .86));
        pinned = await upload(blob, cap.value);
      }
    } catch (x) { freeze(false); return st.error(`${x.message}${x.code === 'network' || x.code === 'upstream' ? ' Nothing was sent to BOT Chain.' : ''}`); }
    // The pinned photo is kept, so a cancelled or failed transaction can be retried without uploading again.
    const n = await transact(go, st, sent => send(pinned, cap.value, sent), x => {
      if (onError(x)) return true;
      st.error(`${x.text} Your photo is kept, so you can try again.`); return x.kind !== 'nowallet';
    });
    freeze(false);
    if (n) done(n, canvas);
  } }, drop, crop, cap.el, h('label.tick', ok, h('span', 'This photo will be public and permanent')), go, st.el));
}
