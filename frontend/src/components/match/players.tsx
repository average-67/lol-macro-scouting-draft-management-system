import { PlayerLabel } from '@/components/shared/pictures/player-flag'
import { type OneGameOut, type Seat as Score, StepWho } from '@/api/generated'
import { ShareBar } from '@/components/shared/charts/bars'
import { WideArt } from '@/components/shared/pictures/champion-icon'
import { GoLink } from '@/components/shared/layout/go'
import { Note } from '@/components/shared/layout/block'
import { TeamName } from '@/components/shared/layout/names'
import { PhotoTile } from '@/components/shared/cards/photo-tile'
import { TeamBadge } from '@/components/teams/team-badge'
import { useLineup } from '@/hooks/data/use-lineup'
import { useLinks } from '@/hooks/address/use-links'
import { useGame } from '@/hooks/data/use-one-game'
import { useTeamList } from '@/hooks/data/use-teams'
import { useTheirMatch } from '@/hooks/data/use-their-match'
import type { MatchPartProps } from './part'

const ROLES = ['Top', 'Jungle', 'Mid', 'Bot', 'Support']
const thousands = (n: number) => `${(n / 1000).toFixed(1)}k`
const LANE = 'grid grid-cols-2 gap-2 @2xl:row-span-2 @2xl:grid-cols-1 @2xl:grid-rows-subgrid'

type ScoreProps = { score: Score; most: number }

const Final = ({ score, most }: ScoreProps) => (
  <>
    <span className="block font-label text-kpi-sm font-bold text-white tabular-nums">
      {score.kills}/{score.deaths}/{score.assists}
    </span>
    <span className="flex flex-wrap gap-x-3 tabular-nums">
      {score.cs !== null && <span>{score.cs} creeps</span>}
      {score.gold !== null && <span>{thousands(score.gold)} gold</span>}
      {score.vision !== null && <span>{score.vision} vision</span>}
    </span>
    {score.damage !== null && (
      <span className="block tabular-nums">
        {thousands(score.damage)} damage
        <ShareBar share={{ count: score.damage, total: most }} sm className="mt-1 bg-white/25" />
      </span>
    )}
  </>
)

type SeatProps = {
  champion?: string
  player?: string
  role?: string
  of: string
  who: StepWho
  one?: OneGameOut
}

function Seat({ champion, player, role, of, who, one }: SeatProps) {
  const links = useLinks(of)
  const lineup = useLineup(of)
  if (!champion) return <Note>No pick in the data.</Note>
  const go = links.champion(champion)
  const score = one?.seats.find((x) => x.who === who && x.champion === champion)
  const most = Math.max(0, ...(one?.seats ?? []).map((x) => x.damage ?? 0))
  return (
    <PhotoTile
      art={<WideArt name={champion} />}
      above={role}
      name={player ? <PlayerLabel name={player} /> : champion}
      note={
        <>
          {player && (
            <GoLink go={go} className="z-2">
              {champion}
            </GoLink>
          )}
          {score && <Final score={score} most={most} />}
        </>
      }
      go={player ? lineup.player(player) : go}
      className="min-h-36"
    />
  )
}

export function Players({ s, game, team }: MatchPartProps) {
  const { name, options } = useTeamList()
  const theirs = useTheirMatch(s, team)
  const { one } = useGame(team, s.key, game.game_number)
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
              <Seat
                champion={picks[i]}
                player={players[i]}
                role={role}
                of={team}
                who={StepWho.team}
                one={one}
              />
              <Seat
                champion={their_picks[i]}
                player={other?.players[other.picks.indexOf(their_picks[i])]}
                role={role}
                of={s.opponent}
                who={StepWho.opponent}
                one={one}
              />
            </li>
          )
        })}
      </ul>
      {!theirs.pending && !other && (
        <Note>The players of {name(s.opponent)} are not in the data.</Note>
      )}
    </div>
  )
}
