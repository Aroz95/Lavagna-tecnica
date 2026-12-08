import type { Board, Drawing, DrawingKind, Highlight, Piece } from '../model/types'
import { Icon, Swatches } from '../ui/ui'

interface Props {
  board: Board
  selId: string
  frameId: string
  /** inizia una modifica "continua" (salva lo stato per l'annulla) */
  begin: () => void
  /** aggiorna senza creare un passo di annulla */
  live: (b: Board) => void
  /** aggiorna creando un passo di annulla */
  commit: (b: Board) => void
  onDelete: () => void
  onDuplicate: () => void
  onClose: () => void
}

const LINE_KINDS: { k: DrawingKind; label: string }[] = [
  { k: 'pass', label: 'Passaggio' },
  { k: 'run', label: 'Movimento' },
  { k: 'dribble', label: 'Conduzione' },
  { k: 'shot', label: 'Tiro' },
  { k: 'line', label: 'Linea' },
]

export function PropsPanel({ board, selId, frameId, begin, live, commit, onDelete, onDuplicate, onClose }: Props) {
  const piece = board.pieces.find((p) => p.id === selId)
  const drawing = board.drawings.find((d) => d.id === selId)
  if (!piece && !drawing) return null

  const setPiece = (patch: Partial<Piece>, hist = true) => {
    const b = { ...board, pieces: board.pieces.map((p) => (p.id === selId ? { ...p, ...patch } : p)) }
    if (hist) commit(b)
    else live(b)
  }
  const setDrawing = (patch: Partial<Drawing>, hist = true) => {
    const b = { ...board, drawings: board.drawings.map((d) => (d.id === selId ? { ...d, ...patch } : d)) }
    if (hist) commit(b)
    else live(b)
  }

  return (
    <div className="props" onPointerDown={(e) => e.stopPropagation()}>
      {piece && (
        <>
          {piece.kind === 'player' && (
            <>
              <label className="field-inline">
                <span>N°</span>
                <input className="num" value={piece.label ?? ''} maxLength={4} onFocus={begin} onChange={(e) => setPiece({ label: e.target.value }, false)} />
              </label>
              <label className="field-inline">
                <span>Nome</span>
                <input className="name" value={piece.name ?? ''} maxLength={24} onFocus={begin} onChange={(e) => setPiece({ name: e.target.value || undefined }, false)} />
              </label>
            </>
          )}
          {(['ring', 'spot'] as Highlight[]).map((h) => (
            <button key={h} className={`chip ${piece.highlight === h ? 'on' : ''}`} onClick={() => setPiece({ highlight: piece.highlight === h ? undefined : h })}>
              {h === 'ring' ? '◎ Alone' : '✦ Faro'}
            </button>
          ))}
          <Swatches value={piece.color} onChange={(c) => setPiece({ color: c })} />
          {piece.color && (
            <button className="chip" onClick={() => setPiece({ color: undefined })}>Colore squadra</button>
          )}
          <div className="stepper" aria-label="Dimensione">
            <button onClick={() => setPiece({ size: Math.max(0.5, +(piece.size - 0.15).toFixed(2)) })}>−</button>
            <span>Dim.</span>
            <button onClick={() => setPiece({ size: Math.min(2.5, +(piece.size + 0.15).toFixed(2)) })}>+</button>
          </div>
          {piece.kind !== 'player' && piece.kind !== 'ball' && piece.kind !== 'image' && (
            <div className="stepper" aria-label="Rotazione">
              <button onClick={() => setPiece({ rotation: (piece.rotation - 15 + 360) % 360 })}><Icon name="rotl" size={18} /></button>
              <span>{Math.round(piece.rotation)}°</span>
              <button onClick={() => setPiece({ rotation: (piece.rotation + 15) % 360 })}><Icon name="rotr" size={18} /></button>
            </div>
          )}
        </>
      )}

      {drawing && (
        <>
          {LINE_KINDS.some((l) => l.k === drawing.kind) && (
            <select value={drawing.kind} onChange={(e) => setDrawing({ kind: e.target.value as DrawingKind })} aria-label="Tipo di linea">
              {LINE_KINDS.map((l) => (
                <option key={l.k} value={l.k}>{l.label}</option>
              ))}
            </select>
          )}
          {(drawing.kind === 'text' || drawing.kind === 'rect' || drawing.kind === 'ellipse') && (
            <label className="field-inline grow">
              <span>Testo</span>
              <input
                autoFocus={drawing.kind === 'text' && drawing.text === 'Testo'}
                value={drawing.text ?? ''}
                maxLength={120}
                onFocus={begin}
                onChange={(e) => setDrawing({ text: e.target.value }, false)}
              />
            </label>
          )}
          <Swatches value={drawing.color} onChange={(c) => setDrawing({ color: c })} />
          <div className="stepper" aria-label="Spessore">
            <button onClick={() => setDrawing({ width: Math.max(0.4, +(drawing.width - 0.2).toFixed(2)) })}>−</button>
            <span>{drawing.kind === 'text' ? 'Dim.' : 'Spess.'}</span>
            <button onClick={() => setDrawing({ width: Math.min(3, +(drawing.width + 0.2).toFixed(2)) })}>+</button>
          </div>
          {drawing.pieceIds && (
            <button className={`chip ${drawing.dashed ? 'on' : ''}`} onClick={() => setDrawing({ dashed: !drawing.dashed })}>Tratteggio</button>
          )}
          {LINE_KINDS.some((l) => l.k === drawing.kind) && (
            <>
              <button className={`chip ${drawing.arrowStart ? 'on' : ''}`} onClick={() => setDrawing({ arrowStart: !drawing.arrowStart })}>◀ Punta</button>
              <button className={`chip ${drawing.arrowEnd ? 'on' : ''}`} onClick={() => setDrawing({ arrowEnd: !drawing.arrowEnd })}>Punta ▶</button>
              {drawing.ctrl && <button className="chip" onClick={() => setDrawing({ ctrl: undefined })}>Raddrizza</button>}
            </>
          )}
          {board.frames.length > 1 && (
            <button
              className={`chip ${drawing.frame === null ? 'on' : ''}`}
              onClick={() => setDrawing({ frame: drawing.frame === null ? frameId : null })}
              title="Mostra il disegno in tutti i fotogrammi"
            >
              Tutti i fotogrammi
            </button>
          )}
        </>
      )}

      <div className="props-actions">
        <button className="icon-btn" onClick={onDuplicate} aria-label="Duplica" title="Duplica"><Icon name="copy" size={20} /></button>
        <button className="icon-btn danger" onClick={onDelete} aria-label="Elimina" title="Elimina"><Icon name="trash" size={20} /></button>
        <button className="icon-btn" onClick={onClose} aria-label="Chiudi" title="Chiudi"><Icon name="check" size={20} /></button>
      </div>
    </div>
  )
}
