import type { Board, Kit, Project, Roster, Team } from './types'

// ---------------------------------------------------------------- IndexedDB
// I progetti possono contenere immagini (sfondi, oggetti personalizzati):
// IndexedDB ha molto più spazio di localStorage (~5 MB).

const DB_NAME = 'lavagna-tattica'
const STORE = 'kv'
const K_PROJECTS = 'projects'
const K_ROSTERS = 'rosters'
const K_SEEDED = 'seeded'

// chiavi della versione precedente (localStorage), migrate al primo avvio
const LEGACY_PROJECTS = 'lavagna.projects.v1'
const LEGACY_SEEDED = 'lavagna.seeded.v1'

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }
  return dbPromise
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const r = db.transaction(STORE, 'readonly').objectStore(STORE).get(key)
    r.onsuccess = () => resolve(r.result as T | undefined)
    r.onerror = () => reject(r.error)
  })
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(value, key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

export interface Loaded {
  projects: Project[]
  rosters: Roster[]
  seeded: boolean
}

export async function loadAll(): Promise<Loaded> {
  try {
    let projects = await idbGet<Project[]>(K_PROJECTS)
    let seeded = (await idbGet<boolean>(K_SEEDED)) ?? false
    if (projects === undefined) {
      // migrazione da localStorage
      projects = readLegacy()
      seeded = seeded || localStorage.getItem(LEGACY_SEEDED) === '1'
      if (projects.length) await idbSet(K_PROJECTS, projects)
    }
    const rosters = (await idbGet<Roster[]>(K_ROSTERS)) ?? []
    return { projects: projects.filter(isProject).map(normalizeProject), rosters, seeded }
  } catch {
    // IndexedDB non disponibile: ripiego su localStorage
    return { projects: readLegacy().map(normalizeProject), rosters: [], seeded: localStorage.getItem(LEGACY_SEEDED) === '1' }
  }
}

function readLegacy(): Project[] {
  try {
    const raw = localStorage.getItem(LEGACY_PROJECTS)
    const data = raw ? JSON.parse(raw) : []
    return Array.isArray(data) ? data.filter(isProject) : []
  } catch {
    return []
  }
}

export async function saveProjects(projects: Project[]): Promise<boolean> {
  try {
    await idbSet(K_PROJECTS, projects)
    return true
  } catch {
    try {
      localStorage.setItem(LEGACY_PROJECTS, JSON.stringify(projects))
      return true
    } catch {
      return false
    }
  }
}

export async function saveRosters(rosters: Roster[]): Promise<boolean> {
  try {
    await idbSet(K_ROSTERS, rosters)
    return true
  } catch {
    return false
  }
}

export async function markSeeded(): Promise<void> {
  try {
    await idbSet(K_SEEDED, true)
  } catch {
    /* ignora */
  }
}

// ---------------------------------------------------------------- validazione e migrazione

export function isProject(p: unknown): p is Project {
  if (!p || typeof p !== 'object') return false
  const o = p as Project
  return typeof o.id === 'string' && typeof o.name === 'string' && Array.isArray(o.boards) && o.boards.length > 0 && o.boards.every((b) => Array.isArray(b.frames) && b.frames.length > 0 && Array.isArray(b.pieces))
}

export const DEFAULT_KIT: Kit = { style: 'disc', pattern: 'plain', secondary: '#ffffff' }

export function defaultKits(): Record<Team, Kit> {
  return { A: { ...DEFAULT_KIT }, B: { ...DEFAULT_KIT }, C: { ...DEFAULT_KIT, secondary: '#111111' }, N: { ...DEFAULT_KIT } }
}

/** Completa i campi introdotti nelle versioni successive. */
export function normalizeBoard(b: Board): Board {
  return {
    ...b,
    orientation: b.orientation ?? 'auto',
    overlay: b.overlay ?? 'none',
    kits: { ...defaultKits(), ...(b.kits ?? {}) },
    showNames: b.showNames ?? true,
    images: b.images ?? {},
    background: b.background ?? null,
    drawings: b.drawings ?? [],
    notes: b.notes ?? '',
  }
}

export function normalizeProject(p: Project): Project {
  return { ...p, boards: p.boards.map(normalizeBoard) }
}

// ---------------------------------------------------------------- file di scambio

export const FILE_FORMAT = 'lavagna-tattica'
export const FILE_VERSION = 2

export function projectToFile(p: Project): string {
  return JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, project: p })
}

export function projectFromFile(text: string): Project {
  const data = JSON.parse(text)
  const p = data?.format === FILE_FORMAT ? data.project : data
  if (!isProject(p)) throw new Error('File non valido')
  return normalizeProject(p)
}
