import { getContext } from '../../../../extensions.js';
import { escapeHtml, syncStems } from '../core/utils.js';
import { getActiveBlocks, mapState, ownsChat, saveMapState, settings } from '../core/state.js';
import { t } from '../locales/i18n.js';
import { syncBgLife } from './backdrop.js';
import { onSceneForWhere } from './world.js';
import { setCurrentHere, updateContextInjection } from './travel.js';

export function syncSameWord(a, b) {
    const shorter = Math.min(a.length, b.length);
    const need = Math.max(3, Math.min(5, shorter - 1));
    let i = 0;
    while (i < shorter && a[i] === b[i]) i++;
    return i >= need;
}

export function syncOverlap(roomWords, sceneWords) {
    if (!roomWords.length) return 0;
    let hit = 0;
    for (const w of roomWords) if (sceneWords.some(sw => syncSameWord(w, sw))) hit++;
    return hit / roomWords.length;
}

// Best room on the active map for a location line, or null when nothing is a
// convincing match — a wrong jump that swaps the background is worse than none.

export function matchSceneLocation(locationText) {
    const loc = String(locationText || '').trim();
    if (!loc) return null;
    const sceneSet = syncStems(loc);
    if (!sceneSet.length) return null;
    const flat = loc.toLowerCase().replace(/ё/g, 'е');
    let best = null, second = 0;
    getActiveBlocks().forEach((b, bi) => (b.locations || []).forEach(l => (l.sublocs || []).forEach(sub => {
        if (!sub || !sub.name) return;
        const name = sub.name.toLowerCase().replace(/ё/g, 'е');
        const words = syncStems(sub.name);
        let score = flat.includes(name) ? 1 : syncOverlap(words, sceneSet);
        if (score < 0.6) return;
        // the more specific name wins: "Service corridor" over a plain "Corridor"
        score += 0.1 * words.filter(w => sceneSet.some(sw => syncSameWord(w, sw))).length;
        // the wider place breaks ties: two "Corridor"s in two different houses
        score += 0.25 * Math.max(syncOverlap(syncStems(l.name), sceneSet), syncOverlap(syncStems(b.name), sceneSet));
        if (!best || score > best.score) { second = best ? best.score : second; best = { sub, blockIndex: bi, score }; }
        else if (score > second) second = score;
    })));
    if (!best || best.score - second < 0.05) return null;   // a tie is a guess
    return best;
}

// Does any room on the active map come close to this location line? matchSceneLocation
// returns null on a tie too — a tie means the place IS on the map, just ambiguous, and
// must never be offered as a new room.

export function sceneLocationNearAny(locationText) {
    const sceneSet = syncStems(locationText);
    if (!sceneSet.length) return true;                  // nothing to read: do not offer anything
    const flat = String(locationText).toLowerCase().replace(/ё/g, 'е');
    return getActiveBlocks().some(b => (b.locations || []).some(l => (l.sublocs || []).some(sub => {
        if (!sub || !sub.name) return false;
        const name = sub.name.toLowerCase().replace(/ё/g, 'е');
        return flat.includes(name) || syncOverlap(syncStems(sub.name), sceneSet) >= 0.6;
    })));
}


export function hideSceneSync() { $('#rpg-scene-sync').remove(); }

// where the Scene Card says the story is, when that is not the map's current room

export function sceneAway() {
    try {
        if (!settings.enabled || settings.sceneSync === 'off' || mapState.isSolo) return null;
        const sc = window.RPG && window.RPG.scene;
        const d = sc && sc.available && typeof sc.get === 'function' ? sc.get() : null;
        const loc = d && String(d.location || '').trim();
        if (!loc) return null;
        const m = matchSceneLocation(loc);
        if (m) return m.sub === mapState.activeSubloc ? null : { kind: 'room', name: m.sub.name };
        if (sceneLocationNearAny(loc)) return null;      // on the map, only ambiguous: the map's own room stands
        return { kind: 'off', loc: loc.slice(0, 120) };
    } catch (e) { return null; }
}

/* The Scene Card names a place the map does not have ("Inside a carriage on the road to
   Yorkshire"). The same note offers to add it as a room: the name is the card's line (edit
   it shorter), "Where" lists the buildings of this map — the one you stand in first — or a
   new building in any region. Adding moves the map there the way "Go there" does: no journey,
   the story is already there. Code only, no model call. */

export function showSceneAdd(locationText) {
    hideSceneSync();
    const blocks = getActiveBlocks();
    if (!blocks.length) return;                         // no map built yet: nothing to add into
    // the building you stand in now
    let curB = -1, curL = -1;
    const cur = mapState.activeSubloc;
    if (cur) blocks.forEach((b, bi) => (b.locations || []).forEach((l, li) => {
        if (curB < 0 && (l.sublocs || []).some(sb => sb === cur || (sb && sb.name === cur.name && bi === mapState.activeBlockIndex))) { curB = bi; curL = li; }
    }));
    const opts = [];
    blocks.forEach((b, bi) => (b.locations || []).forEach((l, li) => {
        const label = `${b.name || '—'} · ${l.name || '—'}`;
        opts.push({ v: `${bi}:${li}`, label, first: bi === curB && li === curL });
    }));
    opts.sort((a, b) => (b.first ? 1 : 0) - (a.first ? 1 : 0));
    blocks.forEach((b, bi) => opts.push({ v: `${bi}:new`, label: t('sync_new_building', { block: b.name || '—' }) }));
    const name0 = String(locationText).slice(0, 80);
    $('body').append(`
        <div id="rpg-scene-sync" class="rpg-sync-add">
            <span class="rpg-sync-x" title="${escapeHtml(t('sync_new_later'))}">×</span>
            <div class="rpg-sync-label"><i class="fa-solid fa-map-location-dot"></i> ${escapeHtml(t('sync_new_label'))}</div>
            <div class="rpg-sync-loc">${escapeHtml(locationText)}</div>
            <label class="rpg-sync-field"><span>${escapeHtml(t('sync_new_name'))}</span>
                <input type="text" class="rpg-sync-name" maxlength="80" value="${escapeHtml(name0)}"></label>
            <label class="rpg-sync-field"><span>${escapeHtml(t('sync_new_where'))}</span>
                <select class="rpg-sync-where">${opts.map(o => `<option value="${o.v}">${escapeHtml(o.label)}</option>`).join('')}</select></label>
            <label class="rpg-sync-field rpg-sync-bfield" style="display:none"><span>${escapeHtml(t('sync_new_bname'))}</span>
                <input type="text" class="rpg-sync-bname" maxlength="80"></label>
            <button class="rpg-sync-go"><i class="fa-solid fa-plus"></i> ${escapeHtml(t('sync_new_add'))}</button>
            <button class="rpg-sync-later">${escapeHtml(t('sync_new_later'))}</button>
        </div>`);
    const box = $('#rpg-scene-sync');
    const myChat = getContext().chatId;
    const later = () => { mapState.syncDismissed = locationText; saveMapState(); hideSceneSync(); };
    box.find('.rpg-sync-x, .rpg-sync-later').on('click', later);
    const where = box.find('.rpg-sync-where');
    const bfield = box.find('.rpg-sync-bfield');
    where.on('change', () => {
        const isNew = /:new$/.test(String(where.val()));
        bfield.toggle(isNew);
        if (isNew) box.find('.rpg-sync-bname').trigger('focus');
    });
    box.find('.rpg-sync-name, .rpg-sync-bname').on('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); box.find('.rpg-sync-go').trigger('click'); } else if (e.key === 'Escape') later(); });
    box.find('.rpg-sync-go').on('click', () => {
        if (!ownsChat(myChat)) { hideSceneSync(); return; }
        const nameInput = box.find('.rpg-sync-name');
        const name = String(nameInput.val() || '').replace(/\s+/g, ' ').trim();
        if (!name) { nameInput.trigger('focus'); return; }
        const bl = getActiveBlocks();
        const [biS, liS] = String(where.val() || '').split(':');
        const bi = Number(biS);
        if (!bl[bi]) { hideSceneSync(); return; }
        if (!Array.isArray(bl[bi].locations)) bl[bi].locations = [];
        let loc;
        if (liS === 'new') {
            const bname = String(box.find('.rpg-sync-bname').val() || '').replace(/\s+/g, ' ').trim() || name;
            loc = { name: bname, sublocs: [] };
            bl[bi].locations.push(loc);
        } else {
            loc = bl[bi].locations[Number(liS)];
            if (!loc) { hideSceneSync(); return; }
            if (!Array.isArray(loc.sublocs)) loc.sublocs = [];
        }
        // the same name in that building already: go there instead of making a twin
        let sub = loc.sublocs.find(x => x && String(x.name).trim().toLowerCase() === name.toLowerCase());
        if (!sub) { sub = { name, desc: '', locked: false, lockAttempts: 0 }; loc.sublocs.push(sub); }
        mapState.syncDismissed = '';
        hideSceneSync();
        setCurrentHere(sub, bi);                         // saves the map and redraws the tree
        toastr.success(t('sync_new_done', { room: sub.name }));
    });
}


export function showSceneSync(match, locationText) {
    hideSceneSync();
    $('body').append(`
        <div id="rpg-scene-sync">
            <span class="rpg-sync-x" title="${escapeHtml(t('enc_skip'))}">×</span>
            <div class="rpg-sync-label"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(t('sync_label'))}</div>
            <div class="rpg-sync-loc">${escapeHtml(locationText)}</div>
            <button class="rpg-sync-go"><i class="fa-solid fa-shoe-prints"></i> ${escapeHtml(t('sync_go'))}: ${escapeHtml(match.sub.name)}</button>
        </div>`);
    const box = $('#rpg-scene-sync');
    box.find('.rpg-sync-x').on('click', () => {
        mapState.syncDismissed = locationText;   // don't ask again about the same place
        saveMapState();
        hideSceneSync();
    });
    box.find('.rpg-sync-go').on('click', () => { hideSceneSync(); setCurrentHere(match.sub, match.blockIndex); });
}


export function onSceneUpdated(ev) {
    try {
        if (!settings.enabled || settings.sceneSync === 'off') return;
        if (mapState.isSolo) { hideSceneSync(); return; }
        const loc = String(ev?.detail?.data?.location || '').trim();
        if (!loc) return;
        const match = matchSceneLocation(loc);
        if (!match) {
            // the place is not on the map at all (a tie between two rooms is not "missing")
            if (sceneLocationNearAny(loc) || mapState.syncDismissed === loc) { hideSceneSync(); return; }
            showSceneAdd(loc);
            return;
        }
        if (match.sub === mapState.activeSubloc) { hideSceneSync(); return; }
        if (settings.sceneSync === 'auto') {
            setCurrentHere(match.sub, match.blockIndex);
            toastr.info(t('sync_moved', { room: match.sub.name }));
            return;
        }
        if (mapState.syncDismissed === loc) return;
        showSceneSync(match, loc);
    } catch (e) { console.warn('[RPG Map] scene sync', e); }
}
window.addEventListener('rpg:scene-updated', onSceneUpdated);
// the Map Context follows the card at once, whatever the note does
window.addEventListener('rpg:scene-updated', () => { try { updateContextInjection(); } catch (e) { /* next reply */ } });
window.addEventListener('rpg:scene-updated', onSceneForWhere);
// the time of day changed: the light of the living background follows
window.addEventListener('rpg:scene-updated', () => { setTimeout(() => { try { syncBgLife(); } catch (e) { /* no background */ } }, 0); });
