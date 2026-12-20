import type { Board } from '@/api/generated'
import { Holds } from '@/components/shared/holds'
import { Share } from '@/components/shared/count'
import { Section } from '@/components/shared/section'
import { StepLine } from '@/components/viz/step-line'

/** Win chance by draft step from rating and side. In testing the draft did not move it, so the line stays flat. */
export function WinChance({ b, name, us }: { b: Board; name: (s: string) => string; us: string }) {
  const w = b.win
  if (!w) return null
  const points = w.steps.map((s) => ({ label: String(s.step), value: s.blue }))
  return (
    <Section title="Win chance" aside={<Holds kind="win_draft" />}>
      <p>
        {name(us)}: {Math.round(w.blue)}% on blue, {Math.round(w.red)}% on red, from rating and
        side.
        {w.draft_change.none_seen &&
          ` The draft did not move the chance in ${w.draft_change.games} tested games, so it stays the same at every step.`}
      </p>
      {points.length > 1 && <StepLine points={points} base={w.blue} />}
      <ul className="mt-2 text-label text-muted-foreground">
        {Object.entries(w.records).map(([t, r]) => (
          <li key={t}>
            {name(t)} rating built from <Share value={r} unit="games won" />
          </li>
        ))}
      </ul>
    </Section>
  )
}
