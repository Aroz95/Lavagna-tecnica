import { useId } from 'react'
import { getSport, type FieldColors } from '../sports/sports'
import type { Board, Overlay } from '../model/types'
import type { SportDef } from '../sports/sports'
import type { View } from './view'

export interface ThemePalette extends FieldColors {
  surface: string
  surround: string
  stripes: boolean
}

export function palette(board: Pick<Board, 'sport' | 'theme' | 'variant'>): ThemePalette {
  const s = getSport(board.sport, board.variant)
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
  const s = getSport(board.sport, board.variant)
  const c = palette(board)
  const clip = 'clip' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const vb = view.vb
  const stripes = []
  if (c.stripes) {
    const n = 14
    const w = s.L / n
    for (let i = 0; i < n; i += 2) stripes.push(<rect key={i} x={i * w} y={0} width={w} height={s.W} fill="rgba(0,0,0,0.07)" />)
  }
  const bg = board.background && board.images?.[board.background.imageId]
  const plain = board.view === 'plain' || s.id === 'blank' || (!!bg && board.background!.hideLines)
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
        <g clipPath={`url(#${clip})`}>
          {stripes}
          {bg && (
            <image href={bg.src} x={0} y={0} width={s.L} height={s.W} preserveAspectRatio="xMidYMid slice" opacity={board.background!.opacity} />
          )}
        </g>
        {board.overlay && board.overlay !== 'none' && <OverlayLines s={s} overlay={board.overlay} color={c.line} u={view.u} />}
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

/** Griglie tattiche: terzi, corridoi, zone, griglia numerata. */
function OverlayLines({ s, overlay, color, u }: { s: SportDef; overlay: Overlay; color: string; u: number }) {
  const { L, W } = s
  const lw = s.lw * 0.9
  const dash = `${u * 0.4} ${u * 0.35}`
  const els = []
  const thirds = overlay === 'thirds' || overlay === 'zones'
  const channels = overlay === 'channels' || overlay === 'zones'
  if (thirds) for (const x of [L / 3, (2 * L) / 3]) els.push(<line key={'t' + x} x1={x} y1={0} x2={x} y2={W} />)
  if (channels) for (const y of s.channels ?? [W / 5, (2 * W) / 5, (3 * W) / 5, (4 * W) / 5]) els.push(<line key={'c' + y} x1={0} y1={y} x2={L} y2={y} />)
  if (overlay === 'grid') {
    for (let i = 1; i < 6; i++) els.push(<line key={'gx' + i} x1={(L * i) / 6} y1={0} x2={(L * i) / 6} y2={W} />)
    for (let j = 1; j < 3; j++) els.push(<line key={'gy' + j} x1={0} y1={(W * j) / 3} x2={L} y2={(W * j) / 3} />)
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 3; j++)
        els.push(
          <text key={`n${i}-${j}`} x={(L * (i + 0.5)) / 6} y={(W * (j + 0.5)) / 3} fontSize={u * 1.6} fill={color} fillOpacity={0.28} stroke="none" fontWeight={800} textAnchor="middle" dominantBaseline="central" fontFamily="system-ui, sans-serif">
            {i * 3 + j + 1}
          </text>,
        )
  }
  return (
    <g stroke={color} strokeOpacity={0.6} strokeWidth={lw} strokeDasharray={overlay === 'grid' ? undefined : dash} fill="none">
      {els}
    </g>
  )
}
