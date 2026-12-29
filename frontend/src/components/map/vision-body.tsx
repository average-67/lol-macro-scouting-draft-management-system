import { countText, isSmall, pct, shareText, wholePercent } from '@/lib/stats/shapes'
import { useMemo, useState } from 'react'
import type { MapOut, MapPhase } from '@/api/generated'
import { MAP_IMAGE } from '@/components/shared/champion-icon'
import { Holds } from '@/components/shared/holds'
import { Block, Grid2, type Line, Verdict } from '@/components/shared/layout'
import { usePick } from '@/hooks/use-pick'
import { usePageSearch } from '@/hooks/use-teams'
import { AREAS, areaOf } from '@/lib/map/areas'
import { type Cell, cellsOf, type MapMode, MapLegend, MapPanel, RIFT_AREAS } from './map-explorer'
import { AreaButtons } from './map-zoom'
import { AreaShares, BusiestCells } from './vision-areas'
import { AREA_LABEL, type AreaRow, type Kind, shares, type Side } from './vision-data'
import { Minutes, When } from './vision-time'
import { unitCount } from '@/lib/text/units'

const perGame = (n: number, games: number) => (n / Math.max(games, 1)).toFixed(1)

function areaLines(rows: AreaRow[], noun: string, games: number): Line[] {
  const mean = (s: AreaRow['rate']) => (
    <>
      {shareText(s, noun)}, {perGame(s.count, games)} a game
    </>
  )
  const top = [...rows].sort((a, b) => b.rate.count - a.rate.count)[0]
  const gap = rows
    .filter((r) => r.league !== undefined && !isSmall(r.rate))
    .map((r) => ({ ...r, diff: Math.round(pct(r.rate) - r.league!) }))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0]
  const items: Line[] = []
  const league = (r: { league?: number }) =>
    r.league !== undefined && (
      <>
        , the league {wholePercent(r.league)}. {unitCount(games)}.
      </>
    )
  const gapHere = gap && Math.abs(gap.diff) >= 8 ? gap : undefined
  const more = gapHere && gapHere.diff > 0 ? 'more than' : 'fewer than'
  if (top && !isSmall(top.rate)) {
    const same = gapHere?.area === top.area
    items.push({
      lead: `${top.rate.count * 2 > top.rate.total ? `Most of their ${noun} are in the ${AREA_LABEL[top.area].toLowerCase()}` : `The ${AREA_LABEL[top.area].toLowerCase()} holds the largest share of their ${noun}`}${same ? `, ${more} the league` : ''}.`,
      rest: (
        <>
          {mean(top.rate)}
          {league(top)}
        </>
      ),
    })
    if (gapHere && !same)
      items.push({
        lead: `${gapHere.diff > 0 ? 'More' : 'Fewer'} in the ${AREA_LABEL[gapHere.area].toLowerCase()} than the league.`,
        rest: (
          <>
            {mean(gapHere.rate)}
            {league(gapHere)}
          </>
        ),
      })
  } else if (gapHere)
    items.push({
      lead: `${gapHere.diff > 0 ? 'More' : 'Fewer'} ${noun} in the ${AREA_LABEL[gapHere.area].toLowerCase()} than the league.`,
      rest: (
        <>
          {mean(gapHere.rate)}
          {league(gapHere)}
        </>
      ),
    })
  return items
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
  const games = side === 'all' ? m.team_games : m.team_side_games[side]
  const leagueGames = side === 'all' ? m.league_games : m.league_side_games[side]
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
  const mineCells = useMemo(() => cellsOf(m.team, games, side), [m, games, side])
  const leagueCells = useMemo(() => cellsOf(m.league, leagueGames, side), [m, leagueGames, side])
  const mineById = useMemo(() => new Map(mineCells.map((c) => [c.id, c])), [mineCells])
  const leagueById = useMemo(() => new Map(leagueCells.map((c) => [c.id, c])), [leagueCells])
  const max = Math.max(
    0.001,
    ...mineCells.map((c) => c.perGame),
    ...leagueCells.map((c) => c.perGame),
  )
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
    zoomArea: [zoomArea, setZoomArea] as [string | undefined, (a?: string) => void],
  }
  const [line, ...more] = areaLines(rows, kind.noun, games)
  return (
    <>
      <Verdict
        line={line}
        more={more}
        empty={`Their ${kind.noun} are spread like the league's: no area stands out.`}
      />
      <Block
        className="mt-(--g)"
        mark="ward"
        title={`Where are their ${kind.noun}?`}
        sub={`${countText(mine.total)} ${kind.noun} on a grid of ${grid} by ${grid} cells. Areas are rough bands of the map; a cell across an edge is split between them. Point at a cell for its numbers, press to pin it.`}
        lead={note}
        aside={kind.value === 'wards' && <Holds kind="maps_wards" />}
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
        <div className="grid items-stretch gap-(--g) xl:grid-cols-2">
          <MapPanel
            {...shared}
            title={mode === 'difference' ? 'Their gap to the league' : 'Their ' + kind.noun}
            cells={mineCells}
            other={leagueById}
            games={games}
            otherLabel="League"
            mode={mode}
            max={max}
            caption={`${perGame(mine.total, games)} a game, ${unitCount(games)}`}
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
            caption={`${perGame(lg.total, leagueGames)} a game, ${unitCount(leagueGames)}`}
          />
        </div>
      </Block>
      <Grid2>
        <AreaShares rows={rows} noun={kind.noun} games={games} area={area} onArea={pickArea} />
        <Minutes m={m} noun={kind.noun} phase={phase} />
      </Grid2>
      <BusiestCells
        cells={listed}
        league={leagueById}
        games={games}
        grid={grid}
        noun={kind.noun}
        area={area}
        pinned={pinned}
        hover={hover}
        onHover={setHover}
        onPin={pin}
      />
    </>
  )
}
