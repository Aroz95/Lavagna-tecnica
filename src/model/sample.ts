import { addPieceToBoard, newBoard, newDrawing, newFrame, newPiece, uid } from './factory'
import type { Board, Project } from './types'

/** Progetto di esempio creato al primo avvio: mostra animazioni, frecce, zone e note. */
export function sampleProject(): Project {
  // --- Lavagna 1: uscita dal basso (calcio) in 3 fotogrammi
  let b: Board = newBoard('soccer', 'Uscita dal basso')
  const A = (label: string) => newPiece('player', 'A', label)
  const B = (label: string) => newPiece('player', 'B', label)
  const gk = A('1'), d2 = A('2'), d4 = A('4'), d5 = A('5'), d3 = A('3'), m6 = A('6'), m8 = A('8')
  const p9 = B('9'), p10 = B('10'), p11 = B('11')
  const ball = newPiece('ball')
  const start: [typeof gk, number, number][] = [
    [gk, 4, 34], [d4, 14, 24], [d5, 14, 44], [d2, 24, 8], [d3, 24, 60], [m6, 26, 34], [m8, 38, 26],
    [p9, 21, 41], [p10, 32, 18], [p11, 32, 50],
  ]
  for (const [p, x, y] of start) b = addPieceToBoard(b, p, { x, y })
  b = addPieceToBoard(b, ball, { x: 5.2, y: 34 })

  const f0 = b.frames[0]
  const f1 = newFrame({ ...f0.positions, [d4.id]: { x: 10, y: 18 }, [ball.id]: { x: 10.8, y: 18.5 }, [p9.id]: { x: 18, y: 26 }, [m6.id]: { x: 22, y: 30 } })
  const f2 = newFrame({ ...f1.positions, [d2.id]: { x: 30, y: 6 }, [ball.id]: { x: 30.6, y: 6.8 }, [p10.id]: { x: 28, y: 12 }, [m8.id]: { x: 44, y: 18 } })
  b = { ...b, frames: [f0, f1, f2] }
  b = {
    ...b,
    drawings: [
      { ...newDrawing('pass', [{ x: 5.5, y: 33.4 }, { x: 10.3, y: 19 }], '#ffffff', f0.id) },
      { ...newDrawing('pass', [{ x: 11, y: 17.6 }, { x: 29.5, y: 7 }], '#ffffff', f1.id), ctrl: { x: 18, y: 8 } },
      { ...newDrawing('run', [{ x: 24, y: 8 }, { x: 29, y: 6.2 }], '#ffe066', f1.id) },
      { ...newDrawing('dribble', [{ x: 31, y: 6.5 }, { x: 46, y: 6.5 }], '#ffffff', f2.id) },
      { ...newDrawing('run', [{ x: 38, y: 25 }, { x: 43.5, y: 18.6 }], '#ffe066', f1.id) },
      { ...newDrawing('rect', [{ x: 36, y: 0.5 }, { x: 52, y: 16 }], '#ffe066', null), text: 'Zona di sviluppo' },
    ],
    exercise: {
      phase: 'tactical', duration: 20, intensity: 'medium', area: 'Metà campo', players: '7 contro 3',
      objectives: 'Superare la prima linea di pressione avversaria con passaggi a terra.',
      rules: 'Massimo 2 tocchi per i difensori. Il portiere riparte sempre corto.',
      coaching: 'Corpo aperto in ricezione; il terzino si alza quando il centrale riceve.',
      variants: 'Aggiungere un quarto pressatore; tempo massimo di 10 secondi per uscire.',
    },
    notes:
      'Obiettivo: superare la prima linea di pressione avversaria.\n\n1. Il portiere apre sul centrale sinistro che si allarga.\n2. Il terzino si alza: passaggio a uscire sulla fascia.\n3. Conduzione verso la zona di sviluppo, la mezzala attacca lo spazio.',
  }

  // --- Lavagna 2: schema di basket (pick and roll)
  let k: Board = newBoard('basketball', 'Pick and roll')
  k = { ...k, view: 'half' }
  const pg = newPiece('player', 'A', '1'), c5 = newPiece('player', 'A', '5'), w2 = newPiece('player', 'A', '2'), w3 = newPiece('player', 'A', '3'), f4 = newPiece('player', 'A', '4')
  const kb = newPiece('ball')
  const kp: [typeof pg, number, number][] = [[pg, 19.5, 7.5], [c5, 23, 4], [w2, 20.5, 1.6], [w3, 20.5, 13.4], [f4, 25.5, 11.5]]
  for (const [p, x, y] of kp) k = addPieceToBoard(k, p, { x, y })
  k = addPieceToBoard(k, kb, { x: 19.9, y: 7.9 })
  const g0 = k.frames[0]
  const g1 = newFrame({ ...g0.positions, [c5.id]: { x: 20.3, y: 6.6 } })
  const g2 = newFrame({ ...g1.positions, [pg.id]: { x: 22, y: 9.8 }, [kb.id]: { x: 22.4, y: 10.2 }, [c5.id]: { x: 24.8, y: 7 } })
  k = {
    ...k,
    frames: [g0, g1, g2],
    drawings: [
      newDrawing('run', [{ x: 23, y: 4.3 }, { x: 20.6, y: 6.3 }], '#ffffff', g0.id),
      newDrawing('dribble', [{ x: 19.8, y: 8 }, { x: 22, y: 9.8 }], '#ffffff', g1.id),
      newDrawing('run', [{ x: 20.4, y: 6.8 }, { x: 25, y: 7 }], '#ffffff', g1.id),
    ],
    exercise: { phase: 'tactical', duration: 15, intensity: 'high', coaching: 'Tempo del blocco: il portatore aspetta che il 5 sia fermo.' },
    notes: 'Blocco del 5 sul portatore, roll verso canestro. Gli esterni restano larghi per aprire il campo.',
  }

  const now = Date.now()
  return {
    id: uid('p'),
    name: 'Esempio – Come funziona',
    createdAt: now,
    updatedAt: now,
    boards: [b, k],
    session: { team: 'Squadra di esempio', objectives: 'Costruzione dal basso e gioco a due.' },
  }
}
