import { useSyncExternalStore } from 'react'
import { DICTS } from './dicts'

// Traduzioni: le chiavi sono i testi italiani, così il codice resta leggibile
// e un testo senza traduzione appare comunque (in italiano).

export type Lang = 'it' | 'en' | 'es' | 'fr' | 'de' | 'pt'

export const LANGS: { id: Lang; name: string; locale: string }[] = [
  { id: 'it', name: 'Italiano', locale: 'it-IT' },
  { id: 'en', name: 'English', locale: 'en-GB' },
  { id: 'es', name: 'Español', locale: 'es-ES' },
  { id: 'fr', name: 'Français', locale: 'fr-FR' },
  { id: 'de', name: 'Deutsch', locale: 'de-DE' },
  { id: 'pt', name: 'Português', locale: 'pt-PT' },
]

const KEY = 'lavagna.lang'

function detect(): Lang {
  try {
    const saved = localStorage.getItem(KEY) as Lang | null
    if (saved && LANGS.some((l) => l.id === saved)) return saved
  } catch {
    /* ignora */
  }
  const nav = (typeof navigator !== 'undefined' ? navigator.language : 'it').slice(0, 2) as Lang
  return LANGS.some((l) => l.id === nav) ? nav : 'it'
}

let current: Lang = detect()
const listeners = new Set<() => void>()

export function getLang(): Lang {
  return current
}

export function locale(): string {
  return LANGS.find((l) => l.id === current)!.locale
}

export function setLang(l: Lang) {
  current = l
  try {
    localStorage.setItem(KEY, l)
  } catch {
    /* ignora */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = l
  listeners.forEach((f) => f())
}

/** Hook che fa ridisegnare il componente quando cambia la lingua. */
export function useLang(): Lang {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => listeners.delete(f)
    },
    () => current,
  )
}

/**
 * Traduce un testo italiano. Le variabili si scrivono tra graffe:
 * t('Fotogramma {n}', { n: 2 }).
 */
export function t(s: string, vars?: Record<string, string | number>): string {
  let r = current === 'it' ? s : (DICTS[current]?.[s] ?? s)
  if (vars) for (const [k, v] of Object.entries(vars)) r = r.split(`{${k}}`).join(String(v))
  return r
}

/** Segna un testo da tradurre senza tradurlo subito (per tabelle di dati). */
export const N_ = (s: string) => s
