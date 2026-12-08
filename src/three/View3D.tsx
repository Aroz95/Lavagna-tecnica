import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { t } from '../i18n'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Board, FramePos } from '../model/types'
import { CAMERA_PRESETS, Scene3D, type CameraPreset } from './Scene3D'

export interface Segment {
  from?: Record<string, FramePos>
  to?: Record<string, FramePos>
  progress: number
}

export interface CameraState {
  pos: [number, number, number]
  target: [number, number, number]
  /** lavagna e campo a cui si riferisce l'inquadratura */
  key?: string
}

export const cameraKey = (b: Board) => `${b.id}|${b.sport}|${b.variant ?? ''}|${b.view}`

/** Ultima inquadratura usata nella vista 3D (per l'export video). */
export const lastCamera: { current: CameraState | null } = { current: null }

interface Props {
  board: Board
  positions: Record<string, FramePos>
  seg: Segment
  frameId: string
  compact?: boolean
}

export default function View3D({ board, positions, seg, frameId, compact }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<Scene3D | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const live = useRef({ positions, seg, key: cameraKey(board) })
  live.current = { positions, seg, key: cameraKey(board) }
  const tween = useRef<{ from: THREE.Vector3; to: THREE.Vector3; tf: THREE.Vector3; tt: THREE.Vector3; t0: number } | null>(null)
  const [preset, setPreset] = useState<CameraPreset>('stand')
  const [error, setError] = useState<string | null>(null)
  const fieldKey = useRef('')

  // creazione della scena e ciclo di disegno
  useEffect(() => {
    const canvas = canvasRef.current!
    let scene: Scene3D
    try {
      scene = new Scene3D(canvas)
    } catch {
      setError(t('La grafica 3D non è disponibile su questo dispositivo.'))
      return
    }
    sceneRef.current = scene
    const controls = new OrbitControls(scene.camera, canvas)
    controls.enableDamping = true
    controls.dampingFactor = 0.1
    controls.maxPolarAngle = Math.PI / 2 - 0.04
    controls.screenSpacePanning = false
    controls.addEventListener('start', () => {
      tween.current = null
    })
    controlsRef.current = controls

    const ro = new ResizeObserver(() => {
      const r = wrapRef.current!.getBoundingClientRect()
      scene.resize(Math.max(1, r.width), Math.max(1, r.height))
    })
    ro.observe(wrapRef.current!)

    let raf = 0
    const loop = (now: number) => {
      const tw = tween.current
      if (tw) {
        const k = Math.min(1, (now - tw.t0) / 650)
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
        scene.camera.position.lerpVectors(tw.from, tw.to, e)
        controls.target.lerpVectors(tw.tf, tw.tt, e)
        if (k >= 1) tween.current = null
      }
      controls.update()
      scene.update(live.current.positions, live.current.seg, now)
      scene.render()
      lastCamera.current = {
        pos: scene.camera.position.toArray() as [number, number, number],
        target: controls.target.toArray() as [number, number, number],
        key: live.current.key,
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      controls.dispose()
      scene.dispose()
      sceneRef.current = null
    }
  }, [])

  const applyPreset = (p: CameraPreset, animate = true) => {
    const scene = sceneRef.current, controls = controlsRef.current
    if (!scene || !controls) return
    const c = scene.cameraFor(p)
    const D = c.pos.distanceTo(c.target)
    controls.minDistance = D * 0.08
    controls.maxDistance = D * 3
    setPreset(p)
    if (!animate) {
      scene.camera.position.copy(c.pos)
      controls.target.copy(c.target)
      return
    }
    tween.current = { from: scene.camera.position.clone(), to: c.pos, tf: controls.target.clone(), tt: c.target, t0: performance.now() }
  }

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    scene.setBoard(board)
    // nuovo campo (sport, variante o vista diversi): reinquadra
    const key = `${board.sport}|${board.variant ?? ''}|${board.view}`
    if (fieldKey.current !== key) {
      fieldKey.current = key
      applyPreset(preset, false)
    }
    scene.setGroundFrame(frameId)
  }, [board, frameId])

  return (
    <div className="view3d" ref={wrapRef}>
      <canvas ref={canvasRef} className="view3d-canvas" />
      {error && <div className="view3d-error">{error}</div>}
      {!error && (
        <div className={`cam-presets ${compact ? 'compact' : ''}`}>
          {CAMERA_PRESETS.map((p) => (
            <button key={p.id} className={`chip ${preset === p.id ? 'on' : ''}`} onClick={() => applyPreset(p.id)}>
              {t(p.label)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
