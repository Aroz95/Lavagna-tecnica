import type { jsPDF as JsPDF } from 'jspdf'
import type { Board, Project } from '../model/types'
import { INTENSITY_LABEL, PHASE_LABEL, equipmentSummary, formatDate, playersSummary, totalMinutes } from '../model/session'
import { getSport } from '../sports/sports'
import { t } from '../i18n'
import { boardJpeg } from './render'

export type PdfTemplate = 'session' | 'compact' | 'playbook' | 'exercise'

export const PDF_TEMPLATES: { id: PdfTemplate; name: string; desc: string }[] = [
  { id: 'session', name: 'Piano della seduta', desc: 'Intestazione della seduta e, per ogni esercizio, schema grande con tutte le indicazioni' },
  { id: 'compact', name: 'Piano compatto', desc: 'Schema a sinistra e testo a destra: più esercizi per pagina' },
  { id: 'playbook', name: 'Playbook', desc: 'Una pagina per schema con la sequenza dei fotogrammi' },
  { id: 'exercise', name: 'Solo questo esercizio', desc: 'La scheda della lavagna aperta, con la sequenza se è animata' },
]

// impaginazione A4 in millimetri
const PW = 210, PH = 297, M = 14, CW = PW - 2 * M
const ACCENT: [number, number, number] = [47, 143, 70]
const INK: [number, number, number] = [30, 33, 38]
const MUTED: [number, number, number] = [110, 118, 128]

/** jsPDF usa la codifica WinAnsi: sostituiamo i caratteri che non sa stampare. */
function clean(t: string): string {
  return t
    .replace(/[‘’′]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .replace(/[^\n\r\t\x20-\x7e -ÿ–—€•]/g, '')
}

class Doc {
  y = M
  pdf: JsPDF
  constructor(pdf: JsPDF) {
    this.pdf = pdf
  }

  ensure(h: number) {
    if (this.y + h > PH - M - 8) {
      this.pdf.addPage()
      this.y = M
    }
  }

  text(t: string, size: number, opts: { bold?: boolean; color?: [number, number, number]; x?: number; width?: number; lineH?: number } = {}): number {
    const { pdf } = this
    pdf.setFont('helvetica', opts.bold ? 'bold' : 'normal')
    pdf.setFontSize(size)
    pdf.setTextColor(...(opts.color ?? INK))
    const lines: string[] = pdf.splitTextToSize(clean(t), opts.width ?? CW)
    const lh = (opts.lineH ?? 1.35) * size * 0.3528
    for (const line of lines) {
      this.ensure(lh)
      pdf.text(line, opts.x ?? M, this.y + lh * 0.75)
      this.y += lh
    }
    return lines.length * lh
  }

  /** Righe di testo già spezzate per una colonna, senza disegnarle. */
  measure(t: string, size: number, width: number, bold = false): string[] {
    this.pdf.setFont('helvetica', bold ? 'bold' : 'normal')
    this.pdf.setFontSize(size)
    return this.pdf.splitTextToSize(clean(t), width)
  }

  footer(title: string) {
    const n = this.pdf.getNumberOfPages()
    for (let i = 1; i <= n; i++) {
      this.pdf.setPage(i)
      this.pdf.setFont('helvetica', 'normal')
      this.pdf.setFontSize(8)
      this.pdf.setTextColor(...MUTED)
      this.pdf.text(clean(`${t('Lavagna Tattica')} · ${title}`), M, PH - 8)
      this.pdf.text(`${i} / ${n}`, PW - M, PH - 8, { align: 'right' })
    }
  }
}

interface FieldRow {
  label: string
  value: string
}

function exerciseFields(b: Board): { short: FieldRow[]; long: FieldRow[] } {
  const ex = b.exercise ?? {}
  const short: FieldRow[] = [
    { label: t('Giocatori'), value: ex.players || playersSummary(b) },
    { label: t('Spazio'), value: ex.area ?? '' },
    { label: t('Materiale'), value: ex.equipment || equipmentSummary(b) },
  ].filter((r) => r.value)
  const long: FieldRow[] = [
    { label: t('Descrizione'), value: b.notes },
    { label: t('Obiettivi'), value: ex.objectives ?? '' },
    { label: t('Regole'), value: ex.rules ?? '' },
    { label: t('Punti chiave'), value: ex.coaching ?? '' },
    { label: t('Varianti e progressioni'), value: ex.variants ?? '' },
  ].filter((r) => r.value.trim())
  return { short, long }
}

function metaLine(b: Board): string {
  const ex = b.exercise ?? {}
  return [ex.phase && t(PHASE_LABEL[ex.phase]), ex.duration ? `${ex.duration} min` : '', ex.intensity && t('Intensità {v}', { v: t(INTENSITY_LABEL[ex.intensity]).toLowerCase() }), t(getSport(b.sport, b.variant).variantName ?? getSport(b.sport).name)]
    .filter(Boolean)
    .join(' · ')
}

function titleBar(d: Doc, n: number | null, b: Board) {
  d.ensure(14)
  const { pdf } = d
  pdf.setFillColor(238, 242, 239)
  pdf.roundedRect(M, d.y, CW, 10, 1.5, 1.5, 'F')
  pdf.setFillColor(...ACCENT)
  pdf.rect(M, d.y, 1.6, 10, 'F')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(12)
  pdf.setTextColor(...INK)
  const title = clean(`${n != null ? n + '. ' : ''}${b.name}`)
  pdf.text(pdf.splitTextToSize(title, CW * 0.55)[0], M + 5, d.y + 6.6)
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(9)
  pdf.setTextColor(...MUTED)
  pdf.text(clean(metaLine(b)), PW - M - 3, d.y + 6.4, { align: 'right' })
  d.y += 13
}

function shortRow(d: Doc, rows: FieldRow[], x = M, width = CW) {
  if (!rows.length) return
  const colW = width / rows.length
  const heights = rows.map((r) => d.measure(r.value, 9.5, colW - 4).length)
  const h = 4 + Math.max(...heights) * 4.5
  d.ensure(h + 2)
  rows.forEach((r, i) => {
    const cx = x + i * colW
    d.pdf.setFont('helvetica', 'bold')
    d.pdf.setFontSize(7.5)
    d.pdf.setTextColor(...ACCENT)
    d.pdf.text(clean(r.label.toUpperCase()), cx, d.y + 3)
    d.pdf.setFont('helvetica', 'normal')
    d.pdf.setFontSize(9.5)
    d.pdf.setTextColor(...INK)
    d.measure(r.value, 9.5, colW - 4).forEach((line, k) => d.pdf.text(line, cx, d.y + 7.4 + k * 4.5))
  })
  d.y += h + 3
}

/** Elenco dei video collegati, come link cliccabili. */
function videoRows(d: Doc, b: Board, x = M, width = CW) {
  if (!b.videos?.length) return
  d.ensure(10)
  d.text(t('Video').toUpperCase(), 7.5, { bold: true, color: ACCENT, x, width })
  d.y += 0.5
  for (const v of b.videos) {
    d.ensure(5)
    d.pdf.setFont('helvetica', 'normal')
    d.pdf.setFontSize(9.5)
    d.pdf.setTextColor(31, 95, 191)
    const label = clean(`${v.title} – ${v.url}`)
    const line = d.pdf.splitTextToSize(label, width)[0]
    d.pdf.textWithLink(line, x, d.y + 3.6, { url: v.url })
    d.y += 4.8
  }
  d.y += 2
}

function longRows(d: Doc, rows: FieldRow[], x = M, width = CW) {
  for (const r of rows) {
    d.ensure(10)
    d.text(r.label.toUpperCase(), 7.5, { bold: true, color: ACCENT, x, width })
    d.y += 0.5
    d.text(r.value, 9.5, { x, width })
    d.y += 2.5
  }
}

async function image(d: Doc, b: Board, frame: number | 'summary', x: number, maxW: number, maxH: number, caption?: string): Promise<number> {
  const img = await boardJpeg(b, frame, 1300)
  let w = maxW
  let h = (w * img.h) / img.w
  if (h > maxH) {
    h = maxH
    w = (h * img.w) / img.h
  }
  const ix = x + (maxW - w) / 2
  d.pdf.addImage(img.data, 'JPEG', ix, d.y, w, h, undefined, 'FAST')
  if (caption) {
    d.pdf.setFillColor(20, 22, 26)
    d.pdf.roundedRect(ix + 1.5, d.y + 1.5, 7, 5.5, 1, 1, 'F')
    d.pdf.setFont('helvetica', 'bold')
    d.pdf.setFontSize(8.5)
    d.pdf.setTextColor(255, 255, 255)
    d.pdf.text(caption, ix + 5, d.y + 5.4, { align: 'center' })
  }
  return h
}

/** Sequenza dei fotogrammi in griglia a 2 colonne. */
async function sequence(d: Doc, b: Board, onImage: () => void) {
  const gap = 4
  const cw = (CW - gap) / 2
  const s = getSport(b.sport, b.variant)
  const ratio = (s.W + 2 * s.margin) / (s.L + 2 * s.margin)
  const ch = Math.min(cw * ratio, 70)
  for (let i = 0; i < b.frames.length; i += 2) {
    d.ensure(ch + 4)
    const y0 = d.y
    await image(d, b, i, M, cw, ch, String(i + 1))
    onImage()
    if (i + 1 < b.frames.length) {
      d.y = y0
      await image(d, b, i + 1, M + cw + gap, cw, ch, String(i + 2))
      onImage()
    }
    d.y = y0 + ch + gap
  }
}

function sessionHeader(d: Doc, p: Project) {
  const se = p.session ?? {}
  d.text(p.name, 20, { bold: true })
  d.y += 1
  const l1 = [formatDate(se.date), se.time, se.place].filter(Boolean).join(' · ')
  const total = totalMinutes(p)
  const l2 = [se.team, se.coach && t('Allenatore: {name}', { name: se.coach }), t('{n} esercizi', { n: p.boards.length }), total ? t('Durata totale {n} min', { n: total }) : ''].filter(Boolean).join(' · ')
  if (l1) d.text(l1, 10.5, { color: MUTED })
  d.text(l2, 10.5, { color: MUTED })
  d.y += 3
  const box = [se.objectives && `${t('Obiettivi')}: ${se.objectives}`, se.notes && `${t('Note')}: ${se.notes}`].filter(Boolean).join('\n')
  if (box) {
    const lines = d.measure(box, 10, CW - 8)
    const h = lines.length * 4.8 + 6
    d.ensure(h)
    d.pdf.setDrawColor(...ACCENT)
    d.pdf.setLineWidth(0.4)
    d.pdf.roundedRect(M, d.y, CW, h, 2, 2, 'S')
    d.pdf.setFont('helvetica', 'normal')
    d.pdf.setFontSize(10)
    d.pdf.setTextColor(...INK)
    lines.forEach((l, i) => d.pdf.text(l, M + 4, d.y + 6.5 + i * 4.8))
    d.y += h + 5
  }
  d.pdf.setDrawColor(220, 224, 228)
  d.pdf.setLineWidth(0.3)
  d.pdf.line(M, d.y, PW - M, d.y)
  d.y += 5
}

async function fullExercise(d: Doc, n: number | null, b: Board, onImage: () => void) {
  const s = getSport(b.sport, b.variant)
  const ratio = (s.W + 2 * s.margin) / (s.L + 2 * s.margin)
  const ih = Math.min(CW * ratio, 105)
  d.ensure(14 + ih + 10)
  titleBar(d, n, b)
  d.y += await image(d, b, 'summary', M, CW, ih)
  onImage()
  d.y += 4
  const { short, long } = exerciseFields(b)
  shortRow(d, short)
  longRows(d, long)
  videoRows(d, b)
  d.y += 4
}

async function compactExercise(d: Doc, n: number, b: Board, onImage: () => void) {
  const iw = 84
  const tx = M + iw + 6
  const tw = CW - iw - 6
  const s = getSport(b.sport, b.variant)
  const ih = Math.min(iw * ((s.W + 2 * s.margin) / (s.L + 2 * s.margin)), 70)
  d.ensure(14 + ih + 4)
  titleBar(d, n, b)
  const y0 = d.y
  await image(d, b, 'summary', M, iw, ih)
  onImage()
  const { short, long } = exerciseFields(b)
  const rows = [...short, ...long]
  // testo a destra finché c'è spazio accanto all'immagine, il resto sotto a tutta larghezza
  const rest: { label: string; value: string }[] = []
  d.y = y0
  for (const r of rows) {
    const lines = d.measure(r.value, 9, tw)
    const need = 4 + lines.length * 4.2
    if (rest.length || d.y + need > y0 + ih + 2) {
      rest.push(r)
      continue
    }
    d.text(r.label.toUpperCase(), 7, { bold: true, color: ACCENT, x: tx, width: tw })
    d.text(r.value, 9, { x: tx, width: tw, lineH: 1.3 })
    d.y += 1.5
  }
  d.y = Math.max(d.y, y0 + ih) + 3
  longRows(d, rest)
  videoRows(d, b)
  d.y += 3
}

/** Crea il PDF. onProgress riceve 0..1. */
export async function exportPdf(project: Project, template: PdfTemplate, boardIndex: number, onProgress?: (p: number) => void): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const d = new Doc(new jsPDF({ unit: 'mm', format: 'a4', compress: true }))
  d.pdf.setProperties({ title: project.name, creator: t('Lavagna Tattica') })

  const boards = template === 'exercise' ? [project.boards[boardIndex]] : project.boards
  const totalImgs = boards.reduce((s, b) => s + (template === 'playbook' || template === 'exercise' ? (b.frames.length > 1 ? b.frames.length + (template === 'exercise' ? 1 : 0) : 1) : 1), 0)
  let done = 0
  const tick = () => onProgress?.(++done / totalImgs)

  if (template === 'session' || template === 'compact') {
    sessionHeader(d, project)
    for (let i = 0; i < boards.length; i++) {
      if (template === 'session') await fullExercise(d, i + 1, boards[i], tick)
      else await compactExercise(d, i + 1, boards[i], tick)
    }
  } else if (template === 'playbook') {
    d.text(project.name, 20, { bold: true })
    d.text(t('Playbook · {n} schemi', { n: boards.length }), 10.5, { color: MUTED })
    d.y += 4
    for (let i = 0; i < boards.length; i++) {
      const b = boards[i]
      if (i > 0) {
        d.pdf.addPage()
        d.y = M
      }
      titleBar(d, i + 1, b)
      if (b.frames.length > 1) await sequence(d, b, tick)
      else {
        d.y += await image(d, b, 0, M, CW, 150)
        tick()
        d.y += 4
      }
      const { short, long } = exerciseFields(b)
      shortRow(d, short)
      longRows(d, long)
    }
  } else {
    const b = boards[0]
    await fullExercise(d, null, b, tick)
    if (b.frames.length > 1) {
      d.ensure(20)
      d.text(t('Sequenza').toUpperCase(), 8, { bold: true, color: ACCENT })
      d.y += 1
      await sequence(d, b, tick)
    }
  }

  d.footer(project.name)
  return d.pdf.output('blob')
}
