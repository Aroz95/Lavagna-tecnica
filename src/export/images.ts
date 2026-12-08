import type { ImageAsset } from '../model/types'
import { t } from '../i18n'

/** Apre il selettore di immagini. */
export function pickImageFile(camera = false): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    if (camera) input.setAttribute('capture', 'environment')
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
      i.onerror = () => reject(new Error(t('Immagine non leggibile')))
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

export function pickVideoFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'video/*'
    input.onchange = () => resolve(input.files?.[0] ?? null)
    input.click()
  })
}

/** Cattura il fotogramma visualizzato da un elemento video. */
export function videoFrameToAsset(video: HTMLVideoElement, maxSide = 1600): ImageAsset {
  const k = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight))
  const w = Math.max(1, Math.round(video.videoWidth * k))
  const h = Math.max(1, Math.round(video.videoHeight * k))
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  c.getContext('2d')!.drawImage(video, 0, 0, w, h)
  return { src: c.toDataURL('image/jpeg', 0.85), w, h }
}
