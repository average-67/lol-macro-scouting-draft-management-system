import type { Filters } from '@/api/generated'

const slugOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')

/** A window value from /filters in words: "Patches 16.11–16.17", "Season 2026", an event's own name. */
export function windowLabel(value: string, filters?: Filters) {
  if (value === 'all') return 'All games'
  if (/^\d{4}$/.test(value)) return `Season ${value}`
  const patches = value.match(/^patches-(.+)-(.+)$/)
  if (patches) return patches[1] === patches[2] ? `Patch ${patches[1]}` : `Patches ${patches[1]}–${patches[2]}`
  return filters?.events.find((e) => slugOf(e.value) === value)?.value ?? value
}
