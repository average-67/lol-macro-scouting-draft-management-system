import { useSyncExternalStore } from 'react'

export const NOT_IN_DATA = 'none'
const MINE = 'my-team'
const OLD = 'draftbook-own-team'
let kept: string | undefined
const listeners = new Set<() => void>()
const readMine = () => {
  try {
    return localStorage.getItem(MINE) || undefined
  } catch {
    return kept
  }
}

try {
  const old = localStorage.getItem(OLD)
  if (old) {
    if (!localStorage.getItem(MINE)) localStorage.setItem(MINE, old)
    localStorage.removeItem(OLD)
  }
} catch {}

export function rememberMyTeam(slug: string) {
  kept = slug || undefined
  try {
    if (slug) localStorage.setItem(MINE, slug)
    else localStorage.removeItem(MINE)
  } catch {}
  listeners.forEach((l) => l())
}

export function useMyTeam() {
  return useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    readMine,
    () => undefined,
  )
}
