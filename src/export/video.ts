import { Muxer as Mp4Muxer, ArrayBufferTarget as Mp4Target } from 'mp4-muxer'
import { Muxer as WebmMuxer, ArrayBufferTarget as WebmTarget } from 'webm-muxer'
import { stateAt, totalDuration } from '../model/anim'
import type { Board } from '../model/types'
import { exportSize, renderToCanvas } from './render'

export interface VideoResult {
  blob: Blob
  ext: 'mp4' | 'webm'
}

type Candidate = { codec: string; container: 'mp4' | 'webm' }

const CANDIDATES: Candidate[] = [
  { codec: 'avc1.640028', container: 'mp4' },
  { codec: 'avc1.4d0028', container: 'mp4' },
  { codec: 'avc1.42001f', container: 'mp4' },
  { codec: 'vp09.00.31.08', container: 'webm' },
  { codec: 'vp8', container: 'webm' },
]

export function videoSupported(): boolean {
  return typeof window !== 'undefined' && 'VideoEncoder' in window && 'VideoFrame' in window
}

async function pickCodec(w: number, h: number, fps: number): Promise<Candidate | null> {
  for (const c of CANDIDATES) {
    try {
      const r = await VideoEncoder.isConfigSupported({ codec: c.codec, width: w, height: h, bitrate: 4_000_000, framerate: fps })
      if (r.supported) return c
    } catch {
      /* prova il prossimo */
    }
  }
  return null
}

/**
 * Codifica un video fotogramma per fotogramma (non in tempo reale).
 * draw(i) deve disegnare il fotogramma i e restituire la sorgente da codificare.
 */
export async function encodeVideo(w: number, h: number, n: number, fps: number, draw: (i: number) => Promise<CanvasImageSource>, onProgress?: (p: number) => void): Promise<VideoResult> {
  if (!videoSupported()) throw new Error('Questo dispositivo non supporta la creazione di video')
  const cand = await pickCodec(w, h, fps)
  if (!cand) throw new Error('Nessun codec video disponibile su questo dispositivo')
  const mp4 = cand.container === 'mp4'
    ? new Mp4Muxer({ target: new Mp4Target(), video: { codec: 'avc', width: w, height: h }, fastStart: 'in-memory' })
    : null
  const webm = cand.container === 'webm'
    ? new WebmMuxer({ target: new WebmTarget(), video: { codec: cand.codec.startsWith('vp09') ? 'V_VP9' : 'V_VP8', width: w, height: h, frameRate: fps } })
    : null
  let error: unknown = null
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      if (mp4) mp4.addVideoChunk(chunk, meta)
      else webm!.addVideoChunk(chunk, meta)
    },
    error: (e) => {
      error = e
    },
  })
  encoder.configure({ codec: cand.codec, width: w, height: h, bitrate: 5_000_000, framerate: fps })
  for (let i = 0; i < n; i++) {
    if (error) throw error
    const src = await draw(i)
    const vf = new VideoFrame(src as CanvasImageSource & HTMLCanvasElement, { timestamp: Math.round((i * 1_000_000) / fps), duration: Math.round(1_000_000 / fps) })
    encoder.encode(vf, { keyFrame: i % (fps * 2) === 0 })
    vf.close()
    while (encoder.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 5))
    onProgress?.((i + 1) / n)
  }
  await encoder.flush()
  encoder.close()
  if (error) throw error
  if (mp4) {
    mp4.finalize()
    return { blob: new Blob([mp4.target.buffer], { type: 'video/mp4' }), ext: 'mp4' }
  }
  webm!.finalize()
  return { blob: new Blob([webm!.target.buffer], { type: 'video/webm' }), ext: 'webm' }
}

/** Esporta l'animazione 2D come video. */
export async function exportVideo(board: Board, onProgress?: (p: number) => void, fps = 30): Promise<VideoResult> {
  const { w, h } = exportSize(board, 1280)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const n = Math.ceil(((totalDuration(board) + 400) / 1000) * fps)
  return encodeVideo(w, h, n, fps, async (i) => {
    const st = stateAt(board, (i / fps) * 1000)
    await renderToCanvas(ctx, board, st.positions, board.frames[st.frameIndex].id, w, h)
    return canvas
  }, onProgress)
}
