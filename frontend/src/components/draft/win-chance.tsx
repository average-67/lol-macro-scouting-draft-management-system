import type { Board } from '@/api/generated'
import { TeamName } from '@/components/shared/names'
import { Share } from '@/components/shared/share'
import { GapChart, type GapStep } from '@/components/shared/gap-chart'
import { Note } from '@/components/shared/layout'
import type { Side } from '@/lib/draft/series'
import { tip } from '@/lib/stats/tip'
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

function againstBase(gap: number, base: number) {
  const size = `${Math.abs(gap)} ${Math.abs(gap) === 1 ? 'point' : 'points'}`
  const than = gap === 0 ? 'Same as' : `${size} ${gap > 0 ? 'more' : 'less'} than`
  return `${than} before the draft (${base}%)`
}

const signed = (gap: number) => (gap > 0 ? `+${gap}` : String(gap).replace('-', '\u2212'))

function winStep(step: number, value: number, base: number): GapStep {
  const gap = value - base
  return {
    key: String(step),
    label: step,
    gap,
    text: signed(gap),
    amount: `${value}%`,
    tip: tip(`Step ${step}: ${value}%`, againstBase(gap, base)),
  }
}

type WinStepsProps = {
  win: NonNullable<Board['win']>
  side: Side
}

export function WinSteps({ win, side }: WinStepsProps) {
  const base = win.steps[0]?.[side]
  return (
    <>
      {win.steps.length < 2 ? (
        <Note>The graph starts after the first ban.</Note>
      ) : (
        <GapChart
          names={['Win chance', 'Before the draft']}
          steps={win.steps.map((s) => winStep(s.step, s[side], base))}
          least={10}
          axis="Draft step"
        />
      )}
      <ul className="mt-2 text-label text-muted-foreground">
        {Object.entries(win.records).map(([team, record]) => (
          <li key={team}>
            <TeamName slug={team} /> rating built from{' '}
            <Share share={record} unit="games won" percent />
          </li>
        ))}
      </ul>
    </>
  )
}
