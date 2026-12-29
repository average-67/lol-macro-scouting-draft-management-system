import { ChampionIcon } from '@/components/shared/champion-icon'
import { Note } from '@/components/shared/layout'
import { Table } from '@/components/ui/table'
import { useTeamList } from '@/hooks/use-teams'
import { useTheirMatch } from '@/hooks/use-their-match'
import { ChampionName, PlayerName, TeamName } from '@/components/shared/names'
import type { MatchPartProps } from './part'

const ROLES = ['Top', 'Jungle', 'Mid', 'Bot', 'Support']

type ChampionCellProps = { name?: string; of: string }

function ChampionCell({ name, of }: ChampionCellProps) {
  if (!name) return <td className="text-left text-muted-foreground">—</td>
  return (
    <td className="text-left">
      <span className="flex items-center gap-2 whitespace-nowrap">
        <ChampionIcon name={name} />
        <ChampionName name={name} of={of} />
      </span>
    </td>
  )
}

export function Players({ s, game, team }: MatchPartProps) {
  const { name } = useTeamList()
  const theirs = useTheirMatch(s, team)
  const other = theirs.s?.games.find((g) => g.game_number === game.game_number)
  const { picks, players, their_picks } = game
  const roles = picks.length === ROLES.length && their_picks.length === ROLES.length
  const seats = Math.max(picks.length, their_picks.length)
  if (seats === 0) return <Note>The picks of this game are not in the data.</Note>
  return (
    <div className="grid gap-3">
      <Table label="Players by role">
        <thead>
          <tr>
            {roles && <th className="text-left">Role</th>}
            <th className="text-left">
              <TeamName slug={team} /> player
            </th>
            <th className="text-left">Champion</th>
            <th className="text-left">Champion</th>
            <th className="text-left">
              <TeamName slug={s.opponent} /> player
            </th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: seats }, (_, i) => (
            <tr key={i}>
              {roles && <td className="text-left text-muted-foreground">{ROLES[i]}</td>}
              <td className="text-left">
                <PlayerName name={players[i]} of={team} />
              </td>
              <ChampionCell name={picks[i]} of={team} />
              <ChampionCell name={their_picks[i]} of={s.opponent} />
              <td className="text-left">
                <PlayerName
                  name={other?.players[other.picks.indexOf(their_picks[i])]}
                  of={s.opponent}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
      {!theirs.pending && !other && (
        <Note>The players of {name(s.opponent)} are not in the data.</Note>
      )}
      <Note>Kills, deaths and gold of a single game are not in the data.</Note>
    </div>
  )
}
