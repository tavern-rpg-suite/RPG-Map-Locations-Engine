import { extension_settings, getContext } from '../../../extensions.js';
import { extension_prompt_roles, setExtensionPrompt } from '../../../../script.js';
import { BRIEF_PROMPT_DEFAULT, DOOR_PROMPT_DEFAULT, DOOR_PROMPT_OWN, LETTER_PROMPT_DEFAULT, LETTER_PROMPT_OWN, WHERE_FREE_RULE, WHERE_PROMPT_DEFAULT } from './prompts.js';
import { escapeHtml, estTokens, isJunkText, mesHash } from './utils.js';
import { LETTERS_KEY, OVERHEARD_KEY, allRooms, bondsText, chronicleOf, findRoom, hooks, isFree, mapNameOf, mapState, multiMap, nameKey, ohSettings, overhearMode, ownsChat, personBase, placeBlock, playerRef, refMap, roomByName, roomsText, routineCovers, samePerson, saveMapState, saveSettings, sceneClock, setWhere, settings, whereCast, whereLabel, whereOf, whereState, whoIsIn } from './state.js';
import { t } from './i18n.js';
import { apiProblem, callAIShaped, describeAiError } from './api.js';
import { keepEnd } from './music.js';

export const OH_PRESETS = { main: { door: DOOR_PROMPT_DEFAULT, letter: LETTER_PROMPT_DEFAULT }, own: { door: DOOR_PROMPT_OWN, letter: LETTER_PROMPT_OWN } };
// the prompt in use: a chosen template, or your own text ("custom"; an empty field falls back)

export function ohPrompt(kind) {
    const oh = ohSettings();
    if (oh.preset === 'custom') {
        const v = kind === 'door' ? oh.doorPrompt : oh.letterPrompt;
        if (String(v || '').trim()) return v;
    }
    return (OH_PRESETS[oh.preset] || OH_PRESETS.main)[kind];
}


export function whereHiddenList() { return whereState().whereHidden.slice(); }

/* ---------- SEVERAL MAPS (1.10.5) ----------
   A room is a room ON A MAP. "Who is where" used to see only the map tab that was
   open: with the country house open, the Ashfords' city rooms did not exist — their list showed
   "with you" (a select with no matching room falls back to its first line), and the
   models were handed the country house's rooms only, so Leo carried tea from the city to Alex's
   bedroom. Every map now has an id; a place remembers its map; lists and prompts show
   all maps, each by name; the door is heard only on the same map, in the same building. */

export function whereOnTravel(prev, goingAlone, wasSolo) {
    whereState();
    const cast = whereCast().map(c => c.name);
    if (goingAlone) {
        // whoever was with you stays where you left them
        if (!prev) return;
        cast.forEach(n => { if (whereOf(n).kind === 'you') setWhere(n, { kind: 'room', room: prev.room, loc: prev.loc, block: prev.block, by: 'map', left: true }); });
    } else if (wasSolo) {
        // "call the character here": the ones you left come to you
        whereRejoin();
    }
}

export function whereRejoin() {
    whereCast().map(c => c.name).forEach(n => { const w = whereOf(n); if (w.left) setWhere(n, { kind: 'you', by: 'map' }); });
}

/* ---------- "Where is everyone?" ---------- */

export let whereBusy = false;

export let whereSince = 0;              // replies since the last automatic look

export async function whereAsk(silent = false) {
    if (whereBusy) return false;
    if (apiProblem()) { if (!silent) toastr.warning(apiProblem()); return false; }
    const oh = ohSettings();
    const ctx = getContext();
    const myChat = ctx.chatId;
    const cast = whereCast();
    if (!cast.length) { if (!silent) toastr.info(t('where_nobody')); return false; }
    whereBusy = true; whereSince = 0;
    $('#rpg-where-ask').addClass('busy').prop('disabled', true);
    try {
        const chat = (ctx.chat || []).filter(m => m && !m.is_system);
        const tail = chat.slice(-Math.max(4, oh.scan || 30))
            .map(m => `${m.name}: ${String(m.mes || '').replace(/\s+/g, ' ').trim().slice(0, 700)}`).join('\n\n');
        // a free one may cross to another map only when the chat names where they went
        const tailKey = nameKey(tail);
        const chatSaysTravel = (c, next) => [mapNameOf(next.map), next.loc, next.block].some(x => x && nameKey(x).length >= 3 && tailKey.includes(nameKey(x)));
        const roomsTxt = roomsText(allRooms());
        const me = playerRef();
        // the ones living their own lives may be placed even when the chat is silent about them —
        // unless their routine already says where they are at this part of the day
        // …and never someone who is with you: the model may only move them on the chat's word
        const freeNow = c => { const w = whereOf(c.name, cast); return isFree(c.name) && w.by !== 'you' && w.kind !== 'you' && !w.held && !routineCovers(c.name); };
        const known = cast.map(c => { const w = whereOf(c.name, cast); return `- ${c.name}${c.aliases.length ? ` (also: ${c.aliases.join(', ')})` : ''} — now noted: ${whereLabel(w)}${w.plan ? `; plans: ${w.plan.text}` : ''}${freeNow(c) ? ' [FREE]' : ''}`; }).join('\n');
        const free = cast.filter(freeNow).map(c => c.name);
        let sys = (String(oh.wherePrompt || '').trim() ? oh.wherePrompt : WHERE_PROMPT_DEFAULT);
        if (free.length) sys += `\n\n${WHERE_FREE_RULE}`;
        const clock = sceneClock();
        const personas = free.length ? await ohPersonas(free) : '';
        if (!ownsChat(myChat)) return false;
        const user = `CHARACTERS:\n${known}\n\n${free.length ? `WHO THE FREE ONES ARE:\n${personas}\n\n` : ''}KNOWN ROOMS:\n${roomsTxt || '(none)'}\n\nTHE PLAYER IS IN: ${me ? `${me.room}${me.loc ? ` (${me.loc})` : ''}${multiMap() && mapNameOf(me.map) ? ` — «${mapNameOf(me.map)}» map` : ''}` : 'unknown'}${clock ? `\n${clock}` : ''}\n\nLATEST MESSAGES:\n${tail}`;
        const list = await callAIShaped(sys, user, raw => {
            const arr = Array.isArray(raw) ? raw : (raw && (raw.where || raw.characters || raw.positions));
            return Array.isArray(arr) ? arr : null;
        }, 'where', { model: String(oh.model || '').trim() || undefined, maxTokens: 2000 });
        if (!ownsChat(myChat) || !list) return false;
        let moved = 0;
        const roomsAll = allRooms();
        // Living Scene's "Meanwhile": a cutaway reply shows others ELSEWHERE. Whoever was last seen in one
        // is not "with the player" on its word — the place it names wins, when the map knows that room.
        const cutSeen = {};      // nameKey -> place ('' when the cutaway gave none)
        for (const m of chat.slice(-Math.max(4, oh.scan || 30))) {
            const cut = m && m.extra && m.extra.rls_cutaway;
            const txt = nameKey(String(m && m.mes || ''));
            cast.forEach(c => {
                const keys = [c.name, ...c.aliases].map(nameKey).filter(k => k.length >= 2);
                const named = cut && Array.isArray(cut.names) && cut.names.some(n => keys.includes(nameKey(n)));
                if (named) cutSeen[nameKey(c.name)] = String(cut.place || '');
                else if (!cut && keys.some(k => txt.includes(k))) delete cutSeen[nameKey(c.name)];   // seen again in the player's scene
            });
        }
        list.forEach(e => {
            if (!e || typeof e !== 'object') return;
            const c = cast.find(x => nameKey(x.name) === nameKey(e.name)) || cast.find(x => x.aliases.some(a => nameKey(a) === nameKey(e.name)))
                || cast.find(x => e.name && samePerson(x.name, e.name)) || cast.find(x => nameKey(e.name) && nameKey(x.name).startsWith(nameKey(e.name)));
            if (!c) return;
            const cur = whereOf(c.name);
            if (cur.by === 'you') return;                       // your choice is pinned
            let next = null;
            const cutAt = cutSeen[nameKey(c.name)];
            if (cutAt !== undefined && (e.with_player === true || e.with_player === 'true')) {
                const r = cutAt ? roomByName(cutAt, roomsAll, refMap(cur) || '') : null;
                if (!r) return;                                 // a cutaway is not the player's room: leave them where they were
                e = { ...e, with_player: false, room: r.room };
            }
            if (e.with_player === true || e.with_player === 'true') next = { kind: 'you', by: 'model' };
            else if (e.room && String(e.room).trim()) {
                const r = roomByName(e.room, roomsAll, refMap(cur) || '');
                if (r) next = { kind: 'room', room: r.room, loc: r.loc, block: r.block, map: r.map, by: 'model' };
                else next = { kind: 'away', text: String(e.room).trim().slice(0, 80), by: 'model' };
            } else if (e.elsewhere && String(e.elsewhere).trim()) next = { kind: 'away', text: String(e.elsewhere).trim().slice(0, 80), by: 'model' };
            if (!next) return;
            // what they are doing there — kept for the free ones, shown in the list and sent to the door
            const doing = typeof e.doing === 'string' && !isJunkText(e.doing) ? e.doing.trim().slice(0, 200) : '';
            if (free.includes(c.name)) {
                next.by = 'life'; if (doing) next.doing = doing;
                // living their own life keeps them on their own map; crossing to another city
                // takes the story saying so (then they are not moved as "free" but by the chat)
                if (next.kind === 'room' && cur.kind === 'room' && refMap(cur) && next.map && next.map !== refMap(cur) && !chatSaysTravel(c, next)) return;
            }
            if (whereLabel(next) === whereLabel(cur) && next.kind === cur.kind && (next.doing || '') === (cur.doing || '')) return;
            setWhere(c.name, next); moved++;
        });
        saveMapState();
        if (!silent) toastr.info(moved ? t('where_updated', { n: moved }) : t('where_same'));
        hooks.onRefreshWorld?.();
        return true;
    } catch (e) {
        console.warn('[RPG Map] where failed', e);
        if (!silent) toastr.error(describeAiError(e));
        return false;
    } finally {
        whereBusy = false;
        $('#rpg-where-ask').removeClass('busy').prop('disabled', false);
    }
}

export let whereTickKey = '';

export function whereTick(id) {
    const oh = ohSettings();
    if (!settings.enabled || !oh.auto) return;
    // one reply counts once: a swipe or a regeneration of the same reply fires this again
    if (Number.isFinite(id)) { const k = `${getContext().chatId}#${id}`; if (k === whereTickKey) return; whereTickKey = k; }
    whereSince++;
    if (whereSince >= Math.max(2, oh.every || 10)) whereAsk(true);
}

/* ---------- the scene behind the door / the letter ---------- */

export const ohBusy = new Set();

export function briefKey(c) { return c.avatar ? `card:${c.avatar}` : `name:${personBase(c.name)}`; }

export function briefStamp(c) { return mesHash(c.desc) + ':v2'; }   // v2: looks and relationships always in
// the condensed card, if one exists for exactly this text

export function briefOf(c) {
    const b = (ohSettings().briefs || {})[briefKey(c)];
    return b && b.stamp === briefStamp(c) ? b.text : '';
}

export async function makeBrief(c) {
    const oh = ohSettings();
    const myChat = getContext().chatId;
    const sys = (String(oh.briefPrompt || '').trim() ? oh.briefPrompt : BRIEF_PROMPT_DEFAULT)
        .split('{LOOKS}').join('').split('{N}').join('250');
    const text = await callAIShaped(sys, `CHARACTER: ${c.name}\n\n${c.desc}`, raw => {
        const v = raw && typeof raw === 'object' ? (raw.brief || raw.text || raw.summary) : raw;
        return typeof v === 'string' && v.trim() && !isJunkText(v) ? v.trim() : null;
    }, 'brief', { model: String(oh.model || '').trim() || undefined, maxTokens: 2000 });
    if (!text) return '';
    if (!oh.briefs || typeof oh.briefs !== 'object') oh.briefs = {};
    oh.briefs[briefKey(c)] = { text, stamp: briefStamp(c), name: c.name, date: new Date().toISOString() };
    saveSettings();
    if (ownsChat(myChat) && $('#rpg-oh-briefs-n').length) $('#rpg-oh-briefs-n').text(Object.keys(oh.briefs).length);
    return text;
}
// appearance from Character Lens, when it has one and you want it

export function lensLooks(c) {
    try { return c.avatar ? String(extension_settings.character_lens?.cgProfiles?.[c.avatar]?.desc || '').trim() : ''; } catch (e) { return ''; }
}

export async function ohPersonas(names) {
    const oh = ohSettings();
    const cast = whereCast();
    const out = [];
    for (const n of names) {
        const c = cast.find(x => nameKey(x.name) === nameKey(n));
        if (!c || !c.desc) { out.push(`- ${n}`); continue; }
        let text = c.desc;
        if (oh.compress !== false && estTokens(c.desc) > (oh.compressOver || 400)) {
            text = briefOf(c);
            if (!text) {
                try { text = await makeBrief(c); } catch (e) { console.warn('[RPG Map] brief failed', e); }
                if (!text) text = c.desc;                         // condensing failed: the whole card, not a cut-off half
            }
        }
        const looks = lensLooks(c);                           // appearance from Character Lens, always when it has one
        out.push(`- ${n}: ${text.replace(/\s*\n\s*/g, ' ')}${looks && !text.includes(looks) ? ` Looks: ${looks}` : ''}`);
    }
    return out.join('\n');
}

export function ohPrevious(names, n = 2) {
    const keys = new Set(names.map(nameKey));
    return keepEnd(whereState().overheard.filter(o => (o.names || []).some(x => keys.has(nameKey(x)))).slice(-n)
        .map(o => o.kind === 'door'
            ? `[${o.place}] ` + (o.lines || []).map(l => l.who ? `${l.who}: ${l.say}` : `(${l.act})`).join(' / ')
            : `[${o.place}] ` + (o.paragraphs || []).join(' ')).join('\n'), 2500);
}

export function ohStoryTail() {
    const oh = ohSettings();
    return (getContext().chat || []).filter(m => m && !m.is_system).slice(-Math.max(4, oh.scan || 30))
        .map(m => `${m.name}: ${String(m.mes || '').replace(/\s+/g, ' ').trim().slice(0, 600)}`).join('\n\n').slice(-9000);
}
// one or two longer lines lose their end: you did not quite catch it

export function ohMuffle(lines) {
    if (!ohSettings().muffle) return lines;
    const says = lines.map((l, i) => ({ l, i })).filter(x => x.l.say && x.l.say.length > 40 && x.i > 0);
    const pickN = Math.min(says.length, says.length > 3 ? 2 : 1);
    for (let k = 0; k < pickN; k++) {
        const j = Math.floor(Math.random() * says.length);
        const { l } = says.splice(j, 1)[0];
        const words = l.say.split(' ');
        const keep = Math.max(3, Math.round(words.length * (0.55 + Math.random() * 0.15)));
        if (keep < words.length) l.cut = words.slice(0, keep).join(' ').length;
    }
    return lines;
}

export async function overhear(names, place, mode) {
    const key = `${mode}:${place.room || place.text}`;
    if (ohBusy.has(key)) return null;
    if (apiProblem()) { toastr.warning(apiProblem()); return null; }
    const oh = ohSettings();
    const myChat = getContext().chatId;
    ohBusy.add(key);
    showOverheard({ kind: mode, place: place.room || place.text, names, loading: true });
    try {
        let entry = null;
        const personas = await ohPersonas(names);
        if (!ownsChat(myChat)) return null;
        const clock = sceneClock();
        const doing = names.map(n => { const w = whereOf(n); return w.doing ? `- ${n}: ${w.doing}` : ''; }).filter(Boolean).join('\n');
        const ctxTxt = `CHARACTERS THERE:\n${personas}\n\n` +
            `${placeBlock(place)}\n\n` +
            (clock ? `${clock}\n\n` : '') +
            (doing ? `WHAT THEY WERE DOING WHEN LAST SEEN:\n${doing}\n\n` : '') +
            (() => { const ch = names.map(n => { const l = chronicleOf(n).slice(-3).map(x => x.text).join(' '); return l ? `- ${n}: ${l}` : ''; }).filter(Boolean).join('\n'); return ch ? `OFF-SCREEN LATELY:\n${ch}\n\n` : ''; })() +
            (() => { const bt = ohSettings().bonds !== false ? bondsText(names) : ''; return bt ? `${bt}\n\n` : ''; })() +
            `${ohPrevious(names) ? `OVERHEARD / REPORTED BEFORE:\n${ohPrevious(names)}\n\n` : ''}` +
            `THE STORY SO FAR (latest last, the player is elsewhere):\n${ohStoryTail()}`;
        if (mode === 'door') {
            const sys = ohPrompt('door')
                .split('{ROOM}').join(place.room).split('{N}').join(String(oh.lines || 6)).split('{LANG}').join(t('ai_lang_text'));
            const allowed = names.map(nameKey);
            const lines = await callAIShaped(sys, ctxTxt, raw => {
                const arr = Array.isArray(raw) ? raw : (raw && (raw.lines || raw.scene));
                if (!Array.isArray(arr)) return null;
                const out = [];
                arr.forEach(x => {
                    if (!x || typeof x !== 'object') return;
                    const say = typeof x.say === 'string' ? x.say.trim() : (typeof x.text === 'string' && x.who ? x.text.trim() : '');
                    const act = typeof x.act === 'string' ? x.act.trim() : '';
                    if (say && !isJunkText(say)) {
                        const who = String(x.who || '').trim();
                        const known = names.find(n => nameKey(n) === nameKey(who)) || names.find(n => nameKey(who) && (nameKey(n).startsWith(nameKey(who)) || allowed.some(a => a === nameKey(who))));
                        // a safety cap far above any real line, so nothing ends mid-word
                        out.push({ who: known || who || '…', say: say.slice(0, 3000) });
                    } else if (act && !isJunkText(act)) out.push({ act: act.replace(/^\*+|\*+$/g, '').slice(0, 1200) });
                });
                return out.length >= 2 ? out.slice(0, Math.max(2, Math.min(12, oh.lines || 6))) : null;
            }, 'overhear', { model: String(oh.model || '').trim() || undefined, maxTokens: 3000 });
            if (lines) entry = { kind: 'door', place: place.room, loc: place.loc || '', names, lines: ohMuffle(lines) };
        } else {
            const sys = ohPrompt('letter')
                .split('{PLACE}').join(place.room || place.text).split('{LANG}').join(t('ai_lang_text'));
            const letter = await callAIShaped(sys, ctxTxt, raw => {
                if (!raw || typeof raw !== 'object') return null;
                let ps = Array.isArray(raw.paragraphs) ? raw.paragraphs : (typeof raw.text === 'string' ? raw.text.split(/\n{2,}/) : null);
                if (!ps) return null;
                // whole paragraphs, as written: a cap at 900 characters cut letters off mid-sentence
                ps = ps.filter(p => typeof p === 'string' && p.trim() && !isJunkText(p)).map(p => p.trim().slice(0, 6000)).slice(0, 8);
                if (!ps.length) return null;
                return { title: String(raw.title || '').trim().slice(0, 120), paragraphs: ps, sign: String(raw.sign || '').trim().slice(0, 80) };
            }, 'letter', { model: String(oh.model || '').trim() || undefined, maxTokens: 4000 });
            if (letter) entry = Object.assign({ kind: 'letter', place: place.room || place.text, loc: place.loc || '', fromRoom: !!place.room, names }, letter);
        }
        if (!ownsChat(myChat)) return null;
        if (!entry) { toastr.warning(t('oh_failed')); closeOverheard(); return null; }
        entry.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        entry.at = (getContext().chat || []).length;
        whereState().overheard.push(entry);
        // every save copies the whole state into the chat as a backup: the list stays short
        if (mapState.overheard.length > 10) mapState.overheard.splice(0, mapState.overheard.length - 10);
        saveMapState();
        updateOverheardInjection();
        showOverheard(entry);
        if ($('#rpg-where-view').length) hooks.onRenderWhereView?.(true);
        hooks.onApplyAftermath?.(entry);                         // what it changes: in the background, after the panel is up
        return entry;
    } catch (e) {
        console.warn('[RPG Map] overhear failed', e);
        toastr.error(describeAiError(e));
        closeOverheard();
        return null;
    } finally { ohBusy.delete(key); }
}
// listen at this character's door / ask for news of them

export function overhearName(name) {
    const w = whereOf(name);
    const mode = overhearMode(w);
    if (!mode) { toastr.info(w.kind === 'unknown' ? t('oh_unknown', { name }) : t('oh_with_you', { name })); return; }
    if (w.kind === 'room') {
        const r = findRoom(w);
        const names = whoIsIn(w);
        return overhear(names.length ? names : [name], { room: w.room, loc: w.loc, block: w.block, map: refMap(w), desc: r && r.sub ? r.sub.desc : '' }, mode);
    }
    const names = whereCast().map(c => c.name).filter(n => { const x = whereOf(n); return x.kind === 'away' && nameKey(x.text) === nameKey(w.text); });
    return overhear(names.length ? names : [name], { text: w.text }, 'letter');
}

/* ---------- what you know goes into the prompt, if you want it to ---------- */

export function ohHeardText(o) {
    if (o.kind === 'door') return (o.lines || []).map(l => l.who ? `${l.who}: «${l.cut ? l.say.slice(0, l.cut) + '…' : l.say}»` : `(${l.act})`).join(' ');
    return (o.paragraphs || []).join(' ');
}
/* Two blocks, two switches: what was heard at a door, and what the letters
   reported. Each has its own depth and its own "how many". Forgotten ones stay
   out, and so does anyone you keep out with 📜 (a scene still goes in if someone
   else in it is allowed). */

export function updateOverheardInjection() {
    const oh = ohSettings();
    const muted = (mapState && Array.isArray(mapState.ohNoInject)) ? mapState.ohNoInject : [];
    const allowed = o => !(o.names || []).length || (o.names || []).some(n => !muted.some(m => samePerson(m, n)));
    const all = (mapState && Array.isArray(mapState.overheard)) ? mapState.overheard.filter(o => !o.forgotten && allowed(o)) : [];
    const user = getContext().name1 || 'the player';
    const put = (key, on, list, keep, depth) => {
        try {
            if (!settings.enabled || !on || !list.length) { setExtensionPrompt(key, '', 1, 0, false, extension_prompt_roles.SYSTEM); return; }
            const items = list.slice(-Math.max(1, keep || 3)).map(o =>
                `- ${o.kind === 'door' ? t('inj_oh_door', { place: o.place }) : t('inj_oh_letter', { place: o.place })} ${ohHeardText(o)}`).join('\n');
            setExtensionPrompt(key, `\n[${t('inj_oh_head', { user })}\n${items}]\n`, 1, Math.max(0, depth ?? 4), false, extension_prompt_roles.SYSTEM);
        } catch (e) { }
    };
    put(OVERHEARD_KEY, oh.inject, all.filter(o => o.kind === 'door'), oh.keep, oh.depth);
    put(LETTERS_KEY, oh.injectLetters, all.filter(o => o.kind !== 'door'), oh.letterKeep, oh.letterDepth);
}

/* ---------- the panel: a crack of light, or a sealed letter ---------- */

export function closeOverheard() { $('#rpg-oh').removeClass('show'); setTimeout(() => { const el = document.getElementById('rpg-oh'); if (el && !el.classList.contains('show')) el.remove(); }, 260); }
// the wax seal on its ribbon — the same one the RPG Engine's dispatch letters wear

export function ohSealSvg(cls) {
    return `<svg class="${cls}" viewBox="0 0 70 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M26 52 L20 92 L30 80 L35 92 L40 80 L50 92 L44 52 Z" fill="#8a1f15"/>
        <circle cx="35" cy="34" r="30" fill="none" stroke="#7a1a12" stroke-width="7" stroke-dasharray="2.5 4.5"/>
        <circle cx="35" cy="34" r="27" fill="#a82a1e"/>
        <circle cx="35" cy="34" r="27" fill="none" stroke="#6f160d" stroke-width="2"/>
        <circle cx="35" cy="34" r="19" fill="none" stroke="#cf5142" stroke-width="1.5" opacity=".7"/>
        <path d="M35 18 l4.6 9.6 10.4 1.3 -7.7 7.2 2 10.3 -9.3-5.1 -9.3 5.1 2-10.3 -7.7-7.2 10.4-1.3Z" fill="#f0d9a0"/>
    </svg>`;
}
/* quiet = the same scene redrawn after an action on it (forget / remember): the
   entrance does not play again, only the ever-running sway and glow stay. */

export function showOverheard(o, quiet = false) {
    let el = document.getElementById('rpg-oh');
    const pos = el ? { left: el.style.left, top: el.style.top } : null;
    if (el) el.remove();
    el = document.createElement('div');
    el.id = 'rpg-oh';
    if (o.id) el.dataset.id = o.id;
    el.className = `rpg-oh ${o.kind === 'door' ? 'door' : 'letter'}${o.loading ? ' loading' : ''}${quiet ? ' quiet' : ''}`;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', o.kind === 'door' ? t('oh_title_door') : t('oh_title_letter'));
    const close = `<button class="rpg-oh-x" type="button" title="${escapeHtml(t('oh_close'))}" aria-label="${escapeHtml(t('oh_close'))}">✕</button>`;
    let body = '';
    if (o.kind === 'door') {
        body = `<div class="rpg-oh-crack" aria-hidden="true"></div><div class="rpg-oh-glow" aria-hidden="true"></div>
            <div class="rpg-oh-hd" data-drag><span>${escapeHtml(o.place || '')}</span>${close}</div>
            <div class="rpg-oh-ear">👂 ${escapeHtml(t('oh_ajar'))}</div>
            <div class="rpg-oh-lines">${o.loading ? `<div class="rpg-oh-wait"><i class="fa-solid fa-ear-listen fa-beat-fade"></i> ${escapeHtml(t('oh_listening'))}</div>` :
                (o.lines || []).map((l, i) => l.who
                    ? `<div class="rpg-oh-ln${i % 2 ? ' r' : ''}" style="--i:${i}"><b>${escapeHtml(l.who)}</b>${l.cut ? `${escapeHtml(l.say.slice(0, l.cut))} <span class="rpg-oh-muf" aria-label="${escapeHtml(t('oh_muffled'))}">${escapeHtml(l.say.slice(l.cut))}</span>…` : escapeHtml(l.say)}</div>`
                    : `<div class="rpg-oh-ln act" style="--i:${i}">*${escapeHtml(l.act)}*</div>`).join('')}</div>`;
    } else if (o.loading) {
        // still sealed: the informant is writing
        body = `<div class="ohd-wait" data-drag>${close}
            <div class="ohd-env-closed">${ohSealSvg('ohd-seal-c')}</div>
            <div class="ohd-wait-t">${escapeHtml(o.place || '')} · ${escapeHtml(t('oh_meanwhile'))}</div>
            <div class="ohd-wait-p">${escapeHtml(t('oh_writing'))}</div></div>`;
    } else {
        // the dispatch: a letter sliding out of its envelope, the seal swinging on its ribbon
        body = `<div class="ohd-stack">
            <div class="ohd-envelope" aria-hidden="true"></div>
            ${ohSealSvg('ohd-seal')}
            <div class="ohd-letter" data-drag>
                ${close}
                <div class="ohd-badge">✉ ${escapeHtml(o.place || '')} · ${escapeHtml(t('oh_meanwhile'))}</div>
                <div class="ohd-title-wrap"><span class="ohd-title">${escapeHtml(o.title || t('oh_letter_title'))}<span class="ohd-hl"></span></span></div>
                <div class="ohd-body">${(o.paragraphs || []).map(p => `<p>${escapeHtml(p)}</p>`).join('')}</div>
                <div class="ohd-sig">— ${escapeHtml(o.sign || t('oh_sign'))}</div>
            </div></div>`;
    }
    const foot = o.loading ? '' : `<div class="rpg-oh-ft">
        ${o.kind !== 'door' ? `<button type="button" class="rpg-oh-edit" title="${escapeHtml(t('oh_edit_hint'))}">✎ ${escapeHtml(t('oh_edit'))}</button>` : ''}
        <button type="button" class="rpg-oh-more">${o.kind === 'door' ? '👂 ' + escapeHtml(t('oh_more')) : '✉ ' + escapeHtml(t('oh_more_letter'))}</button>
        <button type="button" class="rpg-oh-forget" title="${escapeHtml(t('oh_forget_hint'))}">${o.forgotten ? '📖 ' + escapeHtml(t('oh_remember')) : '🚫 ' + escapeHtml(t('oh_forget'))}</button></div>`;
    el.innerHTML = body;
    // the letter's buttons are on the paper itself; the door's sit under the crack
    if (foot) (o.kind === 'door' ? el : el.querySelector('.ohd-letter')).insertAdjacentHTML('beforeend', foot);
    document.body.appendChild(el);
    if (pos && pos.left) { el.style.left = pos.left; el.style.top = pos.top; el.style.right = 'auto'; }
    requestAnimationFrame(() => el.classList.add('show'));
    el.querySelector('.rpg-oh-x').addEventListener('click', closeOverheard);
    if (!o.loading) {
        // "more" asks again with the same room and its description — for the letter too
        el.querySelector('.rpg-oh-more').addEventListener('click', () => {
            const r = (o.kind === 'door' || o.fromRoom) ? findRoom({ room: o.place, loc: o.loc }) : null;
            overhear(o.names || [], r ? { room: o.place, loc: r.loc, block: r.block, desc: r.sub.desc || '' } : { text: o.place }, o.kind);
        });
        el.querySelector('.rpg-oh-forget').addEventListener('click', () => {
            const live = whereState().overheard.find(x => x.id === o.id);
            if (live) { live.forgotten = !live.forgotten; saveMapState(); updateOverheardInjection(); showOverheard(live, true); if ($('#rpg-where-view').length) hooks.onRenderWhereView?.(true); }
        });
        const editBtn = el.querySelector('.rpg-oh-edit');
        if (editBtn) editBtn.addEventListener('click', () => ohEditLetter(el, o));
    }
    ohDraggable(el);
}
/* Fixing what the model got wrong, on the paper itself: title, text and signature
   become editable in place. Saved, the corrected letter is what the prompt gets. */

export function ohEditLetter(el, o) {
    const letter = el.querySelector('.ohd-letter');
    if (!letter || letter.classList.contains('editing')) return;
    const live = whereState().overheard.find(x => x.id === o.id) || o;
    const title = letter.querySelector('.ohd-title');
    const hl = title && title.querySelector('.ohd-hl');
    const body = letter.querySelector('.ohd-body');
    const sig = letter.querySelector('.ohd-sig');
    if (!title || !body || !sig) return;
    letter.classList.add('editing');
    // plain text in the fields while editing: the highlighter and the dash come back on save
    if (hl) hl.remove();
    sig.textContent = live.sign || t('oh_sign');
    for (const n of [title, body, sig]) {
        n.setAttribute('contenteditable', 'plaintext-only');
        if (n.contentEditable !== 'plaintext-only') n.setAttribute('contenteditable', 'true');   // older engines
        n.setAttribute('spellcheck', 'true');
        n.addEventListener('keydown', e => {
            e.stopPropagation();                                 // Tavern's hotkeys stay out of the letter
            if (e.key === 'Escape') { e.preventDefault(); showOverheard(live, true); }
        });
    }
    const ft = letter.querySelector('.rpg-oh-ft');
    ft.innerHTML = `<button type="button" class="rpg-oh-save">✓ ${escapeHtml(t('oh_save'))}</button><button type="button" class="rpg-oh-cancel">${escapeHtml(t('oh_cancel'))}</button>`;
    ft.querySelector('.rpg-oh-cancel').addEventListener('click', () => showOverheard(live, true));
    ft.querySelector('.rpg-oh-save').addEventListener('click', () => {
        const paras = String(body.innerText || '').replace(/\r/g, '').split(/\n\s*\n+/).map(x => x.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
        if (!paras.length) { body.focus(); return; }               // an empty letter is not a correction
        live.title = String(title.innerText || '').replace(/\s+/g, ' ').trim() || live.title;
        live.paragraphs = paras;
        live.sign = String(sig.innerText || '').replace(/^\s*[—–-]\s*/, '').replace(/\s+/g, ' ').trim();
        live.edited = true;
        saveMapState(); updateOverheardInjection();
        showOverheard(live, true);
    });
    body.focus();
}
// moved by its header or the paper itself; writes left/top in one frame, measures once

export function ohDraggable(el) {
    const handle = el.querySelector('[data-drag]');
    if (!handle) return;
    handle.addEventListener('pointerdown', e => {
        // buttons, the text (to select or scroll it) and anything being edited never start a drag
        if (e.button !== 0 || e.target.closest('button, input, textarea, [contenteditable], .ohd-body')) return;
        const r = el.getBoundingClientRect();
        const dx = e.clientX - r.left, dy = e.clientY - r.top;
        const vw = window.innerWidth, vh = window.innerHeight;
        let x = r.left, y = r.top, queued = false;
        handle.setPointerCapture(e.pointerId);
        const move = ev => {
            x = Math.max(0, Math.min(vw - r.width, ev.clientX - dx));
            y = Math.max(0, Math.min(vh - 40, ev.clientY - dy));
            if (queued) return; queued = true;
            requestAnimationFrame(() => { queued = false; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.right = 'auto'; });
        };
        const up = () => { handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up); };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', up);
        handle.addEventListener('pointercancel', up);
    });
}

/* ---------- "Who is where" in the map window ---------- */

export function setWhereSince(v) { whereSince = v; }
