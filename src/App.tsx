import { useCallback, useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { App as CapApp } from '@capacitor/app'
import { Editor } from './editor/Editor'
import { Projects } from './screens/Projects'
import { loadProjects, markSeeded, saveProjects, wasSeeded } from './model/storage'
import { sampleProject } from './model/sample'
import type { Project } from './model/types'
import { Toast } from './ui/ui'

function initialProjects(): Project[] {
  const list = loadProjects()
  if (list.length === 0 && !wasSeeded()) {
    markSeeded()
    return [sampleProject()]
  }
  return list
}

export default function App() {
  const [projects, setProjects] = useState<Project[]>(initialProjects)
  const [openId, setOpenId] = useState<string | null>(null)
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  const toast = useCallback((m: string) => {
    setToastMsg(m)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2800)
  }, [])

  // salvataggio automatico (con piccolo ritardo per non scrivere a ogni movimento)
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (!saveProjects(projects)) toast('Spazio esaurito: impossibile salvare')
    }, 300)
    return () => window.clearTimeout(t)
  }, [projects, toast])

  // salva subito quando l'app va in background
  const latest = useRef(projects)
  latest.current = projects
  useEffect(() => {
    const flush = () => saveProjects(latest.current)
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
    setProjects((list) => (list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? p : x)) : [p, ...list]))
  }, [])

  const open = projects.find((p) => p.id === openId)

  return (
    <>
      {open ? (
        <Editor key={open.id} project={open} onChange={upsert} onExit={() => setOpenId(null)} toast={toast} />
      ) : (
        <Projects projects={projects} onOpen={setOpenId} onSave={upsert} onDelete={(id) => setProjects((l) => l.filter((p) => p.id !== id))} toast={toast} />
      )}
      <Toast text={toastMsg} />
    </>
  )
}
