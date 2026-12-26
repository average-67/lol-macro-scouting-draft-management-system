import type { ReactNode } from 'react'
import { LeagueLine } from './bars'

type CompareBarsProps = {
  name: ReactNode
  them: number
  league: number
  fmt: (v: number) => string
  n: ReactNode
  note?: ReactNode
  themText?: string
}

export function CompareBars({ name, them, league, fmt, n, note, themText }: CompareBarsProps) {
  const max = Math.max(them, league, 1e-9)
  const themShown = themText ?? fmt(them)
  return (
    <li>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <span>{name}</span>
        <span className="xn">{n}</span>
      </div>
      <div aria-hidden className="relative my-2 h-2 rounded-full bg-track">
        <span
          className="bar-fill absolute inset-y-0 left-0 block rounded-full bg-bar"
          style={{ width: `${(100 * them) / max}%` }}
        />
        <LeagueLine at={(100 * league) / max} />
      </div>
      <div className="flex flex-wrap justify-between gap-x-3 text-label">
        <span className="font-medium">Them {themShown}</span>
        <span className="text-muted-foreground">League {fmt(league)}</span>
      </div>
      {note && <div className="mt-1 text-label text-faint">{note}</div>}
    </li>
  )
}
