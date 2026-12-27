// Starts the game and moves between the title, the town, a delivery and the grown-ups area.
import { $, $$, make, safe, icon } from './ui.js';
import { players, memo } from './store.js';
import { loadList, say, audio, fx } from './sound.js';
import { eye } from './eye.js';
import { LINES, NOTES } from './mail.js';
import { town, folk } from './art.js';
import { openTown, nextWish, arrive, refresh } from './town.js';
import { deliver } from './delivery.js';
import { openGrownups } from './grownups.js';
import { hasPaper, openPaper } from './paper.js';

const fit = () => { document.documentElement.style.fontSize = Math.min(innerWidth / 1280, innerHeight / 800) * 10 + 'px'; }; fit(); addEventListener('resize', fit);
document.addEventListener('gesturestart', e => e.preventDefault());
eye('warm').catch(() => {}); const ready = loadList();

/** Allowing the camera reloads the page, so remember what was open for a couple of minutes. */
const pending = (() => { const r = memo.get('resume'); memo.drop('resume'); return r && Date.now() - r.t < 180000 ? r : null; })();
const slim = r => ({ ...r, note: r.note?.id }), full = r => ({ ...r, note: r.note ? NOTES.find(n => n.id === r.note) : undefined });

function title() {
  return new Promise(go => {
    const el = make(`<section class="title"><svg class="map" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${town({ things: new Set(), extras: 0 })}</svg><h1><span>Tiny</span> Post Office</h1><div class="who">${players.list().map(p => `<button data-id="${p.id}" style="--c:${p.color}"><b>${safe(p.name)}</b>${icon('check')}</button>`).join('')}</div></section>`);
    document.body.append(el); hasPaper().then(yes => { if (!yes) return; const b = make(`<button class="getpaper">${icon('printer')} <b>Print cards</b></button>`); b.onclick = openPaper; el.append(b); }); if (players.list().length === 1) { const b = $('.who button', el); b.classList.add('play'); b.innerHTML = '<b>Play</b>'; }
    $$('.who button', el).forEach(b => { b.onclick = () => { audio(); fx.pop(); players.choose(b.dataset.id); el.classList.add('gone'); setTimeout(() => el.remove(), 300); go(); }; });
  });
}
const grown = view => openGrownups(view).then(refresh);
async function play() {
  if (!pending) { await title(); } openTown({ onGrownups: () => grown() }); await ready;
  if (pending?.view === 'test') await grown('test'); else if (!pending) say({ id: 'say_welcome', text: LINES.welcome });
  let next = pending?.req ? full(pending.req) : null;
  for (;;) {
    const req = next ?? await nextWish(); next = null; memo.set('resume', { t: Date.now(), req: slim(req) }); const done = await deliver(req); memo.drop('resume'); if (done) await arrive(req, done);
  }
}
play();
if ('serviceWorker' in navigator && /github\.io$|^localhost$|^127\.|\.local$/.test(location.hostname) && !location.search.includes('nosw')) navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
export { folk };
