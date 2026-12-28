import { getContext } from '../../../../extensions.js';
import { arrayMove, downloadJson, escapeHtml } from '../core/utils.js';
import { SEASONS, TOD_PARTS, getActiveBlocks, mapState, normalizeSubloc, ownsChat, saveMapState, settings, trialGenre, trialOf, trialsOn } from '../core/state.js';
import { LOCALES, langObj, t } from '../locales/i18n.js';
import { showRoute } from '../core/api.js';
import { AMB, AMB_PROFILES, ambUpdateBadge } from '../features/ambience.js';
import { musRefreshControls } from '../features/music.js';
import { applyRoomImageSrc, buildImageControls, chooseRoomImageFile, chooseVariantFile, dropSeasonImages, dropTimeImages, generateRoomImage, idbGet, idbSet, loadTileThumbs, makeSeasonImages, makeSeasonTimes, makeTimeImages, openTileMenu, remakeBaseImage, removeRoomImage, roomBasePart } from '../features/images.js';
import { applyRoomBackground, bgThumbUrl } from '../features/backdrop.js';
import { overhearName } from '../features/overhear.js';
import { refreshFaces, renderWhereView, roomPeopleHtml } from '../features/world.js';
import { descStyleId, descStyleOptions, generateBlockStructureWithAI, generateRoomDescription } from '../features/map-gen.js';
import { endSoloAdventure, getInventoryItems, itemIsKeyLike, itemIsPickLike, keyChance, removeInventoryItem, setCurrentHere, startTravel, updateContextInjection, updateSoloBar } from '../features/travel.js';
import { bindTrialRoom, trialGenreLabel, trialRoomHtml } from '../features/trials.js';

export function renderMapTree() {
    // The header is rebuilt with the tree, so the music controls have to be put back
    // each time — otherwise they exist only until the first redraw.
    setTimeout(() => { try { musRefreshControls(); ambUpdateBadge(AMB_PROFILES.find(p => p.id === AMB.current)); } catch (e) { } }, 0);
    const tabsHolder = $('#rpg-map-tabs-holder');
    const tree = $('#rpg-map-tree-container');
    if (tree.length === 0 || tabsHolder.length === 0) return;

    tabsHolder.empty();

    let tabsHtml = `<div class="rpg-map-tabs-container">`;
    mapState.maps.forEach((map, mIdx) => {
        const isActive = mapState.activeMapIndex === mIdx;
        const delBtn = (mapState.isEditMode && mapState.maps.length > 1) ? `<i class="fa-solid fa-xmark rpg-map-tab-del" data-midx="${mIdx}"></i>` : '';
        tabsHtml += `
            <div class="rpg-map-tab ${isActive ? 'active' : ''}" data-midx="${mIdx}" title="${t('title_rename_tab')}">
                <span>${escapeHtml(map.name === 'Main' ? t('tab_main') : map.name)}</span>
                ${delBtn}
            </div>
        `;
    });
    if (mapState.isEditMode) {
        tabsHtml += `<button class="rpg-map-tab-add" id="rpg-map-add-tab-btn" title="${t('title_new_tab')}"><i class="fa-solid fa-plus"></i></button>`;
    }
    tabsHtml += `</div>`;
    tabsHolder.html(tabsHtml);

    const activeBlocks = getActiveBlocks();

    // Built as one string and inserted once. Appending row by row meant the browser
    // recalculated the layout after every single room; on a large map that is the
    // whole reason the panel took a moment to open.
    const html = [];

    activeBlocks.forEach((block, bIdx) => {
        let editHtml = mapState.isEditMode ? `
            <span class="rpg-tree-edit-actions">
                <i class="fa-solid fa-pen rpg-tree-rename-btn" style="color:#3f5d78;" title="${t('title_rename')}" data-type="block" data-bidx="${bIdx}"></i>
                <i class="fa-solid fa-plus rpg-tree-add-btn" title="${t('title_add_loc')}" data-type="loc" data-bidx="${bIdx}"></i>
                <i class="fa-solid fa-trash rpg-tree-del-btn" title="${t('title_del_region')}" data-type="block" data-bidx="${bIdx}"></i>
            </span>
        ` : '';
        const blockDnd = mapState.isEditMode ? `draggable="true" data-dtype="block" data-bidx="${bIdx}" style="cursor:grab;"` : '';
        html.push(`<div class="rpg-map-block" ${blockDnd} data-rowb="${bIdx}"><span title="${escapeHtml(t('title_rename_tab'))}"><i class="fa-solid fa-map"></i> ${escapeHtml(block.name)}</span>${editHtml}</div>`);

        (block.locations || []).forEach((loc, lIdx) => {
            let locEditHtml = mapState.isEditMode ? `
                <span class="rpg-tree-edit-actions">
                    <i class="fa-solid fa-pen rpg-tree-rename-btn" style="color:#3f5d78;" title="${t('title_rename')}" data-type="loc" data-bidx="${bIdx}" data-lidx="${lIdx}"></i>
                    <i class="fa-solid fa-plus rpg-tree-add-btn" title="${t('title_add_room')}" data-type="sub" data-bidx="${bIdx}" data-lidx="${lIdx}"></i>
                    <i class="fa-solid fa-trash rpg-tree-del-btn" title="${t('title_del_loc')}" data-type="loc" data-bidx="${bIdx}" data-lidx="${lIdx}"></i>
                </span>
            ` : '';
            const locDnd = mapState.isEditMode ? `draggable="true" data-dtype="loc" data-bidx="${bIdx}" data-lidx="${lIdx}" style="cursor:grab;"` : '';
            html.push(`<div class="rpg-map-loc" ${locDnd} data-rowb="${bIdx}" data-rowl="${lIdx}"><span title="${escapeHtml(t('title_rename_tab'))}"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(loc.name)}</span>${locEditHtml}</div>`);

            (loc.sublocs || []).forEach((sub, sIdx) => {
                const isActive = mapState.activeSubloc && mapState.activeSubloc.name === sub.name;

                let subEditHtml = mapState.isEditMode ? `
                    <span class="rpg-tree-edit-actions">
                        <i class="fa-solid fa-pen rpg-tree-rename-btn" style="color:#3f5d78;" title="${t('title_rename')}" data-type="sub" data-bidx="${bIdx}" data-lidx="${lIdx}" data-sidx="${sIdx}"></i>
                        <i class="fa-solid ${sub.locked ? 'fa-lock' : 'fa-lock-open'} rpg-tree-lock-toggle-btn" title="${sub.locked ? t('title_lock_open') : t('title_lock_close')}" data-bidx="${bIdx}" data-lidx="${lIdx}" data-sidx="${sIdx}"></i>
                        <i class="fa-solid fa-trash rpg-tree-del-btn" title="${t('title_del_room')}" data-type="sub" data-bidx="${bIdx}" data-lidx="${lIdx}" data-sidx="${sIdx}"></i>
                    </span>
                ` : '';

                const subDnd = mapState.isEditMode ? `draggable="true" data-dtype="sub" data-bidx="${bIdx}" data-lidx="${lIdx}" data-sidx="${sIdx}" style="cursor:grab;"` : '';
                // The three indices are now always present, not only in edit mode: the
                // click handler is delegated and reads them off the row instead of
                // closing over them, so one listener replaces one per room.
                html.push(`
                    <div class="rpg-map-subloc ${sub.locked ? 'locked' : ''} ${isActive ? 'active' : ''}" ${subDnd} data-rowb="${bIdx}" data-rowl="${lIdx}" data-rows="${sIdx}">
                        <span><i class="fa-solid fa-door-open"></i> ${escapeHtml(sub.name)}</span>
                        ${trialsOn() && sub.trial ? (() => { const tr = trialOf(sub); if (!tr) return ''; const run = mapState.trialAt && tr.state === 'active'; return `<span class="rpg-trial-mark${tr.state === 'done' ? ' done' : ''}${run ? ' run' : ''}" title="${escapeHtml(t('tr_room_title') + ' · ' + trialGenreLabel(tr.genre) + (tr.genre === 'tower' ? ' · ' + t('tr_floor', { n: tr.floor }) : ' · ' + tr.tier + '/5'))}">${trialGenre(tr.genre).icon}</span>`; })() : ''}
                        ${sub.locked ? '<i class="fa-solid fa-lock rpg-lock-icon"></i>' : ''}
                        ${subEditHtml}
                    </div>
                `);
            });
        });
    });

    /* A map not built yet: a small card with the choice instead of an empty page —
       build from the story (a place may be named), import, and how rooms are described. */
    if (!mapState.mapGenerated && !activeBlocks.length) {
        mapPane('tree');                              // the card lives on the list side (phone)
        html.unshift(`<div class="rpg-map-start">
            <span class="rpg-ms-stamp">${escapeHtml(t('ms_stamp'))}</span>
            <div class="rpg-ms-title">${escapeHtml(t('ms_title'))}</div>
            <label class="rpg-ms-l" for="rpg-ms-dir">${escapeHtml(t('ms_dir'))}</label>
            <input type="text" id="rpg-ms-dir" class="rpg-ms-in" maxlength="200" placeholder="${escapeHtml(t('ms_dir_ph'))}">
            <label class="rpg-ms-l" for="rpg-ms-style">${escapeHtml(t('ds_lbl'))}</label>
            <select id="rpg-ms-style" class="rpg-ms-in rpg-map-dstyle">${descStyleOptions(descStyleId())}</select>
            <small class="rpg-ms-note">${escapeHtml(String(settings.descPrompt || '').trim() ? t('ds_own') : t('ds_card'))}</small>
            <div class="rpg-ms-acts">
                <button type="button" class="rpg-ms-go" id="rpg-ms-create"><i class="fa-solid fa-wand-magic-sparkles"></i> ${escapeHtml(t('ms_create'))}</button>
                <button type="button" class="rpg-ms-ghost" id="rpg-ms-import"><i class="fa-solid fa-file-import"></i> ${escapeHtml(t('ms_import'))}</button>
            </div></div>`);
    }

    if (mapState.isEditMode) {
        html.push(`<button id="rpg-map-add-block-btn"><i class="fa-solid fa-plus"></i> ${t('tree_add_block')}</button>`);
        html.push(`<button id="rpg-map-regen-btn" style="width:100%; padding:8px; border:1px solid #6a4a82; background:transparent; color:#6a4a82; border-radius:6px; margin-top:10px; font-weight:bold;"><i class="fa-solid fa-wand-magic-sparkles"></i> ${t('tree_regen')}</button>`);
    }

    tree.html(html.join(''));

    refreshFaces();                                   // who is where, as small portraits on the rooms

    // One handler for the whole tree, rebound once per render rather than once per row.
    tree.off('click.rpgtree').on('click.rpgtree', '.rpg-map-subloc', function (e) {
        if (e.target.closest('.rpg-tree-edit-actions')) return;
        const b = parseInt(this.dataset.rowb), l = parseInt(this.dataset.rowl), sIdx = parseInt(this.dataset.rows);
        const blocks = getActiveBlocks();
        const block = blocks && blocks[b];
        const loc = block && block.locations && block.locations[l];
        const sub = loc && loc.sublocs && loc.sublocs[sIdx];
        if (!sub) return;
        selectSublocation(sub, b, loc.name, block.name);
        mapPane('info');
    });

    if (mapState.isEditMode) {
        attachTreeDnD();
    }
}

// Guards against corrupted room data (e.g. the AI once returned desc as an
// object instead of a string, which then crashed rendering). Coerces fields to
// safe types and reports whether anything was fixed.

export function selectSublocation(sub, blockIndex, locName = "", blockName = "") {
    const panel = $('#rpg-map-info-content');
    if (normalizeSubloc(sub)) saveMapState();   // self-heal corrupted data so the room renders again

    try {
    panel.empty();
    const isLocked = sub.locked;
    const hasDesc = sub.desc && sub.desc.trim().length > 0;
    const photoHtml = (!isLocked && (sub.image || sub.bgFile))
        ? `<div class="rpg-room-photo-wrap ${settings.images.frame === 'worn' ? 'worn' : ''}"><img class="rpg-room-photo" id="rpg-room-photo-img" ${(!sub.image && sub.bgFile) ? `src="${String(bgThumbUrl(sub.bgFile)).replace(/"/g, '&quot;')}"` : ''} alt="${escapeHtml(sub.name)}"></div>`
        : '';

    let html = `
        <div class="rpg-info-title">${escapeHtml(sub.name)}${!isLocked ? `<button class="rpg-here-mini" id="rpg-set-here" title="${t('btn_set_here')}" style="margin-left:8px;padding:2px 8px;font-size:11px;font-weight:600;vertical-align:middle;cursor:pointer;border:1px solid rgba(139,92,246,.5);border-radius:10px;background:rgba(139,92,246,.14);color:#6b4fa0;white-space:nowrap;"><i class="fa-solid fa-location-dot"></i> ${t('btn_here_mini')}</button>` : ''}</div>
        <div class="rpg-info-status ${isLocked ? 'closed' : 'open'}">${isLocked ? t('status_locked') : t('status_open')}</div>
        ${photoHtml}
        <div class="rpg-info-desc" id="rpg-info-desc">${isLocked ? t('desc_locked') : (hasDesc ? escapeHtml(sub.desc) : t('desc_empty'))}</div>
        ${roomPeopleHtml(sub, blockName, locName)}
        ${trialRoomHtml(sub)}
        <div class="rpg-travel-actions">
    `;

    if (isLocked) {
        html += `<button class="rpg-travel-btn rpg-btn-unlock" id="rpg-unlock-action"><i class="fa-solid fa-key"></i> ${t('btn_open_door')}</button>`;
    } else {
        /* (1.10.18) one loud thing: going there. The description's tools and the rest are a quiet row each. */
        html += `<div class="rpg-desc-tools"><input type="text" id="rpg-room-prompt" class="rpg-room-prompt" placeholder="${t('ph_ai_prompt')}" aria-label="${escapeHtml(t('ph_ai_prompt'))}">`
            + `<div class="rpg-quiet-row"><button class="rpg-quiet-btn" id="rpg-ai-gen-desc" data-block="${escapeHtml(blockName)}" data-loc="${escapeHtml(locName)}"><i class="fa-solid ${hasDesc ? 'fa-rotate' : 'fa-wand-magic-sparkles'}"></i> ${hasDesc ? t('btn_regen_desc') : t('btn_gen_desc')}</button>`
            + `<button class="rpg-quiet-btn" id="rpg-manual-edit-desc"><i class="fa-solid fa-pen"></i> ${t('btn_edit_manual')}</button></div></div>`;

        html += buildImageControls(sub);

        html += `<div class="rpg-go">`;
        if (mapState.isSolo) {
            html += `<button class="rpg-travel-btn rpg-btn-alone rpg-go-main" id="rpg-go-alone-move" data-block="${blockIndex}" data-blockname="${escapeHtml(blockName)}" data-loc="${escapeHtml(locName)}"><i class="fa-solid fa-person-walking"></i> ${t('btn_move_alone')}</button>`
                + `<div class="rpg-quiet-row"><button class="rpg-quiet-btn" id="rpg-go-together"><i class="fa-solid fa-users"></i> ${t('btn_call_char')}</button>`
                + (mapState.activeSubloc && mapState.activeSubloc.name === sub.name ? `<button class="rpg-quiet-btn" id="rpg-go-back-to-char"><i class="fa-solid fa-person-walking-arrow-loop-left"></i> ${t('btn_return_char')}</button>` : '')
                + `</div>`;
        } else {
            html += `<button class="rpg-travel-btn rpg-btn-together rpg-go-main" id="rpg-go-together"><i class="fa-solid fa-users"></i> ${t('btn_go_together')}</button>`
                + `<div class="rpg-quiet-row"><button class="rpg-quiet-btn" id="rpg-go-alone"><i class="fa-solid fa-user"></i> ${t('btn_go_alone')}</button></div>`;
        }
        html += `</div>`;
    }

    html += `</div>`;
    panel.html(html);
    panel.find('.rpg-room-oh').on('click', function () { overhearName(String($(this).data('name'))); });
    try { bindTrialRoom(sub, blockIndex, locName, blockName); } catch (e) { console.warn('[RPG Map] trial room', e); }

    if (isLocked) {
        $('#rpg-unlock-action').off('click').on('click', () => showUnlockModal(sub, { blockIndex, locName, blockName }));
    } else {
        $('#rpg-ai-gen-desc').off('click').on('click', function () {
            const pr = $('#rpg-room-prompt').val() || "";
            generateRoomDescription(sub, $(this).data('block'), $(this).data('loc'), pr);
        });
        $('#rpg-gen-image').off('click').on('click', async function () {
            const tv = $('#rpg-room-img-time').val();
            const wv = $('#rpg-room-img-weather').val();
            const $btn = $(this);
            if ($btn.hasClass('rpg-img-busy')) return;                 // ignore double-clicks while working
            const prev = $btn.html();
            $btn.addClass('rpg-img-busy').prop('disabled', true)
                .html(`<i class="fa-solid fa-spinner fa-spin"></i> ${t('img_generating_status')}`);
            try { await generateRoomImage(sub, blockName, locName, tv, wv); }
            finally { $btn.removeClass('rpg-img-busy').prop('disabled', false); if ($btn.is(':visible')) $btn.html(prev); }
        });
        $('#rpg-remove-image').off('click').on('click', () => removeRoomImage(sub, blockIndex, locName, blockName));
        $('#rpg-tod-make').off('click').on('click', async function () {
            const $btn = $(this);
            if ($btn.hasClass('rpg-img-busy')) return;
            $btn.addClass('rpg-img-busy').prop('disabled', true);
            try { await makeTimeImages(sub, part => { if ($btn.is(':visible')) $btn.html(`<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('tod_making', { part: t('tod_' + part) }))}`); }); }
            finally { if (ownsChat(getContext().chatId)) selectSublocation(sub, blockIndex, locName, blockName); }
        });
        // a chip: a made time is shown by hand (again: back to the Scene Card); a missing one is made
        const todBusy = () => $('.rpg-tile.busy, .rpg-tod-chip.busy, .rpg-tod-redo.busy, #rpg-tod-make.rpg-img-busy, #rpg-sea-make.rpg-img-busy, #rpg-sea-time-make.rpg-img-busy').length > 0;
        $('.rpg-tod-chip').off('click').on('click', async function () {
            const part = $(this).data('part');
            if (!TOD_PARTS.includes(part) || todBusy()) return;
            const has = part === roomBasePart(sub) || !!(sub.timeImages && sub.timeImages[part]);
            if (has) {
                mapState.todPin = mapState.todPin === part ? '' : part;
                saveMapState();
                selectSublocation(sub, blockIndex, locName, blockName);
                if (mapState.activeSubloc === sub) applyRoomBackground(sub);
                return;
            }
            if (!settings.images.enabled) { chooseVariantFile(sub, 'time', part, () => { selectSublocation(sub, blockIndex, locName, blockName); if (mapState.activeSubloc === sub) applyRoomBackground(sub); }); return; }
            $(this).addClass('busy').html(`<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('tod_' + part))}`);
            try { await makeTimeImages(sub, null, [part]); }
            finally { if (ownsChat(getContext().chatId)) selectSublocation(sub, blockIndex, locName, blockName); }
        });
        $('.rpg-tod-file').off('click keydown').on('click keydown', function (e) {
            if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault(); e.stopPropagation();
            if (todBusy()) return;
            const part = $(this).data('part'), season = $(this).data('season');
            const after = () => { selectSublocation(sub, blockIndex, locName, blockName); if (mapState.activeSubloc === sub) applyRoomBackground(sub); };
            if (SEASONS.includes(season)) chooseVariantFile(sub, 'season', season, after);
            else if (TOD_PARTS.includes(part) && part !== roomBasePart(sub)) chooseVariantFile(sub, 'time', part, after);
        });
        $('.rpg-tod-redo').off('click keydown').on('click keydown', async function (e) {
            if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault(); e.stopPropagation();
            const part = $(this).data('part'), from = $(this).data('from');
            if (TOD_PARTS.includes(from) && !todBusy()) {
                $(this).addClass('busy');
                try { await remakeBaseImage(sub, from); }
                finally { if (ownsChat(getContext().chatId)) selectSublocation(sub, blockIndex, locName, blockName); }
                return;
            }
            if (!TOD_PARTS.includes(part) || todBusy()) return;
            $(this).addClass('busy');
            try { await makeTimeImages(sub, null, [part], true); }
            finally { if (ownsChat(getContext().chatId)) selectSublocation(sub, blockIndex, locName, blockName); }
        });
        // seasons: the same as the times of day — a made one is shown by hand, a missing one is made
        $('.rpg-sea-chip').off('click').on('click', async function () {
            const season = $(this).data('season');
            if (!SEASONS.includes(season) || todBusy()) return;
            if (sub.seasonImages && sub.seasonImages[season]) {
                mapState.seasonPin = mapState.seasonPin === season ? '' : season;
                saveMapState();
                selectSublocation(sub, blockIndex, locName, blockName);
                if (mapState.activeSubloc === sub) applyRoomBackground(sub);
                return;
            }
            if (!settings.images.enabled) { chooseVariantFile(sub, 'season', season, () => { selectSublocation(sub, blockIndex, locName, blockName); if (mapState.activeSubloc === sub) applyRoomBackground(sub); }); return; }
            $(this).addClass('busy').html(`<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('sea_' + season))}`);
            try { await makeSeasonImages(sub, null, [season]); }
            finally { if (ownsChat(getContext().chatId)) selectSublocation(sub, blockIndex, locName, blockName); }
        });
        $('.rpg-sea-redo').off('click keydown').on('click keydown', async function (e) {
            if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault(); e.stopPropagation();
            const season = $(this).data('season');
            if (!SEASONS.includes(season) || todBusy()) return;
            $(this).addClass('busy');
            try { await makeSeasonImages(sub, null, [season], true); }
            finally { if (ownsChat(getContext().chatId)) selectSublocation(sub, blockIndex, locName, blockName); }
        });
        $('#rpg-sea-make').off('click').on('click', async function () {
            const $btn = $(this);
            if ($btn.hasClass('rpg-img-busy') || todBusy()) return;
            $btn.addClass('rpg-img-busy').prop('disabled', true);
            try { await makeSeasonImages(sub, x => { if ($btn.is(':visible')) $btn.html(`<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('tod_making', { part: t('sea_' + x) }))}`); }); }
            finally { if (ownsChat(getContext().chatId)) selectSublocation(sub, blockIndex, locName, blockName); }
        });
        $('#rpg-sea-time-make').off('click').on('click', async function () {
            const $btn = $(this);
            const part = $btn.data('part');
            if ($btn.hasClass('rpg-img-busy') || todBusy()) return;
            $btn.addClass('rpg-img-busy').prop('disabled', true);
            try { await makeSeasonTimes(sub, part, x => { if ($btn.is(':visible')) $btn.html(`<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('tod_making', { part: `${t('sea_' + x)} · ${t('tod_' + part)}` }))}`); }); }
            finally { if (ownsChat(getContext().chatId)) selectSublocation(sub, blockIndex, locName, blockName); }
        });
        $('#rpg-sea-remove').off('click').on('click', () => {
            dropSeasonImages(sub);
            saveMapState();
            selectSublocation(sub, blockIndex, locName, blockName);
            if (mapState.activeSubloc === sub) applyRoomBackground(sub);
        });
        $('#rpg-tod-remove').off('click').on('click', () => {
            const keep = { a: sub.seasonImages, b: sub.seasonTimes, c: sub.seasonBgFiles };
            delete sub.seasonImages; delete sub.seasonTimes; delete sub.seasonBgFiles;   // only the shared times go
            dropTimeImages(sub);
            if (keep.a) sub.seasonImages = keep.a; if (keep.b) sub.seasonTimes = keep.b; if (keep.c) sub.seasonBgFiles = keep.c;
            saveMapState();
            selectSublocation(sub, blockIndex, locName, blockName);
            if (mapState.activeSubloc === sub) applyRoomBackground(sub);
        });
        $('#rpg-pick-image').off('click').on('click', () => chooseRoomImageFile(sub, blockIndex, locName, blockName));
        // (1.10.18) the strips: their small pictures and the «⋯» menus
        loadTileThumbs(panel[0]);
        $('.rpg-tile-more').off('click').on('click', function (e) { e.preventDefault(); e.stopPropagation(); if ($('.rpg-tile.busy').length) return; openTileMenu(this, sub, blockIndex, locName, blockName); });
        applyRoomImageSrc(sub);
        $('#rpg-manual-edit-desc').off('click').on('click', () => {
            const descEl = $('#rpg-info-desc');
            descEl.html(`
                <textarea id="rpg-edit-desc" class="rpg-edit-desc">${sub.desc ? sub.desc.replace(/</g, '&lt;') : ''}</textarea>
                <div class="rpg-edit-actions">
                    <button id="rpg-save-desc" class="rpg-travel-btn rpg-btn-ai-gen"><i class="fa-solid fa-check"></i> ${t('btn_save')}</button>
                    <button id="rpg-cancel-desc" class="rpg-travel-btn rpg-btn-edit-desc"><i class="fa-solid fa-xmark"></i> ${t('btn_cancel')}</button>
                </div>
            `);
            $('#rpg-save-desc').off('click').on('click', () => {
                sub.desc = $('#rpg-edit-desc').val();
                saveMapState();
                selectSublocation(sub, blockIndex, locName, blockName);
            });
            $('#rpg-cancel-desc').off('click').on('click', () => selectSublocation(sub, blockIndex, locName, blockName));
        });
        $('#rpg-go-together').off('click').on('click', () => startTravel(sub, blockIndex, false));
        $('#rpg-set-here').off('click').on('click', () => setCurrentHere(sub, blockIndex));
        $('#rpg-go-alone').off('click').on('click', () => startTravel(sub, blockIndex, true));
        $('#rpg-go-alone-move').off('click').on('click', function () {
            startTravel(sub, $(this).data('block'), true);
        });
        $('#rpg-go-back-to-char').off('click').on('click', endSoloAdventure);
    }
    } catch (err) {
        // Last-resort safety net: never leave the panel blank. Show the name and
        // a way to reset the description so the user can recover.
        console.error('selectSublocation render error:', err);
        panel.html(`
            <div class="rpg-info-title">${escapeHtml((sub && sub.name) || 'Room')}</div>
            <div class="rpg-info-desc">${t('desc_empty')}</div>
            <div class="rpg-travel-actions">
                <button class="rpg-travel-btn rpg-btn-edit-desc" id="rpg-recover-room"><i class="fa-solid fa-rotate"></i> ${t('btn_edit_manual')}</button>
            </div>
        `);
        $('#rpg-recover-room').off('click').on('click', () => {
            if (sub) { sub.desc = ''; sub.image = sub.image && typeof sub.image === 'string' ? sub.image : null; }
            saveMapState();
            selectSublocation(sub, blockIndex, locName, blockName);
        });
    }
}

export function addBlockManual() {
    const name = prompt(t('prompt_block_name'), t('default_new_region'));
    if (!name) return;

    const useAi = confirm(t('confirm_ai_fill_region'));
    if (useAi) {
        generateBlockStructureWithAI(name);
    } else {
        getActiveBlocks().push({ name, locations: [] });
        saveMapState(); renderMapTree();
    }
}


export function addLocationManual(bIdx) {
    const name = prompt(t('prompt_loc_name'));
    if (!name) return;
    getActiveBlocks()[bIdx].locations.push({ name, sublocs: [] });
    saveMapState(); renderMapTree();
}


export function addSublocationManual(bIdx, lIdx) {
    const name = prompt(t('prompt_room_name'));
    if (!name) return;
    const isLocked = confirm(t('confirm_room_locked'));
    getActiveBlocks()[bIdx].locations[lIdx].sublocs.push({ name, desc: "", locked: isLocked, lockAttempts: 0 });
    saveMapState(); renderMapTree();
}

// === RENAME (regions / locations / rooms) ===
/* Renaming happens in place: the name turns into a field (Enter or a click away keeps it, Escape
   leaves it as it was) — no browser dialog. A double click on a region's, a place's or a tab's name
   renames it, also outside edit mode; in edit mode the ✎ does the same. */

export function inlineRename(span, current, onSave) {
    if (!span || span.querySelector('.rpg-inline-rename')) return;
    const keep = [...span.childNodes];
    const icon = span.querySelector('i');
    const inp = document.createElement('input');
    inp.type = 'text'; inp.className = 'rpg-inline-rename'; inp.maxLength = 80; inp.value = current || '';
    inp.setAttribute('aria-label', t('title_rename'));
    span.textContent = '';
    if (icon) span.appendChild(icon);
    span.appendChild(inp);
    let done = false;
    const finish = save => {
        if (done) return; done = true;
        const v = String(inp.value || '').replace(/\s+/g, ' ').trim().slice(0, 80);
        if (save && v && v !== current) { onSave(v); return; }
        span.textContent = ''; keep.forEach(n => span.appendChild(n));
    };
    ['click', 'mousedown', 'pointerdown', 'dblclick', 'dragstart'].forEach(ev => inp.addEventListener(ev, e => e.stopPropagation()));
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.preventDefault(); finish(false); } });
    inp.addEventListener('blur', () => finish(true));
    inp.focus(); inp.select();
}

export function renameTarget(type, bIdx, lIdx, sIdx) {
    const blocks = getActiveBlocks();
    try {
        if (type === 'block') return blocks[bIdx];
        if (type === 'loc') return blocks[bIdx].locations[lIdx];
        if (type === 'sub') return blocks[bIdx].locations[lIdx].sublocs[sIdx];
    } catch (e) { /* gone */ }
    return null;
}

export function renameElementManual(type, bIdx, lIdx, sIdx, span) {
    const target = renameTarget(type, bIdx, lIdx, sIdx);
    if (!target) return;
    if (span) { inlineRename(span, target.name, v => applyRename(type, bIdx, lIdx, sIdx, v)); return; }
    const promptKey = type === 'block' ? 'prompt_rename_block' : type === 'loc' ? 'prompt_rename_loc' : 'prompt_rename_room';
    const newName = prompt(t(promptKey), target.name);
    if (!newName || newName === target.name) return;
    applyRename(type, bIdx, lIdx, sIdx, newName);
}

export function applyRename(type, bIdx, lIdx, sIdx, newName) {
    const target = renameTarget(type, bIdx, lIdx, sIdx);
    if (!target || !newName || newName === target.name) { renderMapTree(); return; }

    // keep the "active room" pointer in sync if we renamed it
    const wasActive = type === 'sub' && mapState.activeSubloc && mapState.activeSubloc.name === target.name;
    target.name = newName;
    if (wasActive) mapState.activeSubloc = target;

    saveMapState();
    renderMapTree();
    updateContextInjection();
    updateSoloBar();
}


export function deleteElementManual(type, bIdx, lIdx, sIdx) {
    if (!confirm(t('confirm_delete_element'))) return;
    if (type === 'block') getActiveBlocks().splice(bIdx, 1);
    if (type === 'loc') getActiveBlocks()[bIdx].locations.splice(lIdx, 1);
    if (type === 'sub') getActiveBlocks()[bIdx].locations[lIdx].sublocs.splice(sIdx, 1);
    saveMapState(); renderMapTree();
}

// === SMART DOOR UNLOCKING (LIMIT 2 ATTEMPTS) ===

export function showUnlockModal(sub, ctx = {}) {
    let modal = $('#rpg-unlock-modal');
    if (modal.length === 0) {
        $('body').append(`<div id="rpg-unlock-modal"></div>`);
        modal = $('#rpg-unlock-modal');
    }

    if (sub.lockAttempts === undefined) sub.lockAttempts = 0;

    const reRenderPanel = () => selectSublocation(sub, ctx.blockIndex ?? mapState.activeMapIndex, ctx.locName || "", ctx.blockName || "");

    const inventory = getInventoryItems();
    const keys = inventory.filter(i => i && itemIsKeyLike(i.name));

    let keysHtml = "";
    keys.forEach(key => {
        const chance = keyChance(key);
        const safeName = escapeHtml(key.name);
        if (sub.lockAttempts >= 2 && itemIsPickLike(key.name)) {
            keysHtml += `<div class="rpg-unlock-option" style="opacity:0.3; cursor:not-allowed;">${t('unlock_broken', { name: safeName })}</div>`;
        } else {
            keysHtml += `<div class="rpg-unlock-option rpg-use-key" data-id="${escapeHtml(key.id)}">${t('unlock_use_key', { name: safeName, chance })}</div>`;
        }
    });

    modal.html(`
        <h3><i class="fa-solid fa-key"></i> ${t('unlock_title')}</h3>
        <p style="font-size:0.75rem; color:#6b5d47; margin-bottom:10px;">${t('unlock_attempts', { n: sub.lockAttempts })}</p>
        ${keysHtml}
        <div class="rpg-unlock-option" id="rpg-scan-char-unlock">${t('unlock_ask_char')}</div>
        <div class="rpg-unlock-option" id="rpg-lockpick-rng" style="${sub.lockAttempts >= 2 ? 'opacity:0.3; cursor:not-allowed;' : ''}">${t('unlock_force')}</div>
        <button id="rpg-unlock-close" style="background:#424242; color:white; width:100%; border:none; padding:8px; border-radius:4px; cursor:pointer; margin-top:10px;">${t('btn_cancel')}</button>
    `);

    modal.fadeIn();
    $('#rpg-unlock-close').off('click').on('click', () => modal.fadeOut());

    if (sub.lockAttempts < 2) {
        $('#rpg-lockpick-rng').off('click').on('click', () => {
            sub.lockAttempts++;
            saveMapState();
            if (Math.random() < 0.1) {
                toastr.success(t('toast_pick_success'));
                sub.locked = false;
                saveMapState(); renderMapTree(); reRenderPanel(); modal.fadeOut();
            } else {
                toastr.error(t('toast_pick_fail', { n: sub.lockAttempts }));
                showUnlockModal(sub, ctx);
            }
        });
    }

    $('.rpg-use-key').off('click').on('click', function () {
        const keyId = $(this).attr('data-id');
        const key = inventory.find(i => i && String(i.id) === String(keyId));
        if (!key) return;

        if (itemIsPickLike(key.name)) {
            sub.lockAttempts++;
            saveMapState();
        }

        // Remove the item (key or lockpick) from inventory
        removeInventoryItem(key.id);

        const roll = Math.random() * 100;
        if (roll <= keyChance(key)) {
            toastr.success(t('toast_key_success'));
            sub.locked = false;
            saveMapState(); renderMapTree(); reRenderPanel(); modal.fadeOut();
        } else {
            toastr.error(t('toast_key_fail'));
            showUnlockModal(sub, ctx);
        }
    });

    $('#rpg-scan-char-unlock').off('click').on('click', () => {
        const context = getContext();
        const lastMsgs = context.chat.slice(-5).filter(m => !m.is_user);
        const kws = langObj().scan_keywords || LOCALES.en.scan_keywords;
        let found = false;
        lastMsgs.forEach(m => {
            const low = (m.mes || '').toLowerCase();
            if (kws.some(k => low.includes(k))) found = true;
        });

        if (found) {
            toastr.success(t('toast_scan_success'));
            sub.locked = false;
            saveMapState(); renderMapTree(); reRenderPanel(); modal.fadeOut();
        } else {
            toastr.error(t('toast_scan_fail'));
        }
    });
}

// === TRAVEL & EXPLORE ===

export function exportMap() {
    downloadJson(mapState.maps, 'rpg_map_profile.json');
    toastr.success(t('toast_exported'));
}

// Full export: inline the actual image bytes (from IndexedDB) so the file is
// portable to another device / share. Larger file, but self-contained.

export async function exportMapFull() {
    toastr.info(t('toast_bundling'));
    try {
        const maps = JSON.parse(JSON.stringify(mapState.maps));
        for (const map of maps) {
            for (const b of (map.blocks || [])) {
                for (const l of (b.locations || [])) {
                    for (const s of (l.sublocs || [])) {
                        if (s.image && String(s.image).startsWith('idb:')) {
                            const data = await idbGet(String(s.image).slice(4));
                            s.image = data || null;   // embed the data URL, or drop if missing
                            delete s.imageKey;
                        }
                        const inline = async obj => { if (!obj) return; for (const k of Object.keys(obj)) { const r = obj[k]; if (String(r).startsWith('idb:')) { const d = await idbGet(String(r).slice(4)); if (d) obj[k] = d; else delete obj[k]; } } };
                        await inline(s.timeImages);
                        await inline(s.seasonImages);
                        if (s.seasonTimes) for (const k of Object.keys(s.seasonTimes)) await inline(s.seasonTimes[k]);
                    }
                }
            }
        }
        downloadJson(maps, 'rpg_map_profile_full.json');
        toastr.success(t('toast_exported'));
    } catch (e) { console.error('Full export error:', e); toastr.error(t('toast_export_fail')); }
}


export function importMap() {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.json';
    fileInput.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            (async () => {
                try {
                    const importedMaps = JSON.parse(event.target.result);
                    if (!Array.isArray(importedMaps)) { toastr.error(t('toast_import_bad')); return; }

                    const SAFE_IMG_RE = /^(?:data:image\/(?:png|jpeg|jpg|webp|gif|avif)(?:;|,)|https?:\/\/|idb:)/i;
                    const SAFE_VAR_RE = /^(?:data:image\/(?:png|jpeg|jpg|webp|gif|avif)(?:;|,)|https?:\/\/)/i;
                    const stripProto = (obj) => {
                        if (!obj || typeof obj !== 'object') return;
                        if (Array.isArray(obj)) { obj.forEach(stripProto); return; }
                        for (const k of ['__proto__', 'constructor', 'prototype']) {
                            if (Object.prototype.hasOwnProperty.call(obj, k)) delete obj[k];
                        }
                        for (const k of Object.keys(obj)) stripProto(obj[k]);
                    };
                    stripProto(importedMaps);

                    // If a file carries inlined images (data URLs), move them back
                    // into IndexedDB so the running map state stays lightweight.
                    for (const map of importedMaps) {
                        if (!map || typeof map !== 'object') continue;
                        for (const b of (Array.isArray(map.blocks) ? map.blocks : [])) {
                            if (!b || typeof b !== 'object') continue;
                            for (const l of (Array.isArray(b.locations) ? b.locations : [])) {
                                if (!l || typeof l !== 'object') continue;
                                for (const s of (Array.isArray(l.sublocs) ? l.sublocs : [])) {
                                    if (!s || typeof s !== 'object') continue;
                                    normalizeSubloc(s);
                                    if (s.image && !SAFE_IMG_RE.test(String(s.image))) { delete s.image; delete s.imageKey; }
                                    if (s.image && String(s.image).startsWith('data:')) {
                                        const key = 'img_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
                                        await idbSet(key, s.image);
                                        s.image = 'idb:' + key;
                                        s.imageKey = key;
                                    }
                                    const toIdb = async (obj, allowed) => {
                                        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
                                        for (const k of Object.keys(obj)) {
                                            const r = obj[k];
                                            if (!allowed.includes(k) || typeof r !== 'string' || !SAFE_VAR_RE.test(r)) { delete obj[k]; continue; }
                                            if (r.startsWith('data:')) { const key = 'tod_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8); await idbSet(key, r); obj[k] = 'idb:' + key; }
                                        }
                                        return true;
                                    };
                                    if (s.seasonImages && !(await toIdb(s.seasonImages, SEASONS))) delete s.seasonImages;
                                    if (s.seasonTimes && typeof s.seasonTimes === 'object' && !Array.isArray(s.seasonTimes)) { for (const k of Object.keys(s.seasonTimes)) { if (!SEASONS.includes(k) || !(await toIdb(s.seasonTimes[k], TOD_PARTS))) delete s.seasonTimes[k]; } } else delete s.seasonTimes;
                                    if (s.timeImages && typeof s.timeImages === 'object') for (const p of Object.keys(s.timeImages)) {
                                        const r = s.timeImages[p];
                                        if (!TOD_PARTS.includes(p) || typeof r !== 'string' || !SAFE_VAR_RE.test(r)) { delete s.timeImages[p]; continue; }
                                        if (r.startsWith('data:')) { const key = 'tod_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8); await idbSet(key, r); s.timeImages[p] = 'idb:' + key; }
                                    }
                                }
                            }
                        }
                    }

                    mapState.maps = importedMaps;
                    // an imported map is a built map: nothing may build over it on the next load
                    if (importedMaps.some(m => m && Array.isArray(m.blocks) && m.blocks.length)) mapState.mapGenerated = true;
                    mapState.activeMapIndex = 0;
                    mapState.activeBlockIndex = 0;
                    saveMapState();
                    renderMapTree();
                    toastr.success(t('toast_imported'));
                } catch (err) { console.error('Import error:', err); toastr.error(t('toast_import_err')); }
            })();
        };
        reader.readAsText(file);
    };
    fileInput.click();
}

// === MAP UI RENDER ===

export function renderMapUI() {
    const context = getContext();
    const inChat = !!context.chatId; // hide the floating button on the ST welcome screen

    let container = $('#rpg-buttons-container');
    if (container.length === 0) {
        container = $('<div id="rpg-buttons-container" style="position:fixed; bottom:20px; right:20px; display:flex; gap:15px; z-index:3000;"></div>');
        $('body').append(container);
    }

    let btn = $('#rpg-map-btn');
    if (btn.length === 0) {
        btn = $(`<div class="rpg-floating-btn" id="rpg-map-btn" title="${t('modal_title')}" style="position:static; width:50px; height:50px; margin:0; display:flex;"><i class="fa-solid fa-map-location-dot"></i></div>`);
        container.prepend(btn);
    }
    btn.attr('title', t('modal_title'));

    // Clean up any old standalone ghosts
    $('#rpg-map-btn-standalone').remove();

    // Icon only appears inside a character chat, never on the home screen
    if (!settings.enabled || !inChat) {
        btn.hide();
        $('#rpg-map-modal').removeClass('visible');
        return;
    }
    btn.show();

    let modal = $('#rpg-map-modal');
    if (modal.length === 0) {
        $('body').append(`
            <div class="rpg-modal" id="rpg-map-modal">
                <div class="rpg-modal-header" id="rpg-map-drag">
                    <span><i class="fa-solid fa-map-location-dot"></i> ${t('modal_title')}</span>
                    <div style="display:flex; align-items:center;">
                        <span id="rpg-amb-brief" data-nodrag title="${t('amb_brief')}" style="display:none;cursor:pointer;font-size:13px;margin-right:4px;user-select:none;vertical-align:middle;">✎</span>
                        <span id="rpg-amb-badge" data-nodrag title="" style="display:none;cursor:pointer;font-size:16px;margin-right:6px;user-select:none;vertical-align:middle;"></span>
                        <select id="rpg-amb-pick" title="${t('amb_pick')}" style="display:none;font-size:11px;padding:1px 4px;margin-right:6px;vertical-align:middle;border-radius:6px;"></select>
                        <span id="rpg-mus-badge" data-nodrag title="" style="display:none;cursor:pointer;font-size:16px;margin-right:4px;user-select:none;vertical-align:middle;"></span>
                        <select id="rpg-mus-mood" title="${t('mus_mood')}" style="display:none;font-size:11px;padding:1px 4px;margin-right:4px;vertical-align:middle;border-radius:6px;"></select>
                        <span id="rpg-mus-reroll" data-nodrag title="${t('mus_reroll')}" style="display:none;cursor:pointer;font-size:14px;margin-right:4px;user-select:none;vertical-align:middle;">🎲</span>
                        <span id="rpg-mus-brief" data-nodrag title="${t('mus_brief')}" style="display:none;cursor:pointer;font-size:14px;margin-right:4px;user-select:none;vertical-align:middle;">✎</span>
                        <span id="rpg-mus-compose" data-nodrag title="${t('mus_compose')}" style="display:none;cursor:pointer;font-size:14px;margin-right:4px;user-select:none;vertical-align:middle;">🎼</span>
                        <span id="rpg-mus-save" data-nodrag title="${t('mus_save')}" style="display:none;cursor:pointer;font-size:14px;margin-right:8px;user-select:none;vertical-align:middle;">⭐</span>
                        <span id="rpg-mus-del" data-nodrag title="${t('mus_del')}" style="display:none;cursor:pointer;font-size:13px;margin-right:8px;user-select:none;vertical-align:middle;">🗑</span>
                        <button id="rpg-where-btn" type="button" data-nodrag title="${t('where_title')}">👥</button>
                        <button id="rpg-map-edit-toggle">${t('btn_editor')}</button>
                        <i class="fa-solid fa-xmark rpg-modal-close"></i>
                    </div>
                </div>
                <div class="rpg-map-pane-sw" role="tablist">
                    <button type="button" role="tab" data-pane="tree" class="on" aria-selected="true"><i class="fa-solid fa-list-ul"></i> ${t('pane_tree')}</button>
                    <button type="button" role="tab" data-pane="info" aria-selected="false"><i class="fa-solid fa-door-open"></i> ${t('pane_info')}</button>
                </div>
                <div class="rpg-map-body pane-tree">
                    <div class="rpg-map-left-panel">
                        <div id="rpg-map-tabs-holder"></div>
                        <div class="rpg-map-tree" id="rpg-map-tree-container"></div>
                    </div>
                    <div class="rpg-map-info-panel">
                        <div class="rpg-info-scroll" id="rpg-map-info-content">
                            <div class="rpg-quest-empty">${t('info_select_room')}</div>
                        </div>
                    </div>
                </div>
            </div>
        `);
        modal = $('#rpg-map-modal');
        makeModalDraggable(document.getElementById('rpg-map-modal'), document.getElementById('rpg-map-drag'));
    }

    btn.off('click').on('click', () => {
        renderMapTree();
        modal.toggleClass('visible');
    });
    $(document).off('click.rpgWhere').on('click.rpgWhere', '#rpg-where-btn', () => { renderWhereView(false); mapPane('info'); });
    $(document).off('click.rpgPane').on('click.rpgPane', '#rpg-map-modal .rpg-map-pane-sw button', function () { mapPane(this.dataset.pane); });
    // Delegated + namespaced, and scoped to OUR modal only: the previous blanket
    // $('.rpg-modal-close').off('click') stripped the Tavern engine's close
    // handlers from ITS modals too (they only kept working by luck).
    $(document).off('click.rpgMapClose').on('click.rpgMapClose', '#rpg-map-modal .rpg-modal-close', function () { $(this).closest('.rpg-modal').removeClass('visible'); });
}

// On a narrow screen the list of places and the room sheet take turns in one column;
// the switch only shows there (CSS), on a wide screen both stay side by side.

export function mapPane(which) {
    const pane = which === 'info' ? 'info' : 'tree';
    $('#rpg-map-modal .rpg-map-body').removeClass('pane-tree pane-info').addClass('pane-' + pane);
    $('#rpg-map-modal .rpg-map-pane-sw button').each(function () {
        const on = this.dataset.pane === pane;
        this.classList.toggle('on', on);
        this.setAttribute('aria-selected', on ? 'true' : 'false');
    });
}


export function makeModalDraggable(elmnt, handle) {
    if (!handle) return;
    handle.onmousedown = (e) => {
        if (e.target.closest('select, button, input, textarea, option, label, [data-nodrag]')) return;
        if (e.target.closest('.rpg-modal-close') || e.target.closest('#rpg-map-edit-toggle')) return;
        e.preventDefault();

        /* The canonical approach: remember how far the pointer is from the window's
           corner and keep that distance for the whole drag. Nothing is written to
           transform, which is what the opening animation and any scaling use — those
           overwrote each other and the window drifted the wrong way.

           Layout is measured once here and never during the drag; the writes are
           batched into a single animation frame. */
        const rect = elmnt.getBoundingClientRect();
        const shiftX = e.clientX - rect.left;
        const shiftY = e.clientY - rect.top;

        let x = rect.left, y = rect.top, queued = false;

        const paint = () => {
            queued = false;
            elmnt.style.left = x + 'px';
            elmnt.style.top = y + 'px';
        };

        elmnt.style.left = rect.left + 'px';
        elmnt.style.top = rect.top + 'px';

        const onMove = (ev) => {
            ev.preventDefault();
            x = ev.clientX - shiftX;
            y = ev.clientY - shiftY;
            if (!queued) { queued = true; requestAnimationFrame(paint); }
        };

        const onUp = () => {
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
            paint();
        };

        document.addEventListener('mousemove', onMove, { passive: false });
        document.addEventListener('mouseup', onUp);
    };
}

// === SETTINGS MENU ===
/* ============================================================
   WHO IS WHERE — and listening at the door
   ------------------------------------------------------------
   A note per chat of where everyone is. Three sources, in this order:
     1. you      — a place you chose by hand is pinned: nothing overwrites it
     2. the map  — going together keeps companions with you; going alone
                   leaves them in the room you walked out of
     3. a model  — "Where is everyone?" reads the latest messages and moves
                   only those the text clearly places; silence changes nothing
   Someone in the same building can be overheard at the door; someone far
   away sends a letter from an informant. Whoever is with you cannot be
   eavesdropped on — they are standing next to you.
   ============================================================ */

export function moveTreeItem(src, dst) {
    if (!src || !dst) return;
    const blocks = getActiveBlocks();
    if (!blocks) return;

    if (src.type === 'block') {
        if (dst.type !== 'block') return;
        arrayMove(blocks, src.bidx, dst.bidx);
    }
    else if (src.type === 'loc') {
        const from = blocks[src.bidx] && blocks[src.bidx].locations;
        if (!from) return;
        if (dst.type === 'loc' && src.bidx === dst.bidx) {
            arrayMove(from, src.lidx, dst.lidx);                 // reorder inside the region
        } else {
            // into another region: onto one of its localities, or onto the region itself
            const tb = (dst.type === 'loc' || dst.type === 'sub') ? dst.bidx : (dst.type === 'block' ? dst.bidx : undefined);
            if (tb === undefined || !blocks[tb]) return;
            if (!Array.isArray(blocks[tb].locations)) blocks[tb].locations = [];
            const [item] = from.splice(src.lidx, 1);
            if (!item) return;
            const at = (dst.type === 'loc' && typeof dst.lidx === 'number') ? dst.lidx : blocks[tb].locations.length;
            blocks[tb].locations.splice(Math.max(0, Math.min(at, blocks[tb].locations.length)), 0, item);
        }
    }
    else if (src.type === 'sub') {
        const fromLoc = blocks[src.bidx] && blocks[src.bidx].locations && blocks[src.bidx].locations[src.lidx];
        if (!fromLoc || !Array.isArray(fromLoc.sublocs)) return;
        if (dst.type === 'sub' && src.bidx === dst.bidx && src.lidx === dst.lidx) {
            arrayMove(fromLoc.sublocs, src.sidx, dst.sidx);      // reorder inside the locality
        } else {
            // into another locality: onto one of its sublocations, or onto the locality itself
            const tb = dst.bidx, tl = dst.lidx;
            if (tb === undefined || tl === undefined) return;
            const toLoc = blocks[tb] && blocks[tb].locations && blocks[tb].locations[tl];
            if (!toLoc) return;
            if (!Array.isArray(toLoc.sublocs)) toLoc.sublocs = [];
            const [item] = fromLoc.sublocs.splice(src.sidx, 1);
            if (!item) return;
            const at = (dst.type === 'sub' && typeof dst.sidx === 'number') ? dst.sidx : toLoc.sublocs.length;
            toLoc.sublocs.splice(Math.max(0, Math.min(at, toLoc.sublocs.length)), 0, item);
        }
    }
    saveMapState();
    renderMapTree();
    updateContextInjection();
}

// Which rows a dragged row is allowed to land on.

export function dndAccepts(srcType, dstType) {
    if (srcType === 'block') return dstType === 'block';
    if (srcType === 'loc') return dstType === 'loc' || dstType === 'block';
    if (srcType === 'sub') return dstType === 'sub' || dstType === 'loc';
    return false;
}

export function metaFromEl(el) {
    const num = (v) => (v === undefined || v === '') ? undefined : parseInt(v);
    return { type: el.dataset.dtype, bidx: num(el.dataset.bidx), lidx: num(el.dataset.lidx), sidx: num(el.dataset.sidx) };
}


export const MAP_BUILD = 'map-1.1.0-nodnd-highlight';
console.log('[RPG Map] build:', MAP_BUILD, '— drag highlight removed');
setTimeout(() => { try { showRoute(); } catch (e) { } }, 1200);

export let dragSrc = null;
/* SillyTavern lights up the whole page while something is dragged over it (it waits for a file:
   body.dragover — brighter, pulsing, a dashed frame) and turns it off on its own drop. A room
   dropped in the map was taken by the map (stopPropagation), so SillyTavern never saw the drop
   and the page stayed lit until a reload. That was the "glare". The map's own drags now never
   reach that handler, and when one ends, the light is put out. */

export const ST_DROP_GLOW = 'body, #form_sheld, #select_chat_popup, .popup';

export function clearStDragGlow() {
    try { document.querySelectorAll(ST_DROP_GLOW).forEach(el => el.classList.remove('dragover')); } catch (e) { /* nothing lit */ }
}

export let mapDragWas = false;          // a drag that began in the map tree, until it is over
// Strip every drag style from every row — idempotent, safe to call anytime.

export function clearAllDnD() {
    // Classes, not inline styles, and queried across the whole document. The old
    // version wrote style.outline on rows inside one container: if the tree was
    // re-rendered mid-drag, or the drag ended over something else, the element
    // carrying the outline was no longer the element being cleaned, and the dashed
    // frame stayed on screen until a reload.
    document.querySelectorAll('.rpg-dnd-over, .rpg-dnd-src').forEach(el => {
        el.classList.remove('rpg-dnd-over', 'rpg-dnd-src');
        el.style.outline = '';          // wipe anything an older build left behind
        el.style.outlineOffset = '';
        el.style.opacity = '';
    });
}

export function onRowDragStart(e) {
    clearAllDnD();                 // clear any leftovers from a previous stuck drag
    dragSrc = metaFromEl(this);
    mapDragWas = true;
    // No visual marking at all. Whatever the outline was doing to the panel's
    // compositing, it left the whole interface brighter and it stayed that way.
    // The browser's own drag image and cursor are cue enough.
    try {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', dragSrc.type || 'row');
    } catch (_) {}
}

export function onRowDragOver(e) {
    if (!dragSrc || !dndAccepts(dragSrc.type, this.dataset.dtype)) return;
    // preventDefault is what makes this row a legal drop target — without it the
    // drop event never fires. It stays; only the highlighting is gone.
    e.preventDefault();
    try { e.dataTransfer.dropEffect = 'move'; } catch (_) {}
}

export function onRowDragLeave() { }

export function onRowDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    clearAllDnD();                 // fires reliably on a valid drop, even when no re-render follows
    clearStDragGlow();
    moveTreeItem(dragSrc, metaFromEl(this));
    dragSrc = null;
}

export function onRowDragEnd() {
    dragSrc = null;
    clearAllDnD();                 // covers cancelled drags (no drop)
    clearStDragGlow(); mapDragWas = false;
}
// Bind native DnD directly to freshly-rendered rows (called at end of renderMapTree).
/* Five listeners per row meant six hundred of them on a large map, rebuilt from
   scratch after every redraw. Drag events bubble, so five on the container do the
   same job: the row is found from the event instead of being remembered.
   The handlers are unchanged — they are simply called with the row as `this`. */

export let dndBound = false;

export function attachTreeDnD() {
    clearAllDnD();                 // new rows start clean
    if (dndBound) return;          // the container survives redraws; the rows do not
    const box = document.getElementById('rpg-map-tree-container');
    if (!box) return;
    dndBound = true;

    const rowOf = (e) => {
        const el = e.target && e.target.closest ? e.target.closest('[draggable="true"]') : null;
        return (el && box.contains(el)) ? el : null;
    };
    const relay = (fn) => (e) => {
        const row = rowOf(e);
        if (!row) return;
        fn.call(row, e);           // `this` is the row, exactly as before
    };

    box.addEventListener('dragstart', relay(onRowDragStart));
    // the map's own drag is not a file for SillyTavern: it does not light the page up
    box.addEventListener('dragover', e => { if (dragSrc) e.stopPropagation(); }, false);
    box.addEventListener('dragleave', e => { if (dragSrc) e.stopPropagation(); }, false);
    box.addEventListener('dragover', relay(onRowDragOver));
    box.addEventListener('dragleave', relay(onRowDragLeave));
    box.addEventListener('drop', relay(onRowDrop));
    box.addEventListener('dragend', relay(onRowDragEnd));
}
// Global safety net: if the browser drops/ends a drag anywhere, wipe stray styles.
document.addEventListener('drop', () => { const ours = mapDragWas; dragSrc = null; clearAllDnD(); if (ours) { clearStDragGlow(); mapDragWas = false; } });
document.addEventListener('dragend', () => { const ours = mapDragWas; dragSrc = null; clearAllDnD(); if (ours) { clearStDragGlow(); mapDragWas = false; } });
// Some browsers never fire dragend when the source node is replaced by a re-render.
// A pointer coming back down with nothing being dragged means the drag is long over.
// (no file can be in the air while a button goes down: a glow left on the page is stale)
document.addEventListener('mousedown', () => { if (!dragSrc) { clearAllDnD(); clearStDragGlow(); } });
// Two more nets. A drag that ends over another window never fires dragend in some
// browsers, and a tree redrawn mid-drag leaves the marks on nodes that no longer
// exist — but the CSS classes are all we look for, wherever they ended up.
document.addEventListener('dragover', (e) => { if (!dragSrc) clearAllDnD(); }, true);
window.addEventListener('blur', () => { const ours = mapDragWas; dragSrc = null; clearAllDnD(); if (ours) { clearStDragGlow(); mapDragWas = false; } });


export let pickOpen = null;      // { sel, pop, onDoc, onKey, onScroll }

export function pickClose(focusBack = true) {
    const o = pickOpen; if (!o) return;
    pickOpen = null;
    document.removeEventListener('pointerdown', o.onDoc, true);
    document.removeEventListener('keydown', o.onKey, true);
    window.removeEventListener('resize', o.onScroll, true);
    document.removeEventListener('scroll', o.onScroll, true);
    o.pop.classList.add('closing');
    setTimeout(() => o.pop.remove(), 140);
    if (focusBack && o.sel.isConnected) { try { o.sel.focus({ preventScroll: true }); } catch (e) { /* gone */ } }
}

export function pickOpenFor(sel) {
    pickClose(false);
    if (!sel || sel.disabled || !sel.isConnected) return;
    const pop = document.createElement('div');
    pop.className = 'rpg-pick';
    pop.setAttribute('role', 'listbox');
    if (sel.getAttribute('aria-label')) pop.setAttribute('aria-label', sel.getAttribute('aria-label'));
    const items = [];
    const addOpt = (opt, inGroup) => {
        const b = document.createElement('div');
        b.className = 'rpg-pick-opt' + (inGroup ? ' in' : '') + (opt.selected ? ' sel' : '') + (opt.disabled ? ' off' : '');
        b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', opt.selected ? 'true' : 'false');
        b.textContent = opt.textContent;                       // text only: names come from the story
        b.dataset.i = String(opt.index);
        pop.appendChild(b);
        if (!opt.disabled) items.push(b);
    };
    [...sel.children].forEach(ch => {
        if (ch.tagName === 'OPTGROUP') {
            const h = document.createElement('div');
            h.className = 'rpg-pick-group';
            h.textContent = ch.label || '';
            pop.appendChild(h);
            [...ch.children].forEach(o => addOpt(o, true));
        } else if (ch.tagName === 'OPTION') addOpt(ch, false);
    });
    if (!items.length) return;
    document.body.appendChild(pop);
    const place = () => {
        const r = sel.getBoundingClientRect();
        const vh = window.innerHeight, vw = window.innerWidth;
        const w = Math.min(Math.max(r.width, 220), 360, vw - 16);
        pop.style.width = w + 'px';
        pop.style.left = Math.max(8, Math.min(r.left, vw - w - 8)) + 'px';
        const below = vh - r.bottom - 8, above = r.top - 8;
        const up = below < 220 && above > below;
        const room = Math.max(120, Math.min(340, up ? above : below));
        pop.style.maxHeight = room + 'px';
        pop.classList.toggle('up', up);
        pop.style.top = up ? '' : (r.bottom + 4) + 'px';
        pop.style.bottom = up ? (vh - r.top + 4) + 'px' : '';
    };
    place();
    let cur = Math.max(0, items.findIndex(b => b.classList.contains('sel')));
    const mark = i => { items.forEach(b => b.classList.remove('hot')); cur = Math.max(0, Math.min(items.length - 1, i)); items[cur].classList.add('hot'); items[cur].scrollIntoView({ block: 'nearest' }); };
    mark(cur);
    const choose = b => {
        const i = Number(b.dataset.i);
        pickClose();
        if (!Number.isFinite(i) || !sel.isConnected) return;
        if (sel.selectedIndex !== i) { sel.selectedIndex = i; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    };
    pop.addEventListener('pointerdown', e => e.preventDefault());   // the select keeps the focus
    pop.addEventListener('click', e => { const b = e.target.closest('.rpg-pick-opt'); if (b && !b.classList.contains('off')) choose(b); });
    pop.addEventListener('pointermove', e => { const b = e.target.closest('.rpg-pick-opt'); const i = items.indexOf(b); if (i >= 0 && i !== cur) mark(i); });
    const onDoc = e => { if (!pop.contains(e.target) && e.target !== sel) pickClose(false); };
    const onKey = e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pickClose(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); mark(cur + 1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); mark(cur - 1); }
        else if (e.key === 'Home') { e.preventDefault(); e.stopPropagation(); mark(0); }
        else if (e.key === 'End') { e.preventDefault(); e.stopPropagation(); mark(items.length - 1); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); choose(items[cur]); }
        else if (e.key === 'Tab') pickClose(false);
    };
    const onScroll = e => { if (e && e.target && pop.contains(e.target)) return; pickClose(false); };
    document.addEventListener('pointerdown', onDoc, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onScroll, true);
    document.addEventListener('scroll', onScroll, true);
    pickOpen = { sel, pop, onDoc, onKey, onScroll };
}

export function installMapPicks() {
    if (installMapPicks.done) return;
    installMapPicks.done = true;
    document.addEventListener('pointerdown', e => {
        if (e.pointerType === 'touch' || e.button !== 0) return;
        const sel = e.target && e.target.closest ? e.target.closest('#rpg-map-modal select:not([multiple]):not([size])') : null;
        if (!sel || sel.disabled) return;
        e.preventDefault();                                     // no system list
        if (pickOpen && pickOpen.sel === sel) { pickClose(); return; }
        try { sel.focus({ preventScroll: true }); } catch (err) { /* fine */ }
        pickOpenFor(sel);
    }, true);
    // a mouse click on the select itself must not open the system list after our own
    document.addEventListener('mousedown', e => {
        if (e.button !== 0) return;
        const sel = e.target && e.target.closest ? e.target.closest('#rpg-map-modal select:not([multiple]):not([size])') : null;
        if (sel && !(e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents)) e.preventDefault();
    }, true);
}
