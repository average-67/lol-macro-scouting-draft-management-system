import type { ReactNode } from 'react'

type CompareBarsProps = {
  name: ReactNode
  them: number
  league: number
  fmt: (v: number) => string
  n: ReactNode
  note?: ReactNode
}

export function CompareBars({ name, them, league, fmt, n, note }: CompareBarsProps) {
  const max = Math.max(them, league, 1e-9)
  return (
    <li title={`Them ${fmt(them)}, league ${fmt(league)}`}>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <span>{name}</span>
        <span className="xn">{n}</span>
      </div>
      {(
        [
          ['Them', them, 'var(--chart-1)'],
          ['League', league, 'var(--chart-3)'],
        ] as const
      ).map(([who, v, colour]) => (
        <div
          key={who}
          className="mt-1 grid grid-cols-[3.5rem_1fr_3.5rem] items-center gap-2 text-label"
        >
          <span className="text-muted-foreground">{who}</span>
          <span className="block h-2 rounded-[2px] bg-track">
            <span
              className="bar-fill block h-full"
              style={{ width: `${(100 * v) / max}%`, background: colour }}
            />
          </span>
          <span className="text-right font-medium">{fmt(v)}</span>
        </div>
      ))}
      {note && <div className="mt-1 text-label text-faint">{note}</div>}
    </li>
  )
}
