import type { HabitsOut, MatchupOut } from '@/api/generated'
import { TileArt, useSplash } from '@/components/shared/champion-icon'
import { Hero, PictureTile } from '@/components/shared/hero'
import { Holds } from '@/components/shared/holds'
import { Tip } from '@/components/shared/hint'
import { TeamName } from '@/components/shared/names'
import { banLine, banWords, type usePlan } from '@/components/start/answer'
import { useLinks } from '@/hooks/use-links'
import { usePageSearch, useTeamList } from '@/hooks/use-teams'
import { teamTarget } from '@/lib/nav/nav'
import { numberOf } from '@/lib/stats/shapes'
import { pairCard } from '@/lib/stats/tip-cards'
import { capitalise } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'

export type Slugs = { team: string; opponent: string }

const REASONS = {
  too_few_games: 'one of them has under 10 games this season',
  no_shared_league: 'they have not played in the same league this season',
} as const

const EVEN = 5 // percentage points either side of half

const favouriteOf = (chance: number, team: string, opponent: string) =>
  Math.abs(chance - 50) < EVEN ? undefined : chance > 50 ? team : opponent

type StrengthProps = { m: MatchupOut; team: string; opponent: string; slugs: Slugs }

/** Who is ahead, in the words the tests allow. */
export function strengthOf({ m, team, opponent, slugs }: StrengthProps) {
  const s = m.strength
  const better = s.favourite === slugs.team ? team : opponent
  const favourite = m.win && favouriteOf(m.win.chance, team, opponent)
  const but =
    favourite && !(s.word === 'edge' && favourite === better)
      ? `, but ${favourite} is the favourite`
      : ''
  if (s.word === 'edge')
    return { name: better, line: `${better} has the edge on season record${but}.` }
  if (s.word === 'close') return { name: 'Close', line: `The two season records are close${but}.` }
  return {
    name: s.reason === 'too_few_games' ? 'Too few games' : 'No verdict',
    line: `${s.reason ? capitalise(REASONS[s.reason]) : 'The season records give no answer'}${but}.`,
  }
}

type MatchupHeroProps = StrengthProps & { theirs?: HabitsOut }

/** Both teams on their records this season, over what the opponent plays most. */
export function MatchupHero({ theirs, ...both }: MatchupHeroProps) {
  const { m, team, opponent, slugs } = both
  const pair = { vs: slugs.opponent, window: usePageSearch().window }
  const s = m.strength
  const { name, line } = strengthOf(both)
  const most = theirs?.champions.toSorted((a, b) => b.picked.count - a.picked.count)[0]
  const played = (slug: string) => m.win?.records[slug]?.total ?? 0
  const records = [
    { label: team, record: s.records[slugs.team] },
    { label: opponent, record: s.records[slugs.opponent] },
  ]
  return (
    <Hero
      mark="crown"
      title="Win chance"
      lead="Games won this season, and the chance of one game between them."
      sub="From season records and ratings, not a promise: the badge opens its test on later games."
      name={s.word === 'edge' && s.favourite ? <TeamName slug={s.favourite} /> : name}
      note={s.season && `Season ${s.season}`}
      test={s.word === 'edge' && <Holds kind="win_gate" />}
      ground={useSplash(most?.champion)}
      stats={[
        ...records.flatMap(({ label, record }) =>
          record ? [{ label: `${label} won`, ...numberOf(record, 'games won') }] : [],
        ),
      ]}
      actions={[
        {
          label: 'Try the draft',
          to: teamTarget(slugs.opponent, 'draft', {
            vs: slugs.team,
            window: pair.window,
            auto: true,
          }),
        },
        { label: 'Match report', to: teamTarget(slugs.team, 'report', pair) },
      ]}
    >
      {line}
      {m.win && (
        <>
          {' '}
          <Tip
            tip={pairCard(
              `Chance ${team} wins a game`,
              [
                {
                  name: 'On blue',
                  value: `${m.win.blue}%`,
                  part: m.win.blue,
                  look: 'bg-rift-blue',
                },
                { name: 'On red', value: `${m.win.red}%`, part: m.win.red, look: 'bg-rift-red' },
              ],
              {
                hint: `From ${unitCount(played(slugs.team))} of ${team} and ${unitCount(played(slugs.opponent))} of ${opponent}`,
              },
            )}
          >
            <span
              tabIndex={0}
              className="rounded-xs focus-visible:outline-2 focus-visible:outline-ring"
            >
              Between them, our guess is about {m.win.chance}% a game for {team}.
            </span>
          </Tip>{' '}
          <Holds kind={m.win.kind ?? 'win_estimate'} />
        </>
      )}
    </Hero>
  )
}

type PlanTilesProps = { plan: NonNullable<ReturnType<typeof usePlan>>; slugs: Slugs }

export function BanTile({ plan: { ban }, slugs }: PlanTilesProps) {
  const theirs = useLinks(slugs.team)
  const { name } = useTeamList()
  if (!ban) return null
  return (
    <PictureTile
      name={`${name(slugs.opponent)} should ban`}
      call={{
        page: theirs.champion(ban.champion),
        title: ban.champion,
        ...numberOf(ban.rate),
        league: banWords(ban, name(slugs.team), name(slugs.opponent)),
        test: <Holds kind="ban_in_list" />,
        art: <TileArt name={ban.champion} />,
      }}
    />
  )
}

export function ReadyTile({ plan: { ready, next }, slugs }: PlanTilesProps) {
  const theirs = useLinks(slugs.team)
  const ours = useLinks(slugs.opponent)
  const { name } = useTeamList()
  if (ready)
    return (
      <PictureTile
        name={`Have ready for ${ready.line.in_pool_of}`}
        call={{
          page: ours.champion(ready.champion),
          title: ready.champion,
          ...numberOf(ready.line.rate),
          league: banLine(ready.line),
          test: <Holds kind="instead_in_list" />,
          art: <TileArt name={ready.champion} />,
        }}
      />
    )
  if (next)
    return (
      <PictureTile
        name={`${name(slugs.opponent)} then bans`}
        call={{
          page: theirs.champion(next.champion),
          title: next.champion,
          ...numberOf(next.rate),
          league: banWords(next, name(slugs.team), name(slugs.opponent)),
          test: <Holds kind="ban_in_list" />,
          art: <TileArt name={next.champion} />,
        }}
      />
    )
  return null
}
