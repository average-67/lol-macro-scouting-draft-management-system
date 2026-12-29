import type { FirstInhibitor as Inhibitor, Share } from '@/api/generated'
import { Mirror } from '@/components/shared/plots'
import { Note } from '@/components/shared/layout'
import { Stat, Stats } from '@/components/shared/stat'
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
  const gap = !small && clockGap(seconds, league)
  return (
    <Stat
      label={name}
      value={<span className={cn(small && 'text-muted-foreground')}>{clock(seconds)}</span>}
      art={
        <span
          aria-hidden
          className={cn('size-mark shrink-0 rounded-full', tone, small && 'opacity-few')}
        />
      }
      note={
        <>
          {gap && <span className="block">{gap}</span>}
          <ShareText share={share} unit="games" percent className="block" />
        </>
      }
      tip={tip(
        `${name} in ${xOfN(share)}`,
        seconds !== null &&
          `Usually at ${clock(seconds)}${small || league === null ? '' : `, ${clockGap(seconds, league)}`}`,
        league !== null && `League ${clock(league)}, either team`,
      )}
    />
  )
}

export function FirstInhibitor({ first }: { first: Inhibitor }) {
  const { took, lost, lanes } = first
  if (took.total === 0) return <Note>No inhibitor fell in this window.</Note>
  return (
    <div className="grid content-between gap-5 only:h-full">
      <Stats label="First inhibitor">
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
      </Stats>
      <Mirror
        label="First inhibitor by lane"
        unit="games"
        names={['They lose it here', 'They take it here']}
        looks={['bg-chart-2', 'bg-chart-1']}
        rows={lanes.map((l) => ({
          key: l.lane,
          label: capitalise(l.lane),
          left: l.lost,
          right: l.took,
        }))}
      />
      <p className="text-caption text-muted-foreground">
        League {clock(first.league_clock_s)}, either team
      </p>
    </div>
  )
}
