import { wordHit } from '../core/utils.js';
import { settings } from '../core/state.js';
import { t } from '../locales/i18n.js';

export const AMB = {
    ctx: null,
    master: null,
    roomGain: null,
    padGain: null,
    nodes: [],          // everything currently making sound, so it can be stopped
    padTimer: null,
    current: '',        // which profile is playing
    started: false
};

/* ---------- the palettes ----------
   Keywords are matched against the room's name and description in both languages.
   First match wins, so the more specific profiles are listed first. */

export const AMB_PROFILES = [
    {
        id: 'rain', icon: '🌧️',
        words: ['rain', 'storm', 'downpour', 'drizzle', 'wet street', 'дожд', 'ливень', 'гроз', 'моросит', 'слякоть'],
        scale: [0, 3, 5, 7, 10], root: 174.61,   // F minor pentatonic — grey and patient
        build: (a) => [a.noise('pink', 0.040, 950, 0.7), a.noise('white', 0.006, 3600, 0.4), a.drip(0.035, 4.2)]
    },
    {
        id: 'fire', icon: '🔥',
        words: ['fire', 'hearth', 'fireplace', 'candle', 'forge', 'kiln', 'огон', 'камин', 'очаг', 'свеч', 'горн', 'кузн', 'печ'],
        scale: [0, 2, 4, 7, 9], root: 196.00,    // G major pentatonic — warm
        build: (a) => [a.noise('brown', 0.10, 900, 0.8), a.crackle(0.16)]
    },
    {
        id: 'sea', icon: '🌊',
        words: ['sea', 'ocean', 'shore', 'harbour', 'harbor', 'dock', 'pier', 'gull', 'ship', 'море', 'морск', 'океан', 'берег', 'гаван', 'причал', 'пристан', 'чайк', 'корабл', 'палуб'],   // not 'мор': it swallowed 'мороз'
        scale: [0, 2, 5, 7, 9], root: 146.83,    // D — open and rolling
        build: (a) => [a.surf(0.085), a.noise('pink', 0.022, 800, 0.5)]
    },
    {
        id: 'crowd', icon: '🍺',
        words: ['tavern', 'inn', 'market', 'bazaar', 'ballroom', 'party', 'crowd', 'feast', 'таверн', 'трактир', 'рынок', 'базар', 'бальн', 'бал ', 'толп', 'пир', 'кабак', 'зал'],
        scale: [0, 2, 4, 7, 9], root: 220.00,
        build: (a) => [a.murmur(0.09), a.noise('brown', 0.04, 500, 0.5)]
    },
    {
        id: 'forest', icon: '🌲',
        words: ['forest', 'wood', 'grove', 'thicket', 'glade', 'trail', 'pine', 'oak',
            'лесн', 'в лесу', 'лес,', 'лес.', 'лес ', 'чащ', 'бор ', 'роща', 'полян', 'тропа', 'ельник', 'дубрав'],
        scale: [0, 2, 5, 7, 9], root: 155.56,
        build: (a) => [a.leaves(0.075), a.birds(0.05), a.creak(0.07)]
    },
    {
        id: 'night', icon: '🦗',
        // no 'forest'/'лес' here: the woodland palette is more specific and was losing
        // every wooded path to a generic night
        words: ['night', 'garden', 'meadow', 'field', 'ноч', 'сад', 'луг', 'парк'],
        scale: [0, 2, 3, 7, 8], root: 164.81,    // E minor-ish — still and cool
        build: (a) => [a.noise('pink', 0.05, 700, 0.4), a.crickets(0.09)]
    },
    {
        id: 'cave', icon: '💧',
        words: ['cave', 'cellar', 'crypt', 'dungeon', 'tunnel', 'catacomb', 'vault', 'пещер', 'подвал', 'погреб', 'склеп', 'подземел', 'туннел', 'катакомб', 'темниц'],
        scale: [0, 1, 5, 7, 8], root: 110.00,    // low and airless
        build: (a) => [a.noise('brown', 0.07, 320, 0.9), a.drip(0.09, 6.5)]
    },
    {
        id: 'wind', icon: '🌬️',
        words: ['mountain', 'cliff', 'tower', 'battlement', 'moor', 'plain', 'desert', 'roof', 'гор', 'скал', 'башн', 'стен', 'пустош', 'равнин', 'пустын', 'крыш', 'чердак'],
        scale: [0, 2, 4, 7, 11], root: 130.81,
        build: (a) => [a.wind(0.055)]
    },
    {
        id: 'storm', icon: '⛈️',
        words: ['thunder', 'lightning', 'tempest', 'gale', 'гроз', 'гром', 'молни', 'бур', 'шторм', 'ураган'],
        scale: [0, 2, 3, 7, 8], root: 138.59,
        build: (a) => [a.noise('pink', 0.05, 900, 0.7), a.rumble(0.11, 13), a.drip(0.03, 3.6)]
    },
    {
        id: 'clock', icon: '🕰️',
        words: ['clock', 'study at night', 'waiting room', 'parlour', 'часы', 'маятник', 'приёмн', 'приемн', 'ожидан', 'гостин'],
        scale: [0, 2, 4, 7, 9], root: 174.61,
        build: (a) => [a.noise('brown', 0.05, 400, 0.6), a.tick(0.045, 1.0)]
    },
    {
        id: 'birds', icon: '🐦',
        words: ['morning', 'dawn', 'orchard', 'terrace', 'balcony', 'утр', 'рассвет', 'сад утром', 'террас', 'балкон', 'опушк'],
        scale: [0, 2, 4, 7, 9], root: 196.00,
        build: (a) => [a.noise('pink', 0.04, 900, 0.4), a.birds(0.07)]
    },
    {
        id: 'river', icon: '🏞️',
        words: ['river', 'stream', 'brook', 'waterfall', 'well', 'fountain', 'рек', 'ручей', 'поток', 'водопад', 'колодец', 'фонтан', 'мельниц'],
        scale: [0, 2, 5, 7, 9], root: 164.81,
        build: (a) => [a.swell(0.11, 1700, 0.14, 500), a.noise('white', 0.02, 3600, 0.4)]
    },
    {
        id: 'machine', icon: '⚙️',
        words: ['engine', 'boiler', 'factory', 'mill', 'generator', 'ship below', 'lab', 'мотор', 'котельн', 'завод', 'фабрик', 'генератор', 'машинн', 'лаборатор', 'трюм'],
        scale: [0, 1, 3, 6, 8], root: 110.00,
        build: (a) => [a.drone(0.045, 62), a.noise('brown', 0.06, 380, 0.7)]
    },
    {
        id: 'bells', icon: '🔔',
        words: ['church', 'chapel', 'cathedral', 'monastery', 'bell tower', 'церк', 'часовн', 'собор', 'монастыр', 'колокол', 'звонниц'],
        scale: [0, 2, 4, 7, 11], root: 146.83,
        build: (a) => [a.noise('brown', 0.05, 300, 0.9), a.bells(0.10)]
    },
    {
        id: 'snow', icon: '❄️',
        words: ['snow', 'winter', 'frost', 'blizzard', 'ice', 'снег', 'зим', 'мороз', 'метел', 'вьюг', 'лёд', 'лед '],
        scale: [0, 2, 3, 7, 10], root: 155.56,
        build: (a) => [a.wind(0.08), a.noise('white', 0.012, 2200, 0.3)]
    },
    {
        id: 'street', icon: '🐎',
        words: ['street', 'lane', 'square', 'cobble', 'carriage', 'coach', 'cab', 'market street', 'boulevard',
            'улиц', 'мостов', 'площад', 'булыжн', 'карет', 'экипаж', 'извозчик', 'бульвар', 'переулок днём'],
        scale: [0, 2, 4, 7, 9], root: 174.61,
        // hooves and iron-rimmed wheels on stone, with voices too far off to make out
        build: (a) => [a.noise('brown', 0.045, 520, 0.6), a.hooves(0.09), a.murmur(0.045)]
    },
    {
        id: 'traffic', icon: '🚗',
        words: ['traffic', 'highway', 'motorway', 'city street', 'downtown', 'intersection', 'siren',
            'трасс', 'шоссе', 'проспект', 'перекрёст', 'перекрест', 'центр город', 'сирен', 'машин'],
        scale: [0, 1, 3, 7, 8], root: 116.54,
        build: (a) => [a.drone(0.03, 48), a.passby(0.10), a.noise('brown', 0.05, 420, 0.6)]
    },
    {
        id: 'pad', icon: '🎐',
        // The old drone, kept on purpose: sometimes a scene wants air under it and
        // nothing that sounds like a place. Chosen by hand or by the model, never by
        // accident — it used to play under everything and muddy every piece.
        words: [],
        scale: [0, 2, 5, 7, 9], root: 146.83,
        build: (a) => [a.swell(0.055, 620, 0.05, 260), a.noise('brown', 0.025, 300, 0.6)]
    },
    {
        id: 'room', icon: '🕯️',                  // the fallback: an interior, quiet
        words: [],
        scale: [0, 2, 4, 7, 9], root: 174.61,
        build: (a) => [a.noise('brown', 0.055, 420, 0.6)]
    }
];

/* Short Latin keys must match whole words. "cat" lives inside "cat-like" harmlessly,
   but also inside "delicate"; "ice" inside "voice"; "tea" inside "entertaining"; "well"
   inside "swell". Cyrillic keys stay substring matches on purpose — Russian inflects,
   so "лесн" has to catch "лесную", and its stems are long enough not to collide. */

export function ambPickProfile(sub, locName, blockName) {
    if (!sub) return null;
    // Your choice first, then the model's, then the words. "auto" means you have not
    // chosen, which is exactly when the model is allowed to.
    if (sub.ambience === 'off') return null;
    if (sub.ambience && sub.ambience !== 'auto') {
        return AMB_PROFILES.find(p => p.id === sub.ambience) || null;
    }
    if (sub.ambienceAI) {
        if (sub.ambienceAI === 'off') return null;
        const m = AMB_PROFILES.find(p => p.id === sub.ambienceAI);
        if (m) return m;
    }
    const hay = [sub.name, sub.desc, locName, blockName].filter(Boolean).join(' ').toLowerCase();
    for (const p of AMB_PROFILES) {
        if (!p.words.length) continue;
        if (p.words.some(w => wordHit(hay, w))) return p;
    }
    return AMB_PROFILES[AMB_PROFILES.length - 1];
}

/* ---------- the workshop ---------- */

export function ambTools(ctx, dest) {
    const now = () => ctx.currentTime;

    // Noise is the backbone of every natural sound. Two seconds of it, looped, with
    // the spectrum shaped by the type: white hisses, pink rustles, brown rumbles.
    function noiseBuffer(kind) {
        const len = ctx.sampleRate * 2;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, last = 0;
        for (let i = 0; i < len; i++) {
            const w = Math.random() * 2 - 1;
            if (kind === 'white') d[i] = w;
            else if (kind === 'pink') {
                b0 = 0.99765 * b0 + w * 0.0990460;
                b1 = 0.96300 * b1 + w * 0.2965164;
                b2 = 0.57000 * b2 + w * 1.0526913;
                d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.25;
            } else {
                last = (last + 0.02 * w) / 1.02;
                d[i] = last * 3.5;
            }
        }
        return buf;
    }

    function noise(kind, gain, cutoff, q) {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer(kind);
        src.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = q || 0.6;
        const g = ctx.createGain(); g.gain.value = gain;
        src.connect(f).connect(g).connect(dest);
        src.start();
        return { stop: () => { try { src.stop(); } catch (e) { } }, gain: g };
    }

    // Slow swells: the sea, and the breath of wind. One oscillator far below hearing
    // opens and closes a filter, which is what makes it sound alive rather than looped.
    function swell(gain, cutoff, rate, depth) {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer('pink'); src.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 0.9;
        const lfo = ctx.createOscillator(); lfo.frequency.value = rate;
        const lfoGain = ctx.createGain(); lfoGain.gain.value = depth;
        lfo.connect(lfoGain).connect(f.frequency);
        const g = ctx.createGain(); g.gain.value = gain;
        src.connect(f).connect(g).connect(dest);
        src.start(); lfo.start();
        return { stop: () => { try { src.stop(); lfo.stop(); } catch (e) { } }, gain: g };
    }
    const surf = (gain) => swell(gain, 700, 0.09, 420);
    const wind = (gain) => swell(gain, 900, 0.06, 620);

    // Scattered one-off events — a raindrop, a spark, a cricket. Scheduled with a
    // random gap so no pattern ever emerges.
    function scatter(make, minGap, maxGap) {
        let live = true, timer = null;
        const tick = () => {
            if (!live) return;
            try { make(); } catch (e) { }
            timer = setTimeout(tick, (minGap + Math.random() * (maxGap - minGap)) * 1000);
        };
        timer = setTimeout(tick, Math.random() * maxGap * 1000);
        return { stop: () => { live = false; clearTimeout(timer); } };
    }

    function ping(freq, gain, decay, type) {
        const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, now());
        g.gain.linearRampToValueAtTime(gain, now() + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, now() + decay);
        o.connect(g).connect(dest);
        o.start(); o.stop(now() + decay + 0.05);
    }

    const drip = (gain, gap) => scatter(() => {
        ping(700 + Math.random() * 900, gain * (0.5 + Math.random() * 0.5), 0.28);
    }, gap * 0.4, gap);

    const crackle = (gain) => scatter(() => {
        const src = ctx.createBufferSource();
        const len = Math.floor(ctx.sampleRate * 0.05);
        const b = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = b.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 5);
        src.buffer = b;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass';
        f.frequency.value = 900 + Math.random() * 2200; f.Q.value = 1.4;
        const g = ctx.createGain(); g.gain.value = gain * (0.3 + Math.random());
        src.connect(f).connect(g).connect(dest); src.start();
    }, 0.12, 0.9);

    const crickets = (gain) => scatter(() => {
        const base = 3800 + Math.random() * 900;
        for (let k = 0; k < 3; k++) setTimeout(() => ping(base, gain * 0.5, 0.045, 'triangle'), k * 70);
    }, 0.7, 3.2);

    // A crowd is not voices, it is the shape of voices: brown noise pushed through a
    // wandering band-pass until it reads as a room full of people two doors away.
    function murmur(gain) {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer('brown'); src.loop = true;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass';
        f.frequency.value = 480; f.Q.value = 1.1;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.23;
        const lg = ctx.createGain(); lg.gain.value = 190;
        lfo.connect(lg).connect(f.frequency);
        const g = ctx.createGain(); g.gain.value = gain;
        src.connect(f).connect(g).connect(dest);
        src.start(); lfo.start();
        return { stop: () => { try { src.stop(); lfo.stop(); } catch (e) { } }, gain: g };
    }

    // A low swell that arrives and leaves — distant thunder, or something heavy
    // moving elsewhere in the building.
    const rumble = (gain, gap) => scatter(() => {
        const src = ctx.createBufferSource();
        const len = Math.floor(ctx.sampleRate * (1.4 + Math.random() * 2.2));
        const b = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = b.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
            last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
            d[i] = last * 3.5 * Math.sin(Math.PI * i / len);
        }
        src.buffer = b;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160;
        const g = ctx.createGain(); g.gain.value = gain * (0.5 + Math.random());
        src.connect(f).connect(g).connect(dest); src.start();
    }, gap * 0.5, gap);

    // A steady tone with a slow wobble: machinery, a generator, a ship's engine.
    function drone(gain, freq) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq * 4; f.Q.value = 3;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
        const lg = ctx.createGain(); lg.gain.value = freq * 0.03;
        lfo.connect(lg).connect(o.frequency);
        const g = ctx.createGain(); g.gain.value = gain;
        o.connect(f).connect(g).connect(dest);
        o.start(); lfo.start();
        return { stop: () => { try { o.stop(); lfo.stop(); } catch (e) { } }, gain: g };
    }

    // Regular, unlike everything else here: a clock is unsettling precisely because
    // it does not vary.
    function tick(gain, period) {
        let live = true, k = 0;
        const step = () => {
            if (!live) return;
            ping(1400 + (k % 2) * 260, gain, 0.035, 'square');
            k++;
            setTimeout(step, period * 1000);
        };
        setTimeout(step, 200);
        return { stop: () => { live = false; } };
    }

    const birds = (gain) => scatter(() => {
        const base = 2200 + Math.random() * 1600;
        const n = 2 + Math.floor(Math.random() * 3);
        for (let k = 0; k < n; k++) setTimeout(() => ping(base * (1 + Math.random() * 0.25), gain, 0.09, 'sine'), k * 110);
    }, 1.6, 6.5);

    const bells = (gain) => scatter(() => {
        const f = 320 + Math.random() * 180;
        ping(f, gain, 2.4, 'sine');
        setTimeout(() => ping(f * 1.5, gain * 0.5, 1.9, 'sine'), 90);
    }, 14, 38);

    // Two beats close together, then a pause: a horse is not a metronome, and the
    // unevenness is what makes it read as an animal rather than a machine.
    const hooves = (gain) => scatter(() => {
        const n = 2 + Math.floor(Math.random() * 3);
        for (let k = 0; k < n; k++) setTimeout(() => {
            const src = ctx.createBufferSource();
            const len = Math.floor(ctx.sampleRate * 0.06);
            const b = ctx.createBuffer(1, len, ctx.sampleRate);
            const d = b.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
            src.buffer = b;
            const f = ctx.createBiquadFilter(); f.type = 'bandpass';
            f.frequency.value = 180 + Math.random() * 260; f.Q.value = 2.2;
            const g = ctx.createGain(); g.gain.value = gain * (0.6 + Math.random() * 0.5);
            src.connect(f).connect(g).connect(dest); src.start();
        }, k * (170 + Math.random() * 90));
    }, 1.1, 4.5);

    // Something drives past: a filter sweeping up and back down again.
    const passby = (gain) => scatter(() => {
        const src = ctx.createBufferSource();
        const dur = 1.6 + Math.random() * 1.4;
        const len = Math.floor(ctx.sampleRate * dur);
        const b = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = b.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
            last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
            d[i] = last * 3.5 * Math.sin(Math.PI * i / len);
        }
        src.buffer = b;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass';
        const now2 = ctx.currentTime;
        f.frequency.setValueAtTime(300, now2);
        f.frequency.linearRampToValueAtTime(1500, now2 + dur * 0.5);
        f.frequency.linearRampToValueAtTime(280, now2 + dur);
        const g = ctx.createGain(); g.gain.value = gain * (0.5 + Math.random() * 0.6);
        src.connect(f).connect(g).connect(dest); src.start();
    }, 2.5, 9);

    // Leaves: high noise that swells and settles, never steady.
    const leaves = (gain) => swell(gain, 2600, 0.11, 900);

    // A tree complaining somewhere behind you.
    const creak = (gain) => scatter(() => {
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        const w = ctx.currentTime, dur = 0.5 + Math.random() * 0.6;
        o.frequency.setValueAtTime(90 + Math.random() * 60, w);
        o.frequency.linearRampToValueAtTime(140 + Math.random() * 90, w + dur);
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 7;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, w);
        g.gain.linearRampToValueAtTime(gain, w + dur * 0.4);
        g.gain.linearRampToValueAtTime(0, w + dur);
        o.connect(f).connect(g).connect(dest);
        o.start(w); o.stop(w + dur + 0.05);
    }, 6, 20);

    return { noise, surf, wind, drip, crackle, crickets, murmur, ping, scatter, swell, rumble, drone, tick, birds, bells, hooves, passby, leaves, creak };
}

/* ---------- the pad ----------
   Three sine voices a fifth and an octave apart, fading in and out on their own
   clocks. Not a tune — a colour. Slow enough that you stop noticing it, which is
   the whole point of music under a scene. */

export function ambStartPad(profile) {
    const ctx = AMB.ctx;
    const voice = (semi, when, dur) => {
        const f = profile.root * Math.pow(2, semi / 12);
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 1.005; // gentle beating
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, when);
        g.gain.linearRampToValueAtTime(0.09, when + dur * 0.4);
        g.gain.linearRampToValueAtTime(0, when + dur);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
        o.connect(g); o2.connect(g); g.connect(lp).connect(AMB.padGain);
        o.start(when); o2.start(when); o.stop(when + dur + 0.1); o2.stop(when + dur + 0.1);
    };
    const step = () => {
        const t = ctx.currentTime + 0.1;
        const s = profile.scale;
        voice(s[Math.floor(Math.random() * s.length)], t, 9 + Math.random() * 5);
        voice(s[Math.floor(Math.random() * s.length)] + 12, t + 2 + Math.random() * 3, 8 + Math.random() * 4);
        if (Math.random() < 0.5) voice(s[0] - 12, t, 12);
    };
    step();
    AMB.padTimer = setInterval(step, 11000);
}

/* ---------- control ---------- */

export function ambStop() {
    AMB.nodes.forEach(n => { try { n && n.stop && n.stop(); } catch (e) { } });
    AMB.nodes = [];
    if (AMB.padTimer) { clearInterval(AMB.padTimer); AMB.padTimer = null; }
    // Voices already scheduled keep ringing on their own; drop the pad's gain so a
    // switched-off layer actually falls silent instead of finishing its last chord.
    if (AMB.padGain && AMB.ctx) {
        AMB.padGain.gain.cancelScheduledValues(AMB.ctx.currentTime);
        AMB.padGain.gain.setTargetAtTime(0.0001, AMB.ctx.currentTime, 0.2);
    }
    AMB.current = '';
}


export function ambSetVolumes() {
    if (!AMB.ctx) return;
    const s = settings.ambience || {};
    const master = Math.max(0, Math.min(1, (s.volume ?? 40) / 100));
    AMB.master.gain.setTargetAtTime(master, AMB.ctx.currentTime, 0.4);
    AMB.roomGain.gain.setTargetAtTime(s.room === false ? 0 : 1, AMB.ctx.currentTime, 0.4);
    AMB.padGain.gain.setTargetAtTime((s.padAlt === true && s.music === false) ? 0.55 : 0, AMB.ctx.currentTime, 0.4);
}

// Browsers refuse to make a sound until the person has clicked something. The context
// is therefore created on the first real interaction, not at load.

export function ambEnsureCtx() {
    if (AMB.ctx) { if (AMB.ctx.state === 'suspended') AMB.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    AMB.ctx = new AC();
    AMB.master = AMB.ctx.createGain();
    AMB.roomGain = AMB.ctx.createGain();
    AMB.padGain = AMB.ctx.createGain();
    AMB.roomGain.connect(AMB.master);
    AMB.padGain.connect(AMB.master);
    AMB.master.connect(AMB.ctx.destination);
    ambSetVolumes();
    return true;
}


export function ambPlayFor(sub, locName, blockName) {
    const s = settings.ambience || {};
    if (!s.enabled) { ambStop(); return; }
    const profile = ambPickProfile(sub, locName, blockName);
    if (!profile) { ambStop(); return; }
    if (!ambEnsureCtx()) return;
    if (AMB.current === profile.id) return;      // already the right air; do not restart it

    ambStop();
    AMB.current = profile.id;
    const tools = ambTools(AMB.ctx, AMB.roomGain);
    AMB.nodes = profile.build(tools) || [];
    // The pad is a second harmonic layer, and the composer is the first. Two of them
    // in different keys is what made every new piece sound like the old one still
    // droning underneath. The pad is therefore a stand-in for when music is off.
    // Opt-in, and only as a STAND-IN for music. It used to be on by default and to
    // start the moment music was switched off, so turning music off appeared to leave
    // music playing — which is exactly what it sounded like.
    if (s.padAlt === true && s.music === false) ambStartPad(profile);
    AMB.started = true;
    ambUpdateBadge(profile);
    if (settings.debug) console.log('[RPG Map] ambience:', profile.id);
}


export function ambCurrentProfileId() { return AMB.current; }
/* ============================================================
   MUSIC — written on the spot, not looped
   ------------------------------------------------------------
   The ambience above is texture: rain, fire, a crowd. This is the other thing —
   an actual piece, with chords underneath and a melody over them, in the manner
   of a visual novel: a celesta, a soft bass, a pad, nothing in a hurry.

   It is generated bar by bar, so it never reaches an end and never repeats a
   loop point. Twenty minutes or two hours, it simply keeps going, and the same
   room sounds a little different every evening.

   If a piece does not suit the scene, reroll it: the seed changes, and with it
   the progression, the melody's turns and the voicing. The choice is remembered
   on the room, so that café is always that café.
   ============================================================ */


export function ambUpdateBadge(profile) {
    const el = document.getElementById('rpg-amb-badge');
    if (!el) return;
    const s = settings.ambience || {};
    if (!s.enabled || s.room === false) {
        el.style.display = '';
        el.textContent = '🔈';
        el.style.opacity = '0.5';
        el.title = t('amb_off');
        return;
    }
    if (!profile) { el.style.display = 'none'; return; }
    el.style.display = '';
    el.style.opacity = '1';
    el.textContent = profile.icon;
    el.title = t('amb_now', { what: t(profile.id === 'room' ? 'amb_room_p' : 'amb_' + profile.id) });
}

// Ambience must never start on its own: browsers block sound until the person has
// clicked, and a room that begins humming unasked is worse than silence. The badge
// is that click.
