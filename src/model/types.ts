// Modello dati della lavagna tattica.
// Tutte le coordinate sono in METRI nel sistema del campo:
// x lungo la lunghezza (0 = fondo sinistro), y lungo la larghezza (0 = lato in alto).

export type SportId =
  | 'soccer'
  | 'futsal'
  | 'handball'
  | 'basketball'
  | 'icehockey'
  | 'fieldhockey'
  | 'rugby'
  | 'gaa'
  | 'volleyball'
  | 'lacrosse'
  | 'tennis'
  | 'badminton'
  | 'padel'
  | 'floorball'
  | 'americanfootball'
  | 'beachsoccer'
  | 'blank'

export interface Pt {
  x: number
  y: number
}

export type Team = 'A' | 'B' | 'C' | 'N'

export type PieceKind =
  | 'player'
  | 'ball'
  | 'cone'
  | 'disc'
  | 'pole'
  | 'minigoal'
  | 'goal'
  | 'ladder'
  | 'hurdle'
  | 'mannequin'
  | 'flag'
  | 'ring'

export interface Piece {
  id: string
  kind: PieceKind
  team?: Team
  label?: string
  /** colore personalizzato; se assente si usa il colore squadra / default */
  color?: string
  /** moltiplicatore di dimensione (1 = standard) */
  size: number
  /** rotazione in gradi nel sistema del campo */
  rotation: number
}

export type DrawingKind =
  | 'pass'
  | 'run'
  | 'dribble'
  | 'shot'
  | 'line'
  | 'rect'
  | 'ellipse'
  | 'text'
  | 'pen'

export interface Drawing {
  id: string
  kind: DrawingKind
  /** pass/run/dribble/shot/line/rect/ellipse: 2 punti; pen: n punti; text: 1 punto */
  points: Pt[]
  /** punto di controllo per curvare frecce e linee */
  ctrl?: Pt
  color: string
  /** spessore relativo (1 = standard) */
  width: number
  text?: string
  /** fotogramma in cui è visibile; null = sempre visibile */
  frame: string | null
  arrowStart?: boolean
  arrowEnd?: boolean
}

export interface FramePos {
  x: number
  y: number
  r?: number
}

export interface Frame {
  id: string
  /** durata in ms della transizione dal fotogramma precedente a questo */
  duration: number
  positions: Record<string, FramePos>
}

export type FieldView = 'full' | 'half' | 'plain'
export type Orientation = 'auto' | 'h' | 'v'
export type BoardTheme = 'real' | 'white' | 'chalk'

export interface Board {
  id: string
  name: string
  sport: SportId
  view: FieldView
  orientation: Orientation
  theme: BoardTheme
  teamColors: Record<Team, string>
  pieces: Piece[]
  drawings: Drawing[]
  frames: Frame[]
  notes: string
}

export interface Project {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  boards: Board[]
}
