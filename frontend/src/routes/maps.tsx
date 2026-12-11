import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import type { MapKind, MapLayer, MapOut, Rate } from '@/api/generated'
import { useMaps } from '@/api/generated'
import { Card, Grid2 } from '@/components/scout/section'
import { BarRows, Kpi, KpiStrip, Segmented, VerdictBand } from '@/components/scout/viz'
import { RateText } from '@/components/scout/rate'
import { PageHead, Status } from '@/components/scout/shell'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/maps')({ component: Maps })

// shortcut: one pinned Data Dragon version, same as champion icons.
const MAP_IMAGE = 'https://ddragon.leagueoflegends.com/cdn/16.24.1/img/map/map11.png'

const KINDS: { value: MapKind; label: string; noun: string; sub: string }[] = [
  { value: 'wards', label: 'Wards', noun: 'wards', sub: 'Where they place wards. Positions are estimated from control wards leaving the inventory.' },
  { value: 'kills', label: 'Kills', noun: 'kills', sub: 'Where their players get kills' },
  { value: 'deaths', label: 'Deaths', noun: 'deaths', sub: 'Where their players die' },
]
const SIDES = [
  { value: 'all', label: 'Both sides' },
  { value: 'blue', label: 'Blue side' },
  { value: 'red', label: 'Red side' },
] as const

type Side = (typeof SIDES)[number]['value']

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
  const { team, window } = Route.useSearch()
  const [kind, setKind] = useState<MapKind>('wards')
  const [side, setSide] = useState<Side>('all')
  const q = useMaps(team, kind, { window })
  const m = q.data?.status === 200 ? q.data.data : undefined
  const info = KINDS.find((k) => k.value === kind)!
  return (
    <>
      <PageHead games={m?.games}>
        <Segmented label="Kind" options={KINDS} value={kind} onChange={setKind} />
        <Segmented label="Side" options={SIDES} value={side} onChange={setSide} />
      </PageHead>
      <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />
      {m && <Body m={m} kind={info} side={side} />}
    </>
  )
}

function Body({ m, kind, side }: { m: MapOut; kind: (typeof KINDS)[number]; side: Side }) {
  const mine = shares(m.team, side)
  const lg = shares(m.league, side)
  const rows = AREAS.map((a) => ({ area: a, rate: mine.rate(a), league: lg.total ? (100 * lg.rate(a).x) / lg.total : undefined }))
  const top = [...rows].sort((a, b) => b.rate.x - a.rate.x)[0]
  const gap = rows.filter((r) => r.league !== undefined && !r.rate.thin).map((r) => ({ ...r, diff: Math.round((100 * r.rate.x) / r.rate.n - r.league!) })).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0]
  const items: { lead: string; rest?: React.ReactNode }[] = []
  if (top && !top.rate.thin)
    items.push({ lead: `Most of their ${kind.noun} are in the ${AREA_LABEL[top.area].toLowerCase()}.`, rest: <><RateText rate={top.rate} /> {top.league !== undefined && <>· league {Math.round(top.league)}%</>}</> })
  if (gap && Math.abs(gap.diff) >= 8)
    items.push({ lead: `${gap.diff > 0 ? 'More' : 'Fewer'} ${kind.noun} in the ${AREA_LABEL[gap.area].toLowerCase()} than the league.`, rest: <><RateText rate={gap.rate} /> · league {Math.round(gap.league!)}%</> })
  return (
    <>
      <VerdictBand kicker={`Where their ${kind.noun} are`} items={items} empty={`Their ${kind.noun} are spread like the league's: no area stands out.`} />
      <KpiStrip>
        {rows.map((r) => (
          <Kpi key={r.area} label={`${AREA_LABEL[r.area]}`} rate={r.rate} leaguePct={r.league} note={`Share of their ${kind.noun}`} />
        ))}
      </KpiStrip>
      <p className="mt-2 text-label text-faint">
        {mine.total} {kind.noun} in {m.games} games, cells with 8+ spots only. Areas are rough bands of the map image.
      </p>

      <div className="mt-6">
        <Card title="Which area do they favour?" sub={`Share of their ${kind.noun} by area of the map, the tick is the league's share. Areas are rough bands of the map image.`}>
          <BarRows items={rows.map((r) => ({ key: r.area, label: AREA_LABEL[r.area], rate: r.rate, league: r.league }))} />
        </Card>
      </div>
      <Grid2>
        <Card title={`Where do they place ${kind.noun}?`} sub={kind.sub}>
          <MapView layer={m.team} games={m.games} side={side} />
        </Card>
        <Card title="Where does the league?" sub="Every team-game of the same leagues in this window">
          <MapView layer={m.league} games={m.league_games} side={side} />
        </Card>
      </Grid2>
      <p className="mt-4 text-label text-faint">
        Dot area is spots per game in a map cell; only cells with 8+ spots are drawn. Blue and red are the side the team played on.
      </p>
    </>
  )
}

function MapView({ layer, games, side }: { layer: MapLayer; games: number; side: Side }) {
  const dots = dotsOf(layer, side)
  const total = dots.reduce((a, d) => a + d.count, 0)
  return (
    <figure>
      <figcaption className="mb-2 text-right xn">
        {total} spots in {games} games
      </figcaption>
      <div className="relative aspect-square overflow-hidden rounded-lg bg-card">
        <img src={MAP_IMAGE} alt="Summoner's Rift map" className="size-full opacity-35" />
        {dots.map((d, i) => {
          const size = Math.max(5, Math.sqrt(d.count / games) * 45)
          return (
            <span
              key={i}
              title={`${d.count} spots in ${games} games, team on ${d.s} side`}
              className={cn('absolute -translate-x-1/2 -translate-y-1/2 rounded-full opacity-70', d.s === 'blue' ? 'bg-side-1' : 'bg-side-2')}
              style={{ left: `${d.u * 100}%`, top: `${d.v * 100}%`, width: size, height: size }}
            />
          )
        })}
      </div>
    </figure>
  )
}
