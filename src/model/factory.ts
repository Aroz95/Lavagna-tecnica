import { getSport } from '../sports/sports'
import type { Board, Drawing, DrawingKind, Frame, Piece, PieceKind, Project, Pt, SportId, Team } from './types'

export function uid(prefix = ''): string {
  return prefix + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)
}

export const DEFAULT_TEAM_COLORS: Record<Team, string> = {
  A: '#d62828',
  B: '#1d4ed8',
  C: '#f2c200',
  N: '#1f2328',
}

export const DEFAULT_FRAME_MS = 1200

export function newFrame(positions: Frame['positions'] = {}, duration = DEFAULT_FRAME_MS): Frame {
  return { id: uid('f'), duration, positions }
}

export function newBoard(sport: SportId, name?: string): Board {
  return {
    id: uid('b'),
    name: name ?? getSport(sport).name,
    sport,
    view: 'full',
    orientation: 'auto',
    theme: 'real',
    teamColors: { ...DEFAULT_TEAM_COLORS },
    pieces: [],
    drawings: [],
    frames: [newFrame()],
    notes: '',
  }
}

export function newProject(name: string, sport: SportId): Project {
  const now = Date.now()
  return { id: uid('p'), name, createdAt: now, updatedAt: now, boards: [newBoard(sport)] }
}

export function newPiece(kind: PieceKind, team?: Team, label?: string): Piece {
  return { id: uid('k'), kind, team, label, size: 1, rotation: 0 }
}

const ARROW_KINDS: DrawingKind[] = ['pass', 'run', 'dribble', 'shot']

export function newDrawing(kind: DrawingKind, points: Pt[], color: string, frame: string | null): Drawing {
  return {
    id: uid('d'),
    kind,
    points,
    color,
    width: 1,
    frame,
    arrowEnd: ARROW_KINDS.includes(kind),
    text: kind === 'text' ? 'Testo' : undefined,
  }
}

/** Prossimo numero libero per i giocatori di una squadra. */
export function nextNumber(board: Board, team: Team): string {
  const used = new Set(board.pieces.filter((p) => p.kind === 'player' && p.team === team).map((p) => p.label))
  let n = 1
  while (used.has(String(n))) n++
  return String(n)
}

/** Posizioni di formazione per una squadra, in coordinate del campo. */
export function lineupPositions(sport: SportId, team: 'A' | 'B'): Pt[] {
  const s = getSport(sport)
  const out: Pt[] = []
  for (const [fx, n] of s.lineup) {
    for (let i = 0; i < n; i++) {
      const fy = (i + 1) / (n + 1)
      const x = fx * s.L
      out.push({ x: team === 'A' ? x : s.L - x, y: fy * s.W })
    }
  }
  return out
}

/** Aggiunge un pezzo a tutti i fotogrammi nella stessa posizione. */
export function addPieceToBoard(board: Board, piece: Piece, at: Pt): Board {
  return {
    ...board,
    pieces: [...board.pieces, piece],
    frames: board.frames.map((f) => ({ ...f, positions: { ...f.positions, [piece.id]: { x: at.x, y: at.y } } })),
  }
}

export function addTeam(board: Board, team: 'A' | 'B'): Board {
  let b = board
  lineupPositions(board.sport, team).forEach((p) => {
    const piece = newPiece('player', team, nextNumber(b, team))
    b = addPieceToBoard(b, piece, p)
  })
  return b
}

export function removeItem(board: Board, id: string): Board {
  return {
    ...board,
    pieces: board.pieces.filter((p) => p.id !== id),
    drawings: board.drawings.filter((d) => d.id !== id),
    frames: board.frames.map((f) => {
      if (!(id in f.positions)) return f
      const positions = { ...f.positions }
      delete positions[id]
      return { ...f, positions }
    }),
  }
}

/** Copia profonda di una lavagna con nuovi id (per duplicare). */
export function cloneBoard(board: Board, name?: string): Board {
  const map = new Map<string, string>()
  const nid = (old: string, prefix: string) => {
    const n = uid(prefix)
    map.set(old, n)
    return n
  }
  const pieces = board.pieces.map((p) => ({ ...p, id: nid(p.id, 'k') }))
  const frames = board.frames.map((f) => {
    const id = nid(f.id, 'f')
    const positions: Frame['positions'] = {}
    for (const [k, v] of Object.entries(f.positions)) positions[map.get(k) ?? k] = { ...v }
    return { ...f, id, positions }
  })
  const drawings = board.drawings.map((d) => ({
    ...d,
    id: uid('d'),
    points: d.points.map((p) => ({ ...p })),
    frame: d.frame ? (map.get(d.frame) ?? null) : null,
  }))
  return { ...board, id: uid('b'), name: name ?? board.name, pieces, frames, drawings, teamColors: { ...board.teamColors } }
}

export function cloneProject(p: Project, name: string): Project {
  const now = Date.now()
  return { ...p, id: uid('p'), name, createdAt: now, updatedAt: now, boards: p.boards.map((b) => cloneBoard(b)) }
}
