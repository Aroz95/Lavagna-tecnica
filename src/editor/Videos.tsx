import { useState } from 'react'
import { t } from '../i18n'
import { Capacitor } from '@capacitor/core'
import { uid } from '../model/factory'
import type { VideoLink } from '../model/types'
import { normalizeUrl, parseVideoUrl } from '../model/videoLinks'
import { Icon, Sheet } from '../ui/ui'

/** Apre il link nel browser del telefono (o in una nuova scheda sul web). */
export function openExternal(url: string) {
  // nell'app Android la navigazione verso un sito esterno apre il browser o l'app YouTube
  if (Capacitor.isNativePlatform()) window.location.href = normalizeUrl(url)
  else window.open(normalizeUrl(url), '_blank', 'noopener')
}

/** Player incorporato per YouTube e Vimeo, con link di riserva. */
export function VideoPlayer({ video, onClose }: { video: VideoLink; onClose: () => void }) {
  const p = parseVideoUrl(video.url)
  return (
    <Sheet title={video.title || t('Video')} onClose={onClose} wide>
      {p?.embed ? (
        <div className="video-frame">
          <iframe src={p.embed} title={video.title || t('Video')} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        </div>
      ) : (
        <p className="muted">{t('Questo link non si può riprodurre qui: aprilo nel browser.')}</p>
      )}
      <div className="row end">
        <button className="btn" onClick={() => openExternal(video.url)}>
          {t('Apri in {app}', { app: p?.provider === 'youtube' ? 'YouTube' : p?.provider === 'vimeo' ? 'Vimeo' : t('browser') })} ↗
        </button>
      </div>
    </Sheet>
  )
}

export function VideoList({ videos, onPlay, onRemove }: { videos: VideoLink[]; onPlay: (v: VideoLink) => void; onRemove?: (id: string) => void }) {
  return (
    <ul className="video-list">
      {videos.map((v) => {
        const p = parseVideoUrl(v.url)
        return (
          <li key={v.id}>
            <button className="video-item" onClick={() => onPlay(v)}>
              {p?.thumb ? <img src={p.thumb} alt="" loading="lazy" /> : <span className="video-ph">▶</span>}
              <span className="video-meta">
                <strong>{v.title || t('Video')}</strong>
                <small>{p?.provider === 'youtube' ? 'YouTube' : p?.provider === 'vimeo' ? 'Vimeo' : new URL(normalizeUrl(v.url)).hostname}</small>
              </span>
            </button>
            {onRemove && (
              <button className="icon-btn danger" aria-label={t('Rimuovi video')} onClick={() => onRemove(v.id)}><Icon name="trash" size={18} /></button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Sezione per collegare video a un esercizio. */
export function VideoLinksEditor({ videos, onChange }: { videos: VideoLink[]; onChange: (v: VideoLink[]) => void }) {
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [playing, setPlaying] = useState<VideoLink | null>(null)
  const parsed = url.trim() ? parseVideoUrl(url) : null
  const add = () => {
    if (!parsed) return
    onChange([...videos, { id: uid('v'), url: normalizeUrl(url), title: title.trim() || (parsed.provider === 'youtube' ? t('Video YouTube') : parsed.provider === 'vimeo' ? t('Video Vimeo') : t('Video')) }])
    setUrl('')
    setTitle('')
  }
  return (
    <div className="video-editor">
      <span className="ex-label">{t('Video collegati')}</span>
      {videos.length > 0 && <VideoList videos={videos} onPlay={setPlaying} onRemove={(id) => onChange(videos.filter((v) => v.id !== id))} />}
      <div className="video-add">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder={t('Incolla un link YouTube o Vimeo')} inputMode="url" aria-label={t('Link del video')} />
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('Titolo (facoltativo)')} aria-label={t('Titolo del video')} maxLength={60} />
        <button className="btn" onClick={add} disabled={!parsed}><Icon name="plus" size={18} /> {t('Aggiungi')}</button>
      </div>
      {url.trim() && !parsed && <small className="muted">{t('Link non valido')}</small>}
      {playing && <VideoPlayer video={playing} onClose={() => setPlaying(null)} />}
    </div>
  )
}
