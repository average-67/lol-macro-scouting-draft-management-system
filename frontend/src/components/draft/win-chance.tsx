import type { Board } from '@/api/generated'
import { Holds } from '@/components/shared/holds'
import { Share } from '@/components/shared/share'
import { Section } from '@/components/shared/section'
import { StepLine } from '@/components/viz/step-line'
import { gamesLabel } from '@/lib/text/format'

/** Win chance by draft step: rating and side, moved a little by the picks made so far. */
export function WinChance({ b, name, us }: { b: Board; name: (s: string) => string; us: string }) {
  const w = b.win
  if (!w) return null
  const points = w.steps.map((s) => ({ label: String(s.step), value: s.blue }))
  return (
    <Section title="Win chance" aside={<Holds kind="win_draft" />}>
      <p>
        {name(us)}: {Math.round(w.blue)}% on blue, {Math.round(w.red)}% on red.
      </p>
      <p className="text-label text-muted-foreground">
        {w.draft_change.used
          ? `Draft counted: picks move this by a little (tested on ${gamesLabel(w.draft_change.games)}).`
          : 'Rating and side only: the picks do not move this.'}
      </p>
      {points.length > 1 && <StepLine points={points} base={points[0].value} />}
      <ul className="mt-2 text-label text-muted-foreground">
        {Object.entries(w.records).map(([t, r]) => (
          <li key={t}>
            {name(t)} rating built from <Share share={r} unit="games won" percent />
          </li>
        ))}
      </ul>
    </Section>
  )
}
