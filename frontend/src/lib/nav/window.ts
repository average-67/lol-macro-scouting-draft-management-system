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
  const combined = value.match(/^(?:(\d{4})|(.+))~patches-(.+)-(.+)$/)
  if (combined) {
    const [, season, event, start, end] = combined
    const prefix = season
      ? `Season ${season}`
      : (filters?.events.find((e) => slugOf(e.value) === event)?.value ?? event)
    const label = start === end ? `Patch ${start}` : `Patches ${start}–${end}`
    return `${prefix}, ${label}`
  }
  const last = value.match(/^last-(\d+)$/)
  if (last) return `Last ${last[1]} games`
  const patches = value.match(/^patches-(.+)-(.+)$/)
  if (patches)
    return patches[1] === patches[2] ? `Patch ${patches[1]}` : `Patches ${patches[1]}–${patches[2]}`
  return filters?.events.find((e) => slugOf(e.value) === value)?.value ?? value
}

export function splitWindow(value: string): { scope: string; from?: string; to?: string } {
  const [head, tail] = value.includes('~')
    ? value.split('~')
    : value.startsWith('patches-')
      ? ['all', value]
      : [value, undefined]
  const m = tail?.match(/^patches-(.+)-(.+)$/)
  return { scope: head, from: m?.[1], to: m?.[2] }
}
export const rangeKey = (scope: string, from: string, to: string) =>
  `${scope === 'all' ? '' : `${scope}~`}patches-${from}-${to}`
