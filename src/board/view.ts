import { getSport } from '../sports/sports'
import type { Board, Pt } from '../model/types'

export interface View {
  vb: { x: number; y: number; w: number; h: number }
  /** campo -> coordinate di disegno */
  toD: (p: Pt) => Pt
  /** coordinate di disegno -> campo */
  fromD: (p: Pt) => Pt
  /** trasformazione SVG da applicare al gruppo del campo */
  fieldTransform?: string
  /** rotazione da aggiungere agli oggetti (gradi) */
  rot: number
  /** unità base (raggio giocatore) in metri */
  u: number
}

/** Fattore che rende pedine e frecce ben visibili anche su telefono. */
export const TOKEN_SCALE = 1.6

export function makeView(board: Pick<Board, 'sport' | 'view' | 'orientation' | 'variant'>): View {
  const s = getSport(board.sport, board.variant)
  const u = s.u * TOKEN_SCALE
  const m = Math.max(s.margin, u * 1.3)
  const x0 = board.view === 'half' ? s.L / 2 - m : -m
  const x1 = s.L + m
  const y0 = -m
  const y1 = s.W + m
  if (board.orientation === 'v') {  // 'auto' viene risolto prima dal chiamante
    const L = s.L
    return {
      vb: { x: y0, y: L - x1, w: y1 - y0, h: x1 - x0 },
      toD: (p) => ({ x: p.y, y: L - p.x }),
      fromD: (d) => ({ x: L - d.y, y: d.x }),
      fieldTransform: `matrix(0 -1 1 0 0 ${L})`,
      rot: -90,
      u,
    }
  }
  return {
    vb: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
    toD: (p) => p,
    fromD: (p) => p,
    rot: 0,
    u,
  }
}
