import { escapeHtml, runSlash } from '../core/utils.js';
import { TOD_PARTS, defaultSettings, getActiveBlocks, settings } from '../core/state.js';
import { AMB, ambPickProfile, ambPlayFor, ambSetVolumes, ambStop } from './ambience.js';
import { MUS, musPickMood, musSeedFrom, musStart, musStop } from './music.js';
import { idbGet, roomImageRef, roomPartNow } from './images.js';

export const BG = { front: 0, url: '', token: 0 };

export function ensureBgOverlay() {
    let el = document.getElementById('rpg-room-bg');
    if (!el) {
        el = document.createElement('div');
        el.id = 'rpg-room-bg';
        el.style.cssText = 'position:fixed;inset:0;z-index:-1;pointer-events:none;opacity:0;transition:opacity .45s ease;overflow:hidden;';
        el.innerHTML = '<div class="rpg-bg-layer"></div><div class="rpg-bg-layer"></div>'
            + '<div class="rpg-bg-life" aria-hidden="true"><div class="rpg-bg-light"></div><div class="rpg-bg-motes"></div><div class="rpg-bg-motes far"></div><div class="rpg-bg-vignette"></div></div>';
        document.body.appendChild(el);
    }
    syncBgLife(el);
    return el;
}
/* A living background: the picture breathes (a slow camera that wanders a little differently in each
   room), the light of the time of day comes and goes — a candle's unsteady glow in the evening and at
   night, a cool haze in the morning — and dust drifts through it. Only transform and opacity move, so
   it costs the page next to nothing; with reduced motion it all stands still. */

export function syncBgLife(el) {
    el = el || document.getElementById('rpg-room-bg');
    if (!el) return;
    const on = sceneSettings().life !== false;
    el.classList.toggle('life', on);
    let part = '';
    try { part = roomPartNow() || ''; } catch (e) { part = ''; }
    el.dataset.part = TOD_PARTS.includes(part) ? part : 'day';
}

export function ensureBgVeil() {
    let v = document.getElementById('rpg-room-veil');
    if (!v) {
        v = document.createElement('div');
        v.id = 'rpg-room-veil';
        document.body.appendChild(v);
    }
    return v;
}

export function sceneSettings() {
    return settings.scene || (settings.scene = Object.assign({}, defaultSettings.scene));
}
// The picture is fetched and decoded BEFORE it is shown: a large room used to paint
// itself in strips over the old one.

export function preloadImage(url, cap = 6000) {
    return new Promise(res => {
        const img = new Image();
        let done = false;
        const fin = () => { if (!done) { done = true; res(); } };
        const timer = setTimeout(fin, cap);
        img.onload = () => {
            if (typeof img.decode === 'function') img.decode().catch(() => { }).then(() => { clearTimeout(timer); fin(); });
            else { clearTimeout(timer); fin(); }
        };
        img.onerror = () => { clearTimeout(timer); fin(); };
        img.src = url;
    });
}
// instant: swap under the dark veil, no dissolve of its own

export async function setOverlayBg(url, instant = false) {
    const root = ensureBgOverlay();
    const tok = ++BG.token;
    if (BG.url === url && root.style.opacity === '1') return;
    await preloadImage(url);
    if (tok !== BG.token) return;                       // another room was chosen meanwhile
    const layers = root.querySelectorAll('.rpg-bg-layer');
    const wasOn = root.style.opacity === '1' && !!BG.url;
    const next = layers[wasOn ? 1 - BG.front : BG.front];
    const prev = layers[wasOn ? BG.front : 1 - BG.front];
    next.style.backgroundImage = `url("${String(url).replace(/"/g, '\\"')}")`;
    // the slow "living camera" restarts with every room
    const drift = sceneSettings().style === 'drift';
    next.classList.remove('drift', 'alive');
    // each room's camera wanders its own way
    const rnd = () => (Math.random() * 2 - 1);
    next.style.setProperty('--rpg-dx', (rnd() * 1.4).toFixed(2) + '%');
    next.style.setProperty('--rpg-dy', (rnd() * 1).toFixed(2) + '%');
    if (drift) { void next.offsetWidth; next.classList.add('drift'); }
    else if (sceneSettings().life !== false) { void next.offsetWidth; next.classList.add('alive'); }
    syncBgLife(root);
    if (instant || !wasOn) {
        next.style.transition = 'none'; prev.style.transition = 'none';
        next.style.opacity = '1'; prev.style.opacity = '0';
        void next.offsetWidth;
        next.style.transition = ''; prev.style.transition = '';
    } else {
        next.style.opacity = '1'; prev.style.opacity = '0';
    }
    BG.front = Array.prototype.indexOf.call(layers, next);
    BG.url = url;
    root.style.opacity = '1';
}

export function clearOverlayBg() {
    BG.token++;
    BG.url = '';
    const el = document.getElementById('rpg-room-bg');
    if (el) { el.style.opacity = '0'; }
}
// Read the backgrounds SillyTavern already knows about (from its gallery DOM).

export function listStBackgrounds() {
    const out = [];
    document.querySelectorAll('#bg_menu_content .bg_example').forEach(el => {
        const file = el.getAttribute('bgfile') || el.getAttribute('data-bgfile') || el.getAttribute('title') || '';
        let url = '';
        const bi = el.style.backgroundImage || (window.getComputedStyle ? getComputedStyle(el).backgroundImage : '');
        const m = bi && bi.match(/url\(["']?(.*?)["']?\)/);
        if (m) url = m[1];
        if (file) out.push({ file, url });
    });
    return out;
}

export function bgThumbUrl(bgFile) {
    const found = listStBackgrounds().find(b => b.file === bgFile);
    return found ? found.url : `backgrounds/${bgFile}`;
}
// What the room should look like: its own picture (generated or picked), a folder
// background, or nothing — the normal background shows through.

export async function roomBgTarget(sub) {
    if (!sub) return { kind: 'none' };
    if (sub.image) {
        let url = roomImageRef(sub);
        if (String(url).startsWith('idb:')) {
            try { const d = await idbGet(String(url).slice(4)); if (!d) return { kind: 'none' }; url = d; }
            catch (e) { return { kind: 'none' }; }
        }
        return { kind: 'url', url };
    }
    if (sub.bgFile) return { kind: 'file', file: sub.bgFile };
    return { kind: 'none' };
}

export function showRoomBg(target, instant = false) {
    if (target.kind === 'url') return setOverlayBg(target.url, instant);   // room picture wins
    clearOverlayBg();
    if (target.kind === 'file') runSlash('/bg ' + target.file);          // a folder background → native /bg
}

export async function applyRoomBackground(sub) {
    if (!settings.images.syncBackground || !sub) return;
    const tok = BG.token;
    const target = await roomBgTarget(sub);
    if (tok !== BG.token && target.kind !== 'url') return;
    await showRoomBg(target);
}

/* ============================================================
   SCENE CHANGE — one beat for picture, room sound and music
   ------------------------------------------------------------
   Walking into a room used to be three separate switches: the picture jumped,
   the room sound was cut and restarted at full volume, the music dropped out.
   Now the old scene fades, everything changes at the same moment, and the new
   scene comes in — dissolving, through the dark, or with a slowly moving camera.
   ============================================================ */

export const SCENE = { token: 0, cardTimer: null };

export const SCENE_OUT = { fade: 450, dark: 550, drift: 450 };   // ms until the change itself

export function sceneWait(ms) { return new Promise(r => setTimeout(r, ms)); }

export function sceneReduced() {
    try { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
}

export function musSameAs(sub) {
    if (!MUS.live || !MUS.mood) return false;
    const mood = musPickMood(sub);
    const seed = (sub && sub.music && sub.music.seed) || musSeedFrom(sub);
    return MUS.mood.id === mood.id && (MUS.mood.stamp || 0) === (mood.stamp || 0) && MUS.seed === seed;
}
// Fades out only what is actually going to change; returns the switch-over.

export function sceneSoundOut(sub, outMs) {
    const s = settings.ambience || {};
    const live = s.enabled && AMB.ctx;
    const prof = live ? ambPickProfile(sub) : null;
    const ambChange = live && (prof ? prof.id : '') !== AMB.current;
    const musChange = live && s.music !== false && MUS.live && !musSameAs(sub);
    if (ambChange && AMB.current && AMB.roomGain) {
        AMB.roomGain.gain.cancelScheduledValues(AMB.ctx.currentTime);
        AMB.roomGain.gain.setTargetAtTime(0, AMB.ctx.currentTime, Math.max(0.05, outMs / 4000));
    }
    if (musChange) musStop(true);
    return () => {
        if (ambChange && AMB.ctx) {
            ambStop();
            AMB.roomGain.gain.cancelScheduledValues(AMB.ctx.currentTime);
            AMB.roomGain.gain.setValueAtTime(0, AMB.ctx.currentTime);
        }
        ambPlayFor(sub);
        if (AMB.ctx) ambSetVolumes();          // brings the room in softly (and heals an earlier dip)
        musStart(sub);
    };
}

export function roomPlaceName(sub) {
    try {
        for (const b of getActiveBlocks()) for (const l of (b.locations || []))
            if ((l.sublocs || []).includes(sub)) return l.name || b.name || '';
    } catch (e) { }
    return '';
}

export function showSceneCard(sub) {
    if (!sub || !sub.name) return;
    let card = document.getElementById('rpg-scene-card');
    if (!card) {
        card = document.createElement('div');
        card.id = 'rpg-scene-card';
        card.setAttribute('aria-live', 'polite');
        document.body.appendChild(card);
    }
    const place = roomPlaceName(sub);
    card.innerHTML = `${place && place !== sub.name ? `<div class="rpg-scene-place">${escapeHtml(place)}</div>` : ''}<div class="rpg-scene-name">${escapeHtml(sub.name)}</div><div class="rpg-scene-line"></div>`;
    card.classList.remove('show'); void card.offsetWidth; card.classList.add('show');
    clearTimeout(SCENE.cardTimer);
    SCENE.cardTimer = setTimeout(() => card.classList.remove('show'), 2600);
}

export async function sceneEnter(sub) {
    const tok = ++SCENE.token;
    const sc = sceneSettings();
    const syncBg = settings.images.syncBackground && sub;
    const dark = sc.style === 'dark' && syncBg && !sceneReduced();
    const outMs = SCENE_OUT[sc.style] || SCENE_OUT.fade;
    const soundIn = sceneSoundOut(sub, outMs);
    const veil = dark ? ensureBgVeil() : null;
    if (veil) veil.classList.add('on');
    // the picture is fetched while the old scene is still fading
    const target = syncBg ? roomBgTarget(sub).then(async t => { if (t.kind === 'url') await preloadImage(t.url); return t; }) : Promise.resolve(null);
    const [t] = await Promise.all([Promise.race([target, sceneWait(6000).then(() => target)]), sceneWait(outMs)]);
    if (tok !== SCENE.token) return;                  // another room was chosen meanwhile
    if (t) await showRoomBg(t, dark);
    if (tok !== SCENE.token) return;
    soundIn();
    if (sc.title) showSceneCard(sub);
    if (veil) { await sceneWait(120); if (tok === SCENE.token) veil.classList.remove('on'); }
}
// (experimental) upload a generated image into ST's backgrounds/ folder
