import { useMemo, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { HeatLayer, HeatLegend, nearestPoint } from './heat-layer'
import { KEEP_SIZE, type MapArea, MapTip, useMapZoom, ZoomFrame } from './map-zoom'
import { gamesLabel } from '@/lib/text/format'

/** A layer as the API sends it: integer rows over a square grid, cell centres in u (left to right) and v (top to bottom). */
export type Layer = {
  columns: string[]
  names: Record<string, string[]>
  rows: number[][]
  grid: number
  u?: number[]
  v?: number[]
}
export type MapMode = 'density' | 'dots' | 'difference'

/** Places to zoom to on the map image (blue base bottom left, red base top right): plain names, not game data. */
export const RIFT_AREAS: MapArea[] = [
  { name: 'Top lane', u: 0.2, v: 0.2 },
  { name: 'Mid lane', u: 0.5, v: 0.5 },
  { name: 'Bot lane', u: 0.8, v: 0.8 },
  { name: 'Blue base', u: 0.15, v: 0.85 },
  { name: 'Red base', u: 0.85, v: 0.15 },
]

export type Cell = {
  id: number
  u: number
  v: number
  count: number
  bySide: { blue: number; red: number }
  perGame: number
}

/** Merge rows of one layer into cells for the chosen side; `perGame` is count over that layer's games. */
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
      bySide: { blue: 0, red: 0 },
      perGame: 0,
    }
    c.count += row[ni]
    c.bySide[s] += row[ni]
    byCell.set(id, c)
  })
  return [...byCell.values()].map((c) => ({ ...c, perGame: games ? c.count / games : 0 }))
}

/** Every spot of the team in the window, drawn or not: the phase counts add up to it; without them, the drawn cells. */
export function allSpots(m: { phases?: { spots: number }[] | null; team: Layer }) {
  return m.phases?.length
    ? m.phases.reduce((a, p) => a + p.spots, 0)
    : cellsOf(m.team, 0, 'all').reduce((a, c) => a + c.count, 0)
}

/** What the pointer is over or what is pinned: a cell id shared by every map on the page. */
export type MapProps = {
  image: string
  alt: string
  grid: number
  title: ReactNode
  cells: Cell[]
  /** The same metric on the other map, by cell id; makes the tooltip and the difference mode possible. */
  other?: Map<number, Cell>
  games: number
  mode: MapMode
  /** One scale for every map of the page: the largest per-game value across all layers. */
  max: number
  noun: string
  otherLabel: string
  hover: number | null
  pinned: number | null
  dim?: (c: Cell) => boolean
  onHover: (id: number | null) => void
  onPin: (id: number) => void
  caption?: ReactNode
  /** Where the area buttons show: small maps and maps that share a row of buttons pass 'none'. */
  zoomUi?: 'always' | 'hover' | 'none'
  /** The zoomed area, shared by the maps of a page. */
  zoomArea?: [string | undefined, (name?: string) => void]
}

const per = (v: number) => (v >= 0.1 ? v.toFixed(2) : v.toFixed(3))

export const heatRadius = (grid: number) => 0.7 / grid

export const heatWeight = (perGame: number, max: number) => (perGame / max) ** 2

export function MapPanel(p: MapProps) {
  const diffMax = Math.max(0.001, p.max / 2)
  const cell = 100 / p.grid
  const diff = useMemo(
    () => (p.mode === 'difference' ? mergeDiff(p.cells, p.other) : []),
    [p.mode, p.cells, p.other],
  )
  const smooth = p.mode !== 'dots'
  const id = p.hover ?? p.pinned
  const mine = p.cells.find((c) => c.id === id)
  const theirs = id !== null && p.mode === 'difference' ? p.other?.get(id) : undefined
  const hot = mine ?? (theirs && { ...theirs, count: 0, perGame: 0, bySide: { blue: 0, red: 0 } })
  // a string, not the callback: the page passes a new `dim` function every render and the layer must not repaint on hover
  const dimKey = p.cells.map((c) => (p.dim?.(c) ? '1' : '0')).join('')
  const heat = useMemo(
    () =>
      p.cells.map((c, i) => ({
        u: c.u,
        v: c.v,
        w: heatWeight(c.perGame, p.max) * (dimKey[i] === '1' ? 0.2 : 1),
      })),
    [p.cells, dimKey, p.max],
  )
  const more = useMemo(
    () => diff.filter((d) => d.diff > 0).map((d) => ({ u: d.u, v: d.v, w: d.diff })),
    [diff],
  )
  const fewer = useMemo(
    () => diff.filter((d) => d.diff < 0).map((d) => ({ u: d.u, v: d.v, w: -d.diff })),
    [diff],
  )
  const spots: { id: number; u: number; v: number }[] = p.mode === 'difference' ? diff : p.cells
  const zoom = useMapZoom(RIFT_AREAS, p.zoomArea)
  const at = (e: React.MouseEvent<HTMLElement>) => {
    const { u, v } = zoom.at(e)
    return nearestPoint(spots, u, v, 1.1 / p.grid)
  }
  const where = hot && zoom.toScreen(hot.u, hot.v)
  return (
    <figure className="flex h-full flex-col">
      <figcaption className="mb-2 flex items-baseline justify-between gap-2">
        <span className="font-medium">{p.title}</span>
        <span className="xn">{p.caption}</span>
      </figcaption>
      <ZoomFrame
        zoom={zoom}
        label={`${p.alt}: ${typeof p.title === 'string' ? p.title : 'map'}`}
        ui={p.zoomUi}
        className={cn(
          'aspect-square rounded-lg border border-border bg-card',
          smooth && 'cursor-crosshair',
        )}
        overlay={
          <>
            {smooth && hot && where && (
              <span
                aria-hidden
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-foreground"
                style={{
                  left: `${where.fx * 100}%`,
                  top: `${where.fy * 100}%`,
                  width: `${cell * zoom.view.s}%`,
                  height: `${cell * zoom.view.s}%`,
                }}
              />
            )}
            {hot && where && (
              <MapTip fx={where.fx} fy={where.fy} className="w-52">
                <div className="font-medium">
                  {hot.count} {p.noun} in {gamesLabel(p.games)}
                </div>
                <div className="xn">{per(hot.perGame)} per game</div>
                {p.other && (
                  <div className="xn">
                    {p.otherLabel}:{' '}
                    {p.other.get(hot.id)
                      ? `${per(p.other.get(hot.id)!.perGame)} per game`
                      : 'no league spots'}
                  </div>
                )}
                <div className="xn">
                  blue {hot.bySide.blue}, red {hot.bySide.red}
                </div>
              </MapTip>
            )}
          </>
        }
        onMouseLeave={() => p.onHover(null)}
        onPointerMove={smooth ? (e) => p.onHover(at(e)?.id ?? null) : undefined}
        onClick={
          smooth
            ? (e) => {
                const c = at(e)
                if (c) p.onPin(c.id)
              }
            : undefined
        }
      >
        <img
          src={p.image}
          alt={p.alt}
          className="size-full opacity-60 saturate-50 [[data-theme=light]_&]:opacity-40"
          draggable={false}
        />
        {p.mode === 'density' && (
          <HeatLayer points={heat} max={1} radius={heatRadius(p.grid)} detail={zoom.detail} />
        )}
        {p.mode === 'difference' && (
          <>
            <HeatLayer
              points={more}
              max={diffMax}
              radius={heatRadius(p.grid)}
              detail={zoom.detail}
              ramp={['var(--chart-2)', 'var(--chart-1)', 'var(--foreground)']}
            />
            <HeatLayer
              points={fewer}
              max={diffMax}
              radius={heatRadius(p.grid)}
              detail={zoom.detail}
              ramp={['var(--negative)', 'var(--negative)', 'var(--foreground)']}
              contours={false}
            />
          </>
        )}
        {p.mode === 'dots' &&
          p.cells.map((c) => (
            <CellButton
              key={c.id}
              id={c.id}
              label={`${c.count} ${p.noun}, mostly on ${c.bySide.blue >= c.bySide.red ? 'blue' : 'red'} side`}
              u={c.u}
              v={c.v}
              size={Math.max(cell * 0.35, cell * 1.6 * Math.sqrt(c.perGame / p.max))}
              round={c.bySide.blue >= c.bySide.red}
              active={c.id === p.pinned}
              lit={c.id === p.hover}
              className={c.bySide.blue >= c.bySide.red ? 'bg-side-1' : 'bg-side-2'}
              opacity={p.dim?.(c) ? 0.12 : 0.75}
              onHover={p.onHover}
              onPin={p.onPin}
            />
          ))}
      </ZoomFrame>
    </figure>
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

function CellButton(p: {
  id: number
  label: string
  u: number
  v: number
  size: number
  round?: boolean
  active: boolean
  lit: boolean
  className: string
  opacity: number
  onHover: (id: number | null) => void
  onPin: (id: number) => void
}) {
  return (
    <button
      type="button"
      aria-label={p.label}
      aria-pressed={p.active}
      onMouseEnter={() => p.onHover(p.id)}
      onFocus={() => p.onHover(p.id)}
      onBlur={() => p.onHover(null)}
      onClick={() => p.onPin(p.id)}
      className="absolute -translate-x-1/2 -translate-y-1/2 outline-offset-1 focus-visible:outline-2 focus-visible:outline-ring"
      style={{
        left: `${p.u * 100}%`,
        top: `${p.v * 100}%`,
        width: `${p.size}%`,
        height: `${p.size}%`,
        ...KEEP_SIZE,
      }}
    >
      <span
        className={cn(
          'block size-full',
          p.round && 'rounded-full',
          p.className,
          (p.active || p.lit) && 'ring-2 ring-foreground',
        )}
        style={{ opacity: p.active || p.lit ? 1 : p.opacity }}
      />
    </button>
  )
}

/** One legend for every map of the page: the same scale, in words. */
export function MapLegend({ mode, max, noun }: { mode: MapMode; max: number; noun: string }) {
  if (mode === 'dots')
    return (
      <div className="flex flex-wrap items-center gap-4 text-label text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-side-1" /> mostly on blue side
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 bg-side-2" /> mostly on red side
        </span>
        <span>
          Dot area: {noun} per game, up to {per(max)}
        </span>
      </div>
    )
  if (mode === 'difference')
    return (
      <div className="flex flex-wrap items-center gap-4 text-label text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-chart-1" /> more than the league
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-negative" /> fewer than the league
        </span>
        <span>
          Brighter is a bigger gap, up to {per(max / 2)} {noun} per game
        </span>
      </div>
    )
  return <HeatLegend max={per(max)} unit={`${noun} per game`} />
}
