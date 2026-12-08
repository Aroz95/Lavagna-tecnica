import type { Drawing, Pt } from '../model/types'
import { arrowHead, curveMid, pathD, qTan, trimEnd, wavyPath, mid } from './geometry'

/**
 * Disegna una annotazione. I punti devono essere già in coordinate di disegno.
 * u = unità base (raggio giocatore) per scalare spessori e dimensioni.
 */
export function DrawingGlyph({ d, pts, ctrl, u, selected }: { d: Drawing; pts: Pt[]; ctrl?: Pt; u: number; selected?: boolean }) {
  const w = u * 0.17 * d.width
  const hit = { 'data-did': d.id } as Record<string, string>
  const hitW = Math.max(w * 6, u * 1.1)
  const sel = selected ? { filter: 'drop-shadow(0 0 0.25px #00e5ff)' } : undefined

  switch (d.kind) {
    case 'pass':
    case 'run':
    case 'dribble':
    case 'shot':
    case 'line': {
      const [p0, p1] = pts
      if (!p0 || !p1) return null
      const head = u * 0.75 * Math.sqrt(d.width)
      const cc = ctrl ?? mid(p0, p1)
      const end = d.arrowEnd ? trimEnd(p0, ctrl, p1, head * 0.8) : p1
      const tEnd = qTan(p0, cc, p1, 1)
      const tStart = qTan(p0, cc, p1, 0)
      const start = d.arrowStart ? trimEnd(p1, ctrl, p0, head * 0.8) : p0
      let body
      if (d.kind === 'dribble') {
        body = <path d={wavyPath(start, ctrl, end, u * 0.28, u * 1.3, 0)} fill="none" stroke={d.color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
      } else if (d.kind === 'shot') {
        body = (
          <g>
            <path d={pathD(start, ctrl, end)} fill="none" stroke={d.color} strokeWidth={w * 3} strokeLinecap="butt" />
            <path d={pathD(start, ctrl, end)} fill="none" stroke="#ffffff" strokeWidth={w * 1.1} strokeLinecap="butt" />
          </g>
        )
      } else {
        body = (
          <path
            d={pathD(start, ctrl, end)}
            fill="none"
            stroke={d.color}
            strokeWidth={w}
            strokeLinecap="round"
            strokeDasharray={d.kind === 'pass' ? `${u * 0.55} ${u * 0.4}` : undefined}
          />
        )
      }
      return (
        <g style={sel}>
          <path d={pathD(p0, ctrl, p1)} fill="none" stroke="transparent" strokeWidth={hitW} {...hit} />
          {body}
          {d.arrowEnd && <path d={arrowHead(p1, tEnd, head)} fill={d.color} {...hit} />}
          {d.arrowStart && <path d={arrowHead(p0, { x: -tStart.x, y: -tStart.y }, head)} fill={d.color} {...hit} />}
        </g>
      )
    }
    case 'rect':
    case 'ellipse': {
      const [a, b] = pts
      if (!a || !b) return null
      const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y)
      const rw = Math.abs(a.x - b.x), rh = Math.abs(a.y - b.y)
      const common = { fill: d.color, fillOpacity: 0.28, stroke: d.color, strokeWidth: w * 0.8, ...hit }
      return (
        <g style={sel}>
          {d.kind === 'rect' ? (
            <rect x={x} y={y} width={rw} height={rh} rx={u * 0.2} {...common} />
          ) : (
            <ellipse cx={x + rw / 2} cy={y + rh / 2} rx={rw / 2} ry={rh / 2} {...common} />
          )}
          {d.text && (
            <text x={x + rw / 2} y={y + rh / 2} fontSize={u * 0.6} fontWeight={700} fill="#fff" stroke="rgba(0,0,0,0.55)" strokeWidth={u * 0.08} paintOrder="stroke" textAnchor="middle" dominantBaseline="central" fontFamily="system-ui, sans-serif" pointerEvents="none">
              {d.text}
            </text>
          )}
        </g>
      )
    }
    case 'text': {
      const p = pts[0]
      if (!p) return null
      const fs = u * 1.15 * d.width
      const lines = (d.text ?? '').split('\n')
      return (
        <g style={sel}>
          <text
            x={p.x}
            y={p.y}
            fontSize={fs}
            fontWeight={700}
            fill={d.color}
            stroke="rgba(0,0,0,0.55)"
            strokeWidth={fs * 0.12}
            paintOrder="stroke"
            textAnchor="middle"
            fontFamily="system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
            {...hit}
          >
            {lines.map((l, i) => (
              <tspan key={i} x={p.x} dy={i === 0 ? fs * (0.35 - (lines.length - 1) * 0.6) : fs * 1.2}>
                {l || ' '}
              </tspan>
            ))}
          </text>
        </g>
      )
    }
    case 'link':
    case 'shape': {
      if (pts.length < 2) return null
      const closed = d.kind === 'shape' && pts.length > 2
      const dd = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(3)} ${p.y.toFixed(3)}`).join('') + (closed ? 'Z' : '')
      return (
        <g style={sel}>
          {closed && <path d={dd} fill={d.color} fillOpacity={0.25} stroke="none" {...hit} />}
          <path d={dd} fill="none" stroke="transparent" strokeWidth={hitW} {...hit} />
          <path d={dd} fill="none" stroke={d.color} strokeWidth={w * 0.9} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={d.dashed ? `${u * 0.45} ${u * 0.3}` : undefined} />
        </g>
      )
    }
    case 'pen': {
      if (pts.length < 2) return null
      const dd = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(3)} ${p.y.toFixed(3)}`).join('')
      return (
        <g style={sel}>
          <path d={dd} fill="none" stroke="transparent" strokeWidth={hitW} strokeLinecap="round" {...hit} />
          <path d={dd} fill="none" stroke={d.color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )
    }
  }
}

/** Maniglie di modifica di un disegno selezionato (coordinate di disegno). */
export function drawingHandles(d: Drawing, pts: Pt[], ctrl: Pt | undefined): { key: string; p: Pt }[] {
  switch (d.kind) {
    case 'pass':
    case 'run':
    case 'dribble':
    case 'shot':
    case 'line':
      return [
        { key: '0', p: pts[0] },
        { key: '1', p: pts[1] },
        { key: 'c', p: curveMid(pts[0], ctrl, pts[1]) },
      ]
    case 'rect':
    case 'ellipse':
      return [
        { key: '0', p: pts[0] },
        { key: '1', p: pts[1] },
      ]
    default:
      return []
  }
}
