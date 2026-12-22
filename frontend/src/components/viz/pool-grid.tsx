import { championImage } from './format'
import type { Share } from '@/api/generated'
import { xOfN } from '@/lib/stats/count'
import { isSmall } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'

export type PoolChampion = { name: string; icon: string; gone?: boolean }
export type PoolRow = { player: string; champions: PoolChampion[]; games?: Share }

/** Players by champions. A champion that is gone (burned in the series) is greyed and struck through. */
export function PoolGrid({ rows, unit = 'games' }: { rows: PoolRow[]; unit?: string }) {
  return (
    <ul className="flex flex-col gap-3" aria-label="Champion pool by player">
      {rows.map((row) => {
        const open = row.champions.filter((c) => !c.gone).length
        const small = row.games ? isSmall(row.games) : false
        return (
          <li
            key={row.player}
            className={cn('grid grid-cols-[7rem_1fr] items-start gap-3', small && 'text-faint')}
          >
            <span className="text-sm font-medium">{row.player}</span>
            <div>
              <ul className="flex flex-wrap gap-1">
                {row.champions.map((c) => (
                  <li
                    key={c.name}
                    className={cn(
                      'flex items-center gap-1.5 rounded-sm bg-secondary px-1.5 py-0.5 text-sm',
                      c.gone && 'text-faint line-through',
                    )}
                  >
                    <img
                      src={championImage(c.icon)}
                      alt=""
                      width={20}
                      height={20}
                      className={cn('rounded-sm', (c.gone || small) && 'opacity-45 grayscale')}
                    />
                    {c.name}
                    {c.gone && <span className="sr-only"> (gone)</span>}
                  </li>
                ))}
              </ul>
              <p className="xn mt-1">
                {open} of {row.champions.length} left
                {row.games && ` · ${xOfN(row.games, unit)}`}
              </p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
