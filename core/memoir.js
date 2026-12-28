/* MEMORY OF PAST DAYS — the chronicle keeps the last eight lines of each life. The ones
   that fall out wait here, and every few days one request folds them into a few sentences
   per person. That memory goes to the story model while the person is with you. */
import { getContext } from '../../../../extensions.js';
import { extension_prompt_roles, setExtensionPrompt } from '../../../../../script.js';
import { apiProblem, callAIShaped } from './api.js';
import { t } from '../locales/i18n.js';
import { mapState, ohSettings, ownsChat, samePerson, saveMapState, settings, storyDay, whereCast, whereOf } from './state.js';
import { MEMOIR_PROMPT } from './prompts.js';

export const MEMOIR_KEY = 'rpg_map_memoir';
const EVERY_DAYS = 3, ENOUGH = 6, KEEP_PENDING = 24, MAX_LEN = 600;
const BAD = k => k === '__proto__' || k === 'constructor' || k === 'prototype';

function box(field) {
    const v = mapState[field];
    if (!v || typeof v !== 'object' || Array.isArray(v)) mapState[field] = {};
    return mapState[field];
}
const keyFor = (obj, name) => Object.keys(obj).find(k => samePerson(k, name));

export function memoirOf(name) {
    const all = box('memoir'), k = keyFor(all, name);
    return k ? all[k] : null;
}

export function setMemoir(name, text) {
    const all = box('memoir'), key = keyFor(all, name) || name;
    if (BAD(key)) return;
    const clean = String(text || '').trim().slice(0, MAX_LEN);
    if (clean) all[key] = { text: clean, day: storyDay() };
    else delete all[key];
}

export function stashOld(name, entries) {
    if (ohSettings().memoir === false || !entries.length) return;
    const all = box('pastLines'), key = keyFor(all, name) || name;
    if (BAD(key)) return;
    all[key] = (all[key] || []).concat(entries.map(x => ({ when: x.when, text: x.text }))).slice(-KEEP_PENDING);
}

export async function runMemoir() {
    if (ohSettings().memoir === false || apiProblem()) return 0;
    const pending = box('pastLines');
    const names = Object.keys(pending).filter(k => Array.isArray(pending[k]) && pending[k].length >= ENOUGH);
    const last = mapState.memoirDay;
    // once every few story days; a full queue does not wait (a chat without a clock still moves)
    if (!names.length || (last !== undefined && storyDay() - last < EVERY_DAYS && !names.some(k => pending[k].length >= KEEP_PENDING))) return 0;
    const myChat = getContext().chatId, state = mapState;
    const sent = new Map(names.map(k => [k, pending[k].slice()]));
    const user = names.map(k => `## ${k}\nRemembered so far: ${memoirOf(k)?.text || '(nothing yet)'}\nOlder notes:\n` +
        sent.get(k).map(x => `- ${x.when ? x.when + ': ' : ''}${x.text}`).join('\n')).join('\n\n');
    try {
        const sys = MEMOIR_PROMPT.split('{LANG}').join(t('ai_lang_text'));
        const res = await callAIShaped(sys, user, raw => {
            const arr = Array.isArray(raw) ? raw : (raw && raw.memories);
            return Array.isArray(arr) ? arr : null;
        }, 'memoir', { model: String(ohSettings().model || '').trim() || undefined, maxTokens: 1500 });
        if (!ownsChat(myChat) || !res) return 0;
        let n = 0;
        res.forEach(e => {
            if (!e || typeof e.memory !== 'string' || !e.memory.trim()) return;
            const k = names.find(x => samePerson(x, String(e.name || '')));
            if (!k || !sent.has(k)) return;
            setMemoir(k, e.memory);
            const used = new Set(sent.get(k).map(x => x.text));
            state.pastLines[k] = (state.pastLines[k] || []).filter(x => !used.has(x.text));
            sent.delete(k); n++;
        });
        if (n) { state.memoirDay = storyDay(); saveMapState(); updateMemoirInjection(); }
        return n;
    } catch (e) { console.warn('[RPG Map] memory of past days', e); return 0; }
}

export function updateMemoirInjection() {
    let text = '';
    try {
        if (settings.enabled && mapState && ohSettings().memoir !== false) {
            const cast = whereCast();
            text = cast.map(c => {
                const m = whereOf(c.name, cast).kind === 'you' && memoirOf(c.name);
                return m ? `[${t('inj_memo_head', { name: c.name })} ${m.text}]` : '';
            }).filter(Boolean).join('\n');
        }
    } catch (e) { console.warn('[RPG Map] memory → prompt', e); }
    setExtensionPrompt(MEMOIR_KEY, text ? `\n${text}\n` : '', 1, 4, false, extension_prompt_roles.SYSTEM);
}
