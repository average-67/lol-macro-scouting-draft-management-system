import type { Rate } from '@/api/generated'
import { Tip } from '@/components/shared/hint'
import { live, percentText, rangeText, unitLabel } from '@/lib/stats/rate'
import { cn } from '@/lib/utils'

export function RateText({
  rate,
  className,
  compact,
}: {
  rate: Rate
  className?: string
  compact?: boolean
}) {
  if (!live(rate)) {
    const text = 'none in this window'
    return (
      <Tip tip={compact ? text : undefined}>
        <span className={cn('text-label text-faint', className)}>{compact ? '—' : text}</span>
      </Tip>
    )
  }
  const note = rate.thin ? 'Few games: no verdict' : rangeText(rate)
  const share = (
    <span className={rate.thin ? 'text-faint' : 'font-medium'}>{percentText(rate)}</span>
  )
  return (
    <Tip tip={note}>
      <span className={cn('whitespace-nowrap', className)}>
        {share}{' '}
        <span className="xn">
          {rate.x}/{rate.n}
          {!compact && ` ${unitLabel(rate.unit)}`}
        </span>
      </span>
    </Tip>
  )
}

export function RateBar({ rate }: { rate: Rate }) {
  const width = rate.n ? (100 * rate.x) / rate.n : 0
  return (
    <span className="mr-3 inline-block h-2 w-32 overflow-hidden rounded-[2px] bg-track align-middle">
      <span className="bar-fill block h-full bg-chart-1" style={{ width: `${width}%` }} />
    </span>
  )
}
