import { parseSave, type Save } from './books'
import { parsePurse, type Purse } from './purse'

const KEY = 'paisa-nagar'
const BACKED_UP = 'paisa-nagar-backed-up'
const PURSE = 'paisa-nagar-purse'
const BEST = 'paisa-nagar-best-night'

export type Loaded = { save: Save | null; problem?: string }

export function load(box: Storage = localStorage): Loaded {
  const raw = box.getItem(KEY)
  if (!raw) return { save: null }
  try {
    return { save: parseSave(JSON.parse(raw)) }
  } catch {
    // Never overwrite something we could not read.
    box.setItem(`${KEY}-unreadable`, raw)
    return { save: null, problem: 'Your saved town could not be read. An untouched copy is still in this browser. If you have a backup file, restore it.' }
  }
}
export const store = (s: Save, box: Storage = localStorage) => box.setItem(KEY, JSON.stringify(s))
export function erase(box: Storage = localStorage) {
  for (const k of [KEY, BACKED_UP, BEST, PURSE, `${KEY}-unreadable`]) box.removeItem(k)
}
export const isOurs = (key: string | null) => key === KEY || key === null

/** A backup carries the laddoo purse too, beside the books rather than in them. */
export const toBackup = (s: Save, purse?: Purse) => JSON.stringify(purse ? { ...s, purse } : s, null, 2)
/** The purse inside a backup, or null for backups from before the shop. */
export function purseIn(text: string): Purse | null {
  const raw = JSON.parse(text) as { purse?: unknown }
  return raw.purse === undefined ? null : parsePurse(raw.purse)
}
export function fromBackup(text: string): Save {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw new Error('That file is not a Paisa Nagar backup.') }
  return parseSave(raw)
}
export const lastBackup = (box: Storage = localStorage) => box.getItem(BACKED_UP)
/** True once there is real history to lose and no backup from the last 30 days. */
export function backupDue(s: Save, last: string | null, now = new Date()) {
  if (!s.history.length) return false
  const then = last ? Date.parse(`${last}T00:00`) : NaN
  return !(now.getTime() - then < 30 * 864e5)
}
/** Only a reminder date, so a browser that refuses to store it must not stop the game. */
export function markBackup(day: string, box: Storage = localStorage) {
  try { box.setItem(BACKED_UP, day) } catch { /* the reminder simply stays */ }
}

export function loadPurse(box: Storage = localStorage): Purse {
  try { return parsePurse(JSON.parse(box.getItem(PURSE) ?? 'null')) } catch { return parsePurse(null) }
}
export function storePurse(p: Purse, box: Storage = localStorage) {
  try { box.setItem(PURSE, JSON.stringify(p)) } catch { /* the laddoos last until the page closes */ }
}

/** The most laddoos won in one night. Only a game score, so it is not part of the save or its backups. */
export const bestNight = (box: Storage = localStorage) => { const n = Number(box.getItem(BEST)); return Number.isFinite(n) && n > 0 ? n : 0 }
export function keepBestNight(n: number, box: Storage = localStorage) {
  try { box.setItem(BEST, String(n)) } catch { /* bragging rights lost */ }
}
