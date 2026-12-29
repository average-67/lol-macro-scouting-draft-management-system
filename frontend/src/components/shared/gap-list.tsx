import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { LeagueLine, LineName } from './bars'

export type GapItem = {
  key: string
  label: ReactNode
  icon?: ReactNode
  value: number
  /** null: nothing to compare with, so no line and no bar. */
  league: number | null
  /** The value in words, the league's beside it, and the games under both. */
  text: string
  leagueText?: string
  games: string
  tip: string
  small?: boolean
}

const LEAST = 0.1 // half a track is at least 10% of the league, so a tiny gap never looks big

/** Half-track widths in %, one scale for the list: gaps in % of the league, or as they are when the league is 0. */
export function gapWidths(items: Pick<GapItem, 'value' | 'league'>[], least = LEAST) {
  const part = items.every((x) => x.league !== 0)
  const gaps = items.map(({ value, league }) =>
    league === null ? 0 : Math.abs(value - league) / (part ? Math.abs(league) : 1),
  )
  const full = Math.max(least, ...gaps)
  return gaps.map((g) => (50 * g) / full)
}

type GapListProps = {
  items: GapItem[]
  /** What the line in the middle is. */
  name?: string
  /** The smallest gap that may fill half the track, in the measure's own unit when the league is 0. */
  least?: number
  label?: string
}

/** Measures that are not a share of games: the line in the middle is the league, the bar goes right for more and left for less. */
export function GapList({ items, name = 'league', least, label }: GapListProps) {
  const widths = gapWidths(items, least)
  const named = items.findIndex((it) => it.league !== null)
  return (
    <ul
      aria-label={label}
      className="grid content-start gap-1 pt-3 only:h-full only:content-between"
    >
      {items.map((it, i) => {
        const more = it.league !== null && it.value >= it.league
        return (
          <li
            key={it.key}
            data-tip={it.tip}
            className={cn(
              'row-live grid grid-cols-[minmax(0,10rem)_1fr_8.5rem] items-center gap-3 rounded-sm px-1.5 py-1 @max-md:grid-cols-[1fr_7.75rem] @max-md:gap-x-2 @max-md:gap-y-0.5 @max-md:*:first:col-span-2',
              i === named && '@max-md:gap-y-3.5',
              it.small && 'text-muted-foreground',
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              {it.icon}
              <span className="min-w-0">{it.label}</span>
            </span>
            <span aria-hidden className="relative h-2 rounded-full bg-track">
              <span
                className={cn(
                  'bar-fill absolute inset-y-0',
                  more ? 'rounded-r-full' : 'rounded-l-full',
                  it.small ? 'bg-faint' : 'bg-bar',
                )}
                style={{ width: `${widths[i]}%`, [more ? 'left' : 'right']: '50%' }}
              />
              <LeagueLine at={50}>{i === 0 && <LineName at={50}>{name}</LineName>}</LeagueLine>
            </span>
            <span className="text-right">
              <span className="font-medium">{it.text}</span>
              {it.leagueText && <span className="xn"> league {it.leagueText}</span>}
              <span className="block text-caption text-muted-foreground">{it.games}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
