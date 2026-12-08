import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { DICTS } from './dicts'
import { setLang, t } from './index'

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !p.includes('__tests__') && !p.endsWith('.test.ts') ? [p] : []
  })
}

describe('traduzioni', () => {
  it('ogni testo passato a t() è tradotto in tutte le lingue', () => {
    const keys = new Set<string>()
    for (const f of files('src')) {
      const s = readFileSync(f, 'utf8')
      for (const m of s.matchAll(/\b[tT]\(\s*'((?:[^'\\]|\\.)*)'/g)) keys.add(m[1])
    }
    const missing: string[] = []
    for (const lang of ['en', 'es', 'fr', 'de', 'pt'])
      for (const k of keys) if (!(k in (DICTS[lang] ?? {}))) missing.push(`${lang}: ${k}`)
    expect(missing).toEqual([])
  })
  it('sostituisce le variabili', () => {
    setLang('en')
    expect(t('Fotogramma {n}/{m}', { n: 2, m: 5 })).toBe('Frame 2/5')
    setLang('it')
    expect(t('Fotogramma {n}/{m}', { n: 2, m: 5 })).toBe('Fotogramma 2/5')
  })
})
