import { getContext } from '../../../../extensions.js';

export function escapeHtml(x) {
    return String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function cloneState(s) { try { return JSON.parse(JSON.stringify(s)); } catch (e) { return s; } }

// ============================================================
// CHAT OWNERSHIP (same pattern as the Tavern engine)
// Async AI calls can finish AFTER the user switched chats; without this guard
// generateMapFromLore would write a map built from the OLD chat's lore into
// the NEW chat's state.
// ============================================================

export function wordHit(hay, key) {
    const k = String(key || '').toLowerCase();
    if (!k) return false;
    if (/[\u0400-\u04FF]/.test(k)) return hay.includes(k);      // Cyrillic: as before
    if (k.length > 5 || /\s/.test(k)) return hay.includes(k);    // long or multi-word: safe
    let i = hay.indexOf(k);
    while (i !== -1) {
        const before = i === 0 ? ' ' : hay[i - 1];
        const after = (i + k.length >= hay.length) ? ' ' : hay[i + k.length];
        if (!/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after)) return true;
        i = hay.indexOf(k, i + 1);
    }
    return false;
}


export function isLocalEndpoint(url) {
    const u = String(url || '').toLowerCase();
    if (!u) return false;
    return /(^|\/\/)(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|host\.docker\.internal)([:/]|$)/.test(u)
        || /:(5001|5000|8080|8000|1234|11434|5002)(\/|$)/.test(u)          // kobold, ooba, lm studio, ollama
        || /192\.168\.|10\.\d+\.|172\.(1[6-9]|2\d|3[01])\./.test(u);   // the local network
}

export function normalizeBase(url) {
    let u = String(url || '').trim().replace(/\s+/g, '');
    if (!u) return u;
    u = u.replace(/\/+$/, '');
    u = u.replace(/\/(chat\/completions|completions|images|images\/generations|embeddings)$/i, '');
    if (!/\/v\d+($|\/)/i.test(u)) u += '/v1';
    return u;
}


export function isJunkText(v) {
    if (v == null) return true;
    if (typeof v === 'number' || typeof v === 'boolean') return true;
    const str = String(v).trim();
    if (!str) return true;
    if (/^-?\d+([.,]\d+)?$/.test(str)) return true;          // "-1", "0", "42"
    if (/^(null|undefined|nan|none|n\/a|error|false|true)$/i.test(str)) return true;
    return false;
}

/* The prompt for a room's description, word for word as it always was, now with its places named, so
   it can be changed in the settings: {ROOM} {PLACE} {REGION} {LANG} {GUIDANCE}. Empty there = this one. */

export function runSlash(cmd) {
    try {
        const ctx = getContext();
        if (ctx && typeof ctx.executeSlashCommandsWithOptions === 'function') return ctx.executeSlashCommandsWithOptions(cmd);
        if (ctx && typeof ctx.executeSlashCommands === 'function') return ctx.executeSlashCommands(cmd);
    } catch (e) { console.error('slash command failed:', e); }
}
// A background layer we fully own — SillyTavern never touches it, so it always
// updates (unlike poking #bg_custom, which ST resets). Sits above ST's own
// background but below the chat UI.
// Two picture layers inside it, so one room can dissolve into the next instead of
// the image being swapped in place; and a dark veil beside it for "through the dark".

export function mesHash(text) {
    let h = 2166136261 >>> 0;
    const s = String(text || '');
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(36) + ':' + s.length;
}

export function downloadJson(obj, filename) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// Light export: only structure + image references (small, same-device backup)

export function estTokens(txt) { return Math.round(String(txt || '').length / 4); }

export function arrayMove(arr, from, to) {
    if (from === to || from < 0 || to < 0 || from >= arr.length || to >= arr.length) return;
    const item = arr.splice(from, 1)[0];
    arr.splice(to, 0, item);
}
// A row may be dropped on its own kind (to reorder) or on the row one level up
// (to move into it). Dropping onto a parent is what makes an empty region or an
// empty locality reachable at all — with same-level drops only there would be
// nothing there to aim at.

export const SYNC_STOP = new Set(['the', 'of', 'and', 'in', 'at', 'on', 'room', 'в', 'на', 'и', 'у', 'по', 'из', 'к']);

export function syncStems(text) {
    return String(text || '').toLowerCase().replace(/ё/g, 'е')
        .split(/[^\p{L}\p{N}]+/u)
        .filter(w => w.length >= 3 && !SYNC_STOP.has(w));
}
// Two words are the same word when they share a long enough beginning. Russian
// endings make "коридор / коридоре / коридором" or "кухня / кухне" differ only at
// the tail, and a fixed-length cut cannot line all of them up; a shared prefix can.
