import type { ChampionCount, TargetBan } from '@/api/generated'
import { ChampionIcon } from '@/components/scout/champion-icon'
import { RateText } from '@/components/scout/rate'

export function Bans({ title, bans }: { title: string; bans: TargetBan[] }) {
  return (
    <div>
      <h3 className="mb-1 text-label text-muted-foreground">{title}</h3>
      <table className="w-full border-collapse">
        <tbody>
          {bans.map((b) => (
            <tr key={b.champion} className="h-9 border-b border-border">
              <td>
                <span className="flex items-center gap-2.5">
                  <ChampionIcon name={b.champion} banned />
                  {b.champion}
                </span>
              </td>
              <td className="text-right">
                <RateText rate={b.rate} />
              </td>
              <td className="text-right text-muted-foreground">
                <RateText rate={b.others} compact />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Counts({ title, rows, banned }: { title: string; rows: ChampionCount[]; banned?: boolean }) {
  return (
    <div>
      <h3 className="mb-1 text-label text-muted-foreground">{title}</h3>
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
    </div>
  )
}
