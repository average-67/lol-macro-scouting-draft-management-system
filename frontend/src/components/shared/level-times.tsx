import type { ReactNode } from 'react'
import type { LevelClock } from '@/api/generated'
import { GREY_UNDER } from '@/lib/stats/shapes'
import { tipOn } from '@/lib/app/tips'
import type { TipCard } from '@/lib/stats/tip'
import { clockRow } from '@/lib/stats/tip-rows'
import { clock, clockGap, sampleText } from '@/lib/text/format'
import { withLeague } from '@/components/shared/league'
import { cn } from '@/lib/utils'
import { GapBar } from './gap-list'
import { Holds } from './holds'

const LEVELS = [
  { level: 6, kind: 'level_6' },
  { level: 11, kind: 'level_11' },
  { level: 16, kind: 'level_16' },
] as const

const EDGE = 0.08

/** Place on the track, 50 = the league's clock, 0 and 100 = 8% faster and slower or more. */
export const levelPos = (seconds: number, league: number) =>
  50 + 50 * Math.max(-1, Math.min(1, (seconds - league) / league / EDGE))

function SignedGap({ gap }: { gap?: string }) {
  const [time, word] = gap?.split(' ') ?? []
  if (word !== 'faster' && word !== 'slower') return gap
  return (
    <>
      <span aria-hidden>{word === 'faster' ? '-' : '+'}</span>
      {time}
      <span className="sr-only"> {word}</span>
    </>
  )
}

function cellCard(who: string, at: LevelClock, levels: LevelClock[]): TipCard {
  return {
    title: `${who}, level ${at.level}`,
    value: clock(at.clock_s),
    count: sampleText(at.games),
    few: at.games.count < GREY_UNDER,
    rows: levels
      .filter((l) => l.level !== at.level)
      .map((l) => clockRow(`Level ${l.level}`, l.clock_s, l.league_clock_s)),
  }
}

type CellProps = { level: number; levels: LevelClock[]; who: string }

function Cell({ level, levels, who }: CellProps) {
  const at = levels.find((l) => l.level === level)
  const card = at && cellCard(who, at, levels)
  const small = !at || at.games.count < GREY_UNDER
  const both = at?.clock_s != null && at.league_clock_s != null
  const pos = both ? levelPos(at.clock_s!, at.league_clock_s!) : 50
  return (
    <div
      {...tipOn(card)}
      tabIndex={at ? 0 : undefined}
      className={cn(
        '-m-1 min-w-0 rounded-sm p-1 focus-visible:outline-2 focus-visible:outline-ring',
        small && 'text-muted-foreground',
      )}
    >
      <span className="sr-only">Level {level}: </span>
      <span className="mb-1.5 block py-1">
        {at?.league_clock_s == null ? (
          <span className="block h-bar" />
        ) : (
          <GapBar width={Math.abs(pos - 50)} more={pos > 50} small={small} />
        )}
      </span>
      <div className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
        <span className="font-medium">{clock(at?.clock_s)}</span>
        <span className="text-caption text-muted-foreground [&_svg]:size-3.25">
          {withLeague(`league ${clock(at?.league_clock_s)}`)}
        </span>
        {!small && (
          <span className="ml-2">
            <SignedGap gap={clockGap(at.clock_s, at.league_clock_s)} />
          </span>
        )}
        {at && (
          <span className={cn('text-caption text-muted-foreground', !small && 'count')}>
            {sampleText(at.games)}
          </span>
        )}
      </div>
    </div>
  )
}

export type LevelRow = { key: string; name?: ReactNode; levels: LevelClock[] }

export function LevelTimes({ rows, label }: { rows: LevelRow[]; label: string }) {
  const grid = cn(
    'grid grid-cols-3 gap-x-4 gap-y-1',
    rows.some((r) => r.name) && '@md:grid-cols-[5.5rem_repeat(3,minmax(0,1fr))]',
  )
  return (
    <div className="grid gap-3">
      <div className={grid}>
        {LEVELS.map(({ level, kind }, i) => (
          <div
            key={level}
            className={cn(
              'flex flex-wrap items-baseline gap-x-2',
              i === 0 && rows.some((r) => r.name) && '@md:col-start-2',
            )}
          >
            <span className="font-medium">Level {level}</span>
            <Holds kind={kind} />
          </div>
        ))}
      </div>
      <ul aria-label={label} className="grid gap-7">
        {rows.map((r) => (
          <li key={r.key} className={grid}>
            {r.name && <div className="@max-md:col-span-full">{r.name}</div>}
            {LEVELS.map(({ level }) => (
              <Cell key={level} who={r.key} level={level} levels={r.levels} />
            ))}
          </li>
        ))}
      </ul>
    </div>
  )
}
