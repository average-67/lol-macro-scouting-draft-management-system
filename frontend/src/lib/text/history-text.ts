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
