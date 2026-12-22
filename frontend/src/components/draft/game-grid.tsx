import type { Option, Share } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { TableWrap } from '@/components/shared/viz'
import { greyClass, shareText } from '@/lib/stats/count'
import { cn } from '@/lib/utils'

export type Entry = { champion: string; share: Share; fresh?: boolean }
type Cell = Entry[] | string | undefined
type GameGridProps = {
  label: string
  games: { n: number; note?: string }[]
  rows: { name: string; banned?: boolean; cells: Cell[] }[]
}

export const entries = (rows: { champion: string; rate: Share }[]): Entry[] =>
  rows.map((r) => ({ champion: r.champion, share: r.rate }))

export const optionEntries = (rows: Option[]): Entry[] =>
  rows.map((o) => ({ champion: o.champion, share: { count: o.count, total: o.total } }))

export function markFresh(cells: Entry[][]): Entry[][] {
  const seen = new Set<string>()
  return cells.map((cell, i) => {
    const marked = cell.map((e) => ({ ...e, fresh: i > 0 && !seen.has(e.champion) }))
    for (const e of cell) seen.add(e.champion)
    return marked
  })
}

function Icons({ list, banned }: { list: Entry[]; banned?: boolean }) {
  return (
    <ul className="flex flex-wrap gap-x-2 gap-y-1.5">
      {list.map((e) => (
        <li
          key={e.champion}
          title={`${e.champion}: ${shareText(e.share)}${e.fresh ? ', new in this game' : ''}`}
          className={cn('grid justify-items-center gap-0.5', greyClass(e.share))}
        >
          <ChampionIcon
            name={e.champion}
            size={34}
            banned={banned}
            className={cn('rounded-md', e.fresh && 'outline-2 outline-gold')}
          />
          <span className="text-caption tabular-nums">
            {e.share.count}/{e.share.total}
          </span>
        </li>
      ))}
    </ul>
  )
}

export function GameGrid({ label, games, rows }: GameGridProps) {
  return (
    <TableWrap>
      <table aria-label={label} className="w-full min-w-[760px] table-fixed border-collapse">
        <thead>
          <tr className="border-b border-border text-left text-label">
            <td className="w-24" />
            {games.map((g) => (
              <th key={g.n} scope="col" className="py-1.5 pr-3 font-semibold">
                Game {g.n} {g.note && <span className="xn">{g.note}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className="border-b border-border align-top last:border-0">
              <th scope="row" className="py-3 text-left text-label font-medium">
                {r.name}
              </th>
              {r.cells.map((cell, i) => (
                <td key={games[i].n} className="py-3 pr-3 text-label text-muted-foreground">
                  {Array.isArray(cell) ? <Icons list={cell} banned={r.banned} /> : (cell ?? '–')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  )
}
