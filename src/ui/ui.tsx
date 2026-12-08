import { useEffect, useRef, useState, type ReactNode } from 'react'
import { t } from '../i18n'

const P: Record<string, string> = {
  back: 'M15 5l-7 7 7 7',
  undo: 'M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3',
  redo: 'M15 14l5-5-5-5M20 9H9a5 5 0 000 10h3',
  field: 'M3 5h18v14H3zM12 5v14M12 12m-3 0a3 3 0 106 0a3 3 0 10-6 0',
  notes: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7',
  share: 'M12 3v12M7 8l5-5 5 5M5 14v6h14v-6',
  play: 'M7 4l13 8-13 8z',
  stop: 'M6 6h12v12H6z',
  plus: 'M12 5v14M5 12h14',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  copy: 'M8 8h11v11H8zM5 16V5h11',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  more: 'M12 5.5v.01M12 12v.01M12 18.5v.01',
  import: 'M12 15V3M7 10l5 5 5-5M5 14v6h14v-6',
  rotl: 'M4 4v6h6M4 10a8 8 0 112 6',
  rotr: 'M20 4v6h-6M20 10a8 8 0 10-2 6',
  team: 'M8 11a3 3 0 100-6 3 3 0 000 6zM16 11a3 3 0 100-6 3 3 0 000 6zM2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 8 1 8 5',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  check: 'M5 12l5 5 9-10',
  present: 'M3 4h18v12H3zM8 20h8M12 16v4M10 8l4 2-4 2z',
}

export function Icon({ name, size = 22 }: { name: keyof typeof P | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={P[name] ?? ''} fill={name === 'play' || name === 'stop' ? 'currentColor' : 'none'} />
    </svg>
  )
}

export function IconButton({ icon, label, onClick, disabled, active, className }: { icon: string; label: string; onClick?: () => void; disabled?: boolean; active?: boolean; className?: string }) {
  return (
    <button type="button" className={`icon-btn ${active ? 'active' : ''} ${className ?? ''}`} onClick={onClick} disabled={disabled} aria-label={t(label)} title={t(label)}>
      <Icon name={icon} />
    </button>
  )
}

export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="sheet-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`sheet ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={t(title)}>
        <div className="sheet-head">
          <h2>{t(title)}</h2>
          <IconButton icon="close" label={t('Chiudi')} onClick={onClose} />
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

export function TextPrompt({ title, initial, placeholder, confirm = 'OK', onSubmit, onClose, multiline }: { title: string; initial?: string; placeholder?: string; confirm?: string; onSubmit: (v: string) => void; onClose: () => void; multiline?: boolean }) {
  const [v, setV] = useState(initial ?? '')
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null)
  useEffect(() => {
    ref.current?.focus()
    ref.current?.select()
  }, [])
  const submit = () => {
    if (!v.trim()) return
    onSubmit(v.trim())
    onClose()
  }
  return (
    <Sheet title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); submit() }} className="prompt">
        {multiline ? (
          <textarea ref={ref} value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder && t(placeholder)} rows={3} />
        ) : (
          <input ref={ref} value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder && t(placeholder)} maxLength={80} />
        )}
        <div className="row end">
          <button type="button" className="btn" onClick={onClose}>{t('Annulla')}</button>
          <button type="submit" className="btn primary" disabled={!v.trim()}>{t(confirm)}</button>
        </div>
      </form>
    </Sheet>
  )
}

export function Confirm({ title, message, confirm, danger, onYes, onClose }: { title: string; message: string; confirm: string; danger?: boolean; onYes: () => void; onClose: () => void }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="muted">{t(message)}</p>
      <div className="row end">
        <button className="btn" onClick={onClose}>{t('Annulla')}</button>
        <button className={`btn ${danger ? 'danger' : 'primary'}`} onClick={() => { onYes(); onClose() }}>{t(confirm)}</button>
      </div>
    </Sheet>
  )
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="segmented" role="radiogroup">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {t(o.label)}
        </button>
      ))}
    </div>
  )
}

export const SWATCHES = ['#ffffff', '#ffe066', '#ff922b', '#d62828', '#e64980', '#7048e8', '#1d4ed8', '#15aabf', '#2f9e44', '#1f2328']

export function Swatches({ value, onChange, colors = SWATCHES }: { value?: string; onChange: (c: string) => void; colors?: string[] }) {
  return (
    <div className="swatches">
      {colors.map((c) => (
        <button key={c} type="button" className={`swatch ${value?.toLowerCase() === c ? 'on' : ''}`} style={{ background: c }} onClick={() => onChange(c)} aria-label={t('Colore {c}', { c })} />
      ))}
    </div>
  )
}

export function Toast({ text }: { text: string | null }) {
  if (!text) return null
  return <div className="toast" role="status">{t(text)}</div>
}
