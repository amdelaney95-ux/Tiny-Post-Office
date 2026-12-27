// The camera screen. It runs only after someone taps the mailbox, takes one still when it can see the
// whole card, reads it on this device, and lets the picture go.
import { $, $$, make, icon } from './ui.js';
import { eye } from './eye.js';
import { say, fx, wait } from './sound.js';
import { settings, saveSettings, memo } from './store.js';
import { LINES } from './mail.js';
import { CARDS } from './cards.js';

const line = id => ({ id: 'say_' + id, text: LINES[id] });
const mini = key => { const c = CARDS[key]; return `<svg viewBox="0 0 11 8.500" class="mini">${`<rect width="11" height="8.500" rx=".3" fill="#fff"/>`}${[[.4, .4], [9.600, .4], [9.600, 7.100], [.4, 7.100]].map(([x, y]) => `<rect x="${x}" y="${y}" width="1" height="1" fill="#22374d"/>`).join('')}${c.boxes.map(b => `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="#3d86bd" stroke-width=".09"/>`).join('')}</svg>`; };

/** Opens the camera for a card. Resolves with {boxes} from the reader, or null if closed. talk: spoken hints on/off. */
export function openCamera({ need, talk = true }) {
  return new Promise(resolve => {
    const el = make(`<section class="cam" role="dialog" aria-label="Camera">
      <div class="view"><video playsinline muted autoplay></video><svg class="marks" preserveAspectRatio="xMidYMid slice"></svg><canvas class="still" hidden></canvas>
        <div class="frame"><i></i><i></i><i></i><i></i></div><div class="flash"></div></div>
      <div class="tip"><span class="card">${mini(need)}</span><p aria-live="polite">Starting the camera…</p></div>
      <button class="round leave" aria-label="Close">${icon('close')}</button>
      <div class="side"><button class="round swap" aria-label="Use the other camera">${icon('swap')}</button><button class="round shoot" aria-label="Take the picture now">${icon('camera')}</button><label class="round file" aria-label="Use a photo instead">${icon('photo')}<input type="file" accept="image/*" capture="environment"></label></div>
    </section>`);
    document.body.append(el);
    const video = $('video', el), marks = $('.marks', el), tip = $('.tip p', el), still = $('.still', el), dots = $$('.frame i', el), small = document.createElement('canvas');
    let stream = null, alive = true, busy = false, steady = 0, last = null, taken = false, hinted = 0, wrong = 0, seenAny = false;
    const show = t => { if (tip.textContent !== t) tip.textContent = t; };
    const finish = r => { if (!alive) return; alive = false; stream?.getTracks().forEach(t => t.stop()); el.remove(); resolve(r); };
    $('.leave', el).onclick = () => finish(null);
    $('.swap', el).onclick = () => { saveSettings({ facing: settings.facing === 'environment' ? 'user' : 'environment' }); begin(); };
    $('.shoot', el).onclick = () => shoot(true);
    $('input', el).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const b = await createImageBitmap(f, { imageOrientation: 'from-image' }); await use(b, b.width, b.height); } catch { show('That picture would not open. Try another one.'); } e.target.value = ''; };

    async function begin() {
      stream?.getTracks().forEach(t => t.stop()); stream = null; steady = 0; last = null; el.classList.remove('live', 'nocam');
      if (!navigator.mediaDevices?.getUserMedia) return blocked();
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: settings.facing }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
        if (!alive) return s.getTracks().forEach(t => t.stop()); stream = s; video.srcObject = s; await video.play().catch(() => {});
        const got = s.getVideoTracks()[0]?.getSettings?.().facingMode; el.classList.toggle('mirror', got ? got === 'user' : settings.facing === 'user'); el.classList.add('live'); memo.drop('resume'); show('Show me all four corners'); if (talk) say(line('corners')); watch();
      } catch (e) { blocked(e); }
    }
    function blocked(e) { el.classList.add('nocam'); show(e?.name === 'NotFoundError' ? 'No camera here. Tap the picture button to use a photo.' : 'Allow the camera if you are asked, then tap the mailbox again. Or tap the picture button to use a photo.'); }

    async function watch() {                                  // small live pictures, a few times a second
      while (alive && stream && !taken) {
        const W = video.videoWidth, H = video.videoHeight; if (!W || document.hidden) { await wait(120); continue; }
        if (busy) { await wait(40); continue; }
        const w = Math.min(960, W), h = Math.round(H * w / W); small.width = w; small.height = h; const c = small.getContext('2d', { willReadFrequently: true }); c.drawImage(video, 0, 0, w, h); const d = c.getImageData(0, 0, w, h);
        const t0 = performance.now(), r = await eye('find', { rgba: d.data, w, h }, [d.data.buffer]).catch(() => null); if (!alive || taken) return; follow(r, w, h);
        if (steady >= 3) { await shoot(false); if (taken || !alive) return; steady = 0; }
        await wait(Math.max(30, 110 - (performance.now() - t0)));
      }
    }
    function follow(r, w, h) {
      marks.setAttribute('viewBox', `0 0 ${w} ${h}`); const right = r && r.key === need;
      marks.innerHTML = r ? r.marks.map(m => `<polygon points="${m.corners.map(p => p.map(v => v.toFixed(1)).join()).join(' ')}" class="${right ? 'ok' : 'no'}"/>`).join('') : '';
      dots.forEach((d, i) => d.classList.toggle('on', !!right && r.marks.some(m => m.place === i)));
      if (r && !right) { if (++wrong === 5) { show("That's the other card. I need this one."); if (talk) say(line('wrongcard')); } if (wrong > 40) wrong = 0; last = null; steady = 0; return; } wrong = 0;
      if (!r || !r.ready) { steady = 0; last = null; if (r && !seenAny) { seenAny = true; fx.found(); } show(r ? 'Almost! Show me all four corners' : 'Show me all four corners'); return; }
      const c = [0, 1, 2, 3].map(k => r.marks.find(m => m.place === k)?.corners[k]), move = last ? Math.max(...c.map((p, i) => p && last[i] ? Math.hypot(p[0] - last[i][0], p[1] - last[i][1]) : 0)) / w : 1;
      steady = move < .012 ? steady + 1 : 0; last = c; el.style.setProperty('--hold', Math.min(1, steady / 3)); show('Hold it still!'); if (steady === 1 && talk && performance.now() - hinted > 4000) { hinted = performance.now(); say(line('still')); }
    }
    async function shoot(force) { if (busy || !stream) return; busy = true; try { await use(video, video.videoWidth, video.videoHeight, force); } finally { busy = false; } }
    async function use(src, W, H, force = true) {
      const k = Math.min(1, 2400 / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k); still.width = w; still.height = h; const c = still.getContext('2d', { willReadFrequently: true }); c.drawImage(src, 0, 0, w, h); const d = c.getImageData(0, 0, w, h);
      if (src !== video) { still.hidden = false; show('Reading your card…'); } const r = await eye('look', { rgba: d.data, w, h }, [d.data.buffer]); if (!alive) return;
      if (!r.boxes || r.key !== need) { still.hidden = true; if (force || src !== video) show(r.key && r.key !== need ? "That's the other card. I need this one." : 'I need to see all four corner squares. Try again.'); return; }
      taken = true; still.hidden = false; el.classList.add('taken'); fx.snap(); show('Got it!'); if (talk) say(line('gotit')); await wait(650); finish(r);
    }
    begin();
  });
}
