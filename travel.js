import { extension_settings, getContext } from '../../../extensions.js';
import { extension_prompt_roles, saveChatDebounced, saveSettingsDebounced, setExtensionPrompt } from '../../../../script.js';
import { CHOICES_PROMPT_DEFAULT } from './prompts.js';
import { escapeHtml, isJunkText, mesHash } from './utils.js';
import { PROMPT_KEY, SOLO_KEY, activeMapId, activeTrial, defaultSettings, getActiveBlocks, hooks, isGroupChat, mapState, ohSettings, ownsChat, playerRef, roomRef, saveMapState, settings, trialStepNow, whereOf, whoIsIn } from './state.js';
import { LOCALES, langObj, t } from './i18n.js';
import { callAI, callAIShaped, primaryCharName } from './api.js';
import { sceneEnter } from './backdrop.js';
import { updateOverheardInjection, whereOnTravel, whereRejoin } from './overhear.js';
import { checkVoices, updateWhereaboutsInjection } from './world.js';

export function invBridge() {
    const inv = window.RPG && window.RPG.inventory;
    return (inv && inv.available) ? inv : null;
}

export function getInventoryItems() {
    const inv = invBridge();
    if (inv && typeof inv.list === 'function') {
        try { return inv.list(); } catch (e) { /* fall through */ }
    }
    const context = getContext();
    const rpgEngineState = extension_settings['tavern_rpg_engine']?.chatStates?.[context.chatId];
    return rpgEngineState?.inventory || [];
}


export function removeInventoryItem(keyId) {
    const inv = invBridge();
    if (inv && typeof inv.remove === 'function') {
        try { inv.remove(keyId); return; } catch (e) { /* fall through */ }
    }
    const context = getContext();
    const rpgEngineState = extension_settings['tavern_rpg_engine']?.chatStates?.[context.chatId];
    if (rpgEngineState && rpgEngineState.inventory) {
        rpgEngineState.inventory = rpgEngineState.inventory.filter(i => i && String(i.id) !== String(keyId));
        if (typeof saveSettingsDebounced === 'function') saveSettingsDebounced();
    }
}

// Item is a "key/lockpick" in either language.
// Word-start match, not substring: a plain .includes('ключ') used to flag
// "выключатель" / "заключение" as keys.

export function itemIsKeyLike(name) {
    const n = String(name || '').toLowerCase();
    const words = new Set([...(langObj().key_words || []), ...(LOCALES.en.key_words || []), ...(LOCALES.ru.key_words || [])]);
    const tokens = n.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    for (const w of words) {
        const stem = String(w).toLowerCase();
        if (tokens.some(tk => tk.startsWith(stem))) return true;
    }
    return false;
}

export function itemIsPickLike(name) {
    const n = String(name || '').toLowerCase();
    return n.includes('pick') || n.includes('отмычк') || n.includes('lockpick');
}
// Robust success chance even if the inventory item has no `chance` field.
// A real key defaults to 85% (never a guaranteed 100%); a lockpick to 40%.

export function keyChance(key) {
    if (typeof key.chance === 'number' && !isNaN(key.chance)) return key.chance;
    return itemIsPickLike(key.name) ? 40 : 85;
}

// === MAP RENDER WITH TABS & BUILDER ===

export async function getTravelInfo(fromName, toName) {
    if (!mapState.travelTimes) mapState.travelTimes = {};
    const key = `${fromName}->${toName}`;
    if (mapState.travelTimes[key]) return mapState.travelTimes[key];
    const myChat = getContext().chatId;
    let info = { distance: t('travel_default_distance'), time: t('travel_default_time') };
    try {
        const sys = `Estimate a realistic travel distance and time between two in-world places, fitting the story's setting and era. Keep both very short. ${t('ai_lang_text')}
Output strictly JSON: { "distance": "e.g. 3 miles", "time": "e.g. 30 minutes" }`;
        const r = await callAI(sys, `From "${fromName}" to "${toName}".`);
        if (r && r.distance && r.time) info = { distance: r.distance, time: r.time };
    } catch (e) {}
    if (!ownsChat(myChat)) return info;   // chat changed: hand the info back, but don't cache/save
    mapState.travelTimes[key] = info;
    saveMapState();
    return info;
}

// Mark a room as the current location WITHOUT writing anything to the chat.
// Useful when a scene already starts you somewhere (e.g. the foyer) and you
// just want the map/context to catch up, not narrate a journey.
/* When you moved on the map, counted in messages: the suite's "where are we" takes the newer
   of this and the story's last change of place (window.RPG.world). */

export function stampMove() { try { mapState.movedAt = (getContext().chat || []).length; } catch (e) { } }

export function setCurrentHere(sub, blockIndex) {
    stampMove();
    mapState.activeBlockIndex = blockIndex;
    mapState.activeSubloc = sub;
    mapState.hereMap = activeMapId();          // (1.10.5) the map you are on
    mapState.soloHistoryCount = 0;
    saveMapState();
    hooks.onRenderMapTree?.();
    $('#rpg-map-modal').removeClass('visible');
    updateSoloBar();
    updateContextInjection();
    sceneEnter(sub);
    setTimeout(checkVoices, 1200);
}


export async function startTravel(sub, blockIndex, isSolo = false, opts = {}) {
    const myChat = getContext().chatId;
    const charName = primaryCharName();
    const activeBlocks = getActiveBlocks();

    /* The encounter is rolled HERE, before anything reaches the textarea, and its
       situation is written in parallel with the travel estimate. It used to be rolled
       after the arrival line was already in the box and only popped up once its own AI
       call came back — by then the person had sent the message, the reply was being
       written, and the outcome could only go into the NEXT message, where it no longer
       meant anything. */
    const encounterRolled = !(opts && opts.noEncounter) && Math.random() < (settings.eventChance ?? 0.25);
    const encounterReady = encounterRolled ? buildMapEncounter(sub) : null;
    if (encounterRolled) holdSendForEncounter(true);

    // Compose the full message FIRST, set the textarea ONCE at the end.
    // Previously the travel line was written and then immediately overwritten
    // by the "go alone / go together" line — the journey narration never
    // reached the chat (and the getTravelInfo AI call was wasted).
    let travelMsg = '';
    if (mapState.activeBlockIndex !== blockIndex) {
        const oldBlockName = activeBlocks[mapState.activeBlockIndex] ? activeBlocks[mapState.activeBlockIndex].name : (activeBlocks[blockIndex]?.name || "start");
        const newBlockName = activeBlocks[blockIndex] ? activeBlocks[blockIndex].name : "the new location";

        if (oldBlockName !== newBlockName) {
            const tr = await getTravelInfo(oldBlockName, newBlockName);   // may await the AI
            if (!ownsChat(myChat)) { holdSendForEncounter(false); return; }   // chat changed while estimating the journey
            travelMsg = t('sys_travel', { old: oldBlockName, new: newBlockName, dist: tr.distance, time: tr.time, char: charName });
        }
        mapState.activeBlockIndex = blockIndex;
    }

    // who goes along and who stays: decided against the room being left
    try { whereOnTravel(playerRef(), isSolo, mapState.isSolo); } catch (e) { console.warn('[RPG Map] where/travel', e); }
    mapState.activeSubloc = sub;
    mapState.hereMap = activeMapId();          // (1.10.5) the map you are on
    mapState.isSolo = isSolo;
    stampMove();
    mapState.soloHistoryCount = 0;

    saveMapState();
    hooks.onRenderMapTree?.();
    $('#rpg-map-modal').removeClass('visible');
    updateSoloBar();
    updateContextInjection();
    sceneEnter(sub);
    setTimeout(checkVoices, 1200);                     // after the arrival, not over it

    const goMsg = isSolo
        ? t('sys_go_alone', { name: sub.name })
        : t('sys_go_together', { name: sub.name, desc: sub.desc || t('default_room') });
    if (isSolo) toastr.info(t('toast_solo_enter', { name: sub.name }));
    // who is in that room by "Who is where" — the story model knows nothing of the note otherwise
    const hereNow = (() => {
        try {
            if (!ohSettings().announce) return '';
            const ref = roomRef(sub);
            const people = whoIsIn(ref).map(n => { const w = whereOf(n); return w.doing ? `${n} (${w.doing})` : n; });
            return people.length ? t('sys_here_now', { list: people.join(', ') }) : '';
        } catch (e) { return ''; }
    })();
    const arrival = (travelMsg ? travelMsg + '\n\n' : '') + goMsg + (hereNow ? '\n' + hereNow : '');
    $('#send_textarea').val(arrival).trigger('input');

    // hidden random encounter (not every time): resolved BEFORE the arrival is sent,
    // so the reply that describes the arrival also describes what happened on it
    if (encounterReady) {
        showEncounterLoading();
        const enc = await encounterReady;
        if (!ownsChat(myChat)) { holdSendForEncounter(false); return; }   // don't pop an encounter from the old chat
        showEncounterModal(sub, enc, arrival);
    }
}

// === HIDDEN RANDOM ENCOUNTERS (reaction mini-game + inventory + consequences) ===

export const ENCOUNTER_AI_TIMEOUT_MS = 20000;   // a stuck model must not hold the send button forever


export async function buildMapEncounter(sub) {
    let enc = {
        situation: t('enc_default_situation', { name: sub.name }),
        success: t('enc_default_success'),
        fail: t('enc_default_fail')
    };
    try {
        const sys = `Create a SHORT hidden random encounter for a player who just entered a location in an RPG.
It should be a small surprise, threat or opportunity. Keep it tense and brief.
Output strictly JSON: { "situation": "1-2 sentences: what suddenly happens", "success": "1 sentence consequence if the player reacts fast/well", "fail": "1 sentence consequence if the player reacts slowly/poorly" }
${t('ai_lang_text')} Fit the location.`;
        const timeout = new Promise(res => setTimeout(() => res(null), ENCOUNTER_AI_TIMEOUT_MS));
        const r = await Promise.race([callAI(sys, `Location: "${sub.name}". Description: ${sub.desc || 'unknown'}.`), timeout]);
        if (r && r.situation) enc = { situation: r.situation, success: r.success || enc.success, fail: r.fail || enc.fail };
    } catch (e) {}
    return enc;
}

/* While an encounter is open the arrival line is already in the box, and sending it
   would cut the event out of the very message it belongs to. So sending waits:
   both the button and Enter are caught in the capture phase, before SillyTavern's own
   handlers see them. Skipping or finishing the event releases it at once. */

export let encounterPending = false;

export function holdSendForEncounter(on) { encounterPending = !!on; }

export function blockSendWhilePending(e) {
    if (!encounterPending) return;
    if (e.type === 'keydown') {
        if (e.key !== 'Enter' || e.shiftKey || e.target?.id !== 'send_textarea') return;
    } else if (!(e.target && e.target.closest && e.target.closest('#send_but'))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    toastr.info(t('enc_hold_send'));
    $('#rpg-encounter-modal').fadeIn();
}
document.addEventListener('click', blockSendWhilePending, true);
document.addEventListener('keydown', blockSendWhilePending, true);


export function showEncounterLoading() {
    let modal = $('#rpg-encounter-modal');
    if (modal.length === 0) { $('body').append('<div id="rpg-encounter-modal"></div>'); modal = $('#rpg-encounter-modal'); }
    clearEncounterTimers();
    modal.html(`
        <div class="rpg-enc-card">
            <div class="rpg-enc-tag"><i class="fa-solid fa-bolt"></i> ${t('enc_tag')}</div>
            <div class="rpg-enc-situation"><i class="fa-solid fa-feather-pointed fa-beat-fade"></i> ${escapeHtml(t('enc_loading'))}</div>
        </div>
    `);
    modal.fadeIn();
}


export let encounterTimers = [];

export function clearEncounterTimers() {
    encounterTimers.forEach(id => clearTimeout(id));
    encounterTimers = [];
}


export function showEncounterModal(sub, enc, arrival = '') {
    let modal = $('#rpg-encounter-modal');
    if (modal.length === 0) { $('body').append('<div id="rpg-encounter-modal"></div>'); modal = $('#rpg-encounter-modal'); }
    clearEncounterTimers();

    const items = getInventoryItems().slice(0, 4);
    const itemsHtml = items.length
        ? `<div class="rpg-enc-items-title">${t('enc_items_title')}</div><div class="rpg-enc-items">` +
          items.map(i => `<button class="rpg-enc-item" data-id="${escapeHtml(i.id)}" data-name="${escapeHtml(i.name)}">${escapeHtml(i.name)}</button>`).join('') + `</div>`
        : '';

    modal.html(`
        <div class="rpg-enc-card">
            <div class="rpg-enc-tag"><i class="fa-solid fa-bolt"></i> ${t('enc_tag')}</div>
            <div class="rpg-enc-situation">${escapeHtml(enc.situation)}</div>
            <div class="rpg-enc-game">
                <div class="rpg-enc-instructions">${t('enc_instructions')}</div>
                <button class="rpg-enc-react" id="rpg-enc-react">${t('enc_wait')}</button>
            </div>
            ${itemsHtml}
            <div class="rpg-enc-result" id="rpg-enc-result"></div>
            <div style="text-align:center; margin-top:8px;">
                <span id="rpg-enc-skip" style="font-size:0.75rem; color:#9a917e; cursor:pointer; text-decoration:underline;">${t('enc_skip')}</span>
            </div>
        </div>
    `);
    modal.fadeIn();

    const btn = $('#rpg-enc-react');
    let armed = false, done = false;

    // FIX: button stays clickable from the start so an early press can fail;
    // it only turns green (armed) after a random delay.
    const armDelay = 900 + Math.random() * 2200;
    const armTimer = setTimeout(() => {
        if (done) return;
        armed = true;
        btn.addClass('armed').text(t('enc_react'));
        const slowTimer = setTimeout(() => { if (!done) finish('fail'); }, 1400); // reaction window
        encounterTimers.push(slowTimer);
    }, armDelay);
    encounterTimers.push(armTimer);

    btn.off('click').on('click', () => {
        if (done) return;
        finish(armed ? 'success' : 'early'); // pressing before green = too early = fail
    });

    $('.rpg-enc-item').off('click').on('click', function () {
        if (done) return;
        removeInventoryItem($(this).attr('data-id'));
        finish('item', $(this).attr('data-name'));
    });

    $('#rpg-enc-skip').off('click').on('click', () => { clearEncounterTimers(); holdSendForEncounter(false); modal.fadeOut(); });

    function finish(kind, itemName) {
        if (done) return;
        done = true;
        clearEncounterTimers();
        btn.prop('disabled', true).removeClass('armed');
        let outcome, cls;
        if (kind === 'success') { outcome = enc.success; cls = 'ok'; }
        else if (kind === 'item') { outcome = t('enc_item_outcome', { item: itemName, success: enc.success }); cls = 'ok'; }
        else if (kind === 'early') { outcome = t('enc_early') + ' ' + enc.fail; cls = 'bad'; }
        else { outcome = enc.fail; cls = 'bad'; }

        $('.rpg-enc-item, .rpg-enc-react').prop('disabled', true).css('opacity', 0.5);
        $('#rpg-enc-result').attr('class', 'rpg-enc-result ' + cls)
            .html(`${escapeHtml(outcome)}<br><button id="rpg-enc-send" class="rpg-enc-send"><i class="fa-solid fa-paper-plane"></i> ${t(arrival ? 'enc_send_merged' : 'enc_send')}</button>`);
        $('#rpg-enc-send').off('click').on('click', () => {
            const msg = t('sys_encounter', { name: sub.name, situation: enc.situation, outcome });
            const cur = String($('#send_textarea').val() || '');
            // The arrival line is normally still in the box; the event joins it there.
            // If the person cleared or rewrote the box, the event is simply added.
            const text = (arrival && !cur.includes(arrival))
                ? (cur ? cur + '\n\n' : '') + arrival + '\n\n' + msg
                : (cur ? cur + '\n\n' : '') + msg;
            $('#send_textarea').val(text).trigger('input');
            holdSendForEncounter(false);
            modal.fadeOut();
        });
    }
}


export function endSoloAdventure() {
    toastr.info(t('toast_return'));
    try { whereRejoin(); } catch (e) { }
    mapState.isSolo = false;
    saveMapState();
    updateSoloBar();
    updateContextInjection();
    decorateAllChoices();

    const name = mapState.activeSubloc ? mapState.activeSubloc.name : '';
    $('#send_textarea').val(t('sys_end_solo', { name })).trigger('input');
}


export function updateSoloBar() {
    let bar = $('#rpg-solo-bar');
    if (bar.length === 0) {
        $('body').append(`<div id="rpg-solo-bar"></div>`);
        bar = $('#rpg-solo-bar');
    }

    if (!settings.enabled || !mapState.isSolo || !mapState.activeSubloc) {
        bar.fadeOut(); return;
    }

    bar.html(`
        <div class="rpg-solo-title"><i class="fa-solid fa-shoe-prints"></i> ${t('solo_title')}</div>
        <div class="rpg-solo-loc">${t('solo_at')} <b>${escapeHtml(mapState.activeSubloc.name)}</b></div>
        <button id="rpg-end-solo" class="rpg-solo-return"><i class="fa-solid fa-arrow-left-long"></i> ${t('btn_return_char')}</button>
    `);
    bar.fadeIn();

    $('#rpg-end-solo').off('click').on('click', endSoloAdventure);
}

// The original explore rule, word for word — only the place, description and language
// became {ROOM} {DESC} {LANG} so it can be edited in the settings.

export const EXPLORE_RULE_DEFAULT = `[CRITICAL SYSTEM RULE: Active Location is "{ROOM}". Description: "{DESC}".
The main character is ABSENT from this scene. You are temporarily FORBIDDEN from acting, speaking, or generating thoughts as the character.
Instead, you must act as the WORLD STORYTELLER / GAME MASTER.
Describe the player's immediate surroundings in "{ROOM}".
Let them explore, search drawers, meet local NPCs, or encounter small RPG challenges.
{LANG} Provide choices or ask what the player does next.]`;


export function injPos() { return settings.inChat ? 1 : 2; }

export function updateContextInjection() {
    try { updateOverheardInjection(); updateWhereaboutsInjection(); } catch (e) { }
    try { hooks.onUpdateTrialInjection?.(); } catch (e) { }
    if (!settings.enabled || settings.injectDepth < 0) {
        try { setExtensionPrompt(SOLO_KEY, '', 1, 0, false, extension_prompt_roles.SYSTEM); } catch (e) { }
        return;
    }

    let openRooms = [];
    let lockedRooms = [];

    const activeBlocks = getActiveBlocks();
    activeBlocks.forEach(b => {
        (b.locations || []).forEach(l => {
            (l.sublocs || []).forEach(s => {
                if (s.locked) lockedRooms.push(s.name); else openRooms.push(s.name);
            });
        });
    });

    let text = `\n[Map Context: Active Location: "${mapState.activeSubloc ? mapState.activeSubloc.name : 'None'}". Available places: ${openRooms.join(', ')}. Locked places: ${lockedRooms.join(', ')}]\n`;
    /* The Scene Card moved on and the map was not moved with it (the note was put off, or it is set to ask).
       The map must not tell the model an old room — "the water tower" while they ride a train, with
       "Felix's study" offered as a place to walk to. Code only:
       - the card's place is another room of this map: that room is named as the active one;
       - the card's place is on no map at all (a train, a road): only that, no rooms to walk to.
       Exploring alone and "Follow the Scene Card: off" keep the map's own word, as before. */
    const away = hooks.onSceneAway?.();
    if (away && away.kind === 'room') text = `\n[Map Context: Active Location: "${away.name}". Available places: ${openRooms.join(', ')}. Locked places: ${lockedRooms.join(', ')}]\n`;
    else if (away && away.kind === 'off') text = `\n[Map Context: Right now the story is away from the mapped places: "${away.loc}". The rooms of the map are not here.]\n`;

    /* BUG FIX (1.7.0). The explore rule used to ride in the same injection as the map
       context, at position 2 — BEFORE_PROMPT, the very top of the prompt, ahead of the
       system prompt and the card. Depth is ignored there, so a long or stubborn card
       simply outweighed a rule the model read thousands of tokens earlier; pasting the
       same words into a message worked because there they sat at the very end.
       The rule now goes into the chat itself, at its own depth (Settings → Exploring
       alone), next to the latest messages. Its words are editable there; the default is
       the original rule. The map context stays exactly where it was. */
    let solo = '';
    if (mapState.isSolo && mapState.activeSubloc) {
        const ex = settings.explore || defaultSettings.explore;
        const tpl = String(ex.rule || '').trim() ? ex.rule : EXPLORE_RULE_DEFAULT;
        solo = '\n' + tpl.split('{ROOM}').join(mapState.activeSubloc.name)
            .split('{DESC}').join(mapState.activeSubloc.desc || 'A simple room.')
            .split('{LANG}').join(t('inject_solo_lang'));
        // only when the main model is asked to write the choices itself
        if (ex.choicesFrom === 'main') solo += `\n[End EVERY reply with ${ex.count || 4} choices for what the player can do next, each on its own line in exactly this form: [A] … [B] … — short actions, and nothing after them.]`;
        solo += '\n';
    }

    setExtensionPrompt(PROMPT_KEY, text, injPos(), settings.injectDepth, false, extension_prompt_roles.SYSTEM);
    setExtensionPrompt(SOLO_KEY, solo, 1, (settings.explore || defaultSettings.explore).depth, false, extension_prompt_roles.SYSTEM);
}

/* ============================================================
   CHOICES AS BUTTONS (1.7.0)
   While exploring alone, the storyteller ends each reply with [A]…[D]. Those lines
   are shown as buttons in the message itself — the message text in the chat is
   never changed, only how it is drawn — plus a field for a move of your own.
   A press sends "[B] …" as your message. Only replies written during exploration
   are touched, and only the newest one can be answered.
   ============================================================ */

export const CHOICE_RE = /^\s*(?:[-*•–]\s*)?(?:\*\*|__|\*|_)?\s*[\[(]?\s*([A-FА-Е]|[1-6])\s*[\])\.:]\s*(?:\*\*|__|\*|_)?\s*(.+?)\s*(?:\*\*|__|\*|_)?\s*$/u;

export function parseChoices(mes) {
    const lines = String(mes || '').replace(/\r/g, '').split('\n');
    let end = lines.length - 1;
    while (end >= 0 && !lines[end].trim()) end--;
    const found = [];
    let i = end;
    for (; i >= 0; i--) {
        const l = lines[i];
        if (!l.trim()) { if (found.length) continue; else break; }
        // a line can be wrapped in emphasis as a whole: "*- [A] …*", "_- [B] …_"
        const m = CHOICE_RE.exec(l) || CHOICE_RE.exec(l.replace(/^\s*(?:\*\*|__|\*|_)(?=\s*[-•–]\s*[\[(]?\s*(?:[A-FА-Е]|[1-6])\s*[\])\.:])/u, ''));
        if (!m) break;
        found.unshift({ key: m[1].toUpperCase(), text: m[2].replace(/^[*_]+|[*_]+$/g, '').trim() });
    }
    if (found.length < 2 || found.length > 6) return null;
    // the keys must run in order within one kind (A B C… / А Б В… / 1 2 3…) — a list in the story is not a menu
    const ORDERS = ['ABCDEF', 'АБВГДЕ', '123456'];
    const kind = ORDERS.find(o => o.includes(found[0].key));
    for (let k = 1; k < found.length; k++) {
        if (kind.indexOf(found[k].key) !== kind.indexOf(found[k - 1].key) + 1) return null;
    }
    let cut = i + 1;
    // an optional question just above the choices ("What do you do next?")
    let head = '';
    let j = i;
    while (j >= 0 && !lines[j].trim()) j--;
    if (j >= 0) {
        const h = lines[j].trim().replace(/^[*_]+|[*_]+$/g, '').trim();
        if (h.length <= 80 && /[?:？]$/.test(h)) { head = h; cut = j; }
    }
    return { before: lines.slice(0, cut).join('\n').replace(/\s+$/, ''), head, options: found };
}

export function trialMsgSet() {
    if (!Array.isArray(mapState.trialMsgIds)) mapState.trialMsgIds = [];
    return mapState.trialMsgIds;
}
// choices under the replies of a running trial, as when exploring alone (the second model writes them)

export function trialChoicesNow() {
    try { const ex = settings.explore || defaultSettings.explore; return ex.choicesFrom !== 'off' && !!activeTrial(); } catch (e) { return false; }
}

export function soloMsgSet() {
    if (!Array.isArray(mapState.soloMsgIds)) mapState.soloMsgIds = [];
    return mapState.soloMsgIds;
}

export function choiceGenerating() { try { return $('#mes_stop').is(':visible'); } catch (e) { return false; } }
// a short fingerprint of a reply: choices belong to THIS text, not to a later swipe of it

export const choiceLoading = new Set();   // message ids being asked about right now

export const choiceFailed = new Set();
/* In a group, several characters answer one after another. Choices and the step check wait for the round
   to end and are made once, for its last reply: no sets that die a second later, no paid requests for them. */

export async function groupRoundSettled(id) {
    if (!isGroupChat()) return true;
    const myChat = getContext().chatId;
    let calm = 0;
    for (let i = 0; i < 600 && calm < 3; i++) {
        await new Promise(r => setTimeout(r, 300));
        if (!ownsChat(myChat)) return false;
        calm = choiceGenerating() ? 0 : calm + 1;
    }
    const chat = getContext().chat || [];
    for (let i = chat.length - 1; i >= 0; i--) { const m = chat[i]; if (m && !m.is_system) return i === id && !m.is_user; }
    return false;
}

export async function suggestChoicesAuto(id) {
    if (!(await groupRoundSettled(id))) return;
    return suggestChoices(id);
}

export async function suggestChoices(id) {
    const ex = settings.explore || defaultSettings.explore;
    const ctx = getContext();
    const myChat = ctx.chatId;
    const m = ctx.chat && ctx.chat[id];
    if (!m || m.is_user || choiceLoading.has(id)) return;
    const hash = mesHash(m.mes);
    choiceLoading.add(id); choiceFailed.delete(id);
    decorateChoices(id);
    try {
        const from = Math.max(0, id + 1 - (ex.scan || 6));
        const lines = ctx.chat.slice(from, id + 1).filter(x => x && !x.is_system)
            .map(x => `${x.name}: ${String(x.mes || '').replace(/\s+/g, ' ').trim().slice(0, 1500)}`).join('\n\n');
        const sub = mapState.activeSubloc;
        const sys = (String(ex.prompt || '').trim() ? ex.prompt : CHOICES_PROMPT_DEFAULT)
            .split('{N}').join(String(ex.count || 4)).split('{LANG}').join(t('ai_lang_text'));
        // during a trial the choices know its step
        let stepLine = '';
        try {
            const a = (trialMsgSet().includes(id) || mapState.isSolo) ? activeTrial() : null;
            const st = a ? trialStepNow(a.tr) : null;
            if (st) stepLine = `Current trial step: ${st.goal}.${st.hint ? ` Hint: ${st.hint}.` : ''} Offer at least one action that moves this step forward.\n\n`;
        } catch (e) { stepLine = ''; }
        // your skills from the RPG Vitals tree, when they are awake: one choice may use one of them
        let skillLine = '';
        try {
            const v = window.RPG && window.RPG.vitals;
            const list = v && v.available && typeof v.skillsNow === 'function' ? v.skillsNow() : [];
            if (list.length) skillLine = `Skills ${ctx.name1 || 'the player'} can use now: ${list.map(x => `${x.name}${x.desc ? ' — ' + x.desc : ''}`).join('; ').slice(0, 1500)}. When one fits the moment and moves the story, one choice may use it: begin that choice with the skill's name in brackets, like "[Name] …".\n\n`;
        } catch (e) { skillLine = ''; }
        const user = `${sub ? `Place: "${sub.name}" — ${sub.desc || ''}\n\n` : ''}${stepLine}${skillLine}Latest messages:\n${lines}`;
        const opts = await callAIShaped(sys, user, raw => {
            const arr = Array.isArray(raw) ? raw : (raw && (raw.options || raw.choices || raw.actions));
            if (!Array.isArray(arr)) return null;
            const clean = arr.map(o => typeof o === 'string' ? o : (o && (o.text || o.action || o.option)))
                .filter(o => typeof o === 'string' && o.trim() && !isJunkText(o)).map(o => o.replace(/^\s*(?:\[?[A-FА-Е1-6][\])\.:]\s*)/u, '').trim().slice(0, 300));
            return clean.length >= 2 ? clean.slice(0, ex.count || 4) : null;
        }, 'choices', { model: String(ex.model || '').trim() || undefined });
        if (!ownsChat(myChat)) return;
        const live = getContext().chat[id];
        if (!opts || !live || mesHash(live.mes) !== hash) { if (!opts) choiceFailed.add(id); return; }
        if (!live.extra) live.extra = {};
        live.extra.rpg_map_choices = { h: hash, options: opts };
        saveChatDebounced();
    } catch (e) {
        console.warn('[RPG Map] choices failed', e);
        choiceFailed.add(id);
    } finally {
        choiceLoading.delete(id);
        decorateChoices(id);
    }
}

export function decorateChoices(id) {
    try {
        if (!settings.enabled) return;
        id = Number(id);
        const inTrial = trialMsgSet().includes(id);
        if (!soloMsgSet().includes(id) && !inTrial) return;
        const ex = settings.explore || defaultSettings.explore;
        if (ex.choicesFrom === 'off') return;
        const fromModel2 = ex.choicesFrom === 'model2' || inTrial;
        const ctx = getContext();
        const m = ctx.chat && ctx.chat[id];
        if (!m || m.is_user || m.is_system) return;
        const el = document.querySelector(`#chat .mes[mesid="${id}"] .mes_text`);
        if (!el || el.querySelector('textarea')) return;           // being edited right now
        el.querySelectorAll(':scope > .rpg-choices').forEach(n => n.remove());
        const last = ctx.chat.length - 1;
        const live = id === last && (mapState.isSolo || (inTrial && !!activeTrial()));
        const next = ctx.chat[id + 1];
        const chosenText = next && next.is_user ? String(next.mes || '') : '';
        // 1) choices written in the reply itself — the list is drawn as buttons in its place
        const parsed = parseChoices(m.mes);
        let options = null, head = '', replaceText = false;
        if (parsed) { options = parsed.options; head = parsed.head; replaceText = true; }
        // 2) choices from the second model, stored with the reply they belong to
        else if (fromModel2) {
            const st = m.extra && m.extra.rpg_map_choices;
            if (st && st.h === mesHash(m.mes) && Array.isArray(st.options)) options = st.options.map((txt, i) => ({ key: 'ABCDEF'[i], text: txt }));
        }
        let panel;
        if (options) {
            const chosen = (/^\s*\[([A-FА-Г1-6])\]/u.exec(chosenText) || [])[1] || '';
            panel = `<div class="rpg-choices${live ? '' : ' done'}" data-mesid="${id}">
                <div class="rpg-choices-head"><i class="fa-solid fa-shoe-prints"></i> <span>${escapeHtml(head || t('choices_title'))}</span>
 ${live && !replaceText && fromModel2 ? `<i class="fa-solid fa-rotate rpg-choices-again" title="${escapeHtml(t('choices_again'))}"></i>` : ''}</div>
                ${options.map(o => { const sk = choiceSkill(o.text); const br = sk ? null : /^\s*\[([^\]]{1,60})\]\s*(.*)$/s.exec(o.text); return `<button class="rpg-choice${chosen === o.key ? ' chosen' : ''}${sk ? ' skill' : ''}" data-key="${escapeHtml(o.key)}"${sk ? ` data-skill="${escapeHtml(sk.id)}" title="${escapeHtml(t('choice_skill_t', { name: sk.name }))}"` : ''} ${live ? '' : 'disabled'}>
                    <span class="rpg-choice-key">${sk ? '✦' : escapeHtml(o.key)}</span><span class="rpg-choice-text">${sk ? `<b class="rpg-choice-sk">${escapeHtml(sk.name)}</b> ${escapeHtml(sk.rest)}` : br ? `<b class="rpg-choice-sk">${escapeHtml(br[1].trim())}</b> ${escapeHtml(br[2].trim())}` : escapeHtml(o.text)}</span></button>`; }).join('')}
            </div>`;
        } else if (live && fromModel2) {
            panel = choiceLoading.has(id)
                ? `<div class="rpg-choices wait" data-mesid="${id}"><i class="fa-solid fa-feather-pointed fa-beat-fade"></i> ${escapeHtml(t('choices_loading'))}</div>`
                : `<div class="rpg-choices wait" data-mesid="${id}"><button class="rpg-choices-ask"><i class="fa-solid fa-shoe-prints"></i> ${escapeHtml(t('choices_retry'))}</button></div>`;
        } else return;
        if (replaceText) {
            const fmt = typeof ctx.messageFormatting === 'function'
                ? ctx.messageFormatting(parsed.before, m.name, false, false, id)
                : escapeHtml(parsed.before).replace(/\n/g, '<br>');
            el.innerHTML = fmt + panel;
        } else {
            el.insertAdjacentHTML('beforeend', panel);
        }
    } catch (e) { console.warn('[RPG Map] choices', e); }
}

export function decorateAllChoices() {
    const ids = [...new Set(soloMsgSet().concat(trialMsgSet()))];
    if (!ids.length) return;
    const len = (getContext().chat || []).length;
    ids.filter(id => id < len).forEach(decorateChoices);
}
// a choice that begins with "[Skill name]" is the use of that skill (only the skills awake now)

export function choiceSkill(text) {
    const m = /^\s*\[([^\]]{1,60})\]\s*(.*)$/s.exec(String(text || ''));
    if (!m) return null;
    try {
        const v = window.RPG && window.RPG.vitals;
        const list = v && typeof v.skillsNow === 'function' ? v.skillsNow() : [];
        const want = m[1].trim().toLowerCase();
        const sk = list.find(x => String(x.name).trim().toLowerCase() === want);
        return sk ? { id: sk.id, name: sk.name, rest: m[2].trim() } : null;
    } catch (e) { return null; }
}

export function sendChoice(text) {
    const msg = String(text || '').trim();
    if (!msg) return;
    if (choiceGenerating()) { toastr.info(t('choices_busy')); return; }
    $('#send_textarea').val(msg).trigger('input');
    $('#send_but').trigger('click');
}
$(document).off('click.rpgChoice').on('click.rpgChoice', '.rpg-choices .rpg-choice', function (e) {
    e.preventDefault();
    if (this.disabled) return;
    if (choiceGenerating()) { toastr.info(t('choices_busy')); return; }   // nothing is chosen until it can be sent
    const box = this.closest('.rpg-choices');
    const key = this.dataset.key;
    let text = this.querySelector('.rpg-choice-text')?.textContent || '';
    // a skill: its price is paid first; if it cannot be (cooling down, no mana) nothing is sent
    if (this.dataset.skill) {
        const v = window.RPG && window.RPG.vitals;
        if (!v || typeof v.useSkill !== 'function' || !v.useSkill(this.dataset.skill)) return;
        const name = this.querySelector('.rpg-choice-sk')?.textContent || '';
        text = name ? `«${name}»: ${text.slice(name.length).trim()}` : text;
    }
    box.querySelectorAll('.rpg-choice').forEach(b => { b.disabled = true; });
    this.classList.add('chosen');
    sendChoice(`[${key}] ${text}`);
});
$(document).off('click.rpgChoiceAsk').on('click.rpgChoiceAsk', '.rpg-choices .rpg-choices-ask, .rpg-choices .rpg-choices-again', function (e) {
    e.preventDefault();
    const id = Number(this.closest('.rpg-choices')?.dataset.mesid);
    if (Number.isFinite(id)) suggestChoices(id);
});

// === MAP IMPORT & EXPORT ===
