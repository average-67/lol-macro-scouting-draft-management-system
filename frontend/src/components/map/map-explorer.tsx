import { useMemo, type ReactNode } from 'react'
import type { RiftPlace } from '@/lib/map/places'
import type { MapArea } from '@/lib/map/zoom'
import { Landmarks, RIFT_FLOOR } from './rift-marks'
import { PixelPicture } from '@/components/shared/pictures/pixel-picture'
import { MARKED, PlaceMarks } from './place-marks'
import { Legend, Mark } from '@/components/shared/charts/legend'
import { HeatLayer } from '@/components/map/heat/heat-layer'
import { HeatLegend } from '@/components/map/heat/heat-legend'
import { MapTip } from './map-tip'
import { useMapZoom, ZoomFrame } from './map-zoom'
import type { TipCard } from '@/lib/stats/tip'
import { shareCard } from '@/lib/stats/tip-cards'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'

export type Layer = {
  columns: string[]
  names: Record<string, string[]>
  rows: number[][]
  grid: number
  u?: number[]
  v?: number[]
}
export type MapMode = 'density' | 'difference' | 'balance'

const RIFT_AREAS: MapArea[] = [
  { name: 'Top lane', u: 0.2, v: 0.2 },
  { name: 'Mid lane', u: 0.5, v: 0.5 },
  { name: 'Bot lane', u: 0.8, v: 0.8 },
  { name: 'Their base', u: 0.15, v: 0.85 },
  { name: 'Enemy base', u: 0.85, v: 0.15 },
]

export type Cell = {
  id: number
  u: number
  v: number
  count: number
  perGame: number
  games: number
}

export function cellsOf(layer: Layer, games: number, side: 'all' | 'blue' | 'red'): Cell[] {
  const ci = layer.columns.indexOf('cell')
  const si = layer.columns.indexOf('side')
  const ni = layer.columns.indexOf('count')
  const byCell = new Map<number, Cell>()
  layer.rows.forEach((row, i) => {
    const s = (layer.names.side?.[row[si]] ?? 'blue') as 'blue' | 'red'
    if (side !== 'all' && side !== s) return
    const id = row[ci]
    const c = byCell.get(id) ?? {
      id,
      u: layer.u?.[i] ?? 0,
      v: layer.v?.[i] ?? 0,
      count: 0,
      perGame: 0,
      games,
    }
    c.count += row[ni]
    byCell.set(id, c)
  })
  return [...byCell.values()].map((c) => ({ ...c, perGame: games ? c.count / games : 0 }))
}

export type MapProps = {
  image: string
  alt: string
  grid: number
  cells: Cell[]
  other?: Map<number, Cell>
  games: number
  mode: MapMode
  max: number
  noun: string
  places?: RiftPlace[]
  icon?: ReactNode
  active?: string
  hover: number | null
  pinned: number | null
  dim?: (spot: { u: number; v: number }) => boolean
  onHover: (id: number | null) => void
  onPin: (id: number) => void
}

const per = (v: number) => (v >= 0.1 ? v.toFixed(2) : v.toFixed(3))

export const heatPoints = (cells: Cell[]) =>
  cells.map(({ u, v, perGame }) => ({ u, v, w: perGame }))

export const fightCard = (kills: number, deaths: number) =>
  shareCard('Fights won here', { count: kills, total: kills + deaths }, { unit: 'kills here' })

function cellCard(p: MapProps, hot: Cell): TipCard {
  const there = p.other?.get(hot.id)
  if (p.mode === 'balance') return fightCard(hot.count, there?.count ?? 0)
  return {
    title: `${capitalise(p.noun)} a game`,
    value: per(hot.perGame),
    count: unitCount(p.games),
    league: p.other && {
      value: there ? per(there.perGame) : '0',
      count: there && unitCount(there.games),
    },
  }
}

function nearestPoint<T extends { u: number; v: number }>(
  pts: T[],
  u: number,
  v: number,
  within: number,
): T | undefined {
  let best: T | undefined
  let bd = within * within
  for (const p of pts) {
    const d = (p.u - u) ** 2 + (p.v - v) ** 2
    if (d <= bd) {
      bd = d
      best = p
    }
  }
  return best
}

const UNDER_MARK = 0.03

const near = (a: { u: number; v: number }, b: { u: number; v: number }) =>
  Math.hypot(a.u - b.u, a.v - b.v) < UNDER_MARK

export function MapPanel(p: MapProps) {
  const cell = 100 / p.grid
  const diff = useMemo(
    () => (p.mode !== 'density' ? mergeDiff(p.cells, p.other) : []),
    [p.mode, p.cells, p.other],
  )
  const id = p.hover ?? p.pinned
  const mine = p.cells.find((c) => c.id === id)
  const theirs = id !== null && p.mode !== 'density' ? p.other?.get(id) : undefined
  const hot = mine ?? (theirs && { ...theirs, count: 0, perGame: 0 })
  const heat = useMemo(
    () =>
      p.mode === 'density' ? heatPoints(p.cells) : diff.map(({ u, v, diff: w }) => ({ u, v, w })),
    [p.mode, p.cells, diff],
  )
  const spots: { id: number; u: number; v: number }[] = p.mode !== 'density' ? diff : p.cells
  const marked = p.mode === 'difference' ? undefined : p.places?.slice(0, MARKED)
  const zoom = useMapZoom()
  const at = (e: React.MouseEvent<HTMLElement>) => {
    const { u, v } = zoom.at(e)
    return nearestPoint(spots, u, v, 1.1 / p.grid)
  }
  const where = hot && zoom.toScreen(hot.u, hot.v)
  const close = () => {
    p.onHover(null)
    if (p.pinned !== null) p.onPin(p.pinned)
  }
  return (
    <ZoomFrame
      zoom={zoom}
      areas={RIFT_AREAS}
      label={p.alt}
      className="aspect-square cursor-crosshair rounded-md bg-background"
      overlay={
        <>
          {p.places && p.mode !== 'difference' && (
            <PlaceMarks
              places={p.places}
              icon={p.icon}
              fights={p.mode === 'balance'}
              toScreen={zoom.toScreen}
              active={p.active}
            />
          )}
          {hot && where && (
            <span
              aria-hidden
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full ring-[0.125rem] ring-foreground"
              style={{
                left: `${where.fx * 100}%`,
                top: `${where.fy * 100}%`,
                width: `${cell * zoom.view.s}%`,
                height: `${cell * zoom.view.s}%`,
              }}
            />
          )}
          {hot && where && (
            <MapTip fx={where.fx} fy={where.fy} card={cellCard(p, hot)} onClose={close} />
          )}
        </>
      }
      onMouseLeave={() => p.onHover(null)}
      onPointerMove={(e) => p.onHover(at(e)?.id ?? null)}
      onClick={(e) => {
        const c = at(e)
        if (c) p.onPin(c.id)
      }}
    >
      <PixelPicture src={p.image} alt={p.alt} className={RIFT_FLOOR} />
      <HeatLayer
        points={heat}
        against={p.mode !== 'density'}
        lit={p.dim && ((spot) => !p.dim!(spot))}
        detail={zoom.detail}
      />
      <Landmarks skip={marked ? (m) => marked.some((p) => near(p.top, m)) : undefined} />
    </ZoomFrame>
  )
}

function mergeDiff(cells: Cell[], other: Map<number, Cell> | undefined) {
  const mine = new Map(cells.map((c) => [c.id, c]))
  const ids = new Set([...mine.keys(), ...(other?.keys() ?? [])])
  return [...ids].map((id) => {
    const a = mine.get(id)
    const b = other?.get(id)
    const ref = a ?? b!
    return { id, u: ref.u, v: ref.v, diff: (a?.perGame ?? 0) - (b?.perGame ?? 0) }
  })
}

export function MapLegend({ mode, max, noun }: { mode: MapMode; max: number; noun: string }) {
  if (mode === 'balance')
    return (
      <Legend
        items={[
          { name: 'More of their kills', look: 'bg-chart-1', mark: Mark.dot },
          { name: 'More of their deaths', look: 'bg-chart-2', mark: Mark.dot },
        ]}
      />
    )
  if (mode === 'difference')
    return (
      <Legend
        items={[
          { name: 'Above league', look: 'bg-chart-1', mark: Mark.dot },
          { name: 'Below league', look: 'bg-chart-2', mark: Mark.dot },
        ]}
      >
        <span>
          Brighter: bigger gap, up to {per(max / 2)} {noun} a game
        </span>
      </Legend>
    )
  return <HeatLegend most={`${per(max)} ${noun} a game`} />
}
