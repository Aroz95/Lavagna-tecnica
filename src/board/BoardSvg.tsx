import { useId, type SVGProps, type Ref } from 'react'
import { getSport } from '../sports/sports'
import type { Board, FramePos } from '../model/types'
import { Field } from './Field'
import { PieceGlyph, pieceColor } from './PieceGlyph'
import { DrawingGlyph, drawingHandles } from './DrawingGlyph'
import { makeView } from './view'

export interface BoardSvgProps {
  board: Board
  positions: Record<string, FramePos>
  /** id del fotogramma i cui disegni sono visibili */
  frameId: string | null
  selectedId?: string | null
  /** posizioni del fotogramma precedente, per mostrare le scie */
  ghosts?: Record<string, FramePos> | null
  /** percorso completo dei movimenti (schema statico per PDF): posizioni di ogni fotogramma */
  paths?: Record<string, FramePos>[] | null
  width?: number
  height?: number
  svgRef?: Ref<SVGSVGElement>
  svgProps?: SVGProps<SVGSVGElement>
}

/** Ordine di disegno: attrezzi sotto, giocatori, palla sopra. */
const LAYER: Record<string, number> = { ladder: 0, ring: 0, disc: 1, minigoal: 1, goal: 1, hurdle: 1, cone: 2, pole: 2, flag: 2, mannequin: 3, player: 4, ball: 5 }

export function BoardSvg({ board, positions, frameId, selectedId, ghosts, paths, width, height, svgRef, svgProps }: BoardSvgProps) {
  const s = getSport(board.sport, board.variant)
  const view = makeView(board)
  const { vb, u } = view
  const visible = board.drawings.filter((d) => d.frame === null || frameId === '*' || d.frame === frameId)
  const pieces = [...board.pieces].sort((a, b) => (LAYER[a.kind] ?? 0) - (LAYER[b.kind] ?? 0))
  const selDrawing = selectedId ? visible.find((d) => d.id === selectedId && !d.pieceIds) : undefined
  const spotId = 'spot' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  /** punti di un collegamento tra pedine, nelle posizioni correnti */
  const linkPts = (ids: string[]) => ids.map((id) => positions[id]).filter(Boolean).map((p) => view.toD(p))
  const under = visible.filter((d) => d.kind === 'rect' || d.kind === 'ellipse' || d.kind === 'shape' || d.kind === 'link')

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
      width={width}
      height={height}
      preserveAspectRatio="xMidYMid meet"
      {...svgProps}
    >
      <defs>
        <radialGradient id={spotId}>
          <stop offset="0" stopColor="#fffbe0" stopOpacity={0.85} />
          <stop offset="0.45" stopColor="#fff3b0" stopOpacity={0.45} />
          <stop offset="1" stopColor="#fff3b0" stopOpacity={0} />
        </radialGradient>
      </defs>
      <Field board={board} view={view} />

      {/* aree e collegamenti sotto, frecce e testi sopra i giocatori */}
      {under.map((d) => (
        <DrawingGlyph key={d.id} d={d} pts={d.pieceIds ? linkPts(d.pieceIds) : d.points.map(view.toD)} u={u} selected={d.id === selectedId} />
      ))}

      {paths &&
        paths.length > 1 &&
        board.pieces.map((p) => {
          const pts = paths.map((f) => f[p.id]).filter(Boolean)
          const moved = pts.some((q) => Math.abs(q.x - pts[0].x) > 0.01 || Math.abs(q.y - pts[0].y) > 0.01)
          if (!moved) return null
          const dp = pts.map((q) => view.toD(q))
          const col = p.kind === 'ball' ? '#ffffff' : '#ffe066'
          return (
            <g key={'t' + p.id} pointerEvents="none" opacity={0.85}>
              <polyline points={dp.map((q) => `${q.x},${q.y}`).join(' ')} fill="none" stroke={col} strokeWidth={u * 0.12} strokeDasharray={`${u * 0.35} ${u * 0.25}`} strokeLinejoin="round" />
              {dp.slice(1).map((q, i) => (
                <circle key={i} cx={q.x} cy={q.y} r={u * (p.kind === 'ball' ? 0.45 : 0.85) * p.size} fill="none" stroke={col} strokeWidth={u * 0.1} />
              ))}
            </g>
          )
        })}

      {pieces.map((p) => {
        if (!p.highlight) return null
        const pos = positions[p.id]
        if (!pos) return null
        const d = view.toD(pos)
        const R = u * p.size
        return p.highlight === 'spot' ? (
          <circle key={'h' + p.id} cx={d.x} cy={d.y} r={R * 2.6} fill={`url(#${spotId})`} pointerEvents="none" />
        ) : (
          <g key={'h' + p.id} pointerEvents="none">
            <circle cx={d.x} cy={d.y} r={R * 1.5} fill="rgba(255,224,102,0.22)" />
            <circle cx={d.x} cy={d.y} r={R * 1.5} fill="none" stroke="#ffe066" strokeWidth={u * 0.16} />
          </g>
        )
      })}

      {ghosts &&
        board.pieces.map((p) => {
          const a = ghosts[p.id]
          const b = positions[p.id]
          if (!a || !b || (Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01)) return null
          const da = view.toD(a), db = view.toD(b)
          return (
            <g key={'g' + p.id} pointerEvents="none" opacity={0.45}>
              <line x1={da.x} y1={da.y} x2={db.x} y2={db.y} stroke="#fff" strokeWidth={u * 0.1} strokeDasharray={`${u * 0.3} ${u * 0.25}`} />
              <circle cx={da.x} cy={da.y} r={u * (p.kind === 'ball' ? 0.5 : 0.9) * p.size} fill="none" stroke="#fff" strokeWidth={u * 0.1} />
            </g>
          )
        })}

      {pieces.map((p) => {
        const pos = positions[p.id]
        if (!pos) return null
        const d = view.toD(pos)
        const R = u * p.size
        const rot = (pos.r ?? p.rotation) + (p.kind === 'player' || p.kind === 'ball' ? 0 : view.rot)
        const isSel = p.id === selectedId
        return (
          <g key={p.id} transform={`translate(${d.x} ${d.y})`} data-pid={p.id} style={{ cursor: 'grab' }}>
            {isSel && <circle r={R * (p.kind === 'goal' || p.kind === 'ladder' ? 2.8 : 1.55)} fill="rgba(0,229,255,0.18)" stroke="#00e5ff" strokeWidth={u * 0.1} strokeDasharray={`${u * 0.3} ${u * 0.2}`} />}
            <g transform={rot ? `rotate(${rot})` : undefined}>
              <PieceGlyph
                piece={p}
                R={R}
                color={pieceColor(p, board.teamColors)}
                ball={s.ball}
                kit={p.kind === 'player' ? board.kits?.[p.team ?? 'A'] : undefined}
                image={p.imageId ? board.images?.[p.imageId] : undefined}
              />
            </g>
            {p.name && board.showNames !== false && (
              <text
                y={R * (board.kits?.[p.team ?? 'A']?.style === 'shirt' ? 1.55 : 1.6)}
                fontSize={u * 0.62}
                fontWeight={700}
                fill="#fff"
                stroke="rgba(0,0,0,0.65)"
                strokeWidth={u * 0.14}
                paintOrder="stroke"
                textAnchor="middle"
                dominantBaseline="central"
                fontFamily="system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
                pointerEvents="none"
              >
                {p.name}
              </text>
            )}
            {/* area di tocco più grande del disegno */}
            <circle r={Math.max(R * 1.2, u * 1.1)} fill="transparent" />
          </g>
        )
      })}

      {visible.filter((d) => !under.includes(d)).map((d) => (
        <DrawingGlyph key={d.id} d={d} pts={d.points.map(view.toD)} ctrl={d.ctrl ? view.toD(d.ctrl) : undefined} u={u} selected={d.id === selectedId} />
      ))}

      {selDrawing &&
        drawingHandles(selDrawing, selDrawing.points.map(view.toD), selDrawing.ctrl ? view.toD(selDrawing.ctrl) : undefined).map((h) => (
          <circle
            key={h.key}
            cx={h.p.x}
            cy={h.p.y}
            r={u * 0.5}
            fill={h.key === 'c' ? '#00e5ff' : '#ffffff'}
            stroke="#0b7285"
            strokeWidth={u * 0.1}
            data-handle={`${selDrawing.id}:${h.key}`}
          />
        ))}
    </svg>
  )
}
