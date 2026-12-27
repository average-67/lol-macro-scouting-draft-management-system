import type { Board } from '@/api/generated'
import { Share } from '@/components/shared/share'
import { StepLine } from '@/components/viz/step-line'
import type { Side } from '@/lib/draft/series'
import { unitCount } from '@/lib/text/units'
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

type WinStepsProps = {
  win: NonNullable<Board['win']>
  side: Side
  name: (slug: string) => string
}

export function WinSteps({ win, side, name }: WinStepsProps) {
  const points = win.steps.map((s) => ({ label: String(s.step), value: s[side] }))
  return (
    <>
      <p className="text-label text-muted-foreground">
        {win.draft_change.used
          ? `Rating, side and picks; picks move it by a little (tested on ${unitCount(win.draft_change.games)}).`
          : 'Rating and side only: the picks do not move this.'}
      </p>
      {points.length > 1 && <StepLine points={points} base={points[0].value} />}
      <ul className="mt-2 text-label text-muted-foreground">
        {Object.entries(win.records).map(([team, record]) => (
          <li key={team}>
            {name(team)} rating built from <Share share={record} unit="games won" percent />
          </li>
        ))}
      </ul>
    </>
  )
}
