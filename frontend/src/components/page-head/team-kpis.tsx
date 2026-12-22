import type { Share as ShareValue } from '@/api/generated'
import { useDraftHabits } from '@/api/generated'
import { Share } from '@/components/shared/share'
import { ok } from '@/lib/query/api'

const value = (rate: ShareValue) =>
  rate.total > 0 ? (
    <>
      {rate.count}
      <span className="text-base font-medium text-faint"> of {rate.total}</span>
    </>
  ) : (
    <Share share={rate} unit="games" className="font-medium" />
  )

type TeamKpisProps = {
  team: string
  window: string
  side?: 'blue' | 'red'
  game?: number
  still?: boolean
}

export function TeamKpis({ team, window, side, game, still }: TeamKpisProps) {
  const cut = side || game ? { side, game_number: game } : {}
  const q = useDraftHabits(team, { window, ...cut })
  const record = ok(q.data)?.record
  const stale = q.isPlaceholderData
  if (!record) return null
  const shown = [
    { label: 'Games won', rate: record.games },
    { label: 'Won on blue', rate: record.blue },
    { label: 'Won on red', rate: record.red },
  ].filter((k, i) => i === 0 || !(side || game) || k.rate.total > 0)
  return (
    <dl
      aria-busy={stale}
      className={`${still ? '' : 'head-sub '}grid grid-cols-2 gap-y-3 rounded-md bg-raised py-3.5 shadow-(--shadow-float) transition-opacity [--hd:640ms] sm:flex ${stale ? 'opacity-50' : ''}`}
    >
      {shown.map((k, i) => (
        <div
          key={k.label}
          className="flex flex-col-reverse border-l border-border px-3 first:border-0 max-sm:first:col-span-2 max-sm:even:border-0 md:px-[22px]"
        >
          <dt className="mt-1.5 font-label text-[length:calc(11px*var(--fs,1))] font-medium text-faint">
            {k.label}
          </dt>
          <dd
            className={`font-label leading-none font-bold tracking-[-0.02em] ${i === 0 ? 'text-[length:calc(34px*var(--fs,1))]' : 'text-[length:calc(24px*var(--fs,1))]'}`}
          >
            {value(k.rate)}
          </dd>
        </div>
      ))}
    </dl>
  )
}
