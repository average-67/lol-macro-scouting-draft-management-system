import { useId } from 'react'
import { type OneGameOut, StepWho, TakeKind } from '@/api/generated'
import { Glyph } from '@/components/shared/pictures/glyph'
import { Legend } from '@/components/shared/charts/legend'
import { TONE } from '@/lib/game/tones'
import type { GlyphName } from '@/lib/game/glyphs'
import { rem } from '@/lib/app/grow'
import { tipOn } from '@/lib/app/tips/tips'
import { tipText } from '@/lib/stats/tip'
import { clock } from '@/lib/text/format'
import { cn } from '@/lib/utils'
import {
  DRAGON_TONE,
  goldText,
  groupTakes,
  sidesOf,
  TAKE_MARK,
  type TakeGroup,
  takeName,
  timedNames,
} from './game-facts'

const LEAST = 1000
const TICK = 5
const CROWDED = 12
const VIEWS = [
  ['@2xl:hidden', 150, 7],
  ['hidden @2xl:block', 90, 2.5],
] as const
const AREA = { blue: 'fill-rift-blue/25', red: 'fill-rift-red/25' }
const LINE = { blue: 'stroke-rift-blue', red: 'stroke-rift-red' }
const DOT = { blue: 'bg-rift-blue', red: 'bg-rift-red' }
const PLATE = {
  blue: 'border-rift-blue bg-rift-blue/15',
  red: 'border-rift-red bg-rift-red/15',
}

const ROWS: readonly (readonly [string, GlyphName, readonly TakeKind[]])[] = [
  ['Dragons', 'dragon', [TakeKind.dragon]],
  ['Grubs, herald', 'grubs', [TakeKind.grubs, TakeKind.herald]],
  ['Baron', 'baron', [TakeKind.baron, TakeKind.atakhan]],
  ['Buildings', 'turret', [TakeKind.tower, TakeKind.inhibitor]],
]

const GRID = 'grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-2 @2xl:grid-cols-[7rem_minmax(0,1fr)]'

type Names = Record<StepWho, string>
type GoldLineProps = { one: OneGameOut; names: Names }

function Gold({ one, names }: GoldLineProps) {
  const id = useId()
  const sides = sidesOf(one)
  const leads = one.gold.map((g) => g.gold_lead)
  const top = Math.max(LEAST, ...leads)
  const low = Math.min(-LEAST, ...leads)
  const y = (lead: number) => (100 * (top - lead)) / (top - low)
  const x = (minute: number) => (100 * minute * 60) / one.length_s
  const line = one.gold.map((g) => `${x(g.minute)} ${y(g.gold_lead)}`).join('L')
  const zero = y(0)
  const halves = [
    [StepWho.team, 0, zero],
    [StepWho.opponent, zero, 100 - zero],
  ] as const
  return (
    <div className={cn(GRID, 'h-44')}>
      <span className="relative text-caption text-muted-foreground tabular-nums">
        {[top, 0, low]
          .filter((v) => v === 0 || Math.abs(y(v) - zero) > CROWDED)
          .map((v) => (
            <span
              key={v}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `clamp(0.5rem, ${y(v)}%, 100% - 0.5rem)` }}
            >
              {v === 0 ? 'Even' : goldText(v)}
            </span>
          ))}
      </span>
      <div className="relative">
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full"
        >
          {halves.map(([who, from, size]) => (
            <g key={who} clipPath={`url(#${id}${who})`}>
              <clipPath id={`${id}${who}`}>
                <rect x="0" y={from} width="100" height={size} />
              </clipPath>
              <path
                d={`M${x(one.gold[0].minute)} ${zero}L${line}L${x(one.gold.at(-1)!.minute)} ${zero}Z`}
                className={AREA[sides[who]]}
              />
              <path
                d={`M${line}`}
                fill="none"
                strokeWidth={rem(2)}
                vectorEffect="non-scaling-stroke"
                className={LINE[sides[who]]}
              />
            </g>
          ))}
        </svg>
        <span className="absolute inset-x-0 h-px bg-chart-5" style={{ top: `${zero}%` }} />
        {one.gold.map(({ minute, gold_lead }) => {
          const whose = gold_lead < 0 ? names.opponent : names.team
          const said = {
            title: `${minute}:00`,
            sub: gold_lead === 0 ? 'Even gold' : `Gold lead of ${whose}`,
            value: gold_lead === 0 ? undefined : goldText(Math.abs(gold_lead)),
          }
          const ticked = minute % TICK === 0
          return (
            <span
              key={minute}
              {...tipOn(said)}
              role={ticked ? 'img' : undefined}
              tabIndex={ticked ? 0 : undefined}
              aria-label={ticked ? tipText(said).replaceAll('\n', ', ') : undefined}
              className="group absolute inset-y-0 -translate-x-1/2 rounded-xs focus-visible:outline-2 focus-visible:outline-ring"
              style={{ left: `${x(minute)}%`, width: `${x(1)}%` }}
            >
              <span
                className="absolute left-1/2 size-2.5 -translate-1/2 rounded-full bg-foreground opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                style={{ top: `${y(gold_lead)}%` }}
              />
            </span>
          )
        })}
      </div>
    </div>
  )
}

type TakenProps = { group: TakeGroup; edge: number; one: OneGameOut; names: Names }

function Taken({ group: { who, from, to, takes }, edge, one, names }: TakenProps) {
  const last = takes.at(-1)!
  const mark = TAKE_MARK[last.kind]
  const said = { title: names[who], rows: timedNames(takes).map((name) => ({ name })) }
  const short = last.dragon ? takeName(last).replace(' dragon', '') : last.lane
  return (
    <span
      role="img"
      tabIndex={0}
      {...tipOn(said)}
      aria-label={tipText(said).replaceAll('\n', ', ')}
      data-tone={last.dragon ? DRAGON_TONE[last.dragon] : TONE[mark]}
      className={cn(
        'absolute flex h-5 -translate-x-1/2 items-center gap-1 rounded-xs border px-0.5 text-caption focus-visible:outline-2 focus-visible:outline-ring',
        PLATE[sidesOf(one)[who]],
        who === StepWho.team ? 'top-0.5' : 'bottom-0.5',
      )}
      style={{ left: `clamp(${edge}%, ${(50 * (from + to)) / one.length_s}%, ${100 - edge}%)` }}
    >
      <Glyph name={mark} className="size-3 shrink-0 text-tone @2xl:size-3.5" />
      {takes.length > 1 ? (
        <span className="text-mark leading-none">{takes.length}</span>
      ) : (
        short && <span className="hidden leading-none capitalize @4xl:inline">{short}</span>
      )}
    </span>
  )
}

export function GoldLine({ one, names }: GoldLineProps) {
  const sides = sidesOf(one)
  const minutes = Math.floor(one.length_s / 60 / TICK)
  return (
    <div className="min-w-0">
      <Legend
        items={[
          { name: `${names.team} ahead`, look: DOT[sides.team] },
          { name: `${names.opponent} ahead`, look: DOT[sides.opponent] },
        ]}
      />
      {one.gold.length > 1 && <Gold one={one} names={names} />}
      {ROWS.map(([label, mark, kinds]) => {
        const taken = one.takes.filter((x) => kinds.includes(x.kind))
        return (
          taken.length > 0 && (
            <div key={label} className={cn(GRID, 'mt-1.5 h-12')}>
              <span
                data-tone={TONE[mark]}
                className="flex items-center justify-end gap-2 text-label text-muted-foreground"
              >
                <span className="sr-only @2xl:not-sr-only">{label}</span>
                <Glyph name={mark} className="size-4 shrink-0 text-tone" />
              </span>
              <span className="relative rounded-sm bg-raised">
                <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
                {VIEWS.map(([shown, within, edge]) => (
                  <span key={shown} className={shown}>
                    {groupTakes(taken, within).map((group) => (
                      <Taken
                        key={`${group.who}${group.from}`}
                        group={group}
                        edge={edge}
                        one={one}
                        names={names}
                      />
                    ))}
                  </span>
                ))}
              </span>
            </div>
          )
        )
      })}
      <div className={cn(GRID, 'mt-1.5 h-4 text-caption text-faint')}>
        <span />
        <span className="relative tabular-nums">
          {Array.from({ length: minutes }, (_, i) => (i + 1) * TICK).map((m) => (
            <span
              key={m}
              className={cn(
                'absolute -translate-x-1/2',
                m % (2 * TICK) > 0 && 'hidden @2xl:inline',
              )}
              style={{ left: `min(${(6000 * m) / one.length_s}%, 100% - 1rem)` }}
            >
              {clock(m * 60)}
            </span>
          ))}
        </span>
      </div>
    </div>
  )
}
