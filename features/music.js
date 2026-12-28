import { getContext } from '../../../../extensions.js';
import { MUS_DEFAULT_PROMPT } from '../core/prompts.js';
import { escapeHtml, wordHit } from '../core/utils.js';
import { mapState, ownsChat, saveMapState, saveSettings, settings } from '../core/state.js';
import { t } from '../locales/i18n.js';
import { apiKey, callAI, callAIShaped } from '../core/api.js';
import { AMB, AMB_PROFILES, ambEnsureCtx, ambPlayFor, ambSetVolumes, ambStop, ambUpdateBadge } from './ambience.js';

export const MUS = {
    ctx: null, out: null, gain: null,
    timer: null, live: false,
    mood: null, seed: 1, bar: 0, rng: null,
    prog: null, degree: 0, lastMel: 0
};

// A tiny deterministic generator, so one seed always gives the same piece back.

export function musRng(seed) {
    // Mix the seed first and then discard a few rounds. Raw xorshift gives nearly the
    // same first value for neighbouring seeds, which is why twelve different rolls
    // came out in the same key: the very first number decided it, and it barely moved.
    let s = (seed >>> 0) || 1;
    s ^= s >>> 16; s = Math.imul(s, 2246822507) >>> 0;
    s ^= s >>> 13; s = Math.imul(s, 3266489909) >>> 0;
    s ^= s >>> 16; s = s || 1;
    for (let i = 0; i < 8; i++) { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; }
    return () => {
        s ^= s << 13; s >>>= 0;
        s ^= s >> 17;
        s ^= s << 5; s >>>= 0;
        return s / 4294967296;
    };
}

/* ---------- the moods ----------
   Chords are semitone offsets from the root plus the intervals stacked on top.
   Major sevenths and ninths read as warm and unhurried; minor sevenths and a
   flattened fifth read as a room where someone is lying to you. */

export const CH = {
    maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10], maj9: [0, 4, 7, 11, 14],
    min9: [0, 3, 7, 10, 14], dom7: [0, 4, 7, 10], dim: [0, 3, 6, 9],
    sus2: [0, 2, 7, 12], sus4: [0, 5, 7, 12], min6: [0, 3, 7, 9], maj: [0, 4, 7], min: [0, 3, 7],
    // for the three below: a major seventh over a minor triad is the sound of something
    // beautiful that is also wrong, and a bare fifth with an added ninth is emptiness
    minMaj7: [0, 3, 7, 11], maj7s11: [0, 4, 6, 11], add9: [0, 7, 14], quintal: [0, 7, 14, 21],
    halfdim: [0, 3, 6, 10], aug: [0, 4, 8], min11: [0, 3, 7, 10, 17],
    // horror: a bare tritone, a semitone cluster, and two minor triads a tritone apart.
    // None of these want to resolve anywhere; that is the entire point of them.
    tritone: [0, 6], cluster: [0, 1, 6], dread: [0, 3, 6, 7], far: [0, 6, 15, 18]
};


export const MUS_MOODS = [
    {
        id: 'cafe', drums: 'walk', leadHold: true, timbre: 'wood', meter: '4', icon: '☕', root: 261.63, tempo: [64, 76],
        scale: [0, 2, 4, 5, 7, 9, 11],
        // ii–V–I with a wandering step: the sound of somewhere you are welcome to sit
        progs: [
            [[2, 'min7'], [7, 'dom7'], [0, 'maj9'], [9, 'min7']],
            [[0, 'maj9'], [9, 'min7'], [5, 'maj7'], [7, 'dom7']],
            [[5, 'maj7'], [0, 'maj9'], [2, 'min7'], [7, 'dom7']]
        ],
        melody: 0.75, arp: 0.9, bassOct: -2, bright: 2200
    },
    {
        id: 'noir', drums: 'soft', leadHold: true, timbre: 'felt', meter: '4', icon: '🕯️', root: 220.00, tempo: [50, 60], octave: 0,
        scale: [0, 2, 3, 5, 7, 8, 10],
        // minor, sparse, with a diminished chord that never quite resolves
        progs: [
            [[0, 'min9'], [8, 'maj7'], [5, 'min7'], [7, 'dom7']],
            [[0, 'min7'], [3, 'maj7'], [10, 'dom7'], [0, 'min7']],
            [[0, 'min7'], [11, 'dim'], [8, 'maj7'], [7, 'dom7']]
        ],
        melody: 0.45, arp: 0.5, bassOct: -2, bright: 1500
    },
    {
        id: 'tender', drums: 'none', leadHold: true, timbre: 'celesta', meter: '3', icon: '🌸', root: 293.66, tempo: [56, 66],
        scale: [0, 2, 4, 7, 9],
        progs: [
            [[0, 'maj7'], [7, 'sus2'], [9, 'min7'], [5, 'maj7']],
            [[5, 'maj7'], [7, 'maj'], [0, 'maj9'], [9, 'min7']]
        ],
        melody: 0.7, arp: 0.5, bassOct: -2, bright: 2600
    },
    {
        id: 'sad', drums: 'none', leadHold: true, timbre: 'felt', meter: '3', icon: '🌧️', root: 196.00, tempo: [46, 56],
        scale: [0, 2, 3, 5, 7, 8, 10],
        progs: [
            [[0, 'min7'], [5, 'min7'], [8, 'maj7'], [3, 'maj7']],
            [[0, 'min9'], [10, 'maj7'], [8, 'maj7'], [7, 'sus4']]
        ],
        melody: 0.55, arp: 0.6, bassOct: -2, bright: 1400
    },
    {
        id: 'tense', drums: 'drive', leadHold: false, timbre: 'wood', meter: '5', icon: '🗡️', root: 174.61, tempo: [92, 116], octave: 0,
        scale: [0, 1, 3, 5, 7, 8, 10],
        progs: [
            [[0, 'min'], [0, 'min'], [1, 'maj'], [0, 'min']],
            [[0, 'min7'], [6, 'dim'], [0, 'min7'], [7, 'dom7']]
        ],
        melody: 0.35, arp: 0.95, bassOct: -2, bright: 1800
    },
    {
        id: 'grand', drums: 'soft', leadHold: true, timbre: 'bell', meter: '4', icon: '🏛️', root: 261.63, tempo: [54, 64],
        scale: [0, 2, 4, 5, 7, 9, 11],
        progs: [
            [[0, 'maj'], [5, 'maj7'], [7, 'sus4'], [7, 'maj']],
            [[0, 'maj9'], [3, 'maj7'], [5, 'maj7'], [0, 'maj']]
        ],
        melody: 0.6, arp: 0.7, bassOct: -3, bright: 2400
    },
    {
        id: 'quest', drums: 'walk', leadHold: false, timbre: 'harp', meter: '4', icon: '🗺️',
        root: 196.00, tempo: [84, 98],
        scale: [0, 2, 4, 5, 7, 9, 11],
        // Plain major triads and a walking beat: the sound of a road you are glad to be on.
        progs: [
            [[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']],
            [[0, 'maj'], [5, 'maj'], [7, 'dom7'], [0, 'maj']],
            [[9, 'min'], [5, 'maj'], [0, 'maj'], [7, 'maj']]
        ],
        melody: 0.85, arp: 0.8, bassOct: -2, bright: 2900
    },
    {
        id: 'woodland', drums: 'soft', leadHold: true, timbre: 'celesta', meter: '6', icon: '🌲',
        root: 174.61, tempo: [62, 74],
        scale: [0, 2, 4, 7, 9],
        // Pentatonic and lilting — old, green, and in no hurry to explain itself.
        progs: [
            [[0, 'sus2'], [5, 'maj'], [7, 'sus4'], [2, 'min7']],
            [[0, 'add9'], [9, 'min7'], [5, 'maj7'], [0, 'sus2']]
        ],
        melody: 0.7, arp: 0.7, bassOct: -2, bright: 2500
    },
    {
        id: 'danger', drums: 'drive', leadHold: false, timbre: 'wood', meter: '5', icon: '⚠️',
        root: 110.00, tempo: [88, 108], octave: 0,
        scale: [0, 1, 3, 5, 6, 8, 10],
        // Phrygian with a flattened fifth, and chords that refuse to be major. Low, fast
        // and repetitive on purpose: this is the sound of being followed.
        progs: [
            [[0, 'min'], [1, 'maj'], [0, 'min'], [6, 'dim']],
            [[0, 'min7'], [0, 'min7'], [1, 'cluster'], [0, 'tritone']],
            [[0, 'min'], [6, 'tritone'], [1, 'maj'], [0, 'min']]
        ],
        melody: 0.25, arp: 0.6, bassOct: -1, bright: 900
    },
    {
        id: 'survival', drums: 'soft', leadHold: false, timbre: 'glass', meter: '5', icon: '☣️',
        root: 130.81, tempo: [56, 68], octave: 0,
        scale: [0, 1, 3, 6, 7, 10],
        // Not horror, which is empty — this one has a pulse, because something is still
        // moving and you have to keep moving too. A save room after a corridor.
        progs: [
            [[0, 'min11'], [6, 'halfdim'], [0, 'min7'], [1, 'maj7s11']],
            [[0, 'min7'], [8, 'maj7s11'], [6, 'dread'], [0, 'min11']]
        ],
        melody: 0.3, arp: 0.45, bassOct: -1, bright: 1300
    },
    {
        id: 'intimate', drums: 'none', leadHold: true, timbre: 'felt', meter: '4', icon: '🫧',
        root: 220.00, tempo: [42, 50],
        scale: [0, 2, 4, 7, 9],
        // Warm chords that never resolve, and a melody that is mostly silence: closeness
        // is quiet, and the space between phrases is the point. Softer than romance,
        // which still has something it wants to say.
        progs: [
            [[0, 'maj7'], [9, 'min9'], [5, 'maj7'], [7, 'sus4']],
            [[5, 'maj7'], [0, 'maj9'], [2, 'min7'], [0, 'maj7']],
            [[0, 'add9'], [7, 'sus2'], [9, 'min7'], [5, 'maj7s11']]
        ],
        melody: 0.35, arp: 0.28, bassOct: -2, bright: 1750
    },
    {
        id: 'romance', drums: 'none', leadHold: true, timbre: 'felt', meter: '3', icon: '💗', root: 233.08, tempo: [52, 62],
        scale: [0, 2, 4, 5, 7, 9, 11],
        // the long way round to the tonic: it keeps almost arriving and then not
        progs: [
            [[5, 'maj7'], [7, 'dom7'], [9, 'min7'], [4, 'min7']],
            [[0, 'maj9'], [4, 'min7'], [5, 'maj7'], [7, 'sus4']],
            [[9, 'min7'], [5, 'maj7'], [0, 'maj9'], [7, 'dom7']]
        ],
        melody: 0.8, arp: 0.45, bassOct: -2, bright: 2800
    },
    {
        id: 'space', drums: 'none', leadHold: true, timbre: 'glass', meter: '6', icon: '🌌', root: 130.81, tempo: [38, 46],
        scale: [0, 2, 5, 7, 9],
        // stacked fifths instead of thirds: no major, no minor, nothing to hold on to
        progs: [
            [[0, 'quintal'], [5, 'add9'], [10, 'quintal'], [3, 'add9']],
            [[0, 'add9'], [2, 'quintal'], [7, 'add9'], [0, 'quintal']]
        ],
        melody: 0.4, arp: 0.35, bassOct: -1, bright: 3200
    },
    {
        id: 'vampire', drums: 'waltz', leadHold: true, timbre: 'bell', meter: '3', icon: '🦇', root: 207.65, tempo: [44, 54], octave: 0,
        scale: [0, 1, 4, 5, 7, 8, 11],
        // harmonic minor with a raised seventh, and a minor chord carrying a major
        // seventh: courteous, old, and not quite alive
        progs: [
            [[0, 'minMaj7'], [8, 'maj7'], [7, 'dom7'], [0, 'min7']],
            [[0, 'minMaj7'], [3, 'aug'], [5, 'min7'], [7, 'dom7']],
            [[0, 'min11'], [11, 'halfdim'], [8, 'maj7s11'], [7, 'dom7']]
        ],
        melody: 0.5, arp: 0.6, bassOct: -2, bright: 1600
    },
    {
        id: 'horror', drums: 'none', leadHold: false, timbre: 'wood', meter: '5', icon: '🩸', root: 116.54, tempo: [30, 40], octave: 0,
        scale: [0, 1, 3, 6, 7, 8],
        // Almost no movement: the same dread returns, and the one step it takes is a
        // semitone, which is the smallest and least reassuring step there is.
        progs: [
            [[0, 'dread'], [0, 'dread'], [1, 'cluster'], [0, 'tritone']],
            [[0, 'tritone'], [6, 'far'], [0, 'dread'], [0, 'dread']],
            [[0, 'cluster'], [0, 'dread'], [11, 'tritone'], [0, 'dread']]
        ],
        // no melody at all, and the chord is struck rather than spread: horror is what
        // you hear in the gaps, so the gaps have to be longer than the notes
        melody: 0, arp: 0.18, bassOct: -1, bright: 700, horror: true
    },
    {
        id: 'curious', drums: 'walk', leadHold: false, timbre: 'wood', meter: '4', icon: '🔍', root: 246.94, tempo: [70, 84],
        scale: [0, 2, 3, 5, 7, 9, 10],
        progs: [
            [[0, 'min7'], [5, 'dom7'], [10, 'maj7'], [3, 'maj7']],
            [[0, 'min6'], [7, 'dom7'], [0, 'min7'], [5, 'min7']]
        ],
        melody: 0.65, arp: 0.8, bassOct: -2, bright: 2000
    }
];

/* Which mood a room gets when you have not chosen one. Same idea as the ambience:
   read the room's own words. Cats and cafés are warm; morgues are not. */

export const MUS_HINTS = [
    // Romance goes first on purpose: two people on a balcony "under the stars" is not
    // a space scene, and the word alone would have stolen it. The specific beats the
    // atmospheric — everywhere in this list.
    // Action before scenery: a chase down an alley is a chase, and the word
    // "alley" alone was handing every fight to the noir pile.
    ['survival', ['quarantine', 'infected', 'outbreak', 'safe room', 'checkpoint', 'containment', 'facility', 'bunker',
        'карантин', 'заражён', 'заражен', 'вспышк', 'убежищ', 'бункер', 'объект', 'комплекс', 'изолят']],
    ['woodland', ['forest', 'wood', 'grove', 'thicket', 'glade', 'clearing', 'pine', 'elven',
        'лесн', 'в лесу', 'лес,', 'лес.', 'лес ', 'чащ', 'бор ', 'роща', 'полян', 'ельник', 'дубрав', 'эльф']],   // not bare 'лес': it lives inside 'лестница' and was stealing every staircase
    ['quest', ['road', 'trail', 'village', 'town square', 'inn yard', 'caravan', 'guild', 'harbour town', 'market',
        'дорог', 'тропа', 'деревн', 'посёлок', 'поселок', 'караван', 'гильди', 'ярмарк', 'торжищ', 'путь']],
    // Danger before tension: a cellar is a place, being hunted is what is happening,
    // and the place was winning every chase that took place in one.
    ['danger', ['danger', 'hunted', 'stalked', 'cornered', 'trap', 'alarm', 'they are coming', 'closing in',
        // stems, not whole words: "загнали" and "загнан" are the same event, and the
        // longer form was the only one this list knew
        'опасн', 'преслед', 'выслеж', 'загнал', 'загнан', 'ловушк', 'тревог', 'за тобой', 'за ней', 'за ним',
        'настиг', 'зажат', 'в угол', 'бежать', 'убега', 'спасай', 'нашли тебя', 'учуял']],
    ['tense', ['fight', 'chase', 'duel', 'ambush', 'battle', 'escape', 'pursuit', 'combat', 'raid',
        'dungeon', 'cellar', 'prison', 'lair',
        'драк', 'погон', 'схватк', 'дуэл', 'засад', 'сражен', 'побег', 'бой', 'бегств', 'облав',
        'подземел', 'подвал', 'тюрьм', 'темниц', 'логов']],
    ['intimate', ['intimacy', 'embrace', 'alone together', 'close together', 'breath', 'bedchamber', 'after the night',
        'близост', 'наедине', 'вдвоём', 'вдвоем', 'объят', 'дыхан', 'касан', 'опочивальн', 'после ночи']],
    ['romance', ['balcony', 'terrace', 'boudoir', 'candlelit', 'waltz', 'first kiss', 'confession',
        'балкон', 'террас', 'тераcс', 'беседк', 'свидан', 'при свеч', 'вальс', 'вдвоём', 'вдвоем', 'признан']],
    // Blood is not on this list: a crime scene has blood in it far more often than a
    // vampire does, and noir was losing every murder to the bats.
    ['horror', ['horror', 'zombie', 'infected', 'corpse', 'butcher', 'lab', 'quarantine', 'morgue',
        'abandoned', 'derelict', 'flesh', 'monster', 'creature', 'mansion', 'basement lab',
        'ужас', 'зомби', 'заражён', 'заражен', 'труп', 'бойн', 'карантин', 'морг', 'мертвец',
        'заброшен', 'плоть', 'монстр', 'тварь', 'лаборатор ужас', 'особняк', 'резидент']],
    ['vampire', ['vampire', 'coffin', 'fang', 'nosferatu', 'moonlit', 'undead', 'sire',
        'вампир', 'гроб', 'клык', 'упыр', 'полнолун', 'нежить', 'бессмертн']],
    // No bare "stars" and no bare "ship": one belongs to any night sky, the other to
    // the sea. Only what could not be anywhere else.
    ['space', ['spaceship', 'starship', 'space station', 'orbit', 'nebula', 'airlock', 'cockpit',
        'observator', 'zero gravity', 'the void',
        'космос', 'косми', 'орбит', 'туманност', 'шлюз', 'рубк', 'обсерватор', 'невесомост', 'звездолёт', 'звездолет']],
    ['noir', ['crime', 'murder', 'morgue', 'alley', 'interrogat', 'evidence', 'убийств', 'преступ', 'морг', 'переул', 'допрос', 'улик', 'притон']],
    ['curious', ['study', 'library', 'archive', 'laborator', 'office', 'workshop', 'кабинет', 'библиотек', 'архив', 'лаборатор', 'контор', 'мастерск']],
    // not bare 'cat' or 'tea': a cat-like movement is not a cat cafe, and a room is not
    // a tearoom because somebody moved like a cat in it
    ['cafe', ['cafe', 'café', 'coffee', 'teahouse', 'tearoom', 'bakery', 'parlour', 'parlor', 'cat cafe', 'kitten',
        'кафе', 'кофей', 'чайн', 'пекарн', 'кондитер', 'лавк', 'кошач', 'кот']],
    ['tender', ['bedroom', 'garden', 'bath', 'nursery', 'boudoir', 'спальн', 'сад', 'ванн', 'детск', 'будуар', 'оранжере']],
    ['grand', ['hall', 'ballroom', 'cathedral', 'throne', 'manor', 'palace', 'зал', 'бальн', 'собор', 'трон', 'помест', 'дворец', 'усадьб']],
    ['sad', ['grave', 'ruin', 'hospital', 'rain', 'могил', 'руин', 'больниц', 'кладбищ', 'дожд']]
];


export function musPickMood(sub, locName, blockName) {
    // A piece pinned from the library wins over everything; then one the model wrote
    // for this room; then a mood chosen by hand; then the words.
    if (sub && sub.music) {
        if (sub.music.mood === 'pin' && sub.music.pin) {
            const e = musPinned(sub.music.pin);
            if (e && e.piece) return e.piece;
        }
        if (sub.music.rolled) return sub.music.rolled;
        if (sub.music.mood === 'ai' && sub.music.ai) return sub.music.ai;
        if (sub.music.mood && sub.music.mood !== 'auto') {
            const m = MUS_MOODS.find(x => x.id === sub.music.mood);
            if (m) return m;
        }
    }
    const hay = [sub && sub.name, sub && sub.desc, locName, blockName].filter(Boolean).join(' ').toLowerCase();
    for (const [id, words] of MUS_HINTS) {
        if (words.some(w => wordHit(hay, w))) return MUS_MOODS.find(m => m.id === id);
    }
    return MUS_MOODS.find(m => m.id === 'tender');
}

/* ---------- the instrument ----------
   A struck tone: two sine partials and a fifth, all decaying fast. Closer to a
   celesta or music box than a piano, which is exactly the register these scenes
   live in — and it stays out of the way of the room noise underneath. */
/* Every piece used one instrument — the same four partials, the same fast decay —
   so a waltz in a cellar and a lullaby in a nursery came out sounding like siblings.
   Five voices now, differing in what harmonics they carry, how hard they start and
   how long they hold. Each mood has its own, and the model may ask for another. */

export const TIMBRES = {
    celesta: { parts: [[1, 1], [2, 0.28], [3, 0.1], [4.2, 0.05]], attack: 0.012, decayMul: 1.0 },
    felt: { parts: [[1, 1], [2, 0.12], [2.99, 0.04]], attack: 0.03, decayMul: 1.35 },   // muffled upright
    harp: { parts: [[1, 1], [2, 0.45], [3, 0.22], [5, 0.08]], attack: 0.004, decayMul: 0.7 },
    bell: { parts: [[1, 1], [2.76, 0.35], [5.4, 0.15], [8.1, 0.06]], attack: 0.006, decayMul: 1.8 },
    glass: { parts: [[1, 1], [3, 0.3], [6, 0.12], [9, 0.05]], attack: 0.02, decayMul: 1.5 },
    wood: { parts: [[1, 1], [1.5, 0.2], [2, 0.1]], attack: 0.002, decayMul: 0.45 }        // dry, short
};


export function musVoice(freq, when, dur, level, bright, timbre) {
    const ctx = MUS.ctx;
    const T = TIMBRES[timbre] || TIMBRES.celesta;
    const d = dur * T.decayMul;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(level, when + T.attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + d);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(bright, when);
    lp.frequency.exponentialRampToValueAtTime(Math.max(400, bright * 0.35), when + d);

    // A bell carries partials at 2.76x, 5.4x and 8.1x the note. On a dark setting those
    // land far above the filter and come through as a thin beep with a hum under it —
    // which is exactly what a low, threatening piece must not sound like. Anything that
    // would sit above the tone's own colour is simply not played.
    T.parts.filter(([mult]) => freq * mult <= bright * 1.4).forEach(([mult, amp]) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = freq * mult;
        const og = ctx.createGain(); og.gain.value = amp;
        o.connect(og).connect(g);
        o.start(when); o.stop(when + d + 0.05);
    });
    g.connect(lp).connect(MUS.gain);
}


export function musPad(freqs, when, dur, level) {
    const ctx = MUS.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(level, when + dur * 0.35);
    g.gain.linearRampToValueAtTime(0, when + dur);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    freqs.forEach(f => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 1.004;
        o.connect(g); o2.connect(g);
        o.start(when); o2.start(when);
        o.stop(when + dur + 0.1); o2.stop(when + dur + 0.1);
    });
    g.connect(lp).connect(MUS.gain);
}

/* ---------- one bar at a time ---------- */
/* ============================================================
   THE MUSIC ENGINE, SECOND ATTEMPT
   ------------------------------------------------------------
   The first one produced ambient wash, and the reason was structural, not a matter
   of presets. Five things were missing, and all five are here now:

     · a MOTIF — a short phrase that comes back. Music is memorable because it
       repeats itself; a fresh random walk every bar is what "aimless" sounds like.
     · a PULSE — drums. Not decoration: without a beat there is nothing to feel.
     · a LEAD that holds. Every note used to be struck and left to decay, so the
       melody read as someone poking keys. A sustained voice sings instead.
     · a BASS that moves — root, fifth, passing notes, not one note per bar.
     · FORM — an A section and a B section that answer each other, and come back.

   Everything is still synthesised: no files, no downloads, no licences.
   ============================================================ */


export const MUS2 = {
    motif: null,        // the phrase, as scale degrees with lengths
    section: 'A',
    barInSec: 0,
    secLen: 4,
    density: 1,         // rises through a section and drops at its start
    lastLead: null
};

/* ---------- a phrase worth repeating ----------
   Short, mostly stepwise, with one leap and one held note. Built once per piece and
   then varied, which is the difference between a tune and a noodle. */

export function musMakeMotif(rng, scaleLen, energetic) {
    const n = energetic ? (4 + Math.floor(rng() * 3)) : (3 + Math.floor(rng() * 3));
    const out = [];
    let deg = 2 + Math.floor(rng() * 3);
    const lens = energetic ? [0.5, 0.5, 0.5, 1, 0.25] : [1, 1, 0.5, 1.5, 2];
    for (let i = 0; i < n; i++) {
        const leap = rng() < 0.22;
        deg += leap ? (rng() < 0.5 ? 3 : -3) : (rng() < 0.55 ? 1 : -1);
        deg = Math.max(0, Math.min(scaleLen * 2 - 1, deg));
        out.push({ deg, len: lens[Math.floor(rng() * lens.length)] });
    }
    out[out.length - 1].len = energetic ? 1 : 2;     // phrases end on something longer
    return out;
}

// The same phrase, moved and bent. Repetition alone is dull; repetition with a small
// change is what a listener recognises AND stays interested in.

export function musVaryMotif(motif, rng, shift, mode) {
    return motif.map((n, i) => {
        let deg = n.deg + shift;
        if (mode === 'invert') deg = motif[0].deg + shift - (n.deg - motif[0].deg);
        if (mode === 'tail' && i === motif.length - 1) deg += (rng() < 0.5 ? 1 : -1);
        return { deg, len: n.len * (mode === 'stretch' ? 1.5 : 1) };
    });
}

/* ---------- a voice that holds ----------
   Two detuned saws through a low-pass with a real attack and release, plus a slow
   vibrato once the note has settled. This is the singing line; the struck celesta
   stays for arpeggios and accompaniment. */
// The lead ignored the timbre entirely — every piece sang with the same pair of saws,
// which is why they all sounded like siblings no matter what the model chose. Now the
// voice IS the timbre, and three of them do not sustain at all: a harp, a bell and a
// wood block are struck, and pretending otherwise made everything drone.

export const LEAD = {
    celesta: { waves: ['triangle', 'sine'], vib: 0.004, cut: 1.5, sustain: true },
    felt: { waves: ['sine', 'triangle'], vib: 0.003, cut: 0.9, sustain: true },
    glass: { waves: ['sine', 'sine'], vib: 0.007, cut: 1.8, sustain: true },
    harp: { sustain: false },
    bell: { sustain: false },
    wood: { sustain: false }
};

export function musLeadHolds(timbre) { return (LEAD[timbre] || LEAD.celesta).sustain !== false; }


export function musLead(freq, when, dur, level, bright, timbre) {
    const L = LEAD[timbre] || LEAD.celesta;
    const ctx = MUS.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(level, when + 0.05);
    g.gain.setValueAtTime(level, when + Math.max(0.08, dur - 0.12));
    g.gain.linearRampToValueAtTime(0.0001, when + dur);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(4000, bright * L.cut), when);
    lp.Q.value = 1.2;

    const vib = ctx.createOscillator(); vib.frequency.value = 5.2;
    const vibG = ctx.createGain(); vibG.gain.value = 0;
    vibG.gain.setValueAtTime(0, when);
    vibG.gain.linearRampToValueAtTime(freq * L.vib, when + Math.min(0.35, dur * 0.5));
    vib.connect(vibG);

    [1, 1.006].forEach((det, i) => {
        const o = ctx.createOscillator();
        o.type = L.waves[i];
        o.frequency.value = freq * det;
        vibG.connect(o.frequency);
        const og = ctx.createGain(); og.gain.value = i ? 0.45 : 0.55;
        o.connect(og).connect(g);
        o.start(when); o.stop(when + dur + 0.08);
    });
    vib.start(when); vib.stop(when + dur + 0.08);
    g.connect(lp).connect(MUS.gain);
}

/* ---------- percussion ----------
   A kick is a pitch falling fast; a hat is filtered noise cut short; a snare is both.
   Cheap to make and the single biggest difference between "ambient" and "a piece". */

export function musKick(when, level) {
    const ctx = MUS.ctx;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(120, when);
    o.frequency.exponentialRampToValueAtTime(42, when + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.18);
    o.connect(g).connect(MUS.gain);
    o.start(when); o.stop(when + 0.2);
}

export function musHat(when, level, open) {
    const ctx = MUS.ctx;
    const len = Math.floor(ctx.sampleRate * (open ? 0.16 : 0.045));
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, open ? 2 : 4);
    const src = ctx.createBufferSource(); src.buffer = b;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
    const g = ctx.createGain(); g.gain.value = level;
    src.connect(hp).connect(g).connect(MUS.gain);
    src.start(when);
}

export function musSnare(when, level) {
    const ctx = MUS.ctx;
    const len = Math.floor(ctx.sampleRate * 0.14);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = ctx.createBufferSource(); src.buffer = b;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = level;
    src.connect(bp).connect(g).connect(MUS.gain);
    src.start(when);
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 185;
    const og = ctx.createGain();
    og.gain.setValueAtTime(level * 0.5, when);
    og.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
    o.connect(og).connect(MUS.gain);
    o.start(when); o.stop(when + 0.1);
}

// Which pattern a piece uses. Slow, heavy moods get almost nothing; a town or a
// comedy gets a proper backbeat.

export const DRUMS = {
    none: null,
    soft: { kick: [0], hat: [0.5, 1.5, 2.5, 3.5], snare: [], lvl: 0.10 },
    walk: { kick: [0, 2], hat: [0.5, 1, 1.5, 2.5, 3, 3.5], snare: [2], lvl: 0.13 },
    drive: { kick: [0, 1.5, 2.5], hat: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], snare: [1, 3], lvl: 0.16 },
    waltz: { kick: [0], hat: [1, 2], snare: [], lvl: 0.10 }
};


export function musDrumBar(m, t0, beat, beats) {
    const kit = DRUMS[m.drums || 'none'];
    if (!kit) return;
    const lvl = kit.lvl * (MUS2.density || 1);
    kit.kick.forEach(b => { if (b < beats) musKick(t0 + b * beat, lvl); });
    kit.snare.forEach(b => { if (b < beats) musSnare(t0 + b * beat, lvl * 0.75); });
    kit.hat.forEach(b => { if (b < beats) musHat(t0 + b * beat, lvl * 0.32, false); });
}

// Rhythm was the other half of the sameness: every bar was four beats with the bass
// on one and the chord spread evenly across it. A waltz, a limping six-eight and a
// bar of almost nothing make two pieces in the same key sound unrelated.

export const METERS = { '4': 4, '3': 3, '6': 3, '5': 5 };

export const FIGURES = [
    [0, 0.5, 1, 1.5],          // even
    [0, 0.75, 1.5, 2.25],      // lilting
    [0, 0.25, 1, 2],           // front-loaded
    [0, 1, 1.5, 3],            // sparse and late
    [0, 0.5, 0.75, 2, 2.5]     // a small run
];


export function musBar() {
    if (!MUS.live) return;
    const m = MUS.mood, r = MUS.rng, ctx = MUS.ctx;
    if (!MUS.bpm) MUS.bpm = m.tempo[0] + r() * (m.tempo[1] - m.tempo[0]);
    const beat = 60 / MUS.bpm;
    const beats = METERS[String(m.meter || '4')] || 4;
    const barLen = beat * beats;
    const t0 = ctx.currentTime + 0.08;

    /* ---- form: A A B A, and the density lifts across each section ---- */
    if (MUS2.barInSec >= MUS2.secLen) {
        MUS2.barInSec = 0;
        MUS2.section = MUS2.section === 'A' ? (r() < 0.6 ? 'A2' : 'B') : 'A';
    }
    const sec = MUS2.section;
    MUS2.density = 0.75 + (MUS2.barInSec / Math.max(1, MUS2.secLen)) * 0.45;

    const [deg, kind] = MUS.prog[MUS.degree % MUS.prog.length];
    const chord = CH[kind] || CH.maj7;
    const rootHz = m.root * Math.pow(2, deg / 12);
    const notes = chord.map(iv => rootHz * Math.pow(2, iv / 12));

    /* ---- horror keeps its own empty bar ---- */
    if (m.horror) {
        if (r() < 0.55) musVoice(notes[Math.floor(r() * notes.length)] * (r() < 0.5 ? 1 : 0.5),
            t0 + beat * (r() * 2), barLen * (1.2 + r()), 0.10, 620, m.timbre);
        if (r() < 0.2) {
            const src = ctx.createBufferSource();
            const len = Math.floor(ctx.sampleRate * (0.5 + r() * 0.7));
            const b = ctx.createBuffer(1, len, ctx.sampleRate);
            const d = b.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / len);
            src.buffer = b;
            const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
            bp.frequency.value = 300 + r() * 1500; bp.Q.value = 9;
            const g = ctx.createGain(); g.gain.value = 0.05 + r() * 0.05;
            src.connect(bp).connect(g).connect(MUS.gain);
            src.start(t0 + r() * beat * 2);
        }
        MUS.degree++; MUS.bar++; MUS2.barInSec++;
        MUS.timer = setTimeout(musBar, barLen * 1000);
        return;
    }

    // Calm is decided before anything is played: no beat driving it, and slow.
    const calm = (m.drums === 'none' || m.drums === 'soft') && MUS.bpm < 76;

    /* ---- drums ---- */
    musDrumBar(m, t0, beat, beats);

    /* ---- bass that moves ----
       Root, then the fifth or a passing tone. One note per bar was half the reason
       nothing ever felt like it was going anywhere. */
    const bassF = rootHz * Math.pow(2, m.bassOct);
    if (calm) {
        musLead(bassF, t0, barLen * 0.95, 0.10, 560);
    } else {
    musVoice(bassF, t0, beat * 0.9, 0.20, 620, 'felt');
    if (beats >= 4) {
        musVoice(bassF, t0 + beat * 2, beat * 0.8, 0.15, 620, 'felt');
        if (r() < 0.5) musVoice(notes[2] * Math.pow(2, m.bassOct), t0 + beat * 3, beat * 0.7, 0.12, 620, 'felt');
    } else if (r() < 0.7) {
        musVoice(notes[2] * Math.pow(2, m.bassOct), t0 + beat * (beats - 1), beat * 0.7, 0.12, 620, 'felt');
    }
    }

    /* ---- accompaniment ----
       A calm piece is one with no beat driving it, and there the plucked scatter is
       exactly what made romance sound mechanical: a chord chopped into equal pieces,
       bar after bar. Those pieces hold the chord instead, softly, and let it breathe. */
    if (calm) {
        notes.slice(0, 3).forEach((f, i) => {
            musLead(f, t0 + i * beat * 0.18 + r() * 0.04, barLen * (0.9 + r() * 0.25),
                0.055 * MUS2.density, Math.min(2200, m.bright));
        });
        if (r() < 0.5) musVoice(notes[notes.length - 1] * 2, t0 + beat * (1 + r()), beat * 2, 0.05, m.bright, m.timbre);
    } else if (r() < m.arp) {
        const order = sec === 'B' ? notes.slice().reverse() : notes;
        const step = beats >= 4 ? 0.5 : 1;
        order.forEach((f, i) => {
            const at = (i * step + (sec === 'A2' ? 0.5 : 0)) * beat;
            if (at >= barLen - beat * 0.1) return;
            musVoice(f, t0 + at, beat * 1.1, 0.085 * MUS2.density, m.bright, m.timbre);
        });
    }

    /* ---- the tune ----
       The motif, moved to sit on the current chord, and varied a little each time it
       comes back. The B section answers with the same shape inverted. */
    if (m.melody > 0.05 && MUS2.motif) {
        // Literal repetition every bar is what turns a motif into a beep. The phrase
        // still returns, but each return is displaced, stretched or has its tail bent.
        const shift = sec === 'B' ? 2 : (sec === 'A2' ? 1 : 0);
        const modes = [null, 'tail', 'stretch', 'tail'];
        const mode = sec === 'B' ? 'invert' : modes[MUS.degree % modes.length];
        const phrase = musVaryMotif(MUS2.motif, r, shift, mode);
        const sc = m.scale;
        let at = (MUS.degree % 3 === 1) ? 0.5 : 0;      // the phrase does not always start on one
        for (const n of phrase) {
            if (at >= beats) break;
            // Octave placement is part of the mood: a threat sings in the register it
            // threatens from. Bright moods sit an octave up, dark ones stay down.
            const oct = (typeof m.octave === 'number') ? m.octave : 1;
            const semi = sc[((n.deg % sc.length) + sc.length) % sc.length] + 12 * (oct + Math.floor(n.deg / sc.length));
            const f = m.root * Math.pow(2, semi / 12);
            // Rubato, gently: a played phrase never lands exactly on the grid, and
            // that tiny drift is most of what separates "performed" from "sequenced".
            const dur = n.len * beat * (calm ? 1.25 : 0.95);
            const drift = calm ? (r() - 0.5) * 0.09 : 0;
            if (r() < m.melody + 0.25) {
                const when = t0 + at * beat + drift;
                if (m.leadHold !== false && musLeadHolds(m.timbre) && (n.len >= 1 || calm))
                    musLead(f, when, dur, calm ? 0.12 : 0.13, m.bright, m.timbre);
                else musVoice(f, when, dur, 0.15, m.bright, m.timbre);
            }
            at += n.len;
        }
    }

    MUS.degree++; MUS.bar++; MUS2.barInSec++;
    if (MUS.degree % (MUS.prog.length * 2) === 0 && r() < 0.35) {
        MUS.prog = m.progs[Math.floor(r() * m.progs.length)];
    }
    MUS.timer = setTimeout(musBar, barLen * 1000);
}


export function musStop(fade) {
    MUS.live = false;
    if (MUS.timer) { clearTimeout(MUS.timer); MUS.timer = null; }
    if (fade && MUS.gain && MUS.ctx) MUS.gain.gain.setTargetAtTime(0.0001, MUS.ctx.currentTime, 0.35);
}


export function musStart(sub, locName, blockName) {
    const s = settings.ambience || {};
    // The controls have to be refreshed on every path through here, including the two
    // early exits below. They were only refreshed from the reroll and mood handlers,
    // so walking into a room left them invisible — and there is no way to reach the
    // reroll button when the reroll button is what is hidden.
    if (!s.enabled || s.music === false) { musStop(); musUpdateBadge(); return; }
    if (!ambEnsureCtx()) { musUpdateBadge(); return; }
    MUS.ctx = AMB.ctx;
    if (!MUS.gain) {
        MUS.gain = MUS.ctx.createGain();
        MUS.gain.connect(AMB.master);
    }
    MUS.gain.gain.setTargetAtTime((s.musicVol ?? 55) / 100, MUS.ctx.currentTime, 0.5);

    const mood = musPickMood(sub, locName, blockName);
    const seed = (sub && sub.music && sub.music.seed) || musSeedFrom(sub);
    // Identity is id + stamp + seed. Comparing the id alone meant every composed piece
    // was "ai" and every pinned one "saved", so a new one was mistaken for the one
    // already playing and never started.
    if (MUS.live && MUS.mood && MUS.mood.id === mood.id
        && (MUS.mood.stamp || 0) === (mood.stamp || 0) && MUS.seed === seed) { musUpdateBadge(); return; }

    musStop();
    MUS.mood = mood; MUS.seed = seed;
    MUS.rng = musRng(seed);
    MUS.bpm = 0;
    MUS2.section = 'A'; MUS2.barInSec = 0; MUS2.secLen = 4;
    MUS2.motif = musMakeMotif(MUS.rng, (mood.scale || [0, 2, 4, 7, 9]).length,
        (mood.tempo && mood.tempo[0] >= 72) || (mood.drums === 'drive'));
    MUS.prog = mood.progs[Math.floor(MUS.rng() * mood.progs.length)];
    MUS.degree = 0; MUS.lastMel = 3; MUS.bar = 0;
    MUS.live = true;
    if (MUS.gain) {
        MUS.gain.gain.cancelScheduledValues(MUS.ctx.currentTime);
        MUS.gain.gain.setValueAtTime(0.0001, MUS.ctx.currentTime);
        MUS.gain.gain.setTargetAtTime((s.musicVol ?? 55) / 100, MUS.ctx.currentTime + 0.15, 0.6);
    }
    musBar();
    musUpdateBadge();
    if (settings.debug) console.log('[RPG Map] music:', mood.id, 'seed', seed);
}


export function musSeedFrom(sub) {
    const str = (sub && sub.name) || 'room';
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) || 1;
}

// "Not this one" — a new seed on the same room, remembered so it stays changed.
/* The dice used to change only the seed, which re-rolled the melody's wandering and
   nothing else — same chords, same key, same tempo, same drums. That is why it read
   as "the same piece starting again". It now rebuilds the piece itself: a new key, a
   reordered progression, a different tempo, and often another instrument and beat.
   No request is made — this is all local arithmetic on what is already playing. */

export function musMutate(base, rng) {
    const p = JSON.parse(JSON.stringify({
        id: base.id, root: base.root, tempo: base.tempo, scale: base.scale, progs: base.progs,
        melody: base.melody, arp: base.arp, bassOct: base.bassOct, bright: base.bright,
        horror: !!base.horror, timbre: base.timbre, meter: base.meter, drums: base.drums,
        leadHold: base.leadHold, name: base.name
    }));
    p.id = 'rolled'; p.icon = '🎲'; p.stamp = Date.now();

    // a different key — a fourth, a fifth, a third away, never the same one
    const steps = [2, 3, 4, 5, 7, 8, 9];
    p.root = base.root * Math.pow(2, steps[Math.floor(rng() * steps.length)] / 12);
    if (p.root > 400) p.root /= 2;
    if (p.root < 100) p.root *= 2;

    // the same chords, entered from somewhere else, sometimes shortened
    const prog = (base.progs && base.progs[0]) ? base.progs[0].slice() : [[0, 'min7'], [7, 'dom7']];
    const cut = Math.floor(rng() * prog.length);
    let rolled = prog.slice(cut).concat(prog.slice(0, cut));
    if (rolled.length > 3 && rng() < 0.4) rolled = rolled.slice(0, rolled.length - 1);
    p.progs = [rolled];

    const mid = (base.tempo[0] + base.tempo[1]) / 2;
    const t = Math.max(30, Math.min(120, mid * (0.82 + rng() * 0.4)));
    p.tempo = [Math.round(t * 0.97), Math.round(t * 1.03)];

    // stay inside the family: a struck instrument stays struck, a singing one sings
    const struck = ['wood', 'harp', 'bell'], sung = ['celesta', 'felt', 'glass'];
    const fam = struck.includes(base.timbre) ? struck : sung;
    if (rng() < 0.7) p.timbre = fam[Math.floor(rng() * fam.length)];

    if (!base.horror && rng() < 0.6) {
        const kits = base.drums === 'none' ? ['none', 'soft'] : ['soft', 'walk', 'drive', 'waltz'];
        p.drums = kits[Math.floor(rng() * kits.length)];
        if (p.drums === 'waltz') p.meter = '3';
        else if (p.meter === '3' && rng() < 0.5) p.meter = '4';
    }
    p.bright = Math.max(400, Math.min(4000, base.bright * (0.8 + rng() * 0.5)));
    p.arp = Math.max(0, Math.min(1, base.arp + (rng() - 0.5) * 0.35));
    return p;
}


export function musReroll() {
    const sub = mapState.activeSubloc;
    if (!sub) return;
    if (!sub.music) sub.music = { mood: 'auto', seed: 0 };
    sub.music.seed = (Math.random() * 4294967295) >>> 0;
    const base = musPickMood(sub);
    if (base) sub.music.rolled = musMutate(base, musRng(sub.music.seed));
    saveMapState();
    musStop(true);
    musStart(sub);
    musUpdateBadge();
}


export function musSetMood(id) {
    const sub = mapState.activeSubloc;
    if (!sub) return;
    if (!sub.music) sub.music = { mood: 'auto', seed: 0 };
    delete sub.music.rolled;   // a deliberate choice clears the dice
    sub.music.mood = id;
    saveMapState();
    musStop(true);
    musStart(sub);
    musUpdateBadge();
}

// The room's own sound, chosen by hand. Auto reads the description; anything else
// simply plays, because sometimes you want rain indoors.

export function ambRefreshPicker() {
    const sel = document.getElementById('rpg-amb-pick');
    if (!sel) return;
    const s = settings.ambience || {};
    if (!s.enabled) { sel.style.display = 'none'; return; }
    sel.style.display = '';
    const sub = mapState.activeSubloc || null;
    if (!sub) {
        if (sel.dataset.sig !== 'noroom') {
            sel.innerHTML = `<option value="auto">${t('mus_noroom')}</option>`;
            sel.dataset.sig = 'noroom';
        }
        sel.disabled = true;
        return;
    }
    sel.disabled = false;
    if (document.activeElement === sel) return;
    const cur = sub.ambience || 'auto';
    const aiPick = sub.ambienceAI;
    const aiLabel = aiPick && aiPick !== 'off'
        ? (AMB_PROFILES.find(p => p.id === aiPick) || {}).icon + ' ' + t(aiPick === 'room' ? 'amb_room_p' : 'amb_' + aiPick)
        : (aiPick === 'off' ? t('amb_none') : '');
    const html = `<option value="auto">${t('amb_auto')}${aiLabel ? ' — ' + escapeHtml(aiLabel) : ''}</option>`
        + `<option value="off">➖ ${t('amb_none')}</option>`
        + AMB_PROFILES.map(p => `<option value="${p.id}">${p.icon} ${t(p.id === 'room' ? 'amb_room_p' : 'amb_' + p.id)}</option>`).join('');
    const sig = html + '|' + cur;
    if (sel.dataset.sig !== sig) { sel.innerHTML = html; sel.dataset.sig = sig; }
    sel.value = cur;
}

// Words instead of a list. The engine has fifteen palettes; saying "a clock, rain
// outside" is faster than finding them, and it is the same brief the composer reads.

export async function ambAskBrief() {
    const sub = mapState.activeSubloc;
    if (!sub) { toastr.info(t('mus_noroom')); return; }
    const myChat = getContext().chatId;
    const val = prompt(t('amb_brief_ask'), sub.ambienceBrief || '');
    if (val === null) return;
    sub.ambienceBrief = String(val).trim().slice(0, 200);
    // Match the words against every palette's own keywords, then against its name.
    if (!sub.ambienceBrief) {
        sub.ambience = 'auto';
    } else {
        const hay = sub.ambienceBrief.toLowerCase();
        let hit = AMB_PROFILES.find(p => p.words.some(w => wordHit(hay, w)));
        if (!hit) hit = AMB_PROFILES.find(p => hay.includes(String(t(p.id === 'room' ? 'amb_room_p' : 'amb_' + p.id)).toLowerCase()));
        // No word matched — that used to mean the pencil silently did nothing. Ask the
        // model; it only has to pick one name from a list, so it is a tiny call.
        if (!hit && apiKey()) {
            try {
                const ids = AMB_PROFILES.map(p => p.id).concat('off');
                const out = await callAI(
                    'You choose the background sound of a room. Reply with ONE word from this list and nothing else:\n'
                    + ids.join(', ') + '\n"off" means silence.',
                    'The author wants: ' + sub.ambienceBrief + '\nThe room: ' + [sub.name, sub.desc].filter(Boolean).join(' — '));
                const pickId = String((out && (out.ambience || out.sound || out.answer || out.id)) || '').trim().toLowerCase();
                if (pickId === 'off') { sub.ambience = 'off'; hit = true; }
                else { const mm = AMB_PROFILES.find(pp => pp.id === pickId); if (mm) hit = mm; }
            } catch (e) { console.warn('[RPG Map] ambience pick failed', e); }
        }
        if (hit && hit !== true) sub.ambience = hit.id;
        else if (!hit) toastr.info(t('amb_nomatch'));
    }
    if (!ownsChat(myChat)) return;   // the pick belongs to the chat that asked for it
    saveMapState();
    AMB.current = '';
    ambPlayFor(sub);
    ambRefreshPicker();
}


export function ambSetProfile(id) {
    const sub = mapState.activeSubloc;
    if (!sub) return;
    sub.ambience = id;
    saveMapState();
    if (id === 'off') { ambStop(); ambUpdateBadge(null); }
    else { AMB.current = ''; ambPlayFor(sub); }
    ambRefreshPicker();
}


export function musRefreshControls() {
    const s = settings.ambience || {};
    // Two rules learned the hard way:
    //  · never hide a control that is the only way to bring the others back;
    //  · never assume there is an active room. In a chat where nothing has been
    //    entered yet there is none, and reading .music off it threw, which killed
    //    the whole redraw and took the strip with it.
    const on = !!s.enabled;
    const sub = mapState.activeSubloc || null;
    const music = (sub && sub.music) || {};
    const show = (id, visible) => {
        const el = document.getElementById(id);
        if (el) el.style.display = visible ? '' : 'none';
        return el;
    };

    ambRefreshPicker();
    show('rpg-amb-brief', on && !!sub);
    show('rpg-mus-reroll', on && !!sub);
    show('rpg-mus-compose', on && !!sub);
    show('rpg-mus-save', on && !!sub);
    show('rpg-mus-del', on && !!sub && music.mood === 'pin');

    const brf = show('rpg-mus-brief', on && !!sub);
    if (brf && sub) {
        brf.style.opacity = music.brief ? '1' : '0.55';
        brf.title = music.brief ? t('mus_brief_now', { text: music.brief }) : t('mus_brief');
    }

    const sel = document.getElementById('rpg-mus-mood');
    if (!sel) return;
    sel.style.display = on ? '' : 'none';
    if (!on) return;
    if (!sub) {
        // The list stays on screen so the strip does not collapse, but it has nothing
        // to act on until you step into a room.
        const html = `<option value="auto">${t('mus_noroom')}</option>`;
        if (sel.dataset.sig !== 'noroom') { sel.innerHTML = html; sel.dataset.sig = 'noroom'; }
        sel.disabled = true;
        return;
    }
    sel.disabled = false;
    if (document.activeElement === sel) return;

    const cur = music.mood || 'auto';
    const lib = musLibrary();
    const html = `<option value="auto">${t('mus_auto')}</option>`
        + (music.ai ? `<option value="ai">🎼 ${escapeHtml(music.ai.name || t('mus_ai'))}</option>` : '')
        + MUS_MOODS.map(m => `<option value="${m.id}">${m.icon} ${t('mus_' + m.id)}</option>`).join('')
        + (lib.length ? `<optgroup label="${t('mus_lib')}">` + lib.map(p => `<option value="pin:${p.id}">⭐ ${escapeHtml(p.name)}</option>`).join('') + '</optgroup>' : '');
    const want = (cur === 'pin' && music.pin) ? ('pin:' + music.pin) : cur;
    const sig = html + '|' + want;
    if (sel.dataset.sig !== sig) { sel.innerHTML = html; sel.dataset.sig = sig; }
    sel.value = want;
}


export const NOTE_HZ = { c: 261.63, 'c#': 277.18, db: 277.18, d: 293.66, 'd#': 311.13, eb: 311.13, e: 329.63, f: 349.23, 'f#': 369.99, gb: 369.99, g: 392.00, 'g#': 415.30, ab: 415.30, a: 440.00, 'a#': 466.16, bb: 466.16, b: 493.88 };

export const ROMAN = { i: 0, ii: 2, iii: 4, iv: 5, v: 7, vi: 9, vii: 11 };


export function musNoteToHz(name) {
    const k = String(name || '').trim().toLowerCase().replace(/\s/g, '');
    const hz = NOTE_HZ[k];
    if (!hz) return null;
    return hz / 2;   // an octave down: this is accompaniment, not a solo
}

export function musDegree(d) {
    if (typeof d === 'number' && isFinite(d)) return ((Math.round(d) % 12) + 12) % 12;
    const s = String(d || '').trim().toLowerCase().replace(/[^ivb#]/g, '');
    const flat = s.includes('b') ? -1 : 0;
    const sharp = s.includes('#') ? 1 : 0;
    const r = ROMAN[s.replace(/[b#]/g, '')];
    if (r === undefined) return null;
    return ((r + flat + sharp) % 12 + 12) % 12;
}

export const musClamp = (v, lo, hi, dflt) => {
    const n = Number(v);
    return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : dflt;
};

/* Everything the model sends passes through here, and nothing else does. */

export function musSanitize(raw, fallback) {
    if (!raw || typeof raw !== 'object') return null;

    const root = musNoteToHz(raw.root) || fallback.root;

    let scale = Array.isArray(raw.scale)
        ? raw.scale.map(n => Math.round(Number(n))).filter(n => isFinite(n) && n >= 0 && n <= 11)
        : [];
    scale = [...new Set(scale)].sort((a, b) => a - b);
    if (scale.length < 3 || scale.length > 8) scale = fallback.scale;
    if (scale[0] !== 0) scale = [0, ...scale.filter(n => n !== 0)];

    const chords = [];
    // the same chord written other ways: {"degree":"V","quality":"dom7"} or "V dom7"
    const asPair = c => {
        if (Array.isArray(c)) return c;
        if (c && typeof c === 'object') return [c.degree ?? c.numeral ?? c.roman ?? c.root ?? c.chord, c.quality ?? c.type ?? c.kind ?? c.chord_type];
        if (typeof c === 'string') { const m = c.trim().match(/^([ivIV]+|[1-7])\s*[-:/ ]\s*([a-z0-9]+)$/); if (m) return [m[1], m[2]]; }
        return c;
    };
    if (Array.isArray(raw.chords)) {
        for (const c0 of raw.chords) {
            const c = asPair(c0);
            if (!Array.isArray(c) || c.length < 2) continue;
            const d = musDegree(c[0]);
            const kind = String(c[1] || '').trim();
            if (d === null || !CH[kind]) continue;      // an unknown chord name is dropped, not guessed at
            chords.push([d, kind]);
            if (chords.length >= 6) break;
        }
    }
    if (chords.length < 2) return null;                 // not enough to build a progression on

    const TIM_OK = ['celesta', 'felt', 'harp', 'bell', 'glass', 'wood'];
    const MET_OK = ['4', '3', '6', '5'];
    const DRM_OK = ['none', 'soft', 'walk', 'drive', 'waltz'];
    const AMB_OK = ['rain', 'fire', 'sea', 'crowd', 'night', 'cave', 'wind', 'room', 'none'];
    const amb = AMB_OK.includes(String(raw.ambience || '').trim().toLowerCase())
        ? String(raw.ambience).trim().toLowerCase() : null;

    return {
        id: 'ai',
        icon: '🎼',
        ambience: amb,
        timbre: TIM_OK.includes(String(raw.timbre || '').trim().toLowerCase()) ? String(raw.timbre).trim().toLowerCase() : 'celesta',
        meter: MET_OK.includes(String(raw.meter || '').trim()) ? String(raw.meter).trim() : '4',
        drums: DRM_OK.includes(String(raw.drums || '').trim().toLowerCase()) ? String(raw.drums).trim().toLowerCase() : 'soft',
        leadHold: true,
        root,
        tempo: (() => { const t = musClamp(raw.tempo, 30, 120, 60); return [Math.round(t * 0.94), Math.round(t * 1.06)]; })(),
        scale,
        progs: [chords],
        melody: musClamp(raw.melody, 0, 1, 0.5),
        arp: musClamp(raw.arp, 0, 1, 0.7),
        bassOct: -2,
        bright: musClamp(raw.bright, 400, 4000, 1800),
        horror: musClamp(raw.melody, 0, 1, 0.5) === 0 && musClamp(raw.bright, 400, 4000, 1800) < 900,
        name: String(raw.name || '').slice(0, 60),
        why: String(raw.why || '').slice(0, 200)
    };
}

/* (1.10.6) A story told from old to new, cut to fit, must lose its OLD end. Several
   places joined the latest messages oldest-first and then kept the first N characters —
   with long roleplay replies that was the scene of two or three answers ago, and the
   newest message, where you actually are, was the part cut off. */

export function keepEnd(text, max) {
    const s = String(text || '');
    if (s.length <= max) return s;
    let cut = s.slice(s.length - max);
    const br = cut.search(/\n|\s/);                    // start on a whole word
    if (br > 0 && br < 80) cut = cut.slice(br + 1);
    return '…' + cut;
}

export function musSceneText(n) {
    try {
        const chat = getContext().chat || [];
        return keepEnd(chat.slice(-Math.max(1, n || 1))
            .filter(m => m && !m.is_system)
            .map(m => `${m.name || ''}: ${String(m.mes || '').replace(/\s+/g, ' ').trim()}`)
            .join('\n'), 2500);
    } catch (e) { return ''; }
}


export let musComposing = false;


export async function musCompose(sub, silent) {
    if (musComposing) return null;
    const myChat = getContext().chatId;   // the request outlives the chat it was made in
    if (!apiKey()) { if (!silent) toastr.warning(t('mus_nokey')); return null; }
    const room = [sub && sub.name, sub && sub.desc].filter(Boolean).join(' — ') || t('default_room');
    const fallback = musPickMood(sub);
    musComposing = true;
    musSetBusy(true);
    try {
        const prompt = (settings.ambience && settings.ambience.prompt) || MUS_DEFAULT_PROMPT;
        const sys = prompt
            .replace(/\{lang\}/g, settings.language === 'ru' ? 'Russian' : 'English')
            .replace(/\{room\}/g, room)
            .replace(/\{scene\}/g, musSceneText((settings.ambience && settings.ambience.sceneLines) ?? 1) || '(no scene yet)')
            .replace(/\{brief\}/g, (sub && sub.music && sub.music.brief) || '')
            .replace(/\{previous\}/g, (() => {
                const a = sub && sub.music && sub.music.ai;
                if (!a) return '';
                return `tempo ${Math.round((a.tempo[0] + a.tempo[1]) / 2)}, timbre ${a.timbre}, meter ${a.meter}, drums ${a.drums}, bright ${a.bright}, name "${a.name || ''}"`;
            })());
        /* A local model got it right on the third press: once the JSON came out cut short (no room was
           asked for the answer), once wrapped or with a chord the code does not know. Now it gets room,
           and the same request is asked up to three times until a piece can be built from it. */
        const piece = await callAIShaped(sys, room, raw => musSanitize(raw, fallback), 'music', { maxTokens: 1200 });
        if (!ownsChat(myChat)) return null;   // chat switched while the model was writing
        if (!piece) { if (!silent) toastr.warning(t('mus_badjson')); return null; }
        if (!sub.music) sub.music = {};
        sub.music.mood = 'ai';
        piece.stamp = Date.now();             // makes every fresh piece a different one to the player

        // The model may choose the room's sound too — but only where you have not.
        // A hand-picked effect is a decision, and a decision must not be quietly
        // overwritten every time a new piece is written.
        const chosenByHand = sub.ambience && sub.ambience !== 'auto';
        if (piece.ambience && !chosenByHand) {
            sub.ambienceAI = piece.ambience === 'none' ? 'off' : piece.ambience;
            AMB.current = '';
            try { ambPlayFor(sub); } catch (e) { }
        }
        sub.music.ai = piece;                 // kept on the room: composed once, not every entry
        saveMapState();
        // The name comes from the model and toastr renders HTML: a stray tag or quote
        // would break the layout, and worse.
        if (!silent) toastr.success(piece.name ? `🎼 ${escapeHtml(piece.name)}` : t('mus_composed'));
        if (settings.debug) console.log('[RPG Map] composed:', piece);
        return piece;
    } catch (e) {
        console.error('[RPG Map] compose failed', e);
        if (!silent) toastr.error(t('mus_failed'));
        return null;
    } finally {
        musComposing = false;
        musSetBusy(false);
    }
}

// A few words from you beat any amount of guessing from the room's description:
// you know the scene is tender, the walls do not.

export async function musAskBrief() {
    const sub = mapState.activeSubloc;
    if (!sub) { toastr.info(t('mus_noroom')); return; }
    const myChat = getContext().chatId;
    const cur = (sub.music && sub.music.brief) || '';
    const val = prompt(t('mus_brief_ask'), cur);
    if (val === null) return;
    if (!sub.music) sub.music = {};
    delete sub.music.rolled;   // a new brief replaces any dice roll
    sub.music.brief = String(val).trim().slice(0, 300);
    saveMapState();
    if (!sub.music.brief) { musRefreshControls(); return; }
    const piece = await musCompose(sub, false);
    if (!ownsChat(myChat)) return;
    if (piece) { musStop(true); musStart(sub); musUpdateBadge(); }
}


export function musSetBusy(on) {
    const el = document.getElementById('rpg-mus-compose');
    if (el) el.textContent = on ? '⏳' : '🎼';
}

/* ============================================================
   THE LIBRARY
   A piece you liked is just a handful of numbers. Save it, name it, and pin it to
   any room — the same evening music in the same café, every time you walk in.
   ============================================================ */

export function musLibrary() {
    const a = settings.ambience || (settings.ambience = {});
    if (!Array.isArray(a.library)) a.library = [];
    return a.library;
}


export function musSaveCurrent() {
    if (!MUS.mood) { toastr.info(t('mus_nothing')); return; }
    const suggested = MUS.mood.name || t('mus_' + MUS.mood.id) || t('mus_piece');
    const name = prompt(t('mus_saveas'), suggested);
    if (name === null) return;
    const lib = musLibrary();
    lib.push({
        id: 'p' + Date.now().toString(36),
        name: String(name).trim().slice(0, 60) || suggested,
        seed: MUS.seed,
        piece: {
            root: MUS.mood.root, tempo: MUS.mood.tempo, scale: MUS.mood.scale,
            progs: MUS.mood.progs, melody: MUS.mood.melody, arp: MUS.mood.arp,
            bassOct: MUS.mood.bassOct, bright: MUS.mood.bright, horror: !!MUS.mood.horror,
            icon: MUS.mood.icon || '⭐', id: 'saved'
        }
    });
    if (lib.length > 60) lib.splice(0, lib.length - 60);
    saveSettings();
    toastr.success(t('mus_saved'));
    musRefreshControls();
}


export function musPinned(id) {
    return musLibrary().find(p => p.id === id) || null;
}


export function musUsePiece(id) {
    const sub = mapState.activeSubloc;
    const entry = musPinned(id);
    if (!sub || !entry) return;
    if (entry.piece) entry.piece.stamp = entry.piece.stamp || (parseInt(id.slice(1), 36) || 1);
    if (!sub.music) sub.music = {};
    delete sub.music.rolled;   // a deliberate choice clears the dice
    sub.music.mood = 'pin';
    sub.music.pin = id;
    sub.music.seed = entry.seed || musSeedFrom(sub);
    saveMapState();
    musStop(true);
    musStart(sub);
    musUpdateBadge();
}


export function musDeletePiece(id) {
    const lib = musLibrary();
    const i = lib.findIndex(p => p.id === id);
    if (i < 0) return;
    if (!confirm(t('mus_del_ask', { name: lib[i].name }))) return;
    lib.splice(i, 1);
    // Any room still pointing at it must fall back, or it would play nothing forever.
    (mapState.maps || []).forEach(map => (map.blocks || []).forEach(b => (b.locations || []).forEach(l => (l.sublocs || []).forEach(sb => {
        if (sb.music && sb.music.pin === id) { sb.music.mood = 'auto'; delete sb.music.pin; }
    }))));
    saveSettings(); saveMapState();
    const sub = mapState.activeSubloc;
    if (sub) { musStop(true); musStart(sub); }
    musUpdateBadge();
    toastr.info(t('mus_deleted'));
}


export function musDeleteCurrent() {
    const sub = mapState.activeSubloc;
    if (sub && sub.music && sub.music.mood === 'pin' && sub.music.pin) musDeletePiece(sub.music.pin);
}


export function musUpdateBadge() {
    const el = document.getElementById('rpg-mus-badge');
    if (!el) return;
    const s = settings.ambience || {};
    if (!s.enabled) { el.style.display = 'none'; musRefreshControls(); return; }
    if (s.music === false || !MUS.mood) {
        el.style.display = '';
        el.textContent = '🔇';
        el.style.opacity = '0.5';
        el.title = t('mus_off');
        musRefreshControls();
        return;
    }
    el.style.opacity = '1';
    el.style.display = '';
    el.textContent = MUS.mood.icon;
    el.title = t('mus_now', { what: t('mus_' + MUS.mood.id) });
    musRefreshControls();
}



export function ambToggleFromBadge() {
    // This used to flip the master switch, which took the music down with it and hid
    // every control on the strip. It is the ROOM's sound and nothing else.
    const s = settings.ambience || (settings.ambience = {});
    s.room = s.room === false;
    saveSettings();
    ambSetVolumes();
    $('#rpg-amb-room').prop('checked', s.room !== false);
    ambUpdateBadge(AMB_PROFILES.find(p => p.id === AMB.current));
    musRefreshControls();
}

/* ------------------------------------------------------------
   BORROWED CREDENTIALS
   An empty key here falls back to Tavern RPG Engine's, so the same key does
   not have to be pasted into every module. Own settings win only when BOTH
   key and model are filled — a key without a model cannot make a request on
   its own, and half-borrowing would send it to the wrong endpoint.
   Nothing about what is sent or how anything is generated changes here.
   ------------------------------------------------------------ */



/* ------------------------------------------------------------
   STRICT JSON MODE
   response_format is an OpenAI parameter, not a standard one. KoboldCpp turns it
   into a grammar constraint that forbids anything but an object — a model that
   opens with "[" then cannot finish and bails out with EOS after a few tokens.
   Local backends therefore do not get it. Nothing is lost: the reply is pulled out
   with a regex that finds the first object in any text, preamble or code fence
   included, which is why the request works without the parameter at all.
   ------------------------------------------------------------ */
