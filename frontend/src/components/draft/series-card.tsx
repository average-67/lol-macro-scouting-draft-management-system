import type { Board, Role } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Block } from '@/components/shared/layout'
import { RateText } from '@/components/shared/rate'
import { ROLES } from '@/lib/draft/series'

export function SeriesCard({ b, name }: { b: Board; name: (s: string) => string }) {
  const { state: s } = b
  const slugs = Object.keys(b.lineups)
  return (
    <Block>
      <h3 className="text-base font-bold">What is locked in the series?</h3>
      <p className="mt-0.5 mb-3.5 text-label text-faint">
        Fearless: champions picked in a finished game are gone for both teams for the rest of the
        series
      </p>
      <p className="mb-3 text-muted-foreground">
        {slugs.map((t) => `${name(t)} ${s.wins[t] ?? 0}`).join(' – ')}
      </p>
      <p className="mb-1 text-label text-muted-foreground">Locked</p>
      <div className="mb-4 flex flex-wrap gap-1">
        {s.locked.length === 0 && <span className="text-label text-faint">None yet</span>}
        {s.locked.map((c) => (
          <ChampionIcon key={c} name={c} size={32} quiet />
        ))}
      </div>
      {(b.lanes?.length ?? 0) > 0 && (
        <>
          <p className="mb-1 text-label text-muted-foreground">
            Lanes picked so far: expected gold at 15:00 for the first team in the series
          </p>
          <table className="mb-4 w-full border-collapse">
            <tbody>
              {b.lanes?.map((ln) => (
                <tr key={ln.role} className="h-9 border-b border-border">
                  <td className="w-24">{ROLES[ln.role]}</td>
                  <td>{Object.values(ln.champions).join(' against ')}</td>
                  <td className="text-right font-medium text-gold">
                    {ln.edge_gold > 0 ? '+' : ''}
                    {ln.edge_gold}
                  </td>
                  <td className="text-right">
                    <RateText rate={ln.met} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <div className="grid gap-8 sm:grid-cols-2">
        {slugs.map((t) => (
          <div key={t}>
            <p className="mb-1 text-label text-muted-foreground">{name(t)} lineup</p>
            <table className="w-full border-collapse">
              <tbody>
                {(Object.entries(b.lineups[t]) as [Role, string][]).map(([role, player]) => (
                  <tr key={role} className="h-9 border-b border-border">
                    <td className="w-24 text-muted-foreground">{ROLES[role]}</td>
                    <td>{player}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </Block>
  )
}
