import type { Share as ShareValue } from '@/api/generated'
import { measureText, NONE, pct, xOfN } from '@/lib/stats/count'
import { cn } from '@/lib/utils'
import { greyClass } from '@/components/viz/format'

type Look = { className?: string; compact?: boolean }

/** A share as "60% 12 of 20 games"; greyed under 8 games; "none in this window" at 0. */
export function Share({
  value,
  unit = 'games',
  className,
  compact,
}: Look & { value: ShareValue; unit?: string }) {
  if (value.total === 0)
    return <span className={cn('text-label text-faint', className)}>{NONE}</span>
  return (
    <span className={cn('whitespace-nowrap', greyClass(value), className)}>
      <span className="font-medium">{Math.round(pct(value))}%</span>{' '}
      <span className="xn">{compact ? `${value.count}/${value.total}` : xOfN(value, unit)}</span>
    </span>
  )
}

/** A value in its own unit beside the games it counts. */
export function Measure({
  value,
  unit,
  games,
  digits,
  className,
}: Look & { value: number; unit: string; games: ShareValue; digits?: number }) {
  return (
    <span className={cn('whitespace-nowrap', greyClass(games), className)}>
      {measureText(value, unit, games, digits)}
    </span>
  )
}

export function ShareBar({ value }: { value: ShareValue }) {
  return (
    <span className="mr-3 inline-block h-2 w-32 overflow-hidden rounded-[2px] bg-track align-middle">
      <span className="bar-fill block h-full bg-chart-1" style={{ width: `${pct(value)}%` }} />
    </span>
  )
}
