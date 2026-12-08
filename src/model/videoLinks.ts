export type VideoProvider = 'youtube' | 'vimeo' | 'other'

export interface ParsedVideo {
  provider: VideoProvider
  id?: string
  /** indirizzo per il player incorporato */
  embed?: string
  /** anteprima */
  thumb?: string
  /** secondi di partenza, se indicati nel link */
  start?: number
}

function parseStart(u: URL): number | undefined {
  const t = u.searchParams.get('t') ?? u.searchParams.get('start') ?? (u.hash.startsWith('#t=') ? u.hash.slice(3) : null)
  if (!t) return undefined
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(t)
  if (!m) return undefined
  const s = Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)
  return s || undefined
}

/** Riconosce link YouTube e Vimeo; per gli altri restituisce 'other'. */
export function parseVideoUrl(raw: string): ParsedVideo | null {
  let u: URL
  try {
    u = new URL(raw.trim().startsWith('http') ? raw.trim() : 'https://' + raw.trim())
  } catch {
    return null
  }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return null
  const host = u.hostname.replace(/^www\.|^m\./, '')
  let yt: string | null = null
  if (host === 'youtu.be') yt = u.pathname.slice(1).split('/')[0]
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'music.youtube.com') {
    if (u.pathname === '/watch') yt = u.searchParams.get('v')
    else {
      const m = /^\/(?:shorts|embed|live|v)\/([^/?#]+)/.exec(u.pathname)
      if (m) yt = m[1]
    }
  }
  if (yt && /^[\w-]{6,20}$/.test(yt)) {
    const start = parseStart(u)
    return {
      provider: 'youtube',
      id: yt,
      embed: `https://www.youtube-nocookie.com/embed/${yt}?rel=0&playsinline=1${start ? `&start=${start}` : ''}`,
      thumb: `https://img.youtube.com/vi/${yt}/mqdefault.jpg`,
      start,
    }
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const m = /\/(?:video\/)?(\d{5,12})/.exec(u.pathname)
    if (m) return { provider: 'vimeo', id: m[1], embed: `https://player.vimeo.com/video/${m[1]}?playsinline=1` }
  }
  return { provider: 'other' }
}

export function normalizeUrl(raw: string): string {
  const t = raw.trim()
  return t.startsWith('http') ? t : 'https://' + t
}
