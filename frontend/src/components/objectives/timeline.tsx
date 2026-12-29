import type { Share, Turret } from '@/api/generated'
import { Note } from '@/components/shared/layout'
import { LEAGUE_DOT } from '@/components/shared/legend'
import { Against } from '@/components/shared/row'
import { TimeDots } from '@/components/shared/time-dots'
import { isSmall, xOfN } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { clock, clockGap } from '@/lib/text/format'
import { TURRET } from './objective-data'

const MARKS = [
  { key: 'take', name: 'Enemy turret they take', look: 'bg-rift-red' },
  { key: 'league', name: 'League', look: LEAGUE_DOT },
  { key: 'lose', name: 'Own turret they lose', look: 'bg-rift-blue' },
]

const dot = (key: string, what: string, sec: number | null, r: Share) => ({
  key,
  seconds: r.total > 0 ? sec : null,
  tip: tip(`${what} at ${clock(sec)}`, gamesLine(r)),
})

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
      <Against
        text={<span className="font-medium">{clock(t.clock_s)}</span>}
        league={t.league_clock_s === null ? undefined : clock(t.league_clock_s)}
        sample={xOfN(t.took)}
        few={few}
      />
    ),
    dots,
    few,
    tip: tip(
      name,
      t.clock_s !== null && `They take it at ${clock(t.clock_s)}: ${gamesLine(t.took)}`,
      t.clock_s !== null &&
        t.league_clock_s !== null &&
        `${clockGap(t.clock_s, t.league_clock_s)}, league ${clock(t.league_clock_s)}`,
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
