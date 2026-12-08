import { getSport } from '../sports/sports'
import { defaultKits } from './storage'
import { t } from '../i18n'
import type { Board, Drawing, DrawingKind, Frame, Piece, PieceKind, Project, Pt, Roster, SportId, Team } from './types'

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
    name: name ?? t(getSport(sport).name),
    sport,
    view: 'full',
    orientation: 'auto',
    theme: 'real',
    teamColors: { ...DEFAULT_TEAM_COLORS, ...getSport(sport).teamColors },
    overlay: 'none',
    kits: defaultKits(),
    showNames: true,
    images: {},
    background: null,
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
export function lineupPositions(sport: SportId, team: 'A' | 'B', variant?: string): Pt[] {
  const s = getSport(sport, variant)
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
  const gk = getSport(board.sport, board.variant).gkColor
  lineupPositions(board.sport, team, board.variant).forEach((p, i) => {
    const piece = newPiece('player', team, nextNumber(b, team))
    if (gk && i === 0) piece.color = gk // calottina rossa del portiere
    b = addPieceToBoard(b, piece, p)
  })
  return b
}

export function removeItem(board: Board, id: string): Board {
  const removed = board.pieces.find((p) => p.id === id)
  const pieces = board.pieces.filter((p) => p.id !== id)
  // immagine non più usata da nessun oggetto: la togliamo
  let images = board.images
  if (removed?.imageId && images && !pieces.some((p) => p.imageId === removed.imageId) && board.background?.imageId !== removed.imageId) {
    images = { ...images }
    delete images[removed.imageId]
  }
  return {
    ...board,
    pieces,
    images,
    drawings: board.drawings
      .filter((d) => d.id !== id)
      .map((d) => (d.pieceIds?.includes(id) ? { ...d, pieceIds: d.pieceIds.filter((x) => x !== id) } : d))
      .filter((d) => !d.pieceIds || d.pieceIds.length >= 2),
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
    pieceIds: d.pieceIds?.map((x) => map.get(x) ?? x),
  }))
  return { ...board, id: uid('b'), name: name ?? board.name, pieces, frames, drawings, teamColors: { ...board.teamColors }, kits: board.kits && structuredClone(board.kits) }
}

export function cloneProject(p: Project, name: string): Project {
  const now = Date.now()
  return { ...p, id: uid('p'), name, createdAt: now, updatedAt: now, boards: p.boards.map((b) => cloneBoard(b)) }
}

// ------------------------------------------------------------ formazioni e rose

const byNumber = (a: Piece, b: Piece) => {
  const na = parseInt(a.label ?? '', 10), nb = parseInt(b.label ?? '', 10)
  if (isNaN(na) && isNaN(nb)) return 0
  if (isNaN(na)) return 1
  if (isNaN(nb)) return -1
  return na - nb
}

/** Giocatori di una squadra ordinati per numero di maglia. */
export function teamPlayers(board: Board, team: Team): Piece[] {
  return board.pieces.filter((p) => p.kind === 'player' && p.team === team).sort(byNumber)
}

/**
 * Applica una formazione alla squadra nel fotogramma indicato.
 * I giocatori esistenti (in ordine di numero) si spostano nelle posizioni;
 * se mancano giocatori vengono aggiunti (con numeri e nomi della rosa, se c'è).
 */
export function applyFormation(board: Board, frameId: string, team: 'A' | 'B', pts: [number, number][], roster?: Roster): Board {
  const s = getSport(board.sport, board.variant)
  const toField = ([fx, fy]: [number, number]): Pt => ({ x: team === 'A' ? fx * s.L : s.L - fx * s.L, y: fy * s.W })
  const existing = teamPlayers(board, team)
  let b = board
  pts.forEach((pt, i) => {
    const p = toField(pt)
    const pl = existing[i]
    if (pl) {
      b = { ...b, frames: b.frames.map((f) => (f.id === frameId ? { ...f, positions: { ...f.positions, [pl.id]: { ...f.positions[pl.id], x: p.x, y: p.y } } } : f)) }
    } else {
      const rp = roster?.players[i]
      const used = new Set(teamPlayers(b, team).map((x) => x.label))
      const label = rp && !used.has(rp.number) ? rp.number : nextNumber(b, team)
      const piece = newPiece('player', team, label)
      if (rp?.name && label === rp.number) piece.name = rp.name
      if (s.gkColor && i === 0) piece.color = s.gkColor // calottina rossa del portiere
      b = addPieceToBoard(b, piece, p)
    }
  })
  return b
}

/** Applica una rosa salvata a una squadra: colori, divisa e nomi per numero di maglia. */
export function applyRoster(board: Board, team: Team, roster: Roster): Board {
  const names = new Map(roster.players.map((p) => [p.number, p.name]))
  return {
    ...board,
    teamColors: { ...board.teamColors, [team]: roster.color },
    kits: { ...(board.kits ?? {}), [team]: { ...roster.kit } } as Board['kits'],
    pieces: board.pieces.map((p) => (p.kind === 'player' && p.team === team && p.label && names.has(p.label) ? { ...p, name: names.get(p.label) || undefined } : p)),
  }
}

/** Cambia sport o variante adattando in proporzione posizioni e disegni al nuovo campo. */
export function changeField(board: Board, sport: SportId, variant: string | undefined): Board {
  const a = getSport(board.sport, board.variant)
  const b = getSport(sport, variant)
  const kx = b.L / a.L, ky = b.W / a.W
  const sc = (p: Pt): Pt => ({ x: p.x * kx, y: p.y * ky })
  return {
    ...board,
    sport,
    variant,
    frames: board.frames.map((f) => {
      const positions: Frame['positions'] = {}
      for (const [k, v] of Object.entries(f.positions)) positions[k] = { ...v, ...sc(v) }
      return { ...f, positions }
    }),
    drawings: board.drawings.map((d) => ({ ...d, points: d.points.map(sc), ctrl: d.ctrl && sc(d.ctrl) })),
  }
}
