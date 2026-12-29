import { Block, Note } from '@/components/shared/layout'
import { BarList } from '@/components/shared/bars'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useTop } from '@/components/shared/use-top'
import { type Area, areaOf } from '@/lib/map/areas'
import { isSmall } from '@/lib/stats/shapes'
import { gapLine, tip } from '@/lib/stats/tip'
import { unitCount } from '@/lib/text/units'
import { cn } from '@/lib/utils'
import type { Cell } from './map-explorer'
import { AREA_LABEL, type AreaRow } from './vision-data'

export function AreaShares({
  rows,
  noun,
  games,
  area,
  onArea,
}: {
  rows: AreaRow[]
  noun: string
  games: number
  area: Area | null
  onArea: (a: string) => void
}) {
  return (
    <Block
      mark="ward"
      title="Which area do they favour?"
      aside={<span className="xn ml-auto">{unitCount(games)}</span>}
      lead="Bar past the line: more than the league. Click one to filter the map."
      sub={`Share of their ${noun} by area of the map.`}
    >
      <BarList
        unit={noun}
        hl={area ?? undefined}
        onPick={onArea}
        items={rows.map((r) => ({
          key: r.area,
          label: AREA_LABEL[r.area],
          share: r.rate,
          ref: r.league,
          note: isSmall(r.rate)
            ? undefined
            : `${(r.rate.count / Math.max(games, 1)).toFixed(1)} a game`,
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
  const { rows, toggle } = useTop('cells', cells, 8)
  const emptyPin = pinned !== null && !cells.some((c) => c.id === pinned)
  return (
    <Block
      mark="ward"
      title="Where exactly?"
      lead={
        pinned === null || emptyPin
          ? 'Point at a row to light its cell on both maps, click its cell numbers to pin it.'
          : 'Pinned cell only. Click it again to clear.'
      }
      aside={<span className="xn ml-auto">{unitCount(games)}</span>}
      sub={`The busiest map cells${area ? ' in ' + AREA_LABEL[area].toLowerCase() : ''}, busiest first.`}
    >
      {emptyPin && (
        <p className="mb-3 text-muted-foreground">
          The pinned cell holds none of their {noun} here, so all cells are listed.
        </p>
      )}
      <Table
        label="Busiest cells table"
        className="max-sm:[&_td]:px-1.5 max-sm:[&_th]:px-1.5 sm:min-w-[420px]"
      >
        <TableHeader>
          <TableRow>
            <TableHead>Area</TableHead>
            <TableHead data-tip="Across from the left edge and down from the top of the map">
              Cell, % across and down
            </TableHead>
            <TableHead>They, a game</TableHead>
            <TableHead>League, a game</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((c, i) => (
            <TableRow
              key={c.id}
              data-tip={tip(
                name(c),
                `${c.perGame.toFixed(2)} ${noun} a game, ${unitCount(games)}`,
                league.get(c.id) &&
                  gapLine(c.perGame, league.get(c.id)!.perGame, (v) => v.toFixed(2)),
              )}
              className={cn((c.id === pinned || c.id === hover) && 'bg-accent-tint')}
              onMouseEnter={() => onHover(c.id)}
              onMouseLeave={() => onHover(null)}
            >
              <TableCell>
                {i > 0 && name(cells[i - 1]) === name(c) ? (
                  <span className="sr-only">{name(c)}</span>
                ) : (
                  name(c)
                )}
              </TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                <button
                  type="button"
                  aria-pressed={c.id === pinned}
                  onClick={() => onPin(c.id)}
                  onFocus={() => onHover(c.id)}
                  onBlur={() => onHover(null)}
                  className="min-h-6 pointer-coarse:min-h-10 cursor-pointer rounded-sm underline decoration-dotted underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="sr-only">Pin the {name(c)} cell at </span>
                  {Math.round(c.u * 100)}, {Math.round(c.v * 100)}
                </button>
              </TableCell>
              <TableCell className="tabular-nums">{c.perGame.toFixed(2)}</TableCell>
              <TableCell className="tabular-nums">
                {league.get(c.id) ? league.get(c.id)!.perGame.toFixed(2) : 'no league spots'}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {cells.length === 0 && <Note>None of their {noun} in the chosen place.</Note>}
      {toggle}
    </Block>
  )
}
