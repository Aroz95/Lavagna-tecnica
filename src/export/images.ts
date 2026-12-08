import type { ImageAsset } from '../model/types'

/** Apre il selettore di immagini. */
export function pickImageFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.onchange = () => resolve(input.files?.[0] ?? null)
    input.click()
  })
}

/**
 * Riduce un'immagine per salvarla nel progetto senza occupare troppo spazio.
 * Gli sfondi vanno in JPEG, gli oggetti in PNG per mantenere la trasparenza.
 */
export async function fileToAsset(file: File, maxSide: number, format: 'jpeg' | 'png'): Promise<ImageAsset> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('Immagine non leggibile'))
      i.src = url
    })
    const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.max(1, Math.round(img.naturalWidth * k))
    const h = Math.max(1, Math.round(img.naturalHeight * k))
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    c.getContext('2d')!.drawImage(img, 0, 0, w, h)
    const src = format === 'jpeg' ? c.toDataURL('image/jpeg', 0.82) : c.toDataURL('image/png')
    return { src, w, h }
  } finally {
    URL.revokeObjectURL(url)
  }
}
