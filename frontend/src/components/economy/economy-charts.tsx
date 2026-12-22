import type { EconomyOut } from '@/api/generated'
import { gold } from './gold'
import { gamesLabel } from '@/lib/text/format'

export function LaneBars({ roles }: { roles: EconomyOut['roles'] }) {
  const max = Math.max(...roles.map((r) => Math.abs(r.gold_diff_15 ?? 0)), 100)
  return (
    <ul className="space-y-3">
      {roles.map((r) => (
        <li
          key={r.role}
          className="grid grid-cols-[4.5rem_1fr_7.5rem] items-center gap-3"
          title={`${r.gold_diff_15 === null ? 'no value' : gold(r.gold_diff_15)} gold over ${gamesLabel(r.games)}`}
        >
          <span className="capitalize">{r.role}</span>
          <span className="relative block h-2.5 rounded-[2px] bg-track">
            <span className="absolute inset-y-[-3px] left-1/2 w-px bg-border" />
            {r.gold_diff_15 !== null && (
              <span
                className="bar-fill absolute h-full"
                style={{
                  background: r.gold_diff_15 >= 0 ? 'var(--chart-2)' : 'var(--side-2)',
                  width: `${(50 * Math.abs(r.gold_diff_15)) / max}%`,
                  [r.gold_diff_15 >= 0 ? 'left' : 'right']: '50%',
                  transformOrigin: r.gold_diff_15 >= 0 ? 'left' : 'right',
                }}
              />
            )}
          </span>
          <span className="text-right">
            <span className="font-medium text-gold">
              {r.gold_diff_15 === null ? '—' : gold(r.gold_diff_15)}
            </span>{' '}
            <span className="xn">{gamesLabel(r.games)}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
