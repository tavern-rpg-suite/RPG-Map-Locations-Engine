import { getContext } from '../../../extensions.js';
import { characters, eventSource, event_types, extension_prompt_roles, saveChatDebounced, setExtensionPrompt } from '../../../../script.js';
import { groups, selected_group } from '../../../group-chats.js';
import { selected_world_info } from '../../../world-info.js';
import { TRIAL_BUILD_DEFAULT, TRIAL_JUDGE_DEFAULT } from './prompts.js';
import { escapeHtml, mesHash } from './utils.js';
import { TRIAL_GENRES, TRIAL_HOLD, TRIAL_KEY, TRIAL_PAST_KEEP, activeMapId, activeTrial, allRooms, findRoom, hooks, isGroupChat, mapById, mapState, multiMap, nameKey, normalizeTrial, normalizeTrialPlan, ownsChat, refMap, roomRef, roomsText, sameRoom, saveMapState, trialClamp, trialGenre, trialOf, trialSettings, trialStepNow, trialText, trialsOn, whereCast, whereOf } from './state.js';
import { t } from './i18n.js';
import { apiProblem, callAIShaped, describeAiError } from './api.js';
import { keepEnd } from './music.js';
import { generateRoomDescription } from './map-gen.js';
import { groupRoundSettled, startTravel } from './travel.js';

export const TRIAL_KIND_ICON = { fight: '⚔️', obstacle: '🧱', puzzle: '🧩', social: '💬', boss: '👑' };


export const TRIAL_GENRE_RULES = {
    fantasy: 'A dangerous place of this world: foes, traps and the dangers this world really has (a crypt under a school of vampires, a breached deck of a starship, a flooded cellar in an old city). Hints come from the place itself.',
    detective: "A detective operation: clues, suspects, infiltration, an interrogation or a duel of wits where a battle would be crude. Hints come as notes, evidence and a contact's words.",
    everyday: 'An everyday quest in an ordinary place (a shop, an office, a kitchen): small absurd stakes taken completely seriously; fights are arguments, queues, contests of nerve. Hints come from signs, announcements and overheard remarks.',
    raid: "A raid for a party: {BOSSES} bosses, each with its own mechanic the party must answer (who holds it, who heals, what to dodge), smaller fights between them. Hints come from the party's calls and the bosses' tells.",
    tower: "Floor {FLOOR} of an endless tower: each floor is harder than the last, every fifth floor ends with a guardian. Hints come from the tower's system messages.",
    training: "A training session in a place made for practice: sparring with an instructor or a partner, drills, dummies, an obstacle course, a simulation — whatever this world uses to train. Nobody is meant to die here: a defeat ends the session, not a life. Rewards are experience and skill points only, no items. Hints come from the instructor's calls."
};

export const TRIAL_GENRE_NAME_EN = { fantasy: 'danger', detective: 'detective', everyday: 'everyday', raid: 'raid', tower: 'endless tower', training: 'training' };


export const TRIAL_PICK_DEFAULT = `From the rooms of this map, choose the ones that would make a good trial (a sealed door, a cellar, a vault, a place where trouble lives) — at most {N}. For each give a genre from: {GENRES}, and a difficulty from 1 to 5.
Rooms: {ROOMS}
Output strictly JSON: {"trials":[{"room":"","genre":"","tier":1}]}`;


export const TRIAL_RULE_DEFAULT = `[Trial "{TITLE}" — step {N} of {M} ({KIND}): {GOAL}.{FOES_LINE} The step ends when its goal is reached in the story; until then keep it going, and do not invent new steps or end the trial early.]`;

export const TRIAL_LONG_LINE = ' This step has gone on long: bring it to a head now.';


export function trialGenreLabel(id) { return t('tr_g_' + trialGenre(id).id); }

export function trialVitals() { try { const v = window.RPG && window.RPG.vitals; return v && v.available && v.isEnabled && v.isEnabled() ? v : null; } catch (e) { return null; } }
// the skill tree of RPG Vitals is on: a skill point can be a reward

export function trialSkills() { const v = trialVitals(); try { return !!(v && typeof v.skillsOn === 'function' && v.skillsOn() && typeof v.addSkillPoints === 'function'); } catch (e) { return false; } }

export function trialInv() { try { const v = window.RPG && window.RPG.inventory; return v && v.available && v.isEnabled && v.isEnabled() ? v : null; } catch (e) { return null; } }

export function trialDiary() { try { const v = window.RPG && window.RPG.diary; return v && v.available && v.isEnabled && v.isEnabled() ? v : null; } catch (e) { return null; } }

/* A trial stored on a room. Everything that came from a model is cleaned on the way in. */

export const TRIAL_TOWER_PAST = 'Floors already climbed: {PAST}. Bring foes and places not met there; the tower may remember them (a guardian\'s mark, a foe who returns stronger), but each floor is new.';

export const TRIAL_TOWER_FLOOR = '(floor {FLOOR} of the endless tower)';

export function trialPartySetup(tr, sub) {
    const names = trialParty(sub).slice(1);
    const old = tr.party || {};
    tr.party = {};
    names.forEach(n => { tr.party[n] = old[n] ? old[n] : { hp: 100, max: 100 }; });
}

export function trialPartyChange(tr, list) {
    if (!Array.isArray(list) || !tr.party) return;
    let changed = false;
    list.forEach(x => {
        const name = trialText(x && x.name, 80);
        const key = Object.keys(tr.party).find(k => k.toLowerCase() === name.toLowerCase());
        const d = Math.round(Number(x && (x.change ?? x.hp ?? x.delta)));
        if (!key || !Number.isFinite(d) || !d) return;
        const m = tr.party[key];
        m.hp = Math.max(0, Math.min(m.max, m.hp + Math.max(-60, Math.min(60, d))));
        changed = true;
    });
    if (changed) { saveMapState(); updateTrialInjection(); renderTrialCard(); }
}

export function trialParty(sub) {
    const me = getContext().name1 || 'the player';
    const out = [me];
    if (mapState.isSolo) return out;
    try {
        const ref = roomRef(sub);
        const cast = whereCast();
        cast.forEach(c => {
            const w = whereOf(c.name, cast);
            if (w.kind === 'you' || (ref && w.kind === 'room' && sameRoom(w, ref))) out.push(c.name);
        });
    } catch (e) { /* the map's people are optional */ }
    return [...new Set(out)].slice(0, 8);
}


export function trialLatest(n) {
    const chat = getContext().chat || [];
    return chat.slice(-n).filter(m => m && !m.is_system)
        .map(m => `${m.name}: ${String(m.mes || '').replace(/\s+/g, ' ').trim().slice(0, 1500)}`).join('\n\n');
}
/* The world of this chat, for the trials: the character card (description, scenario) and the lorebooks
   (the character's, the chat's, the ones on for every chat; enabled entries only), each by its own switch. */

export async function trialWorld() {
    const ts = trialSettings();
    const ctx = getContext();
    const parts = [];
    const chars = [];
    if (isGroupChat() && selected_group) {
        const g = (groups || []).find(gr => gr.id === selected_group);
        (g && g.members || []).forEach(m => { const ch = characters.find(c => c.avatar === m || c.name === m); if (ch) chars.push(ch); });
    } else if (ctx.characterId !== undefined && characters[ctx.characterId]) chars.push(characters[ctx.characterId]);
    if (ts.scanCard) {
        const text = chars.map(ch => [ch.description, ch.scenario].filter(Boolean).join('\n')).filter(Boolean).join('\n\n').trim();
        if (text) parts.push(`The world (from the character card):\n${text.slice(0, 8000)}`);
    }
    if (ts.scanLore && typeof ctx.loadWorldInfo === 'function') {
        const names = new Set();
        chars.forEach(ch => { const w = ch && ch.data && ch.data.extensions && ch.data.extensions.world; if (w) names.add(String(w)); });
        try { const cw = ctx.chatMetadata && ctx.chatMetadata.world_info; if (cw) names.add(String(cw)); } catch (e) { }
        try { (Array.isArray(selected_world_info) ? selected_world_info : []).forEach(n => n && names.add(String(n))); } catch (e) { }
        const out = []; let left = 8000;
        for (const n of names) {
            if (left <= 0) break;
            let data = null;
            try { data = await ctx.loadWorldInfo(n); } catch (e) { data = null; }
            for (const e of (data && data.entries && typeof data.entries === 'object' ? Object.values(data.entries) : [])) {
                if (!e || e.disable || !String(e.content || '').trim()) continue;
                const title = String(e.comment || (Array.isArray(e.key) ? e.key[0] : '') || '').trim();
                const line = `${title ? title + ': ' : ''}${String(e.content).replace(/\s+/g, ' ').trim()}`.slice(0, 1500);
                out.push(line); left -= line.length;
                if (left <= 0) break;
            }
        }
        if (out.length) parts.push(`The world (from the lorebook):\n${out.join('\n').slice(0, 8000)}`);
    }
    return parts.join('\n\n');
}

export function trialPrompt(key, def) { const v = String(trialSettings()[key] || ''); return v.trim() ? v : def; }

export function trialModel() { return String(trialSettings().model || '').trim() || undefined; }

export function trialFill(tpl, vars) { let s = String(tpl); for (const k in vars) s = s.split('{' + k + '}').join(String(vars[k])); return s; }

/* ---------- building ---------- */

export function trialTierOf(tr, floor) { return tr.genre === 'tower' ? Math.min(5, 1 + Math.floor((Math.max(1, Number(floor) || 1) - 1) / 3)) : trialClamp(tr.tier, 1, 5, 2); }
// past floor 13 the tower's difficulty is at its top, so it grows in length: one more step every five floors (at most four)

export function trialTowerExtra(floor) { floor = Number(floor) || 1; return floor > 13 ? Math.min(4, 1 + Math.floor((floor - 14) / 5)) : 0; }
/* What a reward may be worth: gold by the difficulty (30 a tier), experience at most 100, skill points 1–2.
   The model names the amount; the ceiling keeps one generous answer from emptying every shop. */

export const TRIAL_GOLD_PER_TIER = 30, TRIAL_XP_MAX = 100;

export function trialCapReward(r, tier) {
    const t5 = trialClamp(tier, 1, 5, 5);
    if (r.type === 'gold') return Object.assign({}, r, { amount: Math.max(1, Math.min(r.amount, TRIAL_GOLD_PER_TIER * t5)) });
    if (r.type === 'xp') return Object.assign({}, r, { amount: Math.max(1, Math.min(r.amount, TRIAL_XP_MAX)) });
    return r;
}

export async function buildTrialPlan(sub) {
    const tr = trialOf(sub);
    if (!tr) return null;
    const ts = trialSettings();
    const ref = roomRef(sub) || {};
    const tier = trialTierOf(tr, tr.floor);
    const bosses = ts.bosses;
    let steps = ts.steps;
    if (tr.genre === 'raid') steps = Math.min(9, bosses * 2 - 1);
    if (tr.genre === 'tower') steps = (tr.floor % 5 === 0 ? 3 : 2) + trialTowerExtra(tr.floor);
    // a training pays in experience and skill only — no loot to swell the backpack
    const types = (tr.genre === 'training'
        ? [].concat(trialVitals() ? ['xp'] : [], trialSkills() ? ['skill'] : [])
        : ['item', 'gold'].concat(trialVitals() ? ['xp'] : [], trialSkills() ? ['skill'] : [], ['key', 'secret'])).join('|') || 'xp';
    const sys = trialFill(trialPrompt('buildPrompt', TRIAL_BUILD_DEFAULT), {
        ROOM: sub.name, PLACE: ref.loc || '—', REGION: ref.block || '—',
        GENRE: TRIAL_GENRE_NAME_EN[tr.genre], TIER: tier, PARTY: trialParty(sub).join(', '),
        GENRE_RULES: trialFill(TRIAL_GENRE_RULES[tr.genre], { BOSSES: bosses, FLOOR: tr.floor }),
        STEPS: steps, LANG: t('ai_lang_text'), TYPES: types, WORLD: await trialWorld()
    }).replace(/\n{3,}/g, '\n\n');
    const past = tr.genre === 'tower' && Array.isArray(tr.past) ? tr.past.filter(x => x.floor < tr.floor).slice(-TRIAL_PAST_KEEP) : [];
    const sysT = past.length ? sys + '\n' + TRIAL_TOWER_PAST.replace('{PAST}', past.map(x => `${x.floor} — ${x.title}${x.foes.length ? ` (${x.foes.join(', ')})` : ''}`).join(', ')) : sys;
    const user = `${sub.desc ? `Room: ${String(sub.desc).slice(0, 800)}\n\n` : ''}Latest messages:\n${keepEnd(trialLatest(6), 3000)}`;
    return await callAIShaped(sysT, user, raw => normalizeTrialPlan(raw), 'trial', { model: trialModel(), maxTokens: 1600 });
}

/* ---------- foes in the Vitals tracker ---------- */

export function trialFoesIn(tr) {
    const v = trialVitals();
    if (!v || !tr.foeIds.length) return null;
    const live = (v.getEnemies() || []).filter(e => tr.foeIds.includes(e.id));
    return live;
}

export function trialAddFoes(tr) {
    const v = trialVitals();
    const st = trialStepNow(tr);
    tr.foeIds = [];
    if (!v || !st || !st.foes.length || typeof v.addEnemy !== 'function') return;
    const atk = 3 + tr.tier * 2;
    st.foes.forEach(f => { const id = v.addEnemy(f.name, f.hp, st.kind === 'boss' ? atk * 2 : atk); if (id) tr.foeIds.push(id); });
}

export function trialDropFoes(tr) {
    const v = trialVitals();
    if (v && typeof v.removeEnemy === 'function') {
        tr.foeIds.forEach(id => { try { v.removeEnemy(id); } catch (e) { } });
        // a swiped reply can bring a beaten foe back into the tracker under a new turn: the trial's own foes
        // that are no longer its current step's are cleared by name too
        try {
            const names = new Set((tr.plan ? tr.plan.steps : []).flatMap(s => s.foes.map(f => f.name.toLowerCase())));
            (v.getEnemies() || []).forEach(e => { if (names.has(String(e.name).toLowerCase())) { try { v.removeEnemy(e.id); } catch (er) { } } });
        } catch (e) { }
    }
    tr.foeIds = [];
}

export function trialHold(on) {
    try {
        const v = window.RPG && window.RPG.vitals;
        if (v && typeof v.holdCombatScan === 'function') v.holdCombatScan(TRIAL_HOLD, !!(on && trialSettings().autoCombat));
        // the skills wake and sleep with the trial
        if (v && typeof v.skillsRefresh === 'function') setTimeout(() => { try { v.skillsRefresh(); } catch (e) { } }, 0);
    } catch (e) { }
}

/* ---------- running ---------- */

export let trialBusy = false;
// what the start is doing now, on the room's button and the card (nobody clicks twice into a wait they can see)

export function trialStage(text) {
    trialStage.now = text || '';
    const b = document.querySelector('#rpg-map-info-content .rpg-trial-start');
    if (b) { b.disabled = !!text; if (text) b.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(text)}`; }
    document.querySelectorAll('#rpg-map-info-content .rpg-trial-room button, #rpg-map-info-content .rpg-trial-room select').forEach(x => { x.disabled = !!text; });
    // done: the room's block is drawn again as it now is (no spinner left behind)
    if (!text && typeof trialStage.redraw === 'function' && $('#rpg-map-modal').hasClass('visible')) { try { trialStage.redraw(); } catch (e) { } }
    const w = document.querySelector('#rpg-trial.wait .rpg-trial-wait span');
    if (w && text) w.textContent = text;
}

export async function startTrial(sub, blockIndex) {
    if (!trialsOn() || trialBusy) return;
    const tr = trialOf(sub);
    if (!tr) return;
    const myChat = getContext().chatId;
    const other = activeTrial();
    if (other && other.sub !== sub) pauseTrial(true);
    const ref0 = roomRef(sub) || {};
    const here0 = mapState.activeSubloc && (mapState.activeSubloc === sub || sameRoom(roomRef(mapState.activeSubloc), ref0));
    // a room walked into for the first time is described first: the arrival carries it into the story
    if (!here0 && !String(sub.desc || '').trim() && !apiProblem()) {
        trialBusy = true; trialStage(t('tr_stage_desc'));
        try { await generateRoomDescription(sub, ref0.block || '', ref0.loc || ''); } catch (e) { }
        finally { trialBusy = false; }
        if (!ownsChat(myChat)) return;
    }
    if (!tr.plan) {
        const problem = apiProblem();
        if (problem) { toastr.error(problem); trialStage(''); return; }
        trialBusy = true;
        trialStage(t('tr_building'));
        renderTrialCard();
        try {
            const plan = await buildTrialPlan(sub);
            if (!ownsChat(myChat)) return;
            if (sub.trial !== tr) return;   // removed or changed while it was being laid out
            if (!plan) { toastr.error(t('tr_build_fail')); return; }
            if (tr.genre === 'training') plan.rewards = plan.rewards.filter(r => r.type === 'xp' || r.type === 'skill');   // the same rule, kept by the code too
            tr.plan = plan; tr.step = 0; tr.replies = 0;
        } catch (e) {
            console.warn('[RPG Map] trial build', e);
            if (ownsChat(myChat)) toastr.error(`${t('tr_build_fail')} — ${describeAiError(e)}`);
            return;
        } finally { trialBusy = false; trialStage(''); renderTrialCard(); }
    }
    if (tr.genre === 'raid' && trialParty(sub).length < 2) toastr.warning(t('tr_raid_alone'));
    tr.state = 'active';
    tr.lastTick = '';
    trialPartySetup(tr, sub);
    mapState.trialAt = roomRef(sub);
    trialAddFoes(tr);
    trialHold(true);
    saveMapState();
    // walking there, the way the room's own buttons do — unless you are in it already
    const here = mapState.activeSubloc && (mapState.activeSubloc === sub || sameRoom(roomRef(mapState.activeSubloc), roomRef(sub)));
    const fresh = !tr.begun;
    tr.begun = true;
    updateTrialInjection();
    const boxBefore = String($('#send_textarea').val() || '');
    // the trial is the event of this arrival: no random encounter on the way in
    if (!here && Number.isFinite(Number(blockIndex))) await startTravel(sub, Number(blockIndex), !!mapState.isSolo, { noEncounter: true });
    else { $('#rpg-map-modal').removeClass('visible'); }
    if (!ownsChat(myChat)) return;
    // the story begins with it: the arrival (with the room) and the start of the trial go into the chat at once
    // the arrival and the start go into the chat as your message, without asking for a reply
    // (like the RPG Engine's notes): what you were typing stays in the box
    const box = $('#send_textarea');
    const now = String(box.val() || '');
    const arrival = !here && now.startsWith(boxBefore) ? now.slice(boxBefore.length).trim() : (!here && now !== boxBefore ? now.trim() : '');
    const parts = [];
    if (arrival) parts.push(arrival);
    if (fresh && tr.plan) parts.push(t('tr_sys_start', { title: tr.plan.title, intro: tr.plan.intro || '' }).replace(/\s+\*$/, '*'));
    else if (tr.plan) parts.push(t('tr_sys_resume', { title: tr.plan.title, n: tr.step + 1, m: tr.plan.steps.length }));
    if (parts.length) {
        if (trialPostNote(parts.join('\n\n'))) box.val(boxBefore).trigger('input');
        else if (fresh && tr.plan && !arrival) box.val((boxBefore ? boxBefore + '\n\n' : '') + parts.join('\n\n')).trigger('input');
    }
    updateTrialInjection();
    renderTrialCard(true);
    hooks.onRenderMapTree?.();
}

export function trialPostNote(text) {
    try {
        const ctx = getContext();
        const msg = {
            name: ctx.name1 || 'You', is_user: true, is_system: false,
            send_date: typeof ctx.getMessageTimeStamp === 'function' ? ctx.getMessageTimeStamp() : new Date().toISOString(),
            mes: String(text).slice(0, 6000), extra: {}
        };
        ctx.chat.push(msg);
        if (typeof ctx.addOneMessage === 'function') ctx.addOneMessage(msg);
        if (typeof ctx.saveChat === 'function') ctx.saveChat();
        return true;
    } catch (e) { console.warn('[RPG Map] trial note', e); return false; }
}

export function pauseTrial(quiet) {
    const a = activeTrial();
    if (!a) return;
    trialDropFoes(a.tr);
    a.tr.state = 'idle';
    a.tr.replies = 0;
    mapState.trialAt = null;
    trialHold(false);
    saveMapState();
    updateTrialInjection();
    renderTrialCard();
    hooks.onRenderMapTree?.();
    if (!quiet) toastr.info(t('tr_retreated', { name: a.tr.plan.title }));
}

export function stopTrial() {
    const a = activeTrial();
    if (!a) return;
    trialDropFoes(a.tr);
    a.tr.state = 'idle'; a.tr.step = 0; a.tr.replies = 0;
    a.tr.plan = null; a.tr.begun = false;   // a new run is a new trial; the tower keeps its floor
    mapState.trialAt = null;
    trialHold(false);
    saveMapState();
    updateTrialInjection();
    renderTrialCard();
    hooks.onRenderMapTree?.();
    toastr.info(t('tr_stopped'));
}
/* The whole party is down: every companion at 0 HP and the player too (their health is RPG Vitals').
   Without companions it takes the player's own 0; without Vitals, the companions alone decide. */

export function trialPartyFallen(tr) {
    const names = Object.keys(tr.party || {});
    const allies = names.length > 0 && names.every(n => tr.party[n].hp <= 0);
    let me = null;
    try { const v = trialVitals(); const h = v && typeof v.getHp === 'function' ? v.getHp() : null; if (h && Number.isFinite(Number(h.hp))) me = Number(h.hp) <= 0; } catch (e) { }
    if (me === null) return allies;
    return me && (allies || !names.length);
}
// the party has fallen: the run is lost, said in the chat; the room can be tried again from the start, everyone on their feet

export function fallTrial() {
    const a = activeTrial();
    if (!a) return;
    const title = a.tr.plan ? a.tr.plan.title : a.sub.name;
    trialDropFoes(a.tr);
    a.tr.state = 'idle'; a.tr.step = 0; a.tr.replies = 0;
    a.tr.plan = null; a.tr.begun = false; a.tr.party = {};
    mapState.trialAt = null;
    trialHold(false);
    saveMapState();
    updateTrialInjection();
    renderTrialCard();
    hooks.onRenderMapTree?.();
    trialPostNote(t(a.tr.genre === 'training' ? 'tr_sys_fall_training' : 'tr_sys_fall', { title }));
}

export function trialStepBack() {
    const a = activeTrial();
    if (!a || a.tr.step <= 0) return;
    trialDropFoes(a.tr);
    a.tr.step--; a.tr.replies = 0;
    trialAddFoes(a.tr);
    saveMapState(); updateTrialInjection(); renderTrialCard();
}

export function advanceTrial(why, mesId) {
    const a = activeTrial();
    if (!a) return;
    const { tr, sub } = a;
    trialDropFoes(tr);
    trialNote(mesId, t('tr_note_step', { n: tr.step + 1, m: tr.plan.steps.length, goal: tr.plan.steps[tr.step].goal }));
    // the reply that ended this step is not counted again for the next one if it is swiped
    const lastBot = (() => { const ch = getContext().chat || []; for (let i = ch.length - 1; i >= 0; i--) if (ch[i] && !ch[i].is_user && !ch[i].is_system) return i; return -1; })();
    const endId = Number.isFinite(Number(mesId)) && mesId !== null ? Number(mesId) : lastBot;
    tr.endedBy = endId >= 0 && mesId !== null ? { id: endId, step: tr.step } : null;   // a swipe of this reply takes the step back
    tr.step++; tr.replies = 0; tr.lastTick = endId >= 0 ? `${endId}:ended` : '';
    if (tr.step >= tr.plan.steps.length) { finishTrial(sub, tr); return; }
    trialAddFoes(tr);
    saveMapState();
    updateTrialInjection();
    renderTrialCard();
    toastr.success(t('tr_step_done', { n: tr.step, m: tr.plan.steps.length }) + (why ? ` — ${why}` : ''));
}

/* A grey mark under the reply where a step was passed: drawn on the message, never sent to the model,
   never a new message (a message after the reply would take its swipes away). */

export function trialNote(mesId, text) {
    try {
        const chat = getContext().chat || [];
        let id = Number.isFinite(Number(mesId)) && mesId !== null ? Number(mesId) : -1;
        if (id < 0) for (let i = chat.length - 1; i >= 0; i--) if (chat[i] && !chat[i].is_user && !chat[i].is_system) { id = i; break; }
        const m = chat[id];
        if (!m) return;
        if (!m.extra) m.extra = {};
        const list = Array.isArray(m.extra.rpg_map_trial_note) ? m.extra.rpg_map_trial_note : [];
        list.push(String(text).slice(0, 400));
        m.extra.rpg_map_trial_note = list.slice(-4);
        saveChatDebounced();
        decorateTrialNote(id);
    } catch (e) { console.warn('[RPG Map] trial note', e); }
}

export function decorateTrialNote(id) {
    const m = (getContext().chat || [])[id];
    const el = document.querySelector(`#chat .mes[mesid="${id}"] .mes_text`);
    if (!el) return;
    el.querySelectorAll(':scope > .rpg-trial-note').forEach(n => n.remove());
    const list = m && m.extra && Array.isArray(m.extra.rpg_map_trial_note) ? m.extra.rpg_map_trial_note : [];
    if (!list.length) return;
    el.insertAdjacentHTML('beforeend', list.map(x => `<div class="rpg-trial-note">${escapeHtml(x)}</div>`).join(''));
}

export function decorateTrialNotes() {
    const chat = getContext().chat || [];
    for (let i = Math.max(0, chat.length - 60); i < chat.length; i++) {
        const m = chat[i];
        if (m && m.extra && Array.isArray(m.extra.rpg_map_trial_note) && m.extra.rpg_map_trial_note.length) decorateTrialNote(i);
    }
}

/* ---------- rewards ---------- */

export function trophyList() {
    if (!Array.isArray(mapState.trophies)) mapState.trophies = [];
    return mapState.trophies;
}

export function addTrophy(name, desc, from) {
    const list = trophyList();
    list.push({ id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: String(name).slice(0, 80), desc: String(desc || '').slice(0, 300), from: String(from || '').slice(0, 100) });
    if (list.length > 200) list.splice(0, list.length - 200);
}

export function giveTrialRewards(sub, plan) {
    const out = [];
    const inv = trialInv(), vit = trialVitals(), diary = trialDiary();
    (plan.rewards || []).forEach(r => {
        try {
            if (r.type === 'gold') {
                if (inv && typeof inv.addCoins === 'function') { inv.addCoins(r.amount); out.push({ icon: '🪙', text: t('tr_r_gold', { n: r.amount }) }); }
                else { addTrophy(`${r.name} ×${r.amount}`, r.desc, plan.title); out.push({ icon: '🪙', text: `${r.name} ×${r.amount}`, note: t('tr_r_trophy') }); }
            } else if (r.type === 'xp') {
                if (vit && typeof vit.addXp === 'function') { vit.addXp(r.amount); out.push({ icon: '✨', text: t('tr_r_xp', { n: r.amount }) }); }
            } else if (r.type === 'skill') {
                if (trialSkills()) { const n = Math.max(1, Math.min(2, r.amount)); vit.addSkillPoints(n); out.push({ icon: '🌿', text: t('tr_r_skill', { n }) }); }
            } else if (r.type === 'key') {
                const locked = allRooms().filter(x => x.sub !== sub && x.sub.locked);
                const pick = locked.find(x => x.map === refMap(roomRef(sub))) || locked[0];
                if (pick) { pick.sub.locked = false; pick.sub.lockAttempts = 0; out.push({ icon: '🗝️', text: t('tr_r_key', { name: r.name, room: pick.room }) }); }
                else if (inv) { inv.add({ name: r.name, desc: r.desc, type: 'misc' }); out.push({ icon: '🗝️', text: r.name, note: t('tr_r_inv') }); }
                else { addTrophy(r.name, r.desc, plan.title); out.push({ icon: '🗝️', text: r.name, note: t('tr_r_trophy') }); }
            } else if (r.type === 'secret') {
                if (diary && typeof diary.addEvent === 'function') { diary.addEvent({ title: r.name, what: r.desc || r.name, where: sub.name }); out.push({ icon: '📜', text: r.name, note: t('tr_r_diary') }); }
                else { addTrophy(r.name, r.desc, plan.title); out.push({ icon: '📜', text: r.name, note: t('tr_r_trophy') }); }
            } else {
                if (inv) { inv.add({ name: r.name, desc: r.desc, type: 'misc' }); out.push({ icon: '🎁', text: r.name, note: t('tr_r_inv') }); }
                else { addTrophy(r.name, r.desc, plan.title); out.push({ icon: '🎁', text: r.name, note: t('tr_r_trophy') }); }
            }
        } catch (e) { console.warn('[RPG Map] reward', e); }
    });
    return out;
}

export function finishTrial(sub, tr) {
    const plan = tr.plan;
    trialNote(null, t('tr_note_end', { title: plan.title }));
    tr.cleared++;
    const tower = tr.genre === 'tower';
    const floor = tr.floor;
    if (tower) {
        tr.best = Math.max(tr.best, floor); tr.floor = floor + 1;
        const foes = [...new Set(plan.steps.flatMap(st => (st.foes || []).map(f => f.name)).filter(Boolean))].slice(0, 4);
        tr.past = (Array.isArray(tr.past) ? tr.past.filter(x => x.floor !== floor) : []).concat([{ floor, title: plan.title, foes }]).slice(-TRIAL_PAST_KEEP);
    }
    tr.plan = null; tr.begun = false; tr.step = 0; tr.replies = 0;
    tr.state = tower ? 'idle' : 'done';
    mapState.trialAt = null;
    trialHold(false);
    saveMapState();
    updateTrialInjection();
    renderTrialCard();
    hooks.onRenderMapTree?.();
    const tier = trialTierOf(tr, floor);
    const paid = !tower || floor % 5 === 0;   // the tower rewards its guardians (every fifth floor); the floors between give glory
    mapState.trialLoot = { ref: roomRef(sub), room: sub.name, title: plan.title, rewards: paid ? (plan.rewards || []).map(r => trialCapReward(r, tier)) : [], floor: tower ? floor : 0, tier };
    saveMapState();
    showTrialEnd();
    // other extensions (Vendors' trainers) hear that a trial was cleared here — read-only news, nothing to answer
    try { window.dispatchEvent(new CustomEvent('rpg:trial-done', { detail: { room: String(sub.name || ''), genre: tr.genre, title: String(plan.title || ''), floor: tower ? floor : 0, chatId: String(getContext().chatId || '') } })); } catch (e) { /* ignore */ }
}

/* ---------- after every reply ---------- */

export const trialJudging = new Set();

export async function trialTick(id) {
    const a = activeTrial();
    if (!a || trialBusy) return;
    const ctx = getContext();
    const m = ctx.chat && ctx.chat[id];
    if (!m || m.is_user || m.is_system) return;
    const { tr } = a;
    const key = `${id}:${mesHash(m.mes)}`;
    if (tr.lastTick === key) return;
    // a new variant of the same reply is looked at again, but not counted twice; in a group a round counts once
    const prev = (() => { for (let i = id - 1; i >= 0; i--) { const x = ctx.chat[i]; if (x && !x.is_system) return x; } return null; })();
    const newRound = !isGroupChat() || !prev || prev.is_user;
    if (!String(tr.lastTick).startsWith(`${id}:`) && !newRound) { tr.partyAt = { id, party: JSON.parse(JSON.stringify(tr.party || {})) }; }
    else if (!String(tr.lastTick).startsWith(`${id}:`)) { tr.replies++; tr.partyAt = { id, party: JSON.parse(JSON.stringify(tr.party || {})) }; }
    else if (tr.partyAt && tr.partyAt.id === id) tr.party = JSON.parse(JSON.stringify(tr.partyAt.party));
    tr.lastTick = key;
    saveMapState();
    updateTrialInjection();
    renderTrialCard();
    // a fight the Vitals tracker follows: over once its foes are gone
    const st = trialStepNow(tr);
    const live = trialFoesIn(tr);
    if (live && tr.foeIds.length && st && st.foes.length && live.every(e => e.hp <= 0) ) { advanceTrial(t('tr_foes_down'), id); return; }
    const every = trialSettings().checkEvery;
    if (tr.replies % every !== 0) return;
    if (!(await groupRoundSettled(id))) return;   // the next character's reply will be the one checked
    if (tr.lastTick !== key) return;
    await judgeTrialStep(id, key);
}

export async function judgeTrialStep(id, key) {
    const a = activeTrial();
    if (!a || trialJudging.has(key)) return;
    const myChat = getContext().chatId;
    const { tr } = a;
    const st = trialStepNow(tr);
    if (!st) return;
    trialJudging.add(key);
    renderTrialCard();
    try {
        const foes = st.foes.length ? ` Foes: ${st.foes.map(f => f.name).join(', ')}.` : '';
        const names = Object.keys(tr.party || {});
        const partyLine = names.length ? `Party members besides the player: ${names.map(n => `${n} (${tr.party[n].hp}/${tr.party[n].max} HP)`).join(', ')}. In "party" list only those whose health clearly changed in the latest reply, with a rough change from -40 (badly hurt) to +40 (healed); leave it empty otherwise.` : 'Leave "party" empty.';
        const sys = trialFill(trialPrompt('judgePrompt', TRIAL_JUDGE_DEFAULT), { KIND: st.kind, GOAL: st.goal, FOES: foes, PARTY: partyLine });
        const user = `Latest messages:\n${keepEnd(trialLatest(3), 3000)}`;   // the newest exchange is what decides a step
        const res = await callAIShaped(sys, user, raw => {
            const s = String(raw && (raw.status || raw.state || raw.result) || '').toLowerCase().trim();
            return ['going', 'done', 'left'].includes(s) ? { status: s, why: trialText(raw.why, 120), party: Array.isArray(raw.party) ? raw.party.slice(0, 10) : [] } : null;
        }, 'trial check', { model: trialModel(), maxTokens: 300 });
        if (!ownsChat(myChat) || !res) return;
        const now = activeTrial();
        if (!now || now.tr !== tr || tr.lastTick !== key) return;   // a newer reply, or the trial moved on
        trialPartyChange(tr, res.party);
        if (trialPartyFallen(tr)) { fallTrial(); return; }
        if (res.status === 'done') advanceTrial(res.why, id);
        else if (res.status === 'left') { toastr.info(t('tr_left_seen')); pauseTrial(true); }
    } catch (e) {
        console.warn('[RPG Map] trial check', e);
    } finally {
        trialJudging.delete(key);
        renderTrialCard();
    }
}

/* The Vitals tracker took the foes down after the reply was already looked at (its own scan runs at the
   same time) or a skill finished them: the fight step ends now, not one reply later. */
window.addEventListener('rpg:vitals-enemies', ev => {
    try {
        const mid = ev && ev.detail && Number.isFinite(Number(ev.detail.messageId)) ? Number(ev.detail.messageId) : null;
        const a = activeTrial();
        if (!a) return;
        const st = trialStepNow(a.tr);
        const live = trialFoesIn(a.tr);
        if (st && st.foes.length && a.tr.foeIds.length && live && live.every(e => e.hp <= 0)) advanceTrial(t('tr_foes_down'), mid);
        else { updateTrialInjection(); renderTrialCard(); }
    } catch (e) { console.warn('[RPG Map] trial foes', e); }
});

/* ---------- the line for the story model ---------- */

export function updateTrialInjection() {
    let text = '';
    const a = trialsOn() ? activeTrial() : null;
    if (a) {
        const { tr } = a;
        const st = trialStepNow(tr);
        if (st) {
            const ts = trialSettings();
            let foesLine = '';
            if (st.foes.length) {
                const live = trialFoesIn(tr);
                const list = live ? live.map(e => `${e.name} ${e.hp}/${e.max} HP`) : st.foes.map(f => `${f.name} ${f.hp} HP`);
                if (list.length) foesLine = ` Foes: ${list.join(', ')}.`;
            }
            const pn = Object.keys(tr.party || {});
            if (pn.length) foesLine += ` Party: ${pn.map(n => tr.party[n].hp > 0 ? `${n} ${tr.party[n].hp}/${tr.party[n].max} HP` : `${n} is down (cannot act until someone heals them)`).join(', ')}.`;
            text = '\n' + trialFill(trialPrompt('rule', TRIAL_RULE_DEFAULT), {
                TITLE: tr.plan.title, N: tr.step + 1, M: tr.plan.steps.length, KIND: st.kind, GOAL: st.goal, FOES_LINE: foesLine
            });
            if (tr.genre === 'tower') {
                const fl = TRIAL_TOWER_FLOOR.replace('{FLOOR}', tr.floor), q = `"${tr.plan.title}"`;
                text = text.includes(q) ? text.replace(q, `${q} ${fl}`) : text.replace(/^\n/, `\n${fl} `);
            }
            if (tr.replies >= ts.longAfter) text += TRIAL_LONG_LINE;
            text += '\n';
        }
    }
    try { setExtensionPrompt(TRIAL_KEY, text, 1, trialSettings().depth, false, extension_prompt_roles.SYSTEM); } catch (e) { }
}

/* ---------- picking rooms (at map creation, or by hand from the card) ---------- */

export async function pickTrialRooms(silent) {
    if (!trialsOn()) return 0;
    const problem = apiProblem();
    if (problem) { if (!silent) toastr.error(problem); return 0; }
    const myChat = getContext().chatId;
    const mid = activeMapId();
    const rooms = allRooms().filter(r => r.map === mid);
    if (!rooms.length) { if (!silent) toastr.info(t('tr_no_rooms')); return 0; }
    const ts = trialSettings();
    const sys = trialFill(trialPrompt('pickPrompt', TRIAL_PICK_DEFAULT), {
        N: ts.maxPick, GENRES: TRIAL_GENRES.map(g => g.id).join(', '), ROOMS: roomsText(rooms, 3000)
    });
    const world = await trialWorld();
    const user = world || 'Story world: not given.';
    if (!silent) toastr.info(t('tr_picking'));
    try {
        const list = await callAIShaped(sys, user, raw => {
            const arr = Array.isArray(raw) ? raw : (raw && raw.trials);
            if (!Array.isArray(arr)) return null;
            return arr.filter(x => x && typeof x.room === 'string').slice(0, 10);
        }, 'trial pick', { model: trialModel() });
        if (!ownsChat(myChat) || !list) { if (!list && !silent) toastr.error(t('tr_pick_fail')); return 0; }
        let n = 0;
        for (const x of list.slice(0, ts.maxPick)) {
            const want = nameKey(x.room);
            const r = rooms.find(rr => nameKey(rr.room) === want) || rooms.find(rr => nameKey(rr.room).includes(want) || want.includes(nameKey(rr.room)));
            if (!r || r.sub.trial) continue;
            const genre = TRIAL_GENRES.some(g => g.id === String(x.genre || '').toLowerCase()) ? String(x.genre).toLowerCase() : 'fantasy';
            r.sub.trial = normalizeTrial({ genre, tier: x.tier });
            n++;
        }
        saveMapState();
        hooks.onRenderMapTree?.();
        renderTrialList();
        if (!silent || n) toastr.success(t('tr_picked', { n }));
        return n;
    } catch (e) {
        console.warn('[RPG Map] trial pick', e);
        if (!silent) toastr.error(`${t('tr_pick_fail')} — ${describeAiError(e)}`);
        return 0;
    }
}

/* ---------- the room panel ---------- */

export function trialTierPips(n) { return `<span class="rpg-trial-tier" aria-label="${escapeHtml(t('tr_tier'))} ${n}/5">${'◆'.repeat(n)}<i>${'◆'.repeat(5 - n)}</i></span>`; }

export function trialGenreOptions(cur) { return TRIAL_GENRES.map(g => `<option value="${g.id}" ${g.id === cur ? 'selected' : ''}>${g.icon} ${escapeHtml(trialGenreLabel(g.id))}</option>`).join(''); }

export function trialTierOptions(cur) { return [1, 2, 3, 4, 5].map(n => `<option value="${n}" ${n === cur ? 'selected' : ''}>${n}</option>`).join(''); }

export function trialRoomHtml(sub) {
    if (!trialsOn() || !sub || sub.locked) return '';
    const tr = trialOf(sub);
    if (!tr) {
        return `<div class="rpg-trial-room none">
            <button class="rpg-trial-make" type="button"><i class="fa-solid fa-dungeon"></i> ${escapeHtml(t('tr_make'))}</button>
        </div>`;
    }
    const g = trialGenre(tr.genre);
    const act = activeTrial();
    const running = act && act.sub === sub;
    const progress = tr.plan ? `${tr.step}/${tr.plan.steps.length}` : '';
    let status = t('tr_st_new');
    if (running) status = t('tr_st_running', { n: tr.step + 1, m: tr.plan.steps.length });
    else if (tr.genre === 'tower') status = t('tr_st_floor', { n: tr.floor, best: tr.best });
    else if (tr.state === 'done') status = t('tr_st_done', { n: tr.cleared });
    else if (tr.plan && tr.step > 0) status = t('tr_st_paused', { p: progress });
    const startLabel = running ? t('tr_open_card') : (tr.genre === 'tower' ? t('tr_climb', { n: tr.floor }) : (tr.plan && tr.step > 0 ? t('tr_continue') : (tr.state === 'done' ? t('tr_again') : t('tr_start'))));
    return `<div class="rpg-trial-room${running ? ' running' : ''}">
        <div class="rpg-trial-room-head">
            <span class="rpg-trial-icon" aria-hidden="true">${g.icon}</span>
            <span class="rpg-trial-room-name">${escapeHtml(t('tr_room_title'))} · ${escapeHtml(trialGenreLabel(tr.genre))}</span>
            ${trialTierPips(tr.genre === 'tower' ? Math.min(5, 1 + Math.floor((tr.floor - 1) / 3)) : tr.tier)}
        </div>
        ${tr.plan && tr.plan.title ? `<div class="rpg-trial-room-title">«${escapeHtml(tr.plan.title)}»</div>` : ''}
        <div class="rpg-trial-room-status">${escapeHtml(status)}</div>
        <div class="rpg-trial-room-acts">
            <button class="rpg-trial-start" type="button" ${trialBusy ? 'disabled' : ''}><i class="fa-solid ${running ? 'fa-scroll' : 'fa-play'}"></i> ${escapeHtml(startLabel)}</button>
            <button class="rpg-trial-edit rpg-trial-mini" type="button" ${trialBusy ? 'disabled' : ''} title="${escapeHtml(t('tr_edit'))}" aria-label="${escapeHtml(t('tr_edit'))}"><i class="fa-solid fa-sliders"></i></button>
            ${!running && tr.plan ? `<button class="rpg-trial-reroll rpg-trial-mini" type="button" ${trialBusy ? 'disabled' : ''} title="${escapeHtml(t('tr_reroll'))}" aria-label="${escapeHtml(t('tr_reroll'))}"><i class="fa-solid fa-rotate"></i></button>` : ''}
            ${!running && tr.genre === 'tower' && (tr.floor > 1 || tr.best) ? `<button class="rpg-trial-reset rpg-trial-mini" type="button" ${trialBusy ? 'disabled' : ''} title="${escapeHtml(t('tr_tower_reset'))}" aria-label="${escapeHtml(t('tr_tower_reset'))}"><i class="fa-solid fa-backward-fast"></i></button>` : ''}
            ${!running ? `<button class="rpg-trial-del rpg-trial-mini" type="button" ${trialBusy ? 'disabled' : ''} title="${escapeHtml(t('tr_remove'))}" aria-label="${escapeHtml(t('tr_remove'))}"><i class="fa-solid fa-trash"></i></button>` : ''}
        </div>
        <div class="rpg-trial-editor" hidden>
            <label>${escapeHtml(t('tr_genre'))} <select class="rpg-trial-genre text_pole">${trialGenreOptions(tr.genre)}</select></label>
            <label>${escapeHtml(t('tr_tier'))} <select class="rpg-trial-tier-sel text_pole">${trialTierOptions(tr.tier)}</select></label>
            <div class="rpg-trial-gnote">${escapeHtml(t('tr_gd_' + tr.genre))}</div>
            <small>${escapeHtml(t('tr_edit_note'))}</small>
        </div>
    </div>`;
}

export function bindTrialRoom(sub, blockIndex, locName, blockName) {
    const box = $('#rpg-map-info-content .rpg-trial-room');
    if (!box.length) return;
    const again = () => hooks.onSelectSubloc?.(sub, blockIndex, locName, blockName);
    trialStage.redraw = again;
    box.find('.rpg-trial-make').on('click', () => {
        sub.trial = normalizeTrial({ genre: 'fantasy', tier: 2 });
        saveMapState(); hooks.onRenderMapTree?.(); renderTrialList(); again();
        setTimeout(() => $('#rpg-map-info-content .rpg-trial-editor').prop('hidden', false), 0);
    });
    box.find('.rpg-trial-start').on('click', async () => {
        const a = activeTrial();
        if (a && a.sub === sub) { $('#rpg-map-modal').removeClass('visible'); renderTrialCard(true); return; }
        await startTrial(sub, blockIndex);
        if (ownsChat(getContext().chatId) && $('#rpg-map-modal').hasClass('visible')) again();
    });
    box.find('.rpg-trial-edit').on('click', () => { const ed = box.find('.rpg-trial-editor'); ed.prop('hidden', !ed.prop('hidden')); });
    box.find('.rpg-trial-genre').on('change', function () {
        const tr = trialOf(sub); if (!tr) return;
        if (tr.genre !== this.value) { tr.genre = this.value; tr.plan = null; tr.begun = false; tr.step = 0; tr.state = 'idle'; }
        saveMapState(); hooks.onRenderMapTree?.(); renderTrialList(); again();
        setTimeout(() => $('#rpg-map-info-content .rpg-trial-editor').prop('hidden', false), 0);
    });
    box.find('.rpg-trial-tier-sel').on('change', function () {
        const tr = trialOf(sub); if (!tr) return;
        tr.tier = trialClamp(this.value, 1, 5, 2); tr.plan = null; tr.begun = false; tr.step = 0; if (tr.state === 'done') tr.state = 'idle';
        saveMapState(); renderTrialList(); again();
        setTimeout(() => $('#rpg-map-info-content .rpg-trial-editor').prop('hidden', false), 0);
    });
    box.find('.rpg-trial-reroll').on('click', () => {
        if (!confirm(t('tr_reroll_q'))) return;
        const tr = trialOf(sub); if (!tr) return;
        tr.plan = null; tr.begun = false; tr.step = 0; tr.replies = 0; tr.state = 'idle';
        saveMapState(); renderTrialList(); again();
    });
    box.find('.rpg-trial-reset').on('click', () => {
        if (!confirm(t('tr_tower_reset_q'))) return;
        const tr = trialOf(sub); if (!tr) return;
        tr.floor = 1; tr.plan = null; tr.begun = false; tr.step = 0; tr.state = 'idle';
        saveMapState(); renderTrialList(); again();
    });
    box.find('.rpg-trial-del').on('click', () => {
        if (!confirm(t('tr_remove_q', { name: sub.name }))) return;
        delete sub.trial;
        saveMapState(); hooks.onRenderMapTree?.(); renderTrialList(); again();
    });
}

/* ---------- the card over the chat ---------- */

export function trialCollapsed() { return !!mapState.trialFold; }

export function renderTrialCard(open) {
    let el = document.getElementById('rpg-trial');
    const a = trialsOn() ? activeTrial() : null;
    if (!a && !trialBusy) { if (el) { el.classList.remove('show'); setTimeout(() => { const n = document.getElementById('rpg-trial'); if (n && !n.classList.contains('show')) n.remove(); }, 320); } return; }
    let fresh = !!open;
    if (!el) {
        fresh = true;
        el = document.createElement('div');
        el.id = 'rpg-trial';
        el.setAttribute('role', 'region');
        document.body.appendChild(el);
        el.addEventListener('click', onTrialCardClick);
        trialCardDrag(el);
    }
    if (open) mapState.trialFold = false;
    if (!a) {
        el.className = 'rpg-trial show wait';
        el.innerHTML = `<div class="rpg-trial-wait"><i class="fa-solid fa-feather-pointed fa-beat-fade"></i> <span>${escapeHtml(trialStage.now || t('tr_building'))}</span></div>`;
        el.__html = '';
        return;
    }
    const { tr, sub } = a;
    const g = trialGenre(tr.genre);
    const st = trialStepNow(tr);
    const n = tr.plan.steps.length;
    const live = trialFoesIn(tr);
    const foes = st.foes.length ? (live || st.foes.map(f => ({ name: f.name, hp: f.hp, max: f.hp }))) : [];
    const judging = [...trialJudging].length > 0;
    const long = tr.replies >= trialSettings().longAfter;
    el.setAttribute('aria-label', t('tr_card_label'));
    if (fresh) { clearTimeout(renderTrialCard.freshT); renderTrialCard.freshT = setTimeout(() => { const n = document.getElementById('rpg-trial'); if (n) n.classList.remove('fresh'); }, 1400); }
    const keepFresh = fresh || el.classList.contains('fresh');
    const cls = `rpg-trial show g-${g.id}${trialCollapsed() ? ' fold' : ''}${keepFresh ? ' fresh' : ''}${el.classList.contains('dragging') ? ' dragging' : ''}`;
    if (el.className !== cls) el.className = cls;
    const pips = tr.plan.steps.map((s, i) => `<span class="rpg-trial-pip${i < tr.step ? ' done' : i === tr.step ? ' now' : ''}" title="${escapeHtml(t('tr_k_' + s.kind))}">${TRIAL_KIND_ICON[s.kind]}</span>`).join('');
    const html = `
        <div class="rpg-trial-head">
            <span class="rpg-trial-seal" aria-hidden="true">${g.icon}</span>
            <div class="rpg-trial-titles">
                <div class="rpg-trial-kicker">${escapeHtml(trialGenreLabel(tr.genre))}${tr.genre === 'tower' ? ` · ${escapeHtml(t('tr_floor', { n: tr.floor }))}` : ''} · ${escapeHtml(sub.name)}</div>
                <div class="rpg-trial-title">${escapeHtml(tr.plan.title)}</div>
            </div>
            <button class="rpg-trial-fold" type="button" data-act="fold" title="${escapeHtml(trialCollapsed() ? t('tr_unfold') : t('tr_fold'))}" aria-label="${escapeHtml(trialCollapsed() ? t('tr_unfold') : t('tr_fold'))}" aria-expanded="${trialCollapsed() ? 'false' : 'true'}"><i class="fa-solid ${trialCollapsed() ? 'fa-chevron-down' : 'fa-chevron-up'}"></i></button>
        </div>
        <div class="rpg-trial-pips" aria-label="${escapeHtml(t('tr_step_of', { n: tr.step + 1, m: n }))}">${pips}</div>
        <div class="rpg-trial-body">
            ${tr.step === 0 && tr.plan.intro && tr.replies === 0 ? `<div class="rpg-trial-intro">${escapeHtml(tr.plan.intro)}</div>` : ''}
            <div class="rpg-trial-step"><span class="rpg-trial-stamp">${escapeHtml(t('tr_step_of', { n: tr.step + 1, m: n }))} · ${escapeHtml(t('tr_k_' + st.kind))}</span>
                <div class="rpg-trial-goal">${escapeHtml(st.goal)}</div></div>
            ${st.hint ? `<div class="rpg-trial-hint"><i class="fa-solid fa-quote-left" aria-hidden="true"></i> ${escapeHtml(st.hint)}${tr.plan.voice ? `<span class="rpg-trial-voice">— ${escapeHtml(tr.plan.voice)}</span>` : ''}</div>` : ''}
            ${foes.length ? `<div class="rpg-trial-foes">${foes.map(f => {
                const pct = f.max ? Math.max(0, Math.min(100, Math.round(f.hp / f.max * 100))) : 100;
                return `<div class="rpg-trial-foe"><span>${escapeHtml(f.name)}</span><span class="rpg-trial-hp"><i style="width:${pct}%"></i></span><b>${f.hp}</b></div>`;
            }).join('')}${live ? '' : `<small class="rpg-trial-foes-note">${escapeHtml(t('tr_foes_note'))}</small>`}</div>` : ''}
            ${Object.keys(tr.party || {}).length ? `<div class="rpg-trial-party">${Object.keys(tr.party).map(n => { const m = tr.party[n]; const pct = Math.round(m.hp / m.max * 100); return `<div class="rpg-trial-pm${m.hp <= 0 ? ' down' : ''}"><span>${escapeHtml(n)}</span><span class="rpg-trial-hp ally"><i style="width:${pct}%"></i></span><b>${m.hp <= 0 ? '✝' : m.hp}</b></div>`; }).join('')}</div>` : ''}
            <div class="rpg-trial-meta">${judging ? `<i class="fa-solid fa-feather-pointed fa-beat-fade"></i> ${escapeHtml(t('tr_checking'))}` : escapeHtml(t('tr_replies', { n: tr.replies }))}${long ? ` · <span class="rpg-trial-long">${escapeHtml(t('tr_long'))}</span>` : ''}</div>
            <div class="rpg-trial-auto">${escapeHtml(t('tr_auto'))}</div>
            <div class="rpg-trial-acts">
                <button type="button" class="rpg-trial-btn main" data-act="done"><i class="fa-solid fa-check"></i> ${escapeHtml(t('tr_btn_done'))}</button>
                <button type="button" class="rpg-trial-btn ico" data-act="back" ${tr.step > 0 ? '' : 'disabled'} title="${escapeHtml(t('tr_btn_back'))}" aria-label="${escapeHtml(t('tr_btn_back'))}"><i class="fa-solid fa-rotate-left"></i></button>
                <button type="button" class="rpg-trial-btn ico" data-act="retreat" title="${escapeHtml(t('tr_btn_retreat'))}" aria-label="${escapeHtml(t('tr_btn_retreat'))}"><i class="fa-solid fa-person-walking-arrow-loop-left"></i></button>
                <button type="button" class="rpg-trial-btn stop ico" data-act="stop" title="${escapeHtml(t('tr_btn_stop_t'))}" aria-label="${escapeHtml(t('tr_btn_stop'))}"><i class="fa-solid fa-stop"></i></button>
            </div>
        </div>`;
    if (el.__html !== html) { el.innerHTML = html; el.__html = html; }   // the same card is not redrawn
}
/* the card is carried by its head, like the other papers; where it was put is kept on this device */

export const TRIAL_POS_KEY = 'rpg_map_trial_pos';

export function trialCardPlace(el) {
    let pos = null;
    try { pos = JSON.parse(localStorage.getItem(TRIAL_POS_KEY) || 'null'); } catch (e) { pos = null; }
    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return;
    const w = el.offsetWidth || 260;
    el.style.left = Math.max(4, Math.min(innerWidth - Math.min(w, innerWidth - 8) - 4, pos.x)) + 'px';
    el.style.top = Math.max(4, Math.min(innerHeight - 60, pos.y)) + 'px';
    el.style.right = 'auto';
}

export function trialCardDrag(el) {
    requestAnimationFrame(() => trialCardPlace(el));
    el.addEventListener('dragstart', e => e.preventDefault());
    el.addEventListener('pointerdown', e => {
        if (e.button !== 0 || !e.target.closest('.rpg-trial-head') || e.target.closest('button')) return;
        e.preventDefault();                                   // no text is picked up and carried instead of the card
        try { window.getSelection().removeAllRanges(); } catch (er) { }
        try { el.setPointerCapture(e.pointerId); } catch (er) { }
        const r = el.getBoundingClientRect();
        const sx = e.clientX, sy = e.clientY;
        let moved = false;
        const move = ev => {
            const dx = ev.clientX - sx, dy = ev.clientY - sy;
            if (!moved && Math.hypot(dx, dy) < 4) return;
            moved = true; el.classList.add('dragging');
            el.style.left = Math.max(4 - r.width + 60, Math.min(innerWidth - 60, r.left + dx)) + 'px';
            el.style.top = Math.max(4, Math.min(innerHeight - 40, r.top + dy)) + 'px';
            el.style.right = 'auto';
        };
        const up = () => {
            window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
            el.classList.remove('dragging');
            if (moved) { const b = el.getBoundingClientRect(); try { localStorage.setItem(TRIAL_POS_KEY, JSON.stringify({ x: Math.round(b.left), y: Math.round(b.top) })); } catch (er) { } }
        };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
}

export function onTrialCardClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    if (act === 'fold') { mapState.trialFold = !trialCollapsed(); saveMapState(); renderTrialCard(); return; }
    if (act === 'done') advanceTrial('', null);
    else if (act === 'back') trialStepBack();
    else if (act === 'retreat') pauseTrial(false);
    else if (act === 'stop') { if (confirm(t('tr_stop_q'))) stopTrial(); }
}

/* ---------- the end: a dispatch with the rewards ---------- */

export function closeTrialEnd() {
    const el = document.getElementById('rpg-trial-end');
    if (!el) return;
    el.classList.remove('show');
    document.removeEventListener('keydown', trialEndKey, true);
    setTimeout(() => el.remove(), 300);
}
// Escape takes what is chosen, like the main button: the loot is never lost by a stray key

export function trialEndKey(e) { if (e.key === 'Escape') { const el = document.getElementById('rpg-trial-end'); if (!el) return; e.stopPropagation(); takeTrialLoot(false); } }

export const TRIAL_REWARD_ICON = { item: '🎁', gold: '🪙', xp: '✨', skill: '🌿', key: '🗝️', secret: '📜' };
// on the end letter the same rewards are line icons in the letter's palette

export const TRIAL_REWARD_FA = { item: 'fa-gift', gold: 'fa-coins', xp: 'fa-star', skill: 'fa-seedling', key: 'fa-key', secret: 'fa-scroll' };
// where a reward will go, said before it is taken

export function trialRewardNote(r) {
    if (r.type === 'gold') return trialInv() ? t('tr_r_inv') : t('tr_r_trophy');
    if (r.type === 'xp') return t('tr_r_xp_n', { n: r.amount });
    if (r.type === 'skill') return t('tr_r_skill', { n: Math.max(1, Math.min(2, r.amount)) });
    if (r.type === 'key') return t('tr_r_key_n');
    if (r.type === 'secret') return trialDiary() ? t('tr_r_diary') : t('tr_r_trophy');
    return trialInv() ? t('tr_r_inv') : t('tr_r_trophy');
}

export function trialRewardLabel(r) { return r.type === 'gold' ? `${r.name} ×${r.amount}` : r.name; }
/* The rewards wait in the chat until they are taken: a reload, a chat switch or a closed window
   does not lose them. Each is a tag that can be left behind. */

export function showTrialEnd() {
    const loot = mapState && mapState.trialLoot;
    const old = document.getElementById('rpg-trial-end');
    if (old) old.remove();
    if (!loot || !Array.isArray(loot.rewards)) return;
    const el = document.createElement('div');
    el.id = 'rpg-trial-end';
    el.className = 'rpg-trial-end';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', t('tr_end_title'));
    const tower = loot.floor > 0;
    const rewards = loot.rewards.filter(r => (r.type !== 'xp' || trialVitals()) && (r.type !== 'skill' || trialSkills()));
    el.innerHTML = `
        <div class="rpg-trial-pack" title="${escapeHtml(t('tr_drag'))}">
        <div class="rpg-trial-env" aria-hidden="true"></div>
        <svg class="rpg-trial-end-seal" viewBox="0 0 70 96" aria-hidden="true"><path d="M26 52 L20 92 L30 80 L35 92 L40 80 L50 92 L44 52 Z" fill="#8a1f15"/><circle cx="35" cy="34" r="30" fill="none" stroke="#7a1a12" stroke-width="7" stroke-dasharray="2.5 4.5"/><circle cx="35" cy="34" r="27" fill="#a82a1e"/><circle cx="35" cy="34" r="27" fill="none" stroke="#6f160d" stroke-width="2"/><circle cx="35" cy="34" r="19" fill="none" stroke="#cf5142" stroke-width="1.5" opacity=".7"/><path d="M35 18 l4.6 9.6 10.4 1.3 -7.7 7.2 2 10.3 -9.3-5.1 -9.3 5.1 2-10.3 -7.7-7.2 10.4-1.3Z" fill="#f0d9a0"/></svg>
        <div class="rpg-trial-letter">
            <div class="rpg-trial-end-badge">${escapeHtml(tower ? t('tr_end_floor', { n: loot.floor }) : t('tr_end_badge'))}</div>
            <h3 class="rpg-trial-end-title"><span>${escapeHtml(loot.title)}</span></h3>
            <div class="rpg-trial-end-room">${escapeHtml(loot.room)}</div>
            ${rewards.length ? `<div class="rpg-trial-end-hint">${escapeHtml(t('tr_end_pick'))}</div>` : ''}
            <div class="rpg-trial-end-list">${rewards.length ? rewards.map((r, i) => `<button type="button" class="rpg-trial-end-item on" data-loot="${loot.rewards.indexOf(r)}" aria-pressed="true">
                <span class="rpg-trial-end-ic" aria-hidden="true"><i class="fa-solid ${TRIAL_REWARD_FA[r.type] || 'fa-gift'}"></i></span><b>${escapeHtml(trialRewardLabel(r))}</b>
                <small>${escapeHtml(trialRewardNote(r))}</small>${r.desc ? `<em>${escapeHtml(r.desc)}</em>` : ''}
                <i class="rpg-trial-end-tick" aria-hidden="true"></i></button>`).join('') : `<div class="rpg-trial-end-none">${escapeHtml(t('tr_end_none'))}</div>`}</div>
            <div class="rpg-trial-end-acts">
                ${tower ? `<button type="button" class="rpg-trial-btn main" data-end="next"><i class="fa-solid fa-stairs"></i> ${escapeHtml(t('tr_next_floor', { n: loot.floor + 1 }))}</button>` : ''}
                <button type="button" class="rpg-trial-btn${tower ? '' : ' main'}" data-end="close"><i class="fa-solid ${tower ? 'fa-door-open' : 'fa-box-open'}" aria-hidden="true"></i> <span>${escapeHtml(tower ? t('tr_leave_tower') : t('tr_end_ok'))}</span></button>
            </div>
        </div>
        </div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    document.addEventListener('keydown', trialEndKey, true);
    const count = () => {
        const n = el.querySelectorAll('.rpg-trial-end-item.on').length;
        const main = el.querySelector('[data-end="close"]');
        if (main && !tower) main.querySelector('span').textContent = rewards.length && !n ? t('tr_end_none_take') : t('tr_end_ok');
    };
    el.addEventListener('click', ev => {
        const item = ev.target.closest('.rpg-trial-end-item');
        if (item) {
            if (el.dataset.moved === '1') return;
            const on = !item.classList.contains('on');
            item.classList.toggle('on', on);
            item.setAttribute('aria-pressed', on ? 'true' : 'false');
            count();
            return;
        }
        const b = ev.target.closest('[data-end]');
        if (b) takeTrialLoot(b.dataset.end === 'next');
    });
    trialEndDraggable(el.querySelector('.rpg-trial-pack'));   // the letter, its envelope and seal move together
    const first = el.querySelector('[data-end]');
    if (first) setTimeout(() => { try { first.focus({ preventScroll: true }); } catch (e) { } }, 350);
}

export function takeTrialLoot(next) {
    const el = document.getElementById('rpg-trial-end');
    const loot = mapState && mapState.trialLoot;
    if (!loot) { closeTrialEnd(); return; }
    const chosen = el ? [...el.querySelectorAll('.rpg-trial-end-item.on')].map(x => loot.rewards[Number(x.dataset.loot)]).filter(Boolean) : loot.rewards.slice();
    const hit = findRoom(loot.ref);
    const sub = hit ? hit.sub : null;
    const got = giveTrialRewards(sub || { name: loot.room }, { title: loot.title, rewards: chosen.map(r => trialCapReward(r, loot.tier)) });
    mapState.trialLoot = null;
    saveMapState();
    renderTrialList();
    if (got.length) toastr.success(got.map(g => g.text).join(', '), t('tr_end_taken'));
    closeTrialEnd();
    if (next && sub) {
        const r = roomRef(sub);
        const blocks = (mapById(r && r.map) || {}).blocks || [];
        const bi = blocks.findIndex(bl => (bl.name || '') === (r && r.block));
        startTrial(sub, bi >= 0 ? bi : mapState.activeBlockIndex);
    }
}
// the letter is carried by hand, like the other papers; a tap on a reward still picks it

export function trialEndDraggable(box) {
    if (!box) return;
    box.addEventListener('pointerdown', e => {
        if (e.button !== 0 || e.target.closest('[data-end]')) return;
        const wrap = box.parentElement;
        const r = box.getBoundingClientRect();
        const sx = e.clientX, sy = e.clientY, ox = r.left, oy = r.top;
        let moved = false;
        wrap.dataset.moved = '';
        const move = ev => {
            const dx = ev.clientX - sx, dy = ev.clientY - sy;
            if (!moved && Math.hypot(dx, dy) < 6) return;
            if (!moved) { moved = true; box.classList.add('dragging'); try { box.setPointerCapture(e.pointerId); } catch (er) { } }
            const x = Math.max(8 - r.width + 60, Math.min(innerWidth - 60, ox + dx));
            const y = Math.max(8, Math.min(innerHeight - 50, oy + dy));
            box.style.left = x + 'px'; box.style.top = y + 'px'; box.style.margin = '0';
        };
        const up = () => {
            window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
            box.classList.remove('dragging');
            if (moved) { wrap.dataset.moved = '1'; setTimeout(() => { wrap.dataset.moved = ''; }, 0); }
        };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
}

/* ---------- the settings list: this chat's trials and trophies ---------- */

export function renderTrialList() {
    const box = document.getElementById('rpg-tr-list');
    if (!box) return;
    if (!getContext().chatId) { box.innerHTML = `<small>${escapeHtml(t('tr_list_nochat'))}</small>`; return; }
    const rooms = allRooms().filter(r => r.sub.trial && trialOf(r.sub));
    const trophies = trophyList();
    box.innerHTML = `
        <div class="rpg-tr-sub">${escapeHtml(t('tr_list_rooms'))}</div>
        ${rooms.length ? rooms.map((r, i) => {
            const tr = r.sub.trial;
            return `<div class="rpg-tr-row"><span>${trialGenre(tr.genre).icon} ${escapeHtml(r.room)}${multiMap() ? ` <i>· ${escapeHtml(r.mapName)}</i>` : ''}</span><span class="rpg-tr-row-meta">${escapeHtml(trialGenreLabel(tr.genre))} · ${tr.genre === 'tower' ? escapeHtml(t('tr_floor', { n: tr.floor })) : tr.tier + '/5'}${tr.state === 'done' ? ' ✓' : tr.state === 'active' ? ' ▶' : ''}</span>
                <button type="button" class="rpg-tr-x" data-room="${i}" title="${escapeHtml(t('tr_remove'))}" aria-label="${escapeHtml(t('tr_remove'))}"><i class="fa-solid fa-xmark"></i></button></div>`;
        }).join('') : `<small>${escapeHtml(t('tr_list_empty'))}</small>`}
        <div class="rpg-tr-sub">${escapeHtml(t('tr_trophies'))}</div>
        ${trophies.length ? trophies.map(x => `<div class="rpg-tr-row"><span>🏆 ${escapeHtml(x.name)}</span><span class="rpg-tr-row-meta" title="${escapeHtml(x.desc)}">${escapeHtml(x.from)}</span>
            <button type="button" class="rpg-tr-x" data-trophy="${escapeHtml(x.id)}" title="${escapeHtml(t('tr_trophy_del'))}" aria-label="${escapeHtml(t('tr_trophy_del'))}"><i class="fa-solid fa-xmark"></i></button></div>`).join('') : `<small>${escapeHtml(t('tr_trophies_empty'))}</small>`}`;
    box.querySelectorAll('[data-room]').forEach(b => b.addEventListener('click', () => {
        const r = rooms[Number(b.dataset.room)];
        if (!r || !confirm(t('tr_remove_q', { name: r.room }))) return;
        const a = activeTrial();
        if (a && a.sub === r.sub) stopTrial();
        delete r.sub.trial;
        saveMapState(); hooks.onRenderMapTree?.(); renderTrialList();
    }));
    box.querySelectorAll('[data-trophy]').forEach(b => b.addEventListener('click', () => {
        mapState.trophies = trophyList().filter(x => x.id !== b.dataset.trophy);
        saveMapState(); renderTrialList();
    }));
}

/* the chat changed / the page came back: the running trial picks up where it was */

export function resumeTrialForChat() {
    closeTrialEnd();
    const a = trialsOn() ? activeTrial() : null;
    if (!a && mapState && mapState.trialAt) { mapState.trialAt = null; }
    trialHold(!!a);
    updateTrialInjection();
    renderTrialCard();
    renderTrialList();
    // rewards not taken yet: the letter comes back
    if (mapState && mapState.trialLoot) { mapState.trialLoot = normalizeTrialLoot(mapState.trialLoot); if (mapState.trialLoot) showTrialEnd(); }
}

export function normalizeTrialLoot(l) {
    if (!l || typeof l !== 'object' || Array.isArray(l)) return null;
    const plan = normalizeTrialPlan({ title: l.title, steps: [{ kind: 'obstacle', goal: '-' }], rewards: l.rewards });
    if (!plan) return null;
    const ref = l.ref && typeof l.ref === 'object' ? { room: String(l.ref.room || ''), loc: String(l.ref.loc || ''), block: String(l.ref.block || ''), map: String(l.ref.map || '') } : null;
    const tier = trialClamp(l.tier, 1, 5, 5);
    return { ref, room: trialText(l.room, 100), title: plan.title, rewards: plan.rewards.map(r => trialCapReward(r, tier)), floor: trialClamp(l.floor, 0, 9999, 0), tier };
}

/* A swipe (or a delete) of the reply that ended a step takes that step back: the reply that won it
   is gone, so is the win. The grey mark lived in that variant and goes with it. */

export function trialStepUndo(id, gone) {
    const a = activeTrial();
    if (!a) return;
    const { tr } = a;
    const e = tr.endedBy;
    if (!e || e.id !== id || tr.step !== e.step + 1) return;
    const m = (getContext().chat || [])[id];
    if (!gone && m && m.extra && Array.isArray(m.extra.rpg_map_trial_note) && m.extra.rpg_map_trial_note.length) return;   // swiped back to the winning variant
    trialDropFoes(tr);
    tr.step = e.step; tr.replies = 0; tr.lastTick = ''; tr.endedBy = null;
    trialAddFoes(tr);
    saveMapState(); updateTrialInjection(); renderTrialCard();
    toastr.info(t('tr_step_undone', { n: tr.step + 1 }));
}
try {
    eventSource.on(event_types.MESSAGE_SWIPED, id => { try { trialStepUndo(Number(id), false); } catch (e) { console.warn('[RPG Map] trial swipe', e); } });
    eventSource.on(event_types.MESSAGE_DELETED, len => { try { const a = activeTrial(); if (a && a.tr.endedBy && a.tr.endedBy.id >= Number(len)) trialStepUndo(a.tr.endedBy.id, true); } catch (e) { console.warn('[RPG Map] trial delete', e); } });
} catch (e) { }
/* A healing skill from RPG Vitals used on someone of the party heals them here. */
window.addEventListener('rpg:vitals-skill', ev => {
    try {
        const d = ev.detail || {};
        const a = activeTrial();
        if (!a || !d.target || !a.tr.party) return;
        const key = Object.keys(a.tr.party).find(k => k.toLowerCase() === String(d.target).toLowerCase());
        if (!key) return;
        if (d.kind === 'heal') trialPartyChange(a.tr, [{ name: key, change: Math.max(1, Number(d.amount) || 15) }]);
    } catch (e) { }
});
