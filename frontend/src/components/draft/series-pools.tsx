import type { Ledger } from '@/api/generated'
import { greyClass } from '@/lib/stats/count'
import { poolTables } from '@/lib/draft/series'

/** Open comfort picks per player at the start of each game of the series, from the ledger. */
export function SeriesPools({ l, name }: { l: Ledger; name: (s: string) => string }) {
  const tables = poolTables(l.pool_by_game)
  if (tables.length === 0) return null
  const games = [...new Set(l.pool_by_game.map((r) => r.game_number))].sort()
  return (
    <div className="grid gap-8 sm:grid-cols-2">
      {tables.map((t) => (
        <table key={t.team} className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">{name(t.team)}</th>
              {games.map((g) => (
                <th key={g} className="py-1.5 font-medium">
                  Game {g}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.players.map((p) => (
              <tr key={p.player} className="h-9 border-b border-border">
                <td className="font-medium">{p.player}</td>
                {games.map((g) => (
                  <td key={g} className={p.games[g] ? greyClass(p.games[g]) : undefined}>
                    {p.games[g] ? (
                      <span className="tabular-nums">
                        {p.games[g].count} of {p.games[g].total}{' '}
                        <span className="xn">picks open</span>
                      </span>
                    ) : (
                      '–'
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  )
}
