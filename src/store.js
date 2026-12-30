// Saves everything on this device only. Every name starts with "tiny-post-office" because all of
// the family's games on GitHub Pages share one browser storage.
import { FIRST } from './mail.js';
const KEY = 'tiny-post-office:';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(KEY + k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { /* private window: play on without saving */ } };

export const settings = { reader: 'camera', capitals: 'either', letters: [...FIRST], grow: true, keep: false, facing: 'environment', tuned: false, wholeNotes: false, showLetters: true, ...read('settings', {}) };
export const saveSettings = patch => { Object.assign(settings, patch); write('settings', settings); };

const fresh = (id, name, color) => ({ id, name, color });
let people = read('people', null) ?? [fresh('p1', 'Postmaster', '#e4573d')], me = read('me', people[0].id);
const blank = () => ({ stamps: {}, things: {}, notes: {}, sent: 0, stats: {}, turn: 0 });
export const players = {
  list: () => people, current: () => people.find(p => p.id === me) ?? people[0],
  choose(id) { me = id; write('me', me); progress = load(); },
  add(name, color) { const p = fresh('p' + Date.now().toString(36), name.slice(0, 14) || 'Postmaster', color); people.push(p); write('people', people); return p; },
  rename(id, name) { const p = people.find(q => q.id === id); if (p && name.trim()) { p.name = name.trim().slice(0, 14); write('people', people); } },
  remove(id) { if (people.length < 2) return; people = people.filter(p => p.id !== id); write('people', people); try { localStorage.removeItem(KEY + 'progress:' + id); } catch {} if (me === id) players.choose(people[0].id); },
};
const load = () => ({ ...blank(), ...read('progress:' + players.current().id, {}) });
export let progress = load();
export const saveProgress = () => write('progress:' + players.current().id, progress);
/** One look at one box, for the grown-ups page. how: right, helped, ask, flip, big, other, empty */
export function note(ch, how) { const s = progress.stats[ch.toLowerCase()] ??= {}; s[how] = (s[how] || 0) + 1; }

export const memo = { get: k => read(k, null), set: (k, v) => write(k, v), drop: k => { try { localStorage.removeItem(KEY + k); } catch {} } };

/* ---------- handwriting samples: kept in the browser's database, never sent anywhere ---------- */
let opening; const db = () => opening ??= new Promise((ok, no) => {
  const r = indexedDB.open('tiny-post-office', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('samples', { keyPath: 'id' }); r.result.createObjectStore('tuned'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const run = async (store, mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(store, mode), q = f(t.objectStore(store)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const samples = {
  all: () => run('samples', 'readonly', s => s.getAll()).catch(() => []),
  put: list => run('samples', 'readwrite', s => { for (const q of list) s.put(q); }),
  drop: ids => run('samples', 'readwrite', s => { for (const id of ids) s.delete(id); }),
  clear: () => run('samples', 'readwrite', s => s.clear()),
};
export const tuned = {
  get: () => run('tuned', 'readonly', s => s.get(players.current().id)).catch(() => null),
  set: v => run('tuned', 'readwrite', s => s.put(v, players.current().id)),
  drop: () => run('tuned', 'readwrite', s => s.delete(players.current().id)).catch(() => {}),
};
