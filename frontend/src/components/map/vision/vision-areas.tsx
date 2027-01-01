import { Skull } from 'lucide-react'
import type { ReactNode } from 'react'
import { MapKind } from '@/api/generated'
import { Block, Note } from '@/components/shared/layout/block'
import { BarList } from '@/components/shared/charts/bars'
import { Glyph } from '@/components/shared/pictures/glyph'
import { LeagueLine } from '@/components/shared/pictures/marks'
import { useTop } from '@/components/shared/layout/use-top'
import { type Area, areaOf } from '@/lib/map/areas'
import { landmarkAt } from '@/lib/map/rift'
import { isSmall } from '@/lib/stats/shapes'
import { tipOn } from '@/lib/app/tips/tips'
import type { TipData } from '@/lib/stats/tip'
import { unitCount } from '@/lib/text/units'
import { MAP_IMAGE } from '@/components/shared/pictures/champion-icon'
import { Against } from '@/components/shared/layout/row'
import { cn } from '@/lib/utils'
import type { Cell } from '@/components/map/map-explorer'
import { AREA_LABEL, type AreaRow, type Kind } from './vision-data'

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

const MARK: Partial<Record<MapKind, ReactNode>> = {
  [MapKind.wards]: <Glyph name="ward" className="size-4.5" />,
  [MapKind.kills]: <Glyph name="sword" className="size-4.5" />,
  [MapKind.deaths]: <Skull strokeWidth={2.5} className="size-5" />,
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
  mark: ReactNode
  league?: Cell
  most: number
  tip: TipData
  pinned: boolean
  lit: boolean
  onHover: (id: number | null) => void
  onPin: (id: number) => void
}

function CellTile(props: CellTileProps) {
  const { c, name, mark, league, most, tip, pinned, lit, onHover, onPin } = props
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
          className="absolute grid size-8 -translate-1/2 place-items-center rounded-full border-[0.125rem] border-bar bg-background/85"
          style={{ left: x.mark, top: y.mark }}
        >
          {mark}
        </span>
      </span>
      <span className="grid gap-2 p-3">
        <span className="grid gap-0.5 @5xl:grid-cols-[minmax(0,1fr)_auto] @5xl:items-baseline @5xl:gap-2">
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
  kind,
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
  kind: Kind
  area: Area | null
  pinned: number | null
  hover: number | null
  onHover: (id: number | null) => void
  onPin: (id: number) => void
}) {
  const { noun } = kind
  const name = (c: Cell) => landmarkAt(c.u, c.v)
  const { rows, toggle } = useTop('cells', cells, 8)
  const most = Math.max(0.01, ...rows.flatMap((c) => [c.perGame, league.get(c.id)?.perGame ?? 0]))
  const emptyPin = pinned !== null && !cells.some((c) => c.id === pinned)
  return (
    <Block
      mark="ward"
      title="Exact spots"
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
              mark={MARK[kind.value]}
              league={league.get(c.id)}
              most={most}
              tip={{
                title: name(c),
                sub: `${AREA_LABEL[areaOf(c.u, c.v, grid)]}, ${noun} a game`,
                count: unitCount(games),
              }}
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
