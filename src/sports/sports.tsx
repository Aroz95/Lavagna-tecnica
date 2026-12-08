import type { ReactNode } from 'react'
import type { SportId } from '../model/types'

// Colori usati per disegnare le linee del campo (dipendono dal tema).
export interface FieldColors {
  line: string
  red: string
  blue: string
  area: string
  net: string
  goal: string
}

export type BallStyle = 'soccer' | 'basket' | 'puck' | 'oval' | 'tennis' | 'volley' | 'shuttle' | 'hockey' | 'lacrosse' | 'floorball' | 'plain'

export interface SportDef {
  id: SportId
  name: string
  emoji: string
  /** lunghezza (x) e larghezza (y) in metri dell'area disegnata */
  L: number
  W: number
  /** margine attorno al campo, in metri */
  margin: number
  surface: string
  surround: string
  stripes?: boolean
  /** raggio campo arrotondato (pista ghiaccio, floorball) */
  rx?: number
  /** colori specifici dello sport per il tema realistico */
  colors?: Partial<FieldColors>
  /** spessore linee in metri */
  lw: number
  /** raggio base di un giocatore, in metri */
  u: number
  ball: BallStyle
  /** righe della formazione: [frazione della lunghezza da 0 a 0.5, numero giocatori] */
  lineup: [number, number][]
  /** segnature del campo, ritagliate dentro il campo */
  markings: (c: FieldColors, lw: number) => ReactNode
  /** elementi fuori dal campo (porte, reti) */
  extras?: (c: FieldColors, lw: number) => ReactNode
}

const D = Math.PI / 180

/** Arco di cerchio come path SVG. Angoli in gradi, 0 = +x, crescono verso +y. */
export function arc(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const x0 = cx + r * Math.cos(a0 * D)
  const y0 = cy + r * Math.sin(a0 * D)
  const x1 = cx + r * Math.cos(a1 * D)
  const y1 = cy + r * Math.sin(a1 * D)
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0
  const sweep = a1 > a0 ? 1 : 0
  return `M${x0} ${y0}A${r} ${r} 0 ${large} ${sweep} ${x1} ${y1}`
}

/** Specchia un gruppo sul lato opposto del campo (lunghezza L). */
function Both({ L, children }: { L: number; children: ReactNode }) {
  return (
    <>
      <g>{children}</g>
      <g transform={`translate(${L} 0) scale(-1 1)`}>{children}</g>
    </>
  )
}

const Dot = ({ x, y, r, fill }: { x: number; y: number; r: number; fill: string }) => (
  <circle cx={x} cy={y} r={r} fill={fill} stroke="none" />
)

/** Area "a D" composta da due quarti di cerchio attorno ai pali e un tratto rettilineo. */
function dArea(cy: number, halfGoal: number, r: number): string {
  return (
    `M0 ${cy - halfGoal - r}` +
    `A${r} ${r} 0 0 1 ${r} ${cy - halfGoal}` +
    `L${r} ${cy + halfGoal}` +
    `A${r} ${r} 0 0 1 0 ${cy + halfGoal + r}`
  )
}

/** Porta vista dall'alto, dietro la linea di fondo (x=0). */
const Goal = ({ cy, w, depth, c, lw, x = 0 }: { cy: number; w: number; depth: number; c: FieldColors; lw: number; x?: number }) => (
  <rect x={x - depth} y={cy - w / 2} width={depth} height={w} fill={c.net} stroke={c.goal} strokeWidth={lw * 1.4} />
)

/** Pali ad H (rugby, GAA) visti dall'alto. */
const Posts = ({ x, cy, w, c, lw }: { x: number; cy: number; w: number; c: FieldColors; lw: number }) => (
  <g>
    <line x1={x} y1={cy - w / 2} x2={x} y2={cy + w / 2} stroke={c.goal} strokeWidth={lw * 2.5} />
    <Dot x={x} y={cy - w / 2} r={lw * 2.5} fill={c.goal} />
    <Dot x={x} y={cy + w / 2} r={lw * 2.5} fill={c.goal} />
  </g>
)

// ---------------------------------------------------------------- calcio
const soccer: SportDef = {
  id: 'soccer', name: 'Calcio', emoji: '⚽',
  L: 105, W: 68, margin: 4, surface: '#3f8f3f', surround: '#367d36', stripes: true,
  lw: 0.18, u: 1.45, ball: 'soccer',
  lineup: [[0.04, 1], [0.18, 4], [0.3, 3], [0.42, 3]],
  markings: (c, lw) => {
    const L = 105, W = 68, cy = W / 2
    return (
      <g stroke={c.line} strokeWidth={lw} fill="none">
        <rect x={0} y={0} width={L} height={W} />
        <line x1={L / 2} y1={0} x2={L / 2} y2={W} />
        <circle cx={L / 2} cy={cy} r={9.15} />
        <Dot x={L / 2} y={cy} r={0.35} fill={c.line} />
        <Both L={L}>
          <rect x={0} y={cy - 20.16} width={16.5} height={40.32} />
          <rect x={0} y={cy - 9.16} width={5.5} height={18.32} />
          <Dot x={11} y={cy} r={0.3} fill={c.line} />
          <path d={arc(11, cy, 9.15, -53.13, 53.13)} />
          <path d={arc(0, 0, 1, 0, 90)} />
          <path d={arc(0, W, 1, -90, 0)} />
        </Both>
      </g>
    )
  },
  extras: (c, lw) => (
    <Both L={105}>
      <Goal cy={34} w={7.32} depth={2} c={c} lw={lw} />
    </Both>
  ),
}

// ---------------------------------------------------------------- calcio a 5
const futsal: SportDef = {
  id: 'futsal', name: 'Calcio a 5', emoji: '🥅',
  L: 40, W: 20, margin: 2, surface: '#2f6db5', surround: '#e07a2f',
  lw: 0.08, u: 0.62, ball: 'soccer',
  lineup: [[0.04, 1], [0.2, 2], [0.38, 2]],
  markings: (c, lw) => {
    const L = 40, W = 20, cy = 10
    return (
      <g stroke={c.line} strokeWidth={lw} fill="none">
        <rect x={0} y={0} width={L} height={W} />
        <line x1={L / 2} y1={0} x2={L / 2} y2={W} />
        <circle cx={L / 2} cy={cy} r={3} />
        <Dot x={L / 2} y={cy} r={0.12} fill={c.line} />
        <Both L={L}>
          <path d={dArea(cy, 1.58, 6)} />
          <Dot x={6} y={cy} r={0.1} fill={c.line} />
          <Dot x={10} y={cy} r={0.1} fill={c.line} />
          <path d={arc(0, 0, 0.25, 0, 90)} />
          <path d={arc(0, W, 0.25, -90, 0)} />
          <line x1={5} y1={0} x2={5} y2={0.4} />
          <line x1={5} y1={W} x2={5} y2={W - 0.4} />
        </Both>
      </g>
    )
  },
  extras: (c, lw) => (
    <Both L={40}>
      <Goal cy={10} w={3} depth={0.9} c={c} lw={lw} />
    </Both>
  ),
}

// ---------------------------------------------------------------- pallamano
const handball: SportDef = {
  id: 'handball', name: 'Pallamano', emoji: '🤾',
  colors: { area: '#e07b39' },
  L: 40, W: 20, margin: 2, surface: '#2d6fb8', surround: '#23578f',
  lw: 0.08, u: 0.62, ball: 'volley',
  lineup: [[0.04, 1], [0.32, 3], [0.42, 3]],
  markings: (c, lw) => {
    const L = 40, W = 20, cy = 10
    return (
      <g stroke={c.line} strokeWidth={lw} fill="none">
        <Both L={L}>
          <path d={dArea(cy, 1.5, 6) + 'L0 ' + (cy - 7.5) + 'Z'} fill={c.area} />
          <path d={dArea(cy, 1.5, 9)} strokeDasharray="0.3 0.3" />
          <line x1={7} y1={cy - 0.5} x2={7} y2={cy + 0.5} />
          <line x1={4} y1={cy - 0.08} x2={4} y2={cy + 0.08} />
        </Both>
        <rect x={0} y={0} width={L} height={W} />
        <line x1={L / 2} y1={0} x2={L / 2} y2={W} />
      </g>
    )
  },
  extras: (c, lw) => (
    <Both L={40}>
      <Goal cy={10} w={3} depth={1} c={c} lw={lw} />
    </Both>
  ),
}

// ---------------------------------------------------------------- basket (FIBA)
const basketball: SportDef = {
  id: 'basketball', name: 'Basket', emoji: '🏀',
  colors: { area: 'rgba(160,60,30,0.55)', red: '#e8590c' },
  L: 28, W: 15, margin: 1.5, surface: '#d9a066', surround: '#b9824d',
  lw: 0.06, u: 0.42, ball: 'basket',
  lineup: [[0.12, 2], [0.28, 2], [0.42, 1]],
  markings: (c, lw) => {
    const L = 28, W = 15, cy = 7.5
    const bx = 1.575
    return (
      <g stroke={c.line} strokeWidth={lw} fill="none">
        <rect x={0} y={0} width={L} height={W} />
        <line x1={L / 2} y1={0} x2={L / 2} y2={W} />
        <circle cx={L / 2} cy={cy} r={1.8} />
        <Both L={L}>
          <rect x={0} y={cy - 2.45} width={5.8} height={4.9} fill={c.area} />
          <path d={arc(5.8, cy, 1.8, -90, 90)} />
          <path d={arc(5.8, cy, 1.8, 90, 270)} strokeDasharray="0.3 0.25" />
          <line x1={0} y1={0.9} x2={2.99} y2={0.9} />
          <line x1={0} y1={W - 0.9} x2={2.99} y2={W - 0.9} />
          <path d={arc(bx, cy, 6.75, -77.9, 77.9)} />
          <path d={arc(bx, cy, 1.25, -90, 90)} />
          <line x1={1.2} y1={cy - 0.9} x2={1.2} y2={cy + 0.9} stroke={c.goal} strokeWidth={lw * 1.6} />
          <circle cx={bx} cy={cy} r={0.23} stroke={c.red} strokeWidth={lw * 1.2} />
        </Both>
      </g>
    )
  },
}

// ---------------------------------------------------------------- hockey su ghiaccio
const icehockey: SportDef = {
  id: 'icehockey', name: 'Hockey su ghiaccio', emoji: '🏒',
  colors: { line: '#56636c', area: '#a9d5f5', goal: '#d42a2a', net: 'rgba(214,42,42,0.15)' },
  L: 60, W: 30, margin: 2, surface: '#eef5fa', surround: '#cfd9e0', rx: 8.5,
  lw: 0.15, u: 0.75, ball: 'puck',
  lineup: [[0.06, 1], [0.25, 2], [0.42, 3]],
  markings: (c, lw) => {
    const L = 60, W = 30, cy = 15
    return (
      <g strokeWidth={lw} fill="none">
        <line x1={L / 2} y1={0} x2={L / 2} y2={W} stroke={c.red} strokeWidth={lw * 2} />
        <circle cx={L / 2} cy={cy} r={4.5} stroke={c.blue} />
        <Dot x={L / 2} y={cy} r={0.3} fill={c.blue} />
        <Both L={L}>
          <line x1={4} y1={0} x2={4} y2={W} stroke={c.red} />
          <line x1={22.5} y1={0} x2={22.5} y2={W} stroke={c.blue} strokeWidth={lw * 2} />
          <path d={arc(4, cy, 1.8, -90, 90) + 'Z'} stroke={c.red} fill={c.area} />
          <circle cx={10} cy={cy - 7} r={4.5} stroke={c.red} />
          <circle cx={10} cy={cy + 7} r={4.5} stroke={c.red} />
          <Dot x={10} y={cy - 7} r={0.3} fill={c.red} />
          <Dot x={10} y={cy + 7} r={0.3} fill={c.red} />
          <Dot x={24} y={cy - 7} r={0.3} fill={c.red} />
          <Dot x={24} y={cy + 7} r={0.3} fill={c.red} />
          <rect x={2.9} y={cy - 0.915} width={1.1} height={1.83} fill={c.net} stroke={c.red} />
        </Both>
        <rect x={0} y={0} width={L} height={W} rx={8.5} stroke={c.line} strokeWidth={lw * 1.5} />
      </g>
    )
  },
}

// ---------------------------------------------------------------- hockey su prato
const fieldhockey: SportDef = {
  id: 'fieldhockey', name: 'Hockey su prato', emoji: '🏑',
  L: 91.4, W: 55, margin: 4, surface: '#2a6fb5', surround: '#2b8a4a',
  lw: 0.2, u: 1.25, ball: 'hockey',
  lineup: [[0.03, 1], [0.17, 4], [0.3, 3], [0.42, 3]],
  markings: (c, lw) => {
    const L = 91.4, W = 55, cy = 27.5
    return (
      <g stroke={c.line} strokeWidth={lw} fill="none">
        <rect x={0} y={0} width={L} height={W} />
        <line x1={L / 2} y1={0} x2={L / 2} y2={W} />
        <Both L={L}>
          <line x1={22.9} y1={0} x2={22.9} y2={W} />
          <path d={dArea(cy, 1.83, 14.63)} />
          <path d={dArea(cy, 1.83, 19.63)} strokeDasharray="0.6 2.4" />
          <Dot x={6.475} y={cy} r={0.25} fill={c.line} />
        </Both>
      </g>
    )
  },
  extras: (c, lw) => (
    <Both L={91.4}>
      <Goal cy={27.5} w={3.66} depth={1.2} c={c} lw={lw} />
    </Both>
  ),
}

// ---------------------------------------------------------------- rugby
const rugby: SportDef = {
  id: 'rugby', name: 'Rugby', emoji: '🏉',
  colors: { area: 'rgba(0,0,0,0.12)' },
  L: 120, W: 70, margin: 4, surface: '#3f8f3f', surround: '#367d36', stripes: true,
  lw: 0.2, u: 1.5, ball: 'oval',
  lineup: [[0.4, 3], [0.36, 4], [0.32, 1], [0.3, 1], [0.27, 1], [0.24, 2], [0.15, 2], [0.1, 1]],
  markings: (c, lw) => {
    const L = 120, W = 70, cy = 35
    const dash = '1.5 3'
    return (
      <g stroke={c.line} strokeWidth={lw} fill="none">
        <rect x={0} y={0} width={L} height={W} />
        <line x1={60} y1={0} x2={60} y2={W} />
        <line x1={59.5} y1={cy} x2={60.5} y2={cy} />
        <Both L={L}>
          <rect x={0} y={0} width={10} height={W} fill={c.area} stroke="none" />
          <line x1={10} y1={0} x2={10} y2={W} strokeWidth={lw * 1.5} />
          <line x1={32} y1={0} x2={32} y2={W} />
          <line x1={50} y1={0} x2={50} y2={W} strokeDasharray={dash} />
        </Both>
        {[5, 15, 55, 65].map((y) => (
          <line key={y} x1={15} y1={y} x2={105} y2={y} strokeDasharray={dash} />
        ))}
      </g>
    )
  },
  extras: (c, lw) => (
    <Both L={120}>
      <Posts x={10} cy={35} w={5.6} c={c} lw={lw} />
    </Both>
  ),
}

// ---------------------------------------------------------------- calcio gaelico / hurling
const gaa: SportDef = {
  id: 'gaa', name: 'Calcio gaelico / Hurling', emoji: '🏐',
  L: 140, W: 85, margin: 4, surface: '#3f8f3f', surround: '#367d36', stripes: true,
  lw: 0.22, u: 1.75, ball: 'volley',
  lineup: [[0.02, 1], [0.09, 3], [0.18, 3], [0.27, 2], [0.36, 3], [0.45, 3]],
  markings: (c, lw) => {
    const L = 140, W = 85, cy = 42.5
    return (
      <g stroke={c.line} strokeWidth={lw} fill="none">
        <rect x={0} y={0} width={L} height={W} />
        <line x1={70} y1={0} x2={70} y2={W} />
        <line x1={69} y1={cy} x2={71} y2={cy} />
        <Both L={L}>
          <line x1={13} y1={0} x2={13} y2={W} />
          <line x1={20} y1={0} x2={20} y2={W} />
          <line x1={45} y1={0} x2={45} y2={W} />
          <rect x={0} y={cy - 7} width={4.5} height={14} />
          <rect x={0} y={cy - 9.5} width={13} height={19} />
          <path d={arc(20, cy, 13, -90, 90)} />
          <Dot x={11} y={cy} r={0.35} fill={c.line} />
        </Both>
      </g>
    )
  },
  extras: (c, lw) => (
    <Both L={140}>
      <Posts x={0} cy={42.5} w={6.5} c={c} lw={lw} />
      <rect x={-1.2} y={42.5 - 3.25} width={1.2} height={6.5} fill={c.net} stroke={c.goal} strokeWidth={lw} />
    </Both>
  ),
}

// ---------------------------------------------------------------- pallavolo
const volleyball: SportDef = {
  id: 'volleyball', name: 'Pallavolo', emoji: '🏐',
  colors: { goal: '#1b1b1b' },
  L: 18, W: 9, margin: 3, surface: '#e07b39', surround: '#2c6aa8',
  lw: 0.05, u: 0.36, ball: 'volley',
  lineup: [[0.12, 3], [0.36, 3]],
  markings: (c, lw) => {
    const L = 18, W = 9
    return (
      <g stroke={c.line} strokeWidth={lw} fill="none">
        <rect x={0} y={0} width={L} height={W} />
        <line x1={6} y1={0} x2={6} y2={W} />
        <line x1={12} y1={0} x2={12} y2={W} />
      </g>
    )
  },
  extras: (c, lw) => (
    <g>
      <line x1={9} y1={-1} x2={9} y2={10} stroke={c.goal} strokeWidth={lw * 3} />
      <Dot x={9} y={-1} r={0.12} fill={c.goal} />
      <Dot x={9} y={10} r={0.12} fill={c.goal} />
    </g>
  ),
}

// ---------------------------------------------------------------- lacrosse
const lacrosse: SportDef = {
  id: 'lacrosse', name: 'Lacrosse', emoji: '🥍',
  colors: { area: 'rgba(255,255,255,0.15)' },
  L: 100, W: 55, margin: 4, surface: '#3f8f3f', surround: '#367d36', stripes: true,
  lw: 0.18, u: 1.3, ball: 'lacrosse',
  lineup: [[0.12, 1], [0.2, 3], [0.38, 3], [0.46, 3]],
  markings: (c, lw) => {
    const L = 100, W = 55, cy = 27.5
    return (
      <g stroke={c.line} strokeWidth={lw} fill="none">
        <rect x={0} y={0} width={L} height={W} />
        <line x1={50} y1={0} x2={50} y2={W} />
        <line x1={49} y1={cy - 1} x2={51} y2={cy + 1} />
        <line x1={49} y1={cy + 1} x2={51} y2={cy - 1} />
        <line x1={40.9} y1={cy - 18.3} x2={59.1} y2={cy - 18.3} />
        <line x1={40.9} y1={cy + 18.3} x2={59.1} y2={cy + 18.3} />
        <Both L={L}>
          <line x1={32} y1={0} x2={32} y2={W} />
          <rect x={0} y={cy - 18.3} width={32} height={36.6} strokeDasharray="1 2" />
          <circle cx={13.7} cy={cy} r={2.74} fill={c.area} />
          <line x1={13.7} y1={cy - 0.915} x2={13.7} y2={cy + 0.915} stroke={c.goal} strokeWidth={lw * 2} />
        </Both>
      </g>
    )
  },
}

// ---------------------------------------------------------------- tennis
const tennis: SportDef = {
  id: 'tennis', name: 'Tennis', emoji: '🎾',
  L: 23.77, W: 10.97, margin: 4, surface: '#3b6ea8', surround: '#4f8f5a',
  lw: 0.05, u: 0.38, ball: 'tennis',
  lineup: [[0.04, 1], [0.38, 1]],
  markings: (c, lw) => {
    const L = 23.77, W = 10.97, cy = W / 2, mid = L / 2
    return (
      <g stroke={c.line} strokeWidth={lw} fill="none">
        <rect x={0} y={0} width={L} height={W} />
        <line x1={0} y1={1.37} x2={L} y2={1.37} />
        <line x1={0} y1={W - 1.37} x2={L} y2={W - 1.37} />
        <line x1={mid - 6.4} y1={1.37} x2={mid - 6.4} y2={W - 1.37} />
        <line x1={mid + 6.4} y1={1.37} x2={mid + 6.4} y2={W - 1.37} />
        <line x1={mid - 6.4} y1={cy} x2={mid + 6.4} y2={cy} />
        <line x1={0} y1={cy} x2={0.15} y2={cy} />
        <line x1={L} y1={cy} x2={L - 0.15} y2={cy} />
      </g>
    )
  },
  extras: (c, lw) => (
    <g>
      <line x1={11.885} y1={-0.914} x2={11.885} y2={11.884} stroke={c.goal} strokeWidth={lw * 2.5} />
      <Dot x={11.885} y={-0.914} r={0.1} fill={c.goal} />
      <Dot x={11.885} y={11.884} r={0.1} fill={c.goal} />
    </g>
  ),
}

// ---------------------------------------------------------------- badminton
const badminton: SportDef = {
  id: 'badminton', name: 'Badminton', emoji: '🏸',
  L: 13.4, W: 6.1, margin: 2, surface: '#2f7d5b', surround: '#6b7075',
  lw: 0.04, u: 0.24, ball: 'shuttle',
  lineup: [[0.15, 1], [0.35, 1]],
  markings: (c, lw) => {
    const L = 13.4, W = 6.1, cy = W / 2, mid = L / 2
    return (
      <g stroke={c.line} strokeWidth={lw} fill="none">
        <rect x={0} y={0} width={L} height={W} />
        <line x1={0} y1={0.46} x2={L} y2={0.46} />
        <line x1={0} y1={W - 0.46} x2={L} y2={W - 0.46} />
        <line x1={mid - 1.98} y1={0} x2={mid - 1.98} y2={W} />
        <line x1={mid + 1.98} y1={0} x2={mid + 1.98} y2={W} />
        <line x1={0.76} y1={0} x2={0.76} y2={W} />
        <line x1={L - 0.76} y1={0} x2={L - 0.76} y2={W} />
        <line x1={0} y1={cy} x2={mid - 1.98} y2={cy} />
        <line x1={mid + 1.98} y1={cy} x2={L} y2={cy} />
      </g>
    )
  },
  extras: (c, lw) => <line x1={6.7} y1={-0.2} x2={6.7} y2={6.3} stroke={c.goal} strokeWidth={lw * 2.5} />,
}

// ---------------------------------------------------------------- padel
const padel: SportDef = {
  id: 'padel', name: 'Padel', emoji: '🎾',
  L: 20, W: 10, margin: 1.5, surface: '#2a5ea8', surround: '#20262e',
  lw: 0.05, u: 0.34, ball: 'tennis',
  lineup: [[0.3, 2]],
  markings: (c, lw) => {
    const L = 20, W = 10, cy = 5
    return (
      <g stroke={c.line} strokeWidth={lw} fill="none">
        <line x1={3.05} y1={0} x2={3.05} y2={W} />
        <line x1={16.95} y1={0} x2={16.95} y2={W} />
        <line x1={3.05} y1={cy} x2={16.95} y2={cy} />
        <rect x={0} y={0} width={L} height={W} stroke="#9fd3ff" strokeWidth={lw * 4} />
      </g>
    )
  },
  extras: (c, lw) => <line x1={10} y1={-0.1} x2={10} y2={10.1} stroke={c.goal} strokeWidth={lw * 2.5} />,
}

// ---------------------------------------------------------------- floorball
const floorball: SportDef = {
  id: 'floorball', name: 'Floorball', emoji: '🏑',
  L: 40, W: 20, margin: 1.5, surface: '#3d7cc9', surround: '#2a4f7c', rx: 3,
  lw: 0.08, u: 0.62, ball: 'floorball',
  lineup: [[0.07, 1], [0.22, 2], [0.4, 3]],
  markings: (c, lw) => {
    const L = 40, W = 20, cy = 10
    return (
      <g stroke={c.line} strokeWidth={lw} fill="none">
        <line x1={20} y1={0} x2={20} y2={W} />
        <Dot x={20} y={cy} r={0.15} fill={c.line} />
        <Both L={L}>
          <rect x={2.85} y={cy - 2.5} width={4} height={5} />
          <rect x={3.5} y={cy - 1.25} width={1} height={2.5} />
          <rect x={2.85} y={cy - 0.8} width={0.65} height={1.6} fill={c.net} stroke={c.goal} />
          <Dot x={3.5} y={1.5} r={0.12} fill={c.line} />
          <Dot x={3.5} y={W - 1.5} r={0.12} fill={c.line} />
        </Both>
        <rect x={0} y={0} width={L} height={W} rx={3} strokeWidth={lw * 1.5} />
      </g>
    )
  },
}

// ---------------------------------------------------------------- football americano
const YD = 0.9144
const americanfootball: SportDef = {
  id: 'americanfootball', name: 'Football americano', emoji: '🏈',
  colors: { area: '#1f4e8c' },
  L: 120 * YD, W: 53.33 * YD, margin: 3, surface: '#3f8f3f', surround: '#367d36', stripes: false,
  lw: 0.15, u: 1.1, ball: 'oval',
  lineup: [[0.44, 5], [0.42, 2], [0.38, 1], [0.33, 1], [0.4, 2]],
  markings: (c, lw) => {
    const L = 120 * YD, W = 53.33 * YD, cy = W / 2
    const lines: ReactNode[] = []
    for (let k = 0; k <= 20; k++) {
      const x = 10 * YD + k * 5 * YD
      lines.push(<line key={'l' + k} x1={x} y1={0} x2={x} y2={W} strokeWidth={k === 0 || k === 20 ? lw * 2 : lw} />)
    }
    for (let yd = 11; yd < 110; yd++) {
      if (yd % 5 === 0) continue
      const x = yd * YD
      lines.push(
        <g key={'h' + yd}>
          <line x1={x} y1={0.2} x2={x} y2={0.8} />
          <line x1={x} y1={W - 0.8} x2={x} y2={W - 0.2} />
          <line x1={x} y1={cy - 2.82 - 0.3} x2={x} y2={cy - 2.82 + 0.3} />
          <line x1={x} y1={cy + 2.82 - 0.3} x2={x} y2={cy + 2.82 + 0.3} />
        </g>,
      )
    }
    const nums: ReactNode[] = []
    for (let k = 1; k <= 9; k++) {
      const x = 10 * YD + k * 10 * YD
      const n = k <= 5 ? k * 10 : (10 - k) * 10
      for (const y of [8, W - 8]) {
        nums.push(
          <text key={`${k}-${y}`} x={x} y={y} fill={c.line} stroke="none" fontSize={2} fontWeight={700} textAnchor="middle" dominantBaseline="central" fontFamily="system-ui, sans-serif">
            {n}
          </text>,
        )
      }
    }
    return (
      <g stroke={c.line} strokeWidth={lw} fill="none">
        <Both L={L}>
          <rect x={0} y={0} width={10 * YD} height={W} fill={c.area} stroke="none" />
        </Both>
        <rect x={0} y={0} width={L} height={W} strokeWidth={lw * 2} />
        {lines}
        {nums}
      </g>
    )
  },
  extras: (c, lw) => (
    <Both L={120 * YD}>
      <Posts x={-0.3} cy={(53.33 * YD) / 2} w={5.64} c={c} lw={lw} />
    </Both>
  ),
}

// ---------------------------------------------------------------- beach soccer
const beachsoccer: SportDef = {
  id: 'beachsoccer', name: 'Beach soccer', emoji: '🏖️',
  colors: { blue: '#2c5aa0' },
  L: 36, W: 27, margin: 2, surface: '#ead59f', surround: '#dcc48a',
  lw: 0.12, u: 0.72, ball: 'soccer',
  lineup: [[0.04, 1], [0.22, 2], [0.4, 2]],
  markings: (c, lw) => {
    const L = 36, W = 27
    return (
      <g stroke={c.blue} strokeWidth={lw} fill="none">
        <rect x={0} y={0} width={L} height={W} />
        <line x1={18} y1={0} x2={18} y2={W} strokeDasharray="0.8 0.8" />
        <Both L={L}>
          <line x1={9} y1={0} x2={9} y2={W} strokeDasharray="0.8 0.8" />
          <Dot x={9} y={-0.4} r={0.3} fill="#f2c200" />
          <Dot x={9} y={W + 0.4} r={0.3} fill="#f2c200" />
        </Both>
      </g>
    )
  },
  extras: (c, lw) => (
    <Both L={36}>
      <Goal cy={13.5} w={5.5} depth={1.5} c={c} lw={lw} />
    </Both>
  ),
}

// ---------------------------------------------------------------- lavagna libera
const blank: SportDef = {
  id: 'blank', name: 'Lavagna libera', emoji: '📋',
  L: 60, W: 40, margin: 0, surface: '#3f8f3f', surround: '#3f8f3f',
  lw: 0.15, u: 1.1, ball: 'plain',
  lineup: [[0.1, 2], [0.25, 2], [0.4, 1]],
  markings: () => null,
}

export const SPORTS: SportDef[] = [
  soccer, futsal, handball, basketball, volleyball, icehockey, fieldhockey, rugby,
  americanfootball, gaa, lacrosse, floorball, beachsoccer, tennis, padel, badminton, blank,
]

const byId = new Map(SPORTS.map((s) => [s.id, s]))
export function getSport(id: string): SportDef {
  return byId.get(id as SportId) ?? soccer
}
