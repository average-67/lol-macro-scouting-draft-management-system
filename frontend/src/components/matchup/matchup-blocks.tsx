import { PlayerLabel } from '@/components/shared/pictures/player-flag'
import type { MatchupOut, Option, Why } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { LaneLeaders } from '@/components/shared/cards/lane-leaders'
import { Holds } from '@/components/shared/cards/holds'
import { BarList } from '@/components/shared/charts/bars'
import { Block, Note, SubHead } from '@/components/shared/layout/block'
import { Stat, Stats } from '@/components/shared/cards/stat'
import { WideArt } from '@/components/shared/pictures/champion-icon'
import { Share } from '@/components/shared/charts/share'
import { ChampionName, TeamName } from '@/components/shared/layout/names'
import { tipOn } from '@/lib/app/tips/tips'
import { isLeague, moreWhy, type Teams, WhyShort } from '@/components/shared/cards/why-text'
import { Skeleton } from '@/components/ui/skeleton'
import { useLineup } from '@/hooks/data/use-lineup'
import { Counts } from './champion-lists'
import { EmptyPoolRow } from './player-pools'

type Pair = { m: MatchupOut; team: string; opponent: string; slugs: Slugs }
type Slugs = { team: string; opponent: string }

const shortWhy = (why: Why[]) =>
  why.slice(0, 2).sort((a, b) => Number(isLeague(a)) - Number(isLeague(b)))

type OptionsProps = {
  options?: Option[]
  pending: boolean
  res?: { status: number; data: unknown }
  teams: Teams
}

export function Options({ options, pending, res, teams }: OptionsProps) {
  if (pending) return <Skeleton role="status" className="h-24" aria-label="Loading" />
  if (res?.status === 422)
    return <Note>One of the teams has no recent drafts to read this from.</Note>
  if (!options) return <FailedNote res={res} />
  if (options.length === 0) return <Note>No list for this matchup.</Note>
  return (
    <ol className="grid h-full auto-rows-fr gap-2">
      {options.map((o) => (
        <li
          key={`${o.champion}${o.role}`}
          {...tipOn(moreWhy(o, shortWhy(o.why)))}
          tabIndex={0}
          className="relative isolate flex items-center gap-3 overflow-hidden rounded-md bg-raised p-3 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <span
            aria-hidden
            className="absolute inset-y-0 right-0 -z-10 w-3/5 [mask-image:linear-gradient(to_right,transparent,black)] opacity-60"
          >
            <WideArt name={o.champion} />
          </span>
          <div className="min-w-0 grow">
            <p className="font-semibold">
              <ChampionName name={o.champion} of={teams.of} />{' '}
              <span className="text-label font-normal text-muted-foreground capitalize">
                {o.role ?? ''}
              </span>
            </p>
            <ul className="mt-1 grid gap-0.5 text-label text-muted-foreground">
              {shortWhy(o.why).map((w) => (
                <li key={`${w.code}${w.subject}`} className="flex items-baseline gap-2">
                  {w.rate && (
                    <Share
                      share={w.rate}
                      unit="games"
                      percent
                      compact
                      className="min-w-9 font-label font-bold text-foreground"
                    />
                  )}
                  <span>
                    <WhyShort w={w} teams={teams} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <span className="shrink-0 rounded-md bg-card/85 empty:hidden">
            <LaneLeaders champion={o.champion} role={o.role} />
          </span>
        </li>
      ))}
    </ol>
  )
}

type ComfortPoolsProps = Pair & { gone?: boolean }

export function ComfortPools({ m, opponent, slugs, gone }: ComfortPoolsProps) {
  const { player } = useLineup(slugs.opponent)
  const bans = m.bans_on_player.map((p) => ({
    key: p.player,
    label: <PlayerLabel name={p.player} />,
    name: p.player,
    share: p.rate,
    link: player(p.player),
  }))
  if (m.empty_pools.length === 0 && bans.length === 0) return null
  return (
    <Block
      mark="ban"
      title={`Comfort pools of ${opponent}`}
      lead="Lit: still open. Players with one champion left or none come first."
      sub="A player's pool is their recent champions, weighted. Then how often a ban hit the pool in the games between them: a record, not a forecast. Champions marked as gone still count here."
      few="games"
      aside={gone ? 'Gone champions too' : undefined}
    >
      {m.empty_pools.length === 0 ? (
        <Note>No player is down to one comfort champion or none.</Note>
      ) : (
        <ul aria-label="Comfort pools by player" className="divide-y divide-border">
          {m.empty_pools.map((p) => (
            <EmptyPoolRow key={p.player} p={p} of={slugs.opponent} />
          ))}
        </ul>
      )}
      {bans.length > 0 && (
        <>
          <div className="mt-4">
            <SubHead>
              Games where <TeamName slug={slugs.team} /> banned from the pool
            </SubHead>
          </div>
          <BarList label="Games with a ban on the pool, by player" items={bans} unit="games" />
        </>
      )}
    </Block>
  )
}

type MeetingsProps = Omit<Pair, 'm'> & { h: NonNullable<MatchupOut['head_to_head']> }

export const Meetings = ({ h, team, opponent, slugs }: MeetingsProps) => (
  <Block
    mark="sword"
    title="Head-to-head record"
    lead={`Games between the two in this window, from ${team}'s side.`}
    test={<Holds kind={h.kind ?? 'head_to_head'} />}
  >
    <Stats label="Head to head">
      <Stat label="Games won" share={h.games} unit="games" fill="bg-(--kind-recon)" />
      <Stat label="Series won" share={h.series_won} unit="series" fill="bg-(--kind-placeable)" />
      <Stat label="Picked first" share={h.first_pick} unit="games" fill="bg-(--kind-flash)" />
      <Stat label="Won on blue" share={h.blue} unit="games" fill="bg-rift-blue" />
      <Stat label="Won on red" share={h.red} unit="games" fill="bg-rift-red" />
    </Stats>
    <div className="mt-5 grid gap-8 @md:grid-cols-2">
      <Counts
        by={{ slug: slugs.team, name: team }}
        into={{ slug: slugs.opponent, name: opponent }}
        rows={h.team_picks}
        fill="bg-chart-1"
      />
      <Counts
        by={{ slug: slugs.opponent, name: opponent }}
        into={{ slug: slugs.team, name: team }}
        rows={h.opponent_picks}
        fill="bg-chart-2"
      />
    </div>
  </Block>
)
