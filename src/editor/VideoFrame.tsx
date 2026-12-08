import { useEffect, useRef, useState } from 'react'
import { t as T } from '../i18n'
import type { ImageAsset } from '../model/types'
import { pickVideoFile, videoFrameToAsset } from '../export/images'
import { Sheet } from '../ui/ui'

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s % 1) * 10)}`

/** Sceglie un fotogramma da un video (partita, allenamento) da usare come sfondo della lavagna. */
export function VideoFrameSheet({ onPick, onClose }: { onPick: (a: ImageAsset) => void; onClose: () => void }) {
  const [src, setSrc] = useState<string | null>(null)
  const [dur, setDur] = useState(0)
  const [t, setT] = useState(0)
  const [err, setErr] = useState<string | null>(null)
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => () => {
    if (src) URL.revokeObjectURL(src)
  }, [src])

  const choose = async () => {
    const f = await pickVideoFile()
    if (!f) return
    setErr(null)
    setSrc(URL.createObjectURL(f))
  }
  useEffect(() => {
    if (!src) choose()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const seek = (v: number) => {
    const vid = ref.current
    if (!vid) return
    const nt = Math.max(0, Math.min(dur, v))
    vid.currentTime = nt
    setT(nt)
  }

  return (
    <Sheet title={T('Fotogramma da un video')} onClose={onClose} wide>
      {!src ? (
        <div className="row">
          <button className="btn primary" onClick={choose}>{T('Scegli un video')}</button>
          <span className="muted small">{T('Una partita o un allenamento registrato sul telefono.')}</span>
        </div>
      ) : (
        <div className="vf">
          <video
            ref={ref}
            src={src}
            playsInline
            muted
            preload="auto"
            onLoadedMetadata={(e) => setDur(e.currentTarget.duration || 0)}
            onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
            onError={() => setErr(T('Formato video non supportato su questo dispositivo'))}
            controls
          />
          <div className="vf-controls">
            <button className="chip" onClick={() => seek(t - 1)}>−1 s</button>
            <button className="chip" onClick={() => seek(t - 0.04)}>‹</button>
            <input type="range" min={0} max={dur || 0} step={0.04} value={t} onChange={(e) => seek(Number(e.target.value))} aria-label={T('Posizione nel video')} />
            <button className="chip" onClick={() => seek(t + 0.04)}>›</button>
            <button className="chip" onClick={() => seek(t + 1)}>+1 s</button>
            <span className="muted small">{fmt(t)}</span>
          </div>
          {err && <p className="muted">{err}</p>}
          <div className="row end">
            <button className="btn" onClick={choose}>{T('Altro video')}</button>
            <button
              className="btn primary"
              disabled={!!err || !dur}
              onClick={() => {
                const v = ref.current
                if (!v || !v.videoWidth) return
                v.pause()
                onPick(videoFrameToAsset(v))
                onClose()
              }}
            >
              Usa questo fotogramma
            </button>
          </div>
        </div>
      )}
    </Sheet>
  )
}
