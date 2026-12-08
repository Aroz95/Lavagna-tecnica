import type { Board, FramePos } from './types'

/** Pausa su ogni fotogramma durante la riproduzione (ms). */
export const HOLD_MS = 350

export const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

export function totalDuration(board: Board): number {
  let t = HOLD_MS
  for (let i = 1; i < board.frames.length; i++) t += board.frames[i].duration + HOLD_MS
  return t
}

export interface AnimState {
  positions: Record<string, FramePos>
  /** indice del fotogramma di partenza del segmento corrente */
  frameIndex: number
  /** 0..1 avanzamento nella transizione (0 durante la pausa) */
  progress: number
}

function lerpAngle(a: number, b: number, t: number) {
  const d = ((b - a + 540) % 360) - 180
  return a + d * t
}

/** Posizioni interpolate al tempo t (ms) dall'inizio dell'animazione. */
export function stateAt(board: Board, t: number): AnimState {
  const frames = board.frames
  if (frames.length === 1 || t <= HOLD_MS) return { positions: frames[0].positions, frameIndex: 0, progress: 0 }
  let acc = HOLD_MS
  for (let i = 1; i < frames.length; i++) {
    const d = frames[i].duration
    if (t < acc + d) {
      const k = ease((t - acc) / d)
      const a = frames[i - 1].positions
      const b = frames[i].positions
      const positions: Record<string, FramePos> = {}
      for (const id of Object.keys(b)) {
        const pa = a[id] ?? b[id]
        const pb = b[id]
        positions[id] = {
          x: pa.x + (pb.x - pa.x) * k,
          y: pa.y + (pb.y - pa.y) * k,
          r: pa.r != null || pb.r != null ? lerpAngle(pa.r ?? 0, pb.r ?? 0, k) : undefined,
        }
      }
      return { positions, frameIndex: i - 1, progress: k }
    }
    acc += d
    if (t < acc + HOLD_MS) return { positions: frames[i].positions, frameIndex: i, progress: 0 }
    acc += HOLD_MS
  }
  const last = frames.length - 1
  return { positions: frames[last].positions, frameIndex: last, progress: 0 }
}
