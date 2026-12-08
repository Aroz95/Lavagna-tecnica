import { describe, expect, it } from 'vitest'
import { addPieceToBoard, newBoard, newPiece } from '../factory'
import { equipmentSummary, formatDate, playersSummary, totalMinutes } from '../session'
import { sampleProject } from '../sample'

describe('scheda seduta', () => {
  it('conta il materiale sulla lavagna', () => {
    let b = newBoard('soccer')
    for (let i = 0; i < 3; i++) b = addPieceToBoard(b, newPiece('cone'), { x: i, y: 1 })
    b = addPieceToBoard(b, newPiece('minigoal'), { x: 5, y: 5 })
    b = addPieceToBoard(b, newPiece('ball'), { x: 5, y: 5 })
    expect(equipmentSummary(b)).toBe('3 coni, 1 porticina, 1 palla')
  })
  it('riassume i giocatori', () => {
    let b = newBoard('soccer')
    for (let i = 0; i < 4; i++) b = addPieceToBoard(b, newPiece('player', 'A', String(i)), { x: i, y: 1 })
    for (let i = 0; i < 2; i++) b = addPieceToBoard(b, newPiece('player', 'B', String(i)), { x: i, y: 1 })
    b = addPieceToBoard(b, newPiece('player', 'C', '1'), { x: 1, y: 1 })
    expect(playersSummary(b)).toBe('4 contro 2 + 1 jolly')
  })
  it('somma la durata degli esercizi', () => {
    expect(totalMinutes(sampleProject())).toBe(35)
  })
  it('formatta la data in italiano', () => {
    expect(formatDate('2026-12-10')).toMatch(/10 dicembre 2026/)
    expect(formatDate(undefined)).toBe('')
  })
})
