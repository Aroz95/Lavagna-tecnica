import { describe, expect, it } from 'vitest'
import { HOLD_MS, stateAt, totalDuration } from '../anim'
import { addPieceToBoard, addTeam, cloneBoard, lineupPositions, newBoard, newFrame, newPiece, nextNumber, removeItem } from '../factory'
import { projectFromFile, projectToFile } from '../storage'
import { sampleProject } from '../sample'
import { SPORTS } from '../../sports/sports'
import { makeView } from '../../board/view'

describe('animazione', () => {
  const p = newPiece('player', 'A', '1')
  let b = addPieceToBoard(newBoard('soccer'), p, { x: 0, y: 0 })
  b = { ...b, frames: [b.frames[0], newFrame({ [p.id]: { x: 10, y: 20 } }, 1000)] }

  it('durata totale = pause + transizioni', () => {
    expect(totalDuration(b)).toBe(HOLD_MS * 2 + 1000)
  })
  it('interpola a metà transizione', () => {
    const s = stateAt(b, HOLD_MS + 500)
    expect(s.frameIndex).toBe(0)
    expect(s.positions[p.id].x).toBeCloseTo(5)
    expect(s.positions[p.id].y).toBeCloseTo(10)
  })
  it('resta fermo sul fotogramma finale', () => {
    const s = stateAt(b, 99999)
    expect(s.frameIndex).toBe(1)
    expect(s.positions[p.id]).toEqual({ x: 10, y: 20 })
  })
})

describe('lavagna', () => {
  it('numera i giocatori senza duplicati', () => {
    let b = newBoard('futsal')
    b = addTeam(b, 'A')
    expect(nextNumber(b, 'A')).toBe('6')
    expect(nextNumber(b, 'B')).toBe('1')
  })
  it('rimuove un pezzo da tutti i fotogrammi', () => {
    const p = newPiece('cone')
    let b = addPieceToBoard(newBoard('soccer'), p, { x: 1, y: 1 })
    b = { ...b, frames: [...b.frames, newFrame({ ...b.frames[0].positions })] }
    b = removeItem(b, p.id)
    expect(b.pieces).toHaveLength(0)
    expect(b.frames.every((f) => !(p.id in f.positions))).toBe(true)
  })
  it('duplica con nuovi id mantenendo le posizioni', () => {
    const b = sampleProject().boards[0]
    const c = cloneBoard(b)
    expect(c.id).not.toBe(b.id)
    expect(c.pieces.length).toBe(b.pieces.length)
    const k0 = c.pieces[0].id
    expect(c.frames[1].positions[k0]).toEqual(b.frames[1].positions[b.pieces[0].id])
    expect(c.drawings.filter((d) => d.frame).every((d) => c.frames.some((f) => f.id === d.frame))).toBe(true)
  })
  it('ogni sport ha una formazione dentro il campo', () => {
    for (const s of SPORTS) {
      const pts = lineupPositions(s.id, 'B')
      expect(pts.length).toBeGreaterThan(0)
      for (const q of pts) {
        expect(q.x).toBeGreaterThanOrEqual(0)
        expect(q.x).toBeLessThanOrEqual(s.L)
        expect(q.y).toBeGreaterThan(0)
        expect(q.y).toBeLessThan(s.W)
      }
    }
  })
})

describe('vista', () => {
  it('in verticale la conversione è reversibile', () => {
    const v = makeView({ sport: 'soccer', view: 'full', orientation: 'v' })
    const q = { x: 12.5, y: 40 }
    expect(v.fromD(v.toD(q))).toEqual(q)
  })
})

describe('file progetto', () => {
  it('esporta e reimporta', () => {
    const p = sampleProject()
    expect(projectFromFile(projectToFile(p))).toEqual(p)
  })
  it('rifiuta file non validi', () => {
    expect(() => projectFromFile('{"a":1}')).toThrow()
  })
})
