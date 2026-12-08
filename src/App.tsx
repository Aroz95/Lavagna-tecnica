import { useCallback, useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { App as CapApp } from '@capacitor/app'
import { Editor } from './editor/Editor'
import { Projects } from './screens/Projects'
import { loadAll, markSeeded, saveProjects, saveRosters } from './model/storage'
import { sampleProject } from './model/sample'
import type { Project, Roster } from './model/types'
import { Toast } from './ui/ui'

export default function App() {
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [rosters, setRosters] = useState<Roster[]>([])
  const [openId, setOpenId] = useState<string | null>(null)
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  const toast = useCallback((m: string) => {
    setToastMsg(m)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2800)
  }, [])

  // caricamento iniziale
  useEffect(() => {
    loadAll().then(({ projects: list, rosters: r, seeded }) => {
      if (list.length === 0 && !seeded) {
        markSeeded()
        list = [sampleProject()]
      }
      setProjects(list)
      setRosters(r)
    })
  }, [])

  // salvataggio automatico (con piccolo ritardo per non scrivere a ogni movimento)
  const latest = useRef(projects)
  latest.current = projects
  useEffect(() => {
    if (!projects) return
    const t = window.setTimeout(() => {
      saveProjects(projects).then((ok) => ok || toast('Spazio esaurito: impossibile salvare'))
    }, 400)
    return () => window.clearTimeout(t)
  }, [projects, toast])

  const rostersLoaded = useRef(false)
  useEffect(() => {
    if (!projects) return
    if (!rostersLoaded.current) {
      rostersLoaded.current = true
      return
    }
    saveRosters(rosters)
  }, [rosters, projects])

  // salva subito quando l'app va in background
  useEffect(() => {
    const flush = () => latest.current && saveProjects(latest.current)
    document.addEventListener('visibilitychange', flush)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', flush)
      window.removeEventListener('pagehide', flush)
    }
  }, [])

  // tasto indietro di Android
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const sub = CapApp.addListener('backButton', () => {
      if (document.querySelector('.sheet-backdrop')) {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      } else if (openId) setOpenId(null)
      else CapApp.exitApp()
    })
    return () => {
      sub.then((s) => s.remove())
    }
  }, [openId])

  const upsert = useCallback((p: Project) => {
    setProjects((list) => (list ?? []).some((x) => x.id === p.id) ? list!.map((x) => (x.id === p.id ? p : x)) : [p, ...(list ?? [])])
  }, [])

  if (!projects) return <div className="loading">Caricamento…</div>

  const open = projects.find((p) => p.id === openId)

  return (
    <>
      {open ? (
        <Editor key={open.id} project={open} onChange={upsert} onExit={() => setOpenId(null)} toast={toast} rosters={rosters} onRosters={setRosters} />
      ) : (
        <Projects
          projects={projects}
          onOpen={setOpenId}
          onSave={upsert}
          onDelete={(id) => setProjects((l) => (l ?? []).filter((p) => p.id !== id))}
          toast={toast}
          rosters={rosters}
          onRosters={setRosters}
        />
      )}
      <Toast text={toastMsg} />
    </>
  )
}
