import { getContext } from '../../../extensions.js';
import { ROOM_DESC_PROMPT_DEFAULT } from './prompts.js';
import { escapeHtml, isJunkText } from './utils.js';
import { genCounts, getActiveBlocks, hooks, mapState, ownsChat, saveMapState, saveSettings, settings, trialSettings, trialsOn } from './state.js';
import { t } from './i18n.js';
import { apiProblem, callAI, callAIShaped, collectLore, describeAiError, routeSummary, showRoute } from './api.js';
import { keepEnd } from './music.js';
import { styleCharAvatar } from './images.js';

export function extractBlocks(result, depth = 0) {
    if (!result || depth > 3) return null;
    if (Array.isArray(result)) return result;
    if (Array.isArray(result.blocks)) return result.blocks;

    // "Blocks", "BLOCKS"
    const key = Object.keys(result).find(k => k.toLowerCase() === 'blocks');
    if (key && Array.isArray(result[key])) return result[key];

    // an object keyed "0", "1", "2" instead of an array
    if (key && result[key] && typeof result[key] === 'object') {
        const vals = Object.values(result[key]);
        if (vals.length && vals.every(v => v && typeof v === 'object')) return vals;
    }

    // { "map": { "blocks": [...] } } — one wrapper, unwrapped
    const values = Object.values(result);
    if (values.length === 1 && values[0] && typeof values[0] === 'object') {
        // A list under some other name is only accepted if it actually looks like a
        // list of blocks. Taking it on the strength of "there was only one key" would
        // have swallowed { "rooms": [...] } and built a map out of the wrong thing.
        if (Array.isArray(values[0])) return looksLikeBlocks(values[0]) ? values[0] : null;
        return extractBlocks(values[0], depth + 1);
    }
    return null;
}


export function looksLikeBlocks(arr) {
    return Array.isArray(arr) && arr.length > 0 && arr.every(b =>
        b && typeof b === 'object' && typeof b.name === 'string' && Array.isArray(b.locations));
}


export async function generateMapFromLore(userDirections = "") {
    if (!settings.enabled) return;
    const context = getContext();
    const myChat = context.chatId;   // the chat this map is being built FOR

    const lore = collectLore();

    if (!context.chat || !Array.isArray(context.chat)) { toastr.error(t('err_no_chat')); return; }
    const problem = apiProblem();
    if (problem) { toastr.error(problem); showRoute(); return; }

    const numMsgs = Math.min(10, context.chat.length);
    const recentChatSlice = context.chat.slice(-numMsgs).filter(m => !m.is_system);
    const recentHistoryText = recentChatSlice.map(m => `${m.name}: ${m.mes}`).join('\n\n');

    toastr.info(t('toast_designing'));

    try {
        const gc = genCounts();
        const sysPrompt = `You are an RPG level designer. Generate a logical, interesting Map structure for this story.
Generate exactly ${gc.blocks} Blocks (regions/areas). Each Block has ${gc.locs} Locations (streets/buildings). Each Location has ${gc.rooms} Sub-locations (rooms).
CRITICAL: Keep descriptions completely empty (e.g. ""). Just generate the names and structure.
${t('ai_lang_names')}
Mark 1 or 2 sub-locations as "locked": true.
Output strictly JSON:
{
  "blocks": [
    {
      "name": "Block Name",
      "locations": [
        {
          "name": "Location Name",
          "sublocs": [
            { "name": "Room Name", "desc": "", "locked": true/false }
          ]
        }
      ]
    }
  ]
}`;

        let userPrompt = `Character Lore:\n${lore.substring(0, 1000)}\n\nRecent Story context:\n${keepEnd(recentHistoryText, 1500)}`;
        if (userDirections) {
            userPrompt += `\n\nCRITICAL USER DIRECTIONS: Generate the map specifically for this requested location/setting: "${userDirections}". Build blocks and rooms related to this place.`;
        }

        const blocks = await callAIShaped(sysPrompt, userPrompt, (raw) => {
            const b = extractBlocks(raw);
            return (b && b.length) ? b : null;
        }, 'map');
        if (!ownsChat(myChat)) return;   // user switched chats while the AI was thinking —
                                         // do NOT write the old chat's map into the new one
        if (!blocks || !blocks.length) throw new Error("No blocks returned");

        mapState.maps[mapState.activeMapIndex].blocks = blocks;
        mapState.mapGenerated = true;
        saveMapState();
        hooks.onRenderMapTree?.();
        toastr.success(t('toast_designed'));
        // (1.12.0) "Add trials when a map is made": one more request, after the map, never inside its prompt
        if (trialsOn() && trialSettings().onCreate) hooks.onPickTrialRooms?.(true)?.catch(() => { });
    } catch (e) {
        console.error("Map Gen Error:", e, '\nroute →', routeSummary());
        toastr.error(`${t('toast_gen_fail')} — ${describeAiError(e)}`);
    }
}

// === GENERATE A ROOM DESCRIPTION ON DEMAND ===
/* A model that has lost the thread sometimes answers with a bare number — a "-1"
   lands in the description or the name and is then faithfully turned into the string
   "-1" and saved. Nothing downstream can tell it from a real answer, so it is caught
   here: a value that is a number, or a string that is nothing but a number, is not a
   description and never was. */

export const ROOM_DESC_STYLES = {
    default: ROOM_DESC_PROMPT_DEFAULT,
    otome: `You are the art director of a romantic visual novel. Describe the room "{ROOM}" inside "{PLACE}" of "{REGION}".
Write a short, vivid description (2-3 sentences): light, colour, texture, scent and small telling details that set the mood for romance and quiet moments. Keep it clean and beautiful — no dirt, grime, decay or squalor unless the place is truly meant to be that way. {LANG}{GUIDANCE}
Output strictly JSON: { "desc": "Room description here." }`,
    cozy: `You are the narrator of a cosy slice-of-life story. Describe the room "{ROOM}" inside "{PLACE}" of "{REGION}".
Write a short, warm description (2-3 sentences): light, textures, everyday objects and small homely details that make the place feel lived in and inviting. Calm, no menace and no grime. {LANG}{GUIDANCE}
Output strictly JSON: { "desc": "Room description here." }`,
    dark: `You are the narrator of a dark, tense story. Describe the room "{ROOM}" inside "{PLACE}" of "{REGION}".
Write a short, ominous description (2-3 sentences): shadow, cold, silence and small wrong details that unsettle. Eerie rather than gory. {LANG}{GUIDANCE}
Output strictly JSON: { "desc": "Room description here." }`,
    fairy: `You are the storyteller of a fairy tale. Describe the room "{ROOM}" inside "{PLACE}" of "{REGION}".
Write a short, enchanting description (2-3 sentences): colour, light and small marvellous details, as in a beloved storybook. Gentle wonder, no grime. {LANG}{GUIDANCE}
Output strictly JSON: { "desc": "Room description here." }`,
    modern: `You are the narrator of a contemporary story set in a modern city. Describe the room "{ROOM}" inside "{PLACE}" of "{REGION}".
Write a short, grounded description (2-3 sentences): real present-day objects, light, sounds and small details of modern life. Natural and believable; no fantasy and no grime unless the place calls for it. {LANG}{GUIDANCE}
Output strictly JSON: { "desc": "Room description here." }`
};

export const ROOM_DESC_STYLE_IDS = ['default', 'otome', 'cozy', 'dark', 'fairy', 'modern'];
// the style for this chat: chosen here, else the character's, else the default

export function descStyleId() {
    if (mapState && ROOM_DESC_STYLE_IDS.includes(mapState.descStyle)) return mapState.descStyle;
    const av = styleCharAvatar();
    const id = av && settings.descStyleChar ? settings.descStyleChar[av] : '';
    return ROOM_DESC_STYLE_IDS.includes(id) ? id : 'default';
}

export function chooseDescStyle(id) {
    if (!ROOM_DESC_STYLE_IDS.includes(id)) return;
    mapState.descStyle = id; saveMapState();
    const av = styleCharAvatar();
    if (av) { if (!settings.descStyleChar || typeof settings.descStyleChar !== 'object') settings.descStyleChar = {}; settings.descStyleChar[av] = id; saveSettings(); }
    try { const ta = document.getElementById('rpg-map-desc-prompt'); if (ta && !String(settings.descPrompt || '').trim()) ta.value = ROOM_DESC_STYLES[id]; } catch (e) { }
    $('.rpg-map-dstyle').val(id);
}

export function descStyleOptions(sel) { return ROOM_DESC_STYLE_IDS.map(id => `<option value="${id}"${id === sel ? ' selected' : ''}>${escapeHtml(t('ds_' + id))}</option>`).join(''); }

export function roomDescPrompt(room, place, region, guidance) {
    const tpl = String(settings.descPrompt || '').trim() ? String(settings.descPrompt) : (ROOM_DESC_STYLES[descStyleId()] || ROOM_DESC_PROMPT_DEFAULT);
    const g = guidance ? `\nFollow this guidance from the player: ${guidance}` : '';
    // your own text without {GUIDANCE} still hears what you typed for this room
    const withG = tpl.includes('{GUIDANCE}') ? tpl : tpl + (g ? g : '');
    return withG.split('{ROOM}').join(room).split('{PLACE}').join(place).split('{REGION}').join(region)
        .split('{LANG}').join(t('ai_lang_text')).split('{GUIDANCE}').join(g);
}

export async function generateRoomDescription(sub, blockName, locName, userPrompt = "") {
    const myChat = getContext().chatId;
    toastr.info(t('toast_describing'));
    try {
        const sysPrompt = roomDescPrompt(sub.name, locName, blockName, userPrompt);

        const ask = userPrompt ? `Describe the room. Guidance: ${userPrompt}` : "Describe the room.";
        const read = (r) => {
            let v = r && r.desc;
            if (v && typeof v === 'object') v = v.text || v.description || '';
            return v;
        };

        let result = await callAI(sysPrompt, ask);
        if (!ownsChat(myChat)) return;   // chat changed during the request
        let d = read(result);

        if (isJunkText(d)) {
            // Same model, same prompt, without the strict-JSON flag: that flag is what
            // some models choke on, and the answer is usually fine the second time.
            console.warn('[RPG Map] description rejected, retrying without strict JSON:', JSON.stringify(result));
            try {
                result = await callAI(sysPrompt, ask, { noStrict: true });
                if (!ownsChat(myChat)) return;
                d = read(result);
            } catch (e2) { console.warn('[RPG Map] retry failed:', e2); }
        }

        if (isJunkText(d)) {
            console.warn('[RPG Map] description rejected twice:', JSON.stringify(result));
            toastr.error(t('toast_desc_junk'));
            return;                       // keep whatever was there; do not overwrite with rubbish
        }
        sub.desc = String(d).trim();
        saveMapState();
        hooks.onSelectSubloc?.(sub, mapState.activeMapIndex, locName, blockName);
        toastr.success(t('toast_desc_done'));
    } catch (e) { console.error(e, '\nroute →', routeSummary()); toastr.error(`${t('toast_desc_fail')} — ${describeAiError(e)}`); }
}

// === ROOM IMAGE ENGINE ===================================================
// Optimization: images NEVER live inside mapState (which is duplicated into
// settings AND into every chat checkpoint). We keep only a tiny string in
// sub.image — either a remote URL, or "idb:<key>" pointing at IndexedDB where
// the actual bytes are stored once. So saving stays lightweight.

// Only one night used to exist and it always brought candles with it, which suits a
// 19th-century parlour and nothing else. The candles now live in their own entry, and
// the plain nights are free of them.

export async function generateBlockStructureWithAI(blockName) {
    const myChat = getContext().chatId;
    toastr.info(t('toast_building_region'));
    try {
        const gc = genCounts();
        const sysPrompt = `You are an RPG map builder. Generate exactly ${gc.locs} Locations (areas) for the region "${blockName}".
Each Location must have ${gc.rooms} Sub-locations (rooms). Keep descriptions empty (""). ${t('ai_lang_names')}
Output JSON: { "locations": [{"name": "Location Name", "sublocs": [{"name": "Room Name", "locked": false}]}] }`;
        const locations = await callAIShaped(sysPrompt, "Generate structure.", (raw) => {
            if (!raw) return null;
            if (Array.isArray(raw.locations) && raw.locations.length) return raw.locations;
            const key = Object.keys(raw).find(k => k.toLowerCase() === 'locations');
            if (key && Array.isArray(raw[key]) && raw[key].length) return raw[key];
            if (Array.isArray(raw) && raw.length) return raw;
            return null;
        }, 'region');
        if (!ownsChat(myChat)) return;   // chat changed during the request
        getActiveBlocks().push({ name: blockName, locations: locations || [] });
        saveMapState(); hooks.onRenderMapTree?.();
        toastr.success(t('toast_region_done'));
    } catch (e) { console.error(e, '\nroute →', routeSummary()); toastr.error(`${t('toast_ai_failed')} — ${describeAiError(e)}`); }
}
