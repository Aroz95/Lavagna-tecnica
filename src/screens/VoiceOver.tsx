import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { t as T } from '../i18n'
import { BoardSvg } from '../board/BoardSvg'
import { stateAt, totalDuration } from '../model/anim'
import type { Board } from '../model/types'
import { safeName, saveOrShare } from '../export/files'
import { Icon } from '../ui/ui'

const View3D = lazy(() => import('../three/View3D'))

type Phase = 'idle' | 'countdown' | 'recording' | 'processing' | 'done' | 'error'

interface Props {
  board: Board
  projectName: string
  mode: '2d' | '3d'
  onClose: () => void
}

const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms / 1000) % 60)).padStart(2, '0')}`

/**
 * Registra un commento vocale mentre l'animazione scorre, poi crea un video
 * con le immagini dell'animazione (2D o 3D) e la voce.
 */
export function VoiceOver({ board, projectName, mode, onClose }: Props) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [count, setCount] = useState(3)
  const [t, setT] = useState(0)
  const [progress, setProgress] = useState(0)
  const [msg, setMsg] = useState('')
  const [result, setResult] = useState<{ blob: Blob; ext: string; hasAudio: boolean } | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const rec = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const t0 = useRef(0)
  const total = totalDuration(board)

  useEffect(() => () => stream.current?.getTracks().forEach((tr) => tr.stop()), [])

  // tempo che scorre durante la registrazione
  useEffect(() => {
    if (phase !== 'recording') return
    let raf = 0
    const tick = () => {
      setT(performance.now() - t0.current)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase])

  const start = async () => {
    setMsg('')
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
    } catch {
      setPhase('error')
      setMsg(T('Non posso usare il microfono. Consenti l’accesso al microfono nelle impostazioni del telefono e riprova.'))
      return
    }
    setPhase('countdown')
    for (let i = 3; i > 0; i--) {
      setCount(i)
      await new Promise((r) => setTimeout(r, 800))
    }
    chunks.current = []
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((m) => MediaRecorder.isTypeSupported(m))
    const r = new MediaRecorder(stream.current, mime ? { mimeType: mime } : undefined)
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data)
    rec.current = r
    r.start(250)
    t0.current = performance.now()
    setT(0)
    setPhase('recording')
  }

  const stop = async () => {
    const r = rec.current
    if (!r) return
    const duration = performance.now() - t0.current
    const stopped = new Promise<void>((res) => (r.onstop = () => res()))
    r.stop()
    await stopped
    stream.current?.getTracks().forEach((tr) => tr.stop())
    setPhase('processing')
    setProgress(0)
    try {
      const blob = new Blob(chunks.current, { type: r.mimeType })
      const ctx = new AudioContext({ sampleRate: 48000 })
      const audio = await ctx.decodeAudioData(await blob.arrayBuffer())
      ctx.close()
      const { renderVideo, create2DRenderer } = await import('../export/video')
      let renderer
      if (mode === '3d') {
        const [{ create3DRenderer }, { lastCamera }] = await Promise.all([import('../three/video3d'), import('../three/View3D')])
        renderer = create3DRenderer(board, lastCamera.current)
      } else renderer = create2DRenderer(board)
      const res = await renderVideo(renderer, Math.max(duration, 500), setProgress, audio)
      setResult(res)
      setPhase('done')
    } catch (e) {
      setPhase('error')
      setMsg(T('Non sono riuscito a creare il video: {m}', { m: e instanceof Error ? e.message : String(e) }))
    }
  }

  const save = async () => {
    if (!result) return
    try {
      await saveOrShare(result.blob, `${safeName(projectName + '-' + board.name)}-commento.${result.ext}`, board.name)
    } catch {
      /* condivisione annullata */
    }
  }

  const playT = phase === 'recording' ? t : 0
  const st = stateAt(board, Math.min(playT, total))
  const fr = board.frames
  const moving = st.progress > 0
  const seg = {
    from: moving ? fr[st.frameIndex].positions : st.frameIndex > 0 ? fr[st.frameIndex - 1].positions : undefined,
    to: moving ? fr[st.frameIndex + 1]?.positions : fr[st.frameIndex].positions,
    progress: moving ? st.progress : 1,
  }

  return (
    <div className="present voice">
      <div className="present-stage">
        {mode === '3d' ? (
          <Suspense fallback={<div className="view3d-loading">{T('Carico la vista 3D…')}</div>}>
            <View3D board={board} positions={st.positions} seg={seg} frameId={fr[st.frameIndex].id} compact />
          </Suspense>
        ) : (
          <BoardSvg board={{ ...board, orientation: board.orientation === 'v' ? 'v' : 'h' }} positions={st.positions} frameId={fr[st.frameIndex].id} svgProps={{ className: 'present-svg' }} />
        )}
        {phase === 'countdown' && <div className="countdown">{count}</div>}
      </div>
      <div className="present-top">
        <div className="present-title">
          <strong>🎙️ {T('Commento vocale')} · {board.name}</strong>
          <small>{mode === '3d' ? T('Video 3D con l’inquadratura scelta') : T('Video 2D')} · {T('animazione {s} s', { s: (total / 1000).toFixed(1) })}</small>
        </div>
        <button className="icon-btn" aria-label={T('Chiudi')} onClick={onClose} disabled={phase === 'recording' || phase === 'processing'}><Icon name="close" /></button>
      </div>
      <div className="voice-panel">
        {phase === 'idle' && (
          <>
            <p>{T('Premi Registra: dopo il conto alla rovescia parte l’animazione e puoi commentarla a voce. Premi Stop quando hai finito.')}</p>
            <button className="btn primary" onClick={start}>{T('● Registra')}</button>
          </>
        )}
        {phase === 'countdown' && <p>{T('Preparati…')}</p>}
        {phase === 'recording' && (
          <>
            <span className="rec-dot" /> <strong>{fmt(t)}</strong>
            <span className="muted small">{t > total ? T('animazione finita: continua a parlare o premi Stop') : T('animazione in corso')}</span>
            <button className="btn danger" onClick={stop}>{T('■ Stop')}</button>
          </>
        )}
        {phase === 'processing' && <p>{T('Creo il video… {p}%', { p: Math.round(progress * 100) })}</p>}
        {phase === 'done' && result && (
          <>
            <p>{result.hasAudio ? T('Video pronto.') : T('Video pronto (questo dispositivo non ha potuto codificare l’audio).')}</p>
            <button className="btn primary" onClick={save}>{T('Salva / condividi')}</button>
            <button className="btn" onClick={() => { setResult(null); setPhase('idle') }}>{T('Registra di nuovo')}</button>
          </>
        )}
        {phase === 'error' && (
          <>
            <p>{msg}</p>
            <button className="btn" onClick={() => setPhase('idle')}>{T('Riprova')}</button>
          </>
        )}
      </div>
    </div>
  )
}
