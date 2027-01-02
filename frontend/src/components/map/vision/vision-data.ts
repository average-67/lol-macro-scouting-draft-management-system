import type { MapKind, MapLayer, MapPhase, Share } from '@/api/generated'
import { type Area, areaCounts } from '@/lib/map/areas'
import type { MapMode } from '@/components/map/map-explorer'

export type Kind = { value: MapKind; label: string; noun: string; says: string }

export const KINDS: Kind[] = [
  {
    value: 'wards',
    label: 'Control wards',
    noun: 'control wards',
    says: 'Where they place control wards, estimated from the moment a ward leaves the inventory.',
  },
  { value: 'kills', label: 'Kills', noun: 'kills', says: 'Where their players get kills.' },
  { value: 'deaths', label: 'Deaths', noun: 'deaths', says: 'Where their players die.' },
]

export const JUNGLER: Kind = {
  value: 'jungler',
  label: 'Jungler',
  noun: 'jungler stops',
  says: 'Where their jungler stands, one place every 15 seconds outside the base.',
}

export type Side = 'all' | 'blue' | 'red'

export const MODES: readonly (readonly [MapMode, string])[] = [
  ['density', 'Heatmap'],
  ['difference', 'Vs league'],
]

export const FIGHT_MODES: readonly (readonly [MapMode, string])[] = [
  ...MODES,
  ['balance', 'Kills vs deaths'],
]

export const AGAINST: Partial<Record<MapKind, MapKind>> = { kills: 'deaths', deaths: 'kills' }

export const AREA_LABEL = {
  top: 'Top lane side',
  mid: 'Mid lane side',
  bot: 'Bot lane side',
  jungle: 'Jungle and river',
  base: 'Bases',
} as const

export const PHASES: { value: MapPhase; label: string; span: string }[] = [
  { value: 'laning', label: 'Laning', span: '0 → 14 min' },
  { value: 'mid', label: 'Mid game', span: '14 → 25 min' },
  { value: 'late', label: 'Late game', span: '25 min+' },
]

export type AreaRow = { area: Area; rate: Share; league?: number }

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

export function shares(layer: MapLayer, side: Side): { rate: (a: Area) => Share; total: number } {
  const dots = dotsOf(layer, side)
  const total = dots.reduce((a, d) => a + d.count, 0)
  const x = areaCounts(dots, layer.grid)
  return {
    total,
    rate: (a) => ({
      count: x[a],
      total,
    }),
  }
}
