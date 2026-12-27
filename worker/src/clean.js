// File checks and metadata removal. Works on bytes only: the pixels are never decoded.
export function sniff(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && ascii(b, 1, 3) === 'PNG') return 'image/png';
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'image/webp';
  return null;
}

/** Returns a copy without EXIF, XMP, IPTC, comments or trailing data. Throws on a malformed file. */
export function strip(b, type) {
  const parts = { 'image/jpeg': jpeg, 'image/png': png, 'image/webp': webp }[type](b);
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  if (type === 'image/webp') new DataView(out.buffer).setUint32(4, out.length - 8, true);
  return out;
}

const ascii = (b, at, n) => String.fromCharCode(...b.subarray(at, at + n));
const view = b => new DataView(b.buffer, b.byteOffset, b.byteLength);
const bad = () => { throw new Error('malformed image'); };

function jpeg(b) {
  const keep = [b.subarray(0, 2)];
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) bad();
    while (b[i + 1] === 0xff) i++;               // fill bytes
    const m = b[i + 1];
    if (m === 0xd9) { keep.push(b.subarray(i, i + 2)); return keep; }   // anything after the end marker is dropped
    if (i + 4 > b.length) bad();
    const len = view(b).getUint16(i + 2);
    let end = i + 2 + len;
    if (len < 2 || end > b.length) bad();
    if (m === 0xda) {                            // scan data runs until the next real marker
      while (end < b.length && !(b[end] === 0xff && b[end + 1] !== 0 && !(b[end + 1] >= 0xd0 && b[end + 1] <= 0xd7))) end++;
    }
    // Keep APP0 (JFIF), an APP2 colour profile and APP14 (Adobe colour). Other APPn segments and comments go.
    const app = m >= 0xe0 && m <= 0xef;
    const icc = m === 0xe2 && ascii(b, i + 4, 11) === 'ICC_PROFILE';
    if ((!app && m !== 0xfe) || m === 0xe0 || m === 0xee || icc) keep.push(b.subarray(i, end));
    i = end;
  }
  return bad();
}

function png(b) {
  const keep = [b.subarray(0, 8)];
  const drop = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME']);
  for (let i = 8; i + 12 <= b.length;) {
    const end = i + 12 + view(b).getUint32(i);
    if (end > b.length) bad();
    const t = ascii(b, i + 4, 4);
    if (!drop.has(t)) keep.push(b.subarray(i, end));
    if (t === 'IEND') return keep;
    i = end;
  }
  return bad();
}

function webp(b) {
  const keep = [b.subarray(0, 12)];
  const stop = Math.min(b.length, 8 + view(b).getUint32(4, true));
  for (let i = 12; i + 8 <= stop;) {
    const size = view(b).getUint32(i + 4, true);
    const end = i + 8 + size + (size & 1);
    if (end > b.length) bad();
    const t = ascii(b, i, 4);
    if (t === 'VP8X') { const c = b.slice(i, end); c[8] &= ~0x0c; keep.push(c); }   // clear the EXIF and XMP flags
    else if (t !== 'EXIF' && t !== 'XMP ') keep.push(b.subarray(i, end));
    i = end;
  }
  return keep.length > 1 ? keep : bad();
}
