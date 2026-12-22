import { championImage } from './format'
import type { Share } from '@/api/generated'
import { xOfN } from '@/lib/stats/count'
import { isSmall } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

export type BoardSlot = {
  side: 'ours' | 'theirs'
  kind: 'ban' | 'pick'
  champion?: { name: string; icon: string }
}

/** The draft board: one slot per step, and a rail to step through it. `label` and `sample` describe the chosen step. */
export function BoardRail({
  slots,
  step,
  onStep,
  label,
  sample,
  unit = 'games',
}: {
  slots: BoardSlot[]
  step: number
  onStep: (step: number) => void
  label?: string
  sample?: Share
  unit?: string
}) {
  return (
    <div>
      <ol className="flex flex-wrap gap-1" aria-label="Draft board">
        {slots.map((s, i) => {
          const side = s.side === 'ours' ? 'ours' : 'theirs'
          return (
            <li
              key={i}
              aria-current={i === step ? 'step' : undefined}
              className={cn(
                'flex min-h-6 items-center gap-1.5 rounded-sm bg-secondary px-1.5 py-0.5 text-sm',
                s.side === 'theirs' && 'border-l-2 border-negative',
                s.side === 'ours' && 'border-l-2 border-chart-1',
                s.kind === 'ban' && 'text-faint',
                !s.champion && 'bg-transparent text-faint outline-1 outline-dashed outline-border',
                i === step && 'outline-1 outline-solid outline-foreground',
              )}
            >
              <span className="xn">{i + 1}</span>
              {s.champion ? (
                <>
                  <img
                    src={championImage(s.champion.icon)}
                    alt=""
                    width={20}
                    height={20}
                    className={cn('rounded-sm', s.kind === 'ban' && 'grayscale')}
                  />
                  {s.champion.name}
                  {s.kind === 'ban' && <span aria-hidden> ×</span>}
                </>
              ) : (
                <span>{s.kind}</span>
              )}
              <span className="sr-only">
                {` ${side} ${s.kind}${s.kind === 'ban' && s.champion ? ', banned' : ''}`}
              </span>
            </li>
          )
        })}
      </ol>
      <div className="mt-2 flex flex-wrap gap-0.5" role="group" aria-label="Draft step">
        {slots.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={i === step}
            aria-label={`Step ${i + 1}`}
            onClick={() => onStep(i)}
            className={cn(
              'rounded-sm border px-1.5 py-px text-xs focus-visible:outline-2',
              i === step ? 'border-foreground bg-accent text-accent-foreground' : 'border-border',
            )}
          >
            {i + 1}
          </button>
        ))}
      </div>
      {(label || sample) && (
        <p className={cn('mt-2 text-sm', sample && isSmall(sample) && 'text-faint')}>
          Step {step + 1} of {slots.length}
          {label && `: ${label}`}
          {sample && <span className="xn"> {xOfN(sample, unit)}</span>}
        </p>
      )}
    </div>
  )
}
