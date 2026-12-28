import type { ReactNode } from 'react'
import type { LevelClock } from '@/api/generated'
import { GREY_UNDER, xOfN } from '@/lib/stats/shapes'
import { tip } from '@/lib/stats/tip'
import { clock, clockGap } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { Holds } from './holds'

const LEVELS = [
  { level: 6, kind: 'level_6' },
  { level: 11, kind: 'level_11' },
  { level: 16, kind: 'level_16' },
] as const

const EDGE = 0.08

/** Place on the track, 50 = the league's clock, 0 and 100 = 8% earlier and later or more. */
export const levelPos = (seconds: number, league: number) =>
  50 + 50 * Math.max(-1, Math.min(1, (seconds - league) / league / EDGE))

function Cell({ level, at, who }: { level: number; at?: LevelClock; who: string }) {
  const small = !at || at.games.count < GREY_UNDER
  const both = at?.clock_s != null && at.league_clock_s != null
  const pos = both ? levelPos(at.clock_s!, at.league_clock_s!) : 50
  return (
    <div
      data-tip={
        at &&
        tip(
          `${who}, level ${level}: ${clock(at.clock_s)}`,
          both && `${clockGap(at.clock_s, at.league_clock_s)}, league ${clock(at.league_clock_s)}`,
          xOfN(at.games),
          small && 'Few games: no verdict',
        )
      }
      className={cn('row-live -m-1 min-w-0 rounded-sm p-1', small && 'text-muted-foreground')}
    >
      <span className="sr-only">Level {level}: </span>
      <span aria-hidden className="relative mx-1.5 my-2 block h-0.5 rounded-full bg-track">
        {at?.league_clock_s != null && (
          <span className="absolute -inset-y-1 left-1/2 w-0.5 -translate-x-1/2 bg-foreground" />
        )}
        {both && (
          <>
            <span
              className={cn('absolute inset-y-0', small ? 'bg-faint' : 'bg-primary')}
              style={{ left: `${Math.min(50, pos)}%`, width: `${Math.abs(pos - 50)}%` }}
            />
            <span
              className={cn(
                'absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full',
                small ? 'bg-faint' : 'bg-primary',
              )}
              style={{ left: `${pos}%` }}
            />
          </>
        )}
      </span>
      <div className="font-medium tabular-nums">{clock(at?.clock_s)}</div>
      {!small && <div>{clockGap(at.clock_s, at.league_clock_s)}</div>}
      <div className="text-caption text-muted-foreground tabular-nums">
        <span className="sr-only">League {clock(at?.league_clock_s)}, </span>
        {at && xOfN(at.games)}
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
      <ul aria-label={label} className="grid gap-3">
        {rows.map((r) => (
          <li key={r.key} className={grid}>
            {r.name && <div className="@max-md:col-span-full">{r.name}</div>}
            {LEVELS.map(({ level }) => (
              <Cell
                key={level}
                who={r.key}
                level={level}
                at={r.levels.find((l) => l.level === level)}
              />
            ))}
          </li>
        ))}
      </ul>
    </div>
  )
}
