import type { Project } from './types'

const KEY = 'lavagna.projects.v1'
const SEEDED = 'lavagna.seeded.v1'

export function loadProjects(): Project[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const data = JSON.parse(raw)
    return Array.isArray(data) ? data.filter(isProject) : []
  } catch {
    return []
  }
}

export function saveProjects(projects: Project[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(projects))
    return true
  } catch {
    return false
  }
}

export function wasSeeded(): boolean {
  try {
    return localStorage.getItem(SEEDED) === '1'
  } catch {
    return true
  }
}

export function markSeeded() {
  try {
    localStorage.setItem(SEEDED, '1')
  } catch {
    /* ignora */
  }
}

export function isProject(p: unknown): p is Project {
  if (!p || typeof p !== 'object') return false
  const o = p as Project
  return typeof o.id === 'string' && typeof o.name === 'string' && Array.isArray(o.boards) && o.boards.every((b) => Array.isArray(b.frames) && b.frames.length > 0 && Array.isArray(b.pieces))
}

/** Formato del file di scambio dei progetti. */
export const FILE_FORMAT = 'lavagna-tattica'
export const FILE_VERSION = 1

export function projectToFile(p: Project): string {
  return JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, project: p }, null, 1)
}

export function projectFromFile(text: string): Project {
  const data = JSON.parse(text)
  const p = data?.format === FILE_FORMAT ? data.project : data
  if (!isProject(p)) throw new Error('File non valido')
  return p
}
