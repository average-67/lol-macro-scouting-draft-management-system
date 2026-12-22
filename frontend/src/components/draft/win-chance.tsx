import type { Board } from '@/api/generated'
import { Holds } from '@/components/shared/holds'
import { Share } from '@/components/shared/share'
import { StepLine } from '@/components/viz/step-line'
import type { Side } from '@/lib/draft/series'
import { gamesLabel } from '@/lib/text/format'
import { FILL } from './sides'

type WinProps = { win: Board['win']; us: string; them: string; side: Side }

export function WinBar({ win, us, them, side }: WinProps) {
  if (!win) return null
  const ours = win[side]
  const other = side === 'blue' ? 'red' : 'blue'
  return (
    <div aria-label="Win chance now" role="group">
      <div className="flex items-baseline justify-between gap-2 text-label">
        <span>
          {us} <strong className="tabular-nums">{ours}%</strong>
        </span>
        <Holds kind="win_draft" />
        <span>
          <strong className="tabular-nums">{100 - ours}%</strong> {them}
        </span>
      </div>
      <div aria-hidden className="mt-1 flex h-2 gap-0.5 overflow-hidden rounded-full">
        <span className={FILL[side]} style={{ width: `${ours}%` }} />
        <span className={`flex-1 ${FILL[other]}`} />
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
          ? `Rating, side and picks; picks move it by a little (tested on ${gamesLabel(win.draft_change.games)}).`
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
