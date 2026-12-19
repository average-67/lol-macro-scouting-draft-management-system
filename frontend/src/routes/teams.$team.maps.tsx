import { createFileRoute } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import type { MapKind, MapLayer, MapOut, MapPhase, Rate } from '@/api/generated'
import { useMaps } from '@/api/generated'
import { MAP_IMAGE } from '@/components/shared/champion-icon'
import { Card, EmptyState } from '@/components/legacy/section'
import { Kpi, KpiStrip, Limited, Segmented, TableWrap, VerdictBand } from '@/components/legacy/viz'
import {
  allSpots,
  type Cell,
  cellsOf,
  type MapMode,
  MapLegend,
  MapPanel,
  RIFT_AREAS,
} from '@/components/map/map-explorer'
import { AreaButtons } from '@/components/map/map-zoom'
import { cn } from '@/lib/utils'
import { RateText } from '@/components/legacy/rate'
import { LolFilters } from '@/components/legacy/lol-filters'
import { PageHead, Status } from '@/components/legacy/page-head'
import { useLegacyNavigate, useLegacySearch } from '@/hooks/use-legacy-search'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { windowLabel } from '@/lib/nav/window'
import { type Area, AREAS, areaCounts, areaOf } from '@/lib/map/areas'

export const Route = createFileRoute('/teams/$team/maps')({
  validateSearch: pageSearch(...PAGE_KEYS.maps),
  component: Maps,
})

const KINDS: { value: MapKind; label: string; noun: string; sub: string }[] = [
  {
    value: 'wards',
    label: 'Control wards',
    noun: 'control wards',
    sub: 'Where they place control wards. Positions are estimated from control wards leaving the inventory.',
  },
  { value: 'kills', label: 'Kills', noun: 'kills', sub: 'Where their players get kills' },
  { value: 'deaths', label: 'Deaths', noun: 'deaths', sub: 'Where their players die' },
]
const SIDES = [
  { value: 'all', label: 'Both sides' },
  { value: 'blue', label: 'Blue side' },
  { value: 'red', label: 'Red side' },
] as const

type Side = (typeof SIDES)[number]['value']
const MODES: { value: MapMode; label: string }[] = [
  { value: 'density', label: 'Heatmap' },
  { value: 'dots', label: 'Dots' },
  { value: 'difference', label: 'Vs league' },
]

const AREA_LABEL = {
  top: 'Top lane side',
  mid: 'Mid lane',
  bot: 'Bot lane side',
  jungle: 'Jungle and river',
  base: 'Bases',
} as const

const PHASES: { value: MapPhase; label: string; span: string }[] = [
  { value: 'laning', label: 'Laning', span: '0 to 14 min' },
  { value: 'mid', label: 'Mid game', span: '14 to 25 min' },
  { value: 'late', label: 'Late game', span: '25 min on' },
]

/** When in the game: the whole game or one phase, each with its share of the team's spots; a phase with no cell is greyed with the reason under the control. */
function When({
  m,
  noun,
  phase,
  onPhase,
}: {
  m: MapOut
  noun: string
  phase?: MapPhase
  onPhase: (p?: MapPhase) => void
}) {
  const phases = m.phases ?? []
  if (phases.length === 0) return null
  const total = phases.reduce((a, p) => a + p.spots, 0)
  const off = phases.filter((p) => p.cells_kept === 0)
  const btn = (on: boolean, disabled?: boolean) =>
    cn(
      'flex min-h-6 flex-col items-start rounded-md border px-2.5 py-1 text-left text-label focus-visible:outline-2 focus-visible:outline-ring',
      on
        ? 'border-brand bg-accent-tint text-foreground'
        : 'border-border text-muted-foreground hover:border-input hover:text-foreground',
      disabled && 'cursor-not-allowed opacity-45 hover:border-border hover:text-muted-foreground',
    )
  return (
    <div
      role="group"
      aria-label="When in the game"
      className="mt-4 flex flex-wrap items-center gap-1.5"
    >
      <span className="mr-1 text-label text-muted-foreground">When</span>
      <button
        type="button"
        aria-pressed={!phase}
        onClick={() => onPhase(undefined)}
        className={btn(!phase)}
      >
        <span className="font-medium">Whole game</span>
        <span className="xn">
          {total}/{total} {noun}
        </span>
      </button>
      {PHASES.map((x) => {
        const p = phases.find((y) => y.phase === x.value)
        const disabled = !p || p.cells_kept === 0
        return (
          <button
            key={x.value}
            type="button"
            aria-pressed={phase === x.value}
            aria-disabled={disabled}
            aria-describedby={disabled ? 'when-why' : undefined}
            onClick={() => !disabled && onPhase(x.value)}
            className={btn(phase === x.value, disabled)}
          >
            <span className="font-medium">
              {x.label}, {x.span}
            </span>
            <span className="xn">
              {p?.spots ?? 0}/{total} {noun}
            </span>
          </button>
        )
      })}
      {off.length > 0 && (
        <p id="when-why" className="basis-full text-caption text-faint">
          {off.map((p) => PHASES.find((x) => x.value === p.phase)?.label).join(', ')}: none of their{' '}
          {noun} fall in this part of the game, so there is nothing to draw. A wider window may have
          some.
        </p>
      )}
    </div>
  )
}

/** The team's spots per minute of the game, the chosen phase lit; display only (the phase control above picks). */
function Minutes({ m, noun, phase }: { m: MapOut; noun: string; phase?: MapPhase }) {
  const minutes = m.minutes ?? []
  if (minutes.length === 0) return null
  const total = minutes.reduce((a, x) => a + x.spots, 0)
  const top = Math.max(1, ...minutes.map((x) => x.spots))
  const peak = minutes.find((x) => x.spots === top)!
  const last = minutes[minutes.length - 1].minute
  const p = m.phases?.find((x) => x.phase === phase)
  const lit = (minute: number) =>
    !p || (minute * 60 >= p.from_s && (p.to_s == null || minute * 60 < p.to_s))
  return (
    <figure className="mt-4 rounded-lg border border-border bg-card p-4 shadow-1">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 text-label">
        <span className="font-medium">Their {noun} by minute of the game</span>
        <span className="xn">
          Most at minute {peak.minute}: {peak.spots}/{total} {noun}
        </span>
      </figcaption>
      <div
        role="img"
        aria-label={`${noun} per minute from minute ${minutes[0].minute} to ${last}; most at minute ${peak.minute}, ${peak.spots} of ${total}.`}
        className="mt-3 flex h-16 items-end gap-px"
      >
        {minutes.map((x) => (
          <span
            key={x.minute}
            title={`Minute ${x.minute}: ${x.spots}/${total} ${noun}`}
            className={cn(
              'min-w-0 flex-1 rounded-t-[2px]',
              lit(x.minute) ? 'bg-chart-1' : 'bg-track',
            )}
            style={{ height: `${Math.max(4, (100 * x.spots) / top)}%` }}
          />
        ))}
      </div>
      <ul className="sr-only">
        {minutes.map((x) => (
          <li key={x.minute}>
            Minute {x.minute}: {x.spots} of {total} {noun}
          </li>
        ))}
      </ul>
      <div className="mt-1 flex justify-between text-caption text-faint">
        <span>{minutes[0].minute} min</span>
        <span>{last} min</span>
      </div>
      <p className="mt-1 text-caption text-faint">
        Every minute with one of their {noun} is counted, over all {m.games} games.
      </p>
    </figure>
  )
}

function dotsOf(layer: MapLayer, side: Side) {
  const ci = layer.columns.indexOf('count')
  const si = layer.columns.indexOf('side')
  const names = layer.names.side as string[]
  return layer.rows.flatMap((row, i) => {
    const s = names[row[si]] as 'blue' | 'red'
    return side === 'all' || side === s
      ? [{ s, count: row[ci], u: layer.u?.[i] ?? 0, v: layer.v?.[i] ?? 0 }]
      : []
  })
}

/** Shares by area of the drawn cells, each cell's count split by the part of its square in the area and rounded so the areas add up to the total; with fewer than 8 games or spots there is no verdict. */
function shares(
  layer: MapLayer,
  side: Side,
  noun: string,
  games: number,
): { rate: (a: Area) => Rate; total: number } {
  const dots = dotsOf(layer, side)
  const total = dots.reduce((a, d) => a + d.count, 0)
  const x = areaCounts(dots, layer.grid)
  return {
    total,
    rate: (a) => ({
      x: x[a],
      n: total,
      unit: noun as Rate['unit'],
      low: null,
      high: null,
      thin: total < 8 || games < 8,
    }),
  }
}

function Maps() {
  const search = useLegacySearch()
  const { team, window } = search
  const go = useLegacyNavigate()
  const [kind, setKind] = useState<MapKind>('wards')
  const [side, setSide] = useState<Side>('all')
  const [mode, setMode] = useState<MapMode>('density')
  const [phase, setPhase] = useState<MapPhase>()
  const q = useMaps(team, kind, { window, phase })
  const m = q.data?.status === 200 ? q.data.data : undefined
  const info = KINDS.find((k) => k.value === kind)!
  const when = PHASES.find((x) => x.value === phase)
  return (
    <>
      <PageHead answer={m?.scope}>
        <Segmented label="Kind" options={KINDS} value={kind} onChange={setKind} />
        <Segmented label="Side" options={SIDES} value={side} onChange={setSide} />
        <Segmented label="View" options={MODES} value={mode} onChange={setMode} />
      </PageHead>
      <LolFilters kinds={['window']} answer={m?.scope} />
      <Status pending={q.isPending} res={q.data} />
      {m && m.team.rows.length === 0 && phase && (
        <EmptyState
          what={`No ${info.noun} of theirs in ${when!.label.toLowerCase()} in ${m.scope.played} games`}
          why={`No map cell holds one of their ${info.noun} in ${when!.label.toLowerCase()} (${when!.span}) in ${windowLabel(m.scope.window)}.`}
          remove={[{ label: 'Show the whole game', run: () => setPhase(undefined) }]}
        />
      )}
      {m && m.team.rows.length === 0 && !phase && (
        <EmptyState
          what={`No ${info.noun} of theirs on the map in ${m.scope.played} games`}
          why={`No map cell holds one of their ${info.noun} in ${windowLabel(m.scope.window)}. Use a wider window, such as a season or All games.`}
          remove={[
            {
              label: 'Show all games',
              run: () => go({ ...search, window: 'all' }),
            },
          ]}
        />
      )}
      {m && m.team.rows.length > 0 && (
        <Body m={m} kind={info} side={side} mode={mode} phase={phase} onPhase={setPhase} />
      )}
    </>
  )
}

function Body({
  m,
  kind,
  side,
  mode,
  phase,
  onPhase,
}: {
  m: MapOut
  kind: (typeof KINDS)[number]
  side: Side
  mode: MapMode
  phase?: MapPhase
  onPhase: (p?: MapPhase) => void
}) {
  const mine = shares(m.team, side, kind.noun, m.games)
  const lg = shares(m.league, side, kind.noun, m.league_games)
  const all = allSpots(m)
  const rows = AREAS.map((a) => ({
    area: a,
    rate: mine.rate(a),
    league: lg.total ? (100 * lg.rate(a).x) / lg.total : undefined,
  }))
  const top = [...rows].sort((a, b) => b.rate.x - a.rate.x)[0]
  const gap = rows
    .filter((r) => r.league !== undefined && !r.rate.thin)
    .map((r) => ({ ...r, diff: Math.round((100 * r.rate.x) / r.rate.n - r.league!) }))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0]
  const items: { lead: string; rest?: React.ReactNode }[] = []
  const league = (r: { league?: number }) =>
    r.league !== undefined && <>, league {Math.round(r.league)}%</>
  const gapHere = gap && Math.abs(gap.diff) >= 8 ? gap : undefined
  const more = gapHere && gapHere.diff > 0 ? 'more than' : 'fewer than'
  if (top && !top.rate.thin) {
    const same = gapHere?.area === top.area
    items.push({
      // "most" only when it is a majority; otherwise the largest share
      lead: `${top.rate.x * 2 > top.rate.n ? `Most of their ${kind.noun} are in the ${AREA_LABEL[top.area].toLowerCase()}` : `The ${AREA_LABEL[top.area].toLowerCase()} holds the largest share of their ${kind.noun}`}${same ? `, ${more} the league` : ''}.`,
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
      lead: `${gapHere.diff > 0 ? 'More' : 'Fewer'} ${kind.noun} in the ${AREA_LABEL[gapHere.area].toLowerCase()} than the league.`,
      rest: (
        <>
          <RateText rate={gapHere.rate} />
          {league(gapHere)}
        </>
      ),
    })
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
      <VerdictBand
        items={items}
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

      <div className="mt-4 grid items-stretch gap-4 xl:grid-cols-2">
        <Card
          title="Which area do they favour?"
          sub={`Share of their ${kind.noun} by area; the tick is the league's share. Click an area to filter the map and the list.`}
        >
          <ul className="space-y-2.5">
            {rows.map((r) => (
              <li key={r.area}>
                <button
                  type="button"
                  aria-pressed={area === r.area}
                  onClick={() => setArea(area === r.area ? null : r.area)}
                  className={`grid w-full grid-cols-[minmax(0,8rem)_1fr_11rem] items-center gap-3 rounded-md px-1 py-0.5 text-left hover:bg-accent ${area === r.area ? 'bg-accent' : ''}`}
                >
                  <span>{AREA_LABEL[r.area]}</span>
                  <span className="relative h-2 rounded-[2px] bg-track">
                    <span
                      className="absolute inset-y-0 left-0 bg-chart-1"
                      style={{ width: `${r.rate.n ? (100 * r.rate.x) / r.rate.n : 0}%` }}
                    />
                    {r.league !== undefined && (
                      <span
                        className="absolute -top-1 h-4 w-0.5 bg-foreground"
                        style={{ left: `${r.league}%` }}
                        title={`League ${Math.round(r.league)}%`}
                      />
                    )}
                  </span>
                  <RateText rate={r.rate} className="text-right" />
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <Card
          title="Where exactly?"
          sub={`Busiest map cells${area ? ' in ' + AREA_LABEL[area].toLowerCase() : ''}${pinned !== null ? ', pinned cell only (click it again to clear)' : ''}. Hover a row to light its cell on both maps.`}
        >
          <TableWrap>
            <table className="w-full min-w-[420px] border-collapse">
              <thead>
                <tr className="border-b border-border text-left text-label text-muted-foreground">
                  <th className="py-1.5 font-medium">Area</th>
                  <th
                    className="py-1.5 font-medium"
                    title="Across from the left edge and down from the top of the map image"
                  >
                    Cell, % across and down
                  </th>
                  <th className="py-1.5 text-right font-medium">{kind.noun} / games</th>
                  <th className="py-1.5 text-right font-medium">Per game</th>
                  <th className="py-1.5 text-right font-medium">League per game</th>
                  <th className="py-1.5 text-right font-medium">Blue / red</th>
                </tr>
              </thead>
              <tbody>
                <Limited items={listed} limit={8} cols={6}>
                  {(c, i) => (
                    <tr
                      key={c.id}
                      className={`row-live h-9 cursor-pointer border-b border-border ${c.id === pinned || c.id === hover ? 'bg-accent' : ''}`}
                      onMouseEnter={() => setHover(c.id)}
                      onMouseLeave={() => setHover(null)}
                      onClick={() => pin(c.id)}
                    >
                      <td>
                        {i > 0 &&
                        areaOf(listed[i - 1].u, listed[i - 1].v, grid) ===
                          areaOf(c.u, c.v, grid) ? (
                          <span className="sr-only">{AREA_LABEL[areaOf(c.u, c.v, grid)]}</span>
                        ) : (
                          AREA_LABEL[areaOf(c.u, c.v, grid)]
                        )}
                      </td>
                      <td className="whitespace-nowrap text-muted-foreground tabular-nums">
                        {Math.round(c.u * 100)}, {Math.round(c.v * 100)}
                      </td>
                      <td className="text-right tabular-nums">
                        {c.count}/{m.games}
                      </td>
                      <td className="text-right tabular-nums">{c.perGame.toFixed(2)}</td>
                      <td className="text-right tabular-nums">
                        {leagueById.get(c.id)
                          ? leagueById.get(c.id)!.perGame.toFixed(2)
                          : 'no league spots'}
                      </td>
                      <td className="text-right tabular-nums text-muted-foreground">
                        {c.bySide.blue} / {c.bySide.red}
                      </td>
                    </tr>
                  )}
                </Limited>
              </tbody>
            </table>
          </TableWrap>
        </Card>
      </div>
    </>
  )
}
