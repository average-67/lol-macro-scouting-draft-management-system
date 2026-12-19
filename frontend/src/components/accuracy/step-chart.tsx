import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { StepHit } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { RateText } from '@/components/shared/rate'

export function StepChart({ byStep, latest }: { byStep: StepHit[]; latest: number }) {
  const steps = byStep.map((s) => ({
    step: s.step,
    hit: s.hit,
    pct: s.hit.n ? (100 * s.hit.x) / s.hit.n : 0,
    ban: s.step <= 6 || (s.step > 12 && s.step <= 16),
  }))
  return (
    <Block
      title="Where in the draft do the lists hold?"
      sub={`The 20 steps in draft order, ${latest}: the real action was among the five shown.`}
    >
      {steps.length === 0 ? (
        <p className="text-muted-foreground">This export ran without the step test.</p>
      ) : (
        <div
          role="img"
          aria-label="Share of drafts where the real action was among the five shown, at each of the 20 draft steps"
          className="h-56"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={steps} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
              <XAxis
                dataKey="step"
                stroke="var(--border)"
                tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                interval={1}
              />
              <YAxis
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                stroke="var(--border)"
                tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                width={40}
              />
              <Tooltip
                cursor={{ fill: 'var(--accent-tint)' }}
                content={({ payload }) => {
                  const d = payload?.[0]?.payload as (typeof steps)[number] | undefined
                  return d ? (
                    <div className="rounded-md border border-border bg-card p-2 text-label shadow-3">
                      Step {d.step} ({d.ban ? 'ban' : 'pick'}): <RateText rate={d.hit} />
                    </div>
                  ) : null
                }}
              />
              <Bar dataKey="pct" isAnimationActive={false}>
                {steps.map((s) => (
                  <Cell key={s.step} fill={s.ban ? 'var(--chart-3)' : 'var(--chart-1)'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <p className="mt-2 flex gap-5 text-label text-muted-foreground">
        <span>
          <span className="mr-1.5 inline-block size-2.5 bg-chart-3" />
          Ban steps
        </span>
        <span>
          <span className="mr-1.5 inline-block size-2.5 bg-chart-1" />
          Pick steps
        </span>
      </p>
    </Block>
  )
}
