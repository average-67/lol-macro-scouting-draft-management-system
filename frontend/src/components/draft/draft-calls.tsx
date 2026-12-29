import type { BucketRow } from '@/api/generated'
import { Table } from '@/components/ui/table'
import { ChampionIcon } from '../shared/champion-icon'
import { ChampionName } from '../shared/names'
import { HeatCell } from '../shared/heat-cell'
import { solid, rankOf } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'

/** Their top champion in game 1 and games 3 to 5, over the games where it was still open. Under 8 of those: left out. */
export function fearlessSentence(rows: BucketRow[]) {
  const said = [0, 2, 3, 4].flatMap((g) => {
    const top = rows
      .filter((r) => solid(r.team[g]))
      .sort((a, b) => rankOf(b.team[g]) - rankOf(a.team[g]))[0]
    if (!top) return []
    const { count, total } = top.team[g]
    return [`${top.champion} in game ${g + 1} (${count} of ${total} games where it was open)`]
  })
  return said.length ? `Their most picked or banned champion: ${said.join(', ')}.` : ''
}

const GAMES = [1, 2, 3, 4, 5]

type FearlessStripProps = { rows: BucketRow[]; of?: string }

/** Game 1 to 5 as five cells per champion: shade is the share, the text is x/n; hover for the sentence. */
export function FearlessStrip({ rows, of }: FearlessStripProps) {
  return (
    <Table
      label="Taken when open, by game of the series"
      className="table-fixed"
      style={{ minWidth: 128 + 88 * GAMES.length }}
    >
      <thead>
        <tr>
          <th className="w-32">Champion</th>
          {GAMES.map((g) => (
            <th key={g}>Game {g}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.champion}>
            <td className="font-medium">
              <span className="flex items-center gap-2">
                <ChampionIcon name={row.champion} size={36} className="rounded-md" />
                <ChampionName name={row.champion} of={of} />
              </span>
            </td>
            {row.team.map((r, i) => (
              <td key={GAMES[i]}>
                <HeatCell
                  share={r}
                  depth={r.total === 0 ? 0 : r.count / r.total}
                  tip={tip(
                    `${row.champion}, game ${GAMES[i]}`,
                    r.total === 0
                      ? 'Not open in this window'
                      : `Taken in ${gamesLine(r)} where it was open`,
                  )}
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  )
}
