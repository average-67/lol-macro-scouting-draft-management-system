import type { ReactNode } from 'react'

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
    <li title={`Them ${themShown}, league ${fmt(league)}`}>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <span>{name}</span>
        <span className="xn">{n}</span>
      </div>
      {(
        [
          ['Them', them, themShown, 'var(--chart-1)'],
          ['League', league, fmt(league), 'var(--chart-2)'],
        ] as const
      ).map(([who, v, text, colour]) => (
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
          <span className="text-right font-medium">{text}</span>
        </div>
      ))}
      {note && <div className="mt-1 text-label text-faint">{note}</div>}
    </li>
  )
}
