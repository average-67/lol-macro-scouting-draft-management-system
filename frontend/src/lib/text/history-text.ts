import type { HistorySeries } from '@/api/generated'

export type HistoryOptions = { opponents: string[]; champions: string[] }

const sorted = (set: Set<string>) => [...set].sort((a, b) => a.localeCompare(b))

export const historyOptions = (matches: HistorySeries[]): HistoryOptions => ({
  opponents: sorted(new Set(matches.map((s) => s.opponent))),
  champions: sorted(new Set(matches.flatMap((s) => s.games.flatMap((g) => g.picks)))),
})

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const partsOf = (iso: string) => iso.split('-').map(Number)

export const shortDate = (iso: string) => {
  const [year, month, day] = partsOf(iso)
  return `${day}/${month}/${year}`
}

export const dateTip = (iso: string) => {
  const [year, month, day] = partsOf(iso)
  return `${day} ${MONTHS[month - 1]} ${year}`
}
