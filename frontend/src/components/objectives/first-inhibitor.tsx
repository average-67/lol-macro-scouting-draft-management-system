import type { FirstInhibitor as Inhibitor, Share } from '@/api/generated'
import { withLeague } from '@/components/shared/league'
import { Note } from '@/components/shared/layout'
import { Legend } from '@/components/shared/legend'
import { Stat, Stats } from '@/components/shared/stat'
import { GREY_UNDER } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { capitalise, clock, clockLine, EVENT } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const BARS = [
  { name: 'They take it', look: 'bg-bar' },
  { name: 'They lose it', look: 'bg-chart-2' },
]

type FactProps = {
  name: string
  fill: string
  share: Share
  seconds: number | null
  league: number | null
}

function Fact({ name, fill, share, seconds, league }: FactProps) {
  const small = share.count < GREY_UNDER
  return (
    <Stat
      label={name}
      share={share}
      fill={fill}
      note={
        seconds !== null && (
          <>
            At <span className="font-label font-bold text-foreground">{clock(seconds)}</span>{' '}
            {league !== null && withLeague(`league ${clock(league)}`)}
          </>
        )
      }
      tip={tip(
        name,
        gamesLine(share),
        seconds !== null && `Usually at ${clock(seconds)}`,
        small
          ? league !== null && `The league: ${clock(league)}`
          : clockLine(seconds, league, EVENT),
      )}
    />
  )
}

export function FirstInhibitor({ first }: { first: Inhibitor }) {
  const { took, lost, lanes } = first
  if (took.total === 0) return <Note>No inhibitor fell in this window.</Note>
  const [take, lose] = BARS
  const most = Math.max(1, ...lanes.flatMap((l) => [l.took.count, l.lost.count]))
  return (
    <div className="grid grid-rows-[auto_1fr] gap-5 only:h-full">
      <Stats label="First inhibitor">
        <Fact
          name={take!.name}
          fill={take!.look}
          share={took}
          seconds={first.clock_s}
          league={first.league_clock_s}
        />
        <Fact
          name={lose!.name}
          fill={lose!.look}
          share={lost}
          seconds={first.lost_clock_s}
          league={first.league_clock_s}
        />
      </Stats>
      <div className="flex flex-col">
        <Legend items={BARS}>
          <span className="ml-auto">Number of games</span>
        </Legend>
        <ul aria-label="First inhibitor by lane" className="grid grow auto-rows-fr gap-2">
          {lanes.map((l) => (
            <li
              key={l.lane}
              data-tip={tip(
                `${capitalise(l.lane)} lane`,
                `They take it here: ${gamesLine(l.took)}`,
                `They lose it here: ${gamesLine(l.lost)}`,
              )}
              tabIndex={0}
              className="grid grid-cols-[3rem_minmax(0,1fr)] items-center gap-x-3 rounded-md bg-raised p-3 focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className="font-label text-body font-bold">{capitalise(l.lane)}</span>
              <span className="grid gap-1.5">
                {[l.took.count, l.lost.count].map((games, i) => (
                  <span key={BARS[i]!.name} className="flex items-center gap-3">
                    <span className="h-bar grow overflow-hidden rounded-full bg-track">
                      <span
                        aria-hidden
                        className={cn('bar-fill block h-full rounded-full', BARS[i]!.look)}
                        style={{ width: `${(100 * games) / most}%` }}
                      />
                    </span>
                    <span className="w-6 text-right font-label text-label font-bold tabular-nums">
                      <span className="sr-only">{BARS[i]!.name}: </span>
                      {games}
                    </span>
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
