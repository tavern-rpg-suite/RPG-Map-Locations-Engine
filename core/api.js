import { extension_settings, getContext } from '../../../../extensions.js';
import { characters } from '../../../../../script.js';
import { groups, selected_group } from '../../../../group-chats.js';
import { isLocalEndpoint, normalizeBase } from './utils.js';
import { isGroupChat, settings } from './state.js';
import { t } from '../locales/i18n.js';

export function wantsStrictJson(url) {
    if (settings.strictJson === false) return false;      // switched off by hand
    return !isLocalEndpoint(url);
}


export const KEY_SOURCE = 'tavern_rpg_engine';
/* An address you typed always wins. Borrowing used to take the neighbour's URL and
   model along with the key whenever your own pair was incomplete — so pointing this
   at LM Studio and leaving the key blank (it does not need one) quietly sent every
   request to OpenRouter instead, and it looked like it was working. A local endpoint
   needs no key at all, so a placeholder is supplied rather than a borrowed one. */

/* OpenAI-style backends live under /v1. Leave that off — "http://localhost:1234" —
   and the request goes to /chat/completions, which LM Studio and KoboldCpp answer
   with "Unexpected endpoint or method". The segment is added when the address has
   no version in it at all, so ".../api/v1" and ".../v1" are left exactly as typed. */

export function apiConf() {
    const own = String(settings.baseUrl || '').trim();
    if (own) {
        const local = isLocalEndpoint(own);
        return {
            url: own,
            key: (settings.apiKey || '').trim() || (local ? 'local' : borrowedRaw().key),
            model: (settings.model || '').trim() || (local ? '' : borrowedRaw().model),
            from: (settings.apiKey || '').trim() ? null : (local ? null : borrowedRaw().from)
        };
    }
    if ((settings.apiKey || '').trim() && (settings.model || '').trim()) {
        return { url: '', key: settings.apiKey.trim(), model: settings.model.trim(), from: null };
    }
    const b = borrowedRaw();
    return b.key ? b : { url: '', key: (settings.apiKey || '').trim(), model: (settings.model || '').trim(), from: null };
}

export function borrowedRaw() {
    try {
        const x = extension_settings[KEY_SOURCE];
        if (x && x.apiKey && x.model) return { url: x.baseUrl, key: x.apiKey, model: x.model, from: KEY_SOURCE };
    } catch (e) { /* a neighbour with broken settings must not break the map */ }
    return { url: '', key: '', model: '', from: null };
}

export function apiKey() { return apiConf().key || ''; }

export function apiUrl() { return normalizeBase(apiConf().url) || 'https://openrouter.ai/api/v1'; }

export function apiModel() { return apiConf().model || ''; }

export function borrowedFrom() { return apiConf().from; }

// Say out loud where the requests actually go. Guessing from behaviour is how an
// hour disappears: a fast answer from the wrong endpoint looks exactly like a fast
// answer from the right one.

export function routeSummary() {
    const c = apiConf();
    const url = c.url || 'https://openrouter.ai/api/v1';
    const where = isLocalEndpoint(url) ? 'local' : 'remote';
    const keySrc = c.from ? ('borrowed from ' + c.from) : (c.key ? 'own' : 'MISSING');
    return `${url}  ·  model: ${c.model || '(none)'}  ·  key: ${keySrc}  ·  strict JSON: ${wantsStrictJson(url) ? 'on' : 'off'}  ·  ${where}`;
}

export function showRoute() {
    const el = document.getElementById('rpg-map-route');
    if (el) el.textContent = routeSummary();
    console.log('[RPG Map] requests go to →', routeSummary());
}

/* What is actually wrong, before anything is sent. A generic "AI could not…"
   sends people to the console; these say which field is empty or which wall the
   request hit. */

export function apiProblem() {
    const c = apiConf();
    if (!c.key) return t('err_no_key');
    if (!c.model) return t('err_no_model');
    return null;
}

export function describeAiError(e) {
    const msg = String(e?.message || e || '');
    if (/Failed to fetch|NetworkError|Load failed|ERR_/i.test(msg)) return t('err_network');
    if (/^API 401|^API 403/.test(msg)) return t('err_auth');
    if (/^API 429/.test(msg)) return t('err_rate');
    if (/^API 404/.test(msg)) return t('err_404');
    if (/JSON|Unexpected token|Unexpected AI response/i.test(msg)) return t('err_shape');
    return msg || t('err_unknown');
}

/* Asking once is why a map "fails" and then works on the third press: the strict
   JSON flag trips some models, and others bury the answer one object deeper.
   This asks up to three times — strict, plain, then plain with a blunt reminder —
   and stops the moment `accept` recognises the shape. */

export async function callAIShaped(systemPrompt, userPrompt, accept, label = 'AI', extra) {
    const rounds = [
        { opts: undefined, tail: '' },
        { opts: { noStrict: true }, tail: '' },
        { opts: { noStrict: true }, tail: '\n\nReply with the JSON object only. No prose, no code fences, no commentary.' },
    ];
    let lastErr = null;
    for (let i = 0; i < rounds.length; i++) {
        try {
            const raw = await callAI(systemPrompt, userPrompt + rounds[i].tail, extra ? Object.assign({}, rounds[i].opts, extra) : rounds[i].opts);
            const value = accept(raw);
            if (value) {
                if (i) console.warn(`[RPG Map] ${label}: attempt ${i + 1} gave a usable answer`);
                return value;
            }
            console.warn(`[RPG Map] ${label}: attempt ${i + 1} had the wrong shape. Raw:`, JSON.stringify(raw)?.slice(0, 400));
        } catch (e) {
            lastErr = e;
            // A key or a wall will not improve on the next try.
            if (/401|403|key|model/i.test(String(e?.message || ''))) throw e;
            console.warn(`[RPG Map] ${label}: attempt ${i + 1} failed:`, e?.message || e);
        }
    }
    if (lastErr) throw lastErr;
    return null;
}


export async function callAI(systemPrompt, userPrompt, opts) {
    const problem = apiProblem();
    if (problem) throw new Error(problem);
    let endpointUrl = (apiUrl() || 'https://openrouter.ai/api/v1').replace(/\/$/, '') + '/chat/completions';
    const response = await fetch(endpointUrl, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${apiKey().trim()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: (opts && opts.model) || apiModel(),
            messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
            temperature: settings.temperature,
            // only callers that write longer text set a ceiling; nothing changes for the rest.
            // Paid per token actually written — an unreached ceiling costs nothing.
            ...((opts && opts.maxTokens) ? { max_tokens: opts.maxTokens } : {}),
            // opts.noStrict lets a caller retry without response_format. Some models
            // answer a schema-less json_object request with a bare number — "-1" — and
            // asking again in plain text gets a real answer out of the same model.
            ...((opts && opts.noStrict === true) ? {} : (wantsStrictJson(endpointUrl) ? { response_format: { type: "json_object" } } : {}))
        })
    });
    if (!response.ok) {
        let detail = '';
        try { detail = (await response.json())?.error?.message || ''; } catch (e) {}
        throw new Error(`API ${response.status} ${detail}`.trim());
    }
    const data = await response.json();
    if (!data || !data.choices || !data.choices[0] || !data.choices[0].message) {
        throw new Error("Unexpected AI response shape");
    }
    let content = (data.choices[0].message.content || '').trim();
    // cut off by the length limit: say so with the text itself, not a bare "bad JSON"
    if (data.choices[0].finish_reason === 'length') console.warn('[RPG Map] the answer hit the length limit. Raw:', content.slice(-600));
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    const body = jsonMatch ? jsonMatch[0] : content;
    try { return JSON.parse(body); } catch (e) {
        // what local models write around good JSON: a trailing comma, // notes, curly quotes, a second
        // object after the first, an answer cut short — read what is there before calling it broken
        const fixed = looseJsonObject(content);
        if (fixed !== null) return fixed;
        throw e;
    }
}

export function looseJsonObject(text) {
    let x = String(text || '').replace(/```(?:json)?/gi, '');
    const a = x.indexOf('{'); if (a < 0) return null;
    x = x.slice(a);
    const tidy = y => y.replace(/[“”]/g, '"').replace(/^\s*\/\/.*$/gm, '').replace(/,\s*([}\]])/g, '$1');
    // the first whole object
    let inS = false, es = false, d = 0;
    for (let k = 0; k < x.length; k++) {
        const ch = x[k];
        if (es) { es = false; continue; }
        if (ch === '\\') { es = true; continue; }
        if (ch === '"') { inS = !inS; continue; }
        if (inS) continue;
        if (ch === '{' || ch === '[') d++;
        else if ((ch === '}' || ch === ']') && --d === 0) {
            try { return JSON.parse(tidy(x.slice(0, k + 1))); } catch (e) { break; }
        }
    }
    // cut short: close what is open
    let y = tidy(x); const st = []; inS = false; es = false;
    for (const ch of y) {
        if (es) { es = false; continue; }
        if (ch === '\\') { es = true; continue; }
        if (ch === '"') { inS = !inS; continue; }
        if (inS) continue;
        if (ch === '{' || ch === '[') st.push(ch === '{' ? '}' : ']');
        else if (ch === '}' || ch === ']') st.pop();
    }
    if (inS) y += '"';
    y = y.replace(/,\s*$/, '').replace(/:\s*$/, ': null');
    while (st.length) y += st.pop();
    try { return JSON.parse(y); } catch (e) { return null; }
}

// Collect character lore, works for both solo and group chats

export function collectLore() {
    const context = getContext();
    let lore = "";
    if (settings.scanCard) {
        if (isGroupChat() && selected_group) {
            const g = (groups || []).find(gr => gr.id === selected_group);
            const members = g?.members || [];
            members.forEach(memberFile => {
                const ch = characters.find(c => c.avatar === memberFile || c.name === memberFile);
                if (ch && ch.description) lore += `${ch.name}: ${ch.description}\n`;
            });
        } else if (context.characterId !== undefined && characters[context.characterId]) {
            lore += (characters[context.characterId].description || "") + "\n";
        }
    }
    if (settings.scanLore && context.worldInfo) {
        lore += JSON.stringify(context.worldInfo) + "\n";
    }
    return lore;
}


export function primaryCharName() {
    const context = getContext();
    if (isGroupChat() && selected_group) {
        const g = (groups || []).find(gr => gr.id === selected_group);
        if (g && g.members && g.members.length) {
            const first = characters.find(c => c.avatar === g.members[0] || c.name === g.members[0]);
            if (first) return first.name;
        }
        return "The group";
    }
    return characters[context.characterId]?.name || "Character";
}

// === SMART MAP BUILD FROM CHAT STORY & DIRECTIONS ===
/* The model answers, the JSON parses, and then "blocks" is not where it was asked to
   be — wrapped in one more object, spelled with a capital, or handed back as the bare
   list. All of these mean exactly the same thing, so they are read rather than
   rejected. Nothing is invented here: if none of the shapes match, the raw answer is
   logged so the real one can be seen instead of guessed at. */
