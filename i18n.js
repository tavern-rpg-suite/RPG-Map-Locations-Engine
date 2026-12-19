import { en } from './locales/en.js';
import { ru } from './locales/ru.js';
import { settings } from './state.js';

export const LOCALES = { en, ru };
export const LANGUAGES = [
    { code: 'en', label: 'English' },
    { code: 'ru', label: 'Русский' },
];

export function langObj() { return LOCALES[settings.language] || LOCALES.en; }
export function t(key, vars) {
    let str = langObj()[key];
    if (str === undefined) str = LOCALES.en[key];
    if (str === undefined) str = key;
    if (typeof str === 'string' && vars) {
        for (const k in vars) str = str.split(`{${k}}`).join(vars[k]);
    }
    return str;
}
