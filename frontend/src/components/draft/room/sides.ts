import type { Sides } from './series-setup'

export const TEXT = { blue: 'text-rift-blue', red: 'text-rift-red' }
export const FILL = { blue: 'bg-rift-blue', red: 'bg-rift-red' } as const
export const RING = { blue: 'border-rift-blue', red: 'border-rift-red' } as const
export const PANEL = {
  blue: 'border-rift-blue/60 bg-[color-mix(in_oklab,var(--rift-blue)_34%,var(--background))]',
  red: 'border-rift-red/60 bg-[color-mix(in_oklab,var(--rift-red)_34%,var(--background))]',
} as const
export const BANNER = {
  blue: '-right-4 left-0 bg-linear-to-r from-rift-blue/10 to-rift-blue/55 [clip-path:polygon(0_0,calc(100%-1.125rem)_0,100%_50%,calc(100%-1.125rem)_100%,0_100%)]',
  red: 'right-0 -left-4 bg-linear-to-l from-rift-red/10 to-rift-red/55 [clip-path:polygon(100%_0,1.125rem_0,0_50%,1.125rem_100%,100%_100%)]',
} as const

export const tagOf = ({ teams, name }: Sides, slug: string) =>
  teams.find((t) => t.slug === slug)?.tag || name(slug)
