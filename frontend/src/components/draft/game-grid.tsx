import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { Option, Share } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { greyClass } from '@/lib/stats/count'
import { solid } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'

export type Entry = { champion: string; share: Share; fresh?: boolean }
type Cell = Entry[] | string | undefined
type GameGridProps = {
  label: string
  columns: { title: string; note?: string }[]
  rows: { name: string; banned?: boolean; cells: Cell[] }[]
}

export const entries = (rows: { champion: string; rate: Share }[]): Entry[] =>
  rows.map((r) => ({ champion: r.champion, share: r.rate }))

export const optionEntries = (rows: Option[]): Entry[] =>
  rows.map((o) => ({ champion: o.champion, share: o.rate }))

export function markFresh(cells: Entry[][]): Entry[][] {
  const seen = new Set<string>()
  return cells.map((cell, i) => {
    const marked = cell.map((e) => ({
      ...e,
      fresh: i > 0 && solid(e.share) && !seen.has(e.champion),
    }))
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
          data-tip={tip(
            e.champion,
            gamesLine(e.share),
            e.fresh && 'New in this game of the series',
          )}
          className={cn(
            'row-live grid justify-items-center gap-0.5 rounded-sm',
            greyClass(e.share),
          )}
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

export function GameGrid({ label, columns, rows }: GameGridProps) {
  return (
    <Table
      label={label}
      aria-label={label}
      className="table-fixed"
      style={{ minWidth: 128 + 132 * columns.length }}
    >
      <TableHeader>
        <TableRow>
          <TableCell className="w-32" />
          {columns.map((c) => (
            <TableHead key={c.title} scope="col" className="text-left">
              {c.title} {c.note && <span className="xn">{c.note}</span>}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.name} className="align-top">
            <TableHead scope="row" className="py-3 font-medium">
              {r.name}
            </TableHead>
            {r.cells.map((cell, i) => (
              <TableCell
                key={columns[i].title}
                className="py-3 text-left text-label text-muted-foreground"
              >
                {Array.isArray(cell) ? <Icons list={cell} banned={r.banned} /> : cell || '–'}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
