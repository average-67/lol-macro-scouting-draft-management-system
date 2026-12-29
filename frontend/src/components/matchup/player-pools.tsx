import type { EmptyPool } from '@/api/generated'
import { ChampionPicture } from '@/components/shared/champion-picture'
import { PlayerName } from '@/components/shared/names'
import { gamesLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'

/** The comfort champions that stay open; the others of the pool are dimmed. */
function openSet(p: Pick<EmptyPool, 'champions'>) {
  return new Set(p.champions)
}

type EmptyPoolRowProps = { p: EmptyPool; of?: string }

/** One player: the comfort pool as icons (open ones lit, the rest dimmed) and how many are open. */
export function EmptyPoolRow({ p, of }: EmptyPoolRowProps) {
  const open = openSet(p)
  const names = p.pool.length > 0 ? p.pool.map((c) => c.champion) : p.champions
  return (
    <li
      data-tip={tip(
        p.player,
        `Comfort champions open: ${p.left} of ${names.length}`,
        ...p.pool.map(
          (c) => `${c.champion}: ${gamesLine(c.games)}${open.has(c.champion) ? '' : ', gone'}`,
        ),
      )}
      className="-mx-1.5 grid grid-cols-[7rem_1fr] items-center gap-3 rounded-sm px-1.5 py-2"
    >
      <span className="font-medium">
        <PlayerName name={p.player} of={of} />
      </span>
      <div className="grid gap-1">
        <span className="flex flex-wrap gap-1">
          {names.map((c) => (
            <ChampionPicture
              key={c}
              of={of}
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
