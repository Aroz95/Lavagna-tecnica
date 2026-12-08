import { describe, expect, it } from 'vitest'
import { addPieceToBoard, applyFormation, applyRoster, changeField, newBoard, newDrawing, newPiece, removeItem, teamPlayers } from '../factory'
import { normalizeBoard, projectFromFile, projectToFile } from '../storage'
import { sampleProject } from '../sample'
import { formationsFor } from '../../sports/formations'
import { SPORTS, getSport, variantsOf } from '../../sports/sports'
import type { Board, Roster } from '../types'

describe('varianti di campo', () => {
  it('calcio a 7 e a 9 hanno dimensioni ridotte', () => {
    expect(getSport('soccer', '7').L).toBeLessThan(getSport('soccer', '9').L)
    expect(getSport('soccer', '9').L).toBeLessThan(getSport('soccer').L)
    expect(variantsOf('soccer').map((v) => v.name)).toEqual(['Calcio a 11', 'Calcio a 9', 'Calcio a 7'])
  })
  it('variante sconosciuta torna allo standard', () => {
    expect(getSport('soccer', 'xyz')).toBe(getSport('soccer'))
  })
})

describe('formazioni', () => {
  it('ogni formazione di ogni sport/variante sta dentro il campo', () => {
    for (const s of SPORTS) {
      for (const v of [undefined, ...variantsOf(s.id).map((x) => x.id)]) {
        for (const f of formationsFor(s.id, v)) {
          for (const [fx, fy] of f.pts) {
            expect(fx, `${s.id}/${v}/${f.id}`).toBeGreaterThanOrEqual(0)
            expect(fx).toBeLessThanOrEqual(1)
            expect(fy).toBeGreaterThan(0)
            expect(fy).toBeLessThan(1)
          }
        }
      }
    }
  })
  it('le formazioni di calcio hanno 11 giocatori', () => {
    for (const f of formationsFor('soccer')) expect(f.pts, f.id).toHaveLength(11)
    for (const f of formationsFor('soccer', '7')) expect(f.pts, f.id).toHaveLength(7)
  })
  it('applica: sposta gli esistenti e aggiunge i mancanti', () => {
    let b = newBoard('soccer')
    const p = newPiece('player', 'A', '1')
    b = addPieceToBoard(b, p, { x: 50, y: 50 })
    const fm = formationsFor('soccer').find((f) => f.id === '4-4-2')!
    b = applyFormation(b, b.frames[0].id, 'A', fm.pts)
    expect(teamPlayers(b, 'A')).toHaveLength(11)
    expect(b.frames[0].positions[p.id].x).toBeCloseTo(0.04 * 105)
  })
  it('la squadra B è specchiata', () => {
    let b = newBoard('soccer')
    b = applyFormation(b, b.frames[0].id, 'B', formationsFor('soccer')[0].pts)
    const gk = teamPlayers(b, 'B')[0]
    expect(b.frames[0].positions[gk.id].x).toBeGreaterThan(100)
  })
})

describe('rose', () => {
  const roster: Roster = {
    id: 'r', name: 'Prima squadra', color: '#000000', updatedAt: 0,
    kit: { style: 'shirt', pattern: 'stripes', secondary: '#ffffff' },
    players: [{ number: '1', name: 'Rossi' }, { number: '10', name: 'Bianchi' }],
  }
  it('assegna nomi per numero, colore e divisa', () => {
    let b = newBoard('soccer')
    b = addPieceToBoard(b, newPiece('player', 'A', '10'), { x: 1, y: 1 })
    b = applyRoster(b, 'A', roster)
    expect(b.pieces[0].name).toBe('Bianchi')
    expect(b.teamColors.A).toBe('#000000')
    expect(b.kits?.A.pattern).toBe('stripes')
  })
  it('i giocatori nuovi prendono numeri e nomi della rosa', () => {
    let b = newBoard('futsal')
    b = applyFormation(b, b.frames[0].id, 'A', formationsFor('futsal')[1].pts, roster)
    const pl = teamPlayers(b, 'A')
    expect(pl[0].label).toBe('1')
    expect(pl[0].name).toBe('Rossi')
    expect(pl.find((p) => p.label === '10')?.name).toBe('Bianchi')
  })
})

describe('collegamenti tra giocatori', () => {
  it('eliminare un giocatore aggiorna o rimuove i collegamenti', () => {
    let b: Board = newBoard('soccer')
    const [a, c, d] = [newPiece('player', 'A', '1'), newPiece('player', 'A', '2'), newPiece('player', 'A', '3')]
    for (const p of [a, c, d]) b = addPieceToBoard(b, p, { x: 1, y: 1 })
    const link = { ...newDrawing('link', [], '#fff', null), pieceIds: [a.id, c.id] }
    const area = { ...newDrawing('shape', [], '#fff', null), pieceIds: [a.id, c.id, d.id] }
    b = { ...b, drawings: [link, area] }
    b = removeItem(b, c.id)
    expect(b.drawings.map((x) => x.id)).toEqual([area.id])
    expect(b.drawings[0].pieceIds).toEqual([a.id, d.id])
  })
})

describe('compatibilità', () => {
  it('le lavagne vecchie ricevono i nuovi campi', () => {
    const old = { ...newBoard('soccer') } as Partial<Board>
    delete old.kits
    delete old.overlay
    delete old.images
    const n = normalizeBoard(old as Board)
    expect(n.kits?.A.style).toBe('disc')
    expect(n.overlay).toBe('none')
    expect(n.images).toEqual({})
  })
  it('il file progetto mantiene immagini e divise', () => {
    const p = sampleProject()
    p.boards[0] = { ...p.boards[0], images: { i1: { src: 'data:image/png;base64,AAAA', w: 2, h: 2 } } }
    expect(projectFromFile(projectToFile(p)).boards[0].images).toEqual(p.boards[0].images)
  })
})

describe('cambio campo', () => {
  it('adatta le posizioni in proporzione', () => {
    let b = newBoard('soccer')
    const p = newPiece('player', 'A', '1')
    b = addPieceToBoard(b, p, { x: 105, y: 34 })
    const c = changeField(b, 'soccer', '7')
    expect(c.frames[0].positions[p.id].x).toBeCloseTo(60)
    expect(c.frames[0].positions[p.id].y).toBeCloseTo(20)
    expect(c.variant).toBe('7')
  })
})

describe('pallanuoto', () => {
  it('tre vasche e formazioni da 7 (6 in inferiorità)', () => {
    expect(variantsOf('waterpolo').map((v) => v.id)).toEqual([undefined, '25', 'youth'])
    for (const v of [undefined, '25', 'youth']) {
      const list = formationsFor('waterpolo', v)
      expect(list.length).toBe(8)
      for (const f of list) expect(f.pts.length, f.id).toBe(f.id === 'inf-5-6' ? 6 : 7)
    }
  })
  it('calottine bianca e blu, portiere rosso', () => {
    let b = newBoard('waterpolo')
    expect(b.teamColors.A).toBe('#f5f5f5')
    expect(b.teamColors.B).toBe('#1c3f94')
    b = applyFormation(b, b.frames[0].id, 'B', formationsFor('waterpolo')[1].pts)
    const pl = teamPlayers(b, 'B')
    expect(pl[0].color).toBe('#d62828')
    expect(pl[1].color).toBeUndefined()
  })
})
