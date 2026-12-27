// Voice clips, a stand-in reading voice for lines not recorded yet, and small sound effects.
// voice-lines.csv says which clips exist. A line marked approved, recorded or redo plays its file; if the file is missing, the stand-in voice reads it.
let ctx, turn = 0; const files = {}, buffers = {}, spelled = {};
export const audio = () => { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; };
addEventListener('pointerdown', audio, { once: true, capture: true });

export async function loadList() {
  try { const text = await (await fetch('voice-lines.csv')).text(); for (const row of parse(text)) { if (/^(approved|recorded|redo)$/.test(row.status) && row.file) files[row.id] = row.file; if (row.say_as) spelled[row.id] = row.say_as; } } catch { /* no list: the stand-in voice reads everything */ }
}
export function parse(text) {
  const rows = []; let cell = '', row = [], q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c; }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift() ?? []; return rows.filter(r => r.length > 1).map(r => Object.fromEntries(head.map((h, i) => [h.replace(/^\uFEFF/, ''), r[i] ?? ''])));
}
const buffer = id => buffers[id] ??= fetch(files[id]).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => audio().decodeAudioData(b)).catch(() => { delete buffers[id]; return null; });
export const has = id => !!files[id];
const wait = ms => new Promise(r => setTimeout(r, ms));
export { wait };

/** Stops whatever is talking. Everything queued with an older ticket stays silent. */
let playing = null;
export function hush() { turn++; try { playing?.stop(); } catch {} playing = null; window.speechSynthesis?.cancel(); return turn; }

async function clip(id) {
  const b = await buffer(id); if (!b) return false; const a = audio(), s = a.createBufferSource(), g = a.createGain(); s.buffer = b; g.gain.value = 1.15; s.connect(g).connect(a.destination); playing = s;
  await new Promise(done => { s.onended = done; s.start(); setTimeout(done, b.duration * 1000 + 250); }); return true;
}
let voice; const pickVoice = () => { const v = speechSynthesis.getVoices().filter(x => /^en/i.test(x.lang)); return voice ??= v.find(x => /natural|google us|samantha|aria|jenny/i.test(x.name)) ?? v.find(x => /en[-_]us/i.test(x.lang)) ?? v[0]; };
function robot(text) {
  if (!('speechSynthesis' in window)) return wait(400);
  return new Promise(done => {
    const u = new SpeechSynthesisUtterance(text), v = pickVoice(); if (v) u.voice = v; u.lang = v?.lang ?? 'en-US'; u.rate = .88; u.pitch = 1.08;
    const t = setTimeout(done, 900 + text.length * 95); u.onend = u.onerror = () => { clearTimeout(t); done(); }; speechSynthesis.speak(u);
  });
}
/** Says a list in order: 'clip:s_m' plays a letter sound, {id, text} plays the recording or reads the text, numbers pause. Resolves false if interrupted. */
export async function say(...parts) {
  const mine = hush();
  for (const p of parts.flat()) {
    if (turn !== mine) return false; if (p == null) continue;
    if (typeof p === 'number') await wait(p);
    else if (typeof p === 'string') { const id = p.replace('clip:', ''); if (!(files[id] && await clip(id)) && turn === mine) await robot(id.replace(/^s_/, '')); }
    else if (!(files[p.id] && await clip(p.id)) && turn === mine) await robot(spelled[p.id] ?? p.text);
  }
  return turn === mine;
}
/* ---------- small effects, made from scratch ---------- */
function tone(f0, f1, ms, { type = 'sine', gain = .18, at = 0 } = {}) { try { const a = audio(), t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + ms / 1000); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0008, t + ms / 1000); o.connect(g).connect(a.destination); o.start(t); o.stop(t + ms / 1000 + .02); } catch {} }
function puff(ms, freq, gain = .25, at = 0) { try { const a = audio(), n = a.sampleRate * ms / 1000 | 0, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = gain; s.connect(f).connect(g).connect(a.destination); s.start(a.currentTime + at); } catch {} }
export const fx = {
  stamp() { tone(150, 55, 130, { type: 'triangle', gain: .5 }); puff(70, 900, .4); }, tap() { tone(520, 700, 70, { gain: .1 }); }, pop() { tone(300, 760, 110, { gain: .2 }); },
  snap() { puff(45, 5200, .28); puff(60, 3000, .22, .07); }, soft() { tone(330, 262, 220, { gain: .1 }); }, found() { tone(880, 880, 80, { gain: .07 }); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 240, { type: 'triangle', gain: .16, at: i * .11 })); }, horn() { tone(392, 392, 170, { type: 'square', gain: .05 }); tone(494, 494, 240, { type: 'square', gain: .05, at: .2 }); },
  drive() { puff(1500, 260, .32); },
};
