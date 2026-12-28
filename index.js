import { getContext } from '../../../extensions.js';
import { eventSource, event_types, extension_prompt_roles, setExtensionPrompt } from '../../../../script.js';
import './suite-core.js';   // the suite's shared core: one seal for the floating buttons, the request queue, one "when and where"
import { escapeHtml, mesHash } from './core/utils.js';
import { activeTrial, chronicleOf, defaultSettings, getActiveBlocks, hooks, loadMapState, loadSettings, mapState, ohSettings, pruneOldStates, samePerson, saveMapState, setMapChatId, settings, storyDay, trialGenre, trialOf, trialsOn, whereCast, whereOf } from './core/state.js';
import { t } from './locales/i18n.js';
import { apiKey } from './core/api.js';
import { AMB, AMB_PROFILES, ambPlayFor, ambStop, ambUpdateBadge } from './features/ambience.js';
import { MUS, ambRefreshPicker, musRefreshControls, musStart, musStop, musUpdateBadge } from './features/music.js';
import { refToDataUrl, refreshStyleUI, roomImageRef } from './features/images.js';
import { SCENE, applyRoomBackground, clearOverlayBg } from './features/backdrop.js';
import { closeOverheard, setWhereSince, whereTick } from './features/overhear.js';
import { VISIT_KEY, applyAftermath, hideDigest, hideVisit, hideVoices, refreshWorld, renderWhereView } from './features/world.js';
import { chooseDescStyle, generateMapFromLore } from './features/map-gen.js';
import { clearEncounterTimers, decorateAllChoices, decorateChoices, holdSendForEncounter, parseChoices, soloMsgSet, suggestChoicesAuto, trialChoicesNow, trialMsgSet, updateContextInjection, updateSoloBar } from './features/travel.js';
import { closeTrialEnd, decorateTrialNotes, pickTrialRooms, resumeTrialForChat, trialHold, trialParty, trialTick, updateTrialInjection } from './features/trials.js';
import { hideSceneSync, sceneAway } from './features/scene-sync.js';
import { addBlockManual, addLocationManual, addSublocationManual, deleteElementManual, importMap, inlineRename, installMapPicks, mapPane, renameElementManual, renderMapTree, renderMapUI, selectSublocation } from './ui/map-ui.js';
import { mountSettings } from './ui/settings-ui.js';

hooks.t = t;
hooks.hasApiKey = apiKey;
hooks.onApplyBg = applyRoomBackground;
hooks.onGenerateMap = generateMapFromLore;
hooks.onUpdateInjection = updateContextInjection;
hooks.onUpdateSoloBar = updateSoloBar;
hooks.onRenderMapTree = renderMapTree;
hooks.onSelectSubloc = selectSublocation;
hooks.onApplyAftermath = applyAftermath;
hooks.onRefreshWorld = refreshWorld;
hooks.onRenderWhereView = renderWhereView;
hooks.onPickTrialRooms = pickTrialRooms;
hooks.onUpdateTrialInjection = updateTrialInjection;
hooks.onSceneAway = sceneAway;
hooks.onMountSettings = mountSettings;

// === ROBUST DELEGATED EVENTS ===
$(document).off('click', '#rpg-map-edit-toggle').on('click', '#rpg-map-edit-toggle', function () {
    mapState.isEditMode = !mapState.isEditMode;
    $(this).toggleClass('active');
    saveMapState();
    renderMapTree();
});

$(document).off('click', '#rpg-map-add-block-btn').on('click', '#rpg-map-add-block-btn', addBlockManual);

$(document).off('click.rpgMs').on('click.rpgMs', '#rpg-ms-create', () => { const d = String($('#rpg-ms-dir').val() || '').trim().slice(0, 200); generateMapFromLore(d); })
    .on('click.rpgMs', '#rpg-ms-import', () => importMap());
$(document).off('change.rpgMs').on('change.rpgMs', '#rpg-ms-style', function () { chooseDescStyle(this.value); });
$(document).off('click', '#rpg-map-regen-btn').on('click', '#rpg-map-regen-btn', () => {
    if (confirm(t('confirm_regen'))) generateMapFromLore();
});

// quick door status toggle (lock icon in editor)
$(document).off('click', '.rpg-tree-lock-toggle-btn').on('click', '.rpg-tree-lock-toggle-btn', function (e) {
    e.stopPropagation();
    const bidx = $(this).data('bidx');
    const lidx = $(this).data('lidx');
    const sidx = $(this).data('sidx');

    const sub = getActiveBlocks()[bidx].locations[lidx].sublocs[sidx];
    sub.locked = !sub.locked;
    if (!sub.locked) sub.lockAttempts = 0;

    saveMapState();
    renderMapTree();
    if (mapState.activeSubloc && mapState.activeSubloc.name === sub.name) {
        selectSublocation(sub, bidx, getActiveBlocks()[bidx].locations[lidx].name, getActiveBlocks()[bidx].name);
    }
});

// rename (regions / locations / rooms)
$(document).off('click', '.rpg-tree-rename-btn').on('click', '.rpg-tree-rename-btn', function (e) {
    e.stopPropagation();
    const row = this.closest('.rpg-map-block, .rpg-map-loc, .rpg-map-subloc');
    const span = row ? row.querySelector(':scope > span:not(.rpg-tree-edit-actions)') : null;
    renameElementManual($(this).data('type'), $(this).data('bidx'), $(this).data('lidx'), $(this).data('sidx'), span);
});
// a double click on a region's or a place's name renames it in place, in or out of edit mode
$(document).off('dblclick', '.rpg-map-block > span, .rpg-map-loc > span').on('dblclick', '.rpg-map-block > span, .rpg-map-loc > span', function (e) {
    if ($(this).hasClass('rpg-tree-edit-actions') || e.target.closest('.rpg-tree-edit-actions, .rpg-inline-rename')) return;
    e.stopPropagation(); e.preventDefault();
    const row = this.parentElement;
    const bIdx = parseInt(row.dataset.rowb, 10), lIdx = parseInt(row.dataset.rowl, 10);
    if (!Number.isFinite(bIdx)) return;
    if (row.classList.contains('rpg-map-block')) renameElementManual('block', bIdx, null, null, this);
    else if (Number.isFinite(lIdx)) renameElementManual('loc', bIdx, lIdx, null, this);
});

$(document).off('click', '.rpg-tree-add-btn').on('click', '.rpg-tree-add-btn', function (e) {
    e.stopPropagation();
    const type = $(this).data('type');
    const bidx = $(this).data('bidx');
    const lidx = $(this).data('lidx');
    if (type === 'loc') addLocationManual(bidx);
    if (type === 'sub') addSublocationManual(bidx, lidx);
});

$(document).off('click', '.rpg-tree-del-btn').on('click', '.rpg-tree-del-btn', function (e) {
    e.stopPropagation();
    deleteElementManual($(this).data('type'), $(this).data('bidx'), $(this).data('lidx'), $(this).data('sidx'));
});

// === MAP TAB EVENTS ===
$(document).off('click', '.rpg-map-tab').on('click', '.rpg-map-tab', function (e) {
    if (e.target.closest('.rpg-map-tab-del, .rpg-inline-rename')) return;
    // the tab already open: nothing to switch — redrawing it here also ate the double click that renames it
    if (parseInt($(this).data('midx')) === mapState.activeMapIndex) return;
    mapState.activeMapIndex = parseInt($(this).data('midx'));
    mapState.activeBlockIndex = 0;
    saveMapState();
    renderMapTree();
    $('#rpg-map-info-content').html(`<div class="rpg-quest-empty">${t('info_switched', { name: escapeHtml(mapState.maps[mapState.activeMapIndex].name) })}</div>`);
    mapPane('tree');
});

$(document).off('click', '#rpg-map-add-tab-btn').on('click', '#rpg-map-add-tab-btn', function () {
    const name = prompt(t('prompt_tab_name'));
    if (!name) return;
    const useAi = confirm(t('confirm_ai_tab'));

    mapState.maps.push({ name: name, blocks: [] });
    mapState.activeMapIndex = mapState.maps.length - 1;
    mapState.activeBlockIndex = 0;
    saveMapState();

    if (useAi) {
        const directions = prompt(t('prompt_tab_directions'), name);
        generateMapFromLore(directions || name);
    } else {
        renderMapTree();
    }
});

$(document).off('click', '.rpg-map-tab-del').on('click', '.rpg-map-tab-del', function (e) {
    e.stopPropagation();
    const mIdx = parseInt($(this).data('midx'));
    if (!confirm(t('confirm_tab_delete', { name: mapState.maps[mIdx].name }))) return;

    mapState.maps.splice(mIdx, 1);
    // Only shift the active index when the deleted tab was at or before it —
    // deleting a tab AFTER the active one used to needlessly switch maps.
    if (mapState.activeMapIndex >= mIdx) mapState.activeMapIndex = Math.max(0, mapState.activeMapIndex - 1);
    if (mapState.activeMapIndex >= mapState.maps.length) mapState.activeMapIndex = Math.max(0, mapState.maps.length - 1);
    mapState.activeBlockIndex = 0;
    saveMapState();
    renderMapTree();
});

$(document).off('dblclick', '.rpg-map-tab').on('dblclick', '.rpg-map-tab', function (e) {
    if (e.target.closest('.rpg-map-tab-del, .rpg-inline-rename')) return;
    const mIdx = parseInt($(this).data('midx'));
    const map = mapState.maps[mIdx]; if (!map) return;
    inlineRename(this.querySelector('span'), map.name, v => { map.name = v; saveMapState(); renderMapTree(); });
});



jQuery(() => {
    loadSettings();
    installMapPicks();
    pruneOldStates();
    mountSettings();
    renderMapUI();

    eventSource.on(event_types.CHAT_CHANGED, () => {
        try { setExtensionPrompt(VISIT_KEY, '', 1, 0, false, extension_prompt_roles.SYSTEM); hideVisit(); } catch (e) { /* not yet */ }
        // Release the old chat at once: in-flight AI calls must not save into
        // the new chat (loadMapState will claim it again after the switch).
        setMapChatId(null);
        $('#rpg-map-modal').removeClass('visible');
        mapPane('tree');                              // a phone opens the next chat on its list of places
        clearEncounterTimers();
        holdSendForEncounter(false);
        hideSceneSync();
        $('#rpg-encounter-modal').fadeOut();
        $('#rpg-unlock-modal').fadeOut();
        SCENE.token++;                                  // a half-finished scene change belongs to the old chat
        closeOverheard(); setWhereSince(0); hideVoices(); hideDigest();
        $('#rpg-room-veil').removeClass('on');
        $('#rpg-scene-card').removeClass('show');
        try { trialHold(false); closeTrialEnd(); $('#rpg-trial').remove(); } catch (e) { }
        clearOverlayBg();
        // Sound belongs to the room, and the room belongs to the chat. Nothing stopped
        // it here, so the previous chat's piece kept playing into the new one and no
        // new one was ever started — the engine still believed it was in that room.
        musStop(true);
        ambStop();
        AMB.current = '';
        MUS.mood = null;
        setTimeout(() => {
            loadMapState();
            renderMapUI();
            refreshStyleUI();
            try { resumeTrialForChat(); setTimeout(decorateTrialNotes, 300); } catch (e) { console.warn('[RPG Map] trial resume', e); }
            setTimeout(decorateAllChoices, 50);
            try {
                const sub = mapState.activeSubloc;
                if (sub && settings.ambience && settings.ambience.enabled) {
                    ambPlayFor(sub);
                    musStart(sub);
                }
                ambUpdateBadge(AMB_PROFILES.find(p => p.id === AMB.current));
                musUpdateBadge();
                ambRefreshPicker();
                musRefreshControls();
            } catch (e) { console.error('[RPG Map] audio handover failed:', e); }
        }, 100);
    });

    eventSource.on(event_types.MESSAGE_RECEIVED, async (id) => {
        updateContextInjection();
        if (mapState && mapState.visitPending) { mapState.visitPending = false; setExtensionPrompt(VISIT_KEY, '', 1, 0, false, extension_prompt_roles.SYSTEM); saveMapState(); }
        try { whereTick(Number(id)); } catch (e) { }
        try { trialTick(Number(id)); } catch (e) { console.warn('[RPG Map] trial tick', e); }
        // a reply written during a trial gets choices too (from the second model), unless they are off
        if (!mapState.isSolo && trialChoicesNow() && Number.isFinite(Number(id))) {
            const tids = trialMsgSet();
            if (!tids.includes(Number(id))) { tids.push(Number(id)); if (tids.length > 300) tids.splice(0, tids.length - 300); saveMapState(); }
            const m = getContext().chat?.[Number(id)];
            if (m && !m.is_user && !parseChoices(m.mes)) {
                const st = m.extra && m.extra.rpg_map_choices;
                if (!st || st.h !== mesHash(m.mes)) setTimeout(() => suggestChoicesAuto(Number(id)), 50);
                else decorateChoices(Number(id));
            }
        }
        // a reply written while exploring alone may carry choices
        if (mapState.isSolo && Number.isFinite(Number(id))) {
            const ids = soloMsgSet();
            if (!ids.includes(Number(id))) { ids.push(Number(id)); if (ids.length > 300) ids.splice(0, ids.length - 300); saveMapState(); }
            const ex = settings.explore || defaultSettings.explore;
            const m = getContext().chat?.[Number(id)];
            if (ex.choicesFrom === 'model2' && m && !m.is_user && !parseChoices(m.mes)) {
                const st = m.extra && m.extra.rpg_map_choices;
                if (!st || st.h !== mesHash(m.mes)) setTimeout(() => suggestChoicesAuto(Number(id)), 50);
            }
        }
    });
    const redrawSoon = () => setTimeout(() => { decorateAllChoices(); try { decorateTrialNotes(); } catch (e) { } }, 0);
    for (const ev of ['CHARACTER_MESSAGE_RENDERED', 'MESSAGE_UPDATED', 'MESSAGE_SWIPED', 'MESSAGE_DELETED', 'USER_MESSAGE_RENDERED']) {
        if (event_types[ev]) eventSource.on(event_types[ev], redrawSoon);
    }
});


// ============================================================
// CROSS-EXTENSION BRIDGE — lets Vendors (ingredient gathering) read the map:
// which rooms exist and where the player currently is. Read-only, safe no-op
// for anyone who doesn't use it.
// ============================================================
window.RPG = window.RPG || {};
window.RPG.map = {
    available: true,
    /* (1.10.20) the newest off-screen line of someone's day, for the Phone: { text, when, today } or null */
    lifeOf: (name) => {
        try {
            if (!settings.enabled || !mapState || !name || !ohSettings().chronicle) return null;
            const last = chronicleOf(name).slice(-1)[0];
            return last ? { text: last.text, when: last.when || '', today: (Number(last.day) || 0) === storyDay() } : null;
        } catch (e) { return null; }
    },
    /* Who is where, for other extensions (Living Scene reads presence from it).
       { kind: 'you' | 'room' | 'away' | 'unknown', room, location, text, doing } or null
       when the map does not track that name. Any spelling of the name works. */
    whereIs: (name) => {
        try {
            if (!settings.enabled || !mapState || !name) return null;
            const c = whereCast().find(x => samePerson(x.name, name) || x.aliases.some(a => samePerson(a, name)));
            if (!c) return null;
            const w = whereOf(c.name);
            return { kind: w.kind, room: w.room || null, location: w.loc || null, text: w.text || null, doing: w.doing || null, by: w.by || null };
        } catch (e) { return null; }
    },
    isEnabled: () => !!(typeof settings !== 'undefined' && settings && settings.enabled),
    // Flat list of every existing room on the ACTIVE map: {block, location, room, locked}.
    // Vendors use this so ingredients live in rooms that already exist (no new rooms spawned).
    listRooms: () => {
        const out = [];
        try {
            const blocks = (mapState.maps && mapState.maps[mapState.activeMapIndex] ? mapState.maps[mapState.activeMapIndex].blocks : []) || [];
            blocks.forEach(b => (b.locations || []).forEach(l => (l.sublocs || []).forEach(s => {
                if (s && s.name) {
                    // (Vendors' trainers) the kind of trial the room holds — 'training', 'tower', ... — or null
                    let trial = null; try { const tr = trialsOn() ? trialOf(s) : null; trial = tr ? trialGenre(tr.genre).id : null; } catch (e) { trial = null; }
                    out.push({ block: b.name || '', location: l.name || '', room: s.name, locked: !!s.locked, trial });
                }
            })));
        } catch (e) { /* ignore */ }
        return out;
    },
    // Exploring alone: the map position is deliberately apart from the scene.
    isSolo: () => !!mapState.isSolo,
    // a trial under way in this chat: { title, genre, step, steps } or null (the skills of RPG Vitals wake for it)
    trialActive: () => { try { if (!trialsOn()) return null; const a = activeTrial(); return a ? { title: a.tr.plan.title, genre: a.tr.genre, step: a.tr.step + 1, steps: a.tr.plan.steps.length } : null; } catch (e) { return null; } },
    // who is with you now by "who is where" (not when exploring alone)
    companions: () => { try { return trialParty(mapState.activeSubloc).slice(1); } catch (e) { return []; } },
    // the chat length when you last moved on the map (null: not since this was added)
    movedAt: () => (typeof mapState.movedAt === 'number' ? mapState.movedAt : null),
    // (Codex investigation board) the picture a room shows now — a data: URL or an http(s) address — or null.
    // Read-only: nothing is generated, nothing is changed. Any spelling of the room's name in case.
    roomImage: async (room) => {
        try {
            const want = String(room || '').trim().toLowerCase();
            if (!settings.enabled || !want) return null;
            let found = null;
            getActiveBlocks().forEach(b => (b.locations || []).forEach(l => (l.sublocs || []).forEach(s => {
                if (!found && s && s.name && String(s.name).trim().toLowerCase() === want) found = s;
            })));
            const ref = found ? roomImageRef(found) : null;
            if (!ref) return null;
            return (await refToDataUrl(ref)) || (/^https?:/.test(String(ref)) ? String(ref) : null);
        } catch (e) { return null; }
    },
    // The room the player is standing in right now, or null.
    getCurrent: () => {
        try {
            if (!mapState.activeSubloc || !mapState.activeSubloc.name) return null;
            const blocks = getActiveBlocks();
            const b = blocks[mapState.activeBlockIndex];
            return { block: b ? (b.name || '') : '', room: mapState.activeSubloc.name };
        } catch (e) { return null; }
    }
};
