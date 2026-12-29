import type { FirstInhibitor as Inhibitor, Share } from '@/api/generated'
import { PairBars } from '@/components/shared/bars'

import { type Landmark, type RiftSide, STRUCTURES } from '@/lib/map/rift'

import { Share as ShareText } from '@/components/shared/share'
import { GREY_UNDER, xOfN } from '@/lib/stats/shapes'
import { tip } from '@/lib/stats/tip'
import { capitalise, clock, clockGap } from '@/lib/text/format'
import { cn } from '@/lib/utils'

type FactProps = {
  name: string
  tone: string
  share: Share
  seconds: number | null
  league: number | null
}

function Fact({ name, tone, share, seconds, league }: FactProps) {
  const small = share.count < GREY_UNDER
  return (
    <div
      data-tip={tip(
        `${name} in ${xOfN(share)}`,
        seconds !== null &&
          `Usually at ${clock(seconds)}${small || league === null ? '' : `, ${clockGap(seconds, league)}`}`,
        league !== null && `League ${clock(league)}, either team`,
      )}
      className={cn('row-live -m-1.5 rounded-sm p-1.5', small && 'text-muted-foreground')}
    >
      <dt className="flex items-center gap-1.5 text-label text-muted-foreground">
        <span aria-hidden className={cn('size-2.5 rounded-full', tone, small && 'opacity-40')} />
        {name}
      </dt>
      <dd>
        <span className="text-kpi leading-tight font-semibold tabular-nums">{clock(seconds)}</span>{' '}
        {!small && clockGap(seconds, league)}
        <ShareText share={share} unit="games" percent className="block" />
      </dd>
    </div>
  )
}

export function FirstInhibitor({ first }: { first: Inhibitor }) {
  const { took, lost, lanes } = first
  if (took.total === 0)
    return <p className="text-muted-foreground">No inhibitor fell in this window.</p>
  return (
    <div className="grid gap-5">
      <dl className="grid grid-cols-2 gap-4">
        <Fact
          name="They take it"
          tone="bg-chart-1"
          share={took}
          seconds={first.clock_s}
          league={first.league_clock_s}
        />
        <Fact
          name="They lose it"
          tone="bg-chart-2"
          share={lost}
          seconds={first.lost_clock_s}
          league={first.league_clock_s}
        />
      </dl>
      <PairBars
        legend={false}
        unit="games"
        names={['They take it here', 'They lose it here']}
        items={lanes.map((l) => ({
          key: l.lane,
          label: capitalise(l.lane),
          a: l.took,
          b: l.lost,
        }))}
      />
      <p className="text-caption text-muted-foreground">
        League {clock(first.league_clock_s)}, either team
      </p>
    </div>
  )
}
