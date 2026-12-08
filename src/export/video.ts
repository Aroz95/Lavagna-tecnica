import { Muxer as Mp4Muxer, ArrayBufferTarget as Mp4Target } from 'mp4-muxer'
import { Muxer as WebmMuxer, ArrayBufferTarget as WebmTarget } from 'webm-muxer'
import { stateAt, totalDuration } from '../model/anim'
import type { Board } from '../model/types'
import { t } from '../i18n'
import { exportSize, renderToCanvas } from './render'

export interface VideoResult {
  blob: Blob
  ext: 'mp4' | 'webm'
}

type Container = 'mp4' | 'webm'
const VIDEO_CODECS: { codec: string; container: Container }[] = [
  { codec: 'avc1.640028', container: 'mp4' },
  { codec: 'avc1.4d0028', container: 'mp4' },
  { codec: 'avc1.42001f', container: 'mp4' },
  { codec: 'vp09.00.31.08', container: 'webm' },
  { codec: 'vp8', container: 'webm' },
]

export function videoSupported(): boolean {
  return typeof window !== 'undefined' && 'VideoEncoder' in window && 'VideoFrame' in window
}

async function videoOk(codec: string, w: number, h: number, fps: number) {
  try {
    return (await VideoEncoder.isConfigSupported({ codec, width: w, height: h, bitrate: 5_000_000, framerate: fps })).supported
  } catch {
    return false
  }
}

async function audioOk(codec: string, sampleRate: number, ch: number) {
  if (!('AudioEncoder' in window)) return false
  try {
    return (await AudioEncoder.isConfigSupported({ codec, sampleRate, numberOfChannels: ch, bitrate: 128_000 })).supported
  } catch {
    return false
  }
}

interface Plan {
  video: string
  container: Container
  audio?: { encoder: string; muxer: 'aac' | 'opus' }
}

/** Sceglie codec e contenitore; con l'audio prova AAC/MP4, poi Opus/MP4, poi Opus/WebM. */
async function plan(w: number, h: number, fps: number, audio?: AudioBuffer): Promise<Plan | null> {
  for (const v of VIDEO_CODECS) {
    if (!(await videoOk(v.codec, w, h, fps))) continue
    if (!audio) return { video: v.codec, container: v.container }
    const sr = audio.sampleRate, ch = Math.min(2, audio.numberOfChannels)
    if (v.container === 'mp4') {
      if (await audioOk('mp4a.40.2', sr, ch)) return { video: v.codec, container: 'mp4', audio: { encoder: 'mp4a.40.2', muxer: 'aac' } }
      if (await audioOk('opus', sr, ch)) return { video: v.codec, container: 'mp4', audio: { encoder: 'opus', muxer: 'opus' } }
    } else if (await audioOk('opus', sr, ch)) {
      return { video: v.codec, container: 'webm', audio: { encoder: 'opus', muxer: 'opus' } }
    }
  }
  // nessun codec audio: video muto piuttosto che niente
  return audio ? plan(w, h, fps) : null
}

/**
 * Codifica un video fotogramma per fotogramma (non in tempo reale), con audio facoltativo.
 * draw(i) disegna il fotogramma i e restituisce la sorgente da codificare.
 */
export async function encodeVideo(
  w: number,
  h: number,
  n: number,
  fps: number,
  draw: (i: number) => Promise<CanvasImageSource>,
  onProgress?: (p: number) => void,
  audio?: AudioBuffer,
): Promise<VideoResult & { hasAudio: boolean }> {
  if (!videoSupported()) throw new Error(t('Questo dispositivo non supporta la creazione di video'))
  const p = await plan(w, h, fps, audio)
  if (!p) throw new Error(t('Nessun codec video disponibile su questo dispositivo'))
  const ch = audio ? Math.min(2, audio.numberOfChannels) : 0
  const sr = audio?.sampleRate ?? 48000
  const withAudio = !!(audio && p.audio)

  const mp4 = p.container === 'mp4'
    ? new Mp4Muxer({
        target: new Mp4Target(),
        video: { codec: 'avc', width: w, height: h },
        audio: withAudio ? { codec: p.audio!.muxer, numberOfChannels: ch, sampleRate: sr } : undefined,
        fastStart: 'in-memory',
        firstTimestampBehavior: 'offset',
      })
    : null
  const webm = p.container === 'webm'
    ? new WebmMuxer({
        target: new WebmTarget(),
        video: { codec: p.video.startsWith('vp09') ? 'V_VP9' : 'V_VP8', width: w, height: h, frameRate: fps },
        audio: withAudio ? { codec: 'A_OPUS', numberOfChannels: ch, sampleRate: sr } : undefined,
        firstTimestampBehavior: 'offset',
      })
    : null

  let error: unknown = null
  const venc = new VideoEncoder({
    output: (chunk, meta) => (mp4 ? mp4.addVideoChunk(chunk, meta) : webm!.addVideoChunk(chunk, meta)),
    error: (e) => (error = e),
  })
  venc.configure({ codec: p.video, width: w, height: h, bitrate: 5_000_000, framerate: fps })

  let aenc: AudioEncoder | null = null
  let audioPos = 0 // campioni già inviati
  const totalSamples = audio ? Math.min(audio.length, Math.ceil((n / fps) * sr)) : 0
  if (withAudio) {
    aenc = new AudioEncoder({
      output: (chunk, meta) => (mp4 ? mp4.addAudioChunk(chunk, meta) : webm!.addAudioChunk(chunk, meta)),
      error: (e) => (error = e),
    })
    aenc.configure({ codec: p.audio!.encoder, sampleRate: sr, numberOfChannels: ch, bitrate: 128_000 })
  }
  /** Invia l'audio fino al campione "until" (blocchi da 20 ms). */
  const pushAudio = (until: number) => {
    if (!aenc || !audio) return
    const block = Math.round(sr * 0.02)
    while (audioPos < Math.min(until, totalSamples)) {
      const len = Math.min(block, totalSamples - audioPos)
      const data = new Float32Array(len * ch)
      for (let c = 0; c < ch; c++) data.set(audio.getChannelData(c).subarray(audioPos, audioPos + len), c * len)
      const ad = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: len, numberOfChannels: ch, timestamp: Math.round((audioPos / sr) * 1_000_000), data })
      aenc.encode(ad)
      ad.close()
      audioPos += len
    }
  }

  for (let i = 0; i < n; i++) {
    if (error) throw error
    const src = await draw(i)
    const vf = new VideoFrame(src as HTMLCanvasElement, { timestamp: Math.round((i * 1_000_000) / fps), duration: Math.round(1_000_000 / fps) })
    venc.encode(vf, { keyFrame: i % (fps * 2) === 0 })
    vf.close()
    pushAudio(Math.round(((i + 1) / fps) * sr))
    while (venc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 5))
    onProgress?.((i + 1) / n)
  }
  pushAudio(totalSamples)
  await venc.flush()
  venc.close()
  if (aenc) {
    await aenc.flush()
    aenc.close()
  }
  if (error) throw error
  if (mp4) {
    mp4.finalize()
    return { blob: new Blob([mp4.target.buffer], { type: 'video/mp4' }), ext: 'mp4', hasAudio: withAudio }
  }
  webm!.finalize()
  return { blob: new Blob([webm!.target.buffer], { type: 'video/webm' }), ext: 'webm', hasAudio: withAudio }
}

export interface FrameRenderer {
  w: number
  h: number
  /** disegna l'animazione al tempo t (ms) e restituisce la tela */
  draw: (t: number) => Promise<CanvasImageSource>
  dispose: () => void
}

/** Disegnatore 2D della lavagna. */
export function create2DRenderer(board: Board): FrameRenderer {
  const { w, h } = exportSize(board, 1280)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const total = totalDuration(board)
  return {
    w,
    h,
    draw: async (t) => {
      const st = stateAt(board, Math.min(t, total))
      await renderToCanvas(ctx, board, st.positions, board.frames[st.frameIndex].id, w, h)
      return canvas
    },
    dispose: () => {},
  }
}

/** Video di un disegnatore per una durata (ms), con audio facoltativo. */
export async function renderVideo(r: FrameRenderer, durationMs: number, onProgress?: (p: number) => void, audio?: AudioBuffer, fps = 30) {
  const n = Math.max(1, Math.ceil((durationMs / 1000) * fps))
  try {
    return await encodeVideo(r.w, r.h, n, fps, (i) => r.draw((i / fps) * 1000), onProgress, audio)
  } finally {
    r.dispose()
  }
}

/** Esporta l'animazione 2D come video. */
export async function exportVideo(board: Board, onProgress?: (p: number) => void): Promise<VideoResult> {
  return renderVideo(create2DRenderer(board), totalDuration(board) + 400, onProgress)
}
