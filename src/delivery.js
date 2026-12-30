// One request, from "I need a map!" to a card the tablet is happy with. He can't lose:
// every request ends in a delivery, and after two misses the letter is shown to copy.
import { $, $$, make, icon, paintCrop, paintInk } from './ui.js';
import { folk, thing, letterStamp } from './art.js';
import { CARDS } from './cards.js';
import { boxesFor, WORDS, LINES } from './mail.js';
import { print, lesson } from './letters.js';
import { say, hush, fx, wait } from './sound.js';
import { settings, saveProgress, note, tuned, samples, players } from './store.js';
import { openCamera } from './camera.js';
import { eye } from './eye.js';
import { weigh } from './judge.js';
import { LEVELS, VERSION } from './model.js';

const line = id => ({ id: 'say_' + id, text: LINES[id] });
export const word = w => ({ id: 'w_' + w.toLowerCase(), text: w });
export const soundOf = n => n.say ? [word(n.say)] : n.clips.map(c => 'clip:' + c);
export const judging = () => ({ capitals: settings.capitals, ...LEVELS });

export const mailbox = `<svg viewBox="0 0 220 190" aria-hidden="true"><path d="M96 130h28v56H96z" fill="#8a5a33"/><path d="M22 132V74q0-46 46-46h84q46 0 46 46v58q0 8-8 8H30q-8 0-8-8z" fill="#e4573d"/><path d="M22 132V74q0-46 46-46t46 46v66H30q-8 0-8-8z" fill="#f46a50"/><circle cx="68" cy="84" r="31" fill="#22374d"/><circle cx="68" cy="84" r="22" fill="#4a94dc"/><circle cx="68" cy="84" r="12" fill="#16283a"/><circle cx="60" cy="75" r="5.500" fill="#fff"/><g class="flag"><path d="M170 78V22" stroke="#ffd35c" stroke-width="9" stroke-linecap="round"/><path d="M170 18h34v24h-34z" fill="#ffd35c"/></g><path d="M130 66h50" stroke="#b93f29" stroke-width="7" stroke-linecap="round"/></svg>`;

/** Shows the request. Resolves with {inks} when the card is complete, or null if he goes back to town. */
export function deliver(req) {
  const job = boxesFor(req), card = CARDS[job.card], who = req.who, need = job.need.map(n => ({ ...n, state: 'todo', misses: 0, helped: false, data: null })); let looks = 0, busy = false;
  const xs = card.boxes.map(b => b.x), X0 = Math.min(...xs) - .3, W = Math.max(...card.boxes.map(b => b.x + b.w)) + .3 - X0, Y0 = Math.min(...card.boxes.map(b => b.y)) - .42, H = Math.max(...card.boxes.map(b => b.y + b.h)) + .25 - Y0;
  const pct = (v, all) => (v / all * 100).toFixed(3) + '%', blank = req.kind === 'note' && req.note.blank;
  const picture = req.kind === 'word' ? `<div class="wish">${thing(req.word)}</div>` : req.kind === 'letters' ? `<div class="wish stamps">${req.letters.map((c, i) => `<span data-stamp="${i}">${settings.showLetters ? letterStamp(print(c)) : thing('stamp')}</span>`).join('')}</div>`
    : blank ? `<div class="strip">${print(req.note.text.replace(blank, '_'.repeat(blank.length)), { cls: 'sentence' })}</div>` : `<div class="wish note">${thing('note')}</div>`;
  return new Promise(resolve => {
    const el = make(`<section class="desk on-${job.card} is-${req.kind}">
      <div class="shelves" aria-hidden="true">${'<i></i>'.repeat(24)}</div><div class="counter" aria-hidden="true"></div>
      <button class="round back" aria-label="Back to town">${icon('back')}</button>
      <button class="caller" aria-label="Hear it again"><svg viewBox="-130 -215 260 225">${folk(who)}</svg></button>
      <button class="bubble ${blank ? 'wide' : ''}" aria-label="Hear it again">${picture}<span class="hear">${icon('speaker')}</span></button>
      <div class="paper" style="aspect-ratio:${W / H}">${card.boxes.map((b, i) => { const n = need.findIndex(q => q.box === i); return `<${n < 0 ? 'div' : 'button'} class="box ${n < 0 ? 'off' : ''}" ${n < 0 ? '' : `data-n="${n}" aria-label="Box ${n + 1}. Hear its sound"`} style="left:${pct(b.x - X0, W)};top:${pct(b.y - Y0, H)};width:${pct(b.w, W)};height:${pct(b.h, H)}">${n < 0 ? '' : `<canvas hidden></canvas><span class="model"></span><span class="ear">${icon('speaker')}</span><span class="mark"></span>`}</${n < 0 ? 'div' : 'button'}>`; }).join('')}
        ${job.card === 'note' ? [0, 1, 2, 3].filter(k => job.words[k]).map(k => { const b = card.boxes[k * 3]; return `<button class="wordtab" data-w="${k}" aria-label="Hear word ${k + 1}" style="left:${pct(b.x - X0, W)};top:${pct(b.y - Y0 - .36, H)};width:${pct(b.w * 3, W)};height:${pct(.32, H)}">${icon('speaker')}</button>`; }).join('') : ''}</div>
      <button class="mailbox" aria-label="Show my card">${mailbox}<span>${settings.reader === 'camera' ? 'Show my card' : 'All done'}</span></button>
    </section>`);
    document.body.append(el);
    const boxes = need.map((_, i) => $(`.box[data-n="${i}"]`, el)), leave = r => { hush(); el.classList.add('gone'); setTimeout(() => el.remove(), 260); resolve(r); };
    const stamps = $$('[data-stamp]', el), glow = (i, on) => { boxes[i].classList.toggle('playing', on); stamps[i]?.classList.toggle('playing', on); };
    async function sound(i) { boxes.forEach((_, k) => glow(k, k === i)); fx.tap(); const heard = await say(soundOf(need[i])); glow(i, false); return heard; }
    async function ask(first) {
      const parts = req.kind === 'letters' ? [line('stamps')] : req.kind === 'word' ? [{ id: 'ask_' + req.word, text: WORDS[req.word].ask }] : blank ? [line('finish'), 200, { id: 'note_' + req.note.id, text: req.note.text }, 350, word(blank)] : [line('writenote'), 200, { id: 'note_' + req.note.id, text: req.note.text }];
      const done = await say(parts); if (done && first && req.kind !== 'letters') { await say(req.kind === 'word' || blank ? [250, line('tapbox')] : [200, line('write')]); }
      if (done && first && req.kind === 'letters') for (let i = 0; i < need.length; i++) { if (!await say(500) || !await sound(i)) break; }     // one at a time, stamp and box together
    }
    boxes.forEach((b, i) => { b.onclick = () => sound(i); });
    stamps.forEach((s, i) => { s.onclick = e => { e.stopPropagation(); sound(i); }; });                  // each stamp is its own letter and plays its own sound
    $$('.wordtab', el).forEach(b => { b.onclick = async () => { b.classList.add('playing'); await say(word(job.words[b.dataset.w])); b.classList.remove('playing'); }; });
    $('.caller', el).onclick = $('.bubble', el).onclick = () => ask(false); $('.back', el).onclick = () => leave(null);
    $('.mailbox', el).onclick = async () => { if (busy) return; busy = true; hush(); fx.pop(); try { await check(); } finally { busy = false; } };

    async function check() {
      const open = need.filter(n => n.state !== 'right'); if (settings.reader === 'camera') {
        const shot = await openCamera({ need: job.card }); if (!shot) return; looks++;
        const kept = settings.tuned ? await tuned.get() : null, last = kept?.reader === VERSION ? kept : null, seen = open.map(n => shot.boxes[n.box]), full = seen.filter(b => !b.empty), shares = full.length ? await eye('shares', { items: full.map(b => ({ e: b.e, f: b.f })), last }) : [];
        const V = open.map((n, i) => { n.data = seen[i]; const v = seen[i].empty ? { verdict: 'empty' } : weigh(shares[full.indexOf(seen[i])], n.want, judging()); return n.helped && v.verdict !== 'empty' ? { ...v, verdict: 'right' } : v; });
        if (settings.keep) keepGame(open, seen, V);
        await reveal(open, V);
      } else {
        const V = await grownUp(open); if (!V) return; looks++; await reveal(open, V);
      }
      saveProgress(); if (need.every(n => n.state === 'right')) { await wait(350); leave({ inks: need.map(n => n.data && !n.data.empty ? n.data : null), helped: need.some(n => n.helped) }); }
    }
    async function reveal(open, V) {
      open.forEach(n => { boxes[need.indexOf(n)].classList.remove('fix', 'shown'); });
      for (const [i, n] of open.entries()) {                        // stamp the good ones first, quickly
        const b = boxes[need.indexOf(n)], c = $('canvas', b); if (n.data && !n.data.empty) { paintInk(c, n.data); c.hidden = false; b.classList.add('written'); } else if (settings.reader === 'camera') { c.hidden = true; b.classList.remove('written'); }
        if (V[i].verdict === 'right') { n.state = 'right'; note(n.want, n.helped ? 'helped' : 'right'); b.classList.add('done'); $('.mark', b).innerHTML = icon('check'); fx.stamp(); await wait(300); }
      }
      for (const [i, n] of open.entries()) if (V[i].verdict === 'ask') { note(n.want, 'ask'); if (await askHim(n)) { n.state = 'right'; const b = boxes[need.indexOf(n)]; b.classList.add('done'); $('.mark', b).innerHTML = icon('check'); fx.stamp(); await wait(250); } else V[i] = { verdict: 'other' }; }
      const left = open.map((n, i) => ({ n, v: V[i].verdict })).filter(q => q.n.state !== 'right'); if (!left.length) { await say(PRAISE()); return; }
      for (const q of left) { const b = boxes[need.indexOf(q.n)]; b.classList.add('fix'); $('.mark', b).innerHTML = icon(q.v === 'flip' ? 'flip' : q.v === 'empty' ? 'pencil' : 'again'); if (q.v !== 'empty') { q.n.misses++; note(q.n.want, q.v); } else { q.n.misses += .5; note(q.n.want, 'empty'); } }
      const q = left.find(z => z.n.misses >= 2 && !z.n.helped) ?? left[0], k = need.indexOf(q.n); fx.soft(); $('.mailbox span', el).textContent = settings.reader === 'camera' ? 'Show it again' : 'All done';
      if (q.n.misses >= 2 && !q.n.helped) { await copyHelp(q.n); q.n.helped = true; $('.model', boxes[k]).innerHTML = print(q.n.want, { pen: .2 }); boxes[k].classList.add('shown'); glow(k, false); return; }
      glow(k, true); await say(line(q.v === 'flip' ? 'flip' : q.v === 'big' ? 'big' : q.v === 'empty' ? 'empty' : 'again'), 150, soundOf(q.n)); glow(k, false);
    }
    /** The reader isn't sure, so he decides: his own letter, its sound, and two buttons. */
    function askHim(n) {
      return new Promise(done => {
        const m = make(`<div class="sheet"><div class="ask" role="dialog" aria-label="Does your letter match?"><div class="mine"><canvas></canvas></div><button class="hearit" aria-label="Hear the sound">${icon('speaker')}</button><div class="pair"><button class="no" aria-label="Fix it">${icon('pencil')}</button><button class="yes" aria-label="Yes, it matches">${icon('check')}</button></div></div></div>`);
        el.append(m); paintInk($('canvas', m), n.data); const talk = () => say(line('ask'), 120, soundOf(n)); $('.hearit', m).onclick = () => say(soundOf(n)); const end = v => { hush(); m.remove(); done(v); }; $('.yes', m).onclick = () => end(true); $('.no', m).onclick = () => end(false); talk();
      });
    }
    function copyHelp(n) {
      return new Promise(done => {
        const L = lesson(n.want), m = make(`<div class="sheet"><div class="copy" role="dialog" aria-label="Watch how to write it"><div class="show">${L.html}</div><div class="pair"><button class="replay" aria-label="Watch again">${icon('again')}</button><button class="yes" aria-label="My turn">${icon('pencil')}</button></div></div></div>`);
        el.append(m); const play = () => { $('.show', m).innerHTML = lesson(n.want).html; }; $('.replay', m).onclick = () => { play(); say(soundOf(n)); }; $('.yes', m).onclick = () => { hush(); m.remove(); done(); }; say(line('watch'), 100, soundOf(n));
      });
    }
    /** Camera off: a grown-up taps the check mark (or the pencil) for each box. */
    function grownUp(open) {
      return new Promise(done => {
        const st = open.map(() => true), m = make(`<div class="sheet"><div class="grown" role="dialog" aria-label="Grown-up check"><p>Grown-up: tap any box that needs another try.</p><div class="row">${open.map((n, i) => `<button data-i="${i}" class="good">${print(n.want, { height: '6.4rem' })}<span>${icon('check')}</span></button>`).join('')}</div><div class="pair"><button class="no" aria-label="Not yet">${icon('close')}</button><button class="yes" aria-label="Deliver">${icon('check')}</button></div></div></div>`);
        el.append(m); say(line('grownup')); $$('.row button', m).forEach(b => { b.onclick = () => { const i = +b.dataset.i; st[i] = !st[i]; b.classList.toggle('good', st[i]); $('span', b).innerHTML = icon(st[i] ? 'check' : 'pencil'); }; });
        $('.no', m).onclick = () => { m.remove(); done(null); }; $('.yes', m).onclick = () => { m.remove(); done(st.map((g, i) => ({ verdict: g || open[i].helped ? 'right' : 'other' }))); };
      });
    }
    ask(true);
  });
}
export const PRAISE = () => { const p = [['praise_2', 'You got it!'], ['praise_3', 'Awesome!'], ['praise_4', "That's right!"], ['praise_5', 'Super job!']][Math.random() * 4 | 0]; return { id: p[0], text: p[1] }; };

/** Only when "save samples" is on: boxes wait in the grown-ups area for someone to check them. */
function keepGame(open, seen, V) {
  const t = Date.now(); samples.put(open.map((n, i) => ({ id: `g${t}-${n.box}`, t, session: 'game', who: players.current().id, ch: n.want, truth: null, verdict: V[i].verdict, ...pack(seen[i]) })).filter(q => q.pic)).catch(() => {});
}
export const pack = b => b.empty ? {} : { pic: b.pic, e: b.e, f: b.f, crop: b.crop, reader: VERSION };
export { paintCrop };
