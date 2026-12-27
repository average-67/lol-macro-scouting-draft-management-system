import type { EmptyPool } from '@/api/generated'
import { PickIcon } from '@/components/shared/pick-icon'
import { gamesLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'

/** The comfort champions that stay open; the others of the pool are dimmed. */
function openSet(p: Pick<EmptyPool, 'champions'>) {
  return new Set(p.champions)
}

/** One player: the comfort pool as icons (open ones lit, the rest dimmed) and how many are open. */
export function EmptyPoolRow({ p }: { p: EmptyPool }) {
  const open = openSet(p)
  const names = p.pool.length > 0 ? p.pool.map((c) => c.champion) : p.champions
  return (
    <li
      data-tip={tip(
        `${p.player}: ${p.left} of ${names.length} comfort champions open`,
        ...p.pool.map(
          (c) => `${c.champion}: ${gamesLine(c.games)}${open.has(c.champion) ? '' : ', gone'}`,
        ),
      )}
      className="row-live -mx-1.5 grid grid-cols-[7rem_1fr] items-center gap-3 rounded-sm px-1.5 py-2"
    >
      <span className="font-medium">{p.player}</span>
      <div className="grid gap-1">
        <span className="flex flex-wrap gap-1">
          {names.map((c) => (
            <PickIcon
              key={c}
              kind="champion"
              name={c}
              className={cn(!open.has(c) && 'opacity-45 grayscale')}
            />
          ))}
          {names.length === 0 && <span className="text-muted-foreground">none open</span>}
        </span>
        <span className="text-label text-muted-foreground">
          {p.left === 0 ? 'No comfort champion open' : `${p.left} of ${names.length} open`}
        </span>
      </div>
    </li>
  )
}
