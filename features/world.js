import { getContext } from '../../../../extensions.js';
import { extension_prompt_roles, setExtensionPrompt } from '../../../../../script.js';
import { AFTER_PROMPT_DEFAULT, CHRONICLE_NO_VISITS, CHRONICLE_PROMPT_DEFAULT, CHRONICLE_VISITS, ROUTINE_PROMPT_DEFAULT } from '../core/prompts.js';
import { escapeHtml, isJunkText, mesHash, syncStems } from '../core/utils.js';
import { memoirOf, runMemoir, setMemoir, stashOld, updateMemoirInjection } from '../core/memoir.js';
import { BOND_FRESH_DAYS, DAY_PARTS, WHEREABOUTS_KEY, activeMapId, allRooms, bondAge, bondOf, bondsAll, bondsText, chronicleOf, getActiveBlocks, isFree, mapNameOf, mapState, multiMap, nameKey, ohSettings, overhearMode, ownsChat, partOfDay, personBase, playerRef, refMap, roomByName, roomsText, routineCovers, routineMapFor, routineOf, routineState, samePerson, sameRoom, saveMapState, saveSettings, sceneClock, sceneNow, setWhere, settings, slotFor, storyDay, weekendOf, whereCast, whereLabel, whereOf, whereState, whoIsIn } from '../core/state.js';
import { t } from '../locales/i18n.js';
import { apiProblem, callAIShaped, describeAiError } from '../core/api.js';
import { refreshTimeOfDayBg } from './images.js';
import { closeOverheard, ohHeardText, ohPersonas, overhearName, showOverheard, updateOverheardInjection, whereAsk, whereHiddenList } from './overhear.js';

export function whereOptionsHtml(w, rooms) {
    const opts = [`<option value="@you"${w.kind === 'you' ? ' selected' : ''}>${escapeHtml(t('where_with_you'))}</option>`,
        `<option value="@unknown"${w.kind === 'unknown' ? ' selected' : ''}>${escapeHtml(t('where_unknown'))}</option>`];
    const groupsMap = {};
    const list = rooms || allRooms();
    const multi = multiMap();
    list.forEach(r => { const k = (multi ? `${r.mapName || mapNameOf(r.map)} › ` : '') + (r.loc || r.block || '—'); (groupsMap[k] = groupsMap[k] || []).push(r); });
    let found = false;
    Object.entries(groupsMap).forEach(([k, rs]) => {
        opts.push(`<optgroup label="${escapeHtml(k)}">${rs.map(r => {
            const v = JSON.stringify({ room: r.room, loc: r.loc, block: r.block, map: r.map });
            const sel = !found && w.kind === 'room' && sameRoom(w, r);
            if (sel) found = true;
            return `<option value="${escapeHtml(v)}"${sel ? ' selected' : ''}>${escapeHtml(r.room)}</option>`;
        }).join('')}</optgroup>`);
    });
    // a room the list does not hold (a deleted map, a renamed room) stays what it is — the
    // select used to fall back to its first line and showed everyone "with you"
    if (w.kind === 'room' && !found) opts.push(`<option value="${escapeHtml(JSON.stringify({ room: w.room, loc: w.loc, block: w.block, map: w.map }))}" selected>${escapeHtml(whereLabel(w))}</option>`);
    if (w.kind === 'away') opts.push(`<option value="@away" selected>${escapeHtml(w.text || t('where_away'))}</option>`);
    opts.push(`<option value="@other">${escapeHtml(t('where_other'))}</option>`);
    return opts.join('');
}

export const routineOpen = new Set();                  // rows whose routine editor is unfolded
/* quiet = redrawn after something done INSIDE the view (a place chosen, a pin,
   a name added). Only opening the view is a transition and plays its entrance;
   replaying it on every click made the whole list blink. The scroll stays put. */
/* (1.10.20) the bonds between the people of the house: read, change, delete, add */

export function bondsHtml(cast) {
    if (ohSettings().bonds === false) return '';
    const list = bondsAll();
    const opts = sel => cast.map(c => `<option value="${escapeHtml(c.name)}"${sel === c.name ? ' selected' : ''}>${escapeHtml(c.name)}</option>`).join('');
    const rows = list.map((x, i) => {
        const age = bondAge(x), cool = age > BOND_FRESH_DAYS;
        return `<div class="rpg-bond-row${cool ? ' cool' : ''}" data-i="${i}"><span class="rpg-bond-pair">${escapeHtml(x.a)} ↔ ${escapeHtml(x.b)}</span>`
            + `<span class="rpg-bond-state">${escapeHtml(x.state)}</span><small class="rpg-bond-age" title="${cool ? escapeHtml(t('bond_cool')) : ''}">${escapeHtml(age === 0 ? t('bond_today') : t('bond_days', { n: age }))}${cool ? ' · ' + escapeHtml(t('bond_cool')) : ''}</small>`
            + `<span class="rpg-bond-acts"><button type="button" class="rpg-bond-edit" title="${escapeHtml(t('bond_edit'))}" aria-label="${escapeHtml(t('bond_edit') + ': ' + x.a + ' ↔ ' + x.b)}"><i class="fa-solid fa-pen" aria-hidden="true"></i></button>`
            + `<button type="button" class="rpg-bond-del" title="${escapeHtml(t('bond_del'))}" aria-label="${escapeHtml(t('bond_del') + ': ' + x.a + ' ↔ ' + x.b)}"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></span></div>`;
    }).join('');
    const add = cast.length >= 2 ? `<div class="rpg-bond-add"><select class="text_pole rpg-bond-a" aria-label="${escapeHtml(t('bond_add'))}">${opts(cast[0].name)}</select><span aria-hidden="true">↔</span><select class="text_pole rpg-bond-b" aria-label="${escapeHtml(t('bond_add'))}">${opts(cast[1].name)}</select>`
        + `<input type="text" class="text_pole rpg-bond-new" maxlength="120" placeholder="${escapeHtml(t('bond_state_ph'))}" aria-label="${escapeHtml(t('bond_state_ph'))}"><button type="button" class="rpg-bond-go" title="${escapeHtml(t('bond_add'))}" aria-label="${escapeHtml(t('bond_add'))}"><i class="fa-solid fa-plus" aria-hidden="true"></i></button></div>` : '';
    return `<div class="rpg-bonds"><div class="rpg-where-h">${escapeHtml(t('bonds_title'))}</div>${rows || `<div class="rpg-bond-none">${escapeHtml(t('bonds_none'))}</div>`}${add}</div>`;
}

export function bindBonds(view) {
    view.on('click', '.rpg-bond-del', function () {
        const x = bondsAll()[Number($(this).closest('.rpg-bond-row').data('i'))];
        if (!x) return;
        mapState.bonds = bondsAll().filter(y => y !== x); saveMapState(); renderWhereView(true);
    });
    view.on('click', '.rpg-bond-edit', function () {
        const row = $(this).closest('.rpg-bond-row');
        const x = bondsAll()[Number(row.data('i'))];
        if (!x || row.find('.rpg-bond-input').length) return;
        const inp = $(`<input type="text" class="text_pole rpg-bond-input" maxlength="120">`).val(x.state);
        row.find('.rpg-bond-state').replaceWith(inp);
        inp.trigger('focus');
        let done = false;
        const commit = keep => {
            if (done) return; done = true;
            const v = String(inp.val() || '').trim();
            if (keep && v && v !== x.state) { x.state = v.slice(0, 120); x.day = storyDay(); x.at = Date.now(); saveMapState(); }
            renderWhereView(true);
        };
        inp.on('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') commit(true); else if (e.key === 'Escape') { e.preventDefault(); commit(false); } });
        inp.on('blur', () => commit(true));
    });
    const addBond = () => {
        const a = String(view.find('.rpg-bond-a').val() || ''), b = String(view.find('.rpg-bond-b').val() || ''), st = String(view.find('.rpg-bond-new').val() || '');
        if (setBond(a, b, st)) { saveMapState(); renderWhereView(true); }
    };
    view.on('click', '.rpg-bond-go', addBond);
    view.on('keydown', '.rpg-bond-new', e => { e.stopPropagation(); if (e.key === 'Enter') addBond(); });
}


export function renderWhereView(quiet = false) {
    const panel = $('#rpg-map-info-content');
    if (!panel.length) return;
    whereState();
    const keepTop = quiet ? panel[0].scrollTop : 0;
    // measured once per draw: the list, the rooms, where you are
    const me = playerRef();
    const cast = whereCast();
    const rooms = allRooms();
    const rows = cast.map(c => {
        const w = whereOf(c.name, cast);
        const mode = overhearMode(w, me);
        const act = mode === 'door' ? `<button type="button" class="rpg-where-oh" data-name="${escapeHtml(c.name)}" title="${escapeHtml(t('oh_title_door'))}">👂</button>`
            : mode === 'letter' ? `<button type="button" class="rpg-where-oh" data-name="${escapeHtml(c.name)}" title="${escapeHtml(t('oh_title_letter'))}">✉</button>`
            : `<span class="rpg-where-oh off" title="${escapeHtml(w.kind === 'unknown' ? t('oh_unknown', { name: c.name }) : t('oh_with_you', { name: c.name }))}">·</span>`;
        const src = c.src === 'diary' ? ' <span class="rpg-where-src" title="' + escapeHtml(t('where_src_diary')) + '">📔</span>' : '';
        // anyone can leave the list: your own names are deleted, the card's and the diary's are hidden
        const del = `<button type="button" class="rpg-where-del" data-name="${escapeHtml(c.name)}" title="${escapeHtml(c.src === 'you' ? t('where_remove') : t('where_hide'))}">✕</button>`;
        const injOff = mapState.ohNoInject.some(m => samePerson(m, c.name));
        const inj = (ohSettings().inject || ohSettings().injectLetters) ? `<button type="button" class="rpg-where-inj${injOff ? '' : ' on'}" data-name="${escapeHtml(c.name)}" title="${escapeHtml(injOff ? t('where_inj_off') : t('where_inj_on'))}">📜</button>` : '';
        const free = isFree(c.name);
        const freeBtn = `<button type="button" class="rpg-where-free${free ? ' on' : ''}" data-name="${escapeHtml(c.name)}" title="${escapeHtml(free ? t('where_free_on') : t('where_free_off'))}">🚶</button>`;
        const pin = `<button type="button" class="rpg-where-pin${w.by === 'you' ? ' on' : ''}" data-name="${escapeHtml(c.name)}" title="${escapeHtml(w.by === 'you' ? t('where_pinned') : t('where_unpinned'))}" aria-label="${escapeHtml(w.by === 'you' ? t('where_pinned') : t('where_unpinned'))}"><i class="fa-solid fa-thumbtack" aria-hidden="true"></i></button>`;
        const held = (w.kind === 'room' || w.kind === 'away') ? `<button type="button" class="rpg-where-held${w.held ? ' on' : ''}" data-name="${escapeHtml(c.name)}" aria-pressed="${w.held ? 'true' : 'false'}" title="${escapeHtml(w.held ? t('where_held_on') : t('where_held_off'))}">🔒</button>` : '';
        const rtOpen = free && routineOpen.has(nameKey(c.name));
        const rtSum = free ? routineSummary(c.name) : '';
        const rtBtn = free ? `<button type="button" class="rpg-where-rt${rtSum ? ' on' : ''}${rtOpen ? ' open' : ''}" data-name="${escapeHtml(c.name)}" title="${escapeHtml(t('routine_title'))}">⏰</button>` : '';
        // two lines: who (and their switches), then where (and what can be done about it)
        return `<div class="rpg-where-row" data-name="${escapeHtml(c.name)}">
            <div class="rpg-where-top">
                <div class="rpg-where-name" title="${escapeHtml([c.name, ...c.aliases].join(' · '))}">${escapeHtml(c.name)}${src}</div>
                <div class="rpg-where-chips">${pin}${held}${freeBtn}${rtBtn}${inj}</div>
            </div>
            <div class="rpg-where-bottom">
                <select class="rpg-where-sel text_pole" data-name="${escapeHtml(c.name)}" aria-label="${escapeHtml(t('where_place_of', { name: c.name }))}">${whereOptionsHtml(w, rooms)}</select>
                ${act}${del}
            </div>
            ${w.doing ? `<div class="rpg-where-doing">${w.by === 'life' ? '🚶 ' : ''}${escapeHtml(w.doing)}</div>` : ''}
            ${w.plan ? `<div class="rpg-where-plan">🧳 ${escapeHtml(w.plan.text)}${w.plan.to ? ` → ${escapeHtml(w.plan.to.kind === 'room' ? w.plan.to.room : w.plan.to.text)}` : ''}</div>` : ''}
            ${(() => { const last = chronicleOf(c.name).slice(-1)[0]; return last ? `<div class="rpg-where-chron" title="${escapeHtml(chronicleOf(c.name).map(x => (x.when ? x.when + ': ' : '') + x.text).join('\n'))}">📖 ${escapeHtml(last.text)}</div>` : ''; })()}
            ${(() => { const m = memoirOf(c.name); return m ? `<div class="rpg-where-memo"><span>🕰 ${escapeHtml(m.text)}</span><button type="button" class="rpg-memo-edit" data-name="${escapeHtml(c.name)}" title="${escapeHtml(t('memo_edit'))}" aria-label="${escapeHtml(t('memo_edit'))}">✎</button><button type="button" class="rpg-memo-del" data-name="${escapeHtml(c.name)}" title="${escapeHtml(t('memo_del'))}" aria-label="${escapeHtml(t('memo_del'))}">✕</button></div>` : ''; })()}
            ${rtOpen ? routineEditorHtml(c.name, rooms) : (rtSum ? `<div class="rpg-where-rtsum">⏰ ${escapeHtml(rtSum)}</div>` : '')}</div>`;
    }).join('');
    const heard = whereState().overheard.slice().reverse().map(o =>
        `<div class="rpg-heard-row"><button type="button" class="rpg-heard${o.forgotten ? ' forgotten' : ''}" data-id="${escapeHtml(o.id)}">
            <span>${o.kind === 'door' ? '👂' : '✉'} ${escapeHtml(o.place || '')}</span>
            <small>${escapeHtml((o.names || []).join(', '))}</small></button>
            <button type="button" class="rpg-heard-del" data-id="${escapeHtml(o.id)}" title="${escapeHtml(t('oh_delete'))}">✕</button></div>`).join('');
    const nForgot = whereState().overheard.filter(o => o.forgotten).length;
    panel.html(`<div id="rpg-where-view"${quiet ? ' class="quiet"' : ''}>
        <div class="rpg-info-title">👥 ${escapeHtml(t('where_title'))}</div>
        <div class="rpg-where-me">${escapeHtml(t('where_you_are'))}: <b>${me ? escapeHtml(me.room) : escapeHtml(t('where_unknown'))}</b></div>
        <div class="rpg-where-list">${rows || `<div class="rpg-quest-empty">${escapeHtml(t('where_nobody'))}</div>`}</div>
        ${whereHiddenList().length ? `<details class="rpg-where-hidden"><summary>${escapeHtml(t('where_hidden', { n: whereHiddenList().length }))}</summary>${whereHiddenList().map(n => `<button type="button" class="rpg-where-unhide" data-name="${escapeHtml(n)}" title="${escapeHtml(t('where_unhide'))}">↺ ${escapeHtml(n)}</button>`).join('')}</details>` : ''}
        <div class="rpg-where-add"><input type="text" id="rpg-where-new" class="text_pole" maxlength="60" placeholder="${escapeHtml(t('where_add_ph'))}"><button type="button" id="rpg-where-add-btn" title="${escapeHtml(t('where_add'))}">＋</button></div>
        ${bondsHtml(cast)}
        <button type="button" class="rpg-travel-btn rpg-btn-ai-gen" id="rpg-where-ask"><i class="fa-solid fa-magnifying-glass-location"></i> ${escapeHtml(t('where_ask'))}</button>
        ${heard ? `<div class="rpg-where-h">${escapeHtml(t('oh_history'))}${nForgot ? `<button type="button" id="rpg-heard-purge">🗑 ${escapeHtml(t('oh_purge', { n: nForgot }))}</button>` : ''}</div><div class="rpg-heard-list">${heard}</div>` : ''}
    </div>`);
    if (quiet && keepTop) panel[0].scrollTop = keepTop;
    refreshFaces(); updateWhereaboutsInjection();
    const view = $('#rpg-where-view');
    view.on('keydown', 'input, select', e => e.stopPropagation());
    bindBonds(view);
    view.on('change', '.rpg-where-sel', function () {
        const name = String($(this).data('name'));
        const v = String(this.value);
        if (v === '@you') setWhere(name, { kind: 'you', by: 'you' });   // a fresh entry: what they were doing is gone too
        else if (v === '@unknown') setWhere(name, { kind: 'unknown', by: 'you' });
        else if (v === '@away') return;
        else if (v === '@other') {
            // typed in place, not in a browser dialog
            const row = $(this).closest('.rpg-where-row');
            row.find('.rpg-where-other').remove();
            const inp = $(`<input type="text" class="rpg-where-other text_pole" maxlength="80" placeholder="${escapeHtml(t('where_other_ph'))}">`);
            $(this).after(inp);
            inp.trigger('focus');
            let done = false;
            const commit = () => {
                if (done) return; done = true;
                const txt = String(inp.val() || '').trim();
                if (txt) { setWhere(name, { kind: 'away', text: txt.slice(0, 80), by: 'you' }); saveMapState(); }
                renderWhereView(true);
            };
            inp.on('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); commit(); } if (e.key === 'Escape') { done = true; renderWhereView(true); } });
            inp.on('blur', commit);
            return;
        } else {
            try { const r = JSON.parse(v); setWhere(name, Object.assign({ kind: 'room', room: r.room, loc: r.loc, block: r.block, by: 'you' }, r.map ? { map: r.map } : {})); } catch (e) { return; }
        }
        saveMapState(); renderWhereView(true); checkVoices();
    });
    view.on('click', '.rpg-memo-del', function () {
        setMemoir(String($(this).data('name')), ''); saveMapState(); refreshWorld();
    });
    view.on('click', '.rpg-memo-edit', async function () {
        const name = String($(this).data('name')), chat = getContext().chatId, ctx = getContext();
        const text = await ctx.callGenericPopup(escapeHtml(t('memo_edit')), ctx.POPUP_TYPE.INPUT, memoirOf(name)?.text || '', { rows: 6 });
        if (typeof text !== 'string' || !ownsChat(chat)) return;     // cancelled
        setMemoir(name, text); saveMapState(); refreshWorld();
    });
    view.on('click', '.rpg-where-pin', function () {
        const name = String($(this).data('name'));
        const w = Object.assign({}, whereOf(name));
        w.by = w.by === 'you' ? 'map' : 'you';
        setWhere(name, w); saveMapState(); renderWhereView(true);
    });
    view.on('click', '.rpg-where-held', function () {
        const name = String($(this).data('name'));
        const w = Object.assign({}, whereOf(name));
        if (w.kind !== 'room' && w.kind !== 'away') return;
        w.held = !w.held;
        setWhere(name, w); saveMapState(); renderWhereView(true);
    });
    view.on('click', '.rpg-where-oh', function () { overhearName(String($(this).data('name'))); });
    view.on('click', '.rpg-where-del', function () {
        const name = String($(this).data('name'));
        const c = whereCast().find(x => nameKey(x.name) === nameKey(name));
        if (c && c.src === 'you') {
            mapState.whereExtra = mapState.whereExtra.filter(n => nameKey(n) !== nameKey(name));
            delete mapState.where[name];
        } else if (!mapState.whereHidden.some(n => nameKey(n) === nameKey(name))) mapState.whereHidden.push(name);
        saveMapState(); renderWhereView(true);
    });
    view.on('click', '.rpg-where-unhide', function () {
        const name = String($(this).data('name'));
        mapState.whereHidden = mapState.whereHidden.filter(n => nameKey(n) !== nameKey(name));
        saveMapState(); renderWhereView(true);
    });
    const addName = () => {
        const v = String($('#rpg-where-new').val() || '').trim().slice(0, 60);
        if (!v) return;
        const wasHidden = mapState.whereHidden.some(n => samePerson(n, v));
        if (wasHidden) mapState.whereHidden = mapState.whereHidden.filter(n => !samePerson(n, v));
        else if (!whereCast().some(c => samePerson(c.name, v))) mapState.whereExtra.push(v);
        saveMapState(); renderWhereView(true);
    };
    view.on('click', '#rpg-where-add-btn', addName);
    view.on('keydown', '#rpg-where-new', e => { if (e.key === 'Enter') { e.preventDefault(); addName(); } });
    view.on('click', '#rpg-where-ask', () => whereAsk(false));
    view.on('click', '.rpg-where-rt', function () {
        const k = nameKey(String($(this).data('name')));
        if (routineOpen.has(k)) routineOpen.delete(k); else routineOpen.add(k);
        renderWhereView(true);
    });
    view.on('click', '.rpg-routine-tab', function () {
        const name = String($(this).closest('.rpg-routine').data('name'));
        routineTab.set(nameKey(name), String($(this).data('set')) === 'weekend' ? 'weekend' : 'week');
        renderWhereView(true);
    });
    view.on('click', '.rpg-routine-gen', async function () {
        const name = String($(this).closest('.rpg-routine').data('name'));
        const btn = $(this);
        if (btn.hasClass('busy')) return;
        btn.addClass('busy').prop('disabled', true).html(`<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('routine_gen_busy'))}`);
        let ok = false;
        try { ok = await makeRoutine(name); } catch (e) { console.warn('[RPG Map] routine', e); toastr.error(describeAiError(e)); }
        if (ok) toastr.success(t('routine_gen_done', { name }));
        if ($('#rpg-where-view').length) { renderWhereView(true); checkVoices(); }
    });
    // the whole routine for this map, both halves, at once
    view.on('click', '.rpg-routine-clear', function () {
        const name = String($(this).closest('.rpg-routine').data('name'));
        const st = routineState();
        Object.keys(st).filter(k => samePerson(k, name)).forEach(k => delete st[k]);
        saveMapState(); renderWhereView(true);
    });
    view.on('change', '.rpg-routine-sel', function () {
        const set = String($(this).closest('.rpg-routine').data('set')) === 'weekend' ? 'weekend' : 'week';
        const name = String($(this).closest('.rpg-routine').data('name'));
        const part = String($(this).data('part'));
        const v = String(this.value);
        if (v === '@other') {
            const inp = $(`<input type="text" class="rpg-where-other text_pole" maxlength="80" placeholder="${escapeHtml(t('where_other_ph'))}">`);
            $(this).after(inp); inp.trigger('focus');
            let done = false;
            const commit = () => {
                if (done) return; done = true;
                const txt = String(inp.val() || '').trim();
                if (txt) { setRoutine(name, part, { kind: 'away', text: txt.slice(0, 80) }, set); saveMapState(); }
                renderWhereView(true);
            };
            inp.on('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); commit(); } if (e.key === 'Escape') { done = true; renderWhereView(true); } });
            inp.on('blur', commit);
            return;
        }
        let slot = null;
        if (v) { try { slot = JSON.parse(v); } catch (e) { slot = null; } }
        setRoutine(name, part, slot, set);
        // the part of the day we are in takes effect at once
        if (part === mapState.lastPart) applyRoutines(part);
        saveMapState(); renderWhereView(true); checkVoices();
    });
    view.on('click', '.rpg-where-free', function () {
        const name = String($(this).data('name'));
        mapState.whereFree = isFree(name) ? mapState.whereFree.filter(m => !samePerson(m, name)) : mapState.whereFree.concat([name]);
        saveMapState(); renderWhereView(true);
    });
    view.on('click', '.rpg-where-inj', function () {
        const name = String($(this).data('name'));
        const off = mapState.ohNoInject.some(m => samePerson(m, name));
        mapState.ohNoInject = off ? mapState.ohNoInject.filter(m => !samePerson(m, name)) : mapState.ohNoInject.concat([name]);
        saveMapState(); updateOverheardInjection(); renderWhereView(true);
    });
    const dropHeard = ids => {
        mapState.overheard = mapState.overheard.filter(o => !ids.includes(o.id));
        const open = document.getElementById('rpg-oh');
        if (open && ids.includes(open.dataset.id)) closeOverheard();
        saveMapState(); updateOverheardInjection(); renderWhereView(true);
    };
    view.on('click', '.rpg-heard-del', function () { dropHeard([String($(this).data('id'))]); });
    view.on('click', '#rpg-heard-purge', () => dropHeard(mapState.overheard.filter(o => o.forgotten).map(o => o.id)));
    view.on('click', '.rpg-heard', function () {
        const o = whereState().overheard.find(x => x.id === String($(this).data('id')));
        if (o) showOverheard(o);
    });
}
// a line in a room's card: who is in there, and the door

export function roomPeopleHtml(sub, blockName, locName) {
    if (!sub) return '';
    const ref = { room: sub.name, loc: locName || '', block: blockName || '' };
    const here = whoIsIn(ref);
    if (!here.length) return '';
    const mode = overhearMode(Object.assign({ kind: 'room' }, ref));
    return `<div class="rpg-room-people"><span>👥 ${escapeHtml(t('where_here'))}: ${escapeHtml(here.join(', '))}</span>${mode ? `<button type="button" class="rpg-room-oh" data-name="${escapeHtml(here[0])}">${mode === 'door' ? '👂 ' + escapeHtml(t('oh_listen')) : '✉ ' + escapeHtml(t('oh_news'))}</button>` : ''}</div>`;
}

/* ============================================================
   A DAY IN THE HOUSE — routines, the clock, the Scene Card's cast,
   and voices behind a wall
   ------------------------------------------------------------
   • A routine is written by you: morning — kitchen, night — own room. It moves
     a character who lives their own life by the Scene Card's clock, for free:
     no model is asked. A part of the day left empty is still the model's to fill.
   • When the Scene Card's part of the day (or day) changes, routines apply and
     — if you want — "Where is everyone?" runs once, instead of every N replies.
   • The Scene Card already names who is present in the scene: those are with you.
   • Two or more people in one room of the building you are in: a small note says
     voices are coming from there. Nothing is written until you choose to listen.
   ============================================================ */

export function applyRoutines(part) {
    if (!part) return 0;
    let moved = 0;
    whereCast().forEach(c => {
        if (!isFree(c.name)) return;
        const cur = whereOf(c.name);
        if (cur.by === 'you') return;                           // pinned stays
        // someone who is with you stays with you: the clock does not pull them out of
        // a scene — only the story (or you) does
        if (cur.kind === 'you') return;
        if (cur.held) return;                                   // locked up, tied, bedridden: the clock does not move them
        const r = routineOf(c.name, routineMapFor(c.name, cur));   // the routine of the map they live on now
        const slot = slotFor(r, part, !!mapState.lastWeekend);
        if (!slot) return;
        const next = slot.kind === 'room' ? Object.assign({ kind: 'room', room: slot.room, loc: slot.loc, block: slot.block }, refMap(slot) ? { map: refMap(slot) } : {}) : { kind: 'away', text: slot.text };
        if (whereLabel(next) === whereLabel(cur) && cur.kind === next.kind) return;
        setWhere(c.name, Object.assign(next, { by: 'routine', part }));
        moved++;
    });
    return moved;
}
// "Where is everyone?" leaves to the model only the free ones with nothing in their routine for now

export function applySceneCast(list) {
    if (!Array.isArray(list) || !list.length) return 0;      // an empty list may just mean the field is off
    const names = list.map(c => (c && typeof c === 'object') ? c.name : c).map(n => String(n || '').trim()).filter(Boolean);
    if (!names.length) return 0;
    let moved = 0;
    whereCast().forEach(c => {
        const cur = whereOf(c.name);
        if (cur.by === 'you') return;
        const here = names.some(n => samePerson(n, c.name) || c.aliases.some(a => samePerson(a, n)));
        if (here && cur.kind !== 'you') {
            // exploring alone: the one you left behind stays behind, even if the card
            // still lists them for a turn or two — they come back when you return or call
            if (mapState.isSolo && cur.left) return;
            setWhere(c.name, { kind: 'you', by: 'scene' }); moved++;
        }
        else if (!here && cur.kind === 'you' && cur.by === 'scene') { setWhere(c.name, { kind: 'unknown', by: 'scene' }); moved++; }
    });
    return moved;
}


/* A guest you let in goes home when the time of day turns. One the Scene Card still lists is in the
   middle of a scene: they stay, and leave the way anyone does once the card stops listing them. */
export function guestsHome(list) {
    if (ohSettings().guestsLeave === false) return 0;
    const names = (Array.isArray(list) ? list : []).map(c => String((c && typeof c === 'object' ? c.name : c) || '').trim()).filter(Boolean);
    let moved = 0;
    whereCast().forEach(c => {
        const cur = whereOf(c.name);
        if (cur.kind !== 'you' || cur.by !== 'visit') return;
        if (names.some(n => samePerson(n, c.name) || c.aliases.some(a => samePerson(a, n)))) { setWhere(c.name, Object.assign({}, cur, { by: 'scene' })); return; }
        setWhere(c.name, Object.assign({ kind: 'unknown', by: 'map' }, cur.back || {})); moved++;
    });
    return moved;
}

export function onSceneForWhere(ev) {
    try {
        if (!settings.enabled || !mapState || !getContext().chatId) return;
        const oh = ohSettings();
        const data = (ev && ev.detail && ev.detail.data) || {};
        let moved = 0;
        // a cutaway (Living Scene's "Meanwhile") lists who is ELSEWHERE — not who is with you
        const sceneMsg = (getContext().chat || [])[Number(ev && ev.detail && ev.detail.messageId)];
        const cutaway = !!(sceneMsg && sceneMsg.extra && sceneMsg.extra.rls_cutaway);
        if (oh.sceneCast !== false && !cutaway) moved += applySceneCast(data.characters);
        // the clock: from the card's own reading (real mode included)
        const now = sceneNow() || data;
        const mid = Number(ev && ev.detail && ev.detail.messageId);
        const stamp = sceneMsg ? mesHash(sceneMsg.mes) : '';
        const retold = !!stamp && mid === mapState.clockMsg && stamp !== mapState.clockStamp;
        const part = retold ? '' : partOfDay(now.time || data.time);
        const day = String(now.day ?? now.date ?? data.date ?? '');
        const weekend = weekendOf(now.date || data.date);
        if (weekend !== null) mapState.lastWeekend = weekend;
        let clockTurned = false, newDay = false;
        /* The date is compared as the card writes it, not by the day number: that number is just
           the first figure in the date, and "1888, March 15" gives 1888 every day of the year. */
        const dateKey = String(now.date || data.date || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
        const dateMoved = !!dateKey && !!mapState.lastDate && dateKey !== mapState.lastDate;
        if (dateKey && part) mapState.lastDate = dateKey;
        if (part && (part !== mapState.lastPart || day !== String(mapState.lastDay ?? '') || dateMoved)) {
            const first = !mapState.lastPart;
            /* A new day: the Scene Card's date moved on — at whatever hour the story picks up
               (a story often skips the morning: evening, then noon the next day) — or, with no
               date on the card, the clock came round to morning. The chronicle writes on every
               turn of the clock; the summary is what it wrote since the last one. */
            newDay = dateMoved || (part === 'morning' && mapState.lastPart !== 'morning');
            mapState.lastPart = part; mapState.lastDay = day;
            if (stamp) { mapState.clockMsg = mid; mapState.clockStamp = stamp; }
            // a story-day count, for bonds cooling and one guest a day. A date that turned at night has
            // already counted this day: the morning of the same date is not one more
            if (newDay) {
                if (dateMoved || !dateKey || mapState.nightCounted !== dateKey) mapState.dayN = storyDay() + 1;
                if (dateMoved && part === 'night') mapState.nightCounted = dateKey;
            }
            if (!first) moved += guestsHome(data.characters);
            moved += applyRoutines(part);
            clockTurned = !first;                               // the first reading only sets the clock
        }
        if (clockTurned) moved += advancePlans();              // plans whose time has come
        if (clockTurned) refreshTimeOfDayBg();                 // the room's picture for the new time of day
        if (moved || clockTurned) saveMapState();
        if (moved) refreshWorld();
        if (clockTurned) {
            // the chronicle moves the free ones itself; without it, the plain look does
            let done = null;
            if (oh.chronicle && whereCast().some(c => isFree(c.name))) done = runChronicle();
            else if (oh.onClock && whereCast().some(c => isFree(c.name) && !routineCovers(c.name))) whereAsk(true);
            if (newDay && oh.digest !== false) {
                const myChat = getContext().chatId;
                Promise.resolve(done).then(() => { if (ownsChat(myChat)) showDigest(); }).catch(() => { });
            }
            // (1.10.19) «while you were away» belongs to the morning: by the evening of the same day it is put away
            else if (!newDay && (part === 'evening' || part === 'night')) hideDigest();
        }
    } catch (e) { console.warn('[RPG Map] scene → who is where', e); }
}

/* ---------- the morning summary: the chronicle's lines since the last one ---------- */

export function hideDigest() { const el = document.getElementById('rpg-digest'); if (el) el.remove(); notesTidy(); }
// the taped notes share one corner: stacked, never on top of each other

export function notesBox() {
    let box = document.getElementById('rpg-notes');
    if (!box) {
        box = document.createElement('div'); box.id = 'rpg-notes'; document.body.appendChild(box);
        notesPlace(box);
        notesDraggable(box);
    }
    return box;
}
/* The corner of notes can be moved by its title: it may sit over buttons on a small screen.
   Where it was put is kept as a share of the window, so a turned phone keeps it in view. */
// below SillyTavern's top bar: the notes never hide under it

export function notesTop() {
    try { const b = document.getElementById('top-settings-holder') || document.getElementById('top-bar'); const r = b && b.getBoundingClientRect(); return r && r.bottom > 0 && r.bottom < window.innerHeight / 2 ? Math.round(r.bottom) + 6 : 4; } catch (e) { return 4; }
}

export function notesPlace(box) {
    // Placed by top and left in pixels of the window. SillyTavern's own page CSS gives <html> a
    // transform, so "fixed" is measured from <html>, and on a narrow layout <html> can be 0 px
    // tall: anything pinned by "bottom" then lands above the screen.
    const W = window.innerWidth, H = window.innerHeight;
    const w = box.offsetWidth || 236, h = box.offsetHeight || 0;
    const top0 = notesTop();
    const p = settings.notesPos;
    let x, y;
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
        x = Math.max(4, Math.min(W - w - 4, p.x * W));
        y = Math.max(top0, Math.min(H - Math.min(h, 80) - 4, p.y * H));
    } else {
        x = W <= 600 ? 10 : W - w - 22;              // a phone: the left side, clear of the buttons on the right
        y = Math.max(top0, H - 86 - h);               // the corner above the bottom buttons, growing upwards
    }
    box.style.right = 'auto'; box.style.bottom = 'auto';
    box.style.left = x + 'px'; box.style.top = y + 'px';
}

export function notesDraggable(box) {
    box.addEventListener('pointerdown', e => {
        if (e.button !== undefined && e.button !== 0) return;
        const grip = e.target.closest('.rpg-voices-t, .rpg-digest-when');
        if (!grip || e.target.closest('button, a, input, select, textarea, [data-nodrag]')) return;
        e.preventDefault();
        const rect = box.getBoundingClientRect();   // once, not on every move
        const top0 = notesTop();
        const shiftX = e.clientX - rect.left, shiftY = e.clientY - rect.top;
        let x = rect.left, y = rect.top, queued = false;
        const paint = () => { queued = false; box.style.left = x + 'px'; box.style.top = y + 'px'; };
        box.style.right = 'auto'; box.style.bottom = 'auto';
        paint();
        box.classList.add('dragging');
        const onMove = ev => {
            ev.preventDefault();
            // the same bounds the notes are put back with, so they reopen exactly here
            x = Math.max(4, Math.min(window.innerWidth - rect.width - 4, ev.clientX - shiftX));
            y = Math.max(top0, Math.min(window.innerHeight - Math.min(rect.height, 80) - 4, ev.clientY - shiftY));
            if (!queued) { queued = true; requestAnimationFrame(paint); }
        };
        const onUp = () => {
            document.removeEventListener('pointermove', onMove);
            document.removeEventListener('pointerup', onUp);
            document.removeEventListener('pointercancel', onUp);
            paint();
            box.classList.remove('dragging');
            settings.notesPos = { x: x / window.innerWidth, y: y / window.innerHeight };
            saveSettings();
        };
        document.addEventListener('pointermove', onMove, { passive: false });
        document.addEventListener('pointerup', onUp);
        document.addEventListener('pointercancel', onUp);
    });
    // a double click on the title puts it back in its corner
    box.addEventListener('dblclick', e => {
        if (!e.target.closest('.rpg-voices-t')) return;
        delete settings.notesPos; saveSettings(); notesPlace(box);
    });
}
window.addEventListener('resize', () => { const box = document.getElementById('rpg-notes'); if (box) notesPlace(box); });

export function notesTidy() { const box = document.getElementById('rpg-notes'); if (box && !box.children.length) box.remove(); else if (box) notesPlace(box); }

export function digestItems() {
    const since = Number(mapState.digestAt) || 0;
    const cast = whereCast();
    const groups = new Map();                                   // one line spent together shows once, with both names
    Object.entries(mapState.chronicle || {}).forEach(([key, list]) => {
        const c = matchCast(key, cast);
        if (!c || !Array.isArray(list)) return;                 // hidden or removed ones stay out
        list.forEach(x => {
            if (!x || !(Number(x.at) > since)) return;
            const k = x.at + '|' + x.text;
            if (!groups.has(k)) groups.set(k, { at: x.at, text: x.text, names: [] });
            const g = groups.get(k);
            if (!g.names.some(n => samePerson(n, c.name))) g.names.push(c.name);
        });
    });
    return [...groups.values()].sort((a, b) => a.at - b.at);
}

export function showDigest() {
    try {
        if (!settings.enabled || ohSettings().digest === false || !mapState) return;
        const items = digestItems();
        mapState.digestAt = Date.now();
        saveMapState();
        if (!items.length) return;
        hideDigest();
        const el = document.createElement('div');
        el.id = 'rpg-digest';
        el.className = 'rpg-note';
        el.setAttribute('role', 'status');
        const when = clockLabel();
        el.innerHTML = `<button type="button" class="rpg-voices-x" title="${escapeHtml(t('oh_close'))}" aria-label="${escapeHtml(t('oh_close'))}">×</button>
            <div class="rpg-voices-t">☀ ${escapeHtml(t('digest_title'))}</div>
            ${when ? `<div class="rpg-digest-when">${escapeHtml(when)}</div>` : ''}
            <ul class="rpg-digest-list">${items.map(g => `<li><b>${escapeHtml(g.names.join(', '))}</b> — ${escapeHtml(g.text)}</li>`).join('')}</ul>`;
        notesBox().appendChild(el);
        notesPlace(notesBox());
        el.querySelector('.rpg-voices-x').addEventListener('click', hideDigest);
    } catch (e) { console.warn('[RPG Map] morning summary', e); }
}

/* ---------- voices behind a wall ---------- */

export function hideVoices() { const el = document.getElementById('rpg-voices'); if (el) el.remove(); clearTimeout(hideVoices.timer); notesTidy(); }

export function checkVoices() {
    try {
        if (!settings.enabled || ohSettings().voices === false) return;
        const me = playerRef();
        const cast = whereCast();
        const rooms = new Map();
        cast.forEach(c => {
            const w = whereOf(c.name, cast);
            if (w.kind !== 'room') return;
            const k = `${refMap(w)}|${w.block}|${w.loc}|${w.room}`;
            if (!rooms.has(k)) rooms.set(k, { ref: w, names: [] });
            rooms.get(k).names.push(c.name);
        });
        const seen = Array.isArray(mapState.voicesSeen) ? mapState.voicesSeen : (mapState.voicesSeen = []);
        // forget gatherings that broke up, so the same two meeting again later count again
        const live = new Set();
        let pick = null;
        for (const [k, g] of rooms) {
            if (g.names.length < 2) continue;
            if (overhearMode(Object.assign({ kind: 'room' }, g.ref), me) !== 'door') continue;
            const key = k + '|' + g.names.map(personBase).sort().join('+');
            live.add(key);
            if (!seen.includes(key) && !pick) pick = { key, g };
        }
        mapState.voicesSeen = seen.filter(s => live.has(s));
        if (!pick) return;
        mapState.voicesSeen.push(pick.key);
        saveMapState();
        showVoices(pick.g);
    } catch (e) { console.warn('[RPG Map] voices', e); }
}

export function showVoices(g) {
    hideVoices();
    const el = document.createElement('div');
    el.id = 'rpg-voices';
    el.className = 'rpg-note';
    el.setAttribute('role', 'status');
    el.innerHTML = `<button type="button" class="rpg-voices-x" title="${escapeHtml(t('oh_close'))}" aria-label="${escapeHtml(t('oh_close'))}">×</button>
        <div class="rpg-voices-t">🗨 ${escapeHtml(t('voices_from', { room: g.ref.room }))}</div>
        <div class="rpg-voices-n">${escapeHtml(g.names.join(', '))}</div>
        <button type="button" class="rpg-voices-go">👂 ${escapeHtml(t('oh_listen'))}</button>`;
    notesBox().appendChild(el);
    notesPlace(notesBox());
    el.querySelector('.rpg-voices-x').addEventListener('click', hideVoices);
    el.querySelector('.rpg-voices-go').addEventListener('click', () => { hideVoices(); overhearName(g.names[0]); });
    hideVoices.timer = setTimeout(hideVoices, 30000);
}

/* ---------- the routine editor, under a row ---------- */

export function routineSlotHtml(slot, rooms) {
    const opts = [`<option value="">—</option>`];
    const groups = {};
    const multi = multiMap();
    rooms.forEach(r => { const k = (multi ? `${r.mapName || mapNameOf(r.map)} › ` : '') + (r.loc || r.block || '—'); (groups[k] = groups[k] || []).push(r); });
    let found = false;
    Object.entries(groups).forEach(([k, rs]) => {
        opts.push(`<optgroup label="${escapeHtml(k)}">${rs.map(r => {
            const v = JSON.stringify({ kind: 'room', room: r.room, loc: r.loc, block: r.block, map: r.map });
            const sel = !found && slot && slot.kind === 'room' && sameRoom(slot, r);
            if (sel) found = true;
            return `<option value="${escapeHtml(v)}"${sel ? ' selected' : ''}>${escapeHtml(r.room)}</option>`;
        }).join('')}</optgroup>`);
    });
    if (slot && slot.kind === 'room' && !found) opts.push(`<option value="${escapeHtml(JSON.stringify(slot))}" selected>${escapeHtml(whereLabel(slot))}</option>`);
    if (slot && slot.kind === 'away') opts.push(`<option value="${escapeHtml(JSON.stringify(slot))}" selected>${escapeHtml(slot.text)}</option>`);
    opts.push(`<option value="@other">${escapeHtml(t('where_other'))}</option>`);
    return opts.join('');
}

export const routineTab = new Map();              // name → 'week' | 'weekend', which half of the routine is open

export function routineEditorHtml(name, rooms) {
    const r = routineOf(name) || {};
    const tab = routineTab.get(nameKey(name)) === 'weekend' ? 'weekend' : 'week';
    const src = tab === 'weekend' ? (r.weekend || {}) : r;
    return `<div class="rpg-routine" data-name="${escapeHtml(name)}" data-set="${tab}">
        <div class="rpg-routine-tabs" role="tablist">
            <button type="button" role="tab" class="rpg-routine-tab${tab === 'week' ? ' on' : ''}" data-set="week" aria-selected="${tab === 'week'}">${escapeHtml(t('routine_week'))}</button>
            <button type="button" role="tab" class="rpg-routine-tab${tab === 'weekend' ? ' on' : ''}" data-set="weekend" aria-selected="${tab === 'weekend'}">${escapeHtml(t('routine_weekend'))}</button>
        </div>${DAY_PARTS.map(p => `
        <label class="rpg-routine-row"><span>${escapeHtml(t('part_' + p))}</span>
        <select class="rpg-routine-sel text_pole" data-part="${p}">${routineSlotHtml(src[p], rooms)}</select></label>`).join('')}
        <small>${escapeHtml(tab === 'weekend' ? t('routine_weekend_hint') : t('routine_hint'))}${multiMap() ? ' ' + escapeHtml(t('routine_for_map', { map: mapNameOf(activeMapId()) || '—' })) : ''}</small>
        <div class="rpg-routine-btns">
            <button type="button" class="rpg-routine-gen"><i class="fa-solid fa-wand-magic-sparkles"></i> ${escapeHtml(t('routine_gen'))}</button>
            <button type="button" class="rpg-routine-clear"${routineOf(name) ? '' : ' disabled'} title="${escapeHtml(t('routine_clear_t'))}"><i class="fa-solid fa-eraser"></i> ${escapeHtml(t('routine_clear'))}</button>
        </div></div>`;
}

export function routineSummary(name) {
    const r = routineOf(name);
    if (!r) return '';
    const line = src => DAY_PARTS.filter(p => src[p] && src[p].kind).map(p => `${t('part_' + p)}: ${src[p].kind === 'room' ? src[p].room : src[p].text}`).join(' · ');
    const wk = line(r);
    const we = r.weekend ? line(r.weekend) : '';
    return [wk, we ? `${t('routine_weekend')}: ${we}` : ''].filter(Boolean).join(' — ');
}

export function setRoutine(name, part, slot, set = 'week') {
    const r = routineState();
    let key = Object.keys(r).find(k => samePerson(k, name));
    if (!key) { key = name; r[key] = {}; }
    const target = set === 'weekend' ? (r[key].weekend || (r[key].weekend = {})) : r[key];
    if (slot) target[part] = slot; else delete target[part];
    if (r[key].weekend && !Object.keys(r[key].weekend).length) delete r[key].weekend;
    if (!Object.keys(r[key]).length) delete r[key];
}

/* "Make a routine": the second model reads who they are and the rooms, and fills both
   halves. Every slot is still yours to change afterwards. */

export async function makeRoutine(name) {
    const oh = ohSettings();
    if (apiProblem()) { toastr.warning(apiProblem()); return false; }
    const myChat = getContext().chatId;
    const rooms = allRooms();
    const roomsTxt = roomsText(rooms);
    const persona = await ohPersonas([name]);
    if (!ownsChat(myChat)) return false;
    const sys = String(oh.routinePrompt || '').trim() ? oh.routinePrompt : ROUTINE_PROMPT_DEFAULT;
    const user = `CHARACTER:\n${persona}\n\nNOW NOTED AT: ${whereLabel(whereOf(name))}\n\nKNOWN ROOMS:\n${roomsTxt || '(none)'}`;
    const res = await callAIShaped(sys, user, raw => {
        if (!raw || typeof raw !== 'object') return null;
        const wk = raw.weekdays || raw.weekday || raw.week;
        return wk && typeof wk === 'object' ? { wk, we: (raw.weekend && typeof raw.weekend === 'object') ? raw.weekend : {} } : null;
    }, 'routine', { model: String(oh.model || '').trim() || undefined, maxTokens: 1500 });
    if (!ownsChat(myChat) || !res) return false;
    const toSlot = v => {
        const txt = typeof v === 'string' ? v.trim() : '';
        if (!txt || isJunkText(txt)) return null;
        const r = roomByName(txt, rooms, refMap(whereOf(name)) || '');
        return r ? { kind: 'room', room: r.room, loc: r.loc, block: r.block, map: r.map } : { kind: 'away', text: txt.slice(0, 80) };
    };
    // a fresh routine replaces the old one, both halves
    const st = routineState();
    const old = Object.keys(st).find(k => samePerson(k, name));
    if (old) delete st[old];
    DAY_PARTS.forEach(p => {
        const wk = toSlot(res.wk[p]);
        const we = toSlot(res.we[p]);
        if (wk) setRoutine(name, p, wk, 'week');
        // the weekend keeps only what differs: an empty weekend part means "as on weekdays"
        if (we && !(wk && whereLabel(we) === whereLabel(wk))) setRoutine(name, p, we, 'weekend');
    });
    if (mapState.lastPart) applyRoutines(mapState.lastPart);
    saveMapState();
    return true;
}

/* ============================================================
   THE WORLD MOVES ON — consequences, plans, an off-screen chronicle,
   a summary for the story model, and faces on the map
   ------------------------------------------------------------
   One rule above all: the chat's own story is never contradicted. Nothing here
   writes into the chat; nobody who is with you and nobody you pinned is moved;
   the story model hears of any of it only through switches you turn on.
   ============================================================ */

export function worldMayMove(w) { return !!w && w.by !== 'you' && w.kind !== 'you'; }
// a name the model wrote → a room; with several maps, the one on `prefer` first ("Kitchen" is on both)

export function slotFromAnswer(room, elsewhere, rooms, prefer) {
    if (room && String(room).trim()) {
        const r = roomByName(room, rooms, prefer);
        return r ? Object.assign({ kind: 'room', room: r.room, loc: r.loc, block: r.block }, r.map ? { map: r.map } : {}) : { kind: 'away', text: String(room).trim().slice(0, 80) };
    }
    if (elsewhere && String(elsewhere).trim()) return { kind: 'away', text: String(elsewhere).trim().slice(0, 80) };
    return null;
}
// how many turns of the clock until it happens

export function planTurns(when) {
    const idx = Math.max(0, DAY_PARTS.indexOf(mapState.lastPart || 'morning'));
    const w = String(when || '').toLowerCase();
    if (/tonight|evening|вечер|ноч/.test(w)) return Math.max(1, DAY_PARTS.indexOf('night') - idx) || 1;
    if (/tomorrow|завтра/.test(w)) return (4 - idx) || 4;
    if (/days|дн/.test(w)) return 8;
    return 1;                                                  // later today, soon
}

export function matchCast(name, cast) {
    if (!name) return null;
    return cast.find(x => nameKey(x.name) === nameKey(name)) || cast.find(x => x.aliases.some(a => samePerson(a, name))) || cast.find(x => samePerson(x.name, name)) || null;
}

/* ---------- 1. what a scene or a letter changes ---------- */

export async function applyAftermath(entry) {
    const oh = ohSettings();
    if (oh.aftermath === false || !entry) return 0;
    const myChat = getContext().chatId;
    const cast = whereCast();
    const rooms = allRooms();
    const notes = (entry.names || []).map(n => { const w = whereOf(n, cast); return `- ${n} — now noted: ${whereLabel(w)}${w.doing ? `; doing: ${w.doing}` : ''}${w.plan ? `; plan: ${w.plan.text}` : ''}`; }).join('\n');
    const roomsTxt = multiMap() ? '\n' + roomsText(rooms, 2000) : rooms.map(r => r.room).join(', ').slice(0, 2000);
    const body = entry.kind === 'door' ? `A SCENE OVERHEARD IN «${entry.place}»:\n${ohHeardText(entry)}` : `A REPORT FROM «${entry.place}»:\n${(entry.paragraphs || []).join('\n')}`;
    const sys = String(oh.afterPrompt || '').trim() ? oh.afterPrompt : AFTER_PROMPT_DEFAULT;
    let res;
    try {
        res = await callAIShaped(sys, `${body}\n\nCHARACTERS:\n${notes}\n\nKNOWN ROOMS: ${roomsTxt || '(none)'}`, raw => {
            const arr = Array.isArray(raw) ? raw : (raw && (raw.changes || raw.consequences));
            return Array.isArray(arr) ? arr : null;
        }, 'aftermath', { model: String(oh.model || '').trim() || undefined, maxTokens: 1500 });
    } catch (e) { console.warn('[RPG Map] aftermath', e); return 0; }
    if (!ownsChat(myChat) || !res) return 0;
    let changed = 0;
    res.forEach(e => {
        if (!e || typeof e !== 'object') return;
        const c = matchCast(e.name, cast);
        if (!c) return;
        const cur = whereOf(c.name, cast);
        if (!worldMayMove(cur)) return;                        // with you, or pinned: the story decides
        const next = Object.assign({}, cur);
        let touched = false;
        const slot = slotFromAnswer(e.room, e.elsewhere, rooms, refMap(cur));
        if (slot && !cur.held) { Object.assign(next, slot); if (slot.kind === 'away') { delete next.room; delete next.loc; delete next.block; delete next.map; } else delete next.text; next.by = 'heard'; touched = true; }
        if (typeof e.doing === 'string' && e.doing.trim() && !isJunkText(e.doing)) { next.doing = e.doing.trim().slice(0, 200); touched = true; }
        const to = slotFromAnswer(e.plan_to, '', rooms, refMap(cur));
        if (typeof e.plan === 'string' && e.plan.trim() && !isJunkText(e.plan)) {
            next.plan = { text: e.plan.trim().slice(0, 200), to: to || null, turns: planTurns(e.plan_when) };
            touched = true;
        }
        if (touched) { setWhere(c.name, next); changed++; }
    });
    if (changed) { saveMapState(); refreshWorld(); }
    return changed;
}

/* ---------- 2. plans come true as the clock turns ---------- */

export function advancePlans() {
    let moved = 0;
    whereCast().forEach(c => {
        const w = whereOf(c.name);
        if (!w.plan) return;
        if (!worldMayMove(w)) return;                          // they joined you meanwhile: the plan waits
        if (w.held) return;                                    // held where they are: the plan waits too
        const left = (w.plan.turns || 1) - 1;
        if (left > 0) { setWhere(c.name, Object.assign({}, w, { plan: Object.assign({}, w.plan, { turns: left }) })); return; }
        const next = Object.assign({}, w);
        delete next.plan;
        if (w.plan.to && w.plan.to.kind) {
            Object.assign(next, w.plan.to);
            if (w.plan.to.kind === 'away') { delete next.room; delete next.loc; delete next.block; delete next.map; } else delete next.text;
            next.by = 'plan';
            next.doing = w.plan.text;
        }
        setWhere(c.name, next);
        moved++;
    });
    return moved;
}

/* ---------- 3. the off-screen chronicle ---------- */

export function chronicleRepeats(name, text) {
    const stems = t0 => new Set(syncStems(t0).map(w => w.slice(0, 5)));   // "читала / читает" are one word
    const a = stems(text);
    if (a.size < 4) return false;
    return chronicleOf(name).slice(-5).some(x => {
        const b = stems(x.text); if (!b.size) return false;
        let i = 0; for (const w of a) if (b.has(w)) i++;
        return i / (a.size + b.size - i) >= 0.55;
    });
}

export function addChronicle(name, text, when, at) {
    if (!mapState.chronicle || typeof mapState.chronicle !== 'object') mapState.chronicle = {};
    const key = Object.keys(mapState.chronicle).find(k => samePerson(k, name)) || name;
    const list = mapState.chronicle[key] || (mapState.chronicle[key] = []);
    const entry = { when: when || '', text: String(text).trim().slice(0, 300), day: storyDay() };
    if (at) entry.at = at;                                      // for the morning summary
    if (list.some(x => x.at && x.at === entry.at && x.text === entry.text)) return;
    list.push(entry);
    // the list is copied into the chat with every save — kept short
    if (list.length > 8) stashOld(key, list.splice(0, list.length - 8));
}

export function clockLabel() {
    const now = sceneNow();
    return [now && now.date, mapState.lastPart ? t('part_' + mapState.lastPart) : ''].filter(Boolean).join(' · ');
}
/* (1.10.20) BONDS between the people of the house — a quarrel, making up, growing closer — written by the
   chronicle, kept a few words per pair, cooling after five story days (no longer told to the model, still
   shown and editable); and GUESTS — now and then one of them comes to you (off unless switched on). */

export function setBond(a, b, state) {
    a = String(a || '').trim().slice(0, 60); b = String(b || '').trim().slice(0, 60); state = String(state || '').trim().slice(0, 120);
    if (!a || !b || samePerson(a, b) || !state || isJunkText(state)) return false;
    const ex = bondOf(a, b);
    if (ex) { ex.state = state; ex.day = storyDay(); ex.at = Date.now(); }
    else { bondsAll().push({ a, b, state, day: storyDay(), at: Date.now() }); if (bondsAll().length > 40) bondsAll().splice(0, bondsAll().length - 40); }
    return true;
}

export function dropBond(a, b) { const ex = bondOf(a, b); if (ex) mapState.bonds = bondsAll().filter(x => x !== ex); }

export const VISIT_KEY = 'rpg_map_visit';

export function hideVisit() { const el = document.getElementById('rpg-visit'); if (el) el.remove(); notesTidy(); }

export function showVisit(name, why) {
    try {
        hideVisit();
        const el = document.createElement('div');
        el.id = 'rpg-visit';
        el.className = 'rpg-note';
        el.setAttribute('role', 'status');
        el.innerHTML = `<button type="button" class="rpg-voices-x" data-v="later" title="${escapeHtml(t('oh_close'))}" aria-label="${escapeHtml(t('oh_close'))}">×</button>
            <div class="rpg-voices-t"><i class="fa-solid fa-door-open" aria-hidden="true"></i> ${escapeHtml(t('visit_title', { name }))}</div>
            ${why ? `<div class="rpg-visit-why">${escapeHtml(why)}</div>` : ''}
            <div class="rpg-visit-acts"><button type="button" class="rpg-visit-btn main" data-v="in">${escapeHtml(t('visit_in'))}</button><button type="button" class="rpg-visit-btn" data-v="later">${escapeHtml(t('visit_later'))}</button></div>`;
        notesBox().appendChild(el);
        notesPlace(notesBox());
        const myChat = getContext().chatId;
        el.addEventListener('click', e => {
            const b0 = e.target.closest('[data-v]');
            if (!b0) return;
            hideVisit();
            if (!ownsChat(myChat)) return;
            const user = getContext().name1 || 'the player';
            if (b0.dataset.v === 'in') {
                const cur = whereOf(name);
                const back = { kind: cur.kind, room: cur.room, loc: cur.loc, block: cur.block, map: cur.map, text: cur.text, by: cur.by };
                Object.keys(back).forEach(k => back[k] === undefined && delete back[k]);
                setWhere(name, Object.assign({}, cur, { kind: 'you', by: 'visit', back: cur.by === 'visit' ? cur.back : back }));
                // the story model hears it once, with the next reply
                setExtensionPrompt(VISIT_KEY, `\n[${name} has just come in to see ${user}: ${why || ''}]\n`.replace(': ]', ']'), 1, 0, false, extension_prompt_roles.SYSTEM);
                mapState.visitPending = true;
            } else addChronicle(name, t('visit_turned', { name, user }), clockLabel(), Date.now());
            saveMapState(); refreshWorld();
        });
    } catch (e) { console.warn('[RPG Map] guest', e); }
}
// a guest, at most one a story day

export function maybeVisit(name, why) {
    const oh = ohSettings();
    if (!oh.visits || document.getElementById('rpg-visit')) return false;
    if (mapState.visitDay === storyDay() && mapState.visitDay !== undefined) return false;
    mapState.visitDay = storyDay();
    showVisit(name, String(why || '').trim().slice(0, 200));
    return true;
}
// the chronicle into the Diary's events, when asked for

export function chronicleToDiary(name, text, where, withNames) {
    try {
        if (!ohSettings().toDiary) return;
        const d = window.RPG && window.RPG.diary;
        if (!d || !d.available || (d.isEnabled && !d.isEnabled()) || typeof d.addEvent !== 'function') return;
        d.addEvent({ title: String(text).slice(0, 40), what: String(text), who: [name].concat(withNames || []).join(', '), where: where || '', when: clockLabel() });
    } catch (e) { console.warn('[RPG Map] chronicle → diary', e); }
}


export let chronicleBusy = false;

export async function runChronicle() {
    const oh = ohSettings();
    if (!oh.chronicle || chronicleBusy || apiProblem()) return 0;
    const cast = whereCast();
    const who = cast.filter(c => isFree(c.name) && worldMayMove(whereOf(c.name, cast)));
    if (!who.length) return 0;
    const myChat = getContext().chatId;
    chronicleBusy = true;
    try {
        const rooms = allRooms();
        const personas = await ohPersonas(who.map(c => c.name));
        if (!ownsChat(myChat)) return 0;
        const lines = who.map(c => {
            const w = whereOf(c.name, cast);
            const fixed = (routineCovers(c.name) || w.held) ? ' (their routine fixes this place for now)' : '';
            const past = chronicleOf(c.name).slice(-5).map(x => `${x.when ? x.when + ': ' : ''}${x.text}`).join(' / ');
            return `- ${c.name} — noted at: ${whereLabel(w)}${fixed}${w.doing ? `; doing: ${w.doing}` : ''}${w.plan ? `; plan: ${w.plan.text}` : ''}${past ? `\n  lately: ${past}` : ''}`;
        }).join('\n');
        const tail = (getContext().chat || []).filter(m => m && !m.is_system).slice(-8)
            .map(m => `${m.name}: ${String(m.mes || '').replace(/\s+/g, ' ').trim().slice(0, 500)}`).join('\n\n');
        // the rest of the house: met where they are, never moved; whoever is with the player is not off-screen
        const others = cast.filter(c => !who.includes(c) && worldMayMove(whereOf(c.name, cast)));
        const otherLines = others.map(c => `- ${c.name} — ${whereLabel(whereOf(c.name, cast))}`).join('\n');
        const clock = sceneClock() || (clockLabel() ? `NOW: ${clockLabel()}` : '');
        const sys = (String(oh.chroniclePrompt || '').trim() ? oh.chroniclePrompt : CHRONICLE_PROMPT_DEFAULT).split('{LANG}').join(t('ai_lang_text')).split('{VISITS}').join(oh.visits ? CHRONICLE_VISITS : CHRONICLE_NO_VISITS);
        const bondsTxt = oh.bonds !== false ? bondsText(who.concat(others).map(c => c.name)) : '';
        const user = `CHARACTERS:\n${lines}${otherLines ? `\n\nOTHER PEOPLE (not moved; can be met where they are):\n${otherLines}` : ''}${bondsTxt ? `\n\n${bondsTxt}` : ''}\n\nWHO THEY ARE:\n${personas}\n\nKNOWN ROOMS: ${(multiMap() ? '\n' + roomsText(rooms, 2000) : rooms.map(r => r.room).join(', ').slice(0, 2000)) || '(none)'}${clock ? `\n\n${clock}` : ''}\n\nTHE STORY'S LATEST MESSAGES (do not contradict them):\n${tail}`;
        const res = await callAIShaped(sys, user, raw => {
            const arr = Array.isArray(raw) ? raw : (raw && (raw.chronicle || raw.entries));
            return Array.isArray(arr) ? arr : null;
        }, 'chronicle', { model: String(oh.model || '').trim() || undefined, maxTokens: 2000 });
        if (!ownsChat(myChat) || !res) return 0;
        const when = clockLabel();
        const at = Date.now();
        const mates = who.concat(others);
        let n = 0, visitDone = false;
        res.forEach(e => {
            if (!e || typeof e !== 'object') return;
            const c = matchCast(e.name, who);
            if (!c) return;
            const cur = whereOf(c.name, cast);
            if (!worldMayMove(cur)) return;
            // the same day again in other words: the line is not noted (where they are and what they do still moves)
            const again = typeof e.text === 'string' && chronicleRepeats(c.name, e.text);
            const withNames = (Array.isArray(e.with) ? e.with : (typeof e.with === 'string' ? e.with.split(/[,;]/) : [])).map(x => { const o = matchCast(String(x || '').trim(), mates); return o ? o.name : ''; }).filter(Boolean);
            if (typeof e.text === 'string' && e.text.trim() && !isJunkText(e.text) && !again) {
                addChronicle(c.name, e.text, when, at);
                chronicleToDiary(c.name, e.text.trim(), e.room || e.elsewhere || '', withNames);
                // spent with someone: the same line is theirs too — scenes and letters with them see it
                const withList = Array.isArray(e.with) ? e.with : (typeof e.with === 'string' ? e.with.split(/[,;]/) : []);
                withList.forEach(x => {
                    const o = matchCast(String(x || '').trim(), mates);
                    // two people in rooms on different maps did not spend the evening together
                    const a = whereOf(c.name, cast), b2 = o ? whereOf(o.name, cast) : null;
                    const apart = b2 && a.kind === 'room' && b2.kind === 'room' && refMap(a) && refMap(b2) && refMap(a) !== refMap(b2);
                    if (o && o !== c && !samePerson(o.name, c.name) && !apart) addChronicle(o.name, e.text, when, at);
                });
            }
            const next = Object.assign({}, cur);
            if (!routineCovers(c.name) && !cur.held) {            // the routine keeps its place; so does being held
                let slot = slotFromAnswer(e.room, e.elsewhere, rooms, refMap(cur));
                // off-screen life stays on their own map: a chronicle line does not carry
                // Leo from the city to a bedroom in the country house (a plan or the chat can)
                if (slot && slot.kind === 'room' && cur.kind === 'room' && refMap(cur) && slot.map && slot.map !== refMap(cur)) slot = null;
                if (slot) { Object.assign(next, slot); if (slot.kind === 'away') { delete next.room; delete next.loc; delete next.block; delete next.map; } else delete next.text; next.by = 'life'; }
            }
            if (typeof e.doing === 'string' && e.doing.trim() && !isJunkText(e.doing)) next.doing = e.doing.trim().slice(0, 200);
            setWhere(c.name, next);
            // how two of them stand now
            if (oh.bonds !== false && e.bond && typeof e.bond === 'object') {
                const o = matchCast(String(e.bond.with || '').trim(), mates);
                if (o && !samePerson(o.name, c.name)) setBond(c.name, o.name, e.bond.state);
            }
            // a guest
            if (oh.visits && e.visit === true && !visitDone) visitDone = maybeVisit(c.name, e.visit_why);
            n++;
        });
        if (n) { saveMapState(); refreshWorld(); }
        runMemoir().then(m => { if (m && ownsChat(myChat)) refreshWorld(); });
        return n;
    } catch (e) {
        console.warn('[RPG Map] chronicle', e);
        return 0;
    } finally { chronicleBusy = false; }
}

/* ---------- 4. a short "who is where" for the story model (off by default) ---------- */

export function updateWhereaboutsInjection() {
    updateMemoirInjection();
    try {
        const oh = ohSettings();
        if (!settings.enabled || !oh.injectWhere || !mapState) { setExtensionPrompt(WHEREABOUTS_KEY, '', 1, 0, false, extension_prompt_roles.SYSTEM); return; }
        const cast = whereCast();
        const items = cast.map(c => {
            const w = whereOf(c.name, cast);
            if (w.kind === 'unknown') return '';
            return `${c.name} — ${w.kind === 'you' ? t('inj_where_with', { user: getContext().name1 || 'the player' }) : whereLabel(w)}${w.doing ? ` (${w.doing})` : ''}`;
        }).filter(Boolean);
        if (!items.length) { setExtensionPrompt(WHEREABOUTS_KEY, '', 1, 0, false, extension_prompt_roles.SYSTEM); return; }
        setExtensionPrompt(WHEREABOUTS_KEY, `\n[${t('inj_where_head')} ${items.join('; ')}.]\n`, 1, Math.max(0, oh.whereDepth ?? 6), false, extension_prompt_roles.SYSTEM);
    } catch (e) { }
}

/* ---------- 5. faces on the map ---------- */

export function faceHtml(c) {
    const title = escapeHtml(c.name);
    if (c.avatar) return `<img class="rpg-face" src="/thumbnail?type=avatar&file=${encodeURIComponent(c.avatar)}" alt="" title="${title}" loading="lazy" draggable="false">`;
    const initials = escapeHtml(String(c.name).trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase());
    let hue = 0; for (const ch of c.name) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
    return `<span class="rpg-face rpg-face-npc" style="background:hsl(${hue},40%,40%)" title="${title}">${initials}</span>`;
}
// room key → people in it; those with you stand in your room

export function facesByRoom() {
    const out = new Map();
    if (ohSettings().faces === false) return out;
    const cast = whereCast();
    const me = playerRef();
    cast.forEach(c => {
        const w = whereOf(c.name, cast);
        const ref = w.kind === 'room' ? w : (w.kind === 'you' ? me : null);
        if (!ref) return;
        const k = `${refMap(ref)}|${ref.block || ''}|${ref.loc || ''}|${ref.room}`;
        if (!out.has(k)) out.set(k, []);
        out.get(k).push(c);
    });
    return out;
}

export function facesRowHtml(list) {
    if (!list || !list.length) return '';
    const shown = list.slice(0, 3).map(faceHtml).join('');
    const more = list.length > 3 ? `<span class="rpg-face rpg-face-more" title="${escapeHtml(list.slice(3).map(c => c.name).join(', '))}">+${list.length - 3}</span>` : '';
    return `<span class="rpg-room-faces">${shown}${more}</span>`;
}
// updates only the faces in the tree, without redrawing it

export function refreshFaces() {
    try {
        const tree = document.getElementById('rpg-map-tree-container');
        if (!tree) return;
        const map = facesByRoom();
        const blocks = getActiveBlocks();
        const shown = activeMapId();            // only this tab's people stand in this tab's rooms
        tree.querySelectorAll('.rpg-map-subloc').forEach(row => {
            const b = blocks[+row.dataset.rowb], l = b && b.locations && b.locations[+row.dataset.rowl], s = l && l.sublocs && l.sublocs[+row.dataset.rows];
            if (!s) return;
            const html = facesRowHtml(map.get(`${shown}|${b.name || ''}|${l.name || ''}|${s.name}`));
            const old = row.querySelector('.rpg-room-faces');
            if (old) old.remove();
            // right after the name: the lock and the editor's buttons keep the far right
            const name = row.firstElementChild;
            if (html) (name ? name.insertAdjacentHTML('afterend', html) : row.insertAdjacentHTML('beforeend', html));
        });
    } catch (e) { }
}
// after anything moved: the faces, the prompt summary, the open list, the voices

export function refreshWorld() {
    refreshFaces();
    updateWhereaboutsInjection();
    if ($('#rpg-where-view').length) renderWhereView(true);
    checkVoices();
}
