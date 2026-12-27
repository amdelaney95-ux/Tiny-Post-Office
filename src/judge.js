// Decides what to tell the child about one box. It never asks "which letter is this?", only
// "is this the letter we wanted?", because the game always knows which letter that is.
import { INDEX, CLASSES, classOf, mirrored } from './classes.js';
import { flip } from './ink.js';

// Beginner shapes that are fair tries at the wanted letter (a straight-tailed q looks like a 9).
const FAIR = { q: ['9'], g: ['9'], s: ['5'], z: ['2'], b: ['6'], i: ['l'], l: ['i'], y: ['4'] };
const BIG = 'ABDEFGHLMNQRT';                       // capitals that look different from the small letter

// yes: accept from this share up. no: below this it isn't the letter. sure: only say "try again" when
// some other answer reaches this share; otherwise show him his letter and let him decide.
export const DEFAULTS = { capitals: 'either', yes: 0.12, no: 0.015, sure: 0.7 };

/** Everything that counts as `want`, as answer numbers. */
export function accepted(want, capitals) {
  const small = want.toLowerCase(), set = new Set([INDEX[classOf(small)], ...(FAIR[small] ?? []).map(c => INDEX[c])]);
  if (want === 'I') return new Set([INDEX.l, INDEX.i]);
  if ((capitals === 'either' || want !== small) && BIG.includes(small.toUpperCase())) set.add(INDEX[small.toUpperCase()]);
  return set;
}
/**
 * shares: the reader's answer for the box. Returns {verdict, sure, saw}
 *   right  it is the wanted letter          ask    can't tell: show it to him and let him decide
 *   flip   it is backwards                   big    a capital, when small letters are wanted
 *   other  it looks like something else
 */
export function weigh(shares, want, opt = DEFAULTS) {
  const small = want.toLowerCase(), yes = accepted(want, opt.capitals); let p = 0; for (const i of yes) p += shares[i];
  let top = 0; for (let i = 1; i < shares.length; i++) if (shares[i] > shares[top]) top = i;
  const saw = CLASSES[top];
  const back = INDEX[mirrored(classOf(small))], cap = INDEX[small.toUpperCase()];
  if (p >= opt.yes && !(back !== INDEX[classOf(small)] && shares[back] > 0.5 && p < 0.25)) return { verdict: 'right', sure: p, saw };
  if (back !== INDEX[classOf(small)] && shares[back] > 0.25 && shares[back] > p * 2.5) return { verdict: 'flip', sure: p, saw };
  if (opt.capitals === 'small' && want === small && cap !== undefined && BIG.includes(small.toUpperCase()) && shares[cap] > 0.5) return { verdict: 'big', sure: p, saw };
  if (p >= opt.no || shares[top] < (opt.sure ?? 0.7)) return { verdict: 'ask', sure: p, saw };
  return { verdict: 'other', sure: p, saw };
}

/* ---------- learning one child's writing ---------- */
/**
 * Tunes only the reader's last step to a child's own letters, starting from what it already knows.
 * mine: [{e, f, ch, truth}] summaries of his boxes and their mirror images; truth 'right' or 'flip'.
 * base: a small set of ordinary examples, so it doesn't forget what other letters look like.
 */
export function learn(net, mine, base, { rounds = 80, pull = 0.004, weight = 0.5, onStep } = {}) {
  const n = CLASSES.length, m = net.emb, w0 = net.f2, b0 = net.f2b, w = Float32Array.from(w0), b = Float32Array.from(b0), X = [], Y = [], S = [];
  const good = mine.filter(q => q.truth === 'right' || q.truth === 'flip'); if (!good.length) return null;
  const add = (e, c, s) => { X.push(e); Y.push(c); S.push(s); }, count = {};
  for (const q of good) count[q.ch + q.truth] = (count[q.ch + q.truth] || 0) + 1;
  const kinds = Object.keys(count).length;
  for (const q of good) {
    const c = classOf(q.ch.toLowerCase()), big = q.saw && q.saw === q.ch.toUpperCase() && BIG.includes(q.saw) ? q.saw : c, real = q.truth === 'flip' ? mirrored(big) : big, s = weight / kinds / count[q.ch + q.truth];
    add(q.e, INDEX[real] ?? INDEX['?'], s * .6); if (INDEX[mirrored(real)] !== undefined) add(q.f, INDEX[mirrored(real)], s * .4);
  }
  for (const q of base) add(q.e, q.c, (1 - weight) / base.length);
  const mw = new Float32Array(w.length), vw = new Float32Array(w.length), mb = new Float32Array(n), vb = new Float32Array(n), gw = new Float32Array(w.length), gb = new Float32Array(n), z = new Float32Array(n);
  for (let t = 1; t <= rounds; t++) {
    gw.fill(0); gb.fill(0);
    for (let k = 0; k < X.length; k++) {
      const e = X[k]; let hi = -1e9; for (let i = 0; i < n; i++) { let s = b[i]; const o = i * m; for (let j = 0; j < m; j++) s += w[o + j] * e[j]; z[i] = s; if (s > hi) hi = s; }
      let sum = 0; for (let i = 0; i < n; i++) sum += z[i] = Math.exp(z[i] - hi);
      for (let i = 0; i < n; i++) { const g = (z[i] / sum - (i === Y[k] ? 1 : 0)) * S[k]; if (Math.abs(g) < 1e-7) continue; gb[i] += g; const o = i * m; for (let j = 0; j < m; j++) gw[o + j] += g * e[j]; }
    }
    const lr = 0.006 * Math.min(1, t / 10) * (1 - .8 * t / rounds), c1 = 1 - .9 ** t, c2 = 1 - .99 ** t;
    for (let i = 0; i < w.length; i++) { const g = gw[i] + pull * (w[i] - w0[i]); mw[i] = .9 * mw[i] + .1 * g; vw[i] = .99 * vw[i] + .01 * g * g; w[i] -= lr * (mw[i] / c1) / (Math.sqrt(vw[i] / c2) + 1e-6); }
    for (let i = 0; i < n; i++) { const g = gb[i] + pull * (b[i] - b0[i]); mb[i] = .9 * mb[i] + .1 * g; vb[i] = .99 * vb[i] + .01 * g * g; b[i] -= lr * (mb[i] / c1) / (Math.sqrt(vb[i] / c2) + 1e-6); }
    onStep?.(t / rounds);
  }
  return { w, b };
}

/** Scores a batch the way the plan asks: right letters accepted, wrong ones accepted. */
export function score(items, letters, sharesOf, opt = DEFAULTS) {
  const by = {}, sum = { right: 0, yes: 0, ask: 0, no: 0, wrong: 0, fooled: 0, askedWrong: 0, back: 0, caught: 0, backYes: 0 };
  for (const q of items) {
    const p = sharesOf(q), L = by[q.ch] ??= { right: 0, yes: 0, ask: 0, no: 0, wrong: 0, fooled: 0, mix: {} };
    if (q.truth === 'right') {
      const v = weigh(p, q.ch, opt); L.right++; sum.right++;
      const k = v.verdict === 'right' ? 'yes' : v.verdict === 'ask' ? 'ask' : 'no'; L[k]++; sum[k]++;
      for (const other of letters) if (other.toLowerCase() !== q.ch.toLowerCase()) {      // his good m is a wrong answer for every other letter
        const u = weigh(p, other, opt), W = by[other] ??= { right: 0, yes: 0, ask: 0, no: 0, wrong: 0, fooled: 0, mix: {} };
        W.wrong++; sum.wrong++; if (u.verdict === 'right') { W.fooled++; sum.fooled++; W.mix[q.ch] = (W.mix[q.ch] || 0) + 1; } else if (u.verdict === 'ask') sum.askedWrong++;
      }
    } else if (q.truth === 'flip') { const v = weigh(p, q.ch, opt); sum.back++; if (v.verdict === 'flip') sum.caught++; if (v.verdict === 'right') sum.backYes++; }
  }
  return { by, sum };
}
export { flip };
