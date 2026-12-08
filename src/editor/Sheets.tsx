import { useState } from 'react'
import type { Board, BoardTheme, FieldView, Orientation, Project, SportId, Team } from '../model/types'
import { addTeam, cloneBoard, newBoard, removeItem } from '../model/factory'
import { getSport } from '../sports/sports'
import { Confirm, Icon, Segmented, Sheet, Swatches, TextPrompt } from '../ui/ui'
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

export function SettingsSheet({ board, onCommit, onClose }: { board: Board; onCommit: (b: Board) => void; onClose: () => void }) {
  const [pickSport, setPickSport] = useState(false)
  const [clearing, setClearing] = useState(false)
  if (pickSport) {
    return (
      <Sheet title="Cambia sport" onClose={() => setPickSport(false)} wide>
        <p className="muted">Giocatori, attrezzi e disegni restano dove sono.</p>
        <SportPicker value={board.sport} onPick={(id: SportId) => { onCommit({ ...board, sport: id }); setPickSport(false) }} />
      </Sheet>
    )
  }
  return (
    <Sheet title="Campo e squadre" onClose={onClose}>
      <div className="form">
        <div className="form-row">
          <span>Sport</span>
          <button className="btn" onClick={() => setPickSport(true)}>{getSport(board.sport).name} ›</button>
        </div>
        <div className="form-row">
          <span>Campo</span>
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
        {(['A', 'B', 'C', 'N'] as Team[]).map((t) => (
          <div className="form-row" key={t}>
            <span>{TEAM_LABEL[t]}</span>
            <Swatches value={board.teamColors[t]} onChange={(c) => onCommit({ ...board, teamColors: { ...board.teamColors, [t]: c } })} />
          </div>
        ))}
        <div className="form-row wrap">
          <span>Formazioni</span>
          <div className="row">
            <button className="btn" onClick={() => onCommit(addTeam(board, 'A'))}><Icon name="team" size={18} /> Schiera A</button>
            <button className="btn" onClick={() => onCommit(addTeam(board, 'B'))}><Icon name="team" size={18} /> Schiera B</button>
          </div>
        </div>
        <div className="form-row">
          <span>Contenuto</span>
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
