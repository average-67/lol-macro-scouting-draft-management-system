import type { Board } from '@/api/generated'
import { Holds } from '@/components/shared/holds'
import { Share } from '@/components/shared/share'
import { StepLine } from '@/components/viz/step-line'
import type { Side } from '@/lib/draft/series'
import { unitCount } from '@/lib/text/units'
import { FILL } from './sides'

type WinProps = { win: Board['win']; side: Side; blue: string; red: string }

/** The estimate is ours for the side we are on, so theirs is the rest. */
export function WinBar({ win, side, blue, red }: WinProps) {
  if (!win) return null
  const onBlue = side === 'blue' ? win.blue : 100 - win.red
  return (
    <div aria-label="Win chance now" role="group">
      <div className="flex items-baseline justify-between gap-2 text-label">
        <span>
          <strong className="tabular-nums">{onBlue}%</strong> {blue}
        </span>
        <Holds kind="win_draft" />
        <span>
          {red} <strong className="tabular-nums">{100 - onBlue}%</strong>
        </span>
      </div>
      <div aria-hidden className="mt-1 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
        <span
          className={`${FILL.blue} motion-safe:transition-[width] motion-safe:duration-500`}
          style={{ width: `${onBlue}%` }}
        />
        <span className={`flex-1 ${FILL.red}`} />
      </div>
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
