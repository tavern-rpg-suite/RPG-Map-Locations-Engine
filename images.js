import { extension_settings, getContext } from '../../../extensions.js';
import { characters } from '../../../../script.js';
import { groups, selected_group } from '../../../group-chats.js';
import { SEASON_LOOK, SEASON_PROMPT_DEFAULT, TOD_LIGHT, TOD_PROMPT_DEFAULT } from './prompts.js';
import { escapeHtml, isJunkText } from './utils.js';
import { SEASONS, TOD_PARTS, hooks, isGroupChat, mapState, ownsChat, partOfDay, saveMapState, saveSettings, sceneNow, settings } from './state.js';
import { t } from './i18n.js';
import { callAI, callAIShaped, describeAiError, primaryCharName } from './api.js';

export const IMG_TIME_PRESETS = [
    'dawn, soft golden light',
    'early morning, pale cool light and long shadows',
    'midday, bright natural light',
    'afternoon, warm even daylight',
    'sunset, warm orange glow',
    'dusk, fading blue light after sunset',
    'night, moonlight through the windows, cool blue shadows, no other light source',
    'deep night, almost no light, heavy darkness, only faint outlines visible',
    'moonless night, pitch dark, lit only by what little light the scene itself has',
    'night with moonlight and candlelight, dark atmosphere',
    'night lit by a single lamp, warm pool of light surrounded by darkness',
    'night lit by firelight, flickering orange glow on the walls',
    'starry night, clear sky, faint silver light',
    'foggy night, diffuse haze, distant lights blurred',
    'overcast grey daylight',
    'stormy daylight, dark clouds and low light'
];
// what the lists show: short and in the language of the screen; the value sent to the picture model is the full English line

export const IMG_TIME_LABELS = {
    en: ['Dawn', 'Early morning', 'Midday', 'Afternoon', 'Sunset', 'Dusk', 'Night · moonlight', 'Deep night', 'Moonless night', 'Night · moon and candles', 'Night · a single lamp', 'Night · firelight', 'Starry night', 'Foggy night', 'Overcast day', 'Stormy day'],
    ru: ['Рассвет', 'Раннее утро', 'Полдень', 'День', 'Закат', 'Сумерки', 'Ночь · луна', 'Глубокая ночь', 'Безлунная ночь', 'Ночь · луна и свечи', 'Ночь · одна лампа', 'Ночь · огонь очага', 'Звёздная ночь', 'Туманная ночь', 'Пасмурный день', 'Грозовой день']
};

export const IMG_WEATHER_LABELS = { en: ['Clear', 'Light rain', 'Heavy rain and fog', 'Snowfall', 'Storm, distant lightning'], ru: ['Ясно', 'Лёгкий дождь', 'Ливень и туман', 'Снегопад', 'Гроза вдали'] };

export const IMG_WEATHER_PRESETS = [
    'clear weather',
    'light rain, wet reflections',
    'heavy rain and fog',
    'snowfall',
    'stormy with distant lightning'
];


export const IDB_NAME = 'rpgMapImages';

export const IDB_STORE = 'imgs';

export function idbOpen() {
    return new Promise((res, rej) => {
        const r = indexedDB.open(IDB_NAME, 1);
        r.onupgradeneeded = () => { r.result.createObjectStore(IDB_STORE); };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
    });
}

export async function idbSet(key, val) {
    const db = await idbOpen();
    return new Promise((res, rej) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(val, key);
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
    });
}

export async function idbGet(key) {
    const db = await idbOpen();
    return new Promise((res, rej) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const rq = tx.objectStore(IDB_STORE).get(key);
        rq.onsuccess = () => res(rq.result || null);
        rq.onerror = () => rej(rq.error);
    });
}

export async function idbDel(key) {
    try {
        const db = await idbOpen();
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(key);
    } catch (e) {}
}


export function parseSize(size) {
    const m = String(size || '').match(/^(\d+)\s*[xX*]\s*(\d+)$/);
    if (!m) return null;
    const w = parseInt(m[1]), h = parseInt(m[2]);
    return (w && h) ? { w, h } : null;
}

// Convert "1024x576" → "16:9" (OpenRouter/Gemini prefer aspect_ratio). Fallback 16:9.

export function aspectFromSize(size) {
    const m = String(size || '').match(/^(\d+)\s*[xX*]\s*(\d+)$/);
    if (!m) return '16:9';
    let w = parseInt(m[1]), h = parseInt(m[2]);
    if (!w || !h) return '16:9';
    const gcd = (a, b) => b ? gcd(b, a % b) : a;
    const g = gcd(w, h) || 1;
    return `${w / g}:${h / g}`;
}

// Two supported backends:
//  - openrouter: POST /chat/completions with modalities:["image","text"] (nano-banana, grok, etc.)
//                image returns as a data: URL inside choices[0].message.images
//  - openai:     POST /images/generations (api.navy, OpenAI, most SD proxies)
/* (Suite Hub 1.4) The Suite Hub can give the Map its drawing connection — the cloud filled there (address, key,
   model, type). Only the connection: size, style and the rest stay the Map's own. «Own» in the hub (the default)
   changes nothing. The Map has no ComfyUI, so «local» there leaves it on its own settings. */

export function hubImg() {
    try {
        const h = extension_settings.tavern_rpg_engine && extension_settings.tavern_rpg_engine.images;
        const c = h && h.cloud;
        if (h && h.use && h.use.rpg_map_engine === 'cloud' && c && String(c.url || '').trim() && String(c.model || '').trim())
            return { apiUrl: String(c.url).trim().replace(/\/+$/, ''), apiKey: String(c.key || '').trim(), model: String(c.model).trim(), mode: c.mode === 'openai' || c.mode === 'openrouter' ? c.mode : 'auto' };
    } catch (e) { /* a broken hub must not stop drawing */ }
    return null;
}
// what the pictures are drawn with: the Map's settings, the connection replaced by the hub's when it gives one

export function imagesUse() { const h = hubImg(); return h ? Object.assign({}, settings.images, h, { fromHub: true }) : settings.images; }

export function detectImageMode() {
    const cfg = imagesUse();
    if (cfg.mode === 'openai' || cfg.mode === 'openrouter') return cfg.mode;
    const u = (cfg.apiUrl || '').toLowerCase();
    if (u.includes('openrouter')) return 'openrouter';
    return 'openai';
}


export const imgNoB64 = new Set();   // image services that refuse response_format (asked once, remembered for the session)

export async function callImageAI(prompt) {
    const cfg = imagesUse();
    if (!cfg.apiUrl || !cfg.model) throw new Error('Image API not configured');
    const base = cfg.apiUrl.replace(/\/$/, '');
    const mode = detectImageMode();

    if (mode === 'openrouter') {
        // OpenRouter's dedicated Image API: POST /images  →  { data:[{ b64_json, media_type? }] }
        // The size you pick used to be thrown away here: only the aspect ratio was
        // sent, so every image came back at whatever the model felt like — which is
        // why a 1920x1080 preset still produced a small, soft picture. The pixel size
        // now goes with it, and if a model rejects the field the request is retried
        // without it rather than failing.
        const dim = parseSize(cfg.size);
        // Three steps down, not one. Dropping straight from "everything" to "nothing"
        // on the first 400 would throw the size away because of an unrelated field —
        // width/height are undocumented on some proxies, size is documented on all of
        // them. Losing the extras must never cost the size itself.
        //   2: size + width + height   1: size only   0: aspect ratio only
        const doPost = async (level) => {
            const body = { model: cfg.model, prompt, n: 1 };
            const ar = aspectFromSize(cfg.size);
            if (ar) body.aspect_ratio = ar;
            if (level >= 1 && dim) body.size = `${dim.w}x${dim.h}`;
            if (level >= 2 && dim) { body.width = dim.w; body.height = dim.h; }
            return fetch(base + '/images', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${(cfg.apiKey || '').trim()}`,
                    'Content-Type': 'application/json',
                    'HTTP-Referer': (typeof location !== 'undefined' ? location.origin : 'https://sillytavern.app'),
                    'X-Title': 'SillyTavern RPG Map'
                },
                body: JSON.stringify(body)
            });
        };
        let resp = await doPost(2);
        for (let level = 1; level >= 0 && !resp.ok && (resp.status === 400 || resp.status === 422); level--) {
            let txt = '';
            try { txt = JSON.stringify(await resp.clone().json()); } catch (e) {}
            if (!/size|dimension|resolution|width|height|unsupported|unknown|invalid|unexpected/i.test(txt)) break;
            resp = await doPost(level);
        }
        if (!resp.ok) {
            let detail = '';
            try { detail = (await resp.json())?.error?.message || ''; } catch (e) {}
            throw new Error(`Image API ${resp.status} ${detail}`.trim());
        }
        const data = await resp.json();
        const item = data?.data?.[0] || {};
        if (item.b64_json) {
            const mt = item.media_type || 'image/png';
            return { b64: `data:${mt};base64,${item.b64_json}` };
        }
        if (item.url) return { url: item.url };
        throw new Error('No image in OpenRouter response');
    }

    // default: OpenAI-images style (api.navy, OpenAI, most SD proxies)
    //   2: size + width + height   1: size only (what api.navy documents)   0: neither
    const doPost = async (level) => {
        const body = { model: cfg.model, prompt, n: 1 };
        // (1.10.17) the picture itself, not a link: a lent link expires and cannot be copied to the folder
        if (!imgNoB64.has(base)) body.response_format = 'b64_json';
        const d = parseSize(cfg.size);
        if (level >= 1 && cfg.size) body.size = cfg.size;
        if (level >= 2 && d) { body.width = d.w; body.height = d.h; }   // some proxies read these instead
        return fetch(base + '/images/generations', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${(cfg.apiKey || '').trim()}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
    };

    let resp = await doPost(2);
    // a service that does not take response_format (gpt-image answers with the picture anyway): asked again without it
    if (!resp.ok && (resp.status === 400 || resp.status === 422) && !imgNoB64.has(base)) {
        let txt = ''; try { txt = JSON.stringify(await resp.clone().json()); } catch (e) {}
        if (/response_format/i.test(txt)) { imgNoB64.add(base); resp = await doPost(2); }
    }
    // Step down one field at a time: an undocumented width/height must not cost the
    // documented size. Some models also reject a non-standard size (e.g. 1024x576),
    // and only then is the size itself given up.
    for (let level = 1; level >= 0 && !resp.ok && (resp.status === 400 || resp.status === 422); level--) {
        let txt = '';
        try { txt = JSON.stringify(await resp.clone().json()); } catch (e) {}
        if (!/size|dimension|resolution|width|height|unsupported|unknown|invalid|unexpected/i.test(txt)) break;
        resp = await doPost(level);
    }
    if (!resp.ok) {
        let detail = '';
        try { const j = await resp.json(); detail = j?.error?.message || j?.message || JSON.stringify(j).slice(0, 200); }
        catch (e) { try { detail = (await resp.text()).slice(0, 200); } catch (_) {} }
        throw new Error(`Image API ${resp.status} ${detail}`.trim());
    }

    const data = await resp.json();
    const item = (data && Array.isArray(data.data) && data.data[0]) ? data.data[0] :
                 (data && Array.isArray(data.images) && data.images[0]) ? data.images[0] :
                 (data && Array.isArray(data.output) && data.output[0]) ? data.output[0] : {};
    const b64 = item.b64_json || item.b64 || (typeof item === 'string' && item.startsWith('data:') ? item : null);
    const url = item.url || (item.image_url && (item.image_url.url || item.image_url)) || data.url ||
                (typeof item === 'string' && /^https?:\/\//.test(item) ? item : null);
    if (b64) return { b64: String(b64).startsWith('data:') ? b64 : ('data:image/png;base64,' + b64) };
    if (url) return { url };
    throw new Error('No image found in response (unexpected format)');
}

// ============================================================
// TIMES OF DAY — one room, one picture, four lights
// The room's picture is sent back to the image model with "the same room, only the light
// changes": morning, day, evening, night. The variants live in IndexedDB like the picture
// itself; the room keeps only their keys (sub.timeImages). Which one is on screen is decided
// by code from the Scene Card's clock — no request when the time turns.
// ============================================================

export function todPrompt(part) {
    const tpl = String((settings.images && settings.images.todPrompt) || '').trim() || TOD_PROMPT_DEFAULT;
    return tpl.split('{TIME}').join(TOD_LIGHT[part] || part);
}
// what time the room's own picture shows (from the light it was generated with; a picked file: day)

export function roomBasePart(sub) { return partOfDay(sub && sub.imgTime) || 'day'; }
// the Scene Card's part of the day, as the map last read it

export function roomPartNow() {
    if (mapState && TOD_PARTS.includes(mapState.todPin)) return mapState.todPin;   // chosen by hand (no Scene Card, or wanted so)
    if (mapState && mapState.lastPart) return mapState.lastPart;
    try { const n = sceneNow(); return n ? partOfDay(n.time) : ''; } catch (e) { return ''; }
}
// the picture the room should show now: its variant for this time of day, or the picture itself
/* ---- seasons (a separate add-on, off by default) ----
   "season": four pictures of the room in spring, summer, autumn and winter, shown in the daytime;
             morning, evening and night stay the shared ones above.
   "full":   every season also has its own morning, evening and night (made only by a button). */

export function seasonMode() { const m = settings.images && settings.images.seasons; return m === 'season' || m === 'full' ? m : 'off'; }

export function seasonPrompt(season) {
    const tpl = String((settings.images && settings.images.seasonPrompt) || '').trim() || SEASON_PROMPT_DEFAULT;
    return tpl.split('{SEASON}').join(SEASON_LOOK[season] || season);
}
// the time-of-day edit, in a season: "night, moonlight…, in winter — snow outside…"

export function seasonTimePrompt(season, part) {
    const tpl = String((settings.images && settings.images.todPrompt) || '').trim() || TOD_PROMPT_DEFAULT;
    return tpl.split('{TIME}').join(`${TOD_LIGHT[part] || part}, in ${SEASON_LOOK[season] || season}`);
}
// the month of a Scene Card date, in English or Russian words or in numbers; a season named in it wins

export const MONTH_WORDS = [[/\bjan|январ/, 1], [/\bfeb|феврал/, 2], [/\bmar(?!k)|март/, 3], [/\bapr|апрел/, 4], [/\bmay\b|\bмая\b|\bмай\b/, 5], [/\bjun|июн/, 6], [/\bjul|июл/, 7], [/\baug|август/, 8], [/\bsep|сентябр/, 9], [/\boct|октябр/, 10], [/\bnov|ноябр/, 11], [/\bdec|декабр/, 12]];

export function seasonOfDate(dateText) {
    const d = String(dateText || '').toLowerCase().replace(/ё/g, 'е');
    if (!d.trim()) return '';
    if (/spring|весн/.test(d)) return 'spring';
    if (/summer|лет[оа]\b|летн/.test(d)) return 'summer';
    if (/autumn|\bfall\b|осен/.test(d)) return 'autumn';
    if (/winter|зим/.test(d)) return 'winter';
    let month = 0;
    for (const [re, n] of MONTH_WORDS) if (re.test(d)) { month = n; break; }
    if (!month) {
        let m = d.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
        if (m) month = +m[2];
        else if ((m = d.match(/\b(\d{1,2})[./](\d{1,2})[./](\d{2,4})\b/))) month = +m[2];
    }
    if (!(month >= 1 && month <= 12)) return '';
    const north = month <= 2 || month === 12 ? 'winter' : month <= 5 ? 'spring' : month <= 8 ? 'summer' : 'autumn';
    if (!(settings.images && settings.images.southern)) return north;
    return { winter: 'summer', summer: 'winter', spring: 'autumn', autumn: 'spring' }[north];
}

export function roomSeasonNow() {
    if (seasonMode() === 'off') return '';
    if (mapState && SEASONS.includes(mapState.seasonPin)) return mapState.seasonPin;
    try { const n = sceneNow(); return seasonOfDate(n && n.date); } catch (e) { return ''; }
}
// the picture the room should show now: its variant for this season and time of day, or the picture itself

export function roomImageRef(sub) {
    if (!sub || !sub.image) return sub ? sub.image : null;
    const part = roomPartNow();
    const basePart = roomBasePart(sub);
    const mode = seasonMode();
    const season = roomSeasonNow();
    if (mode !== 'off' && season) {
        if (mode === 'full' && part && part !== basePart) {
            const st = sub.seasonTimes && sub.seasonTimes[season] && sub.seasonTimes[season][part];
            if (st) return st;
        }
        if ((!part || part === basePart) && sub.seasonImages && sub.seasonImages[season]) return sub.seasonImages[season];
    }
    const v = sub.timeImages && part && part !== basePart ? sub.timeImages[part] : null;
    return v || sub.image;
}

export function dropSeasonImages(sub) {
    if (!sub) return;
    const refs = [];
    if (sub.seasonImages) refs.push(...Object.values(sub.seasonImages));
    if (sub.seasonTimes) Object.values(sub.seasonTimes).forEach(o => o && refs.push(...Object.values(o)));
    refs.forEach(ref => { if (String(ref).startsWith('idb:')) idbDel(String(ref).slice(4)); });
    delete sub.seasonImages; delete sub.seasonTimes; delete sub.seasonBgFiles;
}

export function dropTimeImages(sub) {
    dropSeasonImages(sub);            // made from the same picture: they go with it
    if (!sub || !sub.timeImages) return;
    Object.values(sub.timeImages).forEach(ref => { if (String(ref).startsWith('idb:')) idbDel(String(ref).slice(4)); });
    delete sub.timeImages;
    delete sub.timeBgFiles;
}
/* (1.10.15) A picture a service only lends — a link that stops opening after a while (NagaAI keeps its
   pictures for a short time) — is taken home the moment it is drawn, so a room can be edited later
   (times of day, seasons). A room whose link has already gone is read from its copy in the
   backgrounds folder when there is one; otherwise it is said plainly that the picture must be drawn again. */

export function blobToDataUrl(blob) {
    return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
}

export async function keepImage(img) {
    if (!img || img.b64 || !img.url || !/^https?:/i.test(String(img.url))) return img;
    try {
        const r = await fetch(img.url);
        if (r.ok) { const b = await r.blob(); if (/^image\//i.test(b.type) || b.size > 2000) return { b64: await blobToDataUrl(b) }; }
    } catch (e) { /* this site does not let the page read it: the link is kept as it was */ }
    return img;
}
// the picture to send for editing: { src } — a data URL, or a link the service may still open — or { gone } / {}

export async function editSource(sub, ref) {
    const d = await refToDataUrl(ref);
    if (d) return { src: d };
    let gone = false;
    if (/^https?:/i.test(String(ref))) {
        try {
            const r = await fetch(ref);
            if (r.ok) { const b = await r.blob(); if (/^image\//i.test(b.type) || b.size > 2000) return { src: await blobToDataUrl(b) }; }
            else if ([403, 404, 410].includes(r.status)) gone = true;
        } catch (e) { /* cannot be read from the page: the service may still open it */ }
    }
    if (sub && ref === sub.image && sub.bgFile) {
        try { const r = await fetch('/backgrounds/' + encodeURIComponent(sub.bgFile)); if (r.ok) return { src: await blobToDataUrl(await r.blob()) }; } catch (e) { /* not there */ }
    }
    if (gone) return { gone: true };
    return /^https?:/i.test(String(ref)) ? { src: String(ref) } : {};
}

export async function refToDataUrl(ref) {
    if (!ref) return null;
    if (String(ref).startsWith('idb:')) return await idbGet(String(ref).slice(4));
    if (String(ref).startsWith('data:')) return ref;
    return null;   // a picture on another site: sent as its address where the service takes one
}

export function dataUrlToBlob(dataUrl) {
    const m = String(dataUrl).match(/^data:([^;,]+)?(;base64)?,(.*)$/s);
    if (!m) return null;
    const bin = m[2] ? atob(m[3]) : decodeURIComponent(m[3]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: m[1] || 'image/png' });
}
// an image anywhere in an answer: data[0] (b64 or url), a chat message's images[], or a data URL / link in its text

export function pickImageFrom(data) {
    const item = (data && Array.isArray(data.data) && data.data[0]) || null;
    if (item) {
        if (item.b64_json) return { b64: `data:${item.media_type || 'image/png'};base64,${item.b64_json}` };
        if (item.url) return { url: item.url };
    }
    const msg = data && data.choices && data.choices[0] && data.choices[0].message;
    if (msg) {
        const im = Array.isArray(msg.images) && msg.images[0];
        const u = im && (im.image_url ? (im.image_url.url || im.image_url) : im.url);
        if (u) return String(u).startsWith('data:') ? { b64: u } : { url: u };
        const parts = Array.isArray(msg.content) ? msg.content : [];
        const pi = parts.find(x => x && (x.type === 'image_url' || x.type === 'output_image' || x.image_url));
        const pu = pi && (pi.image_url ? (pi.image_url.url || pi.image_url) : pi.url);
        if (pu) return String(pu).startsWith('data:') ? { b64: pu } : { url: pu };
        const txt = typeof msg.content === 'string' ? msg.content : '';
        const d = txt.match(/data:image\/[a-z+.-]+;base64,[A-Za-z0-9+/=]+/);
        if (d) return { b64: d[0] };
        const l = txt.match(/https?:\/\/\S+\.(?:png|jpe?g|webp)(?:\?\S*)?/i);
        if (l) return { url: l[0].replace(/[)\]]+$/, '') };
    }
    return null;
}
/* One picture in, one picture out. OpenRouter: its image endpoint with the picture as an input
   reference. OpenAI-style services (api.navy and the like): /images/edits with the picture as a
   file; a service without it is asked through chat with the picture attached, the way Nano
   Banana takes it on most proxies. */

export async function callImageEdit(src, prompt) {
    const cfg = imagesUse();
    if (!cfg.apiUrl || !cfg.model) throw new Error('Image API not configured');
    const base = cfg.apiUrl.replace(/\/$/, '');
    const auth = { 'Authorization': `Bearer ${(cfg.apiKey || '').trim()}` };
    const fail = async (resp) => { let d = ''; try { const j = await resp.json(); d = j?.error?.message || j?.message || ''; } catch (e) { } return new Error(`Image API ${resp.status} ${d}`.trim()); };
    const viaChat = async () => {
        const resp = await fetch(base + '/chat/completions', {
            method: 'POST',
            headers: Object.assign({ 'Content-Type': 'application/json' }, auth),
            body: JSON.stringify({ model: cfg.model, modalities: ['image', 'text'], messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: src } }, { type: 'text', text: prompt }] }] })
        });
        if (!resp.ok) throw await fail(resp);
        const got = pickImageFrom(await resp.json());
        if (!got) throw new Error('No image in the answer');
        return got;
    };
    if (detectImageMode() === 'openrouter') {
        const body = { model: cfg.model, prompt, n: 1, input_references: [{ type: 'image_url', image_url: { url: src } }] };
        const ar = aspectFromSize(cfg.size);
        if (ar) body.aspect_ratio = ar;
        const resp = await fetch(base + '/images', {
            method: 'POST',
            headers: Object.assign({ 'Content-Type': 'application/json', 'HTTP-Referer': (typeof location !== 'undefined' ? location.origin : 'https://sillytavern.app'), 'X-Title': 'SillyTavern RPG Map' }, auth),
            body: JSON.stringify(body)
        });
        if (resp.ok) { const got = pickImageFrom(await resp.json()); if (got) return got; }
        else if (![400, 404, 405, 422].includes(resp.status)) throw await fail(resp);
        return await viaChat();          // a model that only edits through chat
    }
    /* Three doors, tried in turn; a "this way is not supported here" answer moves on to the next,
       anything else (a key, the balance) stops at once:
       • /images/generations with the picture in "image_url" — api.navy's documented way to edit
         (a string or a list; an https address or a data: URL);
       • /images/edits with the picture as a file — OpenAI's own and its copies (NagaAI and others);
       • chat with the picture attached.
       (1.10.13) The order depends on the service. Most services quietly drop an unknown "image_url" on
       /images/generations and draw a brand-new picture — answered «200», so the room came back as some
       other room (NagaAI did exactly that). So only api.navy starts there; every other service starts
       with /images/edits, then chat; generations only on a service that has no /images/edits at all. */
    const errs = [];
    const moveOn = st => [400, 404, 405, 415, 422, 501].includes(st);
    const navy = /(^|\/\/|\.)api\.navy\b/i.test(base);
    let editsMissing = false;     // the service has no /images/edits at all
    const viaGenerations = async () => {
        const body = { model: cfg.model, prompt, image_url: src, response_format: 'b64_json' };
        if (cfg.size) body.size = cfg.size;
        const resp = await fetch(base + '/images/generations', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, auth), body: JSON.stringify(body) });
        if (resp.ok) { const got = pickImageFrom(await resp.json()); if (got) return got; errs.push('generations: no image'); return null; }
        const e = await fail(resp); if (!moveOn(resp.status)) throw e; errs.push('generations: ' + e.message); return null;
    };
    const viaEdits = async () => {
        let blob = String(src).startsWith('data:') ? dataUrlToBlob(src) : null;
        if (!blob && /^https?:/i.test(String(src))) { try { const r = await fetch(src); if (r.ok) blob = await r.blob(); } catch (e) { /* the address can not be read from here */ } }
        if (!blob) { errs.push('edits: the picture could not be read'); return null; }
        const fd = new FormData();
        fd.append('model', cfg.model);
        fd.append('prompt', prompt);
        fd.append('n', '1');
        if (cfg.size) fd.append('size', cfg.size);
        fd.append('image', blob, 'room.png');
        if (!imgNoB64.has(base)) fd.append('response_format', 'b64_json');
        let resp = await fetch(base + '/images/edits', { method: 'POST', headers: auth, body: fd });
        if (!resp.ok && [400, 422].includes(resp.status) && !imgNoB64.has(base)) {
            let txt = ''; try { txt = JSON.stringify(await resp.clone().json()); } catch (e) {}
            if (/response_format/i.test(txt)) { imgNoB64.add(base); fd.delete('response_format'); resp = await fetch(base + '/images/edits', { method: 'POST', headers: auth, body: fd }); }
        }
        if (resp.ok) {
            const j = await resp.json();
            const got = pickImageFrom(j); if (got) return got;
            // a long job can answer «200» with the failure inside
            errs.push('edits: ' + ((j && j.error && (j.error.message || j.error)) || 'no image')); return null;
        }
        const e = await fail(resp); if (!moveOn(resp.status)) throw e; errs.push('edits: ' + e.message);
        if ([404, 405, 501].includes(resp.status)) editsMissing = true;
        return null;
    };
    if (navy) {
        const a = await viaGenerations(); if (a) return a;
        const b = await viaEdits(); if (b) return b;
    } else {
        const b = await viaEdits(); if (b) return b;
        try { return await viaChat(); }
        catch (e) { errs.push('chat: ' + ((e && e.message) || e)); }
        // generations with the picture only where there is no edits door at all: where edits exists, it would
        // just draw a new room and call it done
        if (editsMissing) { const a = await viaGenerations(); if (a) return a; }
        console.warn('[RPG Map] time of day — every way refused:', errs); throw new Error(errs.join(' · '));
    }
    try { return await viaChat(); }
    catch (e) { errs.push('chat: ' + ((e && e.message) || e)); console.warn('[RPG Map] time of day — every way refused:', errs); throw new Error(errs.join(' · ')); }
}
/* (1.10.16) The room's own picture (★) drawn again from another time of day — when the day came out worse than
   the night, say. Same prompt as every time of day; the other times stay as they are. */

export function baseRedoFrom(sub) {
    const base = roomBasePart(sub), made = TOD_PARTS.filter(p => p !== base && sub.timeImages && sub.timeImages[p]);
    if (!made.length) return '';
    const pin = mapState && mapState.todPin, now = roomPartNow();
    return made.includes(pin) ? pin : made.includes(now) ? now : made[0];
}

export async function remakeBaseImage(sub, fromPart) {
    const cfg = imagesUse();
    if (!cfg.enabled || !cfg.apiUrl || !cfg.model) { toastr.warning(t('toast_img_disabled')); return; }
    const ref = sub && sub.timeImages && sub.timeImages[fromPart];
    if (!ref) return;
    const myChat = getContext().chatId, baseRef = sub.image, part = roomBasePart(sub);
    const es = await editSource(sub, ref);
    if (!es.src) { toastr.error(t(es.gone ? 'tod_gone' : 'tod_nosrc')); return; }
    try {
        const img = await keepImage(await callImageEdit(es.src, todPrompt(part)));
        if (!ownsChat(myChat) || sub.image !== baseRef) return;
        if (img.b64) {
            const key = 'img_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
            await idbSet(key, img.b64);
            if (sub.imageKey) idbDel(sub.imageKey);
            sub.imageKey = key; sub.image = 'idb:' + key;
        } else if (img.url) {
            if (sub.imageKey) { idbDel(sub.imageKey); sub.imageKey = null; }
            sub.image = img.url;
        } else return;
        if (cfg.saveToBgFolder) {
            try {
                const safe = String(sub.name || 'room').toLowerCase().replace(/[^a-z0-9а-яё]+/gi, '_').replace(/^_+|_+$/g, '').slice(0, 32) || 'room';
                sub.bgFile = await uploadBgToST(img.b64 || img.url, `rpg_${safe}_${Math.random().toString(36).slice(2, 6)}.png`);
            } catch (e) { console.warn('[RPG Map] room picture: folder copy failed', e); toastr.warning(t(e && e.link ? 'toast_bg_link' : 'toast_bg_upload_fail')); }
        }
        saveMapState();
        toastr.success(t('tod_done'));
        if (mapState.activeSubloc === sub) hooks.onApplyBg?.(sub);
    } catch (e) {
        console.warn('[RPG Map] room picture from', fromPart, e);
        toastr.error(t('tod_fail', { part: t('tod_' + part), err: describeAiError(e) }));
    }
}

export async function makeTimeImages(sub, onStep, only = null, redo = false) {
    const cfg = imagesUse();
    if (!cfg.enabled || !cfg.apiUrl || !cfg.model) { toastr.warning(t('toast_img_disabled')); return; }
    if (!sub || !sub.image) return;
    const myChat = getContext().chatId;
    const es = await editSource(sub, sub.image);
    const src = es.src;
    if (!src) { toastr.error(t(es.gone ? 'tod_gone' : 'tod_nosrc')); return; }
    const baseRef = sub.image;
    const basePart = roomBasePart(sub);
    let made = 0;
    /* Each time of day is kept the moment it is made: if the third one fails, the first two stay,
       and the button makes only what is still missing. One time can be made again on its own. */
    for (const part of (only || TOD_PARTS)) {
        if (part === basePart) continue;
        if (!redo && sub.timeImages && sub.timeImages[part]) continue;
        if (onStep) onStep(part);
        try {
            const img = await keepImage(await callImageEdit(src, todPrompt(part)));
            if (!ownsChat(myChat) || sub.image !== baseRef) return;     // chat changed, or the picture itself was replaced
            let ref = null;
            if (img.b64) { const key = 'tod_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8); await idbSet(key, img.b64); ref = 'idb:' + key; }
            else if (img.url) ref = img.url;
            if (!ref) continue;
            const old = sub.timeImages && sub.timeImages[part];
            if (old && String(old).startsWith('idb:')) idbDel(String(old).slice(4));   // a remade one replaces the old
            sub.timeImages = Object.assign({}, sub.timeImages || {}, { [part]: ref });
            // the backgrounds folder too, when the picture itself goes there
            if (cfg.saveToBgFolder) {
                try {
                    const safe = String(sub.name || 'room').toLowerCase().replace(/[^a-z0-9а-яё]+/gi, '_').replace(/^_+|_+$/g, '').slice(0, 32) || 'room';
                    const file = await uploadBgToST(img.b64 || img.url, `rpg_${safe}_${part}_${Math.random().toString(36).slice(2, 6)}.png`);
                    sub.timeBgFiles = Object.assign({}, sub.timeBgFiles || {}, { [part]: file });
                } catch (e) { console.warn('[RPG Map] time of day: folder copy failed', e); toastr.warning(t(e && e.link ? 'toast_bg_link' : 'toast_bg_upload_fail')); }
            }
            saveMapState();
            made++;
        } catch (e) {
            console.warn('[RPG Map] time of day', part, e);
            toastr.error(t('tod_fail', { part: t('tod_' + part), err: describeAiError(e) }));
            break;
        }
    }
    if (made) {
        toastr.success(t('tod_done'));
        if (mapState.activeSubloc === sub) hooks.onApplyBg?.(sub);
    }
}
// keeps one made variant: IndexedDB (or its address), and the backgrounds folder when that is on

export async function storeVariant(img, sub, tag, oldRef) {
    let ref = null, file = null;
    if (img.b64) { const key = 'tod_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8); await idbSet(key, img.b64); ref = 'idb:' + key; }
    else if (img.url) ref = img.url;
    if (!ref) return null;
    if (oldRef && String(oldRef).startsWith('idb:')) idbDel(String(oldRef).slice(4));
    if (settings.images.saveToBgFolder) {
        try {
            const safe = String(sub.name || 'room').toLowerCase().replace(/[^a-z0-9а-яё]+/gi, '_').replace(/^_+|_+$/g, '').slice(0, 32) || 'room';
            file = await uploadBgToST(img.b64 || img.url, `rpg_${safe}_${tag}_${Math.random().toString(36).slice(2, 6)}.png`);
        } catch (e) { console.warn('[RPG Map] folder copy failed', e); toastr.warning(t(e && e.link ? 'toast_bg_link' : 'toast_bg_upload_fail')); }
    }
    return { ref, file };
}
/* Seasons in the daytime: made from the room's own picture, one request each, each kept the moment
   it is made. "full": a season's morning, evening or night — for one time of day across the four
   seasons ("all seasons for the night"), each from that season's picture if it has one. */

export async function makeSeasonImages(sub, onStep, only = null, redo = false) {
    const cfg = imagesUse();
    if (!cfg.enabled || !cfg.apiUrl || !cfg.model) { toastr.warning(t('toast_img_disabled')); return; }
    if (!sub || !sub.image) return;
    const myChat = getContext().chatId;
    const es = await editSource(sub, sub.image);
    const src = es.src;
    if (!src) { toastr.error(t(es.gone ? 'tod_gone' : 'tod_nosrc')); return; }
    const baseRef = sub.image;
    let made = 0;
    for (const season of (only || SEASONS)) {
        if (!redo && sub.seasonImages && sub.seasonImages[season]) continue;
        if (onStep) onStep(season);
        try {
            const img = await keepImage(await callImageEdit(src, seasonPrompt(season)));
            if (!ownsChat(myChat) || sub.image !== baseRef) return;
            const got = await storeVariant(img, sub, season, sub.seasonImages && sub.seasonImages[season]);
            if (!got) continue;
            sub.seasonImages = Object.assign({}, sub.seasonImages || {}, { [season]: got.ref });
            if (got.file) sub.seasonBgFiles = Object.assign({}, sub.seasonBgFiles || {}, { [season]: got.file });
            saveMapState();
            made++;
        } catch (e) {
            console.warn('[RPG Map] season', season, e);
            toastr.error(t('tod_fail', { part: t('sea_' + season), err: describeAiError(e) }));
            break;
        }
    }
    if (made) { toastr.success(t('sea_done')); if (mapState.activeSubloc === sub) hooks.onApplyBg?.(sub); }
}

export async function makeSeasonTimes(sub, part, onStep, only = null, redo = false) {
    const cfg = imagesUse();
    if (!cfg.enabled || !cfg.apiUrl || !cfg.model) { toastr.warning(t('toast_img_disabled')); return; }
    if (!sub || !sub.image || !TOD_PARTS.includes(part) || part === roomBasePart(sub)) return;
    const myChat = getContext().chatId;
    const baseRef = sub.image;
    let made = 0;
    for (const season of (only || SEASONS)) {
        if (!redo && sub.seasonTimes && sub.seasonTimes[season] && sub.seasonTimes[season][part]) continue;
        if (onStep) onStep(season);
        // from the season's own picture when it has one (its snow, its leaves), else from the room's picture
        const fromRef = (sub.seasonImages && sub.seasonImages[season]) || sub.image;
        const es = await editSource(sub, fromRef);
        const src = es.src;
        if (!src) { toastr.error(t(es.gone ? 'tod_gone' : 'tod_nosrc')); return; }
        try {
            const prompt = sub.seasonImages && sub.seasonImages[season] ? todPrompt(part) : seasonTimePrompt(season, part);
            const img = await keepImage(await callImageEdit(src, prompt));
            if (!ownsChat(myChat) || sub.image !== baseRef) return;
            const old = sub.seasonTimes && sub.seasonTimes[season] && sub.seasonTimes[season][part];
            const got = await storeVariant(img, sub, `${season}_${part}`, old);
            if (!got) continue;
            const st = Object.assign({}, sub.seasonTimes || {});
            st[season] = Object.assign({}, st[season] || {}, { [part]: got.ref });
            sub.seasonTimes = st;
            if (got.file) { const bf = Object.assign({}, sub.seasonBgFiles || {}); bf[`${season}_${part}`] = got.file; sub.seasonBgFiles = bf; }
            saveMapState();
            made++;
        } catch (e) {
            console.warn('[RPG Map] season time', season, part, e);
            toastr.error(t('tod_fail', { part: `${t('sea_' + season)} · ${t('tod_' + part)}`, err: describeAiError(e) }));
            break;
        }
    }
    if (made) { toastr.success(t('sea_done')); if (mapState.activeSubloc === sub) hooks.onApplyBg?.(sub); }
}
// the clock turned: the room on screen shows its picture for the new time (no request)

export function refreshTimeOfDayBg() {
    const sub = mapState && mapState.activeSubloc;
    if (sub && (sub.timeImages || sub.seasonImages || sub.seasonTimes) && settings.images.syncBackground) hooks.onApplyBg?.(sub);
}

// ============================================================
// BACKGROUND STYLE PRESETS
// One global {STYLE} line meant editing it by hand every time the story changed
// era. Now: a named list, a choice per chat, and optionally a default per
// character. Resolution order: this chat's choice → the character's default →
// the global field. The prompts stay in English because image models read it best.
// ============================================================

export function stylePresetById(id) { return id ? (settings.images.stylePresets || []).find(p => p.id === id) || null : null; }

// The character whose default applies. Group chats have no single owner, so they
// only ever use their own choice or the global line.

export function styleCharAvatar() {
    try {
        const ctx = getContext();
        if (isGroupChat() && selected_group) return null;
        return characters[ctx.characterId]?.avatar || null;
    } catch (e) { return null; }
}

export function activeStyleId() {
    if (mapState.imgStyleSet) return stylePresetById(mapState.imgStyleId) ? mapState.imgStyleId : '';
    const av = styleCharAvatar();
    const id = av ? settings.images.charStyle[av] : '';
    return stylePresetById(id) ? id : '';
}

export function effectiveImgStyle() {
    const p = stylePresetById(activeStyleId());
    return p ? p.style : (settings.images.style || '');
}

export function effectiveImgStyleName() {
    const p = stylePresetById(activeStyleId());
    return p ? p.name : t('style_global');
}


export function chooseChatStyle(id) {
    mapState.imgStyleSet = true;
    mapState.imgStyleId = stylePresetById(id) ? id : '';
    saveMapState();
    // a character that already has a default follows the new choice, so the tick
    // keeps meaning "this character's chats look like this one"
    const av = styleCharAvatar();
    if (av && Object.prototype.hasOwnProperty.call(settings.images.charStyle, av)) {
        settings.images.charStyle[av] = mapState.imgStyleId;
        saveSettings();
    }
    refreshStyleUI();
}


export function readCardForStyle() {
    const ctx = getContext();
    const pick = ch => ch ? [ch.name, ch.description, ch.scenario].filter(Boolean).join('\n') : '';
    let text = '';
    if (isGroupChat() && selected_group) {
        const g = (groups || []).find(gr => gr.id === selected_group);
        (g?.members || []).forEach(m => { text += pick(characters.find(c => c.avatar === m || c.name === m)) + '\n\n'; });
    } else {
        text = pick(characters[ctx.characterId]);
    }
    if (settings.scanLore && ctx.worldInfo) text += '\n' + JSON.stringify(ctx.worldInfo);
    return text.slice(0, 6000);
}


export async function suggestStyleFromCard() {
    const card = readCardForStyle();
    if (!card.trim()) { toastr.warning(t('style_auto_fail', { err: 'no character card' })); return; }
    const myChat = getContext().chatId;
    const btn = $('#rpg-style-auto');
    const prev = btn.html();
    btn.prop('disabled', true).html(`<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('style_auto_busy'))}`);
    try {
        const sys = `You choose the visual setting style for background art in a roleplay. Read the character card and decide the era, place, genre and mood of the world it lives in.
Output strictly JSON: { "name": "2-4 word name for the style", "style": "one line, 12-30 words, ENGLISH, comma-separated: era and place, architecture and materials, typical light sources, art style" }
The style describes environments only — no people, no character names, no franchise or artist names. If the card is set in the present day, say so; do not invent a historical era.`;
        const r = await callAIShaped(sys, `Character card:\n${card}`, x => (x && x.style && !isJunkText(x.style)) ? x : null, 'style');
        if (!r) throw new Error('empty answer');
        if (!ownsChat(myChat)) return;
        const preset = { id: 'st_' + Date.now().toString(36), name: String(r.name || primaryCharName()).trim().slice(0, 40), style: String(r.style).trim() };
        settings.images.stylePresets.push(preset);
        saveSettings();
        chooseChatStyle(preset.id);
        toastr.success(t('style_auto_done', { name: preset.name }));
    } catch (e) {
        toastr.error(t('style_auto_fail', { err: e?.message || e }));
    } finally {
        btn.prop('disabled', false).html(prev);
    }
}


export function styleSettingsHtml() {
    return `
                <label for="rpg-style-chat">${t('style_chat')}</label>
                <select id="rpg-style-chat" class="text_pole"></select>
                <label for="rpg-style-text">${t('style_text')}</label>
                <textarea id="rpg-style-text" class="text_pole" rows="3"></textarea>
                <label class="checkbox_label"><input type="checkbox" id="rpg-style-char"> <span>${t('style_char')}</span></label>
                <div class="rpg-btnrow">
                    <button type="button" class="menu_button" id="rpg-style-new"><i class="fa-solid fa-plus"></i> ${t('style_new')}</button>
                    <button type="button" class="menu_button" id="rpg-style-del"><i class="fa-solid fa-trash"></i> ${t('style_del')}</button>
                    <button type="button" class="menu_button" id="rpg-style-auto"><i class="fa-solid fa-wand-magic-sparkles"></i> ${t('style_auto')}</button>
                </div>`;
}


export function refreshStyleUI() {
    const sel = $('#rpg-style-chat');
    if (!sel.length) return;
    const cur = activeStyleId();
    const opts = [`<option value="">${escapeHtml(t('style_default_opt'))}</option>`]
        .concat((settings.images.stylePresets || []).map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`));
    sel.html(opts.join('')).val(cur);
    const p = stylePresetById(cur);
    $('#rpg-style-text').val(p ? p.style : '').prop('disabled', !p);
    $('#rpg-style-del').prop('disabled', !p);
    const av = styleCharAvatar();
    $('#rpg-style-char').prop('disabled', !av)
        .prop('checked', !!av && Object.prototype.hasOwnProperty.call(settings.images.charStyle, av));
    $('#rpg-room-style-name').text(t('style_in_use', { name: effectiveImgStyleName() }));
}


export function bindStyleUI() {
    $('#rpg-style-chat').on('change', function () { chooseChatStyle(String($(this).val() || '')); });
    $('#rpg-style-text').on('change', function () {
        const p = stylePresetById(activeStyleId());
        if (!p) return;
        p.style = String($(this).val() || '').trim();
        saveSettings();
    });
    $('#rpg-style-char').on('change', function () {
        const av = styleCharAvatar();
        if (!av) return;
        if (this.checked) settings.images.charStyle[av] = activeStyleId();
        else delete settings.images.charStyle[av];
        saveSettings();
        refreshStyleUI();
    });
    $('#rpg-style-new').on('click', () => {
        const name = (window.prompt(t('style_new_name'), '') || '').trim();
        if (!name) return;
        const preset = { id: 'st_' + Date.now().toString(36), name: name.slice(0, 40), style: effectiveImgStyle() };
        settings.images.stylePresets.push(preset);
        saveSettings();
        chooseChatStyle(preset.id);
        $('#rpg-style-text').trigger('focus');
    });
    $('#rpg-style-del').on('click', () => {
        const p = stylePresetById(activeStyleId());
        if (!p || !window.confirm(t('style_del_confirm', { name: p.name }))) return;
        settings.images.stylePresets = settings.images.stylePresets.filter(x => x.id !== p.id);
        // characters pointing at it fall back to the global line; chats do the same on read
        for (const av of Object.keys(settings.images.charStyle)) if (settings.images.charStyle[av] === p.id) delete settings.images.charStyle[av];
        saveSettings();
        chooseChatStyle('');
    });
    $('#rpg-style-auto').on('click', suggestStyleFromCard);
    refreshStyleUI();
}

// Two-step: (1) condense name+desc into a short English scene phrase → {ROOM};
// (2) assemble the user's template and call the image model.

export async function generateRoomImage(sub, blockName, locName, timeVal, weatherVal) {
    const cfg = imagesUse();
    if (!cfg.enabled || !cfg.apiUrl || !cfg.model) { toastr.warning(t('toast_img_disabled')); return; }
    const myChat = getContext().chatId;

    toastr.info(t('toast_img_generating'));
    try {
        // step 1 — scene phrase, ALWAYS in English (image models prefer it)
        let scene = sub.name;
        try {
            const r = await callAI(
                `You convert an RPG room into a concise ENGLISH scene phrase for an image generator.
Output strictly JSON: { "scene": "..." } — a short English phrase (4-12 words) describing ONLY the empty environment (no people, no characters), capturing the key visual features.`,
                `Room name: ${sub.name}\nDescription: ${sub.desc || ''}`
            );
            // Without this check a junk answer went straight into the image prompt:
            // "detailed digital painting of -1", which is exactly the sort of picture
            // that has nothing to do with the room.
            if (r && r.scene && !isJunkText(r.scene)) scene = String(r.scene).trim();
            else if (r) console.warn('[RPG Map] scene phrase rejected, using the room name:', JSON.stringify(r));
        } catch (e) { /* fall back to the raw name */ }

        // step 2 — build the prompt from the editable template
        const prompt = String(cfg.template || '')
            .split('{ROOM}').join(scene)
            .split('{STYLE}').join(effectiveImgStyle())
            .split('{TIME}').join(timeVal || cfg.timeOfDay || '')
            .split('{WEATHER}').join(weatherVal || cfg.weather || '')
            .split('{SIZE}').join(cfg.size || '1024x576');

        const img = await keepImage(await callImageAI(prompt));
        if (!ownsChat(myChat)) return;   // chat changed during the request

        // the times of day were made from the old picture: they go with it
        dropTimeImages(sub);
        // store lightly — never base64 inside mapState
        if (img.url) {
            if (sub.imageKey) { idbDel(sub.imageKey); sub.imageKey = null; }
            sub.image = img.url;
        } else if (img.b64) {
            const key = 'img_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
            await idbSet(key, img.b64);
            if (sub.imageKey) idbDel(sub.imageKey);
            sub.imageKey = key;
            sub.image = 'idb:' + key;
        }
        sub.imgTime = timeVal || cfg.timeOfDay;
        sub.imgWeather = weatherVal || cfg.weather;

        // (experimental) also drop it into ST's backgrounds folder so it can be
        // used as a native background via /bg
        if (cfg.saveToBgFolder) {
            try {
                let dataUrl = img.b64 || img.url;
                if (dataUrl) {
                    // meaningful, varied name from the AI scene phrase (fallback to room name)
                    const basis = (scene && scene !== sub.name) ? scene : sub.name;
                    let safe = String(basis).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'room';
                    const fname = `rpg_${safe}_${Math.random().toString(36).slice(2, 6)}.png`;
                    const returned = await uploadBgToST(dataUrl, fname);
                    sub.bgFile = returned;
                    toastr.success(t('toast_bg_uploaded'));
                }
            } catch (e) { console.warn('bg folder save failed:', e); toastr.warning(t(e && e.link ? 'toast_bg_link' : 'toast_bg_upload_fail')); }
        }

        saveMapState();
        hooks.onSelectSubloc?.(sub, mapState.activeMapIndex, locName, blockName);
        toastr.success(t('toast_img_done'));
    } catch (e) { console.error('Image gen error:', e); toastr.error(t('toast_img_fail') + ' — ' + describeAiError(e)); }
}


export function removeRoomImage(sub, blockIndex, locName, blockName) {
    dropTimeImages(sub);
    if (sub.imageKey) idbDel(sub.imageKey);
    sub.image = null;
    sub.imageKey = null;
    saveMapState();
    hooks.onSelectSubloc?.(sub, blockIndex, locName, blockName);
}

// Let the user pick ANY local image file as the room's picture. Stored in
// IndexedDB (never inside mapState) so saves stay small; used both as the note
// photo and as the travel background.

export function chooseRoomImageFile(sub, blockIndex, locName, blockName) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (ev) => {
            try {
                const dataUrl = ev.target.result;
                const key = 'img_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
                await idbSet(key, dataUrl);
                if (sub.imageKey) idbDel(sub.imageKey);
                dropTimeImages(sub);
                sub.imageKey = key;
                sub.image = 'idb:' + key;
                delete sub.imgTime;           // a picked file is taken as daytime
                saveMapState();
                hooks.onSelectSubloc?.(sub, blockIndex, locName, blockName);
                if (mapState.activeSubloc && mapState.activeSubloc.name === sub.name) hooks.onApplyBg?.(sub);
                toastr.success(t('toast_img_done'));
            } catch (err) { console.error('Pick image error:', err); toastr.error(t('toast_img_fail')); }
        };
        reader.readAsDataURL(file);
    };
    input.click();
}

// A picture of your own for one time of day or one season of a room: kept in IndexedDB like a
// generated one, in the same place (sub.timeImages / sub.seasonImages), so it is shown and removed the same way.

export function chooseVariantFile(sub, kind, key, done) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/gif';
    input.onchange = (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file || !/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) return;
        const reader = new FileReader();
        reader.onload = async (ev) => {
            try {
                const dataUrl = String(ev.target.result || '');
                if (!/^data:image\/(png|jpeg|webp|gif);/i.test(dataUrl)) return;
                const id = (kind === 'season' ? 'sea_' : 'tod_') + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
                await idbSet(id, dataUrl);
                const field = kind === 'season' ? 'seasonImages' : 'timeImages';
                const old = sub[field] && sub[field][key];
                if (old && String(old).startsWith('idb:')) idbDel(String(old).slice(4));
                sub[field] = Object.assign({}, sub[field] || {}, { [key]: 'idb:' + id });
                saveMapState();
                toastr.success(t('toast_img_done'));
            } catch (err) { console.error('[RPG Map] own picture', err); toastr.error(t('toast_img_fail')); }
            if (done) done();
        };
        reader.readAsDataURL(file);
    };
    input.click();
}

// Resolve a stored image reference to a usable <img> src (URL or IndexedDB).

export function applyRoomImageSrc(sub) {
    const imgEl = document.getElementById('rpg-room-photo-img');
    if (!imgEl || !sub.image) return;
    // only a picture or a web address: a map file could carry anything here (a javascript: link)
    const setSrc = (src) => { if (src && /^(https?:|data:image\/|blob:)/i.test(String(src))) { imgEl.src = src; imgEl.onclick = () => window.open(src, '_blank', 'noopener'); } };
    const ref = roomImageRef(sub);     // the room at this time of day, if it has one
    if (String(ref).startsWith('idb:')) {
        idbGet(String(ref).slice(4)).then(setSrc).catch(() => {});
    } else {
        setSrc(ref);
    }
}

/* (1.10.18) one time of day or one season deleted on its own (before: only all of them at once).
   A season takes with it the times of day that were made from it. */

export function dropOneVariant(sub, kind, key) {
    const del = ref => { if (ref && String(ref).startsWith('idb:')) idbDel(String(ref).slice(4)); };
    if (kind === 'season') {
        del(sub.seasonImages && sub.seasonImages[key]);
        if (sub.seasonImages) { delete sub.seasonImages[key]; if (!Object.keys(sub.seasonImages).length) delete sub.seasonImages; }
        if (sub.seasonBgFiles) { delete sub.seasonBgFiles[key]; if (!Object.keys(sub.seasonBgFiles).length) delete sub.seasonBgFiles; }
        if (sub.seasonTimes && sub.seasonTimes[key]) { Object.values(sub.seasonTimes[key]).forEach(del); delete sub.seasonTimes[key]; if (!Object.keys(sub.seasonTimes).length) delete sub.seasonTimes; }
        if (mapState.seasonPin === key) mapState.seasonPin = '';
    } else {
        del(sub.timeImages && sub.timeImages[key]);
        if (sub.timeImages) { delete sub.timeImages[key]; if (!Object.keys(sub.timeImages).length) delete sub.timeImages; }
        if (sub.timeBgFiles) { delete sub.timeBgFiles[key]; if (!Object.keys(sub.timeBgFiles).length) delete sub.timeBgFiles; }
        if (mapState.todPin === key) mapState.todPin = '';
    }
    saveMapState();
}
// the small pictures on the strips: from the store or the address, only real pictures

export function loadTileThumbs(root) {
    root.querySelectorAll('.rpg-tile-pic[data-ref]').forEach(async el => {
        const ref = el.getAttribute('data-ref');
        if (!ref) return;
        let src = null;
        try { src = String(ref).startsWith('idb:') ? await idbGet(String(ref).slice(4)) : ref; } catch (e) { src = null; }
        if (!src || !/^(data:image\/(png|jpe?g|webp|gif);|https?:\/\/)/i.test(String(src)) || !el.isConnected) return;
        el.style.backgroundImage = `url("${String(src).replace(/["\\\n\r]/g, '')}")`;
        el.classList.add('on');
    });
}

export function closeTileMenu() {
    document.querySelectorAll('.rpg-tile-menu').forEach(m => m.remove());
    document.removeEventListener('pointerdown', tileMenuOutside, true);
    document.removeEventListener('keydown', tileMenuKey, true);
}

export function tileMenuOutside(e) { if (!e.target.closest('.rpg-tile-menu, .rpg-tile-more')) closeTileMenu(); }

export function tileMenuKey(e) {
    const m = document.querySelector('.rpg-tile-menu');
    if (!m) return;
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); const back = m.parentElement && m.parentElement.querySelector('.rpg-tile-more'); closeTileMenu(); if (back) back.focus(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const items = [...m.querySelectorAll('[role="menuitem"]')]; const i = items.indexOf(document.activeElement);
        const n = items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]; if (n) n.focus();
    }
}

export function openTileMenu(btn, sub, blockIndex, locName, blockName) {
    const wasOpen = btn.parentElement.querySelector('.rpg-tile-menu');
    closeTileMenu();
    if (wasOpen) return;
    const imgOn = settings.images.enabled;
    const part = btn.getAttribute('data-part'), season = btn.getAttribute('data-season');
    const isSea = SEASONS.includes(season);
    if (!isSea && !TOD_PARTS.includes(part)) return;
    const key = isSea ? season : part;
    const base = !isSea && part === roomBasePart(sub);
    const has = isSea ? !!(sub.seasonImages && sub.seasonImages[season]) : (base || !!(sub.timeImages && sub.timeImages[part]));
    const pinned = isSea ? mapState.seasonPin === season : mapState.todPin === part;
    const name = t((isSea ? 'sea_' : 'tod_') + key);
    const items = [];
    if (has) items.push(pinned ? ['follow', 'fa-rotate-left', t('m_follow')] : ['show', 'fa-eye', t('m_show')]);
    if (base) {
        const from = imgOn ? baseRedoFrom(sub) : '';
        if (from) items.push(['base', 'fa-rotate', t('tod_base_redo', { part: name, from: t('tod_' + from) }), from]);
        items.push(['roomfile', 'fa-folder-open', t('m_room_file')]);
    } else {
        if (imgOn) items.push(has ? ['redo', 'fa-rotate', t('m_redo')] : ['make', 'fa-wand-magic-sparkles', t('m_make')]);
        items.push(['file', 'fa-folder-open', t('m_file')]);
        if (has) items.push(['del', 'fa-trash', t('m_del'), '', 'danger']);
    }
    const menu = document.createElement('div');
    menu.className = 'rpg-tile-menu';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', name);
    menu.innerHTML = items.map(([act, icon, label, from, cls]) => `<button type="button" role="menuitem" class="rpg-tile-mi${cls ? ' ' + cls : ''}" data-act="${act}"${from ? ` data-from="${from}"` : ''}><i class="fa-solid ${icon}" aria-hidden="true"></i> ${escapeHtml(label)}</button>`).join('');
    btn.parentElement.appendChild(menu);
    // keep it inside the card
    const card = btn.closest('.rpg-info-scroll') || btn.closest('#rpg-map-info-content');
    if (card) { const r = menu.getBoundingClientRect(), c = card.getBoundingClientRect(); if (r.right > c.right - 4) menu.classList.add('to-left'); }
    const again = () => { if (ownsChat(getContext().chatId)) { hooks.onSelectSubloc?.(sub, blockIndex, locName, blockName); if (mapState.activeSubloc === sub) hooks.onApplyBg?.(sub); } };
    menu.addEventListener('click', async e => {
        const it = e.target.closest('[data-act]');
        if (!it) return;
        e.stopPropagation();
        const act = it.dataset.act;
        closeTileMenu();
        const tileEl = btn.closest('.rpg-tile');
        const busy = () => tileEl && tileEl.classList.add('busy');
        if (act === 'show') { if (isSea) mapState.seasonPin = season; else mapState.todPin = part; saveMapState(); again(); }
        else if (act === 'follow') { if (isSea) mapState.seasonPin = ''; else mapState.todPin = ''; saveMapState(); again(); }
        else if (act === 'base') { busy(); try { await remakeBaseImage(sub, it.dataset.from); } finally { again(); } }
        else if (act === 'roomfile') chooseRoomImageFile(sub, blockIndex, locName, blockName);
        else if (act === 'file') chooseVariantFile(sub, isSea ? 'season' : 'time', key, again);
        else if (act === 'make' || act === 'redo') { busy(); try { if (isSea) await makeSeasonImages(sub, null, [season], act === 'redo'); else await makeTimeImages(sub, null, [part], act === 'redo'); } finally { again(); } }
        else if (act === 'del') { dropOneVariant(sub, isSea ? 'season' : 'time', key); toastr.info(t('m_deleted', { name })); again(); }
    });
    setTimeout(() => { document.addEventListener('pointerdown', tileMenuOutside, true); document.addEventListener('keydown', tileMenuKey, true); }, 0);
    const first = menu.querySelector('[role="menuitem"]'); if (first) first.focus({ preventScroll: true });
}


export function buildImageControls(sub) {
    const imgOn = settings.images.enabled;
    const bgOn = settings.images.syncBackground;
    if (!imgOn && !bgOn) return '';

    let inner = '';
    if (imgOn) {
        const cur = { time: sub.imgTime || settings.images.timeOfDay, weather: sub.imgWeather || settings.images.weather };
        const lang = settings.language === 'ru' ? 'ru' : 'en';
        const opts = (list, labels, selected, empty) => {
            const all = list.includes(selected) ? list : [selected, ...list];
            return all.map(v => {
                const i = list.indexOf(v);
                const label = !v ? empty : (i >= 0 && labels[lang][i]) ? labels[lang][i] : v;
                return `<option value="${escapeHtml(v || '')}" title="${escapeHtml(v || '')}" ${v === selected ? 'selected' : ''}>${escapeHtml(label)}</option>`;
            }).join('');
        };
        inner += `
            <div class="rpg-img-tw">
                <select id="rpg-room-img-time" class="rpg-room-prompt" title="${t('img_time')}" aria-label="${escapeHtml(t('img_time'))}">${opts(IMG_TIME_PRESETS, IMG_TIME_LABELS, cur.time, t('img_time'))}</select>
                <select id="rpg-room-img-weather" class="rpg-room-prompt" title="${t('img_weather')}" aria-label="${escapeHtml(t('img_weather'))}">${opts(IMG_WEATHER_PRESETS, IMG_WEATHER_LABELS, cur.weather, t('img_weather'))}</select>
            </div>`;
    }
    /* (1.10.18) one quiet row for the picture itself: draw, from a file, remove */
    inner += `<div class="rpg-quiet-row">`
        + (imgOn ? `<button class="rpg-quiet-btn" id="rpg-gen-image"><i class="fa-solid fa-image"></i> ${sub.image ? t('btn_regen_image') : t('btn_gen_image')}</button>` : '')
        + `<button class="rpg-quiet-btn" id="rpg-pick-image"><i class="fa-solid fa-folder-open"></i> ${t('btn_pick_image')}</button>`
        + (sub.image ? `<button class="rpg-quiet-btn danger" id="rpg-remove-image"><i class="fa-solid fa-trash"></i> ${t('btn_remove_image')}</button>` : '')
        + `</div>`;
    if (imgOn) inner += `<div class="rpg-room-style-name" id="rpg-room-style-name">${escapeHtml(t('style_in_use', { name: effectiveImgStyleName() }))}</div>`;
    /* (1.10.18) THE STRIPS: the times of day (and the seasons) as small pictures. A click shows one (again:
       back to the Scene Card); a missing one is made. «⋯» on each: show, make again, your own file, delete
       only this one — and for the room's own picture, draw it again from another time. */
    const tile = (o) => `<span class="rpg-tod-item rpg-tile${o.has ? ' has' : ''}${o.now ? ' now' : ''}${o.pin ? ' pinned' : ''}">`
        + `<button type="button" class="rpg-tod-chip rpg-tile-btn${o.sea ? ' rpg-sea-chip' : ''}${o.has ? ' has' : ''}${o.now ? ' now' : ''}${o.pin ? ' pinned' : ''}" ${o.attr} title="${escapeHtml(o.tip)}" aria-label="${escapeHtml(o.label + ' — ' + o.tip)}">`
        + `<span class="rpg-tile-pic" data-ref="${o.has ? escapeHtml(o.ref || '') : ''}">${o.has ? '' : '<i class="fa-solid fa-plus" aria-hidden="true"></i>'}</span>`
        + `<span class="rpg-tile-lab">${o.pin ? '<i class="fa-solid fa-thumbtack rpg-tod-pinico" aria-hidden="true"></i> ' : ''}${escapeHtml(o.label)}${o.base ? ' ★' : ''}</span></button>`
        + `<button type="button" class="rpg-tile-more" ${o.attr} title="${escapeHtml(t('tile_more', { name: o.label }))}" aria-label="${escapeHtml(t('tile_more', { name: o.label }))}" aria-haspopup="menu"><i class="fa-solid fa-ellipsis" aria-hidden="true"></i></button></span>`;
    if (sub.image) {
        const basePart = roomBasePart(sub);
        const now = roomPartNow();
        const pin = TOD_PARTS.includes(mapState.todPin) ? mapState.todPin : '';
        const tiles = TOD_PARTS.map(p => {
            const has = p === basePart || !!(sub.timeImages && sub.timeImages[p]);
            const tip = !has ? (imgOn ? t('tod_make_one') : t('tod_own_one')) : p === pin ? t('tod_pinned') : t('tod_pin');
            return tile({ has, now: p === now, pin: p === pin, base: p === basePart, label: t('tod_' + p), tip, attr: `data-part="${p}"`, ref: p === basePart ? sub.image : (sub.timeImages && sub.timeImages[p]) });
        }).join('');
        const missing = TOD_PARTS.some(p => p !== basePart && !(sub.timeImages && sub.timeImages[p]));
        const acts = (missing && imgOn ? `<button type="button" class="rpg-strip-act" id="rpg-tod-make"><i class="fa-solid fa-wand-magic-sparkles"></i> ${t('strip_make_missing')}</button>` : '')
            + (sub.timeImages && Object.keys(sub.timeImages).length ? `<button type="button" class="rpg-strip-act danger" id="rpg-tod-remove" title="${escapeHtml(t('tod_remove'))}"><i class="fa-solid fa-xmark"></i> ${t('strip_remove_all')}</button>` : '');
        inner += `<div class="rpg-strip"><div class="rpg-strip-head"><span class="rpg-strip-name">${t('strip_tod')}</span><span class="rpg-strip-acts">${acts}</span></div><div class="rpg-tod-row rpg-strip-row">${tiles}</div></div>`;
        // seasons: a second strip, only when switched on in the settings
        const mode = seasonMode();
        if (mode !== 'off') {
            const sNow = roomSeasonNow();
            const sPin = SEASONS.includes(mapState.seasonPin) ? mapState.seasonPin : '';
            const sTiles = SEASONS.map(x => {
                const has = !!(sub.seasonImages && sub.seasonImages[x]);
                const tip = !has ? (imgOn ? t('tod_make_one') : t('tod_own_one')) : x === sPin ? t('tod_pinned') : t('tod_pin');
                return tile({ sea: true, has, now: x === sNow, pin: x === sPin, label: t('sea_' + x), tip, attr: `data-season="${x}"`, ref: sub.seasonImages && sub.seasonImages[x] });
            }).join('');
            let sActs = '';
            if (imgOn && SEASONS.some(x => !(sub.seasonImages && sub.seasonImages[x]))) sActs += `<button type="button" class="rpg-strip-act" id="rpg-sea-make" title="${escapeHtml(t('sea_btn'))}"><i class="fa-solid fa-wand-magic-sparkles"></i> ${t('strip_make_missing')}</button>`;
            // the full cycle: every season for the time of day now shown (morning, evening or night)
            if (imgOn && mode === 'full' && now && now !== basePart) {
                const done = SEASONS.filter(x => sub.seasonTimes && sub.seasonTimes[x] && sub.seasonTimes[x][now]).length;
                if (done < SEASONS.length) sActs += `<button type="button" class="rpg-strip-act" id="rpg-sea-time-make" data-part="${now}"><i class="fa-solid fa-circle-half-stroke"></i> ${escapeHtml(t('sea_all_for', { part: t('tod_' + now) }))} (${done}/${SEASONS.length})</button>`;
            }
            if (sub.seasonImages || sub.seasonTimes) sActs += `<button type="button" class="rpg-strip-act danger" id="rpg-sea-remove" title="${escapeHtml(t('sea_remove'))}"><i class="fa-solid fa-xmark"></i> ${t('strip_remove_all')}</button>`;
            inner += `<div class="rpg-strip rpg-sea-strip"><div class="rpg-strip-head"><span class="rpg-strip-name">${t('strip_sea')}</span><span class="rpg-strip-acts">${sActs}</span></div><div class="rpg-tod-row rpg-sea-row rpg-strip-row">${sTiles}</div></div>`;
        }
    }
    return `<div class="rpg-img-controls">${inner}</div>`;
}

// === CHAT BACKGROUND SYNC =================================================
// When enabled, entering a room changes the SillyTavern chat background:
//   - a room with a picture (sub.image)       → our own overlay layer
//   - a room with a folder background (bgFile) → native /bg command
//   - a room with neither                      → overlay cleared (normal bg)

export async function uploadBgToST(dataUrl, filename) {
    let blob;
    try { const r = await fetch(dataUrl); if (!r.ok) throw new Error(String(r.status)); blob = await r.blob(); }
    catch (e) { if (/^https?:/i.test(String(dataUrl))) { const err = new Error('link'); err.link = true; throw err; } throw e; }
    const fd = new FormData();
    fd.append('avatar', blob, filename);   // ST's background upload uses the generic file field
    const ctx = getContext();
    const headers = (ctx && typeof ctx.getRequestHeaders === 'function') ? ctx.getRequestHeaders() : {};
    delete headers['Content-Type'];        // let the browser set the multipart boundary
    const resp = await fetch('/api/backgrounds/upload', { method: 'POST', headers, body: fd });
    if (!resp.ok) throw new Error('bg upload ' + resp.status);
    const data = await resp.json().catch(() => ({}));
    return data.fileName || data.name || filename;
}

// === INVENTORY INTEGRATION (extension: tavern_rpg_engine) ===
// Preferred path: the official window.RPG.inventory bridge — it syncs the chat,
// writes the in-chat checkpoint AND refreshes the backpack UI. The direct
// extension_settings access is kept only as a fallback for older engine builds
// (it updates settings but leaves an open backpack window stale).
