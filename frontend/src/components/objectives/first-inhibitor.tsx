import type { FirstInhibitor as Inhibitor, Share } from '@/api/generated'
import { at, PLATE, RiftMap, type Tones } from '@/components/map/rift-marks'
import { Glyph } from '@/components/shared/glyph'
import { type Landmark, type RiftSide, STRUCTURES } from '@/lib/map/rift'
import { Share as ShareText } from '@/components/shared/share'
import { GREY_UNDER, isSmall, live, percentText, xOfN } from '@/lib/stats/shapes'
import { shareTip, tip } from '@/lib/stats/tip'
import { capitalise, clock, clockGap } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const OURS: Tones = { blue: 'text-negative', red: 'text-chart-1' }
const inhibitor = (m: Landmark) => m.kind === 'inhibitor'
const PLACE = {
  above: 'bottom-full mb-0.5 -left-1',
  below: 'top-full mt-0.5 -right-1',
  left: 'right-full mr-0.5 top-1/2 -translate-y-1/2',
  right: 'left-full ml-0.5 top-1/2 -translate-y-1/2',
}
const LABEL_AT: Record<RiftSide, Record<string, keyof typeof PLACE>> = {
  blue: { top: 'above', mid: 'right', bot: 'right' },
  red: { top: 'left', mid: 'left', bot: 'below' },
}

function Mark({ m, share }: { m: Landmark; share: Share }) {
  const [side, lane] = [m.side!, m.id!]
  const small = isSmall(share)
  const label = `They ${side === 'red' ? 'take' : 'lose'} the ${lane} inhibitor first`
  return (
    <li
      data-tip={shareTip(label, share)}
      className={cn(
        'absolute -translate-x-1/2 -translate-y-1/2',
        small ? 'text-muted-foreground' : OURS[side],
      )}
      style={at(m)}
    >
      <Glyph name="inhibitor" className="size-5 drop-shadow-[0_0_1px_var(--background)]" />
      <span
        className={cn(PLATE, 'absolute text-foreground tabular-nums', PLACE[LABEL_AT[side][lane]])}
      >
        <span className="sr-only">{label}: </span>
        {capitalise(lane)} {small ? `${share.count} of ${share.total}` : percentText(share)}
      </span>
    </li>
  )
}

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
    <div className="grid items-center gap-x-6 gap-y-4 min-[480px]:grid-cols-[minmax(0,1fr)_auto]">
      <RiftMap tones={OURS} skip={inhibitor}>
        <ul aria-label="First inhibitor by lane">
          {STRUCTURES.filter(inhibitor).map((m) => {
            const l = lanes.find((x) => x.lane === m.id)
            const share = m.side === 'red' ? l?.took : l?.lost
            return share && live(share) && <Mark key={`${m.side}${m.id}`} m={m} share={share} />
          })}
        </ul>
      </RiftMap>
      <div className="grid gap-4">
        <dl className="contents">
          <Fact
            name="They take it"
            tone="bg-chart-1"
            share={took}
            seconds={first.clock_s}
            league={first.league_clock_s}
          />
          <Fact
            name="They lose it"
            tone="bg-negative"
            share={lost}
            seconds={first.lost_clock_s}
            league={first.league_clock_s}
          />
        </dl>
        <p className="text-caption text-muted-foreground">
          League {clock(first.league_clock_s)}, either team
        </p>
      </div>
    </div>
  )
}
