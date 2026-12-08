import { Suspense, lazy, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { t as T } from '../i18n'
import { BoardSvg } from '../board/BoardSvg'
import { stateAt, totalDuration } from '../model/anim'
import { INTENSITY_LABEL, PHASE_LABEL, equipmentSummary, playersSummary } from '../model/session'
import type { Board, Project } from '../model/types'
import { Icon } from '../ui/ui'
import { VideoList, VideoPlayer } from '../editor/Videos'
import type { VideoLink } from '../model/types'

const View3D = lazy(() => import('../three/View3D'))

interface Props {
  project: Project
  start: number
  onClose: (lastIndex: number) => void
}

type Stroke = { pts: { x: number; y: number }[]; color: string }

/**
 * Modalità presentazione: lavagne a schermo intero da mostrare alla squadra.
 * Scorri tra le lavagne, avvia l'animazione, mostra le note e disegna
 * sopra con la penna (i tratti non modificano il progetto).
 */
export function Present({ project, start, onClose }: Props) {
  const [bi, setBi] = useState(start)
  const [fi, setFi] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [t, setT] = useState(0)
  const [notes, setNotes] = useState(false)
  const [pen, setPen] = useState(false)
  const [penColor, setPenColor] = useState('#ffe066')
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const [chrome, setChrome] = useState(true)
  const [is3d, setIs3d] = useState(false)
  const [video, setVideo] = useState<VideoLink | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [portrait, setPortrait] = useState(false)

  const raw = project.boards[bi]
  const board: Board = useMemo(() => (raw.orientation === 'auto' ? { ...raw, orientation: portrait ? 'v' : 'h' } : raw), [raw, portrait])
  const frame = board.frames[Math.min(fi, board.frames.length - 1)]
  const total = useMemo(() => totalDuration(board), [board])

  // schermo intero e schermo sempre acceso
  useEffect(() => {
    const el = rootRef.current
    el?.requestFullscreen?.().catch(() => {})
    let lock: { release: () => Promise<void> } | null = null
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }
    nav.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {})
    return () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
      lock?.release().catch(() => {})
    }
  }, [])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setPortrait(e.contentRect.height > e.contentRect.width * 1.05))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // animazione
  const tRef = useRef(0)
  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      tRef.current += now - last
      last = now
      if (tRef.current >= total) {
        setT(total)
        setPlaying(false)
        setFi(board.frames.length - 1)
        return
      }
      setT(tRef.current)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, total, board.frames.length])

  const goBoard = (i: number) => {
    if (i < 0 || i >= project.boards.length) return
    setBi(i)
    setFi(0)
    setPlaying(false)
    setStrokes([])
  }
  const play = () => {
    if (board.frames.length < 2) return
    if (playing) {
      setPlaying(false)
      setFi(stateAt(board, tRef.current).frameIndex)
      return
    }
    tRef.current = 0
    setT(0)
    setStrokes([])
    setPlaying(true)
  }
  const step = (d: 1 | -1) => {
    setPlaying(false)
    setStrokes([])
    setFi((f) => Math.max(0, Math.min(board.frames.length - 1, Math.min(f, board.frames.length - 1) + d)))
  }

  // tastiera / telecomando / tasto indietro
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const biRef = useRef(bi)
  biRef.current = bi
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current(biRef.current)
      else if (e.key === 'ArrowRight' || e.key === 'PageDown') goBoard(biRef.current + 1)
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') goBoard(biRef.current - 1)
      else if (e.key === ' ') {
        e.preventDefault()
        play()
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  // gesti: scorrimento orizzontale per cambiare lavagna, tocco per mostrare/nascondere i comandi, penna
  const swipe = useRef<{ x: number; y: number; t: number } | null>(null)
  const drawing = useRef(false)
  const local = (e: { clientX: number; clientY: number }) => {
    const r = stageRef.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const onDown = (e: RPointerEvent) => {
    if (is3d) return // in 3D i gesti ruotano la camera
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    if (pen) {
      drawing.current = true
      setStrokes((s) => [...s, { pts: [local(e)], color: penColor }])
      return
    }
    swipe.current = { x: e.clientX, y: e.clientY, t: Date.now() }
  }
  const onMove = (e: RPointerEvent) => {
    if (!drawing.current) return
    const p = local(e)
    setStrokes((s) => {
      const last = s[s.length - 1]
      const q = last.pts[last.pts.length - 1]
      if (Math.hypot(p.x - q.x, p.y - q.y) < 2) return s
      return [...s.slice(0, -1), { ...last, pts: [...last.pts, p] }]
    })
  }
  const onUp = (e: RPointerEvent) => {
    if (drawing.current) {
      drawing.current = false
      return
    }
    const s = swipe.current
    swipe.current = null
    if (!s) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) goBoard(bi + (dx < 0 ? 1 : -1))
    else if (Math.abs(dx) < 8 && Math.abs(dy) < 8 && Date.now() - s.t < 350) setChrome((c) => !c)
  }

  const anim = playing ? stateAt(board, t) : null
  const positions = anim ? anim.positions : frame.positions
  const frameId = anim ? board.frames[anim.frameIndex].id : frame.id
  const ex = raw.exercise ?? {}
  const meta = [ex.phase && T(PHASE_LABEL[ex.phase]), ex.duration ? `${ex.duration} min` : '', ex.intensity && T('Intensità {v}', { v: T(INTENSITY_LABEL[ex.intensity]).toLowerCase() })].filter(Boolean).join(' · ')
  const noteRows: [string, string][] = (
    [
      ['Descrizione', raw.notes],
      ['Giocatori', ex.players || playersSummary(raw)],
      ['Spazio', ex.area ?? ''],
      ['Obiettivi', ex.objectives ?? ''],
      ['Regole', ex.rules ?? ''],
      ['Punti chiave', ex.coaching ?? ''],
      ['Varianti', ex.variants ?? ''],
      ['Materiale', ex.equipment || equipmentSummary(raw)],
    ] as [string, string][]
  ).filter(([, v]) => v && v.trim())

  return (
    <div className={`present ${chrome ? '' : 'bare'}`} ref={rootRef}>
      <div className="present-stage" ref={stageRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        {is3d ? (
          <Suspense fallback={<div className="view3d-loading">{T('Carico la vista 3D…')}</div>}>
            <View3D
              board={raw}
              positions={positions}
              frameId={frameId}
              compact
              seg={anim ? { from: board.frames[anim.frameIndex].positions, to: board.frames[anim.frameIndex + 1]?.positions, progress: anim.progress } : { from: fi > 0 ? board.frames[Math.min(fi, board.frames.length - 1) - 1].positions : undefined, to: frame.positions, progress: 1 }}
            />
          </Suspense>
        ) : (
          <BoardSvg board={board} positions={positions} frameId={frameId} ghosts={null} svgProps={{ className: 'present-svg' }} />
        )}
        <svg className="present-ink" aria-hidden>
          {strokes.map((s, i) => (
            <polyline key={i} points={s.pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={s.color} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </svg>
      </div>

      <div className="present-top">
        <div className="present-title">
          <strong>{bi + 1}/{project.boards.length} · {raw.name}</strong>
          {meta && <small>{meta}</small>}
        </div>
        <button className="icon-btn" aria-label={T('Chiudi presentazione')} onClick={() => onClose(bi)}><Icon name="close" /></button>
      </div>

      {notes && (noteRows.length > 0 || !!raw.videos?.length) && (
        <aside className="present-notes" onPointerDown={(e) => e.stopPropagation()}>
          {noteRows.map(([k, v]) => (
            <div key={k}>
              <h4>{T(k)}</h4>
              <p>{v}</p>
            </div>
          ))}
          {!!raw.videos?.length && (
            <div>
              <h4>{T('Video')}</h4>
              <VideoList videos={raw.videos} onPlay={setVideo} />
            </div>
          )}
        </aside>
      )}

      {video && <VideoPlayer video={video} onClose={() => setVideo(null)} />}
      <div className="present-bar" onPointerDown={(e) => e.stopPropagation()}>
        <button className="icon-btn" aria-label={T('Lavagna precedente')} onClick={() => goBoard(bi - 1)} disabled={bi === 0}><Icon name="back" /></button>
        {board.frames.length > 1 && (
          <>
            <button className="icon-btn" aria-label={T('Fotogramma precedente')} onClick={() => step(-1)} disabled={playing || fi === 0}>‹</button>
            <button className={`icon-btn play ${playing ? 'active' : ''}`} aria-label={playing ? T('Ferma') : T('Riproduci')} onClick={play}><Icon name={playing ? 'stop' : 'play'} /></button>
            <span className="present-frame">{(anim ? anim.frameIndex : Math.min(fi, board.frames.length - 1)) + 1}/{board.frames.length}</span>
            <button className="icon-btn" aria-label={T('Fotogramma successivo')} onClick={() => step(1)} disabled={playing || fi >= board.frames.length - 1}>›</button>
          </>
        )}
        <span className="spacer" />
        <button className={`mode-btn ${is3d ? 'on' : ''}`} onClick={() => { setIs3d(!is3d); setPen(false); setStrokes([]) }}>{is3d ? '2D' : '3D'}</button>
        <button disabled={is3d} className={`icon-btn ${pen ? 'active' : ''}`} aria-label={T('Penna')} title={T('Penna')} onClick={() => setPen(!pen)}><Icon name="edit" /></button>
        {pen && (
          <>
            {['#ffe066', '#ff5d5d', '#ffffff', '#4dabf7'].map((c) => (
              <button key={c} className={`swatch ${penColor === c ? 'on' : ''}`} style={{ background: c }} aria-label={T('Colore {c}', { c })} onClick={() => setPenColor(c)} />
            ))}
            <button className="icon-btn" aria-label={T('Cancella disegni')} title={T('Cancella disegni')} onClick={() => setStrokes([])}><Icon name="trash" /></button>
          </>
        )}
        <button className={`icon-btn ${notes ? 'active' : ''}`} aria-label={T('Note')} title={T('Note')} onClick={() => setNotes(!notes)} disabled={!noteRows.length && !raw.videos?.length}><Icon name="notes" /></button>
        <button className="icon-btn" aria-label={T('Lavagna successiva')} onClick={() => goBoard(bi + 1)} disabled={bi === project.boards.length - 1}>
          <span style={{ display: 'inline-block', transform: 'scaleX(-1)' }}><Icon name="back" /></span>
        </button>
      </div>
    </div>
  )
}
