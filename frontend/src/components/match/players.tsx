import { WideArt } from '@/components/shared/champion-icon'
import { GoLink } from '@/components/shared/go'
import { Note } from '@/components/shared/layout'
import { TeamName } from '@/components/shared/names'
import { PhotoTile } from '@/components/shared/photo-tile'
import { TeamBadge } from '@/components/teams/team-badge'
import { useLineup } from '@/hooks/use-lineup'
import { useLinks } from '@/hooks/use-links'
import { useTeamList } from '@/hooks/use-teams'
import { useTheirMatch } from '@/hooks/use-their-match'
import type { MatchPartProps } from './part'

const ROLES = ['Top', 'Jungle', 'Mid', 'Bot', 'Support']
const LANE = 'grid grid-cols-2 gap-2 @2xl:row-span-2 @2xl:grid-cols-1 @2xl:grid-rows-subgrid'

type SeatProps = { champion?: string; player?: string; role?: string; of: string }

function Seat({ champion, player, role, of }: SeatProps) {
  const links = useLinks(of)
  const lineup = useLineup(of)
  if (!champion) return <Note>No pick in the data.</Note>
  const go = links.champion(champion)
  return (
    <PhotoTile
      art={<WideArt name={champion} />}
      above={role}
      name={player ?? champion}
      note={
        player && (
          <GoLink go={go} className="z-2">
            {champion}
          </GoLink>
        )
      }
      go={player ? lineup.player(player) : go}
      className="min-h-36"
    />
  )
}

export function Players({ s, game, team }: MatchPartProps) {
  const { name, options } = useTeamList()
  const theirs = useTheirMatch(s, team)
  const other = theirs.s?.games.find((g) => g.game_number === game.game_number)
  const { picks, players, their_picks } = game
  const roles = picks.length === ROLES.length && their_picks.length === ROLES.length
  const seats = Math.max(picks.length, their_picks.length)
  if (seats === 0) return <Note>The picks of this game are not in the data.</Note>
  return (
    <div className="grid gap-3">
      <ul className="grid gap-2 @2xl:grid-cols-[auto_repeat(5,minmax(0,1fr))] @2xl:grid-rows-2">
        <li className={LANE}>
          {[team, s.opponent].map((slug) => (
            <span
              key={slug}
              className="flex items-center gap-2 text-label font-semibold @2xl:max-w-24 @2xl:flex-col @2xl:justify-center @2xl:pr-2 @2xl:text-center"
            >
              <TeamBadge
                slug={slug}
                tag={options.find((o) => o.slug === slug)?.tag ?? slug.slice(0, 3)}
                className="size-6 @2xl:size-9"
              />
              <span className="min-w-0">
                <TeamName slug={slug} />
              </span>
            </span>
          ))}
        </li>
        {Array.from({ length: seats }, (_, i) => {
          const role = roles ? ROLES[i] : undefined
          return (
            <li key={i} className={LANE}>
              <Seat champion={picks[i]} player={players[i]} role={role} of={team} />
              <Seat
                champion={their_picks[i]}
                player={other?.players[other.picks.indexOf(their_picks[i])]}
                role={role}
                of={s.opponent}
              />
            </li>
          )
        })}
      </ul>
      {!theirs.pending && !other && (
        <Note>The players of {name(s.opponent)} are not in the data.</Note>
      )}
      <Note>Kills, deaths and gold of a single game are not in the data.</Note>
    </div>
  )
}
