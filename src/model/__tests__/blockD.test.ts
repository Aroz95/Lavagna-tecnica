import { describe, expect, it } from 'vitest'
import { parseVideoUrl } from '../videoLinks'

describe('link video', () => {
  it('riconosce i formati di YouTube', () => {
    for (const u of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ', 'youtube.com/shorts/dQw4w9WgXcQ', 'https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s']) {
      const p = parseVideoUrl(u)
      expect(p?.provider, u).toBe('youtube')
      expect(p?.id).toBe('dQw4w9WgXcQ')
    }
    expect(parseVideoUrl('https://youtu.be/dQw4w9WgXcQ?t=90')?.start).toBe(90)
    expect(parseVideoUrl('https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s')?.start).toBe(90)
  })
  it('riconosce Vimeo', () => {
    expect(parseVideoUrl('https://vimeo.com/76979871')).toMatchObject({ provider: 'vimeo', id: '76979871' })
  })
  it('accetta altri link e rifiuta testo non valido', () => {
    expect(parseVideoUrl('https://example.com/video.mp4')?.provider).toBe('other')
    expect(parseVideoUrl('ciao')).toBeNull()
  })
})
