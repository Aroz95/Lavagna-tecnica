import { stateAt, totalDuration } from '../model/anim'
import type { Board } from '../model/types'
import { renderVideo, type FrameRenderer, type VideoResult } from '../export/video'
import { Scene3D } from './Scene3D'
import { cameraKey, type CameraState } from './View3D'

/** Disegnatore 3D della lavagna, con l'inquadratura indicata (o la tribuna). */
export function create3DRenderer(board: Board, cam: CameraState | null): FrameRenderer {
  const w = 1280, h = 720
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const scene = new Scene3D(canvas, { preserveDrawingBuffer: true })
  scene.renderer.setPixelRatio(1)
  scene.resize(w, h)
  scene.setBoard(board)
  const c = cam && cam.key === cameraKey(board)
    ? cam
    : (() => {
        const p = scene.cameraFor('stand')
        return { pos: p.pos.toArray() as [number, number, number], target: p.target.toArray() as [number, number, number] }
      })()
  scene.camera.position.set(...c.pos)
  scene.camera.lookAt(...c.target)
  const total = totalDuration(board)
  const fr = board.frames
  return {
    w,
    h,
    draw: async (t) => {
      const st = stateAt(board, Math.min(t, total))
      await scene.setGroundFrame(fr[st.frameIndex].id)
      const moving = st.progress > 0
      scene.update(
        st.positions,
        {
          from: moving ? fr[st.frameIndex].positions : st.frameIndex > 0 ? fr[st.frameIndex - 1].positions : undefined,
          to: moving ? fr[st.frameIndex + 1]?.positions : fr[st.frameIndex].positions,
          progress: moving ? st.progress : 1,
        },
        t,
      )
      scene.render()
      return canvas
    },
    dispose: () => scene.dispose(),
  }
}

/** Video dell'animazione vista in 3D, con l'inquadratura scelta. */
export async function export3DVideo(board: Board, cam: CameraState | null, onProgress?: (p: number) => void): Promise<VideoResult> {
  return renderVideo(create3DRenderer(board, cam), totalDuration(board) + 400, onProgress)
}
