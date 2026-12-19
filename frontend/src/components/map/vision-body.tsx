import { useMemo, useState } from 'react'
import type { MapOut, MapPhase } from '@/api/generated'
import { MAP_IMAGE } from '@/components/shared/champion-icon'
import { KpiStrip, type Line, Verdict } from '@/components/shared/layout'
import { RateText } from '@/components/shared/rate'
import { Kpi } from '@/components/shared/viz'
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

function areaLines(rows: AreaRow[], noun: string): Line[] {
  const top = [...rows].sort((a, b) => b.rate.x - a.rate.x)[0]
  const gap = rows
    .filter((r) => r.league !== undefined && !r.rate.thin)
    .map((r) => ({ ...r, diff: Math.round((100 * r.rate.x) / r.rate.n - r.league!) }))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0]
  const items: Line[] = []
  const league = (r: { league?: number }) =>
    r.league !== undefined && <>, league {Math.round(r.league)}%</>
  const gapHere = gap && Math.abs(gap.diff) >= 8 ? gap : undefined
  const more = gapHere && gapHere.diff > 0 ? 'more than' : 'fewer than'
  if (top && !top.rate.thin) {
    const same = gapHere?.area === top.area
    items.push({
      // "most" only when it is a majority; otherwise the largest share
      lead: `${top.rate.x * 2 > top.rate.n ? `Most of their ${noun} are in the ${AREA_LABEL[top.area].toLowerCase()}` : `The ${AREA_LABEL[top.area].toLowerCase()} holds the largest share of their ${noun}`}${same ? `, ${more} the league` : ''}.`,
      rest: (
        <>
          <RateText rate={top.rate} />
          {league(top)}
        </>
      ),
    })
    if (gapHere && !same)
      items.push({
        lead: `${gapHere.diff > 0 ? 'More' : 'Fewer'} in the ${AREA_LABEL[gapHere.area].toLowerCase()} than the league.`,
        rest: (
          <>
            <RateText rate={gapHere.rate} />
            {league(gapHere)}
          </>
        ),
      })
  } else if (gapHere)
    items.push({
      lead: `${gapHere.diff > 0 ? 'More' : 'Fewer'} ${noun} in the ${AREA_LABEL[gapHere.area].toLowerCase()} than the league.`,
      rest: (
        <>
          <RateText rate={gapHere.rate} />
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
}: {
  m: MapOut
  kind: Kind
  side: Side
  mode: MapMode
  phase?: MapPhase
  onPhase: (p?: MapPhase) => void
}) {
  const mine = shares(m.team, side, kind.noun, m.games)
  const lg = shares(m.league, side, kind.noun, m.league_games)
  const all = allSpots(m)
  const rows: AreaRow[] = AREAS.map((a) => ({
    area: a,
    rate: mine.rate(a),
    league: lg.total ? (100 * lg.rate(a).x) / lg.total : undefined,
  }))
  const [area, setArea] = useState<Area | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const [pinned, setPinned] = useState<number | null>(null)
  const [zoomArea, setZoomArea] = useState<string>()
  const mineCells = useMemo(() => cellsOf(m.team, m.games, side), [m, side])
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
  // grouped by area, busiest area first, so each area name is printed once
  const rank = new Map([...rows].sort((a, b) => b.rate.x - a.rate.x).map((r, i) => [r.area, i]))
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
      <Verdict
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
          />
        ))}
      </KpiStrip>
      <p className="mt-2 text-label text-faint">
        {mine.total} of their {all} {kind.noun} in {m.games} games fall in the cells the map draws,
        map cells {grid} by {grid}, and the maps and shares count only those. Areas are rough bands
        of the map image; a cell across a band edge is split between them.
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <MapLegend mode={mode} max={max} noun={kind.noun} />
        <span className="text-label text-faint">
          Hover a cell for its numbers, click to pin it.
          {m.evidence === 'estimated' && ' Ward spots are estimated.'}
        </span>
      </div>
      <When m={m} noun={kind.noun} phase={phase} onPhase={onPhase} />
      <AreaButtons
        zoom={{ areas: RIFT_AREAS, area: zoomArea, setArea: setZoomArea }}
        className="mt-4"
      />
      <div className="grid items-stretch gap-4 xl:grid-cols-2">
        <MapPanel
          {...shared}
          title={mode === 'difference' ? 'Their gap to the league' : 'Their ' + kind.noun}
          cells={mineCells}
          other={leagueById}
          games={m.games}
          otherLabel="League"
          mode={mode}
          max={max}
          caption={`${mine.total} of ${all} ${kind.noun} drawn, ${m.games} games`}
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
          caption={`${lg.total} ${kind.noun} in ${m.league_games} games`}
        />
      </div>
      <Minutes m={m} noun={kind.noun} phase={phase} />
      <div className="mt-[18px] grid items-stretch gap-[18px] xl:grid-cols-2">
        <AreaShares rows={rows} noun={kind.noun} area={area} onArea={setArea} />
        <BusiestCells
          cells={listed}
          league={leagueById}
          games={m.games}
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
