import type { MapKind, MapLayer, MapPhase, Rate } from '@/api/generated'
import { type Area, areaCounts } from '@/lib/map/areas'
import type { MapMode } from './map-explorer'

export type Kind = { value: MapKind; label: string; noun: string; sub: string }

export const KINDS: Kind[] = [
  {
    value: 'wards',
    label: 'Control wards',
    noun: 'control wards',
    sub: 'Where they place control wards. Positions are estimated from control wards leaving the inventory.',
  },
  { value: 'kills', label: 'Kills', noun: 'kills', sub: 'Where their players get kills' },
  { value: 'deaths', label: 'Deaths', noun: 'deaths', sub: 'Where their players die' },
]

export const SIDES = [
  ['all', 'Both sides'],
  ['blue', 'Blue side'],
  ['red', 'Red side'],
] as const

export type Side = (typeof SIDES)[number][0]

export const MODES: readonly (readonly [MapMode, string])[] = [
  ['density', 'Heatmap'],
  ['dots', 'Dots'],
  ['difference', 'Vs league'],
]

export const AREA_LABEL = {
  top: 'Top lane side',
  mid: 'Mid lane',
  bot: 'Bot lane side',
  jungle: 'Jungle and river',
  base: 'Bases',
} as const

export const PHASES: { value: MapPhase; label: string; span: string }[] = [
  { value: 'laning', label: 'Laning', span: '0 to 14 min' },
  { value: 'mid', label: 'Mid game', span: '14 to 25 min' },
  { value: 'late', label: 'Late game', span: '25 min on' },
]

export type AreaRow = { area: Area; rate: Rate; league?: number }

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
export function shares(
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
