import type { Share } from '@/api/generated'
import { greyClass, pct, xOfN } from '@/lib/stats/count'

export type DumbbellRow = { key: string; label: string; team: Share; league: Share }

export function Dumbbell({
  rows,
  unit = 'games',
  teamName = 'Team',
  label,
}: {
  rows: DumbbellRow[]
  unit?: string
  teamName?: string
  label: string
}) {
  return (
    <ul aria-label={label} className="grid gap-3">
      {rows.map((r) => {
        const a = pct(r.team)
        const b = pct(r.league)
        return (
          <li key={r.key} className={`grid gap-1 ${greyClass(r.team)}`}>
            <span>{r.label}</span>
            <span className="relative h-3 rounded-full bg-track">
              <span
                aria-hidden
                className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-muted-foreground"
                style={{ left: `${Math.min(a, b)}%`, width: `${Math.abs(a - b)}%` }}
              />
              <span
                aria-hidden
                className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-chart-3"
                style={{ left: `${b}%` }}
              />
              <span
                aria-hidden
                className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary"
                style={{ left: `${a}%` }}
              />
            </span>
            <span className="text-caption tabular-nums text-muted-foreground">
              {teamName} {Math.round(a)}% ({xOfN(r.team, unit)}), league {Math.round(b)}% (
              {xOfN(r.league, unit)})
            </span>
          </li>
        )
      })}
    </ul>
  )
}
