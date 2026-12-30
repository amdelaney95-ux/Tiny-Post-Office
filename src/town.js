// The town: who wants what, the mail truck, and the stamp book.
import { $, $$, make, icon, paintInk, shuffle } from './ui.js';
import { town, HOMES, thing } from './art.js';
import { WORDS, NOTES, LINES, clipsFor, LETTERS, FIRST, threeLetters } from './mail.js';
import { print, lesson, line as layout } from './letters.js';
import { say, hush, fx, wait } from './sound.js';
import { settings, saveSettings, progress, saveProgress } from './store.js';
import { word, PRAISE } from './delivery.js';

const line = id => ({ id: 'say_' + id, text: LINES[id] });
let el, wishes = [], acts = {}, roof = null, choose = null;
const playable = () => settings.letters.filter(c => clipsFor(c).length);

/** Three wishes at a time, from three different residents: a word, a note and some letters. */
export function plan() {
  const p = progress, W = Object.keys(WORDS), w = W.find(k => !p.things[k]) ?? W[p.turn % W.length], who = WORDS[w].who;
  const list = settings.wholeNotes ? NOTES.filter(n => !n.blank) : NOTES, fewest = Math.min(...list.map(n => p.notes[n.id] || 0)), n = list.find(q => (p.notes[q.id] || 0) === fewest && q.who !== who) ?? list.find(q => q.who !== who);
  const need = c => (p.stamps[c] || 0) * 2 - ((p.stats[c]?.other || 0) + (p.stats[c]?.flip || 0) + (p.stats[c]?.helped || 0)), letters = threeLetters(shuffle(playable()).sort((a, b) => need(a) - need(b)));
  const free = ['nat', 'nan', 'pam', 'pop', 'tom'].filter(k => k !== who && k !== n.who);
  wishes = [{ kind: 'word', word: w, who }, { kind: 'note', note: n, who: n.who }, ...(letters.length === 3 ? [{ kind: 'letters', letters, who: free[p.turn % free.length] }] : [])];
}
const art = w => w.kind === 'word' ? w.word : w.kind === 'note' ? 'note' : 'stamp';
function draw(extra = 0) {
  const have = { things: new Set(Object.keys(progress.things)), extras: Math.min(15, Math.max(0, progress.sent - 3 + extra)), acts, roof };
  $('.map', el).innerHTML = town(have) + `<g class="wishes">${wishes.map((w, i) => { const h = HOMES[w.who], up = roof === w.who ? { x: 644, y: 235 } : h, x = up.x + (up.x < 640 ? 58 : -58), y = up.y - 98, s = up.x < 640 ? 1 : -1; return `<g class="want" data-i="${i}" transform="translate(${x} ${y})" tabindex="0" role="button" aria-label="${w.kind === 'word' ? 'Someone needs a ' + w.word : w.kind === 'note' ? 'Someone wants to send a note' : 'Someone needs stamps'}"><g class="bob" style="animation-delay:${-i * .7}s"><path d="M${-s * 30} 34L${-s * 46} 62L${-s * 6} 42Z" fill="#fff"/><circle r="47" fill="#fff"/><g transform="translate(0 32)">${thing(art(w), 64, true)}</g></g></g>`; }).join('')}</g>`;
  $$('.want', el).forEach(g => { const go = () => choose?.(wishes[+g.dataset.i]); g.onclick = go; g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') go(); }; });
  $$('.resident', el).forEach(g => { g.onclick = () => { const w = wishes.find(q => q.who === g.dataset.who); if (w) choose?.(w); else { g.classList.remove('hop'); void g.getBoundingClientRect(); g.classList.add('hop'); fx.pop(); } }; });
}
export function openTown({ onGrownups }) {
  el = make(`<section class="town"><svg class="map" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid meet" role="group" aria-label="The town"></svg>
    <button class="round gear" aria-label="Grown-ups. Press and hold">${icon('gear')}<svg class="hold" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18"/></svg></button><button class="round bookbtn" aria-label="Stamp book">${icon('book')}</button><div class="banner" hidden aria-live="polite"></div></section>`);
  document.body.append(el); const g = $('.gear', el); let t; const off = () => { clearTimeout(t); g.classList.remove('holding'); };
  g.onpointerdown = () => { g.classList.add('holding'); t = setTimeout(() => { off(); onGrownups(); }, 900); }; g.onpointerup = g.onpointerleave = g.onpointercancel = off; g.oncontextmenu = e => e.preventDefault(); g.onkeydown = e => { if (e.key === 'Enter') onGrownups(); };
  $('.bookbtn', el).onclick = () => openBook(); plan(); draw();
}
export const refresh = () => { acts = {}; roof = null; plan(); if (el) draw(); };
export const nextWish = () => new Promise(r => { choose = w => { choose = null; hush(); fx.pop(); r(w); }; });

const TRUCK = { x: 644, y: 752 };
async function drive(to) { const t = $('#truckAt', el), a = TRUCK.x, dir = to < a ? -1 : 1, ms = 500 + Math.abs(to - a) * 2.6; t.classList.add('going'); fx.horn(); await wait(350); fx.drive(); t.animate([{ transform: `translate(${a}px,752px) scale(${dir},1)` }, { transform: `translate(${to}px,752px) scale(${dir},1)` }], { duration: ms, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'forwards' }); await wait(ms); t.classList.remove('going'); }

/** The mail arrives: the thing lands or the note comes true, and the printed words are read back slowly. */
export async function arrive(req, done) {
  const p = progress; p.sent++; p.turn++; acts = {}; roof = null;
  if (req.kind === 'letters') { for (const c of req.letters) p.stamps[c] = (p.stamps[c] || 0) + 1; growLetters(); saveProgress(); plan(); draw(); await openBook(req.letters); say(line('welcome')); return; }
  const home = HOMES[req.who], hold = $('.wishes', el); if (hold) hold.style.display = 'none'; say(line('deliver')); const stop = home.x + (home.x < 640 ? 175 : -175); await drive(stop);
  if (req.kind === 'word') p.things[req.word] = (p.things[req.word] || 0) + 1; else { p.notes[req.note.id] = (p.notes[req.note.id] || 0) + 1; if (req.note.act === 'roof') roof = req.who; else acts[req.who] = req.note.act; }
  for (const c of new Set((req.kind === 'word' ? req.word : req.note.blank ?? req.note.text.replace(/[^a-z]/gi, '')).toLowerCase())) if (LETTERS.includes(c)) p.stamps[c] = (p.stamps[c] || 0) + 1;
  growLetters(); saveProgress(); const w0 = wishes; wishes = []; draw(); wishes = w0; $('#truckAt', el).style.transform = `translate(${stop}px,752px)`;
  if (req.kind === 'word') $(`.placed[data-thing="${req.word}"]`, el)?.classList.add('landed'); fx.win();
  await banner(req, done.inks); plan(); draw();
}
function growLetters() { if (!settings.grow) return; const now = settings.letters; if (!now.every(c => progress.stamps[c] || !clipsFor(c).length)) return; const more = LETTERS.filter(c => !now.includes(c) && clipsFor(c).length).slice(0, 4); if (more.length) saveSettings({ letters: [...now, ...more] }); }

async function banner(req, inks) {
  const b = $('.banner', el), text = req.kind === 'word' ? req.word : req.note.text, items = layout(text).items; const word1 = req.kind === 'note' && !req.note.blank, sizes = word1 ? text.replace(/[.!]/g, '').split(' ').map(w => w.length) : [inks.length]; let at = 0;
  b.classList.toggle('long', req.kind === 'note'); b.innerHTML = `${inks.some(Boolean) ? `<div class="his">${sizes.map(n => `<span>${inks.slice(at, at += n).map((k, i) => k ? `<canvas data-i="${at - n + i}"></canvas>` : '').join('')}</span>`).join('')}</div>` : ''}<div class="printed">${print(text)}</div><button class="round go" aria-label="Next">${icon('check')}</button>`;
  $$('canvas', b).forEach(c => paintInk(c, inks[c.dataset.i], [47, 95, 158])); b.hidden = false; const L = $$('.l', b), G = $$('.w', b); let over = false; const gone = new Promise(r => { $('.go', b).onclick = () => { over = true; hush(); r(); }; });
  const read = async () => {
    await wait(500); if (over) return;
    if (req.kind === 'word') { for (let i = 0; i < text.length && !over; i++) { L[i].classList.add('on'); await say(clipsFor(text[i], i === text.length - 1).map(c => 'clip:' + c)); L[i].classList.remove('on'); } if (over) return; await wait(180); G[0].classList.add('on'); await say(word(text)); G[0].classList.remove('on'); }
    else { const words = text.replace(/[.!]/g, '').split(' '); for (let i = 0; i < words.length && !over; i++) { G[i].classList.add('on'); await say(word(words[i])); G[i].classList.remove('on'); } if (over) return; await wait(250); G.forEach(g => g.classList.add('on')); await say({ id: 'note_' + req.note.id, text }); G.forEach(g => g.classList.remove('on')); }
    if (!over) { await say(PRAISE()); }
  };
  await Promise.race([gone, read().then(() => wait(over ? 0 : 2600))]); over = true; hush(); b.hidden = true; b.innerHTML = '';
}

/** Twenty-six stamps. New ones drop in; tapping an earned one plays its sound and shows how to write it. */
export function openBook(fresh = []) {
  return new Promise(done => {
    const p = progress.stamps, b = make(`<section class="book"><button class="round back" aria-label="Back to town">${icon('back')}</button><div class="pages">${'abcdefghijklmnopqrstuvwxyz'.split('').map(c => `<button class="stamp ${p[c] ? 'got' : ''} ${fresh.includes(c) ? 'fresh' : ''}" data-c="${c}" style="--h:${(c.charCodeAt(0) * 47) % 360};animation-delay:${.35 + fresh.indexOf(c) * .55}s" aria-label="Letter ${c}${p[c] ? '' : ', not collected yet'}">${print(c, { pen: .21 })}${p[c] > 1 ? `<i>${p[c]}</i>` : ''}</button>`).join('')}</div></section>`);
    document.body.append(b); fresh.forEach((_, i) => setTimeout(fx.stamp, 600 + i * 550)); say(line(fresh.length ? 'newstamp' : 'book')); $('.back', b).onclick = () => { hush(); b.classList.add('gone'); setTimeout(() => b.remove(), 260); done(); };
    $$('.stamp.got', b).forEach(s => { s.onclick = () => { const c = s.dataset.c, m = make(`<div class="sheet"><div class="copy"><div class="show">${lesson(c).html}</div><div class="pair"><button class="replay" aria-label="Watch again">${icon('again')}</button><button class="yes" aria-label="Done">${icon('check')}</button></div></div></div>`); b.append(m); const talk = () => say(clipsFor(c).map(k => 'clip:' + k)); $('.replay', m).onclick = () => { $('.show', m).innerHTML = lesson(c).html; talk(); }; $('.yes', m).onclick = () => { hush(); m.remove(); }; talk(); }; });
  });
}
export { FIRST };
