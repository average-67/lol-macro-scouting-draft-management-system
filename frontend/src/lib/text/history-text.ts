import type { HistorySeries } from '@/api/generated'

type HistoryOptions = { opponents: string[]; champions: string[] }

const sorted = (set: Set<string>) => [...set].sort((a, b) => a.localeCompare(b))

export const historyOptions = (matches: HistorySeries[]): HistoryOptions => ({
  opponents: sorted(new Set(matches.map((s) => s.opponent))),
  champions: sorted(new Set(matches.flatMap((s) => s.games.flatMap((g) => g.picks)))),
})

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const shortDate = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number)
  return `${day} ${MONTHS[month - 1]} ${year}`
}

export const byEvent = (rows: HistorySeries[]) => {
  const groups = new Map<string, HistorySeries[]>()
  for (const s of rows) groups.set(s.event, [...(groups.get(s.event) ?? []), s])
  return [...groups]
}
