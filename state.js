import { extension_settings, getContext } from '../../../extensions.js';
import { characters, saveChatDebounced, saveSettingsDebounced } from '../../../../script.js';
import { groups, selected_group } from '../../../group-chats.js';
import { cloneState, isJunkText } from './utils.js';

export const hooks = {
    t: null,
    hasApiKey: null,
    onApplyBg: null,
    onGenerateMap: null,
    onUpdateInjection: null,
    onUpdateSoloBar: null,
    onRenderMapTree: null,
    onSelectSubloc: null,
    onApplyAftermath: null,
    onRefreshWorld: null,
    onRenderWhereView: null,
    onPickTrialRooms: null,
    onUpdateTrialInjection: null,
    onSceneAway: null,
    onMountSettings: null,
};

export function setMapChatId(v) { mapChatId = v; }

export const MODULE_NAME = 'rpg_map_engine';

export const PROMPT_KEY = 'rpg_map_injection';

export const SOLO_KEY = 'rpg_map_solo';   // the explore rule, kept apart so it can sit near the end of the chat

/* ============================================================
   LOCALIZATION (RU / EN)
   All user-facing strings live here. The rest of the code never
   hard-codes visible text, so switching `settings.language`
   fully re-skins the interface. AI output language also follows.
   ============================================================ */

export const defaultSettings = {
    enabled: false,
    language: 'en',
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKey: '',
    model: 'google/gemma-4-31b-it',
    temperature: 0.8,
    injectDepth: 1,
    inChat: false,          // off: the map context goes to the top of the prompt, as always; on: into the chat at the map depth (a local model then re-reads only the end)
    scanCard: true,
    scanLore: false,
    eventChance: 0.25, // chance of a hidden random event when entering a location
    // (1.10.7) how much the AI builds at once: regions, places in a region, rooms in a place
    genBlocks: 2, genLocs: 2, genRooms: 2,
    sceneSync: 'ask',  // follow RPG Scene Card's location: 'ask' | 'auto' | 'off'
    images: {
        enabled: false,
        mode: 'auto',      // 'auto' | 'openai' | 'openrouter'
        apiUrl: '',        // OpenAI-images-compatible base, or OpenRouter base
        apiKey: '',
        model: '',
        size: '1280x720',  // 16:9; a 1024-wide picture stretched over a whole screen looks soft
        style: 'modern anime setting, clean semi-realistic detail, neon and natural light',
        timeOfDay: 'night with moonlight and candlelight, dark atmosphere',
        weather: 'clear weather',
        frame: 'worn',     // 'plain' | 'worn'
        syncBackground: false,   // change chat background when entering a room
        saveToBgFolder: false,   // (experimental) upload generated images to ST backgrounds/
        /* Named setting styles. The field above stays the global default; a chat (or
           every chat with one character) can point at one of these instead, so a
           Victorian mystery and a cyberpunk run stop sharing one hand-edited line. */
        stylePresets: null,      // [{ id, name, style }] — seeded on first load
        charStyle: {},           // character avatar -> preset id ('' = the global field)
        template: 'Generate a background scene: an empty location with no characters and no people. Anime visual novel background, detailed digital painting of {ROOM}. Setting style: {STYLE}. Time of day: {TIME}. Weather: {WEATHER}. Wide establishing shot, 16:9 aspect ratio (about {SIZE}), no people, no characters, empty scene, highly detailed environment, atmospheric depth, soft volumetric cinematic lighting.'
    },
    mapStates: {},
    mapStamps: {},  // chatId -> last-used timestamp, lets stale map states be pruned
    // These two belong to the extension, not to a single chat's map. They were added
    // by matching on "isEditMode: false", which exists in freshMapState() as well —
    // and that is where they landed, so settings.ambience was undefined everywhere
    // and every map state carried a copy of them instead.
    strictJson: true,
    // exploring alone (1.7.0): where the Game Master rule sits, its words, and who offers the choices
    descPrompt: '',          // your own prompt for room descriptions ('' = the standard one)
    descStyleChar: {},       // character avatar -> room description style (default/otome/cozy/dark/fairy/modern)
    autoBuild: false,        // on: a new chat builds its map by itself; off: the start card waits for a choice
    explore: { depth: 1, rule: '', choicesFrom: 'model2', scan: 6, count: 4, model: '', prompt: '' },
    scene: { style: 'fade', title: false, life: true },
    // (1.12.0) trials in rooms: on/off, picking rooms when a map is made, where the line sits, how often a step is checked
    trials: { enabled: true, onCreate: false, scanCard: true, scanLore: true, maxPick: 2, depth: 1, checkEvery: 1, longAfter: 8, steps: 4, bosses: 4, autoCombat: true, model: '', buildPrompt: '', judgePrompt: '', pickPrompt: '', rule: '' },
    overhear: { auto: false, every: 10, scan: 30, model: '', muffle: true, lines: 6, inject: false, depth: 4, keep: 3, injectLetters: false, letterDepth: 4, letterKeep: 2, preset: 'own', presetChosen: false, wherePrompt: '', doorPrompt: '', letterPrompt: '', compress: true, compressOver: 400, sceneTime: false, announce: true, sceneCast: true, onClock: true, voices: true, aftermath: true, chronicle: true, digest: true, visits: false, bonds: true, toDiary: false, faces: true, injectWhere: false, whereDepth: 6, afterPrompt: '', chroniclePrompt: '', routinePrompt: '', briefPrompt: '', briefs: {} },
    ambience: { enabled: false, volume: 40, room: true, padAlt: false, music: true, musicVol: 55, prompt: '', sceneLines: 1, library: [] }
};


export const settings = {};

// Escape user/AI-provided names before inserting them into HTML. Names come
// from the AI and from prompt() — a quote or "<" in a room name used to break
// the markup (and was an injection vector via steered AI output).

export let mapChatId = null;   // the chat mapState in memory actually belongs to

export function ownsChat(id) { return !!(id && mapChatId === id && getContext().chatId === id); }


export function freshMapState() {
    return {
        maps: [{ name: "Main", blocks: [] }],
        activeMapIndex: 0,
        activeBlockIndex: 0,
        activeSubloc: null,
        isSolo: false,
        soloHistoryCount: 0,
        mapGenerated: false,
        isEditMode: false,
        imgStyleSet: false,   // true once this chat picked its own background style
        imgStyleId: ''        // '' = the global style field, otherwise a preset id
    };
}

export let mapState = freshMapState();


export function loadSettings() {
    if (!extension_settings[MODULE_NAME]) extension_settings[MODULE_NAME] = {};
    Object.keys(settings).forEach(k => delete settings[k]);
    Object.assign(settings, defaultSettings, extension_settings[MODULE_NAME]);
    if (!settings.mapStates) settings.mapStates = {};
    if (!settings.mapStamps) settings.mapStamps = {};
    // deep-merge the nested images object so a saved config keeps future defaults
    settings.images = Object.assign({}, defaultSettings.images, extension_settings[MODULE_NAME].images || {});
    normalizeStylePresets();
    if (!['ask', 'auto', 'off'].includes(settings.sceneSync)) settings.sceneSync = 'ask';
    // Same for ambience, and for the same reason: Object.assign above is shallow, so a
    // config saved before music existed replaces the whole object and every key added
    // since — music, musicVol, prompt, sceneLines, library — simply vanishes.
    settings.ambience = Object.assign({}, defaultSettings.ambience, extension_settings[MODULE_NAME].ambience || {});
    settings.explore = Object.assign({}, defaultSettings.explore, extension_settings[MODULE_NAME].explore || {});
    if (!['model2', 'main', 'off'].includes(settings.explore.choicesFrom)) settings.explore.choicesFrom = 'model2';
    settings.scene = Object.assign({}, defaultSettings.scene, extension_settings[MODULE_NAME].scene || {});
    settings.trials = Object.assign({}, defaultSettings.trials, extension_settings[MODULE_NAME].trials || {});
    for (const [k, lo, hi, d] of [['maxPick', 1, 6, 2], ['depth', 0, 50, 1], ['checkEvery', 1, 5, 1], ['longAfter', 2, 50, 8], ['steps', 3, 6, 4], ['bosses', 1, 5, 4]]) {
        const v = Number(settings.trials[k]);
        settings.trials[k] = Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d;
    }
    ['enabled', 'onCreate', 'autoCombat', 'scanCard', 'scanLore'].forEach(k => { if (typeof settings.trials[k] !== 'boolean') settings.trials[k] = !!defaultSettings.trials[k]; });
    ['model', 'buildPrompt', 'judgePrompt', 'pickPrompt', 'rule'].forEach(k => { if (typeof settings.trials[k] !== 'string') settings.trials[k] = ''; });
    if (!['fade', 'dark', 'drift'].includes(settings.scene.style)) settings.scene.style = 'fade';
    settings.scene.title = settings.scene.title === true;
    const ohSaved = extension_settings[MODULE_NAME].overhear || {};
    settings.overhear = Object.assign({}, defaultSettings.overhear, ohSaved);
    // texts edited before the templates existed are kept, as your own
    if (!ohSaved.preset && (String(ohSaved.doorPrompt || '').trim() || String(ohSaved.letterPrompt || '').trim())) settings.overhear.preset = 'custom';
    // "the character's own life" became the default: a template nobody chose by hand follows it
    if (settings.overhear.preset === 'main' && !ohSaved.presetChosen) settings.overhear.preset = 'own';
    if (!['main', 'own', 'custom'].includes(settings.overhear.preset)) settings.overhear.preset = 'own';
    if (!settings.overhear.briefs || typeof settings.overhear.briefs !== 'object') settings.overhear.briefs = {};
    // letters had no switch of their own: whoever had the shared one on keeps them in
    if (ohSaved.injectLetters === undefined && ohSaved.inject === true) settings.overhear.injectLetters = true;
    for (const [k, lo, hi, d] of [['whereDepth', 0, 50, 6], ['every', 2, 100, 10], ['scan', 4, 80, 30], ['lines', 2, 12, 6], ['depth', 0, 50, 4], ['keep', 1, 10, 3], ['letterDepth', 0, 50, 4], ['letterKeep', 1, 10, 2], ['compressOver', 100, 4000, 400]]) {
        const v = Number(settings.overhear[k]);
        settings.overhear[k] = Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d;
    }
    for (const [k, lo, hi, d] of [['depth', 0, 50, 1], ['scan', 1, 30, 6], ['count', 2, 6, 4]]) {
        const v = Number(settings.explore[k]);
        settings.explore[k] = Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d;
    }
    // heal NaN/garbage saved from empty number inputs by older builds
    if (!Number.isFinite(settings.injectDepth)) settings.injectDepth = defaultSettings.injectDepth;
    if (!Number.isFinite(settings.eventChance)) settings.eventChance = defaultSettings.eventChance;
    for (const [k, max] of [['genBlocks', 8], ['genLocs', 8], ['genRooms', 10]]) {
        const v = parseInt(settings[k], 10);
        settings[k] = Number.isFinite(v) ? Math.min(max, Math.max(1, v)) : defaultSettings[k];
    }
}
// how many of each the AI is asked for (1.10.7 — they were a fixed 2 × 2 × 2)

export function genCounts() {
    const n = (k, max) => { const v = parseInt(settings[k], 10); return Number.isFinite(v) ? Math.min(max, Math.max(1, v)) : 2; };
    return { blocks: n('genBlocks', 8), locs: n('genLocs', 8), rooms: n('genRooms', 10) };
}

// Per-chat map states used to live in settings forever, bloating settings.json.
// States untouched for STATE_TTL days are dropped; they remain recoverable from
// the rpg_map_checkpoint backup written into the chat itself.

export const STATE_TTL_MS = 60 * 24 * 60 * 60 * 1000; // 60 days

export function pruneOldStates() {
    const now = Date.now();
    let changed = false;
    for (const id of Object.keys(settings.mapStates)) {
        if (!settings.mapStamps[id]) { settings.mapStamps[id] = now; changed = true; continue; } // migrate
        if (now - settings.mapStamps[id] > STATE_TTL_MS) {
            delete settings.mapStates[id];
            delete settings.mapStamps[id];
            changed = true;
        }
    }
    for (const id of Object.keys(settings.mapStamps)) {
        if (!settings.mapStates[id]) { delete settings.mapStamps[id]; changed = true; }
    }
    if (changed) saveSettings();
}

export function saveSettings() {
    extension_settings[MODULE_NAME] = settings;
    if (typeof saveSettingsDebounced === 'function') saveSettingsDebounced();
}


export function isGroupChat() {
    return !!selected_group;
}


export function loadMapState() {
    const context = getContext();
    const chatId = context.chatId;
    if (!chatId) { mapChatId = null; return; }

    mapChatId = chatId;   // claim the chat: async work from a previous chat may no longer save
    if (!settings.mapStamps) settings.mapStamps = {};
    settings.mapStamps[chatId] = Date.now();   // touch: keeps this chat's state from being pruned

    if (settings.mapStates[chatId]) {
        mapState = settings.mapStates[chatId];
    } else {
        const chat = context.chat;
        let restored = false;
        if (chat && chat.length > 0) {
            for (let i = chat.length - 1; i >= 0; i--) {
                if (chat[i].extra && chat[i].extra.rpg_map_checkpoint) {
                    // copy: never share a live object with the chat file (same fix
                    // as the Tavern engine). Sharing meant every checkpoint pointed
                    // at ONE object, so a branch restore returned the LATEST map
                    // instead of a point-in-time snapshot.
                    mapState = cloneState(chat[i].extra.rpg_map_checkpoint);
                    settings.mapStates[chatId] = mapState;
                    saveSettings();
                    restored = true;
                    toastr.success((hooks.t || (k => k))('toast_restored'));
                    break;
                }
            }
        }

        if (!restored) {
            mapState = freshMapState();
            settings.mapStates[chatId] = mapState;
        }
    }

    // migrate legacy shape (flat blocks -> maps[])
    if (!mapState.maps) {
        mapState.maps = [{ name: "Main", blocks: mapState.blocks || [] }];
        mapState.activeMapIndex = 0;
        delete mapState.blocks;
        saveMapState();
    }
    if (mapState.activeBlockIndex === undefined) mapState.activeBlockIndex = 0;

    // heal any corrupted room data (bad desc/name/image from past AI errors)
    let healed = false;
    (mapState.maps || []).forEach(map => (map.blocks || []).forEach(b => (b.locations || []).forEach(l => (l.sublocs || []).forEach(s => { if (normalizeSubloc(s)) healed = true; }))));
    if (healed) saveMapState();

    // Re-link activeSubloc to the live tree object. After a page reload the
    // deserialized activeSubloc is a DETACHED COPY — editing the room in the
    // tree then no longer updated the desc used by the solo injection.
    if (mapState.activeSubloc && mapState.activeSubloc.name) {
        let linked = null;
        // (1.10.5) on the map you were on — another tab may be open, with a room of the same name
        const hm = (mapState.maps || []).find(m => m && mapState.hereMap && m.id === mapState.hereMap);
        ((hm && hm.blocks) || getActiveBlocks() || []).forEach(b => (b.locations || []).forEach(l => (l.sublocs || []).forEach(s => {
            if (!linked && s.name === mapState.activeSubloc.name) linked = s;
        })));
        if (linked) mapState.activeSubloc = linked;
    }

    // Auto-build only when the AI is actually configured; otherwise every chat
    // open produced an error toast forever.
    if (settings.autoBuild && !mapState.mapGenerated && (hooks.hasApiKey ? hooks.hasApiKey() : '') && context.chat && context.chat.length > 0) {
        hooks.onGenerateMap?.();
    }
    hooks.onRenderMapTree?.();
    hooks.onUpdateInjection?.();
    hooks.onUpdateSoloBar?.();
    if (mapState.activeSubloc) hooks.onApplyBg?.(mapState.activeSubloc);
}


export function saveMapState() {
    const context = getContext();
    const chatId = context.chatId;
    if (!chatId) return;
    if (mapChatId && chatId !== mapChatId) return;   // state belongs to a chat we left — never cross-write
    settings.mapStates[chatId] = mapState;
    if (!settings.mapStamps) settings.mapStamps = {};
    settings.mapStamps[chatId] = Date.now();
    saveSettings();

    const chat = context.chat;
    if (chat && chat.length > 0) {
        const lastMsg = chat[chat.length - 1];
        if (!lastMsg.extra) lastMsg.extra = {};
        // Backup as a COPY, never a live reference (a live ref made all
        // checkpoints in the chat point at one mutating object).
        lastMsg.extra.rpg_map_checkpoint = cloneState(mapState);
        saveChatDebounced();
    }
}


export function getActiveBlocks() {
    if (!mapState.maps[mapState.activeMapIndex]) {
        mapState.maps[mapState.activeMapIndex] = { name: "Main", blocks: [] };
    }
    if (!mapState.maps[mapState.activeMapIndex].blocks) {
        mapState.maps[mapState.activeMapIndex].blocks = [];
    }
    return mapState.maps[mapState.activeMapIndex].blocks;
}

// Smart API
/* ============================================================
   AMBIENCE — synthesised, not sampled
   ------------------------------------------------------------
   No audio files ship with this and none are downloaded. Everything you hear is
   built on the fly out of filtered noise and a few oscillators, which means it
   costs nothing, never repeats itself, and carries no licence.

   Two layers, either of which can be silenced on its own:
     · the room    — rain, fire, wind, sea, a crowd, crickets, dripping stone
     · the mood    — a slow chord pad underneath, in a scale chosen by the place

   The room's own words decide what plays: a description mentioning a hearth gets
   fire, one mentioning gulls gets sea. Nothing to tag by hand unless you want to.
   ============================================================ */


export const TOD_PARTS = ['morning', 'day', 'evening', 'night'];

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

export const STYLE_SEEDS = [
    { id: 'modern_anime', name: 'Modern anime', style: 'modern anime setting, clean semi-realistic detail, neon and natural light' },
    { id: 'victorian', name: 'Victorian England', style: '19th-century Victorian England, gaslight and candlelight, dark wood panelling, brocade and brass, anime visual novel background, painterly semi-realistic detail' },
    { id: 'fantasy', name: 'Medieval fantasy', style: 'high fantasy medieval world, weathered stone and timber, torchlight and hearth fire, painterly anime background art, rich detail' },
    { id: 'pastel', name: 'Pastel cartoon', style: 'bright pastel cartoon world, soft rounded shapes, cheerful saturated colours, clean flat animation background, storybook charm' },
    { id: 'cyberpunk', name: 'Cyberpunk city', style: 'near-future cyberpunk city, rain-slick streets, neon and holographic signs, dense urban detail, cinematic anime background' },
    { id: 'edo', name: 'Feudal Japan', style: 'Edo-period Japan, wooden architecture, paper lanterns, tatami and shoji, ukiyo-e inspired palette, detailed anime background' },
];


export function normalizeStylePresets() {
    const img = settings.images;
    if (!Array.isArray(img.stylePresets)) {
        img.stylePresets = cloneState(STYLE_SEEDS);
        // someone who already tuned the global line by hand keeps it as a preset too
        const own = String(img.style || '').trim();
        if (own && !STYLE_SEEDS.some(p => p.style === own)) {
            img.stylePresets.unshift({ id: 'own_' + Date.now().toString(36), name: settings.language === 'ru' ? 'Мой стиль' : 'My style', style: own });
        }
    }
    img.stylePresets = img.stylePresets.filter(p => p && p.id && typeof p.style === 'string');
    if (!img.charStyle || typeof img.charStyle !== 'object') img.charStyle = {};
}

export function normalizeSubloc(sub) {
    if (!sub || typeof sub !== 'object') return false;
    let changed = false;
    const toText = (v) => {
        if (typeof v === 'string') return v;
        if (v == null) return '';
        if (typeof v === 'object') return v.text || v.description || v.desc || '';
        return String(v);
    };
    if (typeof sub.desc !== 'string') { sub.desc = toText(sub.desc); changed = true; }
    if (isJunkText(sub.desc) && sub.desc !== '') { sub.desc = ''; changed = true; }
    if (isJunkText(sub.name)) { sub.name = (hooks.t || (k => k))('default_room_name') || 'Room'; changed = true; }
    else if (typeof sub.name !== 'string') { sub.name = String(sub.name); changed = true; }
    if (sub.image != null && typeof sub.image !== 'string') { sub.image = null; sub.imageKey = null; changed = true; }
    if (sub.bgFile != null && typeof sub.bgFile !== 'string') { sub.bgFile = null; changed = true; }
    if (sub.timeImages != null && (typeof sub.timeImages !== 'object' || Array.isArray(sub.timeImages))) { delete sub.timeImages; changed = true; }
    if (sub.timeBgFiles != null && (typeof sub.timeBgFiles !== 'object' || Array.isArray(sub.timeBgFiles))) { delete sub.timeBgFiles; changed = true; }
    const okRef = r => typeof r === 'string' && /^(idb:|data:image\/|https?:\/\/)/i.test(r);
    if (sub.seasonImages != null) {
        if (typeof sub.seasonImages !== 'object' || Array.isArray(sub.seasonImages)) { delete sub.seasonImages; changed = true; }
        else Object.keys(sub.seasonImages).forEach(k => { if (!SEASONS.includes(k) || !okRef(sub.seasonImages[k])) { delete sub.seasonImages[k]; changed = true; } });
    }
    if (sub.seasonTimes != null) {
        if (typeof sub.seasonTimes !== 'object' || Array.isArray(sub.seasonTimes)) { delete sub.seasonTimes; changed = true; }
        else Object.keys(sub.seasonTimes).forEach(k => {
            const o = sub.seasonTimes[k];
            if (!SEASONS.includes(k) || !o || typeof o !== 'object' || Array.isArray(o)) { delete sub.seasonTimes[k]; changed = true; return; }
            Object.keys(o).forEach(pp => { if (!TOD_PARTS.includes(pp) || !okRef(o[pp])) { delete o[pp]; changed = true; } });
        });
    }
    else if (sub.timeImages) Object.keys(sub.timeImages).forEach(k => { const r = sub.timeImages[k]; if (!TOD_PARTS.includes(k) || typeof r !== 'string' || !/^(idb:|data:image\/|https?:\/\/)/i.test(r)) { delete sub.timeImages[k]; changed = true; } });
    return changed;
}


export const OVERHEARD_KEY = 'rpg_map_overheard';

export const LETTERS_KEY = 'rpg_map_letters';   // letters go in on their own switch, at their own depth

// added to the "who is where" prompt only when someone lives their own life

export function ohSettings() {
    return settings.overhear || (settings.overhear = Object.assign({}, defaultSettings.overhear));
}

export function whereState() {
    if (!mapState.where || typeof mapState.where !== 'object') mapState.where = {};
    if (!Array.isArray(mapState.whereExtra)) mapState.whereExtra = [];
    if (!Array.isArray(mapState.whereHidden)) mapState.whereHidden = [];
    if (!Array.isArray(mapState.ohNoInject)) mapState.ohNoInject = [];
    if (!Array.isArray(mapState.whereFree)) mapState.whereFree = [];
    if (!Array.isArray(mapState.overheard)) mapState.overheard = [];
    return mapState;
}

export function nameKey(n) { return String(n || '').trim().toLowerCase().replace(/ё/g, 'е'); }
/* The same person written two ways — "Alex" on the card, "Alex (Lord
   Ashford)" in the diary, "Lord Victor" beside "Victor" — is one person. Brackets
   and titles are set aside; one name that is the first word of the other counts too. */

export const NAME_TITLES = /^(?:lord|lady|sir|dame|mr|mrs|ms|miss|master|mistress|dr|doctor|prince|princess|king|queen|duke|duchess|earl|count|countess|baron|baroness|father|sister|brother|лорд|леди|сэр|мистер|миссис|мисс|мастер|доктор|принц|принцесса|король|королева|герцог|герцогиня|граф|графиня|барон|баронесса|отец|сестра|брат)\.?\s+/i;

export function personBase(n) {
    let b = nameKey(n).replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/[«»"“”]/g, ' ').replace(/\s+/g, ' ').trim();
    for (let i = 0; i < 2; i++) b = b.replace(NAME_TITLES, '');
    return b.trim();
}

export function samePerson(a, b) {
    const x = personBase(a), y = personBase(b);
    if (!x || !y) return false;
    if (x === y) return true;
    const fx = x.split(' ')[0], fy = y.split(' ')[0];
    return (x === fy || y === fx) && Math.min(x.length, y.length) >= 3;
}

// NPC dossiers kept by the RPG Diary extension: {name, role, look, note}
// (read exactly the way Living Scene reads them)

export function diaryNpcs() {
    try {
        const st = extension_settings['rpg_diary']?.chatStates?.[getContext().chatId];
        return Array.isArray(st?.npcs) ? st.npcs.filter(n => n && n.name) : [];
    } catch (e) { return []; }
}

/* Everyone who can be somewhere: the chat's characters, the diary's people, and the
   names you added. One card with several people in it: the diary or your own list
   supplies them. The player is never on it. */

export function whereCast() {
    const ctx = getContext();
    const me = nameKey(ctx.name1);
    const out = [];
    const hidden = whereState().whereHidden.map(nameKey);
    const add = (name, src, desc, avatar) => {
        const n = String(name || '').trim();
        if (!n || (me && (nameKey(n) === me || samePerson(n, ctx.name1)))) return;
        const d = String(desc || '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
        // a second spelling of someone already listed: kept as an alias, their notes joined
        const twin = out.find(c => samePerson(c.name, n));
        if (twin) {
            if (nameKey(twin.name) !== nameKey(n) && !twin.aliases.some(a => nameKey(a) === nameKey(n))) twin.aliases.push(n);
            if (d && !twin.desc.includes(d)) twin.desc = (twin.desc ? twin.desc + '\n' : '') + d;
            return;
        }
        out.push({ name: n, src, desc: d, aliases: [], avatar: avatar || '' });
    };
    // the whole card: a long one is condensed before it is sent (see ohPersonas)
    const card = ch => ch ? [ch.description, ch.personality].filter(Boolean).join('\n') : '';
    if (isGroupChat() && selected_group) {
        const g = (groups || []).find(x => x && x.id === selected_group);
        (g?.members || []).forEach(m => { const ch = characters.find(c => c.avatar === m || c.name === m); if (ch) add(ch.name, 'chat', card(ch), ch.avatar); });
    } else if (ctx.characterId !== undefined && characters[ctx.characterId]) {
        const ch = characters[ctx.characterId]; add(ch.name, 'chat', card(ch), ch.avatar);
    }
    diaryNpcs().forEach(n => add(n.name, 'diary', [n.role, n.note, n.look].filter(Boolean).join('; ')));
    whereState().whereExtra.forEach(n => add(n, 'you', ''));
    // hidden by you: off the list, wherever they came from (any of their spellings)
    return out.filter(c => ![c.name, ...c.aliases].some(n => hidden.includes(nameKey(n))));
}

export function mapsList() { return Array.isArray(mapState && mapState.maps) ? mapState.maps : []; }

export function ensureMapIds() {
    mapsList().forEach(m => { if (m && typeof m === 'object' && !m.id) m.id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); });
}

export function activeMapId() { ensureMapIds(); const m = mapsList()[mapState.activeMapIndex]; return m ? m.id : ''; }

export function mapById(id) { return id ? (mapsList().find(m => m && m.id === id) || null) : null; }

export function mapNameOf(id) { const m = mapById(id); return m ? String(m.name || '') : ''; }

export function multiMap() { return mapsList().filter(Boolean).length > 1; }
// the map you are on: where you last arrived, else the open tab

export function hereMapId() { return (mapState.hereMap && mapById(mapState.hereMap)) ? mapState.hereMap : activeMapId(); }
// maps in the order a name is looked up: yours, the open one, the rest

export function mapsByPreference(prefer) {
    ensureMapIds();
    const here = hereMapId(), act = activeMapId();
    const rank = m => (prefer && m.id === prefer ? 0 : m.id === here ? 1 : m.id === act ? 2 : 3);
    return mapsList().filter(Boolean).slice().sort((a, b) => rank(a) - rank(b));
}
// which map a stored place is on: its own mark, else the map holding that room (yours first)

export const refMapSeen = new WeakMap();          // an unmarked place looked up once per draw, not per comparison

export function refMap(ref) {
    if (!ref || !ref.room) return '';
    if (ref.map) return ref.map;
    const key = `${ref.room}|${ref.loc || ''}|${ref.block || ''}|${hereMapId()}|${mapsList().length}`;
    const seen = typeof ref === 'object' ? refMapSeen.get(ref) : null;
    if (seen && seen.key === key) return seen.id;
    let id = '';
    for (const m of mapsByPreference()) {
        for (const b of (m.blocks || [])) for (const l of (b.locations || [])) for (const s of (l.sublocs || []))
            if (!id && s && s.name === ref.room && (l.name || '') === (ref.loc || '') && (b.name || '') === (ref.block || '')) id = m.id;
        if (id) break;
    }
    if (typeof ref === 'object') refMapSeen.set(ref, { key, id });
    return id;
}

// where a room sits: { room, loc, block, map } by the live tree

export function roomRef(sub) {
    if (!sub) return null;
    const order = mapsByPreference();
    for (const m of order) for (const b of (m.blocks || [])) for (const l of (b.locations || [])) for (const s of (l.sublocs || []))
        if (s === sub) return { room: s.name, loc: l.name || '', block: b.name || '', map: m.id };
    for (const m of order) for (const b of (m.blocks || [])) for (const l of (b.locations || [])) for (const s of (l.sublocs || []))
        if (s && s.name === sub.name) return { room: s.name, loc: l.name || '', block: b.name || '', map: m.id };
    return { room: sub.name, loc: '', block: '', map: hereMapId() };
}

export function findRoom(ref) {
    if (!ref || !ref.room) return null;
    const want = refMap(ref);
    let byName = null;
    for (const m of mapsByPreference(want)) for (const b of (m.blocks || [])) for (const l of (b.locations || [])) for (const s of (l.sublocs || [])) {
        if (!s || s.name !== ref.room) continue;
        const hit = { sub: s, loc: l.name || '', block: b.name || '', map: m.id };
        if ((!want || m.id === want) && (l.name || '') === (ref.loc || '') && (b.name || '') === (ref.block || '')) return hit;
        if (!byName && (!want || m.id === want)) byName = hit;
    }
    return byName;
}
// every room of every map, each with its map

export function allRooms() {
    const out = [];
    ensureMapIds();
    mapsList().forEach(m => m && (m.blocks || []).forEach(b => (b.locations || []).forEach(l => (l.sublocs || []).forEach(s => {
        if (s && s.name) out.push({ room: s.name, loc: l.name || '', block: b.name || '', sub: s, map: m.id, mapName: String(m.name || '') });
    }))));
    return out;
}
// the rooms as the models read them: grouped by building — and by map, when there are several

export function roomsText(rooms, max = 3000) {
    const multi = multiMap();
    const g = {};
    rooms.forEach(r => {
        const place = r.loc ? `${r.loc}${r.block ? ` (${r.block})` : ''}` : (r.block || '—');
        const k = multi ? `«${r.mapName || mapNameOf(r.map) || '?'}» map — ${place}` : place;
        (g[k] = g[k] || []).push(r.room);
    });
    return Object.entries(g).map(([k, v]) => `${k}: ${v.join(', ')}`).join('\n').slice(0, max);
}

export function playerRef() { return mapState.activeSubloc ? roomRef(mapState.activeSubloc) : null; }

// what the note says: the stored entry, or the default — the chat's own characters
// are with you until something says otherwise, everyone else is unknown

export function whereOf(name, cast) {
    const w = whereState().where[name];
    if (w && w.kind) {
        if (w.kind === 'room' && !w.map) { const m = refMap(w); if (m) w.map = m; }   // an older entry learns its map
        return w;
    }
    const c = (cast || whereCast()).find(x => nameKey(x.name) === nameKey(name));
    return { kind: c && c.src === 'chat' ? 'you' : 'unknown', by: 'map' };
}

export function setWhere(name, entry) {
    const prev = whereState().where[name];
    const next = Object.assign({ at: (getContext().chat || []).length }, entry);
    /* Someone held in one place (locked up, tied, bedridden) stays held while they stay there, and
       when you yourself move them (another cell). Moved by the story somewhere else: they got out. */
    if (prev && prev.held && entry.held === undefined) {
        const samePlace = prev.kind === next.kind && (next.kind === 'room' ? sameRoom(prev, next) : next.kind === 'away' ? String(prev.text || '') === String(next.text || '') : false);
        if (!(samePlace || (next.by === 'you' && (next.kind === 'room' || next.kind === 'away')))) delete next.held;
        else next.held = true;
    }
    if (next.kind !== 'room' && next.kind !== 'away') delete next.held;
    if (next.held !== true) delete next.held;
    whereState().where[name] = next;
}

export function sameRoom(a, b) {
    if (!(a && b && a.room === b.room && (a.loc || '') === (b.loc || '') && (a.block || '') === (b.block || ''))) return false;
    const ma = refMap(a), mb = refMap(b);
    return !ma || !mb || ma === mb;        // the same name on two maps is two rooms
}

export function sameBuilding(a, b) {
    if (!(a && b && (a.loc || '') === (b.loc || '') && (a.block || '') === (b.block || ''))) return false;
    const ma = refMap(a), mb = refMap(b);
    return !ma || !mb || ma === mb;
}

/* Door, letter, or nothing. Next to you: nothing. Same building: the door.
   Anywhere else — another house on the map, or off it — a letter. */

export function overhearMode(w, meRef) {
    if (!w || w.kind === 'you' || w.kind === 'unknown') return null;
    if (w.kind === 'away') return 'letter';
    if (w.kind === 'room') {
        const me = meRef !== undefined ? meRef : playerRef();
        if (me && sameRoom(me, w)) return null;
        if (!me) {
            const blk = getActiveBlocks()[mapState.activeBlockIndex];
            const wm = refMap(w);
            return blk && blk.name === w.block && (!wm || wm === activeMapId()) ? 'door' : 'letter';
        }
        // another map is another city: a letter, even from a house of the same name
        return sameBuilding(me, w) ? 'door' : 'letter';
    }
    return null;
}

export function whereLabel(w) {
    if (!w) return (hooks.t || (k => k))('where_unknown');
    if (w.kind === 'you') return (hooks.t || (k => k))('where_with_you');
    if (w.kind === 'room') {
        const base = w.loc ? `${w.room} · ${w.loc}` : w.room;
        // a room on another map than yours says which map
        const m = multiMap() ? refMap(w) : '';
        return m && m !== hereMapId() && mapNameOf(m) ? `${base} · ${mapNameOf(m)}` : base;
    }
    if (w.kind === 'away') return w.text || (hooks.t || (k => k))('where_away');
    return (hooks.t || (k => k))('where_unknown');
}
// everyone standing in that room (who you could hear through its door)

export function whoIsIn(ref) {
    return whereCast().map(c => c.name).filter(n => { const w = whereOf(n); return w.kind === 'room' && sameRoom(w, ref); });
}

/* The place, by name — not only its description. Told only "an apartment with a
   balcony", a model put Mark in HIS apartment when he was at Cairo's. */

export function placeBlock(place) {
    const name = place.room || place.text || '';
    const city = place.room && multiMap() ? mapNameOf(refMap(place)) : '';
    const where = [place.loc, place.block, city].filter(x => x && x !== name).join(', ');
    return `THE PLACE (where they are right now): «${name}»${where ? ` — ${where}` : ''}${place.desc ? `\n${place.desc}` : ''}`;
}
// the date, the time and the weather, from RPG Scene Card — only when you ask for it

export function sceneClock() {
    if (!ohSettings().sceneTime) return '';
    try {
        const sc = window.RPG && window.RPG.scene;
        const d = sc && sc.available && typeof sc.get === 'function' ? sc.get() : null;
        if (!d) return '';
        const parts = [d.date, d.time, d.weather].map(x => String(x || '').trim()).filter(Boolean);
        return parts.length ? `NOW: ${parts.join(' · ')}` : '';
    } catch (e) { return ''; }
}

export function isFree(name) { return whereState().whereFree.some(n => samePerson(n, name)); }

/* ---------- the map moves people along ---------- */
// called with the room you are leaving, before the move

export const DAY_PARTS = ['morning', 'day', 'evening', 'night'];

// "late evening", "14:30", "утро", "полночь" → one of the four parts, or '' when unsure

export function partOfDay(timeText) {
    const s = String(timeText || '').toLowerCase().replace(/ё/g, 'е');
    if (!s.trim()) return '';
    const hm = s.match(/(\d{1,2})[:.](\d{2})/) || s.match(/\b(\d{1,2})\s*(?=a\.?m\b|p\.?m\b)/);
    if (hm) {
        let h = parseInt(hm[1], 10);
        if (/\bp\.?m\b/.test(s) && h < 12) h += 12;
        if (/\ba\.?m\b/.test(s) && h === 12) h = 0;
        if (h >= 5 && h < 12) return 'morning';
        if (h >= 12 && h < 17) return 'day';
        if (h >= 17 && h < 22) return 'evening';
        return 'night';
    }
    // the more specific words first: "afternoon" is not "noon", "полночь" is not "ночь" only by accident
    if (/midnight|полноч|night|ноч|ночн/.test(s)) return 'night';
    if (/evening|dusk|sunset|twilight|вечер|закат|сумерк/.test(s)) return 'evening';
    if (/morning|dawn|sunrise|breakfast|утр|рассвет|завтрак/.test(s)) return 'morning';
    if (/afternoon|noon|midday|\bday\b|lunch|день|днем|полдень|обед/.test(s)) return 'day';
    return '';
}
// "Saturday, 3 May" → true, "Monday…" → false, a date without a weekday → null

export function weekendOf(dateText) {
    const s = String(dateText || '').toLowerCase().replace(/ё/g, 'е');
    if (/\b(saturday|sunday|sat|sun)\b|суббот|воскресен/.test(s)) return true;
    if (/\b(monday|tuesday|wednesday|thursday|friday|mon|tue|wed|thu|fri)\b|понедельн|вторник|(?:^|[^а-я])сред[аыу](?![а-я])|четверг|пятниц/.test(s)) return false;
    return null;
}
// the slot for now: the weekend's, if it is a day off and the weekend has one — else the weekdays'

export function slotFor(r, part, weekend) {
    if (!r || !part) return null;
    if (weekend && r.weekend && r.weekend[part] && r.weekend[part].kind) return r.weekend[part];
    return r[part] && r[part].kind ? r[part] : null;
}

export function sceneNow() {
    try {
        const sc = window.RPG && window.RPG.scene;
        return sc && sc.available && typeof sc.get === 'function' ? sc.get() : null;
    } catch (e) { return null; }
}
/* A routine belongs to a map: in another town (another tab of the map) the same person has
   other rooms and other days. Routines are kept per map; the editor shows the one for the tab
   that is open, and the clock moves people by the one for the map you are on.
   Routines written before this were one for all: they go to the map their rooms are on. */

export function routineState(mid = activeMapId()) {
    whereState();
    if (!mapState.routineByMap || typeof mapState.routineByMap !== 'object' || Array.isArray(mapState.routineByMap)) mapState.routineByMap = {};
    const all = mapState.routineByMap;
    if (mapState.routine && typeof mapState.routine === 'object') {
        Object.entries(mapState.routine).forEach(([who, r]) => {
            if (!r || typeof r !== 'object' || who === '__proto__' || who === 'constructor' || who === 'prototype') return;
            const slots = [...DAY_PARTS.map(p => r[p]), ...(r.weekend ? DAY_PARTS.map(p => r.weekend[p]) : [])].filter(x => x && x.kind === 'room');
            const count = {};
            slots.forEach(sl => { const m = refMap(sl) || ''; if (m) count[m] = (count[m] || 0) + 1; });
            const home = Object.keys(count).sort((a, b) => count[b] - count[a])[0] || hereMapId() || 'main';
            if (!all[home] || typeof all[home] !== 'object') all[home] = {};
            if (!all[home][who]) all[home][who] = r;
        });
        delete mapState.routine;
    }
    const key = String(mid || 'main');
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') return {};
    if (!all[key] || typeof all[key] !== 'object') all[key] = {};
    return all[key];
}

export function routineOf(name, mid) {
    const r = routineState(mid);
    const key = Object.keys(r).find(k => samePerson(k, name));
    return key ? r[key] : null;
}
// free characters whose routine says where they are in this part of the day

export function routineCovers(name) {
    const part = mapState.lastPart || '';
    return !!slotFor(routineOf(name, routineMapFor(name)), part, !!mapState.lastWeekend);
}
/* Whose routine moves someone. Every map tab has its own routines; a character's life goes on on the
   map they are on now, also while you are on another one. Away or unknown: the map you are on; no
   routine there: the one map that has a routine for them. The editor always shows the open tab's. */

export function routineMapFor(name, cur) {
    const w = cur || whereOf(name);
    const all = (mapState.routineByMap && typeof mapState.routineByMap === 'object') ? mapState.routineByMap : {};
    const has = mid => { const r = all[mid]; return !!(r && typeof r === 'object' && Object.keys(r).some(k => samePerson(k, name))); };
    routineState();                                           // the old single routine moves to its map first
    const on = w && w.kind === 'room' ? refMap(w) : '';
    if (on && has(on)) return on;
    const you = hereMapId();
    if (has(you)) return you;
    const other = Object.keys(all).find(mid => mapById(mid) && has(mid));
    return other || you;
}

/* the Scene Card's cast: present in the scene = with you. Someone put "with you"
   only because the card listed them leaves again when the card stops listing them;
   the card is not trusted to place anyone ELSE, so they become "unknown". */

export function roomByName(text, rooms, prefer) {
    const want = nameKey(text);
    if (!want) return null;
    const exact = x => nameKey(x.room) === want, near = x => nameKey(x.room).includes(want) || want.includes(nameKey(x.room));
    const mine = prefer ? rooms.filter(x => x.map === prefer) : [];
    return mine.find(exact) || rooms.find(exact) || mine.find(near) || rooms.find(near) || null;
}

export function chronicleOf(name) {
    if (!mapState.chronicle || typeof mapState.chronicle !== 'object') mapState.chronicle = {};
    const key = Object.keys(mapState.chronicle).find(k => samePerson(k, name));
    return key ? mapState.chronicle[key] : [];
}
// a new line that mostly says what one of their last five already said

export const BOND_FRESH_DAYS = 5;

export function storyDay() { return Number(mapState.dayN) || 0; }

export function bondsAll() { if (!Array.isArray(mapState.bonds)) mapState.bonds = []; return mapState.bonds; }

export function bondOf(a, b) { return bondsAll().find(x => (samePerson(x.a, a) && samePerson(x.b, b)) || (samePerson(x.a, b) && samePerson(x.b, a))) || null; }

export function bondAge(x) { return Math.max(0, storyDay() - (Number(x.day) || 0)); }

export function bondAgeText(x) { const d = bondAge(x); return d === 0 ? 'today' : d === 1 ? '1 day ago' : `${d} days ago`; }
// the fresh ones among these people, for the model

export function bondsText(names) {
    const list = bondsAll().filter(x => bondAge(x) <= BOND_FRESH_DAYS && names.some(n => samePerson(n, x.a)) && names.some(n => samePerson(n, x.b)));
    return list.length ? 'BONDS:\n' + list.map(x => `- ${x.a} ↔ ${x.b}: ${x.state} (${bondAgeText(x)})`).join('\n') : '';
}

export const WHEREABOUTS_KEY = 'rpg_map_whereabouts';

export const TRIAL_KEY = 'rpg_map_trial';

export const TRIAL_HOLD = 'rpg_map_trial';           // the name the Vitals combat scan is held under

export const TRIAL_GENRES = [
    { id: 'fantasy', icon: '⚔️' },
    { id: 'detective', icon: '🔎' },
    { id: 'everyday', icon: '🛒' },
    { id: 'raid', icon: '🐉' },
    { id: 'tower', icon: '🗼' },
    { id: 'training', icon: '🎯' }
];

export const TRIAL_KINDS = ['fight', 'obstacle', 'puzzle', 'social', 'boss'];

export function trialSettings() { return settings.trials || defaultSettings.trials; }

export function trialsOn() { return !!(settings.enabled && trialSettings().enabled); }

export function trialGenre(id) { return TRIAL_GENRES.find(g => g.id === id) || TRIAL_GENRES[0]; }

export function trialClamp(v, lo, hi, d) { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; }

export function trialText(v, max) { return (typeof v === 'string' || typeof v === 'number') ? String(v).replace(/\s+/g, ' ').trim().slice(0, max) : ''; }

/* the vitals / inventory / diary bridges, each optional */

export const TRIAL_PAST_KEEP = 5;
// approved lines for the endless tower: what the builder is told about the floors below, and what the storyteller is told about the floor

export function normalizeTrial(tr) {
    if (!tr || typeof tr !== 'object' || Array.isArray(tr)) return null;
    const out = {
        genre: TRIAL_GENRES.some(g => g.id === tr.genre) ? tr.genre : 'fantasy',
        tier: trialClamp(tr.tier, 1, 5, 2),
        state: ['idle', 'active', 'done'].includes(tr.state) ? tr.state : 'idle',
        step: trialClamp(tr.step, 0, 20, 0),
        replies: trialClamp(tr.replies, 0, 9999, 0),
        floor: trialClamp(tr.floor, 1, 9999, 1),
        best: trialClamp(tr.best, 0, 9999, 0),
        cleared: trialClamp(tr.cleared, 0, 9999, 0),
        plan: normalizeTrialPlan(tr.plan),
        foeIds: Array.isArray(tr.foeIds) ? tr.foeIds.filter(x => typeof x === 'string').slice(0, 20) : [],
        lastTick: typeof tr.lastTick === 'string' ? tr.lastTick.slice(0, 80) : '',
        party: normalizeTrialParty(tr.party),
        partyAt: tr.partyAt && typeof tr.partyAt === 'object' && typeof tr.partyAt.id === 'number' ? { id: tr.partyAt.id, party: normalizeTrialParty(tr.partyAt.party) } : null,
        endedBy: tr.endedBy && typeof tr.endedBy === 'object' && Number.isFinite(tr.endedBy.id) && Number.isFinite(tr.endedBy.step) ? { id: tr.endedBy.id, step: tr.endedBy.step } : null,
        begun: !!tr.begun && !!tr.plan,
        // the tower's last floors, so the next one does not repeat them: floor, title, foes
        past: Array.isArray(tr.past) ? tr.past.filter(x => x && typeof x === 'object').slice(-TRIAL_PAST_KEEP).map(x => ({ floor: trialClamp(x.floor, 1, 9999, 1), title: trialText(x.title, 80), foes: (Array.isArray(x.foes) ? x.foes : []).map(f => trialText(f, 40)).filter(Boolean).slice(0, 4) })) : []
    };
    if (out.plan && out.step >= out.plan.steps.length) out.step = out.plan.steps.length - 1;
    return out;
}

export function normalizeTrialParty(p) {
    const out = {};
    if (!p || typeof p !== 'object' || Array.isArray(p)) return out;
    Object.keys(p).slice(0, 10).forEach(k => {
        if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
        const v = p[k];
        if (!v || typeof v !== 'object') return;
        const max = trialClamp(v.max, 1, 999, 100);
        out[String(k).slice(0, 80)] = { hp: trialClamp(v.hp, 0, max, max), max };
    });
    return out;
}
// the others in your party, each with health the judge keeps (the player's own is RPG Vitals')

export function normalizeTrialPlan(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
    const steps = (Array.isArray(p.steps) ? p.steps : []).slice(0, 10).map(s => {
        if (!s || typeof s !== 'object') return null;
        const kind = TRIAL_KINDS.includes(String(s.kind || '').toLowerCase()) ? String(s.kind).toLowerCase() : 'obstacle';
        const goal = trialText(s.goal, 300);
        if (!goal || isJunkText(goal)) return null;
        const foes = (Array.isArray(s.foes) ? s.foes : []).slice(0, 6).map(f => {
            const name = trialText(f && f.name, 80);
            if (!name || isJunkText(name)) return null;
            return { name, hp: trialClamp(f.hp, 1, 9999, 20) };
        }).filter(Boolean);
        return { kind, goal, hint: trialText(s.hint, 300), foes: (kind === 'fight' || kind === 'boss') ? foes : [] };
    }).filter(Boolean);
    if (!steps.length) return null;
    const rewards = (Array.isArray(p.rewards) ? p.rewards : []).slice(0, 3).map(r => {
        const name = trialText(r && r.name, 80);
        if (!name || isJunkText(name)) return null;
        const type = ['item', 'gold', 'xp', 'skill', 'key', 'secret'].includes(String(r.type || '').toLowerCase()) ? String(r.type).toLowerCase() : 'item';
        return { name, desc: trialText(r.desc, 300), type, amount: trialClamp(r.amount, 1, 9999, 1) };
    }).filter(Boolean);
    return {
        title: trialText(p.title, 100) || (hooks.t || (k => k))('tr_untitled'),
        intro: trialText(p.intro, 400),
        voice: trialText(p.voice, 80),
        steps, rewards
    };
}
// the trial of a room, healed in place (or null)

export const trialClean = new WeakSet();            // trials already healed: the same object is handed out every time

export function trialOf(sub) {
    if (!sub || !sub.trial) return null;
    if (trialClean.has(sub.trial)) return sub.trial;
    const n = normalizeTrial(sub.trial);
    if (!n) { delete sub.trial; return null; }
    sub.trial = n;
    trialClean.add(n);
    return n;
}

/* the one trial running in this chat: mapState.trialAt is the room it is in */

export function activeTrial() {
    if (!mapState || !mapState.trialAt) return null;
    const hit = findRoom(mapState.trialAt);
    const tr = hit && trialOf(hit.sub);
    if (!tr || tr.state !== 'active' || !tr.plan) return null;
    return { sub: hit.sub, tr, hit };
}

/* the party: you, and — unless you went alone — whoever the map has with you or in that room */

export function trialStepNow(tr) { return tr && tr.plan ? tr.plan.steps[tr.step] : null; }
