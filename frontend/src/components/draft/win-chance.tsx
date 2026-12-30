import type { Board } from '@/api/generated'
import { Ring } from '@/components/shared/plots'
import { GapChart, type GapStep } from '@/components/shared/gap-chart'
import { Note } from '@/components/shared/layout'
import type { Side } from '@/lib/draft/series'
import type { TipPoint } from '@/lib/stats/tip'
import { seriesCard } from '@/lib/stats/tip-cards'
import { signedText } from '@/lib/text/units'
import { FILL } from './sides'

/** The estimate is ours for the side we are on, so theirs is the rest. */
export function winOf(win: Board['win'], side: Side): Record<Side, number> | undefined {
  if (!win) return undefined
  const blue = side === 'blue' ? win.blue : 100 - win.red
  return { blue, red: 100 - blue }
}

/** The chance of both sides as one line along the top of the room. */
export function WinLine({ win }: { win?: Record<Side, number> }) {
  return (
    <div aria-hidden className="flex h-1.5 gap-1">
      <span
        className={`${FILL.blue} motion-safe:transition-[width] motion-safe:duration-500`}
        style={{ width: `${win?.blue ?? 50}%` }}
      />
      <span className={`flex-1 ${FILL.red}`} />
    </div>
  )
}

const percent = (value: number) => `${value}%`

function winStep(points: TipPoint[], i: number, step: number, base: number): GapStep {
  const value = points[i]!.value!
  const gap = value - base
  return {
    key: String(step),
    label: step,
    gap,
    text: signedText(gap),
    amount: percent(value),
    tip: seriesCard('Chance to win a game', points, i, {
      league: points.map(() => base),
      against: 'before the draft',
      text: percent,
      top: 100,
    }),
  }
}

type WinStepsProps = {
  win: NonNullable<Board['win']>
  side: Side
  name: (slug: string) => string
}

export function WinSteps({ win, side, name }: WinStepsProps) {
  const base = win.steps[0]?.[side]
  const points = win.steps.map((s) => ({
    name: `Step ${s.step}`,
    value: s[side],
    text: percent(s[side]),
  }))
  return (
    <>
      {win.steps.length < 2 ? (
        <Note>The graph starts after the first ban.</Note>
      ) : (
        <GapChart
          beside="the start"
          steps={win.steps.map((s, i) => winStep(points, i, s.step, base!))}
          least={10}
          axis="Draft step"
        />
      )}
      <div className="mt-4 grid grid-cols-2 place-items-center gap-4 only:mt-0 only:h-full">
        {Object.entries(win.records).map(([team, record]) => (
          <Ring key={team} label={`${name(team)} won`} share={record} unit="games" />
        ))}
      </div>
    </>
  )
}
