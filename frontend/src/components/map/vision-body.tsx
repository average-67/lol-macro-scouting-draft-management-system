import { pct } from '@/lib/stats/count'
import { isSmall } from '@/lib/stats/shapes'
import { useMemo, useState } from 'react'
import type { MapOut, MapPhase } from '@/api/generated'
import { MAP_IMAGE } from '@/components/shared/champion-icon'
import { Holds } from '@/components/shared/holds'
import { Block, type Line } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { Kpi, KpiStrip } from '@/components/shared/viz'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { type Area, AREAS, areaOf } from '@/lib/map/areas'
import {
  allSpots,
  type Cell,
  cellsOf,
  type MapMode,
  MapLegend,
  MapPanel,
  RIFT_AREAS,
} from './map-explorer'
import { AreaButtons } from './map-zoom'
import { AreaShares, BusiestCells } from './vision-areas'
import { AREA_LABEL, type AreaRow, type Kind, shares, type Side } from './vision-data'
import { Minutes, When } from './vision-time'
import { gamesLabel } from '@/lib/text/format'

function areaLines(rows: AreaRow[], noun: string): Line[] {
  const top = [...rows].sort((a, b) => b.rate.count - a.rate.count)[0]
  const gap = rows
    .filter((r) => r.league !== undefined && !isSmall(r.rate))
    .map((r) => ({ ...r, diff: Math.round(pct(r.rate) - r.league!) }))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0]
  const items: Line[] = []
  const league = (r: { league?: number }) =>
    r.league !== undefined && <>, league {Math.round(r.league)}%</>
  const gapHere = gap && Math.abs(gap.diff) >= 8 ? gap : undefined
  const more = gapHere && gapHere.diff > 0 ? 'more than' : 'fewer than'
  if (top && !isSmall(top.rate)) {
    const same = gapHere?.area === top.area
    items.push({
      lead: `${top.rate.count * 2 > top.rate.total ? `Most of their ${noun} are in the ${AREA_LABEL[top.area].toLowerCase()}` : `The ${AREA_LABEL[top.area].toLowerCase()} holds the largest share of their ${noun}`}${same ? `, ${more} the league` : ''}.`,
      rest: (
        <>
          <Share share={top.rate} unit={noun} percent />
          {league(top)}
        </>
      ),
    })
    if (gapHere && !same)
      items.push({
        lead: `${gapHere.diff > 0 ? 'More' : 'Fewer'} in the ${AREA_LABEL[gapHere.area].toLowerCase()} than the league.`,
        rest: (
          <>
            <Share share={gapHere.rate} unit={noun} percent />
            {league(gapHere)}
          </>
        ),
      })
  } else if (gapHere)
    items.push({
      lead: `${gapHere.diff > 0 ? 'More' : 'Fewer'} ${noun} in the ${AREA_LABEL[gapHere.area].toLowerCase()} than the league.`,
      rest: (
        <>
          <Share share={gapHere.rate} unit={noun} percent />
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
  const all = allSpots(m)
  const rows: AreaRow[] = AREAS.map((a) => ({
    area: a,
    rate: mine.rate(a),
    league: lg.total ? (100 * lg.rate(a).count) / lg.total : undefined,
  }))
  const [area, setArea] = useState<Area | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const [pinned, setPinned] = useState<number | null>(null)
  const [zoomArea, setZoomArea] = useState<string>()
  const mineCells = useMemo(() => cellsOf(m.team, m.team_games, side), [m, side])
  const leagueCells = useMemo(() => cellsOf(m.league, m.league_games, side), [m, side])
  const mineById = useMemo(() => new Map(mineCells.map((c) => [c.id, c])), [mineCells])
  const leagueById = useMemo(() => new Map(leagueCells.map((c) => [c.id, c])), [leagueCells])
  const max = Math.max(
    0.001,
    ...mineCells.map((c) => c.perGame),
    ...leagueCells.map((c) => c.perGame),
  )
  const grid = m.team.grid
  const out = (c: Cell) => area !== null && areaOf(c.u, c.v, grid) !== area
  const pin = (id: number) => setPinned((p) => (p === id ? null : id))
  const rank = new Map(
    [...rows].sort((a, b) => b.rate.count - a.rate.count).map((r, i) => [r.area, i]),
  )
  const listed = mineCells
    .filter((c) => !out(c) && (pinned === null || c.id === pinned))
    .sort(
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
  return (
    <>
      <VerdictLines
        lines={areaLines(rows, kind.noun)}
        empty={`Their ${kind.noun} are spread like the league's: no area stands out.`}
      />
      <KpiStrip>
        {rows.map((r) => (
          <Kpi
            key={r.area}
            label={`${AREA_LABEL[r.area]}`}
            rate={r.rate}
            leaguePct={r.league}
            note={`Share of their ${kind.noun}`}
            unit={kind.noun}
          />
        ))}
      </KpiStrip>
      <Block
        className="mt-(--g)"
        mark="ward"
        title={`Where are their ${kind.noun}?`}
        sub={`${mine.total} of their ${all} ${kind.noun} in ${gamesLabel(m.team_games)} fall in the cells the map draws (${grid} by ${grid}); the maps and shares count only those. Areas are rough bands of the map; a cell across an edge is split between them. Hover a cell for its numbers, click to pin it.`}
        lead={note}
        aside={
          <>
            {kind.value === 'wards' && <Holds kind="maps_wards" />}
            <span className="ml-auto">
              <MapLegend mode={mode} max={max} noun={kind.noun} />
            </span>
          </>
        }
      >
        <When m={m} phase={phase} onPhase={onPhase} />
        <AreaButtons
          zoom={{ areas: RIFT_AREAS, area: zoomArea, setArea: setZoomArea }}
          className="mt-4"
        />
        <div className="grid items-stretch gap-(--g) xl:grid-cols-2">
          <MapPanel
            {...shared}
            title={mode === 'difference' ? 'Their gap to the league' : 'Their ' + kind.noun}
            cells={mineCells}
            other={leagueById}
            games={m.team_games}
            otherLabel="League"
            mode={mode}
            max={max}
            caption={`${mine.total} of ${all} ${kind.noun} drawn, ${gamesLabel(m.team_games)}`}
          />
          <MapPanel
            {...shared}
            title="The league"
            cells={leagueCells}
            other={mineById}
            games={m.league_games}
            otherLabel="They"
            mode={mode === 'difference' ? 'density' : mode}
            max={max}
            caption={`${lg.total} ${kind.noun} in ${gamesLabel(m.league_games)}`}
          />
        </div>
      </Block>
      <Minutes m={m} noun={kind.noun} phase={phase} />
      <div className="mt-(--g) grid items-stretch gap-(--g) xl:grid-cols-2">
        <AreaShares rows={rows} noun={kind.noun} area={area} onArea={setArea} />
        <BusiestCells
          cells={listed}
          league={leagueById}
          games={m.team_games}
          grid={grid}
          noun={kind.noun}
          area={area}
          pinned={pinned}
          hover={hover}
          onHover={setHover}
          onPin={pin}
        />
      </div>
    </>
  )
}
