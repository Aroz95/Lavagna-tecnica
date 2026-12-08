import * as THREE from 'three'
import type { SportDef } from '../sports/sports'
import { netTexture } from './textures'

// Strutture fisse del campo in 3D: porte, canestri, reti, pali.
// Coordinate: x lungo il campo (0..L), z lungo la larghezza (0..W), y verso l'alto.

const WHITE = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.1 })
const RED = new THREE.MeshStandardMaterial({ color: 0xd42a2a, roughness: 0.5 })
const ORANGE = new THREE.MeshStandardMaterial({ color: 0xe8590c, roughness: 0.5 })
const GREY = new THREE.MeshStandardMaterial({ color: 0x8a9096, roughness: 0.6, metalness: 0.3 })
const DARK = new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.7 })

function netMat(repX: number, repY: number, opacity = 0.75) {
  const t = netTexture().clone()
  t.needsUpdate = true
  t.repeat.set(repX, repY)
  return new THREE.MeshStandardMaterial({ map: t, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.05 })
}

function bar(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material): THREE.Mesh {
  const len = a.distanceTo(b)
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat)
  m.position.copy(a).add(b).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
  m.castShadow = true
  return m
}

/** Porta con rete; x = linea di porta, dir = +1 se la rete va verso x crescenti. */
function goal(x: number, cz: number, w: number, h: number, d: number, dir: 1 | -1, mat: THREE.Material = WHITE): THREE.Group {
  const g = new THREE.Group()
  const r = Math.max(0.04, w * 0.012)
  const V = (px: number, py: number, pz: number) => new THREE.Vector3(px, py, pz)
  const z0 = cz - w / 2, z1 = cz + w / 2
  const xb = x + dir * d
  g.add(bar(V(x, 0, z0), V(x, h, z0), r, mat), bar(V(x, 0, z1), V(x, h, z1), r, mat), bar(V(x, h, z0), V(x, h, z1), r, mat))
  g.add(bar(V(xb, 0, z0), V(xb, 0, z1), r * 0.6, GREY), bar(V(x, h, z0), V(xb, h * 0.6, z0), r * 0.5, GREY), bar(V(x, h, z1), V(xb, h * 0.6, z1), r * 0.5, GREY))
  const rep = Math.max(2, w * 3)
  // fondo e tetto della rete
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h * 0.6), netMat(rep, rep * 0.3))
  back.position.set(xb, h * 0.3, cz)
  back.rotation.y = Math.PI / 2
  g.add(back)
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(d, w), netMat(rep * 0.4, rep))
  roof.rotation.x = -Math.PI / 2
  roof.position.set(x + (dir * d) / 2, h * 0.8, cz)
  g.add(roof)
  for (const z of [z0, z1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(d, h), netMat(rep * 0.4, rep * 0.4))
    side.position.set(x + (dir * d) / 2, h / 2, z)
    g.add(side)
  }
  return g
}

function bothGoals(L: number, cz: number, w: number, h: number, d: number, inset = 0, mat?: THREE.Material): THREE.Group {
  const g = new THREE.Group()
  g.add(goal(inset, cz, w, h, d, -1, mat), goal(L - inset, cz, w, h, d, 1, mat))
  return g
}

/** Pali ad H (rugby, GAA, football americano). */
function hPosts(x: number, cz: number, w: number, crossbar: number, top: number): THREE.Group {
  const g = new THREE.Group()
  const V = (px: number, py: number, pz: number) => new THREE.Vector3(px, py, pz)
  const r = 0.09
  g.add(bar(V(x, 0, cz - w / 2), V(x, top, cz - w / 2), r, WHITE), bar(V(x, 0, cz + w / 2), V(x, top, cz + w / 2), r, WHITE), bar(V(x, crossbar, cz - w / 2), V(x, crossbar, cz + w / 2), r, WHITE))
  for (const z of [cz - w / 2, cz + w / 2]) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.6, 12), new THREE.MeshStandardMaterial({ color: 0x1f5fbf }))
    pad.position.set(x, 0.8, z)
    g.add(pad)
  }
  return g
}

/** Rete centrale (pallavolo, tennis, badminton, padel). */
function centerNet(x: number, cz: number, span: number, top: number, band: number, postH: number): THREE.Group {
  const g = new THREE.Group()
  const V = (px: number, py: number, pz: number) => new THREE.Vector3(px, py, pz)
  const net = new THREE.Mesh(new THREE.PlaneGeometry(span, band), netMat(span * 4, band * 4, 0.6))
  net.position.set(x, top - band / 2, cz)
  net.rotation.y = Math.PI / 2
  g.add(net)
  g.add(bar(V(x, top, cz - span / 2), V(x, top, cz + span / 2), 0.025, WHITE))
  g.add(bar(V(x, 0, cz - span / 2), V(x, postH, cz - span / 2), 0.05, DARK), bar(V(x, 0, cz + span / 2), V(x, postH, cz + span / 2), 0.05, DARK))
  return g
}

/** Canestro: palo, tabellone, ferro. bx = posizione del ferro, dir = +1 se il tabellone è a x minori. */
function hoop(bx: number, boardX: number, cz: number, dir: 1 | -1): THREE.Group {
  const g = new THREE.Group()
  const V = (px: number, py: number, pz: number) => new THREE.Vector3(px, py, pz)
  const poleX = boardX - dir * 2
  g.add(bar(V(poleX, 0, cz), V(poleX, 3.4, cz), 0.09, GREY), bar(V(poleX, 3.3, cz), V(boardX - dir * 0.05, 3.3, cz), 0.06, GREY))
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.05, 1.8), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 0.1 }))
  board.position.set(boardX, 3.4, cz)
  g.add(board)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.02, 8, 24), ORANGE)
  ring.rotation.x = Math.PI / 2
  ring.position.set(bx, 3.05, cz)
  g.add(ring)
  const net = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.15, 0.4, 16, 1, true), netMat(6, 2, 0.8))
  net.position.set(bx, 2.85, cz)
  g.add(net)
  return g
}

/** Vetri del padel: pareti trasparenti di fondo e laterali. */
function padelWalls(L: number, W: number): THREE.Group {
  const g = new THREE.Group()
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.18, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false })
  const wall = (w: number, h: number, x: number, z: number, ry: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass)
    m.position.set(x, h / 2, z)
    m.rotation.y = ry
    g.add(m)
  }
  wall(W, 3, 0, W / 2, Math.PI / 2)
  wall(W, 3, L, W / 2, Math.PI / 2)
  for (const z of [0, W]) {
    wall(4, 3, 2, z, 0)
    wall(4, 3, L - 2, z, 0)
  }
  return g
}

/** Corsie galleggianti della pallanuoto sui due lati lunghi. */
function laneRopes(L: number, W: number): THREE.Group {
  const g = new THREE.Group()
  const mat = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })
  const red = mat(0xe03131), yellow = mat(0xffd43b), white = mat(0xf1f3f5)
  const V = (x: number, z: number) => new THREE.Vector3(x, 0.05, z)
  for (const z of [0, W]) {
    const segs: [number, number, THREE.Material][] = [[0, 2, red], [2, 5, yellow], [5, L - 5, white], [L - 5, L - 2, yellow], [L - 2, L, red]]
    for (const [a, b, m] of segs) g.add(bar(V(a, z), V(b, z), 0.08, m))
  }
  return g
}

export function buildFixtures(s: SportDef): THREE.Group {
  const { L, W } = s
  const cz = W / 2
  switch (s.id) {
    case 'soccer':
      return s.variantId ? bothGoals(L, cz, 6, 2, 1.5) : bothGoals(L, cz, 7.32, 2.44, 2)
    case 'futsal':
    case 'handball':
      return bothGoals(L, cz, 3, 2, 1)
    case 'waterpolo': {
      // porte galleggianti: 3 m di larghezza, traversa a 0,9 m sull'acqua
      const g = bothGoals(L, cz, 3, 0.9, 0.4)
      g.add(laneRopes(L, W))
      return g
    }
    case 'beachsoccer':
      return bothGoals(L, cz, 5.5, 2.2, 1.5)
    case 'fieldhockey':
      return bothGoals(L, cz, 3.66, 2.14, 1.2)
    case 'icehockey':
      return bothGoals(L, cz, 1.83, 1.22, 1.1, 4, RED)
    case 'floorball':
      return bothGoals(L, cz, 1.6, 1.15, 0.65, 3.5)
    case 'lacrosse':
      return bothGoals(L, cz, 1.83, 1.83, 1.2, 13.7)
    case 'basketball': {
      const nba = s.variantId === 'nba'
      const bx = nba ? 1.6 : 1.575, board = nba ? 1.22 : 1.2
      const g = new THREE.Group()
      g.add(hoop(bx, board, cz, 1), hoop(L - bx, L - board, cz, -1))
      return g
    }
    case 'volleyball':
      return centerNet(L / 2, cz, W + 2, s.variantId === 'beach' ? 2.43 : 2.43, 1, 2.55)
    case 'tennis':
      return centerNet(L / 2, cz, W + 1.83, 0.914, 0.914, 1.07)
    case 'badminton':
      return centerNet(L / 2, cz, W, 1.55, 0.76, 1.55)
    case 'padel': {
      const g = centerNet(L / 2, cz, W, 0.88, 0.88, 0.92)
      g.add(padelWalls(L, W))
      return g
    }
    case 'rugby': {
      const g = new THREE.Group()
      g.add(hPosts(10, cz, 5.6, 3, 9), hPosts(L - 10, cz, 5.6, 3, 9))
      return g
    }
    case 'gaa': {
      const g = new THREE.Group()
      g.add(hPosts(0, cz, 6.5, 2.5, 7), hPosts(L, cz, 6.5, 2.5, 7))
      g.add(goal(0, cz, 6.5, 2.5, 1.2, -1), goal(L, cz, 6.5, 2.5, 1.2, 1))
      return g
    }
    case 'americanfootball': {
      const g = new THREE.Group()
      g.add(hPosts(-0.3, cz, 5.64, 3.05, 9), hPosts(L + 0.3, cz, 5.64, 3.05, 9))
      return g
    }
    default:
      return new THREE.Group()
  }
}
