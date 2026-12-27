// Ink clean-up: turns a picture of one box into the small 28x28 picture the letter reader expects.
// The same file runs in the tablet's browser and in Node while training, so both see identical input.

export const N = 28;            // side of the reader's input picture
const GLYPH = 20;               // longest side of the letter inside it
const TARGET_STROKE = 0.085;    // thin pencil lines are thickened to this share of the letter's size

/**
 * Finds pen marks on paper, ignoring shadows and paper grain.
 * The paper's own brightness is estimated everywhere by wiping out anything thinner than a pen
 * stroke (a "closing"), so a soft shadow counts as paper while a line counts as ink.
 * gray: Uint8 0..255. Returns {mask, contrast, noise}; contrast is how much darker the ink is, 0..1.
 */
export function findInk(gray, w, h, opts = {}) {
  const n = w * h, size = Math.max(w, h);
  const g = soften(soften(gray, w, h), w, h);
  const paper = closing(g, w, h, Math.max(3, Math.round(size * (opts.reach ?? 0.09))));
  const dark = new Float32Array(n), hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const d = 1 - g[i] / Math.max(16, paper[i]), v = d < 0 ? 0 : d;
    dark[i] = v;
  }
  if (opts.line) fadeRow(dark, w, h, Math.round(opts.line * h), Math.max(3, Math.round(h * 0.035)));
  for (let i = 0; i < n; i++) hist[Math.min(255, (dark[i] * 256) | 0)]++;
  const share = q => { let left = q * n, k = 0; while (k < 255 && (left -= hist[k]) > 0) k++; return (k + 0.5) / 256; };
  const noise = share(0.35), rough = share(0.5) - share(0.2);         // paper grain, from the lighter half of the box
  let need = Math.max(5, n * 0.006), top = 255; while (top > 0 && (need -= hist[top]) > 0) top--;
  const peak = (top + 0.5) / 256;                                      // how dark the pen gets
  const floor = Math.max(opts.floor ?? 0.10, noise + Math.min(0.5, 5.8 * rough));
  const strong = Math.max(floor, peak * 0.55), weak = Math.max(floor * 0.8, peak * 0.36);
  // Sure ink first, then fainter ink that touches it.
  const mask = new Uint8Array(n), stack = new Int32Array(n); let t = 0;
  if (peak > floor) for (let i = 0; i < n; i++) if (dark[i] >= strong && !mask[i]) {
    mask[i] = 1; stack[t++] = i;
    while (t) {
      const q = stack[--t], x = q % w, y = (q / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const s = Y * w + X; if (!mask[s] && dark[s] >= weak) { mask[s] = 1; stack[t++] = s; }
      }
    }
  }
  return { mask, contrast: peak > floor ? peak : 0, clear: peak > floor ? (peak - noise) / floor : 0, noise, dark, cut: weak };
}

/** Takes the card's faint writing line out: whatever tone a whole row shares is the line, not the pen. */
function fadeRow(dark, w, h, y, reach) {
  for (let r = Math.max(0, y - reach); r <= Math.min(h - 1, y + reach); r++) {
    const row = Array.from(dark.subarray(r * w, r * w + w)).sort((a, b) => a - b), tone = Math.min(0.24, row[(w * 0.55) | 0]) * 1.15;
    for (let x = 0; x < w; x++) dark[r * w + x] = Math.max(0, dark[r * w + x] - tone);
  }
}

function soften(a, w, h) {                                             // 1-2-1 blur, both ways
  const b = new Float32Array(a.length), c = new Float32Array(a.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * w + x; b[p] = (a[x ? p - 1 : p] + 2 * a[p] + a[x < w - 1 ? p + 1 : p]) / 4; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * w + x; c[p] = (b[y ? p - w : p] + 2 * b[p] + b[y < h - 1 ? p + w : p]) / 4; }
  return c;
}
function closing(a, w, h, r) {
  let b = extreme(a, w, h, r, true); b = extreme(b, w, h, r, false);
  return blurBox(b, w, h, Math.max(1, r >> 1));
}
/** Largest (or smallest) value within r pixels, one direction at a time, with a sliding queue. */
function extreme(a, w, h, r, big) {
  const run = (src, dst, len, count, step, jump) => {
    const q = new Int32Array(len);
    for (let k = 0; k < count; k++) {
      const o = k * jump; let head = 0, tail = 0;
      for (let i = 0; i < len + r; i++) {
        if (i < len) { const v = src[o + i * step]; while (tail > head && (big ? src[o + q[tail - 1] * step] <= v : src[o + q[tail - 1] * step] >= v)) tail--; q[tail++] = i; }
        const c = i - r; if (c < 0) continue;
        while (q[head] < c - r) head++;
        dst[o + c * step] = src[o + q[head] * step];
      }
    }
  };
  const b = new Float32Array(a.length), c = new Float32Array(a.length);
  run(a, b, w, h, 1, w); run(b, c, h, w, w, 1);
  return c;
}
function blurBox(a, w, h, r) {
  const run = (src, dst, len, count, step, jump) => {
    for (let k = 0; k < count; k++) {
      const o = k * jump; let sum = 0, cnt = 0;
      for (let i = 0; i <= Math.min(len - 1, r); i++) { sum += src[o + i * step]; cnt++; }
      for (let i = 0; i < len; i++) {
        dst[o + i * step] = sum / cnt;
        if (i + r + 1 < len) { sum += src[o + (i + r + 1) * step]; cnt++; }
        if (i - r >= 0) { sum -= src[o + (i - r) * step]; cnt--; }
      }
    }
  };
  const b = new Float32Array(a.length), c = new Float32Array(a.length);
  run(a, b, w, h, 1, w); run(b, c, h, w, w, 1);
  return c;
}

/** Groups touching ink pixels (8 directions). Returns [{area, x0, y0, x1, y1, id}] and a label picture. */
export function blobs(mask, w, h) {
  const label = new Int32Array(w * h), out = [], stack = new Int32Array(w * h);
  let id = 0;
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p] || label[p]) continue;
    id++;
    let top = 0, area = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
    stack[top++] = p; label[p] = id;
    while (top) {
      const q = stack[--top], x = q % w, y = (q / w) | 0;
      area++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const s = ny * w + nx;
        if (mask[s] && !label[s]) { label[s] = id; stack[top++] = s; }
      }
    }
    out.push({ id, area, x0, y0, x1, y1 });
  }
  return { list: out, label };
}

/** Average stroke width in pixels, from area and outline length. */
export function strokeWidth(mask, w, h) {
  let area = 0, edge = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    if (!mask[p]) continue;
    area++;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !mask[p - 1] || !mask[p + 1] || !mask[p - w] || !mask[p + w]) edge++;
  }
  if (!edge) return 0;
  const q = area / edge;                    // 1 for hair lines, w/2 for wide ones
  return q < 1.02 ? 1 : 2 * q - 0.8;
}

/** Squared distance to the nearest ink pixel, exact (two passes of the parabola method). */
function distanceToInk(mask, w, h) {
  const INF = 1e9, d = new Float32Array(w * h), n = Math.max(w, h);
  for (let i = 0; i < d.length; i++) d[i] = mask[i] ? 0 : INF;
  const f = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1);
  const one = (len, get, set) => {
    for (let i = 0; i < len; i++) f[i] = get(i);
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (k > 0 && s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      if (s <= z[k]) { v[0] = q; z[0] = -INF; z[1] = INF; k = 0; }
      else { k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    }
    k = 0;
    for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; set(q, (q - v[k]) * (q - v[k]) + f[v[k]]); }
  };
  for (let x = 0; x < w; x++) one(h, i => d[i * w + x], (i, val) => { d[i * w + x] = val; });
  for (let y = 0; y < h; y++) one(w, i => d[y * w + i], (i, val) => { d[y * w + i] = val; });
  return d;
}

/**
 * Drop specks, even out the pen width, centre the letter and shrink it to 28x28.
 * Returns null when the box is empty, else {pic: Uint8Array(784), box, width, share}.
 * opts.dark (from findInk) lets faint smudges and shadow edges be told apart from pen marks.
 */
export function toReaderPicture(mask, w, h, opts = {}) {
  const { list, label } = blobs(mask, w, h), size = Math.max(w, h);
  if (!list.length) return null;
  const sw0 = strokeWidth(mask, w, h), dark = opts.dark;
  const sum = new Float32Array(list.length + 1);
  for (let i = 0; i < label.length; i++) if (label[i]) sum[label[i]] += dark ? dark[i] : 1;
  for (const b of list) {
    b.tone = sum[b.id] / b.area; b.span = Math.max(b.x1 - b.x0, b.y1 - b.y0) + 1;
    b.edge = b.x0 <= 1 || b.y0 <= 1 || b.x1 >= w - 2 || b.y1 >= h - 2;
    const cx = (b.x0 + b.x1) / 2 / w - .5, cy = (b.y0 + b.y1) / 2 / h - .5;
    b.weight = sum[b.id] * (b.edge ? .3 : 1) * (1.15 - Math.min(1, Math.hypot(cx, cy)));
  }
  const main = list.reduce((p, q) => (q.weight > p.weight ? q : p));
  let { x0, y0, x1, y1 } = main, area = main.area;
  const keep = new Uint8Array(list.length + 1); keep[main.id] = 1;
  const speck = Math.max(3, 0.3 * sw0 * sw0, main.area * 0.012);
  const rest = list.filter(b => b !== main && b.area >= speck && b.tone >= main.tone * .55);
  for (let again = true; again;) {                    // pull in nearby pieces: dots, broken strokes
    again = false;
    for (const b of rest) {
      if (keep[b.id]) continue;
      const gx = Math.max(0, b.x0 - x1, x0 - b.x1), gy = Math.max(0, b.y0 - y1, y0 - b.y1);
      const span = Math.max(x1 - x0, y1 - y0) + 1, near = Math.hypot(gx, gy);
      if (near > span * .6 || (b.edge && near > span * .08)) continue;
      keep[b.id] = 1; area += b.area; again = true;
      x0 = Math.min(x0, b.x0); y0 = Math.min(y0, b.y0); x1 = Math.max(x1, b.x1); y1 = Math.max(y1, b.y1);
    }
  }
  const long = Math.max(x1 - x0, y1 - y0) + 1;
  if (long < (opts.minSpan ?? 0.1) * size) return null;
  const clean = new Uint8Array(w * h);
  for (let i = 0; i < clean.length; i++) clean[i] = keep[label[i]] ? 1 : 0;
  const sw = strokeWidth(clean, w, h);
  const grow = Math.max(0, (TARGET_STROKE * long - sw) / 2);
  return { pic: shrink(clean, w, h, x0, y0, x1, y1, grow), box: { x0, y0, x1, y1 }, width: sw, share: area / (w * h), clean };
}

/** Crops to the letter (plus the growth margin), thickens by `grow`, and area-averages down to 28x28. */
function shrink(mask, w, h, x0, y0, x1, y1, grow) {
  const pad = Math.ceil(grow) + 1;
  const cw = x1 - x0 + 1 + 2 * pad, ch = y1 - y0 + 1 + 2 * pad;
  let crop = new Uint8Array(cw * ch);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++)
    crop[(y - y0 + pad) * cw + (x - x0 + pad)] = mask[y * w + x];
  let soft;
  if (grow > 0.3) {
    const d = distanceToInk(crop, cw, ch);
    soft = new Float32Array(cw * ch);
    for (let i = 0; i < soft.length; i++) {           // soft edge instead of a hard step
      const v = grow + 0.5 - Math.sqrt(d[i]); soft[i] = v < 0 ? 0 : v > 1 ? 1 : v;
      if (crop[i]) soft[i] = 1;
    }
  } else { soft = Float32Array.from(crop); }
  const long = Math.max(x1 - x0, y1 - y0) + 1 + 2 * grow;
  const s = long / GLYPH;                                // source pixels per output pixel
  const cx = cw / 2, cy = ch / 2;
  // running totals make each area average four look-ups
  const sat = new Float64Array((cw + 1) * (ch + 1));
  for (let y = 0; y < ch; y++) { let row = 0; for (let x = 0; x < cw; x++) { row += soft[y * cw + x]; sat[(y + 1) * (cw + 1) + x + 1] = sat[y * (cw + 1) + x + 1] + row; } }
  const at = (x, y) => {
    x = x < 0 ? 0 : x > cw ? cw : x; y = y < 0 ? 0 : y > ch ? ch : y;
    const xi = Math.min(cw - 1, x | 0), yi = Math.min(ch - 1, y | 0), tx = x - xi, ty = y - yi, W = cw + 1;
    return (sat[yi * W + xi] * (1 - tx) + sat[yi * W + xi + 1] * tx) * (1 - ty) + (sat[(yi + 1) * W + xi] * (1 - tx) + sat[(yi + 1) * W + xi + 1] * tx) * ty;
  };
  const out = new Uint8Array(N * N), half = Math.max(s, 1) / 2 * 1.15;  // slight overlap softens jaggies
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const px = cx + (i + 0.5 - N / 2) * s, py = cy + (j + 0.5 - N / 2) * s;
    const v = (at(px + half, py + half) - at(px - half, py + half) - at(px + half, py - half) + at(px - half, py - half)) / (4 * half * half);
    out[j * N + i] = Math.max(0, Math.min(255, Math.round(v * 255)));
  }
  return out;
}

export function flip(pic) {
  const out = new Uint8Array(pic.length);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) out[y * N + x] = pic[y * N + (N - 1 - x)];
  return out;
}
