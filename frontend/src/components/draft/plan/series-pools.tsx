import { PlayerFlag } from '@/components/shared/pictures/player-flag'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { Ledger } from '@/api/generated'
import { PlayerName, TeamName } from '@/components/shared/layout/names'
import { greyClass } from '@/lib/stats/count'
import { poolTables } from '@/lib/draft/series'

export function SeriesPools({ l, name }: { l: Ledger; name: (s: string) => string }) {
  const tables = poolTables(l.pool_by_game)
  if (tables.length === 0) return null
  const games = [...new Set(l.pool_by_game.map((r) => r.game_number))].sort()
  return (
    <div className="grid gap-8 @md:grid-cols-2">
      {tables.map((t) => (
        <Table key={t.team} label={`Open picks of ${name(t.team)}`}>
          <TableHeader>
            <TableRow>
              <TableHead>
                <TeamName slug={t.team} />
              </TableHead>
              {games.map((g) => (
                <TableHead key={g}>Game {g}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {t.players.map((p) => (
              <TableRow key={p.player}>
                <TableCell className="font-medium">
                  <PlayerFlag handle={p.player} />
                  <PlayerName name={p.player} of={t.team} />
                </TableCell>
                {games.map((g) => (
                  <TableCell key={g} className={p.games[g] ? greyClass(p.games[g]) : undefined}>
                    {p.games[g] ? (
                      <span className="tabular-nums">
                        {p.games[g].count}/{p.games[g].total} <span className="xn">picks open</span>
                      </span>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ))}
    </div>
  )
}
