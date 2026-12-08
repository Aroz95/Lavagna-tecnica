import { useMemo, useState } from 'react'
import { t } from '../i18n'
import { BoardSvg } from '../board/BoardSvg'
import { PieceGlyph } from '../board/PieceGlyph'
import { applyFormation, applyRoster, newBoard, teamPlayers, uid } from '../model/factory'
import { DEFAULT_KIT } from '../model/storage'
import type { Board, Kit, KitPattern, Roster, RosterPlayer, Team } from '../model/types'
import { formationsFor } from '../sports/formations'
import { Confirm, Icon, Segmented, Sheet, Swatches } from '../ui/ui'

// ------------------------------------------------------------ editor della divisa

export const PATTERNS: { value: KitPattern; label: string }[] = [
  { value: 'plain', label: 'Tinta unita' },
  { value: 'stripes', label: 'Righe' },
  { value: 'hoops', label: 'Strisce' },
  { value: 'halves', label: 'Metà' },
  { value: 'sash', label: 'Fascia' },
  { value: 'sleeves', label: 'Maniche' },
  { value: 'chevron', label: 'V' },
]

export function KitPreview({ color, kit, label = '10', size = 40 }: { color: string; kit: Kit; label?: string; size?: number }) {
  return (
    <svg viewBox="-1.4 -1.4 2.8 2.8" width={size} height={size} aria-hidden>
      <PieceGlyph piece={{ id: 'p', kind: 'player', size: 1, rotation: 0, label }} R={1.15} color={color} ball="plain" kit={kit} />
    </svg>
  )
}

export function KitEditor({ color, kit, onColor, onKit }: { color: string; kit: Kit; onColor?: (c: string) => void; onKit: (k: Kit) => void }) {
  return (
    <div className="kit-editor">
      <div className="row">
        <KitPreview color={color} kit={kit} size={52} />
        <Segmented<Kit['style']> value={kit.style} onChange={(v) => onKit({ ...kit, style: v })} options={[{ value: 'disc', label: 'Pedina' }, { value: 'shirt', label: 'Maglia' }]} />
      </div>
      {onColor && (
        <div className="kit-row">
          <span>{t('Colore')}</span>
          <Swatches value={color} onChange={onColor} />
        </div>
      )}
      <div className="kit-row">
        <span>{t('Fantasia')}</span>
        <div className="patterns">
          {PATTERNS.map((p) => (
            <button key={p.value} type="button" className={`pattern ${kit.pattern === p.value ? 'on' : ''}`} onClick={() => onKit({ ...kit, pattern: p.value })} title={t(p.label)} aria-label={t(p.label)}>
              <KitPreview color={color} kit={{ ...kit, pattern: p.value }} label="" size={34} />
            </button>
          ))}
        </div>
      </div>
      <div className="kit-row">
        <span>{t('2° colore')}</span>
        <Swatches value={kit.secondary} onChange={(c) => onKit({ ...kit, secondary: c })} />
      </div>
    </div>
  )
}

// ------------------------------------------------------------ formazioni

export function FormationsSheet({ board, frameId, rosters, onCommit, onClose }: { board: Board; frameId: string; rosters: Roster[]; onCommit: (b: Board) => void; onClose: () => void }) {
  const [team, setTeam] = useState<'A' | 'B'>('A')
  const [rosterId, setRosterId] = useState<string>('')
  const list = useMemo(() => formationsFor(board.sport, board.variant), [board.sport, board.variant])
  const roster = rosters.find((r) => r.id === rosterId)
  const count = teamPlayers(board, team).length

  const previews = useMemo(
    () =>
      list.map((fm) => {
        const base = { ...newBoard(board.sport), variant: board.variant, theme: board.theme, teamColors: board.teamColors, kits: board.kits, orientation: 'h' as const, showNames: false }
        return { fm, b: applyFormation(base, base.frames[0].id, team, fm.pts) }
      }),
    [list, board.sport, board.variant, board.theme, board.teamColors, board.kits, team],
  )

  return (
    <Sheet title={t('Formazioni')} onClose={onClose} wide>
      <div className="row space">
        <Segmented<'A' | 'B'> value={team} onChange={setTeam} options={[{ value: 'A', label: 'Squadra A' }, { value: 'B', label: 'Squadra B' }]} />
        {rosters.length > 0 && (
          <select value={rosterId} onChange={(e) => setRosterId(e.target.value)} aria-label={t('Rosa da usare per i nuovi giocatori')}>
            <option value="">{t('Numeri automatici')}</option>
            {rosters.map((r) => (
              <option key={r.id} value={r.id}>{t('Rosa: {name}', { name: r.name })}</option>
            ))}
          </select>
        )}
      </div>
      <p className="muted small">
        {count > 0
          ? t('I {n} giocatori della squadra {team} si spostano nelle nuove posizioni (in ordine di numero) nel fotogramma corrente.', { n: count, team })
          : t('La squadra {team} non ha ancora giocatori: verranno creati.', { team })}
      </p>
      <div className="formation-grid">
        {previews.map(({ fm, b }) => (
          <button
            key={fm.id}
            className="sport-card"
            onClick={() => {
              let nb = applyFormation(board, frameId, team, fm.pts, roster)
              if (roster) nb = applyRoster(nb, team, roster)
              onCommit(nb)
              onClose()
            }}
          >
            <div className="sport-preview">
              <BoardSvg board={b} positions={b.frames[0].positions} frameId={null} />
            </div>
            <span>{t(fm.name)}</span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}

// ------------------------------------------------------------ rose

function rosterFromTeam(board: Board, team: Team, name: string): Roster {
  return {
    id: uid('r'),
    name,
    color: board.teamColors[team],
    kit: { ...(board.kits?.[team] ?? DEFAULT_KIT) },
    players: teamPlayers(board, team).map((p) => ({ number: p.label ?? '', name: p.name ?? '' })),
    updatedAt: Date.now(),
  }
}

export function RostersSheet({ rosters, onRosters, board, onCommit, onClose, toast }: { rosters: Roster[]; onRosters: (r: Roster[]) => void; board?: Board; onCommit?: (b: Board) => void; onClose: () => void; toast: (m: string) => void }) {
  const [editing, setEditing] = useState<Roster | null>(null)
  const [deleting, setDeleting] = useState<Roster | null>(null)

  const save = (r: Roster) => {
    const nr = { ...r, updatedAt: Date.now(), players: r.players.filter((p) => p.number.trim() || p.name.trim()) }
    onRosters(rosters.some((x) => x.id === r.id) ? rosters.map((x) => (x.id === r.id ? nr : x)) : [...rosters, nr])
    setEditing(null)
  }

  if (editing) return <RosterEditor roster={editing} onSave={save} onCancel={() => setEditing(null)} />

  return (
    <Sheet title={t('Rose giocatori')} onClose={onClose}>
      <p className="muted small">{t('Le rose sono salvate sul dispositivo e si usano in tutti i progetti: colori, divisa, numeri e nomi.')}</p>
      {rosters.length === 0 && <p className="muted">{t('Nessuna rosa salvata.')}</p>}
      <ul className="list">
        {rosters.map((r) => (
          <li key={r.id}>
            <KitPreview color={r.color} kit={r.kit} size={36} />
            <button className="list-main" onClick={() => setEditing(structuredClone(r))}>
              <strong>{r.name}</strong>
              <small>{r.players.length} {t('giocatori')}</small>
            </button>
            <div className="list-actions">
              {board && onCommit && (
                <>
                  <button className="chip" onClick={() => { onCommit(applyRoster(board, 'A', r)); toast(t('“{name}” applicata alla squadra {team}', { name: r.name, team: 'A' })) }}>→ A</button>
                  <button className="chip" onClick={() => { onCommit(applyRoster(board, 'B', r)); toast(t('“{name}” applicata alla squadra {team}', { name: r.name, team: 'B' })) }}>→ B</button>
                </>
              )}
              <button className="icon-btn danger" aria-label={t('Elimina rosa')} onClick={() => setDeleting(r)}><Icon name="trash" size={18} /></button>
            </div>
          </li>
        ))}
      </ul>
      <div className="row">
        <button
          className="btn primary"
          onClick={() => setEditing({ id: uid('r'), name: t('Nuova rosa'), color: '#d62828', kit: { ...DEFAULT_KIT, style: 'shirt' }, players: Array.from({ length: 11 }, (_, i) => ({ number: String(i + 1), name: '' })), updatedAt: Date.now() })}
        >
          <Icon name="plus" size={18} /> {t('Nuova rosa')}
        </button>
        {board && teamPlayers(board, 'A').length > 0 && (
          <button className="btn" onClick={() => setEditing(rosterFromTeam(board, 'A', t('Squadra A')))}>{t('Crea dalla squadra A')}</button>
        )}
        {board && teamPlayers(board, 'B').length > 0 && (
          <button className="btn" onClick={() => setEditing(rosterFromTeam(board, 'B', t('Squadra B')))}>{t('Crea dalla squadra B')}</button>
        )}
      </div>
      {deleting && (
        <Confirm title={t('Eliminare la rosa?')} message={t('“{name}” verrà eliminata. Le lavagne già create non cambiano.', { name: deleting.name })} confirm={t('Elimina')} danger onClose={() => setDeleting(null)} onYes={() => onRosters(rosters.filter((x) => x.id !== deleting.id))} />
      )}
    </Sheet>
  )
}

function RosterEditor({ roster, onSave, onCancel }: { roster: Roster; onSave: (r: Roster) => void; onCancel: () => void }) {
  const [r, setR] = useState(roster)
  const setPlayer = (i: number, patch: Partial<RosterPlayer>) => setR({ ...r, players: r.players.map((p, j) => (j === i ? { ...p, ...patch } : p)) })
  return (
    <Sheet title={t('Modifica rosa')} onClose={onCancel}>
      <div className="form">
        <label className="field-inline grow">
          <span>{t('Nome')}</span>
          <input value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} maxLength={40} />
        </label>
        <KitEditor color={r.color} kit={r.kit} onColor={(c) => setR({ ...r, color: c })} onKit={(k) => setR({ ...r, kit: k })} />
        <div className="roster-list">
          {r.players.map((p, i) => (
            <div key={i} className="roster-row">
              <input className="num" value={p.number} onChange={(e) => setPlayer(i, { number: e.target.value.slice(0, 3) })} aria-label={t('Numero')} inputMode="numeric" />
              <input value={p.name} onChange={(e) => setPlayer(i, { name: e.target.value })} placeholder={t('Nome')} aria-label={t('Nome')} maxLength={24} />
              <button className="icon-btn" aria-label={t('Rimuovi')} onClick={() => setR({ ...r, players: r.players.filter((_, j) => j !== i) })}><Icon name="close" size={18} /></button>
            </div>
          ))}
          <button
            className="btn"
            onClick={() => {
              const nums = r.players.map((p) => parseInt(p.number, 10)).filter((n) => !isNaN(n))
              setR({ ...r, players: [...r.players, { number: String(nums.length ? Math.max(...nums) + 1 : 1), name: '' }] })
            }}
          >
            <Icon name="plus" size={18} /> {t('Giocatore')}
          </button>
        </div>
        <div className="row end">
          <button className="btn" onClick={onCancel}>{t('Annulla')}</button>
          <button className="btn primary" onClick={() => onSave(r)} disabled={!r.name.trim()}>{t('Salva rosa')}</button>
        </div>
      </div>
    </Sheet>
  )
}
