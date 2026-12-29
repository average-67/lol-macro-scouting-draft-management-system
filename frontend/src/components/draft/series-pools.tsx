import type { Ledger } from '@/api/generated'
import { PlayerName, TeamName } from '@/components/shared/names'
import { greyClass } from '@/lib/stats/count'
import { poolTables } from '@/lib/draft/series'
import { Table } from '@/components/ui/table'

/** Open comfort picks per player at the start of each game of the series, from the ledger. */
export function SeriesPools({ l, name }: { l: Ledger; name: (s: string) => string }) {
  const tables = poolTables(l.pool_by_game)
  if (tables.length === 0) return null
  const games = [...new Set(l.pool_by_game.map((r) => r.game_number))].sort()
  return (
    <div className="grid gap-8 sm:grid-cols-2">
      {tables.map((t) => (
        <Table key={t.team} label={`Open picks of ${name(t.team)}`}>
          <thead>
            <tr>
              <th>
                <TeamName slug={t.team} />
              </th>
              {games.map((g) => (
                <th key={g}>Game {g}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.players.map((p) => (
              <tr key={p.player}>
                <td className="font-medium">
                  <PlayerName name={p.player} of={t.team} />
                </td>
                {games.map((g) => (
                  <td key={g} className={p.games[g] ? greyClass(p.games[g]) : undefined}>
                    {p.games[g] ? (
                      <span className="tabular-nums">
                        {p.games[g].count}/{p.games[g].total} <span className="xn">picks open</span>
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
      ))}
    </div>
  )
}
