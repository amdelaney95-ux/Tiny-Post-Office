// Runs the trained letter reader in plain JavaScript. No network, no libraries.
import { N, flip } from './ink.js';
import { CLASSES, INDEX, mirrored } from './classes.js';

const MIRROR = CLASSES.map(c => INDEX[mirrored(c)]);
const FLIPS = CLASSES.map(c => 'bdpq'.includes(c) || INDEX['<' + c] !== undefined || c[0] === '<' || 'ovwxliumnAHMT?'.includes(c)); // letters whose mirror image the reader also knows

/** file: ArrayBuffer made by training/export.py: JSON header, then 8-bit weights. */
export function openReader(file) {
  const v = new DataView(file), len = v.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, len))), T = {}; let p = 4 + len;
  for (const t of head.tensors) {
    const n = t.shape.reduce((a, b) => a * b, 1), out = new Float32Array(n), rows = t.shape[0], per = n / rows, q = new Int8Array(file, p, n); p += n;
    for (let r = 0; r < rows; r++) for (let i = 0; i < per; i++) out[r * per + i] = q[r * per + i] * t.scale[r];
    T[t.name] = { d: out, shape: t.shape };
  }
  const conv = i => ({ w: T[`c${i}.w`].d, b: T[`c${i}.b`].d, co: T[`c${i}.w`].shape[0], ci: T[`c${i}.w`].shape[1] });
  const net = { convs: [1, 2, 3, 4, 5, 6].map(conv), f1: T['fc1.w'], f1b: T['fc1.b'].d, f2: T['fc2.w'].d, f2b: T['fc2.b'].d, emb: T['fc1.w'].shape[0], head };
  const pool = {}; const buf = (k, n) => (pool[k]?.length === n ? pool[k] : (pool[k] = new Float32Array(n)));

  function conv3(x, size, c, key) {                    // 3x3, same size, then ReLU
    const S = size + 2, pad = buf('p' + key, c.ci * S * S), out = buf('o' + key, c.co * size * size); pad.fill(0);
    for (let i = 0; i < c.ci; i++) for (let y = 0; y < size; y++) { const a = (i * size + y) * size, b = (i * S + y + 1) * S + 1; for (let k = 0; k < size; k++) pad[b + k] = x[a + k]; }
    for (let o = 0; o < c.co; o++) {
      const base = o * size * size; out.fill(c.b[o], base, base + size * size);
      for (let i = 0; i < c.ci; i++) {
        const k = (o * c.ci + i) * 9, w0 = c.w[k], w1 = c.w[k + 1], w2 = c.w[k + 2], w3 = c.w[k + 3], w4 = c.w[k + 4], w5 = c.w[k + 5], w6 = c.w[k + 6], w7 = c.w[k + 7], w8 = c.w[k + 8], off = i * S * S;
        for (let y = 0; y < size; y++) { let a = off + y * S, b = a + S, d = b + S, q = base + y * size; for (let z = 0; z < size; z++, a++, b++, d++, q++) out[q] += w0 * pad[a] + w1 * pad[a + 1] + w2 * pad[a + 2] + w3 * pad[b] + w4 * pad[b + 1] + w5 * pad[b + 2] + w6 * pad[d] + w7 * pad[d + 1] + w8 * pad[d + 2]; }
      }
      for (let q = base; q < base + size * size; q++) if (out[q] < 0) out[q] = 0;
    }
    return out;
  }
  function half(x, c, size, key) {                     // 2x2 max
    const s = size >> 1, out = buf('h' + key, c * s * s);
    for (let i = 0; i < c; i++) for (let y = 0; y < s; y++) for (let k = 0; k < s; k++) { const p = (i * size + 2 * y) * size + 2 * k; out[(i * s + y) * s + k] = Math.max(x[p], x[p + 1], x[p + size], x[p + size + 1]); }
    return out;
  }
  /** The reader's 96-number summary of one 28x28 picture. */
  net.embed = pic => {
    let x = buf('in', N * N); for (let i = 0; i < x.length; i++) x[i] = pic[i] / 255; let size = N;
    for (let s = 0; s < 3; s++) { const a = net.convs[2 * s], b = net.convs[2 * s + 1]; x = conv3(x, size, a, 2 * s); x = conv3(x, size, b, 2 * s + 1); x = half(x, b.co, size, s); size >>= 1; }
    const [r, c] = net.f1.shape, out = new Float32Array(r); for (let i = 0; i < r; i++) { let s = net.f1b[i]; for (let j = 0; j < c; j++) s += net.f1.d[i * c + j] * x[j]; out[i] = s > 0 ? s : 0; } return out;
  };
  /** Turns a summary into one score per answer. `last` may be a set tuned to one child: {w, b}. */
  net.scores = (e, last) => { const w = last?.w ?? net.f2, b = last?.b ?? net.f2b, n = CLASSES.length, out = new Float32Array(n); for (let i = 0; i < n; i++) { let s = b[i]; for (let j = 0; j < e.length; j++) s += w[i * e.length + j] * e[j]; out[i] = s; } return out; };
  /** Looks at the picture and at its mirror image, and averages what it sees. Returns shares that add up to 1. */
  net.read = (pic, last) => net.combine(net.embed(pic), net.embed(flip(pic)), last);
  net.combine = (e, f, last) => {
    const a = soft(net.scores(e, last), head.warmth), b = soft(net.scores(f, last), head.warmth), out = new Float32Array(a.length); let sum = 0;
    for (let i = 0; i < a.length; i++) { out[i] = FLIPS[i] ? (a[i] + b[MIRROR[i]]) / 2 : a[i]; sum += out[i]; }
    for (let i = 0; i < a.length; i++) out[i] /= sum; return out;
  };
  return net;
}
export function soft(z, warmth = 1) { let m = -Infinity; for (const v of z) if (v > m) m = v; let s = 0; const o = new Float32Array(z.length); for (let i = 0; i < z.length; i++) { o[i] = Math.exp((z[i] - m) / warmth); s += o[i]; } for (let i = 0; i < o.length; i++) o[i] /= s; return o; }
