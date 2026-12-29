import type { FirstInhibitor as Inhibitor, Share } from '@/api/generated'
import { at, PLATE, RiftMap, SIDES } from '@/components/map/rift-marks'
import { Glyph } from '@/components/shared/glyph'
import { Note } from '@/components/shared/layout'
import { Stat } from '@/components/shared/stat'
import { type Landmark, type RiftSide, STRUCTURES } from '@/lib/map/rift'
import { Share as ShareText } from '@/components/shared/share'
import { GREY_UNDER, isSmall, live, rateText, shareText } from '@/lib/stats/shapes'
import { fewNote, shareTip, tip } from '@/lib/stats/tip'
import { capitalise, clock, clockGap, clockLine } from '@/lib/text/format'
import { cn } from '@/lib/utils'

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
        small ? 'text-muted-foreground' : SIDES[side],
      )}
      style={at(m)}
    >
      <Glyph name="inhibitor" className="size-5 drop-shadow-[0_0_1px_var(--background)]" />
      <span
        className={cn(
          PLATE,
          'absolute font-semibold text-foreground tabular-nums',
          PLACE[LABEL_AT[side][lane]],
        )}
      >
        <span className="sr-only">{label}: </span>
        {capitalise(lane)} {rateText(share)}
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
        name,
        `${shareText(share)}${fewNote(share.count)}`,
        seconds !== null && `Usually at ${clock(seconds)}`,
        small ? league !== null && `The league: ${clock(league)}` : clockLine(seconds, league),
      )}
    />
  )
}

export function FirstInhibitor({ first }: { first: Inhibitor }) {
  const { took, lost, lanes } = first
  if (took.total === 0) return <Note>No inhibitor fell in this window.</Note>
  return (
    <div className="grid items-center gap-x-6 gap-y-4 min-[480px]:grid-cols-[minmax(0,1fr)_auto]">
      <RiftMap skip={inhibitor}>
        <ul aria-label="First inhibitor by lane">
          {STRUCTURES.filter(inhibitor).map((m) => {
            const l = lanes.find((x) => x.lane === m.id)
            const share = m.side === 'red' ? l?.took : l?.lost
            return share && live(share) && <Mark key={`${m.side}${m.id}`} m={m} share={share} />
          })}
        </ul>
      </RiftMap>
      <div className="grid gap-4">
        <dl className="grid gap-3">
          <Fact
            name="They take it"
            tone="bg-rift-red"
            share={took}
            seconds={first.clock_s}
            league={first.league_clock_s}
          />
          <Fact
            name="They lose it"
            tone="bg-rift-blue"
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
