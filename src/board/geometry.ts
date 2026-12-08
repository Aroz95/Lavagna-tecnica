import type { Pt } from '../model/types'

export const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y })
export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y })
export const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k })
export const len = (a: Pt) => Math.hypot(a.x, a.y)
export const dist = (a: Pt, b: Pt) => len(sub(a, b))
export const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

/** Punto su una quadratica di Bézier. */
export function qAt(p0: Pt, c: Pt, p1: Pt, t: number): Pt {
  const u = 1 - t
  return { x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x, y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y }
}

/** Tangente (non normalizzata) di una quadratica. */
export function qTan(p0: Pt, c: Pt, p1: Pt, t: number): Pt {
  return { x: 2 * (1 - t) * (c.x - p0.x) + 2 * t * (p1.x - c.x), y: 2 * (1 - t) * (c.y - p0.y) + 2 * t * (p1.y - c.y) }
}

/** Punto della curva a metà (usato come maniglia di curvatura). */
export function curveMid(p0: Pt, c: Pt | undefined, p1: Pt): Pt {
  return c ? qAt(p0, c, p1, 0.5) : mid(p0, p1)
}

/** Controllo tale che la curva passi per h a t=0.5. */
export function ctrlThrough(p0: Pt, h: Pt, p1: Pt): Pt {
  return { x: 2 * h.x - (p0.x + p1.x) / 2, y: 2 * h.y - (p0.y + p1.y) / 2 }
}

/** Campiona la curva (retta se c assente) in n+1 punti. */
export function sample(p0: Pt, c: Pt | undefined, p1: Pt, n: number): Pt[] {
  const cc = c ?? mid(p0, p1)
  const out: Pt[] = []
  for (let i = 0; i <= n; i++) out.push(qAt(p0, cc, p1, i / n))
  return out
}

export function curveLength(p0: Pt, c: Pt | undefined, p1: Pt): number {
  const pts = sample(p0, c, p1, 24)
  let l = 0
  for (let i = 1; i < pts.length; i++) l += dist(pts[i - 1], pts[i])
  return l
}

/** Path ondulato lungo la curva (per la conduzione palla). */
export function wavyPath(p0: Pt, c: Pt | undefined, p1: Pt, amp: number, wave: number, tail: number): string {
  const L = curveLength(p0, c, p1)
  const n = Math.max(8, Math.round(L / (wave / 8)))
  const pts = sample(p0, c, p1, n)
  const cc = c ?? mid(p0, p1)
  let acc = 0
  const parts: string[] = []
  for (let i = 0; i < pts.length; i++) {
    if (i > 0) acc += dist(pts[i - 1], pts[i])
    const t = i / n
    const tg = qTan(p0, cc, p1, t)
    const l = len(tg) || 1
    const nrm = { x: -tg.y / l, y: tg.x / l }
    const fade = Math.min(1, acc / (wave / 2), Math.max(0, (L - tail - acc) / (wave / 2)))
    const off = Math.sin((acc / wave) * Math.PI * 2) * amp * fade
    const q = add(pts[i], mul(nrm, off))
    parts.push(`${i ? 'L' : 'M'}${q.x.toFixed(3)} ${q.y.toFixed(3)}`)
  }
  return parts.join('')
}

export function pathD(p0: Pt, c: Pt | undefined, p1: Pt): string {
  return c ? `M${p0.x} ${p0.y}Q${c.x} ${c.y} ${p1.x} ${p1.y}` : `M${p0.x} ${p0.y}L${p1.x} ${p1.y}`
}

/** Triangolo di freccia sulla punta p, con direzione dir. */
export function arrowHead(p: Pt, dir: Pt, size: number): string {
  const l = len(dir) || 1
  const d = { x: dir.x / l, y: dir.y / l }
  const n = { x: -d.y, y: d.x }
  const base = sub(p, mul(d, size))
  const a = add(base, mul(n, size * 0.55))
  const b = sub(base, mul(n, size * 0.55))
  return `M${p.x} ${p.y}L${a.x} ${a.y}L${b.x} ${b.y}Z`
}

/** Accorcia un segmento/curva di "cut" dalla fine (per non coprire la punta). */
export function trimEnd(p0: Pt, c: Pt | undefined, p1: Pt, cut: number): Pt {
  const cc = c ?? mid(p0, p1)
  const tg = qTan(p0, cc, p1, 1)
  const l = len(tg) || 1
  return sub(p1, mul(tg, cut / l))
}
