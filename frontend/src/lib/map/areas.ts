/** Rough areas of the map image: blue base bottom-left, red base top-right. A heuristic on the map image, not game data. */
export const AREAS = ['top', 'mid', 'bot', 'jungle', 'base'] as const
export type Area = (typeof AREAS)[number]

const at = (u: number, v: number): Area => {
  if ((u < 0.25 && v > 0.75) || (u > 0.75 && v < 0.25)) return 'base'
  if (u < 0.25 || v < 0.25) return 'top'
  if (u > 0.75 || v > 0.75) return 'bot'
  if (Math.abs(u + v - 1) < 0.2) return 'mid'
  return 'jungle'
}

const STEPS = 10

export function areaParts(u: number, v: number, grid: number): Record<Area, number> {
  const parts: Record<Area, number> = { top: 0, mid: 0, bot: 0, jungle: 0, base: 0 }
  const side = 1 / grid
  for (let i = 0; i < STEPS; i++)
    for (let j = 0; j < STEPS; j++)
      parts[
        at(u - side / 2 + ((i + 0.5) * side) / STEPS, v - side / 2 + ((j + 0.5) * side) / STEPS)
      ] += 1 / STEPS ** 2
  return parts
}

export function areaCounts(
  cells: { u: number; v: number; count: number }[],
  grid: number,
): Record<Area, number> {
  const raw: Record<Area, number> = { top: 0, mid: 0, bot: 0, jungle: 0, base: 0 }
  for (const c of cells) {
    const parts = areaParts(c.u, c.v, grid)
    for (const a of AREAS) raw[a] += c.count * parts[a]
  }
  const out: Record<Area, number> = { top: 0, mid: 0, bot: 0, jungle: 0, base: 0 }
  for (const a of AREAS) out[a] = Math.floor(raw[a] + 1e-9)
  const left = cells.reduce((t, c) => t + c.count, 0) - AREAS.reduce((t, a) => t + out[a], 0)
  for (const a of [...AREAS].sort((p, q) => raw[q] - out[q] - (raw[p] - out[p])).slice(0, left))
    out[a] += 1
  return out
}

export function areaOf(u: number, v: number, grid: number): Area {
  const parts = areaParts(u, v, grid)
  return AREAS.reduce((a, b) => (parts[b] > parts[a] ? b : a))
}
