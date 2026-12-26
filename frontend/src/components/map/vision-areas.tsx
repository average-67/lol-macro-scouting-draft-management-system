import { pct } from '@/lib/stats/shapes'
import { Block } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { Limited, TableWrap } from '@/components/shared/viz'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { type Area, areaOf } from '@/lib/map/areas'
import { cn } from '@/lib/utils'
import type { Cell } from './map-explorer'
import { AREA_LABEL, type AreaRow } from './vision-data'

export function AreaShares({
  rows,
  noun,
  area,
  onArea,
}: {
  rows: AreaRow[]
  noun: string
  area: Area | null
  onArea: (a: Area | null) => void
}) {
  return (
    <Block
      mark="ward"
      title="Which area do they favour?"
      sub={`Share of their ${noun} by area; the tick is the league's share. Click an area to filter the map and the list.`}
    >
      <ul className="space-y-2.5">
        {rows.map((r) => (
          <li key={r.area}>
            <button
              type="button"
              aria-pressed={area === r.area}
              onClick={() => onArea(area === r.area ? null : r.area)}
              className={`grid w-full grid-cols-[minmax(0,8rem)_1fr_11rem] items-center gap-3 rounded-md px-1 py-0.5 text-left hover:bg-accent max-sm:grid-cols-[minmax(0,7.5rem)_1fr_6.5rem] max-sm:gap-x-2 ${area === r.area ? 'bg-accent' : ''}`}
            >
              <span>{AREA_LABEL[r.area]}</span>
              <span className="relative h-2 rounded-[2px] bg-track">
                <span
                  className="absolute inset-y-0 left-0 bg-chart-1"
                  style={{ width: `${pct(r.rate)}%` }}
                />
                {r.league !== undefined && (
                  <span
                    className="absolute -top-1 h-4 w-0.5 bg-foreground"
                    style={{ left: `${r.league}%` }}
                    title={`League ${Math.round(r.league)}%`}
                  />
                )}
              </span>
              <Share
                share={r.rate}
                unit={noun}
                className="text-right max-sm:whitespace-normal max-sm:[&_.xn]:inline-block"
                percent
              />
            </button>
          </li>
        ))}
      </ul>
    </Block>
  )
}

export function BusiestCells({
  cells,
  league,
  games,
  grid,
  noun,
  area,
  pinned,
  hover,
  onHover,
  onPin,
}: {
  cells: Cell[]
  league: Map<number, Cell>
  games: number
  grid: number
  noun: string
  area: Area | null
  pinned: number | null
  hover: number | null
  onHover: (id: number | null) => void
  onPin: (id: number) => void
}) {
  const name = (c: Cell) => AREA_LABEL[areaOf(c.u, c.v, grid)]
  return (
    <Block
      title="Where exactly?"
      sub={`Busiest map cells${area ? ' in ' + AREA_LABEL[area].toLowerCase() : ''}${pinned !== null ? ', pinned cell only (click it again to clear)' : ''}. Hover a row to light its cell on both maps.`}
    >
      <TableWrap label="Busiest cells table">
        <Table className="min-w-[420px]">
          <TableHeader>
            <TableRow>
              <TableHead>Area</TableHead>
              <TableHead title="Across from the left edge and down from the top of the map image">
                Cell, % across and down
              </TableHead>
              <TableHead className="text-right">{noun} / games</TableHead>
              <TableHead className="text-right">Per game</TableHead>
              <TableHead className="text-right">League per game</TableHead>
              <TableHead className="text-right">Blue / red</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <Limited items={cells} limit={8} cols={6}>
              {(c, i) => (
                <TableRow
                  key={c.id}
                  className={cn(
                    'row-live h-9 cursor-pointer',
                    (c.id === pinned || c.id === hover) && 'bg-accent',
                  )}
                  onMouseEnter={() => onHover(c.id)}
                  onMouseLeave={() => onHover(null)}
                  onClick={() => onPin(c.id)}
                >
                  <TableCell>
                    {i > 0 && name(cells[i - 1]) === name(c) ? (
                      <span className="sr-only">{name(c)}</span>
                    ) : (
                      name(c)
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                    {/* the click bubbles to the row, which pins */}
                    <button
                      type="button"
                      aria-pressed={c.id === pinned}
                      onFocus={() => onHover(c.id)}
                      onBlur={() => onHover(null)}
                      className="min-h-6 cursor-pointer rounded-sm underline decoration-dotted underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <span className="sr-only">Pin the {name(c)} cell at </span>
                      {Math.round(c.u * 100)}, {Math.round(c.v * 100)}
                    </button>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {c.count}/{games}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{c.perGame.toFixed(2)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {league.get(c.id) ? league.get(c.id)!.perGame.toFixed(2) : 'no league spots'}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums text-muted-foreground">
                    {c.bySide.blue} / {c.bySide.red}
                  </TableCell>
                </TableRow>
              )}
            </Limited>
          </TableBody>
        </Table>
      </TableWrap>
    </Block>
  )
}
