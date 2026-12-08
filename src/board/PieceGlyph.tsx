import { useId } from 'react'
import type { BallStyle } from '../sports/sports'
import type { ImageAsset, Kit, KitPattern, Piece, PieceKind, Team } from '../model/types'

export const PIECE_DEFAULT_COLOR: Record<PieceKind, string> = {
  player: '#d62828',
  ball: '#ffffff',
  cone: '#ff7a00',
  disc: '#ffcc00',
  pole: '#ffd400',
  minigoal: '#ffffff',
  goal: '#ffffff',
  ladder: '#ffd400',
  hurdle: '#ff3b30',
  mannequin: '#1e3a8a',
  flag: '#ff3b30',
  ring: '#ff2d55',
  image: '#ffffff',
}

export function pieceColor(p: Piece, teamColors: Record<Team, string>): string {
  if (p.color) return p.color
  if (p.kind === 'player') return teamColors[p.team ?? 'A']
  return PIECE_DEFAULT_COLOR[p.kind]
}

/** Colore del testo leggibile sopra uno sfondo. */
export function textOn(hex: string): string {
  const h = hex.replace('#', '')
  if (h.length < 6) return '#fff'
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return 0.299 * r + 0.587 * g + 0.114 * b > 165 ? '#111' : '#fff'
}

function Ball({ R, style }: { R: number; style: BallStyle }) {
  const r = R * 0.55
  const sw = r * 0.12
  switch (style) {
    case 'soccer':
      return (
        <g>
          <circle r={r} fill="#fff" stroke="#111" strokeWidth={sw} />
          <polygon
            points={[0, 1, 2, 3, 4].map((i) => { const a = (i * 72 - 90) * Math.PI / 180; return `${Math.cos(a) * r * 0.42},${Math.sin(a) * r * 0.42}` }).join(' ')}
            fill="#111"
          />
        </g>
      )
    case 'basket':
      return (
        <g>
          <circle r={r} fill="#e8701a" stroke="#3a1a05" strokeWidth={sw} />
          <line x1={-r} y1={0} x2={r} y2={0} stroke="#3a1a05" strokeWidth={sw} />
          <line x1={0} y1={-r} x2={0} y2={r} stroke="#3a1a05" strokeWidth={sw} />
          <path d={`M${-r * 0.7} ${-r * 0.7}Q0 0 ${-r * 0.7} ${r * 0.7}M${r * 0.7} ${-r * 0.7}Q0 0 ${r * 0.7} ${r * 0.7}`} fill="none" stroke="#3a1a05" strokeWidth={sw} />
        </g>
      )
    case 'puck':
      return <circle r={r * 0.8} fill="#111" stroke="#555" strokeWidth={sw} />
    case 'oval':
      return (
        <g>
          <ellipse rx={r * 1.25} ry={r * 0.8} fill="#8b4513" stroke="#3a1a05" strokeWidth={sw} />
          <line x1={-r * 0.45} y1={0} x2={r * 0.45} y2={0} stroke="#fff" strokeWidth={sw} />
          {[-0.3, 0, 0.3].map((k) => (
            <line key={k} x1={r * k} y1={-r * 0.18} x2={r * k} y2={r * 0.18} stroke="#fff" strokeWidth={sw * 0.8} />
          ))}
        </g>
      )
    case 'waterpolo':
      return (
        <g>
          <circle r={r * 0.9} fill="#ffd43b" stroke="#1c3f94" strokeWidth={sw} />
          <path d={`M${-r * 0.9} 0Q0 ${-r * 0.5} ${r * 0.9} 0M${-r * 0.6} ${-r * 0.65}Q0 ${r * 0.1} ${r * 0.6} ${-r * 0.65}M${-r * 0.6} ${r * 0.65}Q0 ${-r * 0.1} ${r * 0.6} ${r * 0.65}`} fill="none" stroke="#1c3f94" strokeWidth={sw * 1.2} />
        </g>
      )
    case 'tennis':
      return (
        <g>
          <circle r={r * 0.8} fill="#d7f02a" stroke="#6b7a10" strokeWidth={sw} />
          <path d={`M${-r * 0.8} 0Q0 ${-r * 0.6} ${r * 0.8} 0`} fill="none" stroke="#fff" strokeWidth={sw} />
        </g>
      )
    case 'volley':
      return (
        <g>
          <circle r={r} fill="#fff" stroke="#1b3a8a" strokeWidth={sw} />
          <path d={`M0 ${-r}Q${r * 0.2} 0 0 ${r}M${-r} 0Q0 ${r * 0.3} ${r} 0`} fill="none" stroke="#f2c200" strokeWidth={sw * 2} />
        </g>
      )
    case 'shuttle':
      return (
        <g>
          <path d={`M${-r * 0.3} ${-r * 0.2}L${-r} ${-r}L${r} ${-r}L${r * 0.3} ${-r * 0.2}Z`} fill="#fff" stroke="#888" strokeWidth={sw} />
          <circle cy={r * 0.15} r={r * 0.4} fill="#fff" stroke="#888" strokeWidth={sw} />
        </g>
      )
    case 'hockey':
    case 'lacrosse':
      return <circle r={r * 0.7} fill={style === 'lacrosse' ? '#f5f5f5' : '#ffffff'} stroke="#111" strokeWidth={sw} />
    case 'floorball':
      return (
        <g>
          <circle r={r * 0.75} fill="#fff" stroke="#111" strokeWidth={sw} />
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <circle key={a} cx={Math.cos((a * Math.PI) / 180) * r * 0.42} cy={Math.sin((a * Math.PI) / 180) * r * 0.42} r={r * 0.12} fill="#999" />
          ))}
        </g>
      )
    default:
      return <circle r={r} fill="#fff" stroke="#111" strokeWidth={sw} />
  }
}

// Sagoma di una maglia (unità = R).
const SHIRT = 'M-0.36 -0.96Q0 -0.68 0.36 -0.96L0.96 -0.72L1.18 -0.12L0.74 0L0.74 0.98L-0.74 0.98L-0.74 0L-1.18 -0.12L-0.96 -0.72Z'
const SLEEVES = 'M0.36 -0.96L0.96 -0.72L1.18 -0.12L0.74 0L0.6 -0.55ZM-0.36 -0.96L-0.96 -0.72L-1.18 -0.12L-0.74 0L-0.6 -0.55Z'

function Pattern({ pattern, color }: { pattern: KitPattern; color: string }) {
  switch (pattern) {
    case 'stripes':
      return <g fill={color}>{[-0.9, -0.45, 0, 0.45, 0.9].map((x) => <rect key={x} x={x - 0.1} y={-1.2} width={0.2} height={2.4} />)}</g>
    case 'hoops':
      return <g fill={color}>{[-0.7, -0.2, 0.3, 0.8].map((y) => <rect key={y} x={-1.3} y={y - 0.12} width={2.6} height={0.24} />)}</g>
    case 'halves':
      return <rect x={-1.3} y={-1.2} width={1.3} height={2.4} fill={color} />
    case 'sash':
      return <path d="M-1.3 -0.75L-0.95 -1.2L1.3 0.8L1 1.2Z" fill={color} />
    case 'sleeves':
      return <path d={SLEEVES} fill={color} />
    case 'chevron':
      return <path d="M-1.3 -0.6L0 0.2L1.3 -0.6L1.3 -0.2L0 0.6L-1.3 -0.2Z" fill={color} />
    default:
      return null
  }
}

/** Pedina giocatore: disco o maglia, con fantasia e numero. */
function Player({ R, color, kit, label }: { R: number; color: string; kit?: Kit; label: string }) {
  const id = 'k' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const style = kit?.style ?? 'disc'
  const pattern = kit?.pattern ?? 'plain'
  const sec = kit?.secondary ?? '#ffffff'
  const fs = label.length > 2 ? 0.75 : 1
  const numFill = pattern === 'plain' || pattern === 'sleeves' ? (Math.abs(lum(sec) - lum(color)) > 60 ? sec : textOn(color)) : '#ffffff'
  const shape = style === 'shirt' ? <path d={SHIRT} /> : <circle r={1} />
  return (
    <g transform={`scale(${R})`}>
      <defs>
        <clipPath id={id}>{shape}</clipPath>
      </defs>
      {style === 'shirt' ? <path d={SHIRT} fill={color} /> : <circle r={1} fill={color} />}
      {pattern !== 'plain' && (
        <g clipPath={`url(#${id})`}>
          <Pattern pattern={pattern} color={sec} />
        </g>
      )}
      {style === 'shirt' ? (
        <path d={SHIRT} fill="none" stroke="#fff" strokeWidth={0.1} strokeLinejoin="round" />
      ) : (
        <circle r={1} fill="none" stroke="#fff" strokeWidth={0.13} />
      )}
      {label && (
        <text
          y={style === 'shirt' ? 0.12 : 0.04}
          fontSize={fs * (style === 'shirt' ? 0.9 : 1.05)}
          fontWeight={800}
          fill={numFill}
          stroke={numFill === '#ffffff' && pattern !== 'plain' ? 'rgba(0,0,0,0.6)' : 'none'}
          strokeWidth={0.12}
          paintOrder="stroke"
          textAnchor="middle"
          dominantBaseline="central"
          fontFamily="system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
        >
          {label}
        </text>
      )}
    </g>
  )
}

function lum(hex: string): number {
  const h = hex.replace('#', '')
  if (h.length < 6) return 255
  return 0.299 * parseInt(h.slice(0, 2), 16) + 0.587 * parseInt(h.slice(2, 4), 16) + 0.114 * parseInt(h.slice(4, 6), 16)
}

/** Disegno di un pezzo centrato in (0,0), raggio base R. */
export function PieceGlyph({ piece, R, color, ball, kit, image }: { piece: Piece; R: number; color: string; ball: BallStyle; kit?: Kit; image?: ImageAsset }) {
  const sw = R * 0.1
  switch (piece.kind) {
    case 'player':
      return <Player R={R} color={color} kit={kit} label={piece.label ?? ''} />
    case 'image': {
      if (!image) return <rect x={-R} y={-R} width={2 * R} height={2 * R} fill="rgba(255,255,255,0.3)" stroke="#fff" strokeWidth={sw * 0.5} strokeDasharray={`${R * 0.2}`} />
      const k = (R * 2.4) / Math.max(image.w, image.h)
      const w = image.w * k, h = image.h * k
      return <image href={image.src} x={-w / 2} y={-h / 2} width={w} height={h} />
    }
    case 'ball':
      return <Ball R={R} style={ball} />
    case 'cone':
      return (
        <g>
          <ellipse cy={R * 0.55} rx={R * 0.75} ry={R * 0.2} fill="rgba(0,0,0,0.25)" />
          <path d={`M0 ${-R * 0.75}L${R * 0.55} ${R * 0.55}L${-R * 0.55} ${R * 0.55}Z`} fill={color} stroke="#000" strokeOpacity={0.35} strokeWidth={sw * 0.6} strokeLinejoin="round" />
          <path d={`M${-R * 0.22} ${-R * 0.15}L${R * 0.22} ${-R * 0.15}L${R * 0.3} ${R * 0.05}L${-R * 0.3} ${R * 0.05}Z`} fill="#fff" />
        </g>
      )
    case 'disc':
      return (
        <g>
          <circle r={R * 0.55} fill={color} stroke="#000" strokeOpacity={0.3} strokeWidth={sw * 0.6} />
          <circle r={R * 0.2} fill="#000" fillOpacity={0.25} />
        </g>
      )
    case 'pole':
      return (
        <g>
          <ellipse cy={R * 1.1} rx={R * 0.35} ry={R * 0.12} fill="rgba(0,0,0,0.3)" />
          <rect x={-R * 0.12} y={-R * 1.1} width={R * 0.24} height={R * 2.2} rx={R * 0.1} fill={color} stroke="#000" strokeOpacity={0.35} strokeWidth={sw * 0.5} />
        </g>
      )
    case 'minigoal':
    case 'goal': {
      const w = piece.kind === 'goal' ? R * 4 : R * 2.4
      const d = piece.kind === 'goal' ? R * 1.5 : R * 1
      const lines = []
      for (let x = -w / 2 + d / 3; x < w / 2; x += d / 3) lines.push(<line key={'v' + x} x1={x} y1={-d / 2} x2={x} y2={d / 2} />)
      for (let y = -d / 2 + d / 3; y < d / 2; y += d / 3) lines.push(<line key={'h' + y} x1={-w / 2} y1={y} x2={w / 2} y2={y} />)
      return (
        <g>
          <rect x={-w / 2} y={-d / 2} width={w} height={d} fill="rgba(255,255,255,0.25)" />
          <g stroke={color} strokeOpacity={0.6} strokeWidth={sw * 0.4}>{lines}</g>
          <path d={`M${-w / 2} ${d / 2}L${-w / 2} ${-d / 2}L${w / 2} ${-d / 2}L${w / 2} ${d / 2}`} fill="none" stroke={color} strokeWidth={sw * 1.6} strokeLinecap="round" />
        </g>
      )
    }
    case 'ladder': {
      const w = R * 5, h = R * 1.2
      const rungs = []
      for (let i = 0; i <= 6; i++) {
        const x = -w / 2 + (w * i) / 6
        rungs.push(<line key={i} x1={x} y1={-h / 2} x2={x} y2={h / 2} />)
      }
      return (
        <g stroke={color} strokeWidth={sw * 1.2} strokeLinecap="round">
          <line x1={-w / 2} y1={-h / 2} x2={w / 2} y2={-h / 2} />
          <line x1={-w / 2} y1={h / 2} x2={w / 2} y2={h / 2} />
          {rungs}
        </g>
      )
    }
    case 'hurdle':
      return (
        <g>
          <path d={`M${-R * 0.9} ${R * 0.5}L${-R * 0.9} ${-R * 0.4}Q${-R * 0.9} ${-R * 0.6} ${-R * 0.7} ${-R * 0.6}L${R * 0.7} ${-R * 0.6}Q${R * 0.9} ${-R * 0.6} ${R * 0.9} ${-R * 0.4}L${R * 0.9} ${R * 0.5}`} fill="none" stroke={color} strokeWidth={sw * 2.2} strokeLinecap="round" />
        </g>
      )
    case 'mannequin':
      return (
        <g>
          <ellipse cy={R * 1.05} rx={R * 0.6} ry={R * 0.15} fill="rgba(0,0,0,0.3)" />
          <rect x={-R * 0.45} y={-R * 0.6} width={R * 0.9} height={R * 1.6} rx={R * 0.35} fill={color} stroke="#fff" strokeWidth={sw * 0.6} />
          <circle cy={-R * 0.85} r={R * 0.35} fill={color} stroke="#fff" strokeWidth={sw * 0.6} />
        </g>
      )
    case 'flag':
      return (
        <g>
          <line x1={-R * 0.3} y1={R * 0.9} x2={-R * 0.3} y2={-R * 0.9} stroke="#333" strokeWidth={sw} strokeLinecap="round" />
          <path d={`M${-R * 0.3} ${-R * 0.9}L${R * 0.7} ${-R * 0.55}L${-R * 0.3} ${-R * 0.2}Z`} fill={color} />
        </g>
      )
    case 'ring':
      return <circle r={R * 0.9} fill="none" stroke={color} strokeWidth={sw * 1.6} />
  }
}
