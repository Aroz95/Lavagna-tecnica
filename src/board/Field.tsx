import { useId } from 'react'
import { getSport, type FieldColors } from '../sports/sports'
import type { Board } from '../model/types'
import type { View } from './view'

export interface ThemePalette extends FieldColors {
  surface: string
  surround: string
  stripes: boolean
}

export function palette(board: Pick<Board, 'sport' | 'theme'>): ThemePalette {
  const s = getSport(board.sport)
  if (board.theme === 'white') {
    return {
      surface: '#f6f6f3', surround: '#e4e4df', stripes: false,
      line: '#3b3b3b', red: '#c0392b', blue: '#2a5db0', area: 'rgba(0,0,0,0.06)', net: 'rgba(0,0,0,0.08)', goal: '#3b3b3b',
    }
  }
  if (board.theme === 'chalk') {
    return {
      surface: '#25382e', surround: '#1c2b23', stripes: false,
      line: '#e8eee9', red: '#ff8a80', blue: '#8ab4ff', area: 'rgba(255,255,255,0.07)', net: 'rgba(255,255,255,0.12)', goal: '#e8eee9',
    }
  }
  return {
    surface: s.surface, surround: s.surround, stripes: !!s.stripes,
    line: '#ffffff', red: '#d42a2a', blue: '#1f5fbf', area: 'rgba(255,255,255,0.12)', net: 'rgba(255,255,255,0.35)', goal: '#ffffff',
    ...s.colors,
  }
}

export function Field({ board, view }: { board: Board; view: View }) {
  const s = getSport(board.sport)
  const c = palette(board)
  const clip = 'clip' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const vb = view.vb
  const stripes = []
  if (c.stripes) {
    const n = 14
    const w = s.L / n
    for (let i = 0; i < n; i += 2) stripes.push(<rect key={i} x={i * w} y={0} width={w} height={s.W} fill="rgba(0,0,0,0.07)" />)
  }
  const plain = board.view === 'plain' || s.id === 'blank'
  return (
    <g pointerEvents="none">
      <rect x={vb.x - 1} y={vb.y - 1} width={vb.w + 2} height={vb.h + 2} fill={plain && s.id === 'blank' ? c.surface : c.surround} />
      <g transform={view.fieldTransform}>
        <defs>
          <clipPath id={clip}>
            <rect x={-s.lw} y={-s.lw} width={s.L + 2 * s.lw} height={s.W + 2 * s.lw} rx={s.rx} />
          </clipPath>
        </defs>
        <rect x={0} y={0} width={s.L} height={s.W} rx={s.rx} fill={c.surface} />
        <g clipPath={`url(#${clip})`}>{stripes}</g>
        {!plain && (
          <>
            <g clipPath={`url(#${clip})`}>{s.markings(c, s.lw)}</g>
            {s.extras?.(c, s.lw)}
          </>
        )}
      </g>
    </g>
  )
}
