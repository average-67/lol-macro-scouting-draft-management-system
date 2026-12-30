import { Block, Note } from '@/components/shared/layout'
import { BarList } from '@/components/shared/bars'
import { LeagueLine } from '@/components/shared/marks'
import { useTop } from '@/components/shared/use-top'
import { type Area, areaOf } from '@/lib/map/areas'
import { isSmall } from '@/lib/stats/shapes'
import { tipOn } from '@/lib/app/tips'
import type { TipData } from '@/lib/stats/tip'
import { valueCard } from '@/lib/stats/tip-cards'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { MAP_IMAGE } from '@/components/shared/champion-icon'
import { Against } from '@/components/shared/row'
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
      title="Share by area"
      lead="Bar past the line: more than the league. Press one to filter the map."
      sub={`Share of their ${noun} by area of the map, ${unitCount(games)}.`}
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

const ZOOM = 3
const WIDE = 2

const cropOf = (at: number, zoom: number) => {
  const start = Math.min(0, Math.max(100 - zoom, 50 - at * zoom))
  return { start: `${start}%`, mark: `${start + at * zoom}%` }
}

type CellTileProps = {
  c: Cell
  name: string
  league?: Cell
  most: number
  tip: TipData
  pinned: boolean
  lit: boolean
  onHover: (id: number | null) => void
  onPin: (id: number) => void
}

function CellTile({ c, name, league, most, tip, pinned, lit, onHover, onPin }: CellTileProps) {
  const x = cropOf(c.u, 100 * ZOOM)
  const y = cropOf(c.v, 100 * ZOOM * WIDE)
  return (
    <button
      type="button"
      aria-pressed={pinned}
      {...tipOn(tip)}
      onClick={() => onPin(c.id)}
      onMouseEnter={() => onHover(c.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(c.id)}
      onBlur={() => onHover(null)}
      className={cn(
        'press lift block w-full overflow-hidden rounded-md border border-transparent bg-raised text-left focus-visible:outline-2 focus-visible:outline-ring',
        (pinned || lit) && 'border-brand',
      )}
    >
      <span aria-hidden className="relative block aspect-2/1 overflow-hidden bg-black">
        <img
          src={MAP_IMAGE}
          alt=""
          className="absolute max-w-none"
          style={{ width: `${100 * ZOOM}%`, left: x.start, top: y.start }}
        />
        <span
          className="absolute size-7 -translate-1/2 rounded-full border-2 border-bar bg-bar/30"
          style={{ left: x.mark, top: y.mark }}
        />
      </span>
      <span className="grid gap-2 p-3">
        <span className="flex flex-wrap items-baseline justify-between gap-x-2">
          <span className="font-medium">{name}</span>
          <Against text={c.perGame.toFixed(2)} league={league?.perGame.toFixed(2)} />
        </span>
        <span aria-hidden data-bar="" className="relative block h-bar rounded-full bg-track">
          <span
            className="bar-fill block h-full rounded-full bg-bar"
            style={{ width: `${(100 * c.perGame) / most}%` }}
          />
          {league && <LeagueLine at={(100 * league.perGame) / most} />}
        </span>
      </span>
    </button>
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
  const most = Math.max(0.01, ...rows.flatMap((c) => [c.perGame, league.get(c.id)?.perGame ?? 0]))
  const emptyPin = pinned !== null && !cells.some((c) => c.id === pinned)
  return (
    <Block
      mark="ward"
      title="Where exactly?"
      lead={
        pinned === null || emptyPin
          ? 'Point at a place to light it on both maps. Press it to pin it.'
          : 'Pinned place only. Press it again to clear.'
      }
      sub={`The busiest places on the map${area ? ' in ' + AREA_LABEL[area].toLowerCase() : ''}, busiest first, ${unitCount(games)}.`}
    >
      {emptyPin && (
        <p className="mb-3 text-muted-foreground">
          The pinned place holds none of their {noun} here, so all places are listed.
        </p>
      )}
      <ul aria-label="Busiest places" className="grid grid-cols-2 gap-2 @3xl:grid-cols-4">
        {rows.map((c) => (
          <li key={c.id}>
            <CellTile
              c={c}
              name={name(c)}
              league={league.get(c.id)}
              most={most}
              tip={valueCard(name(c), c.perGame, {
                text: (v) => v.toFixed(2),
                league: league.get(c.id)?.perGame,
                sub: `${capitalise(noun)} a game`,
                count: unitCount(games),
              })}
              pinned={c.id === pinned}
              lit={c.id === hover}
              onHover={onHover}
              onPin={onPin}
            />
          </li>
        ))}
      </ul>
      {cells.length === 0 && <Note>None of their {noun} in the chosen place.</Note>}
      {toggle}
    </Block>
  )
}
