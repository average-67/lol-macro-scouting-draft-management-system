import type { ReactElement } from 'react'
import type { Option, Share } from '@/api/generated'
import { ChampionPicture } from '@/components/shared/champion-picture'
import { TeamName } from '@/components/shared/names'
import { Legend } from '@/components/shared/legend'
import { Table } from '@/components/ui/table'
import { greyClass } from '@/lib/stats/count'
import { fraction, solid } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { cn } from '@/lib/utils'

export type Entry = { champion: string; share: Share; fresh?: boolean }
type Cell = Entry[] | ReactElement | string | undefined
type GameGridProps = {
  label: string
  of?: string
  columns: { title: string; note?: string; team?: string }[]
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

type IconsProps = { list: Entry[]; banned?: boolean; of?: string }

function Icons({ list, banned, of }: IconsProps) {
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
          className={cn('grid justify-items-center gap-0.5 rounded-sm', greyClass(e.share))}
        >
          <ChampionPicture
            of={of}
            name={e.champion}
            size={34}
            banned={banned}
            className={cn('rounded-md', e.fresh && 'outline-2 outline-gold')}
          />
          <span className="text-caption tabular-nums">{fraction(e.share)}</span>
        </li>
      ))}
    </ul>
  )
}

export function GameGrid({ label, of, columns, rows }: GameGridProps) {
  const fresh = rows.some((r) =>
    r.cells.some((cell) => Array.isArray(cell) && cell.some((e) => e.fresh)),
  )
  return (
    <>
      {fresh && (
        <Legend items={[{ name: 'Not seen in the earlier games', look: 'border-2 border-gold' }]} />
      )}
      <Table
        label={label}
        aria-label={label}
        className="table-fixed"
        style={{ minWidth: 128 + 132 * columns.length }}
      >
        <thead>
          <tr>
            <td className="w-32" />
            {columns.map((c) => (
              <th key={c.title} scope="col" className="text-left">
                {c.team ? <TeamName slug={c.team} /> : c.title}{' '}
                {c.note && <span className="xn whitespace-nowrap">{c.note}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className="align-top">
              <th scope="row" className="py-3 font-medium">
                {r.name}
              </th>
              {r.cells.map((cell, i) => (
                <td
                  key={columns[i].title}
                  className="py-3 text-left text-label text-muted-foreground"
                >
                  {Array.isArray(cell) ? (
                    <Icons list={cell} banned={r.banned} of={columns[i].team ?? of} />
                  ) : (
                    cell || '—'
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  )
}
