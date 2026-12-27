import { Block } from '@/components/shared/layout'
import { BarList } from '@/components/shared/bars'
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
import { gapLine, tip } from '@/lib/stats/tip'
import { unitCount } from '@/lib/text/units'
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
      lead="Bar past the line: more than the league. Click one to filter the map."
      sub={`Share of their ${noun} by area of the map.`}
    >
      <BarList
        unit={noun}
        hl={area ?? undefined}
        onPick={(a) => onArea(a === area ? null : (a as Area))}
        items={rows.map((r) => ({
          key: r.area,
          label: AREA_LABEL[r.area],
          share: r.rate,
          ref: r.league,
        }))}
      />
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
      className="mt-(--g)"
      mark="ward"
      title="Where exactly?"
      lead={
        pinned !== null
          ? 'Pinned cell only. Click it again to clear.'
          : 'Point at a row to light its cell on both maps, click to pin it.'
      }
      sub={`The busiest map cells${area ? ' in ' + AREA_LABEL[area].toLowerCase() : ''}, busiest first.`}
    >
      <TableWrap label="Busiest cells table">
        <Table className="min-w-[420px]">
          <TableHeader>
            <TableRow>
              <TableHead>Area</TableHead>
              <TableHead data-tip="Across from the left edge and down from the top of the map">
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
                  data-tip={tip(
                    name(c),
                    `${c.count} ${noun} in ${unitCount(games)}, ${c.perGame.toFixed(2)} a game`,
                    league.get(c.id) &&
                      gapLine(c.perGame, league.get(c.id)!.perGame, (v) => v.toFixed(2)),
                    `Blue side ${c.bySide.blue}, red side ${c.bySide.red}`,
                  )}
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
