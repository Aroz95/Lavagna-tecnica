import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { t as T } from '../i18n'
import { BoardSvg } from '../board/BoardSvg'
import { ctrlThrough, dist } from '../board/geometry'
import { makeView } from '../board/view'
import { stateAt, totalDuration } from '../model/anim'
import { addPieceToBoard, newDrawing, newFrame, newPiece, nextNumber, removeItem, uid } from '../model/factory'
import type { Board, Drawing, DrawingKind, Project, Pt, Roster } from '../model/types'
import { projectToFile } from '../model/storage'
import { getSport } from '../sports/sports'
import { boardToPng } from '../export/render'
import { exportVideo, videoSupported } from '../export/video'
import { safeName, saveOrShare } from '../export/files'
import { PDF_TEMPLATES, exportPdf, type PdfTemplate } from '../export/pdf'
import { Icon, IconButton, Sheet, Swatches } from '../ui/ui'
import { PropsPanel } from './PropsPanel'
import { BoardsSheet, ExerciseSheet, SettingsSheet } from './Sheets'
import { FormationsSheet, RostersSheet } from './Teams'
import { fileToAsset, pickImageFile } from '../export/images'
import { ERASE, GROUP_LABEL, SELECT, TOOLS, ToolIcon, type Tool, type ToolGroup } from './tools'

const View3D = lazy(() => import('../three/View3D'))
const VoiceOver = lazy(() => import('../screens/VoiceOver').then((m) => ({ default: m.VoiceOver })))

type SheetId = 'boards' | 'settings' | 'notes' | 'export' | 'formations' | 'rosters'

type Gesture =
  | { t: 'piece'; id: string; off: Pt; moved: boolean; snap: boolean }
  | { t: 'drawing'; id: string; start: Pt; orig: Drawing; moved: boolean }
  | { t: 'handle'; id: string; key: string; moved: boolean }
  | { t: 'create'; id: string }
  | { t: 'pen'; id: string }

const DURATIONS = [600, 1200, 2000, 3000]
const SPEEDS = [0.5, 1, 2]

interface Props {
  project: Project
  onChange: (p: Project) => void
  onExit: () => void
  toast: (msg: string) => void
  rosters: Roster[]
  onRosters: (r: Roster[]) => void
  onPresent: (boardIndex: number) => void
}

export function Editor({ project, onChange, onExit, toast, rosters, onRosters, onPresent }: Props) {
  const [bi, setBi] = useState(0)
  const board = project.boards[Math.min(bi, project.boards.length - 1)]
  const [fi, setFi] = useState(0)
  const frameIndex = Math.min(fi, board.frames.length - 1)
  const frame = board.frames[frameIndex]

  const [tool, setTool] = useState<Tool>(SELECT)
  const [group, setGroup] = useState<ToolGroup>('players')
  const [drawColor, setDrawColor] = useState('#ffffff')
  const [colorOpen, setColorOpen] = useState(false)
  const [sel, setSel] = useState<string | null>(null)
  const [sheet, setSheet] = useState<SheetId | null>(null)
  const [playing, setPlaying] = useState(false)
  const [playT, setPlayT] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [loop, setLoop] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [pdfPick, setPdfPick] = useState(false)
  const [is3d, setIs3d] = useState(false)
  const [voice, setVoice] = useState(false)
  const [, force] = useState(0)

  // ------------------------------------------------------------ stato + annulla
  const projectRef = useRef(project)
  projectRef.current = project
  const boardRef = useRef(board)
  boardRef.current = board
  const hist = useRef(new Map<string, { past: Board[]; future: Board[] }>())
  const H = (id: string) => {
    let h = hist.current.get(id)
    if (!h) {
      h = { past: [], future: [] }
      hist.current.set(id, h)
    }
    return h
  }

  const writeBoard = useCallback(
    (b: Board) => {
      const p = projectRef.current
      const np = { ...p, boards: p.boards.map((x) => (x.id === b.id ? b : x)), updatedAt: Date.now() }
      projectRef.current = np
      boardRef.current = b
      onChange(np)
    },
    [onChange],
  )
  const snapshot = useCallback(() => {
    const b = boardRef.current
    const h = H(b.id)
    h.past.push(b)
    if (h.past.length > 120) h.past.shift()
    h.future = []
  }, [])
  const commit = useCallback(
    (b: Board) => {
      snapshot()
      writeBoard(b)
    },
    [snapshot, writeBoard],
  )
  const undo = useCallback(() => {
    const b = boardRef.current
    const h = H(b.id)
    const prev = h.past.pop()
    if (!prev) return
    h.future.push(b)
    writeBoard(prev)
    setSel(null)
    force((n) => n + 1)
  }, [writeBoard])
  const redo = useCallback(() => {
    const b = boardRef.current
    const h = H(b.id)
    const next = h.future.pop()
    if (!next) return
    h.past.push(b)
    writeBoard(next)
    setSel(null)
    force((n) => n + 1)
  }, [writeBoard])
  const h = H(board.id)

  // ------------------------------------------------------------ riproduzione
  const tRef = useRef(0)
  const total = useMemo(() => totalDuration(board), [board])
  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      tRef.current += (now - last) * speed
      last = now
      if (tRef.current >= total) {
        if (loop) tRef.current = 0
        else {
          setPlayT(total)
          setPlaying(false)
          setFi(boardRef.current.frames.length - 1)
          return
        }
      }
      setPlayT(tRef.current)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, speed, loop, total])

  const play = () => {
    if (playing) {
      setPlaying(false)
      setFi(stateAt(board, tRef.current).frameIndex)
      return
    }
    if (board.frames.length < 2) {
      toast('Aggiungi almeno un altro fotogramma (+) per creare un’animazione')
      return
    }
    setSel(null)
    tRef.current = 0
    setPlayT(0)
    setPlaying(true)
  }

  const anim = playing ? stateAt(board, playT) : null
  const positions = anim ? anim.positions : frame.positions
  const visibleFrameId = anim ? board.frames[anim.frameIndex].id : frame.id
  const ghosts = !playing && frameIndex > 0 ? board.frames[frameIndex - 1].positions : null
  const seg = anim
    ? { from: board.frames[anim.frameIndex].positions, to: board.frames[anim.frameIndex + 1]?.positions, progress: anim.progress }
    : { from: frameIndex > 0 ? board.frames[frameIndex - 1].positions : undefined, to: frame.positions, progress: 1 }

  // ------------------------------------------------------------ interazione
  const svgRef = useRef<SVGSVGElement>(null)
  const stageRef = useRef<HTMLElement>(null)
  const [portrait, setPortrait] = useState(false)
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setPortrait(e.contentRect.height > e.contentRect.width * 1.05))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  /** lavagna con orientamento 'auto' risolto in base allo spazio disponibile */
  const shown: Board = useMemo(() => (board.orientation === 'auto' ? { ...board, orientation: portrait ? 'v' : 'h' } : board), [board, portrait])
  const view = useMemo(() => makeView(shown), [shown])
  const sport = getSport(board.sport, board.variant)
  const g = useRef<Gesture | null>(null)
  /** collegamento tra pedine in costruzione */
  const linkDraft = useRef<{ kind: DrawingKind; first?: string; drawingId?: string } | null>(null)

  const toField = (e: { clientX: number; clientY: number }): Pt => {
    const svg = svgRef.current
    const m = svg?.getScreenCTM()
    if (!svg || !m) return { x: 0, y: 0 }
    const pt = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    const d = pt.matrixTransform(m.inverse())
    return view.fromD({ x: d.x, y: d.y })
  }
  const clamp = (p: Pt): Pt => {
    const m = sport.margin + sport.u
    return { x: Math.min(sport.L + m, Math.max(-m, p.x)), y: Math.min(sport.W + m, Math.max(-m, p.y)) }
  }
  const setPos = (b: Board, frameId: string, id: string, p: Pt): Board => ({
    ...b,
    frames: b.frames.map((f) => (f.id === frameId ? { ...f, positions: { ...f.positions, [id]: { ...f.positions[id], x: p.x, y: p.y } } } : f)),
  })
  const updDrawing = (b: Board, id: string, fn: (d: Drawing) => Drawing): Board => ({ ...b, drawings: b.drawings.map((d) => (d.id === id ? fn(d) : d)) })

  const onPointerDown = (e: RPointerEvent<SVGSVGElement>) => {
    if (playing || e.button > 0) return
    setColorOpen(false)
    const p = toField(e)
    const target = e.target as Element
    const handle = target.closest('[data-handle]')?.getAttribute('data-handle')
    const pid = target.closest('[data-pid]')?.getAttribute('data-pid') ?? undefined
    const did = target.closest('[data-did]')?.getAttribute('data-did') ?? undefined
    const b = boardRef.current
    svgRef.current?.setPointerCapture(e.pointerId)

    if (handle && tool.type !== 'erase') {
      const [id, key] = handle.split(':')
      snapshot()
      g.current = { t: 'handle', id, key, moved: false }
      return
    }
    if (tool.type === 'erase') {
      const id = pid ?? did
      if (id) {
        commit(removeItem(b, id))
        if (sel === id) setSel(null)
      }
      return
    }
    if (tool.type === 'draw' && (tool.kind === 'link' || tool.kind === 'shape')) {
      const dr = linkDraft.current
      if (!pid) {
        linkDraft.current = null
        setSel(null)
        return
      }
      const existing = dr?.kind === tool.kind && dr.drawingId ? b.drawings.find((d) => d.id === dr.drawingId) : undefined
      if (existing) {
        if (!existing.pieceIds!.includes(pid)) commit(updDrawing(b, existing.id, (d) => ({ ...d, pieceIds: [...d.pieceIds!, pid] })))
        setSel(existing.id)
        return
      }
      if (dr?.kind === tool.kind && dr.first && dr.first !== pid && b.pieces.some((p) => p.id === dr.first)) {
        const d: Drawing = { ...newDrawing(tool.kind, [], drawColor, null), pieceIds: [dr.first, pid] }
        commit({ ...b, drawings: [...b.drawings, d] })
        linkDraft.current = { kind: tool.kind, drawingId: d.id }
        setSel(d.id)
        return
      }
      linkDraft.current = { kind: tool.kind, first: pid }
      setSel(pid)
      return
    }
    if (tool.type === 'draw') {
      if (tool.kind === 'text') {
        const d = newDrawing('text', [p], drawColor, frame.id)
        commit({ ...b, drawings: [...b.drawings, d] })
        setSel(d.id)
        setTool(SELECT)
        return
      }
      const d = newDrawing(tool.kind, tool.kind === 'pen' ? [p] : [p, p], drawColor, frame.id)
      snapshot()
      writeBoard({ ...b, drawings: [...b.drawings, d] })
      setSel(d.id)
      g.current = { t: tool.kind === 'pen' ? 'pen' : 'create', id: d.id }
      return
    }
    if (pid) {
      const pos = frame.positions[pid] ?? p
      snapshot()
      g.current = { t: 'piece', id: pid, off: { x: pos.x - p.x, y: pos.y - p.y }, moved: false, snap: true }
      setSel(pid)
      return
    }
    if (did && tool.type === 'select') {
      const d = b.drawings.find((x) => x.id === did)
      if (d?.pieceIds) {
        setSel(did) // i collegamenti seguono i giocatori: si selezionano ma non si trascinano
        return
      }
      if (d) {
        snapshot()
        g.current = { t: 'drawing', id: did, start: p, orig: d, moved: false }
        setSel(did)
      }
      return
    }
    if (tool.type === 'piece') {
      const team = tool.team
      const label = tool.kind === 'player' ? (team === 'N' ? '' : nextNumber(b, team ?? 'A')) : undefined
      const piece = newPiece(tool.kind, team, label)
      commit(addPieceToBoard(b, piece, clamp(p)))
      setSel(piece.id)
      g.current = { t: 'piece', id: piece.id, off: { x: 0, y: 0 }, moved: false, snap: false }
      return
    }
    setSel(null)
  }

  const onPointerMove = (e: RPointerEvent<SVGSVGElement>) => {
    const gg = g.current
    if (!gg) return
    const p = toField(e)
    const b = boardRef.current
    switch (gg.t) {
      case 'piece':
        writeBoard(setPos(b, frame.id, gg.id, clamp({ x: p.x + gg.off.x, y: p.y + gg.off.y })))
        gg.moved = true
        break
      case 'drawing': {
        const dx = p.x - gg.start.x
        const dy = p.y - gg.start.y
        const o = gg.orig
        writeBoard(updDrawing(b, gg.id, () => ({ ...o, points: o.points.map((q) => ({ x: q.x + dx, y: q.y + dy })), ctrl: o.ctrl && { x: o.ctrl.x + dx, y: o.ctrl.y + dy } })))
        gg.moved = true
        break
      }
      case 'handle':
        writeBoard(
          updDrawing(b, gg.id, (d) => {
            if (gg.key === 'c') return { ...d, ctrl: ctrlThrough(d.points[0], p, d.points[1]) }
            const pts = [...d.points]
            pts[Number(gg.key)] = p
            return { ...d, points: pts }
          }),
        )
        gg.moved = true
        break
      case 'create':
        writeBoard(updDrawing(b, gg.id, (d) => ({ ...d, points: [d.points[0], p] })))
        break
      case 'pen':
        writeBoard(
          updDrawing(b, gg.id, (d) => {
            const last = d.points[d.points.length - 1]
            return dist(last, p) < view.u * 0.15 ? d : { ...d, points: [...d.points, p] }
          }),
        )
        break
    }
  }

  const onPointerUp = () => {
    const gg = g.current
    g.current = null
    if (!gg) return
    const b = boardRef.current
    const hh = H(b.id)
    if (gg.t === 'create' || gg.t === 'pen') {
      const d = b.drawings.find((x) => x.id === gg.id)
      const tooSmall = !d || (gg.t === 'create' ? dist(d.points[0], d.points[1]) < view.u * 0.8 : d.points.length < 3)
      if (tooSmall) {
        const prev = hh.past.pop()
        if (prev) writeBoard(prev)
        setSel(null)
      }
    } else if (!gg.moved && (gg.t !== 'piece' || gg.snap)) {
      hh.past.pop() // nessuna modifica: niente passo di annulla
    }
    force((n) => n + 1)
  }

  // ------------------------------------------------------------ azioni sulla selezione
  const deleteSel = useCallback(() => {
    if (!sel) return
    commit(removeItem(boardRef.current, sel))
    setSel(null)
  }, [sel, commit])

  const duplicateSel = () => {
    if (!sel) return
    const b = boardRef.current
    const off = view.u * 2
    const piece = b.pieces.find((p) => p.id === sel)
    if (piece) {
      const np = { ...piece, id: uid('k'), label: piece.kind === 'player' && piece.team && piece.team !== 'N' ? nextNumber(b, piece.team) : piece.label }
      commit({
        ...b,
        pieces: [...b.pieces, np],
        frames: b.frames.map((f) => {
          const q = f.positions[piece.id]
          return q ? { ...f, positions: { ...f.positions, [np.id]: { ...q, x: q.x + off, y: q.y + off } } } : f
        }),
      })
      setSel(np.id)
      return
    }
    const d = b.drawings.find((x) => x.id === sel)
    if (d) {
      const nd: Drawing = { ...d, id: uid('d'), points: d.points.map((q) => ({ x: q.x + off, y: q.y + off })), ctrl: d.ctrl && { x: d.ctrl.x + off, y: d.ctrl.y + off } }
      commit({ ...b, drawings: [...b.drawings, nd] })
      setSel(nd.id)
    }
  }

  // ------------------------------------------------------------ fotogrammi
  const addFrame = () => {
    const b = boardRef.current
    const f = newFrame(structuredClone(frame.positions), frame.duration || 1200)
    const frames = [...b.frames]
    frames.splice(frameIndex + 1, 0, f)
    commit({ ...b, frames })
    setFi(frameIndex + 1)
    setSel(null)
  }
  const deleteFrame = () => {
    const b = boardRef.current
    if (b.frames.length < 2) return
    const id = frame.id
    commit({ ...b, frames: b.frames.filter((f) => f.id !== id), drawings: b.drawings.filter((d) => d.frame !== id) })
    setFi(Math.max(0, frameIndex - 1))
    setSel(null)
  }
  const cycleDuration = () => {
    const b = boardRef.current
    const i = DURATIONS.indexOf(frame.duration)
    const d = DURATIONS[(i + 1) % DURATIONS.length]
    commit({ ...b, frames: b.frames.map((f) => (f.id === frame.id ? { ...f, duration: d } : f)) })
  }

  // ------------------------------------------------------------ export
  const doExport = async (kind: 'png' | 'video' | 'video3d' | 'project' | 'pdf', tpl: PdfTemplate = 'session') => {
    const name = safeName(`${project.name}-${board.name}`)
    try {
      if (kind === 'png') {
        setBusy(T('Creo l’immagine…'))
        const blob = await boardToPng(shown, frameIndex)
        await saveOrShare(blob, `${name}-${frameIndex + 1}.png`, board.name)
      } else if (kind === 'video') {
        setBusy(T('Creo il video… {p}%', { p: 0 }))
        const res = await exportVideo(shown, (p) => setBusy(T('Creo il video… {p}%', { p: Math.round(p * 100) })))
        await saveOrShare(res.blob, `${name}.${res.ext}`, board.name)
      } else if (kind === 'video3d') {
        setBusy(T('Creo il video 3D… {p}%', { p: 0 }))
        const [{ export3DVideo }, { lastCamera }] = await Promise.all([import('../three/video3d'), import('../three/View3D')])
        const res = await export3DVideo(board, lastCamera.current, (p) => setBusy(T('Creo il video 3D… {p}%', { p: Math.round(p * 100) })))
        await saveOrShare(res.blob, `${name}-3D.${res.ext}`, board.name)
      } else if (kind === 'pdf') {
        setBusy(T('Creo il PDF… {p}%', { p: 0 }))
        const blob = await exportPdf(projectRef.current, tpl, bi, (p) => setBusy(T('Creo il PDF… {p}%', { p: Math.round(p * 100) })))
        const suffix = tpl === 'exercise' ? `-${safeName(board.name)}` : tpl === 'playbook' ? '-playbook' : ''
        await saveOrShare(blob, `${safeName(project.name)}${suffix}.pdf`, project.name)
        setPdfPick(false)
      } else {
        const blob = new Blob([projectToFile(projectRef.current)], { type: 'application/json' })
        await saveOrShare(blob, `${safeName(project.name)}.lavagna.json`, project.name)
      }
      setSheet(null)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if (!/cancel|annull|abort/i.test(msg)) toast(T('Errore: {m}', { m: msg }))
    } finally {
      setBusy(null)
    }
  }

  // ------------------------------------------------------------ tastiera (tablet/desktop)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        redo()
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) {
        e.preventDefault()
        deleteSel()
      } else if (e.key === 'Escape') {
        setSel(null)
        setTool(SELECT)
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [undo, redo, sel, deleteSel])

  const selectBoard = (i: number) => {
    setBi(i)
    setFi(0)
    setSel(null)
    setPlaying(false)
  }

  const addImage = async () => {
    const file = await pickImageFile()
    if (!file) return
    try {
      const asset = await fileToAsset(file, 384, 'png')
      const b = boardRef.current
      const imgId = uid('i')
      const piece = { ...newPiece('image'), imageId: imgId, size: 1.5 }
      const at = { x: b.view === 'half' ? sport.L * 0.75 : sport.L / 2, y: sport.W / 2 }
      commit(addPieceToBoard({ ...b, images: { ...(b.images ?? {}), [imgId]: asset } }, piece, at))
      setSel(piece.id)
      setTool(SELECT)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Immagine non valida')
    }
  }

  const pickTool = (t: Tool) => {
    linkDraft.current = null
    if (t.type === 'image') {
      addImage()
      return
    }
    setTool(t)
    if (t.type !== 'select') setSel(null)
    if (t.type === 'draw' && (t.kind === 'link' || t.kind === 'shape')) toast('Tocca i giocatori uno dopo l’altro, poi il campo vuoto per finire')
  }

  const selectedExists = !!sel && (board.pieces.some((p) => p.id === sel) || board.drawings.some((d) => d.id === sel))

  return (
    <div className="editor">
      <header className="topbar">
        <IconButton icon="back" label={T('Progetti')} onClick={onExit} />
        <button className="title-btn" onClick={() => setSheet('boards')}>
          <small>{project.name}</small>
          <strong>{board.name} ▾</strong>
        </button>
        <IconButton icon="undo" label={T('Annulla')} onClick={undo} disabled={!h.past.length} />
        <IconButton icon="redo" label={T('Ripeti')} onClick={redo} disabled={!h.future.length} />
        <IconButton icon="field" label={T('Campo e squadre')} onClick={() => setSheet('settings')} />
        <IconButton icon="notes" label={T('Scheda esercizio e seduta')} onClick={() => setSheet('notes')} active={!!board.notes || !!board.exercise} />
        <button className={`mode-btn ${is3d ? 'on' : ''}`} onClick={() => { setIs3d(!is3d); setSel(null) }} aria-label={is3d ? T('Torna alla vista 2D') : T('Vista 3D')} title={is3d ? T('Torna alla vista 2D') : T('Vista 3D')}>
          {is3d ? '2D' : '3D'}
        </button>
        <IconButton icon="present" label={T('Presenta')} onClick={() => { setPlaying(false); onPresent(bi) }} />
        <IconButton icon="share" label={T('Esporta')} onClick={() => setSheet('export')} />
      </header>

      <main className={`stage ${is3d ? 'is3d' : ''}`} ref={stageRef}>
        {is3d && (
          <Suspense fallback={<div className="view3d-loading">{T('Carico la vista 3D…')}</div>}>
            <View3D board={board} positions={positions} seg={seg} frameId={visibleFrameId} />
          </Suspense>
        )}
        {!is3d && <BoardSvg
          board={shown}
          positions={positions}
          frameId={visibleFrameId}
          selectedId={playing ? null : sel}
          ghosts={ghosts}
          svgRef={svgRef}
          svgProps={{
            className: `board-svg tool-${tool.type}`,
            onPointerDown,
            onPointerMove,
            onPointerUp,
            onPointerCancel: onPointerUp,
          }}
        />}
        {selectedExists && !playing && !is3d && (
          <PropsPanel
            board={board}
            selId={sel!}
            frameId={frame.id}
            begin={snapshot}
            live={writeBoard}
            commit={commit}
            onDelete={deleteSel}
            onDuplicate={duplicateSel}
            onClose={() => setSel(null)}
          />
        )}
        {board.frames.length > 1 && !playing && (
          <div className="frame-badge">{T('Fotogramma {n}/{m}', { n: frameIndex + 1, m: board.frames.length })}</div>
        )}
      </main>

      <nav className={`toolbar ${is3d ? 'disabled' : ''}`} aria-label={T('Strumenti')}>
        {is3d && <div className="toolbar-note">{T('Vista 3D: per modificare torna in 2D')}</div>}
        <div className="tool-head">
          {[SELECT, ERASE].map((t) => (
            <button key={t.id} className={`tool ${tool.id === t.id ? 'on' : ''}`} onClick={() => pickTool(t)} title={T(t.label)} aria-label={T(t.label)}>
              <ToolIcon tool={t} teamColors={board.teamColors} ball={sport.ball} drawColor={drawColor} kits={board.kits} />
            </button>
          ))}
          <div className="color-pick">
            <button className="tool" onClick={() => setColorOpen((o) => !o)} title={T('Colore disegno')} aria-label={T('Colore disegno')}>
              <i className="dot" style={{ background: drawColor }} />
            </button>
            {colorOpen && (
              <div className="popover">
                <Swatches value={drawColor} onChange={(c) => { setDrawColor(c); setColorOpen(false) }} />
              </div>
            )}
          </div>
          <div className="groups">
            {(Object.keys(TOOLS) as ToolGroup[]).map((gk) => (
              <button key={gk} className={group === gk ? 'on' : ''} onClick={() => setGroup(gk)}>
                {T(GROUP_LABEL[gk])}
              </button>
            ))}
          </div>
        </div>
        <div className="tool-list">
          {TOOLS[group].map((t) => (
            <button key={t.id} className={`tool ${tool.id === t.id ? 'on' : ''}`} onClick={() => pickTool(t)} title={T(t.label)} aria-label={T(t.label)}>
              <ToolIcon tool={t} teamColors={board.teamColors} ball={sport.ball} drawColor={drawColor} kits={board.kits} />
              <span>{T(t.label)}</span>
            </button>
          ))}
        </div>
      </nav>

      <footer className="frames" aria-label={T('Fotogrammi')}>
        <button className={`icon-btn play ${playing ? 'active' : ''}`} onClick={play} aria-label={playing ? T('Ferma') : T('Riproduci')} title={playing ? T('Ferma') : T('Riproduci')}>
          <Icon name={playing ? 'stop' : 'play'} />
        </button>
        <div className="frame-list">
          {board.frames.map((f, i) => {
            const active = anim ? anim.frameIndex === i : i === frameIndex
            return (
              <button key={f.id} className={`frame-chip ${active ? 'on' : ''}`} onClick={() => { setPlaying(false); setFi(i); setSel(null) }}>
                {i + 1}
                {anim && anim.frameIndex === i && <i className="prog" style={{ width: `${anim.progress * 100}%` }} />}
              </button>
            )
          })}
          <button className="frame-chip add" onClick={addFrame} disabled={playing} aria-label={T('Aggiungi fotogramma')} title={T('Aggiungi fotogramma (copia il corrente)')}>
            <Icon name="plus" size={18} />
          </button>
        </div>
        {frameIndex > 0 && !playing && (
          <button className="chip" onClick={cycleDuration} title={T('Durata del movimento verso questo fotogramma')}>
            <Icon name="clock" size={16} /> {(frame.duration / 1000).toFixed(1)}s
          </button>
        )}
        <button className="chip" onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])} title={T('Velocità')}>
          {speed}×
        </button>
        <button className={`chip ${loop ? 'on' : ''}`} onClick={() => setLoop(!loop)} title={T('Ripeti in loop')}>⟳</button>
        <IconButton icon="trash" label={T('Elimina fotogramma')} onClick={deleteFrame} disabled={board.frames.length < 2 || playing} />
      </footer>

      {voice && (
        <Suspense fallback={null}>
          <VoiceOver board={board} projectName={project.name} mode={is3d ? '3d' : '2d'} onClose={() => setVoice(false)} />
        </Suspense>
      )}
      {sheet === 'boards' && <BoardsSheet project={project} current={bi} onSelect={selectBoard} onProject={(p) => { projectRef.current = p; onChange(p) }} onClose={() => setSheet(null)} />}
      {sheet === 'settings' && (
        <SettingsSheet board={board} onCommit={commit} onClose={() => setSheet(null)} onFormations={() => setSheet('formations')} onRosters={() => setSheet('rosters')} toast={toast} />
      )}
      {sheet === 'formations' && (
        <FormationsSheet board={board} frameId={frame.id} rosters={rosters} onCommit={commit} onClose={() => setSheet(null)} />
      )}
      {sheet === 'rosters' && (
        <RostersSheet rosters={rosters} onRosters={onRosters} board={board} onCommit={commit} onClose={() => setSheet(null)} toast={toast} />
      )}
      {sheet === 'notes' && (
        <ExerciseSheet project={project} board={board} begin={snapshot} live={writeBoard} onProject={(p) => { projectRef.current = p; onChange(p) }} onClose={() => setSheet(null)} />
      )}
      {sheet === 'export' && (
        <Sheet title={pdfPick ? 'Documento PDF' : 'Esporta e condividi'} onClose={() => { if (!busy) { setSheet(null); setPdfPick(false) } }}>
          {busy ? (
            <p className="busy">{busy}</p>
          ) : pdfPick ? (
            <div className="export-list">
              {PDF_TEMPLATES.map((t) => (
                <button key={t.id} className="btn block tpl" onClick={() => doExport('pdf', t.id)}>
                  <strong>{T(t.name)}</strong>
                  <small>{T(t.desc)}</small>
                </button>
              ))}
              <button className="btn" style={{ marginTop: 12 }} onClick={() => setPdfPick(false)}>‹ {T('Indietro')}</button>
            </div>
          ) : (
            <div className="export-list">
              <button className="btn block" onClick={() => doExport('png')}>
                🖼️ {T('Immagine PNG')} <small>{T('fotogramma {n}', { n: frameIndex + 1 })}</small>
              </button>
              <button className="btn block" onClick={() => doExport('video')} disabled={board.frames.length < 2 || !videoSupported()}>
                🎬 {T('Video dell’animazione')} <small>{board.frames.length < 2 ? T('serve più di un fotogramma') : videoSupported() ? `${(total / 1000).toFixed(1)}s` : T('non supportato qui')}</small>
              </button>
              <button className="btn block" onClick={() => doExport('video3d')} disabled={board.frames.length < 2 || !videoSupported()}>
                🎥 {T('Video 3D')} <small>{is3d ? T('con l’inquadratura attuale') : T('apri la vista 3D per scegliere l’inquadratura')}</small>
              </button>
              <button className="btn block" onClick={() => { setSheet(null); setPlaying(false); setVoice(true) }} disabled={board.frames.length < 2 || !videoSupported() || !navigator.mediaDevices}>
                🎙️ {T('Video con commento vocale')} <small>{is3d ? T('in 3D') : T('in 2D')}</small>
              </button>
              <button className="btn block" onClick={() => setPdfPick(true)}>
                📄 {T('Documento PDF')} <small>{T('seduta, playbook o esercizio')}</small>
              </button>
              <button className="btn block" onClick={() => doExport('project')}>
                📁 {T('File progetto')} <small>{T('da reimportare su un altro dispositivo')}</small>
              </button>
            </div>
          )}
        </Sheet>
      )}
    </div>
  )
}
