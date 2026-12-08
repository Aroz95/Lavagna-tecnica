import { useState } from 'react'
import { LANGS, getLang, locale, setLang, t, type Lang } from '../i18n'
import { BoardSvg } from '../board/BoardSvg'
import { cloneProject, newProject } from '../model/factory'
import { projectFromFile, projectToFile } from '../model/storage'
import type { Project, Roster, SportId } from '../model/types'
import { getSport } from '../sports/sports'
import { pickTextFile, safeName, saveOrShare } from '../export/files'
import { SportPicker } from '../editor/SportPicker'
import { RostersSheet } from '../editor/Teams'
import { Confirm, Icon, Sheet, TextPrompt } from '../ui/ui'

interface Props {
  projects: Project[]
  onOpen: (id: string) => void
  onSave: (p: Project) => void
  onDelete: (id: string) => void
  toast: (m: string) => void
  rosters: Roster[]
  onRosters: (r: Roster[]) => void
  onPresent: (id: string) => void
}

export function Projects({ projects, onOpen, onSave, onDelete, toast, rosters, onRosters, onPresent }: Props) {
  const [rosterOpen, setRosterOpen] = useState(false)
  const [creating, setCreating] = useState<{ step: 'sport' } | { step: 'name'; sport: SportId } | null>(null)
  const [menu, setMenu] = useState<Project | null>(null)
  const [renaming, setRenaming] = useState<Project | null>(null)
  const [deleting, setDeleting] = useState<Project | null>(null)
  const sorted = [...projects].sort((a, b) => b.updatedAt - a.updatedAt)

  const importFile = async () => {
    const text = await pickTextFile()
    if (!text) return
    try {
      const p = projectFromFile(text)
      const fresh = cloneProject(p, p.name)
      onSave(fresh)
      toast(t('Importato “{name}”', { name: fresh.name }))
    } catch {
      toast('Il file scelto non è un progetto valido')
    }
  }

  return (
    <div className="projects">
      <header className="projects-head">
        <div>
          <h1>{t('Lavagna Tattica')}</h1>
          <p className="muted">{t('Esercizi, schemi e animazioni per allenatori')}</p>
        </div>
        <div className="row">
          <select className="lang-select" value={getLang()} onChange={(e) => setLang(e.target.value as Lang)} aria-label={t('Lingua')}>
            {LANGS.map((l) => (
              <option key={l.id} value={l.id}>🌐 {l.name}</option>
            ))}
          </select>
          <button className="btn" onClick={() => setRosterOpen(true)}><Icon name="team" size={18} /> {t('Rose')}</button>
          <button className="btn" onClick={importFile}><Icon name="import" size={18} /> {t('Importa')}</button>
          <button className="btn primary" onClick={() => setCreating({ step: 'sport' })}><Icon name="plus" size={18} /> {t('Nuovo')}</button>
        </div>
      </header>

      {sorted.length === 0 && (
        <div className="empty">
          <p>{t('Nessun progetto. Crea il primo per iniziare.')}</p>
          <button className="btn primary" onClick={() => setCreating({ step: 'sport' })}>{t('Crea progetto')}</button>
        </div>
      )}

      <div className="project-grid">
        {sorted.map((p) => {
          const b = p.boards[0]
          return (
            <article key={p.id} className="project-card">
              <button className="project-open" onClick={() => onOpen(p.id)}>
                <div className="project-thumb">
                  <BoardSvg board={b} positions={b.frames[0].positions} frameId={b.frames[0].id} />
                </div>
                <div className="project-meta">
                  <strong>{p.name}</strong>
                  <small>
                    {t(getSport(b.sport).name)} · {p.boards.length === 1 ? t('1 lavagna') : t('{n} lavagne', { n: p.boards.length })} · {new Date(p.updatedAt).toLocaleDateString(locale())}
                  </small>
                </div>
              </button>
              <button className="icon-btn more" aria-label={t('Opzioni progetto')} onClick={() => setMenu(p)}><Icon name="more" /></button>
            </article>
          )
        })}
      </div>

      {rosterOpen && <RostersSheet rosters={rosters} onRosters={onRosters} onClose={() => setRosterOpen(false)} toast={toast} />}
      {creating?.step === 'sport' && (
        <Sheet title={t('Nuovo progetto – scegli lo sport')} onClose={() => setCreating(null)} wide>
          <SportPicker onPick={(id) => setCreating({ step: 'name', sport: id })} />
        </Sheet>
      )}
      {creating?.step === 'name' && (
        <TextPrompt
          title={t('Nome del progetto')}
          initial={`${t(getSport(creating.sport).name)} – ${new Date().toLocaleDateString(locale())}`}
          confirm={t('Crea')}
          onClose={() => setCreating(null)}
          onSubmit={(name) => {
            const p = newProject(name, creating.sport)
            onSave(p)
            onOpen(p.id)
          }}
        />
      )}
      {menu && (
        <Sheet title={menu.name} onClose={() => setMenu(null)}>
          <div className="export-list">
            <button className="btn block" onClick={() => { onOpen(menu.id); setMenu(null) }}>{t('Apri')}</button>
            <button className="btn block" onClick={() => { onPresent(menu.id); setMenu(null) }}>{t('Presenta')}</button>
            <button className="btn block" onClick={() => { setRenaming(menu); setMenu(null) }}>{t('Rinomina')}</button>
            <button className="btn block" onClick={() => { onSave(cloneProject(menu, menu.name + ' (' + t('copia') + ')')); setMenu(null) }}>{t('Duplica')}</button>
            <button
              className="btn block"
              onClick={async () => {
                const m = menu
                setMenu(null)
                try {
                  await saveOrShare(new Blob([projectToFile(m)], { type: 'application/json' }), `${safeName(m.name)}.lavagna.json`, m.name)
                } catch { /* condivisione annullata */ }
              }}
            >
              {t('Esporta file')}
            </button>
            <button className="btn block danger" onClick={() => { setDeleting(menu); setMenu(null) }}>{t('Elimina')}</button>
          </div>
        </Sheet>
      )}
      {renaming && <TextPrompt title={t('Rinomina progetto')} initial={renaming.name} onClose={() => setRenaming(null)} onSubmit={(v) => onSave({ ...renaming, name: v, updatedAt: Date.now() })} />}
      {deleting && (
        <Confirm title={t('Eliminare il progetto?')} message={t('“{name}” e tutte le sue lavagne verranno eliminati definitivamente.', { name: deleting.name })} confirm={t('Elimina')} danger onClose={() => setDeleting(null)} onYes={() => onDelete(deleting.id)} />
      )}
    </div>
  )
}
