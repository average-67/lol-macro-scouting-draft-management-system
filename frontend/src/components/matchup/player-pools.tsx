import type { EmptyPool } from '@/api/generated'
import { ChampionPicture } from '@/components/shared/champion-picture'
import { PlayerName } from '@/components/shared/names'
import { tipOn } from '@/lib/app/tips'
import { shareRow } from '@/lib/draft/share-row'
import type { TipCard } from '@/lib/stats/tip'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { cn } from '@/lib/utils'

/** The comfort champions that stay open; the others of the pool are dimmed. */
function openSet(p: Pick<EmptyPool, 'champions'>) {
  return new Set(p.champions)
}

function poolTip(p: EmptyPool, names: string[]): TipCard {
  const open = openSet(p)
  return {
    title: p.player,
    sub: 'Comfort champions, share of games',
    count: `${p.left}/${names.length} open`,
    rows: names.map((c) => {
      const games = p.pool.find((x) => x.champion === c)?.games
      const row = games ? shareRow(c, games) : { name: c }
      const gone = !open.has(c)
      return {
        ...row,
        icon: <ChampionIcon name={c} size={20} quiet={gone} bare />,
        note: [row.note, gone && 'gone'].filter(Boolean).join(', ') || undefined,
      }
    }),
  }
}

type EmptyPoolRowProps = { p: EmptyPool; of?: string }

/** One player: the comfort pool as icons (open ones lit, the rest dimmed) and how many are open. */
export function EmptyPoolRow({ p, of }: EmptyPoolRowProps) {
  const open = openSet(p)
  const names = p.pool.length > 0 ? p.pool.map((c) => c.champion) : p.champions
  return (
    <li
      {...tipOn<HTMLLIElement>(poolTip(p, names))}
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
        </span>
        <span className="text-label text-muted-foreground">
          {p.left === 0 ? 'No comfort champion open' : `${p.left}/${names.length} open`}
        </span>
      </div>
    </li>
  )
}
