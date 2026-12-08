import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { BoardSvg } from '../board/BoardSvg'
import { makeView } from '../board/view'
import type { Board, FramePos } from '../model/types'
import { t } from '../i18n'

/** Dimensioni in pixel per l'export, mantenendo le proporzioni del campo. */
export function exportSize(board: Board, longSide = 1600): { w: number; h: number } {
  const { vb } = makeView(board)
  const r = vb.w / vb.h
  let w: number, h: number
  if (r >= 1) {
    w = longSide
    h = Math.round(longSide / r)
  } else {
    h = longSide
    w = Math.round(longSide * r)
  }
  // i codec video richiedono dimensioni pari
  return { w: w - (w % 2), h: h - (h % 2) }
}

export function boardSvgString(
  board: Board,
  positions: Record<string, FramePos>,
  frameId: string | null,
  w: number,
  h: number,
  extra?: { ghosts?: Record<string, FramePos> | null; paths?: Record<string, FramePos>[] | null },
): string {
  return renderToStaticMarkup(createElement(BoardSvg, { board, positions, frameId, width: w, height: h, ...extra }))
}

/**
 * Immagine JPEG della lavagna per documenti.
 * frame = indice del fotogramma, oppure 'summary' = schema completo (tutti i disegni e i percorsi).
 */
export async function boardJpeg(board: Board, frame: number | 'summary', longSide = 1400): Promise<{ data: string; w: number; h: number }> {
  const b: Board = { ...board, orientation: board.orientation === 'v' ? 'v' : 'h' }
  const { w, h } = exportSize(b, longSide)
  let svg: string
  if (frame === 'summary') {
    svg = boardSvgString(b, b.frames[0].positions, '*', w, h, { paths: b.frames.length > 1 ? b.frames.map((f) => f.positions) : null })
  } else {
    const f = b.frames[frame]
    svg = boardSvgString(b, f.positions, f.id, w, h, { ghosts: frame > 0 ? b.frames[frame - 1].positions : null })
  }
  const img = await svgToImage(svg)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.drawImage(img, 0, 0, w, h)
  return { data: c.toDataURL('image/jpeg', 0.86), w, h }
}

export function svgToImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error(t('Impossibile disegnare la lavagna')))
    }
    img.src = url
  })
}

export async function renderToCanvas(
  ctx: CanvasRenderingContext2D,
  board: Board,
  positions: Record<string, FramePos>,
  frameId: string | null,
  w: number,
  h: number,
) {
  const img = await svgToImage(boardSvgString(board, positions, frameId, w, h))
  ctx.clearRect(0, 0, w, h)
  ctx.drawImage(img, 0, 0, w, h)
}

export async function boardToPng(board: Board, frameIndex: number): Promise<Blob> {
  const { w, h } = exportSize(board, 2000)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const f = board.frames[frameIndex]
  await renderToCanvas(ctx, board, f.positions, f.id, w, h)
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error(t('Export non riuscito')))), 'image/png'))
}
