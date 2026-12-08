import { useState, type ReactNode } from 'react'
import type { Board, BoardTheme, ExerciseInfo, FieldView, Intensity, Orientation, Overlay, Phase, Project, SessionInfo, SportId, Team } from '../model/types'
import { INTENSITY_LABEL, PHASE_LABEL, equipmentSummary, playersSummary, totalMinutes } from '../model/session'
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

// ------------------------------------------------------------ scheda esercizio e seduta
interface ExerciseSheetProps {
  project: Project
  board: Board
  begin: () => void
  live: (b: Board) => void
  onProject: (p: Project) => void
  onClose: () => void
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="ex-field">
      <span>{label}</span>
      {children}
    </label>
  )
}

export function ExerciseSheet({ project, board, begin, live, onProject, onClose }: ExerciseSheetProps) {
  const [tab, setTab] = useState<'exercise' | 'session'>('exercise')
  const ex = board.exercise ?? {}
  const se = project.session ?? {}
  const setEx = (patch: Partial<ExerciseInfo>) => live({ ...board, exercise: { ...ex, ...patch } })
  const setSe = (patch: Partial<SessionInfo>) => onProject({ ...project, session: { ...se, ...patch }, updatedAt: Date.now() })
  const total = totalMinutes(project)
  const autoEq = equipmentSummary(board)
  const autoPl = playersSummary(board)
  const area = (k: keyof ExerciseInfo, label: string, ph: string, rows = 2) => (
    <Field label={label}>
      <textarea rows={rows} value={(ex[k] as string) ?? ''} placeholder={ph} onFocus={begin} onChange={(e) => setEx({ [k]: e.target.value || undefined })} />
    </Field>
  )
  return (
    <Sheet title="Scheda" onClose={onClose}>
      <Segmented<'exercise' | 'session'> value={tab} onChange={setTab} options={[{ value: 'exercise', label: `Esercizio: ${board.name}` }, { value: 'session', label: 'Seduta' }]} />
      {tab === 'exercise' ? (
        <div className="ex-form">
          <div className="ex-grid">
            <Field label="Fase">
              <select value={ex.phase ?? ''} onFocus={begin} onChange={(e) => setEx({ phase: (e.target.value || undefined) as Phase | undefined })}>
                <option value="">—</option>
                {(Object.keys(PHASE_LABEL) as Phase[]).map((k) => (
                  <option key={k} value={k}>{PHASE_LABEL[k]}</option>
                ))}
              </select>
            </Field>
            <Field label="Durata (min)">
              <input type="number" min={0} max={240} inputMode="numeric" value={ex.duration ?? ''} onFocus={begin} onChange={(e) => setEx({ duration: e.target.value ? Math.max(0, Number(e.target.value)) : undefined })} />
            </Field>
            <Field label="Intensità">
              <select value={ex.intensity ?? ''} onFocus={begin} onChange={(e) => setEx({ intensity: (e.target.value || undefined) as Intensity | undefined })}>
                <option value="">—</option>
                {(Object.keys(INTENSITY_LABEL) as Intensity[]).map((k) => (
                  <option key={k} value={k}>{INTENSITY_LABEL[k]}</option>
                ))}
              </select>
            </Field>
            <Field label="Giocatori">
              <input value={ex.players ?? ''} placeholder={autoPl || 'es. 8 contro 8 + 2 jolly'} onFocus={begin} onChange={(e) => setEx({ players: e.target.value || undefined })} />
            </Field>
            <Field label="Spazio">
              <input value={ex.area ?? ''} placeholder="es. 40 x 30 m" onFocus={begin} onChange={(e) => setEx({ area: e.target.value || undefined })} />
            </Field>
          </div>
          <Field label="Descrizione">
            <textarea rows={4} value={board.notes} placeholder="Come si svolge l’esercizio…" onFocus={begin} onChange={(e) => live({ ...board, notes: e.target.value })} />
          </Field>
          {area('objectives', 'Obiettivi', 'Cosa deve migliorare la squadra')}
          {area('rules', 'Regole', 'Tocchi, punteggio, limiti…')}
          {area('coaching', 'Punti chiave', 'Cosa correggere e osservare')}
          {area('variants', 'Varianti / progressioni', 'Come renderlo più facile o difficile')}
          <Field label="Materiale">
            <input value={ex.equipment ?? ''} placeholder={autoEq ? `Automatico: ${autoEq}` : 'es. 10 coni, 4 casacche'} onFocus={begin} onChange={(e) => setEx({ equipment: e.target.value || undefined })} />
          </Field>
        </div>
      ) : (
        <div className="ex-form">
          <div className="ex-grid">
            <Field label="Data">
              <input type="date" value={se.date ?? ''} onChange={(e) => setSe({ date: e.target.value || undefined })} />
            </Field>
            <Field label="Ora">
              <input type="time" value={se.time ?? ''} onChange={(e) => setSe({ time: e.target.value || undefined })} />
            </Field>
            <Field label="Luogo">
              <input value={se.place ?? ''} placeholder="Campo, palestra…" onChange={(e) => setSe({ place: e.target.value || undefined })} />
            </Field>
            <Field label="Squadra / categoria">
              <input value={se.team ?? ''} placeholder="es. Under 14" onChange={(e) => setSe({ team: e.target.value || undefined })} />
            </Field>
            <Field label="Allenatore">
              <input value={se.coach ?? ''} onChange={(e) => setSe({ coach: e.target.value || undefined })} />
            </Field>
          </div>
          <Field label="Obiettivi della seduta">
            <textarea rows={3} value={se.objectives ?? ''} onChange={(e) => setSe({ objectives: e.target.value || undefined })} />
          </Field>
          <Field label="Note">
            <textarea rows={3} value={se.notes ?? ''} onChange={(e) => setSe({ notes: e.target.value || undefined })} />
          </Field>
          <div className="ex-summary">
            <strong>Esercizi ({project.boards.length})</strong>
            <ol>
              {project.boards.map((b) => (
                <li key={b.id}>
                  {b.name}
                  {b.exercise?.phase && <em> · {PHASE_LABEL[b.exercise.phase]}</em>}
                  {b.exercise?.duration ? <span> · {b.exercise.duration}′</span> : null}
                </li>
              ))}
            </ol>
            <span className="muted">Durata totale: {total ? `${total} minuti` : 'imposta la durata di ogni esercizio'}</span>
          </div>
        </div>
      )}
    </Sheet>
  )
}
