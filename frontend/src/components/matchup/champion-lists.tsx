import type { ReactNode } from 'react'
import type { ChampionCount, Suggestion } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { RateText } from '@/components/shared/rate'

export function Bans({ title, bans }: { title: string; bans: Suggestion[] }) {
  return (
    <div>
      <h3 className="mb-1 text-label text-muted-foreground">{title}</h3>
      <table className="w-full border-collapse">
        <thead>
          <tr className="text-left text-caption text-faint">
            <th className="py-1 font-normal">Champion</th>
            <th className="py-1 pl-4 text-right font-normal">In meetings</th>
            <th className="py-1 pl-4 text-right font-normal">Vs others</th>
          </tr>
        </thead>
        <tbody>
          {bans.map((b) => (
            <tr key={b.subject} className="h-9 border-b border-border">
              <td>
                <span className="flex items-center gap-2.5">
                  <ChampionIcon name={b.subject} banned />
                  {b.subject}
                </span>
              </td>
              <td className="pl-4 text-right">
                <RateText rate={b.rate} compact />
              </td>
              <td className="pl-4 text-right text-muted-foreground">
                {b.elsewhere ? <RateText rate={b.elsewhere} compact /> : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Counts({
  title,
  rows,
  banned,
  children,
}: {
  title: string
  rows: ChampionCount[]
  banned?: boolean
  children?: ReactNode
}) {
  return (
    <div>
      <h3 className="mb-1 text-label text-muted-foreground">{title}</h3>
      {children ??
        (rows.length === 0 ? (
          <p className="text-muted-foreground">Too few games to show in this window.</p>
        ) : (
          <table className="w-full border-collapse">
            <tbody>
              {rows.map((r) => (
                <tr key={r.champion} className="h-9 border-b border-border">
                  <td>
                    <span className="flex items-center gap-2.5">
                      <ChampionIcon name={r.champion} banned={banned} />
                      {r.champion}
                    </span>
                  </td>
                  <td className="text-right">
                    <RateText rate={r.rate} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
    </div>
  )
}
