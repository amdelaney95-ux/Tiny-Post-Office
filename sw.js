/* Tiny Post Office: offline support for the web version. Same plan as the other family games:
   network first, falling back to the saved copy after 4 seconds or when offline. Only this game's
   own saved copies are ever deleted, because every game on this site shares one browser storage.
   FILES is written by tools/list_files.mjs. Raise VERSION when files change. */
const VERSION = 'v5';
const CACHE = 'tiny-post-office-app-' + VERSION;
const FILES = [
  './Tiny-Post-Office-cards.pdf',
  './baloo2.woff2',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './index.html',
  './manifest.webmanifest',
  './nunito-400.woff2',
  './nunito-700.woff2',
  './sounds/approved/say_welcome.mp3',
  './sounds/approved/say_writenote.mp3',
  './sounds/ask_map.mp3',
  './sounds/ask_mat.mp3',
  './sounds/ask_mop.mp3',
  './sounds/ask_pan.mp3',
  './sounds/ask_pot.mp3',
  './sounds/ask_top.mp3',
  './sounds/note_n1.mp3',
  './sounds/note_n10.mp3',
  './sounds/note_n2.mp3',
  './sounds/note_n3.mp3',
  './sounds/note_n4.mp3',
  './sounds/note_n5.mp3',
  './sounds/note_n6.mp3',
  './sounds/note_n7.mp3',
  './sounds/note_n8.mp3',
  './sounds/note_n9.mp3',
  './sounds/praise_2.mp3',
  './sounds/praise_3.mp3',
  './sounds/praise_4.mp3',
  './sounds/praise_5.mp3',
  './sounds/s_a.mp3',
  './sounds/s_b.mp3',
  './sounds/s_d.mp3',
  './sounds/s_e.mp3',
  './sounds/s_f.mp3',
  './sounds/s_g.mp3',
  './sounds/s_h.mp3',
  './sounds/s_i.mp3',
  './sounds/s_j.mp3',
  './sounds/s_k.mp3',
  './sounds/s_l.mp3',
  './sounds/s_m.mp3',
  './sounds/s_n.mp3',
  './sounds/s_o.mp3',
  './sounds/s_p.mp3',
  './sounds/s_p_end.mp3',
  './sounds/s_r.mp3',
  './sounds/s_s.mp3',
  './sounds/s_t.mp3',
  './sounds/s_u.mp3',
  './sounds/s_v.mp3',
  './sounds/s_w.mp3',
  './sounds/s_y.mp3',
  './sounds/s_z.mp3',
  './sounds/say_again.mp3',
  './sounds/say_ask.mp3',
  './sounds/say_big.mp3',
  './sounds/say_book.mp3',
  './sounds/say_corners.mp3',
  './sounds/say_deliver.mp3',
  './sounds/say_empty.mp3',
  './sounds/say_finish.mp3',
  './sounds/say_flip.mp3',
  './sounds/say_gotit.mp3',
  './sounds/say_grownup.mp3',
  './sounds/say_mailbox.mp3',
  './sounds/say_newstamp.mp3',
  './sounds/say_stamps.mp3',
  './sounds/say_still.mp3',
  './sounds/say_tapbox.mp3',
  './sounds/say_watch.mp3',
  './sounds/say_welcome.mp3',
  './sounds/say_write.mp3',
  './sounds/say_writenote.mp3',
  './sounds/say_wrongcard.mp3',
  './sounds/w_a.mp3',
  './sounds/w_am.mp3',
  './sounds/w_can.mp3',
  './sounds/w_got.mp3',
  './sounds/w_hot.mp3',
  './sounds/w_i.mp3',
  './sounds/w_map.mp3',
  './sounds/w_mat.mp3',
  './sounds/w_mop.mp3',
  './sounds/w_nan.mp3',
  './sounds/w_nap.mp3',
  './sounds/w_nat.mp3',
  './sounds/w_on.mp3',
  './sounds/w_pan.mp3',
  './sounds/w_pop.mp3',
  './sounds/w_pot.mp3',
  './sounds/w_red.mp3',
  './sounds/w_tap.mp3',
  './sounds/w_tom.mp3',
  './sounds/w_top.mp3',
  './src/art.js',
  './src/camera.js',
  './src/cards.js',
  './src/classes.js',
  './src/delivery.js',
  './src/eye.js',
  './src/finder.js',
  './src/grownups.js',
  './src/ink.js',
  './src/judge.js',
  './src/letters.js',
  './src/mail.js',
  './src/main.js',
  './src/model.js',
  './src/paper.js',
  './src/reader.js',
  './src/sound.js',
  './src/store.js',
  './src/town.js',
  './src/ui.js',
  './style.css',
  './voice-lines.csv',
];
const NETWORK_TIMEOUT_MS = 4000;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('tiny-post-office-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const good = res => !!res && res.status === 200 && res.type === 'basic' && !res.redirected;
function keyFor(request) {
  const file = new URL(request.url).href.slice(self.registration.scope.length).split(/[?#]/)[0];
  return !file || file === 'index.html' ? new URL('./index.html', self.registration.scope).href : request;     // the PDF opens in its own tab, and must never be saved as the game's page
}
async function networkFirst(request) {
  const cache = await caches.open(CACHE), key = keyFor(request);
  const network = fetch(request).then(res => { if (good(res)) cache.put(key, res.clone()); return res; });
  try {
    const res = await Promise.race([network, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), NETWORK_TIMEOUT_MS))]);
    if (good(res)) return res; throw new Error('not a clean answer');
  } catch {
    network.catch(() => {}); return (await cache.match(key, { ignoreSearch: true })) || network;
  }
}
self.addEventListener('fetch', event => {
  const r = event.request;
  if (r.method === 'GET' && new URL(r.url).href.startsWith(self.registration.scope)) event.respondWith(networkFirst(r));
});
