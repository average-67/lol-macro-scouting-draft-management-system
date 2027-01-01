import type { HistorySeries } from '@/api/generated'

type Counted = { value: string; count: number }[]

const mostFirst = (names: string[]): Counted => {
  const found = new Map<string, number>()
  names.forEach((name) => found.set(name, (found.get(name) ?? 0) + 1))
  return [...found]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
}

export type HistoryOptions = { opponents: Counted; champions: Counted }

export const historyOptions = (matches: HistorySeries[]): HistoryOptions => ({
  opponents: mostFirst(matches.map((s) => s.opponent)),
  champions: mostFirst(matches.flatMap((s) => s.games.flatMap((g) => g.picks))),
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
