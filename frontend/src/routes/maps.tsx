import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import type { MapKind, MapLayer, MapOut, Rate } from '@/api/generated'
import { useMaps } from '@/api/generated'
import { Card, EmptyState } from '@/components/scout/section'
import { Kpi, KpiStrip, Limited, Segmented, TableWrap, VerdictBand } from '@/components/scout/viz'
import { type Cell, cellsOf, type MapMode, MapLegend, MapPanel } from '@/components/scout/map-explorer'
import { RateText } from '@/components/scout/rate'
import { LolFilters } from '@/components/scout/lol-filters'
import { PageHead, Status } from '@/components/scout/shell'
import { windowLabel } from '@/lib/window'

export const Route = createFileRoute('/maps')({ component: Maps })

// shortcut: one pinned Data Dragon version, same as champion icons.
const MAP_IMAGE = 'https://ddragon.leagueoflegends.com/cdn/16.24.1/img/map/map11.png'

const KINDS: { value: MapKind; label: string; noun: string; sub: string }[] = [
  { value: 'wards', label: 'Control wards', noun: 'control wards', sub: 'Where they place control wards. Positions are estimated from control wards leaving the inventory.' },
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

/** Rough areas of the map image: blue base bottom-left, red base top-right. A heuristic on cell centres, not game data. */
const AREAS = ['top', 'mid', 'bot', 'jungle', 'base'] as const
const AREA_LABEL = { top: 'Top lane side', mid: 'Mid lane', bot: 'Bot lane side', jungle: 'Jungle and river', base: 'Bases' } as const
type Area = (typeof AREAS)[number]
const areaOf = (u: number, v: number): Area => {
  if ((u < 0.25 && v > 0.75) || (u > 0.75 && v < 0.25)) return 'base'
  if (u < 0.25 || v < 0.25) return 'top'
  if (u > 0.75 || v > 0.75) return 'bot'
  if (Math.abs(u + v - 1) < 0.2) return 'mid'
  return 'jungle'
}

function dotsOf(layer: MapLayer, side: Side) {
  const ci = layer.columns.indexOf('count')
  const si = layer.columns.indexOf('side')
  const names = layer.names.side as string[]
  return layer.rows.flatMap((row, i) => {
    const s = names[row[si]] as 'blue' | 'red'
    return side === 'all' || side === s ? [{ s, count: row[ci], u: layer.u?.[i] ?? 0, v: layer.v?.[i] ?? 0 }] : []
  })
}

function shares(layer: MapLayer, side: Side): { rate: (a: Area) => Rate; total: number } {
  const dots = dotsOf(layer, side)
  const total = dots.reduce((a, d) => a + d.count, 0)
  return { total, rate: (a) => ({ x: dots.filter((d) => areaOf(d.u, d.v) === a).reduce((t, d) => t + d.count, 0), n: total, unit: 'spots' as Rate['unit'], hidden: false, low: null, high: null, thin: total < 8 }) }
}

function Maps() {
  const search = Route.useSearch()
  const { team, window } = search
  const navigate = useNavigate()
  const [kind, setKind] = useState<MapKind>('wards')
  const [side, setSide] = useState<Side>('all')
  const [mode, setMode] = useState<MapMode>('density')
  const q = useMaps(team, kind, { window })
  const m = q.data?.status === 200 ? q.data.data : undefined
  const info = KINDS.find((k) => k.value === kind)!
  return (
    <>
      <PageHead answer={m?.window}>
        <Segmented label="Kind" options={KINDS} value={kind} onChange={setKind} />
        <Segmented label="Side" options={SIDES} value={side} onChange={setSide} />
        <Segmented label="View" options={MODES} value={mode} onChange={setMode} />
      </PageHead>
      <LolFilters kinds={['window']} answer={m?.window} />
      <Status pending={q.isPending} res={q.data} />
      {m && m.team.rows.length === 0 && (
        <EmptyState
          what={`No cell has 8+ ${info.noun} in ${m.window?.games ?? 'these'} games`}
          why={`A map cell needs 8 ${info.noun} to be drawn, and none does in ${windowLabel(m.window?.value ?? window ?? '')}. Use a wider window, such as a season or All games.`}
          remove={[{ label: 'Show all games', run: () => navigate({ to: '.', search: { ...search, window: 'all' } }) }]}
        />
      )}
      {m && m.team.rows.length > 0 && <Body m={m} kind={info} side={side} mode={mode} />}
    </>
  )
}

function Body({ m, kind, side, mode }: { m: MapOut; kind: (typeof KINDS)[number]; side: Side; mode: MapMode }) {
  const mine = shares(m.team, side)
  const lg = shares(m.league, side)
  const rows = AREAS.map((a) => ({ area: a, rate: mine.rate(a), league: lg.total ? (100 * lg.rate(a).x) / lg.total : undefined }))
  const top = [...rows].sort((a, b) => b.rate.x - a.rate.x)[0]
  const gap = rows.filter((r) => r.league !== undefined && !r.rate.thin).map((r) => ({ ...r, diff: Math.round((100 * r.rate.x) / r.rate.n - r.league!) })).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0]
  const items: { lead: string; rest?: React.ReactNode }[] = []
  const league = (r: { league?: number }) => r.league !== undefined && <>, league {Math.round(r.league)}%</>
  const gapHere = gap && Math.abs(gap.diff) >= 8 ? gap : undefined
  const more = gapHere && gapHere.diff > 0 ? 'more than' : 'fewer than'
  if (top && !top.rate.thin) {
    const same = gapHere?.area === top.area
    items.push({
      lead: `Most of their ${kind.noun} are in the ${AREA_LABEL[top.area].toLowerCase()}${same ? `, ${more} the league` : ''}.`,
      rest: <><RateText rate={top.rate} />{league(top)}</>,
    })
    if (gapHere && !same)
      items.push({ lead: `${gapHere.diff > 0 ? 'More' : 'Fewer'} in the ${AREA_LABEL[gapHere.area].toLowerCase()} than the league.`, rest: <><RateText rate={gapHere.rate} />{league(gapHere)}</> })
  } else if (gapHere) items.push({ lead: `${gapHere.diff > 0 ? 'More' : 'Fewer'} ${kind.noun} in the ${AREA_LABEL[gapHere.area].toLowerCase()} than the league.`, rest: <><RateText rate={gapHere.rate} />{league(gapHere)}</> })
  const [area, setArea] = useState<Area | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const [pinned, setPinned] = useState<number | null>(null)
  const mineCells = useMemo(() => cellsOf(m.team, m.games, side), [m, side])
  const leagueCells = useMemo(() => cellsOf(m.league, m.league_games, side), [m, side])
  const mineById = useMemo(() => new Map(mineCells.map((c) => [c.id, c])), [mineCells])
  const leagueById = useMemo(() => new Map(leagueCells.map((c) => [c.id, c])), [leagueCells])
  const max = Math.max(0.001, ...mineCells.map((c) => c.perGame), ...leagueCells.map((c) => c.perGame))
  const out = (c: Cell) => area !== null && areaOf(c.u, c.v) !== area
  const pin = (id: number) => setPinned((p) => (p === id ? null : id))
  const listed = mineCells.filter((c) => !out(c) && (pinned === null || c.id === pinned)).sort((a, b) => b.count - a.count)
  const shared = { image: MAP_IMAGE, alt: "Summoner's Rift map", grid: m.team.grid, noun: kind.noun, hover, pinned, dim: out, onHover: setHover, onPin: pin }
  return (
    <>
      <VerdictBand items={items} empty={`Their ${kind.noun} are spread like the league's: no area stands out.`} />
      <KpiStrip>
        {rows.map((r) => (
          <Kpi key={r.area} label={`${AREA_LABEL[r.area]}`} rate={r.rate} leaguePct={r.league} note={`Share of their ${kind.noun}`} />
        ))}
      </KpiStrip>
      <p className="mt-2 text-label text-faint">
        {mine.total} {kind.noun} in {m.games} games, cells with 8+ spots only. Areas are rough bands of the map image.
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <MapLegend mode={mode} max={max} noun={kind.noun} />
        <span className="text-label text-faint">
          Hover a cell for its numbers, click to pin it. Only cells with 8+ spots are drawn.{m.estimated && ' Ward spots are estimated.'}
        </span>
      </div>
      <div className="mt-4 grid items-stretch gap-4 xl:grid-cols-2">
        <MapPanel {...shared} title={mode === 'difference' ? 'Their gap to the league' : 'Their ' + kind.noun} cells={mineCells} other={leagueById} games={m.games} otherLabel="League" mode={mode} max={max} caption={`${mine.total} ${kind.noun} in ${m.games} games`} />
        <MapPanel {...shared} title="The league" cells={leagueCells} other={mineById} games={m.league_games} otherLabel="They" mode={mode === 'difference' ? 'density' : mode} max={max} caption={`${lg.total} ${kind.noun} in ${m.league_games} games`} />
      </div>

      <div className="mt-4 grid items-stretch gap-4 xl:grid-cols-2">
        <Card title="Which area do they favour?" sub={`Share of their ${kind.noun} by area; the tick is the league's share. Click an area to filter the map and the list.`}>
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
                    <span className="absolute inset-y-0 left-0 bg-chart-1" style={{ width: `${r.rate.n ? (100 * r.rate.x) / r.rate.n : 0}%` }} />
                    {r.league !== undefined && <span className="absolute -top-1 h-4 w-0.5 bg-brand" style={{ left: `${r.league}%` }} title={`League ${Math.round(r.league)}%`} />}
                  </span>
                  <RateText rate={r.rate} className="text-right" />
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Where exactly?" sub={`Busiest map cells${area ? ' in ' + AREA_LABEL[area].toLowerCase() : ''}${pinned !== null ? ', pinned cell only (click it again to clear)' : ''}. Hover a row to light its cell on both maps.`}>
          <TableWrap>
            <table className="w-full min-w-[420px] border-collapse">
              <thead>
                <tr className="border-b border-border text-left text-label text-muted-foreground">
                  <th className="py-1.5 font-medium">Area</th>
                  <th className="py-1.5 text-right font-medium">{kind.noun} / games</th>
                  <th className="py-1.5 text-right font-medium">Per game</th>
                  <th className="py-1.5 text-right font-medium">League per game</th>
                  <th className="py-1.5 text-right font-medium">Blue / red</th>
                </tr>
              </thead>
              <tbody>
                <Limited items={listed} limit={8} cols={5}>
                  {(c) => (
                    <tr
                      key={c.id}
                      className={`row-live h-9 cursor-pointer border-b border-border ${c.id === pinned || c.id === hover ? 'bg-accent' : ''}`}
                      onMouseEnter={() => setHover(c.id)}
                      onMouseLeave={() => setHover(null)}
                      onClick={() => pin(c.id)}
                    >
                      <td>{AREA_LABEL[areaOf(c.u, c.v)]}</td>
                      <td className="text-right tabular-nums">
                        {c.count}/{m.games}
                      </td>
                      <td className="text-right tabular-nums">{c.perGame.toFixed(2)}</td>
                      <td className="text-right tabular-nums">{leagueById.get(c.id) ? leagueById.get(c.id)!.perGame.toFixed(2) : 'under 8 spots'}</td>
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
