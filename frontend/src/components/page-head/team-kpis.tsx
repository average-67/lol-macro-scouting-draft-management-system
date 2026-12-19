import type { Rate } from '@/api/generated'
import { useDraftHabits } from '@/api/generated'
import { RateText } from '@/components/shared/rate'
import { ok } from '@/lib/query/api'
import { live, unitLabel } from '@/lib/stats/rate'

const value = (rate: Rate) =>
  live(rate) ? (
    <>
      {rate.x}
      <span className="text-base font-medium text-faint">
        /{rate.n} {unitLabel(rate.unit)}
      </span>
    </>
  ) : (
    <RateText rate={rate} className="font-medium" />
  )

export function TeamKpis({
  team,
  window,
  still,
}: {
  team: string
  window: string
  still?: boolean
}) {
  const record = ok(useDraftHabits(team, { window }).data)?.record
  if (!record) return null
  const shown = [
    { label: 'Games won', rate: record.games },
    { label: 'Won on blue', rate: record.blue },
    { label: 'Won on red', rate: record.red },
  ]
  return (
    <dl
      className={`${still ? '' : 'head-sub '}grid grid-cols-2 gap-y-3 rounded-md bg-raised py-3.5 [--hd:640ms] sm:flex`}
    >
      {shown.map((k, i) => (
        <div
          key={k.label}
          className="flex flex-col-reverse border-l border-border px-3 first:border-0 max-sm:first:col-span-2 max-sm:even:border-0 md:px-[22px]"
        >
          <dt className="mt-1.5 font-label text-[11px] font-medium text-faint">{k.label}</dt>
          <dd
            className={`font-label leading-none font-bold tracking-[-0.02em] ${i === 0 ? 'text-[34px]' : 'text-[24px]'}`}
          >
            {value(k.rate)}
          </dd>
        </div>
      ))}
    </dl>
  )
}
