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
  | 'waterpolo'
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
  | 'image'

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
  /** nome del giocatore (mostrato sotto la pedina) */
  name?: string
  /** effetto di evidenziazione */
  highlight?: Highlight
  /** per kind 'image': id dell'immagine in board.images */
  imageId?: string
}

export type Highlight = 'ring' | 'spot'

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
  | 'link'
  | 'shape'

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
  /** link/shape: pedine collegate, seguono le posizioni animate */
  pieceIds?: string[]
  dashed?: boolean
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
export type Overlay = 'none' | 'thirds' | 'channels' | 'zones' | 'grid'

export type KitStyle = 'disc' | 'shirt'
export type KitPattern = 'plain' | 'stripes' | 'hoops' | 'halves' | 'sash' | 'sleeves' | 'chevron'

export interface Kit {
  style: KitStyle
  pattern: KitPattern
  /** secondo colore (fantasia, maniche, numero) */
  secondary: string
}

export interface ImageAsset {
  /** data URL (jpeg/png) */
  src: string
  w: number
  h: number
}

export interface Background {
  imageId: string
  /** opacità 0..1 */
  opacity: number
  /** nascondere le linee del campo */
  hideLines: boolean
}

export interface Board {
  id: string
  name: string
  sport: SportId
  view: FieldView
  orientation: Orientation
  theme: BoardTheme
  teamColors: Record<Team, string>
  /** variante del campo (es. calcio a 7); assente = standard */
  variant?: string
  overlay?: Overlay
  kits?: Record<Team, Kit>
  showNames?: boolean
  images?: Record<string, ImageAsset>
  background?: Background | null
  /** scheda dell'esercizio (pianificazione seduta) */
  exercise?: ExerciseInfo
  /** video collegati (YouTube, Vimeo o altri link) */
  videos?: VideoLink[]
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
  /** dati della seduta di allenamento */
  session?: SessionInfo
}

export type Phase = 'warmup' | 'technical' | 'tactical' | 'game' | 'cooldown' | 'other'
export type Intensity = 'low' | 'medium' | 'high'

export interface ExerciseInfo {
  phase?: Phase
  /** minuti */
  duration?: number
  players?: string
  area?: string
  intensity?: Intensity
  objectives?: string
  rules?: string
  variants?: string
  coaching?: string
  /** materiale; se vuoto viene calcolato dagli attrezzi sulla lavagna */
  equipment?: string
}

export interface SessionInfo {
  date?: string
  time?: string
  place?: string
  team?: string
  coach?: string
  objectives?: string
  notes?: string
}

export interface RosterPlayer {
  number: string
  name: string
}

/** Rosa salvata e riutilizzabile in tutti i progetti. */
export interface Roster {
  id: string
  name: string
  color: string
  kit: Kit
  players: RosterPlayer[]
  updatedAt: number
}

export interface VideoLink {
  id: string
  url: string
  title: string
}
