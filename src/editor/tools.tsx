import type { DrawingKind, Piece, PieceKind, Team } from '../model/types'
import { PieceGlyph, PIECE_DEFAULT_COLOR } from '../board/PieceGlyph'
import { DrawingGlyph } from '../board/DrawingGlyph'
import { newDrawing } from '../model/factory'
import type { BallStyle } from '../sports/sports'

export type ToolGroup = 'players' | 'equipment' | 'draw'

export type Tool =
  | { id: string; type: 'select'; label: string }
  | { id: string; type: 'erase'; label: string }
  | { id: string; type: 'piece'; label: string; kind: PieceKind; team?: Team }
  | { id: string; type: 'draw'; label: string; kind: DrawingKind }

export const SELECT: Tool = { id: 'select', type: 'select', label: 'Sposta' }
export const ERASE: Tool = { id: 'erase', type: 'erase', label: 'Cancella' }

export const TOOLS: Record<ToolGroup, Tool[]> = {
  players: [
    { id: 'pA', type: 'piece', label: 'Squadra A', kind: 'player', team: 'A' },
    { id: 'pB', type: 'piece', label: 'Squadra B', kind: 'player', team: 'B' },
    { id: 'pC', type: 'piece', label: 'Jolly / Portiere', kind: 'player', team: 'C' },
    { id: 'pN', type: 'piece', label: 'Allenatore', kind: 'player', team: 'N' },
    { id: 'ball', type: 'piece', label: 'Palla', kind: 'ball' },
  ],
  equipment: [
    { id: 'cone', type: 'piece', label: 'Cono', kind: 'cone' },
    { id: 'disc', type: 'piece', label: 'Cinesino', kind: 'disc' },
    { id: 'pole', type: 'piece', label: 'Paletto', kind: 'pole' },
    { id: 'minigoal', type: 'piece', label: 'Porticina', kind: 'minigoal' },
    { id: 'goal', type: 'piece', label: 'Porta', kind: 'goal' },
    { id: 'ladder', type: 'piece', label: 'Scaletta', kind: 'ladder' },
    { id: 'hurdle', type: 'piece', label: 'Ostacolo', kind: 'hurdle' },
    { id: 'mannequin', type: 'piece', label: 'Sagoma', kind: 'mannequin' },
    { id: 'flag', type: 'piece', label: 'Bandierina', kind: 'flag' },
    { id: 'ring', type: 'piece', label: 'Cerchio', kind: 'ring' },
  ],
  draw: [
    { id: 'pass', type: 'draw', label: 'Passaggio', kind: 'pass' },
    { id: 'run', type: 'draw', label: 'Movimento', kind: 'run' },
    { id: 'dribble', type: 'draw', label: 'Conduzione', kind: 'dribble' },
    { id: 'shot', type: 'draw', label: 'Tiro', kind: 'shot' },
    { id: 'line', type: 'draw', label: 'Linea', kind: 'line' },
    { id: 'rect', type: 'draw', label: 'Zona', kind: 'rect' },
    { id: 'ellipse', type: 'draw', label: 'Zona ovale', kind: 'ellipse' },
    { id: 'text', type: 'draw', label: 'Testo', kind: 'text' },
    { id: 'pen', type: 'draw', label: 'Penna', kind: 'pen' },
  ],
}

export const GROUP_LABEL: Record<ToolGroup, string> = { players: 'Giocatori', equipment: 'Attrezzi', draw: 'Disegno' }

/** Anteprima grafica dello strumento (24x24 circa). */
export function ToolIcon({ tool, teamColors, ball, drawColor }: { tool: Tool; teamColors: Record<Team, string>; ball: BallStyle; drawColor: string }) {
  if (tool.type === 'piece') {
    const piece: Piece = { id: 'x', kind: tool.kind, team: tool.team, size: 1, rotation: 0, label: tool.kind === 'player' ? (tool.team === 'N' ? 'A' : tool.team === 'C' ? '1' : '') : undefined }
    const color = tool.kind === 'player' ? teamColors[tool.team ?? 'A'] : PIECE_DEFAULT_COLOR[tool.kind]
    const scale = tool.kind === 'goal' ? 0.45 : tool.kind === 'ladder' ? 0.36 : tool.kind === 'minigoal' ? 0.7 : 1
    return (
      <svg viewBox="-12 -12 24 24" width={30} height={30} aria-hidden>
        <g transform={`scale(${scale * 9})`}>
          <PieceGlyph piece={piece} R={1} color={color} ball={ball} />
        </g>
      </svg>
    )
  }
  if (tool.type === 'draw') {
    const pts = tool.kind === 'text' ? [{ x: 0, y: 2 }] : tool.kind === 'pen' ? [{ x: -9, y: 5 }, { x: -4, y: -4 }, { x: 1, y: 3 }, { x: 5, y: -5 }, { x: 9, y: 2 }] : tool.kind === 'rect' || tool.kind === 'ellipse' ? [{ x: -9, y: -6 }, { x: 9, y: 6 }] : [{ x: -9, y: 7 }, { x: 9, y: -7 }]
    const d = newDrawing(tool.kind, pts, drawColor, null)
    if (tool.kind === 'text') d.text = 'Aa'
    return (
      <svg viewBox="-12 -12 24 24" width={30} height={30} aria-hidden>
        <DrawingGlyph d={d} pts={pts} u={tool.kind === 'text' ? 9 : 6} />
      </svg>
    )
  }
  if (tool.type === 'erase') {
    return (
      <svg viewBox="0 0 24 24" width={26} height={26} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden>
        <path d="M15 4l6 6-9 9H6l-3-3z M9 10l6 6 M10 19h11" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" width={26} height={26} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden>
      <path d="M6 3l12 9-5 1 3 6-2 1-3-6-4 3z" fill="currentColor" fillOpacity={0.15} />
    </svg>
  )
}
