import type { HabitsOut, MatchupOut } from '@/api/generated'
import { TileArt, useSplash } from '@/components/shared/champion-icon'
import { Hero, PictureTile } from '@/components/shared/hero'
import { Holds } from '@/components/shared/holds'
import type { usePlan } from '@/components/start/answer'
import { teamTarget } from '@/lib/nav/nav'
import { numberOf, percentText, xOfN } from '@/lib/stats/shapes'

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
    name: 'Side by side',
    line: `${s.reason ? `No verdict: ${REASONS[s.reason]}` : 'No verdict on the season records'}${but}.`,
  }
}

type MatchupHeroProps = StrengthProps & { theirs?: HabitsOut }

/** Both teams on their records this season, over what the opponent plays most. */
export function MatchupHero({ theirs, ...both }: MatchupHeroProps) {
  const { m, team, opponent, slugs } = both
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
      title="Who is ahead?"
      lead="Games won this season, and the chance of one game between them."
      sub="From season records and ratings, not a promise: the badge opens its test on later games."
      name={name}
      note={s.season && `Season ${s.season}`}
      test={s.word === 'edge' && <Holds kind="win_gate" />}
      ground={useSplash(most?.champion)}
      stats={[
        ...records.flatMap(({ label, record }) =>
          record ? [{ label, ...numberOf(record, 'games won') }] : [],
        ),
        ...(m.win
          ? [
              {
                label: 'Chance a game',
                value: (
                  <>
                    {m.win.chance}% <Holds kind={m.win.kind ?? 'win_estimate'} />
                  </>
                ),
                sample: `${team}, from ${played(slugs.team)} and ${played(slugs.opponent)} games`,
                tip: `Chance that ${team} wins one game: ${m.win.blue}% on blue, ${m.win.red}% on red`,
              },
            ]
          : []),
      ]}
      actions={[
        { label: 'Try the draft', to: teamTarget(slugs.team, 'draft', { vs: slugs.opponent }) },
        { label: 'Match report', to: teamTarget(slugs.team, 'report', { vs: slugs.opponent }) },
      ]}
    >
      {line}
    </Hero>
  )
}

type PlanTilesProps = { plan: NonNullable<ReturnType<typeof usePlan>>; slugs: Slugs }

export function BanTile({ plan: { ban }, slugs }: PlanTilesProps) {
  if (!ban) return null
  return (
    <PictureTile
      name="Ban this"
      call={{
        page: teamTarget(slugs.team, 'draft', { vs: slugs.opponent }),
        title: ban.champion,
        value: percentText(ban.rate),
        sample: xOfN(ban.rate),
        league: ban.in_pool_of ? `${ban.in_pool_of} plays it` : 'They may leave it open',
        test: <Holds kind="ban_in_list" />,
        art: <TileArt name={ban.champion} />,
      }}
    />
  )
}

export function ReadyTile({ plan: { ready, next }, slugs }: PlanTilesProps) {
  if (ready)
    return (
      <PictureTile
        name={`Have ready for ${ready.line.in_pool_of}`}
        call={{
          page: teamTarget(slugs.team, 'players', { player: ready.line.in_pool_of }),
          title: ready.champion,
          value: percentText(ready.line.rate),
          sample: xOfN(ready.line.rate, 'meetings'),
          league: `They ban ${ready.line.champion}`,
          test: <Holds kind="instead_in_list" />,
          art: <TileArt name={ready.champion} />,
        }}
      />
    )
  if (next)
    return (
      <PictureTile
        name="Then ban"
        call={{
          page: teamTarget(slugs.team, 'draft', { vs: slugs.opponent }),
          title: next.champion,
          value: percentText(next.rate),
          sample: xOfN(next.rate),
          league: next.in_pool_of ? `${next.in_pool_of} plays it` : undefined,
          test: <Holds kind="ban_in_list" />,
          art: <TileArt name={next.champion} />,
        }}
      />
    )
  return null
}
