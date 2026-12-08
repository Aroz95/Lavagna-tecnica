import type { SportId } from '../model/types'
import { getSport } from './sports'

/**
 * Formazione per la squadra A: punti [fx, fy] normalizzati sul campo intero
 * (fx = 0 porta/canestro propria, fx = 1 quella avversaria; fy da 0 a 1).
 * Per la squadra B i punti vengono specchiati.
 * L'ordine dei punti è l'ordine dei numeri di maglia.
 */
export interface Formation {
  id: string
  name: string
  pts: [number, number][]
}

/** Righe di giocatori equidistanti: [fx, quanti]. */
function rows(...r: [number, number][]): [number, number][] {
  const out: [number, number][] = []
  for (const [fx, n] of r) for (let i = 0; i < n; i++) out.push([fx, (i + 1) / (n + 1)])
  return out
}

const f = (id: string, pts: [number, number][], name = id): Formation => ({ id, name, pts })

// ------------------------------------------------------------ calcio a 11
const SOCCER11: Formation[] = [
  f('4-4-2', rows([0.04, 1], [0.17, 4], [0.29, 4], [0.42, 2])),
  f('4-3-3', rows([0.04, 1], [0.17, 4], [0.29, 3], [0.42, 3])),
  f('4-2-3-1', rows([0.04, 1], [0.17, 4], [0.25, 2], [0.34, 3], [0.44, 1])),
  f('4-3-1-2', rows([0.04, 1], [0.17, 4], [0.27, 3], [0.35, 1], [0.44, 2])),
  f('4-1-4-1', rows([0.04, 1], [0.17, 4], [0.24, 1], [0.32, 4], [0.44, 1])),
  f('4-4-1-1', rows([0.04, 1], [0.17, 4], [0.29, 4], [0.37, 1], [0.44, 1])),
  f('3-5-2', rows([0.04, 1], [0.16, 3], [0.29, 5], [0.42, 2])),
  f('3-4-3', rows([0.04, 1], [0.16, 3], [0.28, 4], [0.42, 3])),
  f('3-4-2-1', rows([0.04, 1], [0.16, 3], [0.27, 4], [0.36, 2], [0.44, 1])),
  f('5-3-2', rows([0.04, 1], [0.17, 5], [0.29, 3], [0.42, 2])),
  f('5-4-1', rows([0.04, 1], [0.17, 5], [0.29, 4], [0.42, 1])),
]

const SOCCER9: Formation[] = [
  f('3-3-2', rows([0.05, 1], [0.2, 3], [0.33, 3], [0.44, 2])),
  f('3-2-3', rows([0.05, 1], [0.2, 3], [0.31, 2], [0.43, 3])),
  f('4-3-1', rows([0.05, 1], [0.2, 4], [0.33, 3], [0.44, 1])),
  f('3-4-1', rows([0.05, 1], [0.2, 3], [0.32, 4], [0.44, 1])),
]

const SOCCER7: Formation[] = [
  f('3-2-1', rows([0.05, 1], [0.2, 3], [0.33, 2], [0.45, 1])),
  f('2-3-1', rows([0.05, 1], [0.2, 2], [0.32, 3], [0.45, 1])),
  f('3-1-2', rows([0.05, 1], [0.2, 3], [0.31, 1], [0.43, 2])),
  f('2-1-2-1', rows([0.05, 1], [0.18, 2], [0.27, 1], [0.36, 2], [0.46, 1])),
]

// ------------------------------------------------------------ calcio a 5 e beach soccer
const FUTSAL: Formation[] = [
  f('1-2-1', rows([0.04, 1], [0.18, 1], [0.3, 2], [0.44, 1]), '1-2-1 (rombo)'),
  f('2-2', rows([0.04, 1], [0.2, 2], [0.4, 2]), '2-2 (quadrato)'),
  f('3-1', rows([0.04, 1], [0.2, 3], [0.42, 1])),
  f('4-0', rows([0.04, 1], [0.3, 4])),
]

// ------------------------------------------------------------ pallamano
/** Punti su un arco attorno alla porta propria (campo 40x20). */
function hbArc(r: number, angles: number[]): [number, number][] {
  return angles.map((a) => {
    const rad = (a * Math.PI) / 180
    return [(r * Math.cos(rad)) / 40, (10 + r * Math.sin(rad)) / 20]
  })
}
const HANDBALL: Formation[] = [
  f('6-0', [[0.03, 0.5], ...hbArc(6.6, [-75, -45, -15, 15, 45, 75])], 'Difesa 6-0'),
  f('5-1', [[0.03, 0.5], ...hbArc(6.6, [-70, -35, 0, 35, 70]), ...hbArc(9.6, [0])], 'Difesa 5-1'),
  f('3-2-1', [[0.03, 0.5], ...hbArc(6.6, [-35, 0, 35]), ...hbArc(8.8, [-55, 55]), ...hbArc(11, [0])], 'Difesa 3-2-1'),
  f('att-3-3', [[0.03, 0.5], [0.97, 0.06], [0.81, 0.22], [0.75, 0.5], [0.81, 0.78], [0.97, 0.94], [0.86, 0.5]], 'Attacco 3-3'),
  f('att-2-4', [[0.03, 0.5], [0.97, 0.06], [0.84, 0.36], [0.77, 0.3], [0.77, 0.7], [0.97, 0.94], [0.84, 0.64]], 'Attacco 2-4'),
]

// ------------------------------------------------------------ basket (metri su campo FIBA 28x15)
const BL = 28, BW = 15
/** Difesa: distanza dal fondo proprio. */
const own = (dx: number, y: number): [number, number] => [dx / BL, y / BW]
/** Attacco: distanza dal fondo avversario. */
const opp = (dx: number, y: number): [number, number] => [1 - dx / BL, y / BW]
const BASKET: Formation[] = [
  f('5-out', [opp(8.8, 7.5), opp(5.6, 2), opp(5.6, 13), opp(1, 1.2), opp(1, 13.8)], 'Attacco 5 fuori'),
  f('1-4', [opp(8.8, 7.5), opp(5.8, 5), opp(5.8, 10), opp(6, 1.6), opp(6, 13.4)], 'Attacco 1-4 alto'),
  f('horns', [opp(8.8, 7.5), opp(5.8, 5), opp(5.8, 10), opp(1, 1.2), opp(1, 13.8)], 'Attacco Horns'),
  f('4-1', [opp(8.8, 7.5), opp(5.8, 1.8), opp(5.8, 13.2), opp(1, 13.8), opp(2, 5.2)], 'Attacco 4 fuori 1 dentro'),
  f('2-3', [own(5.5, 5.5), own(5.5, 9.5), own(1.8, 3), own(1.8, 7.5), own(1.8, 12)], 'Difesa a zona 2-3'),
  f('3-2', [own(6.5, 3.5), own(6.8, 7.5), own(6.5, 11.5), own(2.5, 5), own(2.5, 10)], 'Difesa a zona 3-2'),
  f('1-3-1', [own(7.8, 7.5), own(5, 2.5), own(5, 7.5), own(5, 12.5), own(1.5, 7.5)], 'Difesa a zona 1-3-1'),
]

// ------------------------------------------------------------ pallavolo (metà campo 9x9)
const v = (x: number, y: number): [number, number] => [x / 18, y / 9]
const VOLLEY: Formation[] = [
  f('rot', [v(2.5, 7.5), v(7, 7.5), v(7, 4.5), v(7, 1.5), v(2.5, 1.5), v(2.5, 4.5)], 'Posizioni 1–6'),
  f('w', [v(1.5, 7.6), v(8.2, 6.2), v(5.2, 4.5), v(5.6, 1.4), v(2.2, 1.6), v(1.8, 4.5)], 'Ricezione a W'),
  f('3', [v(1.8, 7.5), v(8.4, 5.8), v(8.2, 3.2), v(7.6, 1.2), v(2, 1.5), v(2, 4.5)], 'Ricezione a 3'),
]

// ------------------------------------------------------------ hockey su ghiaccio
const ICE: Formation[] = [
  f('base', rows([0.06, 1], [0.25, 2], [0.42, 3]), 'Base'),
  f('1-2-2', rows([0.06, 1], [0.5, 2], [0.68, 2], [0.84, 1]), 'Forecheck 1-2-2'),
  f('box', [[0.06, 0.5], [0.2, 0.32], [0.2, 0.68], [0.1, 0.32], [0.1, 0.68]], 'Inferiorità a box'),
]

// ------------------------------------------------------------ pallanuoto (metri su vasca 30x20, in proporzione sulle altre)
const PL = 30, PW = 20
/** Difesa: distanza dalla propria porta. */
const wOwn = (dx: number, y: number): [number, number] => [dx / PL, y / PW]
/** Attacco: distanza dalla porta avversaria. */
const wOpp = (dx: number, y: number): [number, number] => [1 - dx / PL, y / PW]
const GK: [number, number] = [0.03, 0.5]
/** Punti su un arco davanti alla propria porta. */
const wArc = (r: number, angles: number[]): [number, number][] =>
  angles.map((a) => wOwn(r * Math.cos((a * Math.PI) / 180), 10 + r * Math.sin((a * Math.PI) / 180)))
const WATERPOLO: Formation[] = [
  f('att-3-3', [GK, wOpp(2.5, 4), wOpp(2.2, 10), wOpp(2.5, 16), wOpp(6, 5), wOpp(6.5, 10), wOpp(6, 15)], 'Attacco 3-3'),
  f('att-4-2', [GK, wOpp(4.5, 2.5), wOpp(5.5, 7.5), wOpp(5.5, 12.5), wOpp(4.5, 17.5), wOpp(2, 7.5), wOpp(2, 12.5)], 'Attacco 4-2'),
  f('sup-6-5', [GK, wOpp(2, 7), wOpp(2, 13), wOpp(5, 2.5), wOpp(5.5, 7.5), wOpp(5.5, 12.5), wOpp(5, 17.5)], 'Superiorità 6 contro 5'),
  f('inf-5-6', [GK, wOwn(2, 8), wOwn(2, 12), wOwn(4.5, 5), wOwn(5, 10), wOwn(4.5, 15)], 'Inferiorità 5 contro 6'),
  f('uomo', [GK, wOwn(2.8, 4.5), wOwn(2.7, 10.6), wOwn(2.8, 15.5), wOwn(5.5, 5.5), wOwn(6, 10), wOwn(5.5, 14.5)], 'Difesa a uomo'),
  f('zona-m', [GK, wOwn(2.9, 10.6), wOwn(4, 3.5), wOwn(2.8, 7), wOwn(2.8, 13), wOwn(4, 16.5), wOwn(5.5, 10)], 'Difesa a zona M'),
  f('ombrello', [GK, wOwn(2.6, 10.6), ...wArc(4.6, [-70, -35, 0, 35, 70])], 'Difesa a ombrello'),
]

const LIB: Record<string, Formation[]> = {
  soccer: SOCCER11,
  'soccer:9': SOCCER9,
  'soccer:7': SOCCER7,
  futsal: FUTSAL,
  beachsoccer: FUTSAL,
  handball: HANDBALL,
  basketball: BASKET,
  'basketball:nba': BASKET,
  volleyball: VOLLEY,
  icehockey: ICE,
  fieldhockey: SOCCER11,
  waterpolo: WATERPOLO,
  'waterpolo:25': WATERPOLO,
  'waterpolo:youth': WATERPOLO,
}

/** Formazioni disponibili per sport e variante (la prima è sempre "Base"). */
export function formationsFor(sport: SportId, variant?: string): Formation[] {
  const s = getSport(sport, variant)
  const base = f('base', rows(...s.lineup), 'Base')
  const list = LIB[variant ? `${sport}:${variant}` : sport] ?? []
  return [base, ...list.filter((x) => x.id !== 'base')]
}
