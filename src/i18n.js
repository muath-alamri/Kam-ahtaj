/* Languages are plain data in src/lang. This file fills them in and formats numbers. */
import ar from './lang/ar.js';
import en from './lang/en.js';
import es from './lang/es.js';
import fr from './lang/fr.js';
import tr from './lang/tr.js';
import ur from './lang/ur.js';
import zh from './lang/zh.js';

export const LANGS = [ar, en, es, fr, tr, ur, zh];
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fill = (s, values, wrap) => s.replace(/\{(\w+)\}/g, (_, k) => wrap(String(values[k] ?? '')));

export function speaker(code) {
  const L = LANGS.find(l => l.code === code) || en, format = o => { const f = new Intl.NumberFormat(L.locale, { useGrouping: false, ...o }); return x => f.format(x); };
  const plural = new Intl.PluralRules(L.code), percent = format({ style: 'percent' }), num = format({ maximumFractionDigits: 2 });
  return {
    ...L, words: L.text,
    num, gpa: format({ minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    /** Rounded up, so that "no more than 82%" is never short. */
    share: x => percent(Math.ceil(x * 100 - 1e-6) / 100),
    /** Plain text. In right-to-left text each value is isolated, or A+ would read +A. */
    text: (key, values = {}) => fill(L.text[key], values, v => L.dir === 'rtl' ? `\u2068${v}\u2069` : v),
    /** The same for innerHTML, with every value escaped. */
    html: (key, values = {}) => fill(esc(L.text[key]), values, v => `<bdi>${esc(v)}</bdi>`),
    count: (key, n) => { const forms = L.text[key]; return fill(forms[plural.select(n)] ?? forms.other, { n: num(n) }, v => v); },
  };
}

/** The first language of the visitor's that is here, or English. */
export const guess = wanted => { for (const w of wanted) { const l = LANGS.find(x => x.code === w.slice(0, 2).toLowerCase()); if (l) return l.code; } return 'en'; };
