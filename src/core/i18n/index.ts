import es from './es.json';
import en from './en.json';
import { getJson, setJson } from '../storage';

export type Language = 'es' | 'en';
type Dict = Record<string, string>;

const dicts: Record<Language, Dict> = { es: es as Dict, en: en as Dict };

interface DevicePrefs {
  language: Language;
}

let current: Language | null = null;
const listeners: Array<() => void> = [];

function applyDocumentLang(lang: Language) {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = lang;
  }
}

export function getLanguage(): Language {
  if (current) return current;
  const prefs = getJson<Partial<DevicePrefs>>('prefs', {});
  current = prefs.language === 'en' ? 'en' : 'es';
  applyDocumentLang(current);
  return current;
}

export function setLanguage(lang: Language): void {
  current = lang === 'en' ? 'en' : 'es';
  const prefs = getJson<Partial<DevicePrefs>>('prefs', {});
  setJson('prefs', { ...prefs, language: current });
  applyDocumentLang(current);
  listeners.slice().forEach((l) => l());
}

/** Avisa cuando cambia el idioma, para repintar. Devuelve la función para dejar de escuchar. */
export function onLanguageChange(cb: () => void): () => void {
  listeners.push(cb);
  return () => {
    const i = listeners.indexOf(cb);
    if (i >= 0) listeners.splice(i, 1);
  };
}

/** Solo para pruebas: olvida el idioma en memoria. */
export function resetLanguageCache(): void {
  current = null;
}

export function t(key: string, params?: Record<string, string | number>): string {
  const lang = getLanguage();
  let text = dicts[lang][key];
  if (text === undefined) text = dicts.es[key];
  if (text === undefined) return key;
  if (params) {
    Object.keys(params).forEach((name) => {
      text = text.split('{' + name + '}').join(String(params[name]));
    });
  }
  return text;
}

function pad2(n: number): string {
  return n < 10 ? '0' + n : String(n);
}

/** dd/mm/aaaa en español y mm/dd/yyyy en inglés. */
export function formatDate(ms: number): string {
  const d = new Date(ms);
  const day = pad2(d.getDate());
  const month = pad2(d.getMonth() + 1);
  const year = String(d.getFullYear());
  return getLanguage() === 'en' ? month + '/' + day + '/' + year : day + '/' + month + '/' + year;
}

/** "★ 7,0" (es) o "★ 7.0" (en). Un decimal, redondeado. Sin toLocaleString (Chromium 53). */
export function formatRating(rating: number): string {
  const n = rating.toFixed(1);
  return '★ ' + (getLanguage() === 'en' ? n : n.replace('.', ','));
}

/** HH:MM */
export function formatTime(ms: number): string {
  const d = new Date(ms);
  return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

const ISO2_TO_1: Record<string, string> = {
  spa: 'es', eng: 'en', fre: 'fr', fra: 'fr', ger: 'de', deu: 'de', ita: 'it', por: 'pt', cat: 'ca',
  rus: 'ru', jpn: 'ja', kor: 'ko', chi: 'zh', zho: 'zh', ara: 'ar', dut: 'nl', nld: 'nl', pol: 'pl', tur: 'tr',
};

/** Código unificado de un idioma (`spa`, `es` y `es-ES` → `es`), o null si la pista no lo indica. */
export function languageCode(language: string | null | undefined): string | null {
  if (!language) return null;
  const code = language.toLowerCase().split(/[-_]/)[0];
  if (!code || code === 'und') return null;
  return ISO2_TO_1[code] || code;
}

/** Nombre del idioma (en el idioma de la app) o "Pista N" si no hay idioma o se desconoce. `index` empieza en 0. */
export function trackLabel(language: string | null | undefined, index: number): string {
  const code = languageCode(language);
  if (code) {
    const key = 'lang.' + code;
    if (dicts[getLanguage()][key] !== undefined) return t(key);
  }
  return t('player.track', { n: index + 1 });
}
