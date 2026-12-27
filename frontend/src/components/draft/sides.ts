export const TEXT = { blue: 'text-rift-blue', red: 'text-rift-red' }
export const FILL = { blue: 'bg-rift-blue', red: 'bg-rift-red' } as const
export const RING = { blue: 'border-rift-blue', red: 'border-rift-red' } as const
/** The arrow behind the seat whose turn it is: it points at the champions. */
export const BANNER = {
  blue: '-right-4 left-0 bg-linear-to-r from-rift-blue/10 to-rift-blue/55 [clip-path:polygon(0_0,calc(100%-18px)_0,100%_50%,calc(100%-18px)_100%,0_100%)]',
  red: 'right-0 -left-4 bg-linear-to-l from-rift-red/10 to-rift-red/55 [clip-path:polygon(100%_0,18px_0,0_50%,18px_100%,100%_100%)]',
} as const
