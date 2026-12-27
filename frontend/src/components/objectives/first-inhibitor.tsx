import type { FirstInhibitor as Inhibitor, Share } from '@/api/generated'
import { MAP_IMAGE } from '@/components/shared/champion-icon'
import { Share as ShareText } from '@/components/shared/share'
import { GREY_UNDER, isSmall, xOfN } from '@/lib/stats/shapes'
import { shareTip, tip } from '@/lib/stats/tip'
import { clock, clockGap } from '@/lib/text/format'
import { cn } from '@/lib/utils'

type Point = [number, number]
type Spot = { dot: Point; text: Point }

const OWN: Record<string, Spot> = {
  top: { dot: [8.5, 74], text: [16, 58] },
  mid: { dot: [22, 78], text: [38, 66] },
  bot: { dot: [28, 91.5], text: [50, 88.5] },
}
const across = ([u, v]: Point): Point => [v, u]
const enemy = (s: Spot): Spot => ({ dot: across(s.dot), text: across(s.text) })

const place = ([u, v]: Point) => ({ left: `${u}%`, top: `${v}%` })

function Mark({ s, spot, tone, label }: { s: Share; spot: Spot; tone: string; label: string }) {
  if (s.total === 0) return null
  const size = s.count && 6 + 26 * Math.sqrt(s.count / s.total)
  return (
    <li className={cn(isSmall(s) && 'text-muted-foreground')}>
      <span
        aria-hidden
        data-tip={shareTip(label, s)}
        className={cn(
          'absolute -translate-x-1/2 -translate-y-1/2 rounded-full',
          tone,
          isSmall(s) && 'opacity-40',
        )}
        style={{ ...place(spot.dot), width: size, height: size }}
      />
      <span
        data-tip={shareTip(label, s)}
        className="absolute -translate-x-1/2 -translate-y-1/2 rounded-xs bg-card px-1 text-caption whitespace-nowrap tabular-nums"
        style={place(spot.text)}
      >
        <span className="sr-only">{label}: </span>
        {s.count} of {s.total}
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
    <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
      <div className="relative aspect-square w-full max-w-72 overflow-hidden rounded-md">
        <img
          src={MAP_IMAGE}
          alt=""
          className="size-full opacity-60 saturate-50 [[data-theme=light]_&]:opacity-40"
        />
        <ul aria-label="First inhibitor by lane">
          {lanes.map((l) => (
            <Mark
              key={`took ${l.lane}`}
              s={l.took}
              spot={enemy(OWN[l.lane])}
              tone="bg-chart-1"
              label={`They take the ${l.lane} inhibitor first`}
            />
          ))}
          {lanes.map((l) => (
            <Mark
              key={`lost ${l.lane}`}
              s={l.lost}
              spot={OWN[l.lane]}
              tone="bg-negative"
              label={`They lose the ${l.lane} inhibitor first`}
            />
          ))}
        </ul>
      </div>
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
