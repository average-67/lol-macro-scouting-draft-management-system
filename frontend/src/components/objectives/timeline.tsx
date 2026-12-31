import type { Turret } from '@/api/generated'
import { Note, Seg } from '@/components/shared/layout/block'
import { Against } from '@/components/shared/layout/row'
import { TimeDots } from '@/components/shared/charts/time-dots'
import { isSmall } from '@/lib/stats/shapes'
import { shareCard } from '@/lib/stats/tip-cards'
import { capitalise, clock } from '@/lib/text/format'
import { usePick } from '@/hooks/address/use-pick'
import { TURRET } from './objective-data'

const VIEWS = [
  ['take', 'They take'],
  ['lose', 'They lose'],
] as const
type View = (typeof VIEWS)[number][0]

const LOOKS: Record<View, string> = { take: 'bg-bar', lose: 'bg-chart-2' }

function row(t: Turret, view: View) {
  const name = TURRET(t.turret)
  const [lane, place] = name.replace(' turret', '').split(' lane, ')
  const [seconds, games] = view === 'take' ? [t.clock_s, t.took] : [t.lost_clock_s, t.lost]
  const few = isSmall(games)
  return {
    key: t.turret,
    group: lane,
    label: capitalise(place),
    value: (
      <Against
        text={clock(seconds)}
        league={t.league_clock_s === null ? undefined : clock(t.league_clock_s)}
        few={few}
      />
    ),
    dots: [
      { key: 'league', seconds: t.league_clock_s },
      { key: 'team', seconds },
    ],
    few,
    tip: shareCard(name, games, {
      sub: view === 'take' ? 'Games they took it' : 'Games they lost it',
      league: view === 'take' ? t.league : undefined,
      look: LOOKS[view],
    }),
  }
}

export function Timeline({ turrets }: { turrets: Turret[] }) {
  const { pick, setPick } = usePick('show')
  const view: View = pick === 'lose' ? 'lose' : 'take'
  if (turrets.every((t) => t.clock_s === null && t.lost_clock_s === null))
    return <Note>Too few games to place turrets in time.</Note>
  return (
    <div className="flex h-full flex-col [--label:6rem] [&>.fill]:grid [&>.fill]:grow [&>.fill>ul]:grid-rows-[1fr_1fr_1fr_auto] [&>.fill>ul]:gap-2">
      <div className="mb-4">
        <Seg
          label="Turrets"
          value={view}
          options={VIEWS}
          onChange={(v) => void setPick(v === 'take' ? undefined : v)}
        />
      </div>
      <TimeDots
        label="Median time each turret falls"
        format={clock}
        titled
        marks={[
          { key: 'team', name: VIEWS.find(([v]) => v === view)![1], look: LOOKS[view] },
          { key: 'league', name: 'League', look: 'bg-muted-foreground' },
        ]}
        rows={turrets.map((t) => row(t, view))}
      />
    </div>
  )
}
