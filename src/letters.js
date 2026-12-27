// Print letters as pen strokes, in the order and direction children are taught to write them.
// Used for every printed word in the game and for "watch me write it".
// Midline y=1, baseline y=2, tall letters reach y=0, tails reach y=3.
const SHAPES = {"a":[[["A",0.5,1.5,0.5,0.5,-40,-400]],[["L",1,1,1,2]]],
  "b":[[["L",0,0,0,2]],[["A",0.5,1.5,0.5,0.5,180,540]]],
  "c":[[["A",0.5,1.5,0.5,0.5,-45,-315]]],
  "d":[[["A",0.5,1.5,0.5,0.5,-40,-400]],[["L",1,0,1,2]]],
  "e":[[["L",0.03,1.5,1,1.5],["A",0.5,1.5,0.5,0.5,0,-315]]],
  "f":[[["A",0.75,0.4,0.33,0.4,-30,-180],["L",0.42,0.4,0.42,2]],[["L",0,1,0.85,1]]],
  "g":[[["A",0.5,1.5,0.5,0.5,-40,-400]],[["L",1,1,1,2.6],["A",0.55,2.6,0.45,0.4,0,150]]],
  "h":[[["L",0,0,0,2]],[["A",0.42,1.45,0.42,0.45,180,360],["L",0.84,1.45,0.84,2]]],
  "i":[[["L",0,1,0,2]],[["L",-0.02,0.55,0.03,0.6]]],
  "j":[[["L",0.5,1,0.5,2.6],["A",0.12,2.6,0.38,0.35,0,140]],[["L",0.48,0.55,0.52,0.6]]],
  "k":[[["L",0,0,0,2]],[["L",0.75,1,0.02,1.55]],[["L",0.2,1.42,0.8,2]]],
  "l":[[["L",0,0,0,2]]],
  "m":[[["L",0,1,0,2]],[["A",0.33,1.38,0.33,0.38,180,360],["L",0.66,1.38,0.66,2]],[["A",0.99,1.38,0.33,0.38,180,360],["L",1.32,1.38,1.32,2]]],
  "n":[[["L",0,1,0,2]],[["A",0.4,1.42,0.4,0.42,180,360],["L",0.8,1.42,0.8,2]]],
  "o":[[["A",0.5,1.5,0.5,0.5,-90,-450]]],
  "p":[[["L",0,1,0,3]],[["A",0.5,1.5,0.5,0.5,180,540]]],
  "q":[[["A",0.5,1.5,0.5,0.5,-40,-400]],[["L",1,1,1,3]]],
  "r":[[["L",0,1,0,2]],[["A",0.42,1.45,0.42,0.45,185,310]]],
  "s":[[["A",0.45,1.27,0.4,0.27,-30,-270],["A",0.45,1.77,0.42,0.24,-90,150]]],
  "t":[[["L",0.4,0.3,0.4,2]],[["L",0,1,0.8,1]]],
  "u":[[["L",0,1,0,1.6],["A",0.4,1.6,0.4,0.4,180,0],["L",0.8,1.6,0.8,1]],[["L",0.8,1,0.8,2]]],
  "v":[[["L",0,1,0.42,2],["L",0.42,2,0.84,1]]],
  "w":[[["L",0,1,0.33,2],["L",0.33,2,0.66,1],["L",0.66,1,0.99,2],["L",0.99,2,1.32,1]]],
  "x":[[["L",0,1,0.85,2]],[["L",0.85,1,0,2]]],
  "y":[[["L",0,1,0.45,2]],[["L",0.9,1,0.1,3]]],
  "z":[[["L",0,1,0.85,1],["L",0.85,1,0,2],["L",0,2,0.85,2]]],
  "A":[[["L",0.65,0,0,2]],[["L",0.65,0,1.3,2]],[["L",0.27,1.2,1.03,1.2]]],
  "B":[[["L",0,0,0,2]],[["L",0,0,0.4,0],["A",0.4,0.5,0.45,0.5,-90,90],["L",0.4,1,0,1]],[["L",0,1,0.45,1],["A",0.45,1.5,0.5,0.5,-90,90],["L",0.45,2,0,2]]],
  "C":[[["A",0.8,1,0.8,1,-45,-315]]],
  "D":[[["L",0,0,0,2]],[["L",0,0,0.2,0],["A",0.2,1,0.85,1,-90,90],["L",0.2,2,0,2]]],
  "E":[[["L",0,0,0,2]],[["L",0,0,0.95,0]],[["L",0,1,0.75,1]],[["L",0,2,0.95,2]]],
  "F":[[["L",0,0,0,2]],[["L",0,0,0.95,0]],[["L",0,1,0.75,1]]],
  "G":[[["A",0.8,1,0.8,1,-45,-360],["L",1.6,1,0.95,1]]],
  "H":[[["L",0,0,0,2]],[["L",1.05,0,1.05,2]],[["L",0,1,1.05,1]]],
  "I":[[["L",0.45,0,0.45,2]],[["L",0.05,0,0.85,0]],[["L",0.05,2,0.85,2]]],
  "J":[[["L",0.8,0,0.8,1.5],["A",0.42,1.5,0.38,0.5,0,170]]],
  "K":[[["L",0,0,0,2]],[["L",1,0,0.02,1.15]],[["L",0.25,0.95,1.05,2]]],
  "L":[[["L",0,0,0,2],["L",0,2,0.95,2]]],
  "M":[[["L",0,0,0,2]],[["L",0,0,0.75,1.5],["L",0.75,1.5,1.5,0]],[["L",1.5,0,1.5,2]]],
  "N":[[["L",0,0,0,2]],[["L",0,0,1.1,2]],[["L",1.1,0,1.1,2]]],
  "O":[[["A",0.8,1,0.8,1,-90,-450]]],
  "P":[[["L",0,0,0,2]],[["L",0,0,0.4,0],["A",0.4,0.52,0.5,0.52,-90,90],["L",0.4,1.04,0,1.04]]],
  "Q":[[["A",0.8,1,0.8,1,-90,-450]],[["L",0.95,1.4,1.6,2.1]]],
  "R":[[["L",0,0,0,2]],[["L",0,0,0.4,0],["A",0.4,0.5,0.5,0.5,-90,90],["L",0.4,1,0,1]],[["L",0.35,1,1,2]]],
  "S":[[["A",0.7,0.5,0.6,0.5,-30,-270],["A",0.7,1.5,0.62,0.5,-90,150]]],
  "T":[[["L",0.6,0,0.6,2]],[["L",0,0,1.2,0]]],
  "U":[[["L",0,0,0,1.4],["A",0.55,1.4,0.55,0.6,180,0],["L",1.1,1.4,1.1,0]]],
  "V":[[["L",0,0,0.6,2],["L",0.6,2,1.2,0]]],
  "W":[[["L",0,0,0.42,2],["L",0.42,2,0.85,0.3],["L",0.85,0.3,1.28,2],["L",1.28,2,1.7,0]]],
  "X":[[["L",0,0,1.1,2]],[["L",1.1,0,0,2]]],
  "Y":[[["L",0,0,0.55,1]],[["L",1.1,0,0.55,1]],[["L",0.55,1,0.55,2]]],
  "Z":[[["L",0,0,1.1,0],["L",1.1,0,0,2],["L",0,2,1.1,2]]]};

function points(stroke) {
  const out = [];
  for (const p of stroke) {
    if (p[0] === 'L') out.push([p[1], p[2]], [p[3], p[4]]);
    else { const [, cx, cy, rx, ry, a, b] = p, n = Math.max(3, Math.ceil(Math.abs(b - a) / 12)); for (let i = 0; i <= n; i++) { const t = (a + (b - a) * i / n) * Math.PI / 180; out.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]); } }
  }
  return out;
}
const cache = {};
/** {strokes: [{d, x, y, len}], w, x0}: SVG paths in letter units, with where each stroke starts. */
export function shape(ch) {
  if (cache[ch]) return cache[ch];
  const src = SHAPES[ch]; if (!src) return null;
  let lo = 1e9, hi = -1e9; const strokes = src.map(s => {
    const pts = points(s); let len = 0, d = '';
    pts.forEach(([x, y], i) => { lo = Math.min(lo, x); hi = Math.max(hi, x); if (i) len += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]); d += (i ? 'L' : 'M') + x.toFixed(3) + ' ' + y.toFixed(3); });
    return { d, x: pts[0][0], y: pts[0][1], len: Math.max(len, .06) };
  });
  return cache[ch] = { strokes, w: hi - lo, x0: lo };
}
/** Lays a word or sentence out on one line. Returns {items: [{ch, x, word}], width}. */
export function line(text, gap = .42, space = 1.15) {
  let x = 0, word = 0; const items = [];
  for (const ch of text) {
    if (ch === ' ') { x += space - gap; word++; continue; }
    if (ch === '_') { items.push({ ch, x, word, w: 1.3 }); x += 1.3 + .12; continue; }
    if (ch === '.' || ch === '!') { items.push({ ch, x: x - gap * .35, word, w: .1 }); x += .3; continue; }
    const s = shape(ch); if (!s) continue; items.push({ ch, x: x - s.x0, word, w: s.w }); x += s.w + gap;
  }
  return { items, width: Math.max(.2, x - gap) };
}
/** Draws a word or sentence as SVG. opts: {size (px of one x-height), color, pen, cls, marks(i) -> class for letter i} */
export function print(text, { color = 'currentColor', pen = .17, cls = '', height = '' } = {}) {
  const { items, width } = line(text), pad = .25; let last = -1, body = '';
  const open = w => `<g class="w" data-w="${w}">`;
  items.forEach((it, i) => {
    if (it.word !== last) { body += (last < 0 ? '' : '</g>') + open(it.word); last = it.word; }
    if (it.ch === '_') body += `<rect class="blank" x="${it.x.toFixed(2)}" y=".25" width="1.3" height="2.1" rx=".12" fill="none" stroke-width=".09" stroke-dasharray=".2 .14"/>`;
    else if (it.ch === '.') body += `<path class="l" data-i="${i}" d="M${it.x.toFixed(2)} 1.95l.01 .01" stroke-width="${pen * 1.35}"/>`;
    else if (it.ch === '!') body += `<path class="l" data-i="${i}" d="M${it.x.toFixed(2)} 0V1.35M${it.x.toFixed(2)} 1.95l.01 .01"/>`;
    else body += `<g class="l" data-i="${i}" transform="translate(${it.x.toFixed(2)} 0)">${shape(it.ch).strokes.map(s => `<path d="${s.d}"/>`).join('')}</g>`;
  });
  return `<svg class="print ${cls}" viewBox="${-pad} ${-pad} ${(width + 2 * pad).toFixed(2)} ${3.15 + pad}"${height ? ` style="height:${height}"` : ''} fill="none" stroke="${color}" stroke-width="${pen}" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${text.replace(/_+/g, 'blank')}">${body}</g></svg>`;
}
/** One big letter that draws itself, stroke by stroke, with a dot where each stroke starts. Returns {html, ms}. */
export function lesson(ch) {
  const s = shape(ch), pad = .55, speed = 1.9; let t = 350, body = '', dots = ''; const w = Math.max(s.w, .5);
  body += s.strokes.map(k => `<path d="${k.d}" class="ghost"/>`).join('');
  s.strokes.forEach((k, i) => {
    const ms = Math.max(260, k.len / speed * 1000);
    body += `<path d="${k.d}" class="ink" pathLength="1" style="animation:draw ${ms | 0}ms ${t | 0}ms ease-in-out both"/>`;
    dots += `<g class="dot" style="animation:pop .25s ${Math.max(0, t - 260) | 0}ms both"><circle cx="${k.x}" cy="${k.y}" r=".15"/><text x="${k.x}" y="${(k.y + .072).toFixed(3)}">${i + 1}</text></g>`;
    t += ms + 420;
  });
  const x = s.x0 - pad - (w - s.w) / 2, W = w + 2 * pad;
  return { ms: t, html: `<svg class="lesson" viewBox="${x.toFixed(2)} -.35 ${W.toFixed(2)} 3.7" role="img" aria-label="How to write ${ch}"><path class="rule" d="M${x} 1H${x + W}M${x} 2H${x + W}"/><g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width=".2">${body}</g>${dots}</svg>` };
}
