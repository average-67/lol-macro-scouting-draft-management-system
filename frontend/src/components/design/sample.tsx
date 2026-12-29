import type { ReactNode } from 'react'
import { ChampionIcon } from '@/components/shared/champion-icon'
import type { GlyphName } from '@/lib/game/glyphs'

/** Examples for `/design`: real champions, made-up numbers. */
export const UNIT = 'games'
export const MARKS = ['sword', 'crown', 'dragon', 'gold'] as const satisfies GlyphName[]

export const picture = (name: string, size: number, className?: string): ReactNode => (
  <ChampionIcon name={name} size={size} className={className} />
)
export const ROWS = [
  { name: 'Ahri', own: [31, 48], other: [22, 51] },
  { name: 'Jinx', own: [24, 48], other: [30, 51] },
  { name: 'Vi', own: [19, 48], other: [12, 51] },
  { name: 'Azir', own: [12, 48], other: [27, 51] },
  { name: 'Rell', own: [9, 48], other: [6, 51] },
] as const
export const SIDES = ['Blue', 'Red'] as const
