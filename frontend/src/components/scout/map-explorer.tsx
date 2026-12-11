import { useMemo, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** A layer as the API sends it: integer rows over a square grid, cell centres in u (left to right) and v (top to bottom). */
export type Layer = { columns: string[]; names: Record<string, string[]>; rows: number[][]; grid: number; u?: number[]; v?: number[] }
export type MapMode = 'density' | 'dots' | 'difference'

export type Cell = { id: number; u: number; v: number; count: number; bySide: { blue: number; red: number }; perGame: number }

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
    const c = byCell.get(id) ?? { id, u: layer.u?.[i] ?? 0, v: layer.v?.[i] ?? 0, count: 0, bySide: { blue: 0, red: 0 }, perGame: 0 }
    c.count += row[ni]
    c.bySide[s] += row[ni]
    byCell.set(id, c)
  })
  return [...byCell.values()].map((c) => ({ ...c, perGame: games ? c.count / games : 0 }))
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
}

const per = (v: number) => (v >= 0.1 ? v.toFixed(2) : v.toFixed(3))

export function MapPanel(p: MapProps) {
  const diffMax = Math.max(0.001, p.max / 2)
  const cell = 100 / p.grid
  const hot = p.cells.find((c) => c.id === (p.hover ?? p.pinned))
  const sorted = useMemo(() => [...p.cells].sort((a, b) => b.perGame - a.perGame), [p.cells])
  const showCells = p.mode === 'difference' ? mergeDiff(p.cells, p.other) : null
  return (
    <figure className="flex h-full flex-col">
      <figcaption className="mb-2 flex items-baseline justify-between gap-2">
        <span className="font-medium">{p.title}</span>
        <span className="xn">{p.caption}</span>
      </figcaption>
      <div className="relative aspect-square overflow-hidden rounded-lg border border-border bg-card" onMouseLeave={() => p.onHover(null)}>
        <img src={p.image} alt={p.alt} className="size-full opacity-35" draggable={false} />
        {p.mode === 'difference'
          ? showCells!.map((d) => (
              <CellButton
                key={d.id}
                id={d.id}
                label={`Cell ${d.id}`}
                u={d.u}
                v={d.v}
                size={cell}
                active={d.id === p.pinned}
                lit={d.id === p.hover}
                className={d.diff >= 0 ? 'bg-brand-2' : 'bg-side-2'}
                opacity={0.15 + 0.7 * Math.min(1, Math.abs(d.diff) / diffMax)}
                onHover={p.onHover}
                onPin={p.onPin}
              />
            ))
          : p.cells.map((c) =>
              p.mode === 'density' ? (
                <CellButton
                  key={c.id}
                  id={c.id}
                  label={`${c.count} ${p.noun}`}
                  u={c.u}
                  v={c.v}
                  size={cell}
                  active={c.id === p.pinned}
                  lit={c.id === p.hover}
                  className="bg-chart-1"
                  opacity={(p.dim?.(c) ? 0.08 : 0.12) + (p.dim?.(c) ? 0 : 0.78 * Math.sqrt(c.perGame / p.max))}
                  onHover={p.onHover}
                  onPin={p.onPin}
                />
              ) : (
                <CellButton
                  key={c.id}
                  id={c.id}
                  label={`${c.count} ${p.noun}`}
                  u={c.u}
                  v={c.v}
                  size={Math.max(cell * 0.35, cell * 1.6 * Math.sqrt(c.perGame / p.max))}
                  round
                  active={c.id === p.pinned}
                  lit={c.id === p.hover}
                  className={c.bySide.blue >= c.bySide.red ? 'bg-side-1' : 'bg-side-2'}
                  opacity={p.dim?.(c) ? 0.12 : 0.75}
                  onHover={p.onHover}
                  onPin={p.onPin}
                />
              ),
            )}
        {hot && (
          <div
            role="status"
            className="pointer-events-none absolute z-10 w-52 rounded-md border border-border bg-popover p-2 text-label text-popover-foreground shadow-md"
            style={{ left: `${Math.min(hot.u * 100, 62)}%`, top: `${Math.min(hot.v * 100 + 4, 70)}%` }}
          >
            <div className="font-medium">
              {hot.count} {p.noun} in {p.games} games
            </div>
            <div className="xn">{per(hot.perGame)} per game</div>
            {p.other && (
              <div className="xn">
                {p.otherLabel}: {p.other.get(hot.id) ? `${per(p.other.get(hot.id)!.perGame)} per game` : 'under 8 spots'}
              </div>
            )}
            <div className="xn">
              blue {hot.bySide.blue} · red {hot.bySide.red}
            </div>
          </div>
        )}
      </div>
      <span className="sr-only">{sorted.length} cells</span>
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
      style={{ left: `${p.u * 100}%`, top: `${p.v * 100}%`, width: `${p.size}%`, height: `${p.size}%` }}
    >
      <span
        className={cn('block size-full', p.round && 'rounded-full', p.className, (p.active || p.lit) && 'ring-2 ring-foreground')}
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
          <span className="size-3 rounded-full bg-side-2" /> mostly on red side
        </span>
        <span>Dot area: {noun} per game, up to {per(max)}</span>
      </div>
    )
  if (mode === 'difference')
    return (
      <div className="flex flex-wrap items-center gap-4 text-label text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-3 bg-brand-2" /> more than the league
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 bg-side-2" /> fewer than the league
        </span>
        <span>Darker is a bigger gap, up to {per(max / 2)} {noun} per game</span>
      </div>
    )
  return (
    <div className="flex items-center gap-3 text-label text-muted-foreground">
      <span>0</span>
      <span className="h-2 w-40 rounded-[2px]" style={{ background: 'linear-gradient(90deg, color-mix(in oklab, var(--chart-1) 12%, transparent), var(--chart-1))' }} />
      <span>
        {per(max)} {noun} per game
      </span>
    </div>
  )
}
