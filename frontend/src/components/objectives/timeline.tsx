import type { Share, Turret } from '@/api/generated'
import { Note } from '@/components/shared/layout'
import { LEAGUE_DOT } from '@/components/shared/legend'
import { TimeDots } from '@/components/shared/time-dots'
import { fraction, isSmall } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { clock, clockLine } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import { TURRET } from './objective-data'

const MARKS = [
  { key: 'take', name: 'Enemy turret they take', look: 'bg-chart-1' },
  { key: 'league', name: 'League', look: LEAGUE_DOT },
  { key: 'lose', name: 'Own turret they lose', look: 'bg-chart-2' },
]

const dot = (key: string, what: string, sec: number | null, r: Share) => ({
  key,
  seconds: r.total > 0 ? sec : null,
  tip: tip(`${what} at ${clock(sec)}`, gamesLine(r)),
})

type ClockProps = { what: string; seconds: number | null; games: Share }

const Clock = ({ what, seconds, games }: ClockProps) => (
  <span className={cn('block whitespace-nowrap', isSmall(games) && 'text-muted-foreground')}>
    {what} <span className="font-medium">{clock(seconds)}</span>{' '}
    <span className="xn">{fraction(games)}</span>
  </span>
)

function row(t: Turret) {
  const name = TURRET(t.turret)
  const dots = [
    dot('league', `${name}: league`, t.league_clock_s, t.league),
    dot('lose', `${name}: they lose theirs`, t.lost_clock_s, t.lost),
    dot('take', `${name}: they take it`, t.clock_s, t.took),
  ]
  const few = isSmall(t.took)
  return {
    key: t.turret,
    label: name.replace(' turret', '').replace(' lane, ', ' '),
    value: (
      <>
        <Clock what="take" seconds={t.clock_s} games={t.took} />
        <Clock what="lose" seconds={t.lost_clock_s} games={t.lost} />
        {t.league_clock_s !== null && (
          <span className="xn block">league {clock(t.league_clock_s)}</span>
        )}
      </>
    ),
    dots,
    few,
    tip: tip(
      name,
      t.clock_s !== null && `They take it at ${clock(t.clock_s)}: ${gamesLine(t.took)}`,
      clockLine(t.clock_s, t.league_clock_s),
      t.lost_clock_s !== null &&
        `They lose theirs at ${clock(t.lost_clock_s)}: ${gamesLine(t.lost)}`,
    ),
  }
}

export function Timeline({ turrets }: { turrets: Turret[] }) {
  const rows = turrets.map(row)
  if (rows.every((r) => r.dots.every((d) => d.seconds === null)))
    return <Note>Too few games to place turrets in time.</Note>
  return (
    <div className="[--label:6rem]">
      <TimeDots
        label="Median time each turret falls"
        format={clock}
        few="games"
        marks={MARKS}
        rows={rows}
      />
    </div>
  )
}
