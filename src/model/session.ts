import type { Board, Intensity, Phase, PieceKind, Project } from './types'
import { locale, t } from '../i18n'

export const PHASE_LABEL: Record<Phase, string> = {
  warmup: 'Riscaldamento',
  technical: 'Tecnica',
  tactical: 'Tattica',
  game: 'Partita',
  cooldown: 'Defaticamento',
  other: 'Altro',
}

export const INTENSITY_LABEL: Record<Intensity, string> = { low: 'Bassa', medium: 'Media', high: 'Alta' }

export const KIND_LABEL: Partial<Record<PieceKind, [string, string]>> = {
  ball: ['palla', 'palloni'],
  cone: ['cono', 'coni'],
  disc: ['cinesino', 'cinesini'],
  pole: ['paletto', 'paletti'],
  minigoal: ['porticina', 'porticine'],
  goal: ['porta', 'porte'],
  ladder: ['scaletta', 'scalette'],
  hurdle: ['ostacolo', 'ostacoli'],
  mannequin: ['sagoma', 'sagome'],
  flag: ['bandierina', 'bandierine'],
  ring: ['cerchio', 'cerchi'],
}

/** Materiale contato dagli attrezzi presenti sulla lavagna, es. "8 coni, 2 porticine". */
export function equipmentSummary(board: Board): string {
  const counts = new Map<PieceKind, number>()
  for (const p of board.pieces) if (KIND_LABEL[p.kind]) counts.set(p.kind, (counts.get(p.kind) ?? 0) + 1)
  return [...counts.entries()].map(([k, n]) => `${n} ${t(KIND_LABEL[k]![n === 1 ? 0 : 1])}`).join(', ')
}

/** Giocatori presenti sulla lavagna, es. "11 contro 11 + 1 jolly". */
export function playersSummary(board: Board): string {
  const n = (t: string) => board.pieces.filter((p) => p.kind === 'player' && p.team === t).length
  const a = n('A'), b = n('B'), c = n('C')
  const parts: string[] = []
  if (a && b) parts.push(t('{a} contro {b}', { a, b }))
  else if (a || b) parts.push(t('{n} giocatori', { n: a || b }))
  if (c) parts.push(t('{n} jolly', { n: c }))
  return parts.join(' + ')
}

export function totalMinutes(project: Project): number {
  return project.boards.reduce((s, b) => s + (b.exercise?.duration ?? 0), 0)
}

export function formatDate(iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso + 'T00:00:00')
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}
