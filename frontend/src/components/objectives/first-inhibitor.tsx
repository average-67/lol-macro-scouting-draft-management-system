import type { FirstInhibitor as Inhibitor, Share } from '@/api/generated'
import { withLeague } from '@/components/shared/pictures/league'
import { Note } from '@/components/shared/layout/block'
import { Legend } from '@/components/shared/charts/legend'
import { Stat, Stats } from '@/components/shared/cards/stat'
import { tipOn } from '@/lib/app/tips/tips'
import { shareRow } from '@/lib/stats/tip-cards'
import { capitalise, clock } from '@/lib/text/format'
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
              {...tipOn({
                title: `${capitalise(l.lane)} lane`,
                rows: [
                  shareRow(BARS[0]!.name, l.took, { look: BARS[0]!.look }),
                  shareRow(BARS[1]!.name, l.lost, { look: BARS[1]!.look }),
                ],
              })}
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
