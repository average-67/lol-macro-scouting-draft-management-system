const LEAGUES =
  /^(lec|lck|lpl|lcs|lcp|cblol|ljl|vcs|pcs|lla|msi|ewc|ccs|lco|tcl|lcl|na|emea|ldl|gcs)$/

/** An event slug in words: "lec-spring-2026" is "LEC Spring 2026". */
const eventLabel = (slug: string) =>
  slug
    .split('-')
    .map((w) => (LEAGUES.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')

/** A window value from /filters in words: "Patches 16.11–16.17", "Season 2026", an event's name. */
export function windowLabel(value: string) {
  if (value === 'all') return 'All games'
  if (/^\d{4}$/.test(value)) return `Season ${value}`
  const combined = value.match(/^(?:(\d{4})|(.+))~patches-(.+)-(.+)$/)
  if (combined) {
    const [, season, event, start, end] = combined
    const prefix = season ? `Season ${season}` : eventLabel(event)
    const label = start === end ? `Patch ${start}` : `Patches ${start}–${end}`
    return `${prefix}, ${label}`
  }
  const last = value.match(/^last-(\d+)$/)
  if (last) return `Last ${last[1]} games`
  const patches = value.match(/^patches-(.+)-(.+)$/)
  if (patches)
    return patches[1] === patches[2] ? `Patch ${patches[1]}` : `Patches ${patches[1]}–${patches[2]}`
  return value && eventLabel(value)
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
