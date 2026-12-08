import * as THREE from 'three'
import { getSport, type SportDef } from '../sports/sports'
import type { Board, FramePos, Kit, Piece } from '../model/types'
import { palette } from '../board/Field'
import { pieceColor, PIECE_DEFAULT_COLOR } from '../board/PieceGlyph'
import { makeView, TOKEN_SCALE } from '../board/view'
import { boardSvgString, svgToImage } from '../export/render'
import { DEFAULT_KIT } from '../model/storage'
import { buildFixtures } from './fixtures'
import { imageTexture, labelTexture, shirtTexture, soccerBallTexture } from './textures'

export type CameraPreset = 'top' | 'stand' | 'goal' | 'corner'

export const CAMERA_PRESETS: { id: CameraPreset; label: string }[] = [
  { id: 'stand', label: 'Tribuna' },
  { id: 'top', label: 'Dall’alto' },
  { id: 'goal', label: 'Dietro la porta' },
  { id: 'corner', label: 'Angolo' },
]

const SKIN = new THREE.MeshStandardMaterial({ color: 0xd9a77e, roughness: 0.7 })
const SOCKS_DARK = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 })

interface Figure {
  group: THREE.Group
  sig: string
  legs?: [THREE.Object3D, THREE.Object3D]
  arms?: [THREE.Object3D, THREE.Object3D]
  heading: number
  isBall: boolean
  baseY: number
  /** giocatore immerso in acqua (pallanuoto) */
  swim?: boolean
}

/** Altezza dei giocatori: realistica sui campi piccoli, un po' esagerata sui grandi per leggibilità. */
function playerHeight(s: SportDef): number {
  return Math.max(1.8, s.u * TOKEN_SCALE * 1.45)
}

function std(color: string | number, rough = 0.6) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough })
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  m.castShadow = true
  return m
}

/** Figura stilizzata di un giocatore, alta H, rivolta verso +x. */
function buildPlayer(H: number, color: string, kit: Kit, label: string, name: string, showName: boolean, swim = false): Figure {
  const k = H / 1.8
  const outer = new THREE.Group()
  // in acqua il corpo è immerso: restano fuori testa con calottina e spalle
  const g = new THREE.Group()
  if (swim) g.position.y = -1.38 * k
  outer.add(g)
  const shirt = swim ? SKIN : new THREE.MeshStandardMaterial({ map: shirtTexture(color, kit.pattern, kit.secondary), roughness: 0.7 })
  const sleeve = swim ? SKIN : std(kit.pattern === 'sleeves' ? kit.secondary : color, 0.7)
  const shorts = swim ? std(color === '#f5f5f5' || color === '#ffffff' ? '#1d1f24' : color, 0.6) : std(kit.pattern === 'plain' || kit.pattern === 'sleeves' ? kit.secondary : '#1d1f24', 0.7)
  // gambe con perno all'anca
  const legs: THREE.Object3D[] = []
  for (const side of [-1, 1]) {
    const hip = new THREE.Group()
    hip.position.set(0, 0.86 * k, side * 0.11 * k)
    hip.add(mesh(new THREE.CylinderGeometry(0.075 * k, 0.06 * k, 0.84 * k, 8), SOCKS_DARK, 0, -0.42 * k, 0))
    g.add(hip)
    legs.push(hip)
  }
  g.add(mesh(new THREE.CylinderGeometry(0.21 * k, 0.2 * k, 0.26 * k, 12), shorts, 0, 0.92 * k, 0))
  const torso = mesh(new THREE.CylinderGeometry(0.24 * k, 0.2 * k, 0.56 * k, 16), shirt, 0, 1.32 * k, 0)
  torso.rotation.y = Math.PI / 2
  g.add(torso)
  const arms: THREE.Object3D[] = []
  for (const side of [-1, 1]) {
    const sh = new THREE.Group()
    sh.position.set(0, 1.55 * k, side * 0.3 * k)
    sh.add(mesh(new THREE.CylinderGeometry(0.06 * k, 0.05 * k, 0.58 * k, 8), sleeve, 0, -0.27 * k, 0))
    g.add(sh)
    arms.push(sh)
  }
  g.add(mesh(new THREE.SphereGeometry(0.13 * k, 16, 12), SKIN, 0, 1.73 * k, 0))
  if (swim) {
    // calottina con paraorecchie
    const cap = mesh(new THREE.SphereGeometry(0.142 * k, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), std(color, 0.5), 0, 1.735 * k, 0)
    g.add(cap)
    for (const side of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.045 * k, 0.045 * k, 0.03 * k, 12), std(color, 0.5), 0, 1.71 * k, side * 0.135 * k))
    g.children[g.children.length - 1].rotation.x = Math.PI / 2
    g.children[g.children.length - 2].rotation.x = Math.PI / 2
  }
  if (label || (showName && name)) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(label, showName ? name : '', color), depthTest: false, transparent: true }))
    const sw = Math.max(1.1, H * 0.62)
    sp.scale.set(sw, sw * 0.625, 1)
    sp.position.set(0, swim ? 0.5 * k + sw * 0.4 : H + sw * 0.3, 0)
    sp.renderOrder = 10
    outer.add(sp)
  }
  return { group: outer, sig: '', legs: legs as [THREE.Object3D, THREE.Object3D], arms: arms as [THREE.Object3D, THREE.Object3D], heading: 0, isBall: false, baseY: 0, swim }
}

function buildBall(s: SportDef, H: number): Figure {
  const r = Math.max(0.12, H * 0.07)
  const g = new THREE.Group()
  let m: THREE.Mesh
  switch (s.ball) {
    case 'basket':
      m = mesh(new THREE.SphereGeometry(r, 20, 14), std('#e8701a', 0.8))
      break
    case 'puck':
      m = mesh(new THREE.CylinderGeometry(r, r, r * 0.6, 20), std('#111111', 0.5))
      break
    case 'oval':
      m = mesh(new THREE.SphereGeometry(r, 20, 14), std('#8b4513', 0.7))
      m.scale.set(1.5, 1, 1)
      break
    case 'waterpolo': {
      m = mesh(new THREE.SphereGeometry(r, 24, 16), std('#ffd43b', 0.6))
      for (const rot of [0, Math.PI / 2]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(r * 1.002, r * 0.08, 6, 32), std('#1c3f94', 0.6))
        band.rotation.y = rot
        m.add(band)
      }
      break
    }
    case 'tennis':
      m = mesh(new THREE.SphereGeometry(r * 0.7, 16, 12), std('#d7f02a', 0.9))
      break
    case 'shuttle':
      m = mesh(new THREE.ConeGeometry(r * 0.8, r * 1.4, 12), std('#ffffff', 0.9))
      break
    case 'soccer':
      m = mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshStandardMaterial({ map: soccerBallTexture(), roughness: 0.5 }))
      break
    default:
      m = mesh(new THREE.SphereGeometry(r, 20, 14), std(s.ball === 'volley' ? '#f5f0d8' : '#ffffff', 0.6))
  }
  // in acqua la palla galleggia: solo una parte è sopra la superficie
  const baseY = s.water ? r * 0.45 : s.ball === 'puck' ? r * 0.3 : r
  m.position.y = baseY
  g.add(m)
  return { group: g, sig: '', heading: 0, isBall: true, baseY: 0 }
}

/** Attrezzi in 3D, dimensioni relative all'altezza dei giocatori. */
function buildEquipment(p: Piece, H: number, color: string, image?: { src: string; w: number; h: number }): Figure {
  const k = (H / 1.8) * p.size
  const g = new THREE.Group()
  const c = std(color)
  switch (p.kind) {
    case 'cone':
      g.add(mesh(new THREE.ConeGeometry(0.16 * k, 0.4 * k, 16), c, 0, 0.2 * k, 0))
      g.add(mesh(new THREE.CylinderGeometry(0.2 * k, 0.2 * k, 0.02 * k, 16), c, 0, 0.01 * k, 0))
      break
    case 'disc':
      g.add(mesh(new THREE.CylinderGeometry(0.1 * k, 0.2 * k, 0.07 * k, 16), c, 0, 0.035 * k, 0))
      break
    case 'pole':
      g.add(mesh(new THREE.CylinderGeometry(0.025 * k, 0.025 * k, 1.6 * k, 8), c, 0, 0.8 * k, 0))
      g.add(mesh(new THREE.CylinderGeometry(0.14 * k, 0.16 * k, 0.05 * k, 12), std('#333'), 0, 0.025 * k, 0))
      break
    case 'minigoal':
    case 'goal': {
      const w = (p.kind === 'goal' ? 3 : 1.4) * k, h = (p.kind === 'goal' ? 1.6 : 0.8) * k, d = (p.kind === 'goal' ? 1 : 0.6) * k
      const r = 0.035 * k
      const bar = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => {
        const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2)
        const m = mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 8), c)
        m.position.copy(a).add(b).multiplyScalar(0.5)
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
        g.add(m)
      }
      // la porta guarda verso -x nel sistema locale (rotazione 0 = come in 2D)
      bar(0, 0, -w / 2, 0, h, -w / 2)
      bar(0, 0, w / 2, 0, h, w / 2)
      bar(0, h, -w / 2, 0, h, w / 2)
      bar(d, 0, -w / 2, d, 0, w / 2)
      const net = new THREE.Mesh(new THREE.BoxGeometry(d, h, w), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false }))
      net.position.set(d / 2, h / 2, 0)
      g.add(net)
      g.rotation.y = Math.PI / 2
      const outer = new THREE.Group()
      outer.add(g)
      return { group: outer, sig: '', heading: 0, isBall: false, baseY: 0 }
    }
    case 'ladder': {
      const w = 4 * k, h = 0.5 * k
      for (const z of [-h / 2, h / 2]) {
        const rail = mesh(new THREE.BoxGeometry(w, 0.03 * k, 0.04 * k), c, 0, 0.015 * k, z)
        g.add(rail)
      }
      for (let i = 0; i <= 8; i++) g.add(mesh(new THREE.BoxGeometry(0.04 * k, 0.03 * k, h), c, -w / 2 + (w * i) / 8, 0.015 * k, 0))
      break
    }
    case 'hurdle': {
      const w = 0.8 * k, h = 0.35 * k
      g.add(mesh(new THREE.BoxGeometry(0.04 * k, h, 0.04 * k), c, -w / 2, h / 2, 0), mesh(new THREE.BoxGeometry(0.04 * k, h, 0.04 * k), c, w / 2, h / 2, 0), mesh(new THREE.BoxGeometry(w, 0.04 * k, 0.04 * k), c, 0, h, 0))
      break
    }
    case 'mannequin':
      g.add(mesh(new THREE.CapsuleGeometry(0.22 * k, 1.2 * k, 6, 12), c, 0, 0.82 * k, 0))
      g.add(mesh(new THREE.SphereGeometry(0.14 * k, 12, 10), c, 0, 1.68 * k, 0))
      g.add(mesh(new THREE.CylinderGeometry(0.3 * k, 0.3 * k, 0.04 * k, 16), std('#333'), 0, 0.02 * k, 0))
      break
    case 'flag':
      g.add(mesh(new THREE.CylinderGeometry(0.02 * k, 0.02 * k, 1.5 * k, 8), std('#eeeeee'), 0, 0.75 * k, 0))
      {
        const sh = new THREE.Shape()
        sh.moveTo(0, 0); sh.lineTo(0.45 * k, -0.15 * k); sh.lineTo(0, -0.3 * k)
        const f = mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide }), 0, 1.5 * k, 0)
        g.add(f)
      }
      break
    case 'ring': {
      const t = mesh(new THREE.TorusGeometry(0.4 * k, 0.025 * k, 8, 32), c, 0, 0.03 * k, 0)
      t.rotation.x = Math.PI / 2
      g.add(t)
      break
    }
    case 'image': {
      if (image) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: imageTexture(image.src) }))
        const s = 1.6 * k
        const ar = image.w / image.h
        sp.scale.set(ar >= 1 ? s : s * ar, ar >= 1 ? s / ar : s, 1)
        sp.position.y = sp.scale.y / 2
        g.add(sp)
      }
      break
    }
    default:
      g.add(mesh(new THREE.SphereGeometry(0.2 * k, 12, 10), c, 0, 0.2 * k, 0))
  }
  return { group: g, sig: '', heading: 0, isBall: false, baseY: 0 }
}

/**
 * Scena 3D di una lavagna. Usata dalla vista 3D e dall'export video.
 * Coordinate: il campo è centrato nell'origine, x lungo il campo, z lungo la larghezza.
 */
export class Scene3D {
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera: THREE.PerspectiveCamera
  private board: Board | null = null
  private sport: SportDef | null = null
  private ground: THREE.Mesh | null = null
  private groundTex: THREE.CanvasTexture | null = null
  private groundCanvas = document.createElement('canvas')
  private groundFrame: string | null = null
  private groundKey = ''
  private fixtures: THREE.Group | null = null
  private outer: THREE.Mesh | null = null
  private pool: THREE.Group | null = null
  private figures = new Map<string, Figure>()
  private highlights = new Map<string, THREE.Object3D>()
  private links = new THREE.Group()
  private sun: THREE.DirectionalLight
  private H = 1.8

  constructor(canvas: HTMLCanvasElement, opts: { preserveDrawingBuffer?: boolean } = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!opts.preserveDrawingBuffer })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 2000)
    this.scene.background = new THREE.Color(0x0c0e11)
    this.scene.add(new THREE.HemisphereLight(0xdfefff, 0x3a4a3a, 1.4))
    this.sun = new THREE.DirectionalLight(0xffffff, 1.9)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.bias = -0.0005
    this.scene.add(this.sun, this.sun.target)
    this.scene.add(this.links)
  }

  /** Converte coordinate del campo in coordinate 3D. */
  private P(p: { x: number; y: number }): THREE.Vector3 {
    const s = this.sport!
    return new THREE.Vector3(p.x - s.L / 2, 0, p.y - s.W / 2)
  }

  /** Imposta o aggiorna la lavagna (ricostruisce solo ciò che è cambiato). */
  setBoard(board: Board) {
    const s = getSport(board.sport, board.variant)
    const fieldChanged = !this.board || this.board.sport !== board.sport || this.board.variant !== board.variant || this.board.view !== board.view || this.board.theme !== board.theme
    this.board = board
    this.sport = s
    this.H = playerHeight(s)
    if (fieldChanged) this.buildField()
    this.syncPieces()
  }

  private buildField() {
    const s = this.sport!, b = this.board!
    const view = makeView({ ...b, orientation: 'h' })
    const vb = view.vb
    if (this.ground) {
      this.scene.remove(this.ground)
      this.ground.geometry.dispose()
    }
    if (this.outer) this.scene.remove(this.outer)
    if (this.pool) this.scene.remove(this.pool)
    this.pool = null
    if (this.fixtures) this.scene.remove(this.fixtures)
    const longSide = 2048
    const ratio = vb.w / vb.h
    this.groundCanvas.width = ratio >= 1 ? longSide : Math.round(longSide * ratio)
    this.groundCanvas.height = ratio >= 1 ? Math.round(longSide / ratio) : longSide
    this.groundTex?.dispose()
    this.groundTex = new THREE.CanvasTexture(this.groundCanvas)
    this.groundTex.colorSpace = THREE.SRGBColorSpace
    this.groundTex.anisotropy = this.renderer.capabilities.getMaxAnisotropy()
    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(vb.w, vb.h),
      s.water
        ? new THREE.MeshStandardMaterial({ map: this.groundTex, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.9 })
        : new THREE.MeshStandardMaterial({ map: this.groundTex, roughness: 0.95 }),
    )
    this.ground.rotation.x = -Math.PI / 2
    this.ground.position.set(vb.x + vb.w / 2 - s.L / 2, 0, vb.y + vb.h / 2 - s.W / 2)
    this.ground.receiveShadow = true
    this.scene.add(this.ground)
    const pal = palette(b)
    const big = Math.max(vb.w, vb.h) * 4
    if (s.water) {
      // bordo vasca con il buco per l'acqua, fondo e pareti
      const x0 = vb.x - s.L / 2, x1 = x0 + vb.w, z0 = vb.y - s.W / 2, z1 = z0 + vb.h
      const deck = new THREE.Shape([new THREE.Vector2(-big, -big), new THREE.Vector2(big, -big), new THREE.Vector2(big, big), new THREE.Vector2(-big, big)])
      deck.holes.push(new THREE.Path([new THREE.Vector2(x0, -z0), new THREE.Vector2(x0, -z1), new THREE.Vector2(x1, -z1), new THREE.Vector2(x1, -z0)]))
      this.outer = new THREE.Mesh(new THREE.ShapeGeometry(deck), new THREE.MeshStandardMaterial({ color: pal.surround, roughness: 0.9 }))
      this.outer.rotation.x = -Math.PI / 2
      this.outer.position.y = 0.15
      const depth = 2
      this.pool = new THREE.Group()
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(vb.w, vb.h), new THREE.MeshStandardMaterial({ color: 0x1f6fa8, roughness: 0.6 }))
      floor.rotation.x = -Math.PI / 2
      floor.position.set((x0 + x1) / 2, -depth, (z0 + z1) / 2)
      floor.receiveShadow = true
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x2f86c4, roughness: 0.6, side: THREE.DoubleSide })
      const wall = (w: number, x: number, z: number, ry: number) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, depth + 0.15), wallMat)
        m.position.set(x, (0.15 - depth) / 2, z)
        m.rotation.y = ry
        this.pool!.add(m)
      }
      wall(vb.w, (x0 + x1) / 2, z0, 0)
      wall(vb.w, (x0 + x1) / 2, z1, 0)
      wall(vb.h, x0, (z0 + z1) / 2, Math.PI / 2)
      wall(vb.h, x1, (z0 + z1) / 2, Math.PI / 2)
      this.pool.add(floor)
      this.scene.add(this.pool)
    } else {
      this.outer = new THREE.Mesh(new THREE.PlaneGeometry(big * 2, big * 2), new THREE.MeshStandardMaterial({ color: pal.surround, roughness: 1 }))
      this.outer.rotation.x = -Math.PI / 2
      this.outer.position.y = -0.02
    }
    this.outer.receiveShadow = true
    this.scene.add(this.outer)
    this.scene.background = new THREE.Color(0x9cc6e8).lerp(new THREE.Color(0x0c0e11), b.theme === 'chalk' ? 0.85 : 0.2)
    this.scene.fog = new THREE.Fog(this.scene.background as THREE.Color, Math.max(s.L, s.W) * 2.2, Math.max(s.L, s.W) * 5)
    this.fixtures = buildFixtures(s)
    this.fixtures.position.set(-s.L / 2, 0, -s.W / 2)
    this.fixtures.traverse((o) => (o.castShadow = true))
    this.scene.add(this.fixtures)
    // luce e ombre dimensionate sul campo
    const D = Math.max(s.L, s.W)
    this.sun.position.set(-D * 0.4, D * 0.9, D * 0.5)
    const sc = this.sun.shadow.camera
    sc.left = -D * 0.75; sc.right = D * 0.75; sc.top = D * 0.75; sc.bottom = -D * 0.75; sc.near = 1; sc.far = D * 3
    sc.updateProjectionMatrix()
    this.groundFrame = null
    this.groundKey = ''
  }

  /** Disegna linee, zone e frecce del fotogramma sul prato. */
  async setGroundFrame(frameId: string | null) {
    const b = this.board
    if (!b || !this.groundTex) return
    // la chiave include i disegni, così le modifiche in 2D si vedono anche in 3D
    const key = frameId + '|' + JSON.stringify(b.drawings) + JSON.stringify(b.background) + b.overlay
    if (key === this.groundKey) return
    this.groundKey = key
    this.groundFrame = frameId
    const flat: Board = { ...b, orientation: 'h', drawings: b.drawings.filter((d) => !d.pieceIds) }
    const svg = boardSvgString(flat, {}, frameId, this.groundCanvas.width, this.groundCanvas.height)
    const img = await svgToImage(svg)
    if (this.groundKey !== key) return
    const ctx = this.groundCanvas.getContext('2d')!
    ctx.drawImage(img, 0, 0, this.groundCanvas.width, this.groundCanvas.height)
    this.groundTex.needsUpdate = true
  }

  get currentGroundFrame() {
    return this.groundFrame
  }

  private signature(p: Piece): string {
    const b = this.board!
    const kit = p.kind === 'player' ? (b.kits?.[p.team ?? 'A'] ?? DEFAULT_KIT) : null
    return JSON.stringify([p.kind, p.team, p.label, p.name, p.color, p.size, p.rotation, p.imageId, b.teamColors[p.team ?? 'A'], kit, b.showNames, this.H])
  }

  private syncPieces() {
    const b = this.board!, s = this.sport!
    const ids = new Set(b.pieces.map((p) => p.id))
    for (const [id, f] of this.figures) {
      if (!ids.has(id)) {
        this.scene.remove(f.group)
        this.figures.delete(id)
      }
    }
    for (const p of b.pieces) {
      const sig = this.signature(p)
      const old = this.figures.get(p.id)
      if (old && old.sig === sig) continue
      if (old) this.scene.remove(old.group)
      let f: Figure
      if (p.kind === 'player') {
        const kit = b.kits?.[p.team ?? 'A'] ?? DEFAULT_KIT
        f = buildPlayer(this.H * Math.min(1.3, Math.max(0.7, p.size)), pieceColor(p, b.teamColors), kit, p.label ?? '', p.name ?? '', b.showNames !== false, !!s.water)
        f.heading = p.team === 'B' ? Math.PI : 0
      } else if (p.kind === 'ball') {
        f = buildBall(s, this.H)
      } else {
        f = buildEquipment(p, this.H, p.color ?? PIECE_DEFAULT_COLOR[p.kind], p.imageId ? b.images?.[p.imageId] : undefined)
        f.group.rotation.y = (-(p.rotation ?? 0) * Math.PI) / 180
      }
      if (old) f.heading = old.heading
      f.sig = sig
      f.group.traverse((o) => (o.castShadow = true))
      this.figures.set(p.id, f)
      this.scene.add(f.group)
    }
  }

  /**
   * Posiziona i pezzi.
   * from/to = posizioni dei fotogrammi del segmento, progress 0..1, t = tempo per la corsa.
   */
  update(positions: Record<string, FramePos>, seg: { from?: Record<string, FramePos>; to?: Record<string, FramePos>; progress: number }, t: number) {
    const b = this.board!
    const moving = seg.progress > 0 && seg.progress < 1
    for (const p of b.pieces) {
      const f = this.figures.get(p.id)
      const pos = positions[p.id]
      if (!f || !pos) {
        if (f) f.group.visible = false
        continue
      }
      f.group.visible = true
      const v = this.P(pos)
      f.group.position.set(v.x, 0, v.z)
      const a = seg.from?.[p.id], c = seg.to?.[p.id]
      const dx = a && c ? c.x - a.x : 0, dz = a && c ? c.y - a.y : 0
      const dist = Math.hypot(dx, dz)
      if (f.isBall) {
        // la palla fa una piccola parabola sui passaggi lunghi
        const hop = moving && dist > this.H * 1.5 ? 4 * seg.progress * (1 - seg.progress) * Math.min(dist * 0.07, this.H * 1.6) : 0
        f.group.position.y = hop
        f.group.rotation.z = -t * 0.01 * (moving ? 1 : 0)
        continue
      }
      if (p.kind !== 'player') continue
      if (dist > 0.05) {
        const target = Math.atan2(-dz, dx)
        let d = target - f.heading
        while (d > Math.PI) d -= 2 * Math.PI
        while (d < -Math.PI) d += 2 * Math.PI
        f.heading += d * (moving ? 0.25 : 1)
      }
      f.group.rotation.y = f.heading
      if (f.swim) {
        // bracciata a stile libero quando nuota, piccoli movimenti da fermo
        const swimming = moving && dist > 0.05
        if (f.arms) {
          const a = swimming ? (t * 0.009) % (Math.PI * 2) : 0.5 + Math.sin(t * 0.004) * 0.25
          f.arms[0].rotation.z = swimming ? -a : a
          f.arms[1].rotation.z = swimming ? -a - Math.PI : a
        }
        f.group.position.y = swimming ? 0 : Math.sin(t * 0.003 + v.x) * 0.04
        continue
      }
      const run = moving && dist > 0.05 ? Math.sin(t * 0.014) * 0.7 : 0
      if (f.legs) {
        f.legs[0].rotation.z = run
        f.legs[1].rotation.z = -run
      }
      if (f.arms) {
        f.arms[0].rotation.z = -run * 0.8
        f.arms[1].rotation.z = run * 0.8
      }
    }
    this.updateHighlights(positions)
    this.updateLinks(positions)
  }

  private updateHighlights(positions: Record<string, FramePos>) {
    const b = this.board!
    const want = new Set(b.pieces.filter((p) => p.highlight).map((p) => p.id + ':' + p.highlight))
    for (const [k, o] of this.highlights) {
      if (!want.has(k)) {
        this.scene.remove(o)
        this.highlights.delete(k)
      }
    }
    for (const p of b.pieces) {
      if (!p.highlight || !positions[p.id]) continue
      const key = p.id + ':' + p.highlight
      let o = this.highlights.get(key)
      if (!o) {
        const H = this.H
        if (p.highlight === 'spot') {
          const g = new THREE.Group()
          const cone = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.15, H * 0.75, H * 3.2, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }))
          cone.position.y = H * 1.6
          const disc = new THREE.Mesh(new THREE.CircleGeometry(H * 0.75, 32), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.35, depthWrite: false }))
          disc.rotation.x = -Math.PI / 2
          disc.position.y = 0.02
          g.add(cone, disc)
          o = g
        } else {
          const ring = new THREE.Mesh(new THREE.RingGeometry(H * 0.42, H * 0.52, 40), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9, depthWrite: false }))
          ring.rotation.x = -Math.PI / 2
          ring.position.y = 0.03
          o = ring
        }
        this.highlights.set(key, o)
        this.scene.add(o)
      }
      const v = this.P(positions[p.id])
      o.position.x = v.x
      o.position.z = v.z
    }
  }

  private updateLinks(positions: Record<string, FramePos>) {
    const b = this.board!
    this.links.clear()
    for (const d of b.drawings) {
      if (!d.pieceIds) continue
      const pts = d.pieceIds.map((id) => positions[id]).filter(Boolean).map((p) => this.P(p).setY(0.06))
      if (pts.length < 2) continue
      if (d.kind === 'shape' && pts.length > 2) {
        const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z)))
        const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: d.color, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }))
        m.rotation.x = -Math.PI / 2
        m.position.y = 0.04
        this.links.add(m)
        pts.push(pts[0])
      }
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0)
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 8, this.H * 0.035, 6, false), new THREE.MeshBasicMaterial({ color: d.color }))
      this.links.add(tube)
    }
  }

  /** Inquadrature pronte. */
  cameraFor(preset: CameraPreset): { pos: THREE.Vector3; target: THREE.Vector3 } {
    const s = this.sport!
    const half = this.board?.view === 'half'
    const D = Math.max(s.L, s.W)
    const cx = half ? s.L / 4 : 0
    switch (preset) {
      case 'top':
        return { pos: new THREE.Vector3(cx, D * (half ? 0.75 : 1.05), 0.01), target: new THREE.Vector3(cx, 0, 0) }
      case 'goal':
        // metà campo: dietro la porta di destra; campo intero: dietro la porta della squadra A
        return half
          ? { pos: new THREE.Vector3(s.L / 2 + D * 0.12, D * 0.12, 0), target: new THREE.Vector3(s.L * 0.1, 0, 0) }
          : { pos: new THREE.Vector3(-s.L / 2 - D * 0.14, D * 0.13, 0), target: new THREE.Vector3(s.L * 0.08, 0, 0) }
      case 'corner':
        return { pos: new THREE.Vector3(half ? s.L / 2 + D * 0.06 : -s.L / 2 - D * 0.06, D * 0.26, s.W / 2 + D * 0.22), target: new THREE.Vector3(cx, 0, 0) }
      default:
        return { pos: new THREE.Vector3(cx, D * (half ? 0.3 : 0.32), s.W / 2 + D * (half ? 0.3 : 0.4)), target: new THREE.Vector3(cx, 0, s.W * 0.05) }
    }
  }

  resize(w: number, h: number) {
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / Math.max(1, h)
    this.camera.updateProjectionMatrix()
  }

  render() {
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.renderer.dispose()
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose?.()
    })
  }
}
