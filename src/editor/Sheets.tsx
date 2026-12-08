import { useState } from 'react'
import type { Board, BoardTheme, FieldView, Orientation, Overlay, Project, SportId, Team } from '../model/types'
import { changeField, cloneBoard, newBoard, removeItem, uid } from '../model/factory'
import { defaultKits } from '../model/storage'
import { fileToAsset, pickImageFile } from '../export/images'
import { KitEditor } from './Teams'
import { getSport, variantsOf } from '../sports/sports'
import { Confirm, Icon, Segmented, Sheet, TextPrompt } from '../ui/ui'
import { SportPicker } from './SportPicker'

// ------------------------------------------------------------ lavagne del progetto
export function BoardsSheet({ project, current, onSelect, onProject, onClose }: { project: Project; current: number; onSelect: (i: number) => void; onProject: (p: Project) => void; onClose: () => void }) {
  const [picking, setPicking] = useState(false)
  const [renaming, setRenaming] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<number | null>(null)
  const boards = project.boards
  const setBoards = (b: Board[]) => onProject({ ...project, boards: b, updatedAt: Date.now() })

  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= boards.length) return
    const b = [...boards]
    ;[b[i], b[j]] = [b[j], b[i]]
    setBoards(b)
    if (current === i) onSelect(j)
    else if (current === j) onSelect(i)
  }

  if (picking) {
    return (
      <Sheet title="Nuova lavagna – scegli lo sport" onClose={() => setPicking(false)} wide>
        <SportPicker
          onPick={(id) => {
            const n = boards.length
            setBoards([...boards, newBoard(id, `${getSport(id).name} ${n + 1}`)])
            onSelect(n)
            onClose()
          }}
        />
      </Sheet>
    )
  }

  return (
    <Sheet title={`Lavagne di “${project.name}”`} onClose={onClose}>
      <ul className="list">
        {boards.map((b, i) => (
          <li key={b.id} className={i === current ? 'on' : ''}>
            <button className="list-main" onClick={() => { onSelect(i); onClose() }}>
              <strong>{i + 1}. {b.name}</strong>
              <small>{getSport(b.sport).name} · {b.frames.length} {b.frames.length === 1 ? 'fotogramma' : 'fotogrammi'}</small>
            </button>
            <div className="list-actions">
              <button className="icon-btn" aria-label="Su" onClick={() => move(i, -1)} disabled={i === 0}><Icon name="up" size={18} /></button>
              <button className="icon-btn" aria-label="Giù" onClick={() => move(i, 1)} disabled={i === boards.length - 1}><Icon name="down" size={18} /></button>
              <button className="icon-btn" aria-label="Rinomina" onClick={() => setRenaming(i)}><Icon name="edit" size={18} /></button>
              <button className="icon-btn" aria-label="Duplica" onClick={() => { const c = cloneBoard(b, b.name + ' (copia)'); const nb = [...boards]; nb.splice(i + 1, 0, c); setBoards(nb) }}><Icon name="copy" size={18} /></button>
              <button className="icon-btn danger" aria-label="Elimina" disabled={boards.length === 1} onClick={() => setDeleting(i)}><Icon name="trash" size={18} /></button>
            </div>
          </li>
        ))}
      </ul>
      <button className="btn primary block" onClick={() => setPicking(true)}><Icon name="plus" size={18} /> Nuova lavagna</button>

      {renaming !== null && (
        <TextPrompt title="Rinomina lavagna" initial={boards[renaming].name} onClose={() => setRenaming(null)} onSubmit={(v) => setBoards(boards.map((b, i) => (i === renaming ? { ...b, name: v } : b)))} />
      )}
      {deleting !== null && (
        <Confirm
          title="Eliminare la lavagna?"
          message={`“${boards[deleting].name}” verrà eliminata con tutti i fotogrammi.`}
          confirm="Elimina"
          danger
          onClose={() => setDeleting(null)}
          onYes={() => {
            setBoards(boards.filter((_, i) => i !== deleting))
            onSelect(Math.max(0, Math.min(current, boards.length - 2)))
          }}
        />
      )}
    </Sheet>
  )
}

// ------------------------------------------------------------ impostazioni campo
const TEAM_LABEL: Record<Team, string> = { A: 'Squadra A', B: 'Squadra B', C: 'Jolly / Portiere', N: 'Allenatore' }

const OVERLAYS: { value: Overlay; label: string }[] = [
  { value: 'none', label: 'Nessuna' },
  { value: 'thirds', label: 'Terzi' },
  { value: 'channels', label: 'Corridoi' },
  { value: 'zones', label: 'Terzi + corridoi' },
  { value: 'grid', label: '18 zone' },
]

interface SettingsProps {
  board: Board
  onCommit: (b: Board) => void
  onClose: () => void
  onFormations: () => void
  onRosters: () => void
  toast: (m: string) => void
}

export function SettingsSheet({ board, onCommit, onClose, onFormations, onRosters, toast }: SettingsProps) {
  const [pickSport, setPickSport] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [kitTeam, setKitTeam] = useState<Team>('A')
  const variants = variantsOf(board.sport)
  const kits = board.kits ?? defaultKits()
  const bg = board.background

  const loadBackground = async () => {
    const file = await pickImageFile()
    if (!file) return
    try {
      const asset = await fileToAsset(file, 1600, 'jpeg')
      const id = uid('i')
      const images = { ...(board.images ?? {}) }
      if (bg && !board.pieces.some((p) => p.imageId === bg.imageId)) delete images[bg.imageId]
      images[id] = asset
      onCommit({ ...board, images, background: { imageId: id, opacity: 1, hideLines: true } })
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Immagine non valida')
    }
  }
  const removeBackground = () => {
    if (!bg) return
    const images = { ...(board.images ?? {}) }
    if (!board.pieces.some((p) => p.imageId === bg.imageId)) delete images[bg.imageId]
    onCommit({ ...board, images, background: null })
  }

  if (pickSport) {
    return (
      <Sheet title="Cambia sport" onClose={() => setPickSport(false)} wide>
        <p className="muted">Giocatori, attrezzi e disegni vengono adattati al nuovo campo.</p>
        <SportPicker value={board.sport} onPick={(id: SportId) => { onCommit(changeField(board, id, undefined)); setPickSport(false) }} />
      </Sheet>
    )
  }
  return (
    <Sheet title="Campo e squadre" onClose={onClose}>
      <div className="form">
        <h3>Campo</h3>
        <div className="form-row">
          <span>Sport</span>
          <button className="btn" onClick={() => setPickSport(true)}>{getSport(board.sport).name} ›</button>
        </div>
        {variants.length > 0 && (
          <div className="form-row">
            <span>Tipo</span>
            <Segmented<string> value={board.variant ?? ''} onChange={(v) => onCommit(changeField(board, board.sport, v || undefined))} options={variants.map((v) => ({ value: v.id ?? '', label: v.name }))} />
          </div>
        )}
        <div className="form-row">
          <span>Vista</span>
          <Segmented<FieldView> value={board.view} onChange={(v) => onCommit({ ...board, view: v })} options={[{ value: 'full', label: 'Intero' }, { value: 'half', label: 'Metà' }, { value: 'plain', label: 'Senza linee' }]} />
        </div>
        <div className="form-row">
          <span>Orientamento</span>
          <Segmented<Orientation> value={board.orientation} onChange={(v) => onCommit({ ...board, orientation: v })} options={[{ value: 'auto', label: 'Automatico' }, { value: 'h', label: 'Orizzontale' }, { value: 'v', label: 'Verticale' }]} />
        </div>
        <div className="form-row">
          <span>Stile</span>
          <Segmented<BoardTheme> value={board.theme} onChange={(v) => onCommit({ ...board, theme: v })} options={[{ value: 'real', label: 'Realistico' }, { value: 'white', label: 'Lavagna bianca' }, { value: 'chalk', label: 'Lavagna scura' }]} />
        </div>
        <div className="form-row">
          <span>Griglia tattica</span>
          <Segmented<Overlay> value={board.overlay ?? 'none'} onChange={(v) => onCommit({ ...board, overlay: v })} options={OVERLAYS} />
        </div>
        <div className="form-row wrap">
          <span>Campo personalizzato</span>
          <div className="row">
            <button className="btn" onClick={loadBackground}><Icon name="import" size={18} /> {bg ? 'Cambia immagine' : 'Carica immagine'}</button>
            {bg && <button className="btn danger" onClick={removeBackground}>Rimuovi</button>}
          </div>
        </div>
        {bg && (
          <>
            <div className="form-row">
              <span>Linee del campo</span>
              <Segmented<string> value={bg.hideLines ? 'hide' : 'show'} onChange={(v) => onCommit({ ...board, background: { ...bg, hideLines: v === 'hide' } })} options={[{ value: 'hide', label: 'Nascoste' }, { value: 'show', label: 'Sopra l’immagine' }]} />
            </div>
            <div className="form-row">
              <span>Opacità immagine</span>
              <input type="range" min={0.2} max={1} step={0.05} value={bg.opacity} onChange={(e) => onCommit({ ...board, background: { ...bg, opacity: Number(e.target.value) } })} />
            </div>
          </>
        )}

        <h3>Squadre</h3>
        <div className="form-row">
          <span>Divisa di</span>
          <Segmented<Team> value={kitTeam} onChange={setKitTeam} options={(['A', 'B', 'C', 'N'] as Team[]).map((t) => ({ value: t, label: TEAM_LABEL[t] }))} />
        </div>
        <KitEditor
          color={board.teamColors[kitTeam]}
          kit={kits[kitTeam]}
          onColor={(c) => onCommit({ ...board, teamColors: { ...board.teamColors, [kitTeam]: c } })}
          onKit={(k) => onCommit({ ...board, kits: { ...kits, [kitTeam]: k } })}
        />
        <div className="form-row">
          <span>Nomi giocatori</span>
          <Segmented<string> value={board.showNames === false ? 'off' : 'on'} onChange={(v) => onCommit({ ...board, showNames: v === 'on' })} options={[{ value: 'on', label: 'Mostra' }, { value: 'off', label: 'Nascondi' }]} />
        </div>
        <div className="row">
          <button className="btn" onClick={onFormations}><Icon name="team" size={18} /> Formazioni…</button>
          <button className="btn" onClick={onRosters}><Icon name="notes" size={18} /> Rose giocatori…</button>
        </div>

        <h3>Contenuto</h3>
        <div className="row">
          <button className="btn danger" onClick={() => setClearing(true)}><Icon name="trash" size={18} /> Svuota lavagna</button>
        </div>
      </div>
      {clearing && (
        <Confirm
          title="Svuotare la lavagna?"
          message="Verranno rimossi giocatori, attrezzi, disegni e fotogrammi. Puoi annullare con ↶."
          confirm="Svuota"
          danger
          onClose={() => setClearing(false)}
          onYes={() => {
            let b = board
            for (const p of board.pieces) b = removeItem(b, p.id)
            onCommit({ ...b, drawings: [], frames: [b.frames[0]] })
          }}
        />
      )}
    </Sheet>
  )
}

// ------------------------------------------------------------ note
export function NotesSheet({ board, begin, live, onClose }: { board: Board; begin: () => void; live: (b: Board) => void; onClose: () => void }) {
  return (
    <Sheet title={`Note – ${board.name}`} onClose={onClose}>
      <textarea
        className="notes"
        value={board.notes}
        placeholder="Obiettivi dell'esercizio, regole, varianti, punti chiave…"
        onFocus={begin}
        onChange={(e) => live({ ...board, notes: e.target.value })}
        rows={12}
      />
    </Sheet>
  )
}
