import { countText, isSmall, numberOf, pct, wholePercent } from '@/lib/stats/shapes'
import { ChartKind } from '@/lib/stats/tip'
import { shareCard } from '@/lib/stats/tip-cards'
import { useMemo, useState } from 'react'
import { MapKind, type MapOut, type MapPhase } from '@/api/generated'
import { Landmarks } from '@/components/map/rift-marks'
import { MAP_IMAGE } from '@/components/shared/pictures/champion-icon'
import { Holds } from '@/components/shared/cards/holds'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { Hero } from '@/components/shared/cards/hero'
import { Block } from '@/components/shared/layout/block'
import { usePick } from '@/hooks/address/use-pick'
import { usePageSearch } from '@/hooks/data/use-teams'
import { AREAS, areaOf } from '@/lib/map/areas'
import { type HeatPoint, HeatLayer } from '@/components/map/heat/heat-layer'
import {
  type Cell,
  cellsOf,
  heatRadius,
  heatWeight,
  type MapMode,
  MapLegend,
  MapPanel,
  RIFT_AREAS,
} from '@/components/map/map-explorer'
import { AreaButtons, type SharedZoom } from '@/components/map/map-zoom'
import { AreaShares, BusiestCells } from './vision-areas'
import { AREA_LABEL, type AreaRow, type Kind, shares, type Side } from './vision-data'
import { Minutes, When } from './vision-time'
import { unitCount } from '@/lib/text/units'

const perGame = (n: number, games: number) => (n / Math.max(games, 1)).toFixed(1)

const CLEAR = 8

const areaCard = (r: AreaRow, noun: string, leagueGames: number) => ({
  ...shareCard(AREA_LABEL[r.area], r.rate, {
    unit: noun,
    sub: `Share of their ${noun}`,
  }),
  league: { value: wholePercent(r.league!), count: unitCount(leagueGames) },
  chart: {
    kind: ChartKind.bars,
    bars: [{ part: pct(r.rate), line: r.league }],
  },
})

type AreaHeroProps = {
  rows: AreaRow[]
  noun: string
  games: number
  leagueGames: number
  points: HeatPoint[]
  grid: number
}

function AreaHero({ rows, noun, games, leagueGames, points, grid }: AreaHeroProps) {
  const byCount = rows
    .filter((r) => !isSmall(r.rate))
    .toSorted((a, b) => b.rate.count - a.rate.count)
  const [top] = byCount
  const gapOf = (r: AreaRow) => (r.league === undefined ? 0 : Math.round(pct(r.rate) - r.league))
  const wide = byCount.toSorted((a, b) => Math.abs(gapOf(b)) - Math.abs(gapOf(a)))[0]
  const line = () => {
    if (!top || !wide || Math.abs(gapOf(wide)) < CLEAR)
      return `Their ${noun} are spread like the league's.`
    const more = `${gapOf(wide) > 0 ? 'more' : 'fewer'} than the league`
    return wide === top
      ? `They have ${more} here.`
      : `In the ${AREA_LABEL[wide.area].toLowerCase()} they have ${more}.`
  }
  return (
    <Hero
      mark="ward"
      title={`Top area for ${noun}`}
      lead="The area of the map that holds the largest share."
      sub={`${unitCount(games)}. Areas are rough bands of the map.`}
      name={top ? AREA_LABEL[top.area] : 'Too few to say'}
      art={
        <span className="absolute inset-y-0 right-0 aspect-square h-full [mask-image:linear-gradient(to_right,transparent,black_40%)]">
          <img src={MAP_IMAGE} alt="" className="size-full opacity-60 saturate-50" />
          <Landmarks />
          <HeatLayer points={points} max={1} radius={heatRadius(grid)} />
        </span>
      }
      stats={
        top && [
          {
            label: 'Their share',
            ...numberOf(top.rate, noun),
            league: top.league === undefined ? undefined : `league ${wholePercent(top.league)}`,
            tip: top.league === undefined ? undefined : areaCard(top, noun, leagueGames),
          },
          { label: 'A game', value: perGame(top.rate.count, games), sample: unitCount(games) },
        ]
      }
    >
      {line()}
    </Hero>
  )
}

const gamesOf = (m: MapOut, side: Side) => ({
  games: side === 'all' ? m.team_games : m.team_side_games[side],
  leagueGames: side === 'all' ? m.league_games : m.league_side_games[side],
})

function useCells(m: MapOut, side: Side) {
  const { games, leagueGames } = gamesOf(m, side)
  const mineCells = useMemo(() => cellsOf(m.team, games, side), [m, games, side])
  const leagueCells = useMemo(() => cellsOf(m.league, leagueGames, side), [m, leagueGames, side])
  const mineById = useMemo(() => new Map(mineCells.map((c) => [c.id, c])), [mineCells])
  const leagueById = useMemo(() => new Map(leagueCells.map((c) => [c.id, c])), [leagueCells])
  const max = Math.max(
    0.001,
    ...mineCells.map((c) => c.perGame),
    ...leagueCells.map((c) => c.perGame),
  )
  const points = useMemo(
    () => mineCells.map((c) => ({ u: c.u, v: c.v, w: heatWeight(c.perGame, max) })),
    [mineCells, max],
  )
  return { mineCells, leagueCells, mineById, leagueById, max, points }
}

export function Body({
  m,
  kind,
  side,
  mode,
  phase,
  onPhase,
  note,
}: {
  m: MapOut
  kind: Kind
  side: Side
  mode: MapMode
  phase?: MapPhase
  onPhase: (p?: MapPhase) => void
  note?: string
}) {
  const mine = shares(m.team, side)
  const lg = shares(m.league, side)
  const { games, leagueGames } = gamesOf(m, side)
  const rows: AreaRow[] = AREAS.map((a) => ({
    area: a,
    rate: mine.rate(a),
    league: lg.total ? (100 * lg.rate(a).count) / lg.total : undefined,
  }))
  const { area = null, cell } = usePageSearch()
  const pinned = cell === undefined ? null : Number(cell)
  const { toggle: pickArea } = usePick('area')
  const { toggle: pickCell } = usePick('cell')
  const [hover, setHover] = useState<number | null>(null)
  const [zoomArea, setZoomArea] = useState<string>()
  const { mineCells, leagueCells, mineById, leagueById, max, points } = useCells(m, side)
  const zoomFree: SharedZoom = useState()
  const grid = m.team.grid
  const out = (c: Cell) => area !== null && areaOf(c.u, c.v, grid) !== area
  const pin = (id: number) => void pickCell(String(id))
  const rank = new Map(
    [...rows].sort((a, b) => b.rate.count - a.rate.count).map((r, i) => [r.area, i]),
  )
  const inArea = mineCells.filter((c) => !out(c))
  const held = inArea.filter((c) => c.id === pinned)
  const listed = (held.length > 0 ? held : inArea).sort(
    (a, b) =>
      rank.get(areaOf(a.u, a.v, grid))! - rank.get(areaOf(b.u, b.v, grid))! || b.count - a.count,
  )
  const timed = kind.value !== MapKind.jungler
  const shared = {
    image: MAP_IMAGE,
    alt: "Summoner's Rift map",
    grid: m.team.grid,
    noun: kind.noun,
    hover,
    pinned,
    dim: out,
    onHover: setHover,
    onPin: pin,
    zoomUi: 'none' as const,
    zoomFree,
    zoomArea: [zoomArea, setZoomArea] as [string | undefined, (a?: string) => void],
  }
  return (
    <Bento page="maps">
      <Tile id="answer" span={8} tall narrow="row">
        <AreaHero
          key={`${kind.value}${side}${phase}`}
          rows={rows}
          noun={kind.noun}
          games={games}
          leagueGames={leagueGames}
          points={points}
          grid={grid}
        />
      </Tile>
      <Tile id="areas" span={4} tall narrow="row">
        <AreaShares rows={rows} noun={kind.noun} games={games} area={area} onArea={pickArea} />
      </Tile>
      <Tile id="map" span={12}>
        <Block
          mark="ward"
          title={`Map of ${kind.noun}`}
          sub={`${countText(mine.total)} ${kind.noun} on a grid of ${grid} by ${grid} cells. Areas are rough bands of the map; a cell across an edge is split between them. Point at a cell for its numbers, press to pin it.`}
          lead={note}
          test={kind.value === 'wards' && <Holds kind="maps_wards" />}
          controls={
            <>
              <When m={m} phase={phase} onPhase={onPhase} />
              <AreaButtons
                zoom={{ areas: RIFT_AREAS, area: zoomArea, setArea: setZoomArea }}
                className="mb-0"
              />
            </>
          }
        >
          <MapLegend mode={mode} max={max} noun={kind.noun} />
          <div className="grid items-stretch gap-(--g) @[54rem]:grid-cols-2">
            <MapPanel
              {...shared}
              title={mode === 'difference' ? 'Their gap to the league' : 'Their ' + kind.noun}
              cells={mineCells}
              other={leagueById}
              games={games}
              otherLabel="League"
              mode={mode}
              max={max}
              caption={`${perGame(mine.total, games)} a game`}
            />
            <MapPanel
              {...shared}
              title="The league"
              cells={leagueCells}
              other={mineById}
              games={leagueGames}
              otherLabel="They"
              mode={mode === 'difference' ? 'density' : mode}
              max={max}
              caption={`${perGame(lg.total, leagueGames)} a game`}
            />
          </div>
        </Block>
      </Tile>
      {timed && (
        <Tile id="minutes" span={12}>
          <Minutes m={m} noun={kind.noun} phase={phase} />
        </Tile>
      )}
      {timed && (
        <Tile id="cells" span={12}>
          <BusiestCells
            cells={listed}
            league={leagueById}
            games={games}
            grid={grid}
            kind={kind}
            area={area}
            pinned={pinned}
            hover={hover}
            onHover={setHover}
            onPin={pin}
          />
        </Tile>
      )}
    </Bento>
  )
}
