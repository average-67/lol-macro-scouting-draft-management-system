import { Coins, UserRound } from 'lucide-react'
import type { EconomyOut, Share } from '@/api/generated'
import { GapChart, type GapStep } from '@/components/shared/gap-chart'
import { GapList, type GapItem } from '@/components/shared/gap-list'
import { GoLink } from '@/components/shared/go'
import { useSplash } from '@/components/shared/champion-icon'
import { Hero } from '@/components/shared/hero'
import { Holds } from '@/components/shared/holds'
import { Bento, Tile } from '@/components/shared/bento'
import { Block } from '@/components/shared/layout'
import { LevelTimes } from '@/components/shared/level-times'
import { GREY_UNDER, numberOf, percent, solid } from '@/lib/stats/shapes'
import type { TipCard } from '@/lib/stats/tip'
import { seriesCard, valueCard } from '@/lib/stats/tip-cards'
import { rankRow } from '@/lib/stats/tip-rows'
import { capitalise, sampleText } from '@/lib/text/format'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { mainOf, useFive } from '@/hooks/use-five'
import { useLineup } from '@/hooks/use-lineup'
import { gapInThousands, signedText, unitCount } from '@/lib/text/units'

const two = (v: number) => v.toFixed(2)
const EVEN = 5 // percentage points either side of half

function aheadLine(ahead?: Share) {
  if (!solid(ahead)) return 'Too few games for a verdict on their early gold.'
  const lean = percent(ahead) - 50
  if (Math.abs(lean) < EVEN) return 'They are ahead at 15:00 in about half of their games.'
  return `They are ${lean > 0 ? 'ahead' : 'behind'} at 15:00 more often than not.`
}

const IN_GOLD = (
  <>
    <Coins aria-hidden className="mr-1 inline size-3.5 align-[-2px]" />
    gold
  </>
)

/** Their gold at 15:00, on the champion of the lane that wins the most. */
function GoldHero({ e }: { e: EconomyOut }) {
  const { gd15, control_wards: wards, outer_plates: plates } = e
  const five = useFive()
  const best = e.roles
    .filter((r) => r.gold_diff_15 !== null)
    .toSorted((a, b) => b.gold_diff_15! - a.gold_diff_15!)[0]
  const ahead = gd15 && numberOf(gd15.ahead_in)
  return (
    <Hero
      mark="gold"
      title="How is their early gold?"
      lead="Mean gold lead at 15:00. The league's is 0."
      sub={`${gd15 ? `Mean of ${sampleText(gd15.games)}. ` : ''}Turret plates and control wards are averages over the games with a value, beside the league's.`}
      name={gd15?.gold_at_15 != null ? `${signedText(gd15.gold_at_15)} gold` : 'Too few games'}
      note={gd15 && `at 15:00`}
      test={gd15 && <Holds kind={gd15.kind ?? 'gd15'} />}
      ground={useSplash(mainOf(five, best?.role))}
      stats={[
        ...(ahead
          ? [
              {
                label: 'Ahead at 15:00',
                ...ahead,
                ...(!ahead.few && { sample: IN_GOLD, tip: ahead.sample }),
              },
            ]
          : []),
        ...(plates?.plates_per_game != null
          ? [
              {
                label: 'Turret plates a game',
                value: two(plates.plates_per_game),
                test: <Holds kind={plates.kind ?? 'outer_plates'} />,
                league: `league ${plates.league_plates_per_game == null ? '—' : two(plates.league_plates_per_game)}`,
                tip: valueCard('Turret plates a game', plates.plates_per_game, {
                  text: two,
                  league: plates.league_plates_per_game,
                  sub: 'Before 14:00, all three lanes',
                  count: sampleText(plates.games),
                }),
              },
            ]
          : []),
        ...(wards?.buys_per_min != null
          ? [
              {
                label: 'Control wards a minute',
                value: two(wards.buys_per_min),
                test: <Holds kind={wards.kind ?? 'control_wards'} />,
                league: `league ${wards.league_buys_per_min == null ? '—' : two(wards.league_buys_per_min)}`,
                tip: valueCard('Control wards a minute', wards.buys_per_min, {
                  text: two,
                  league: wards.league_buys_per_min,
                  sub: 'Control wards bought',
                  count: sampleText(wards.games),
                }),
              },
            ]
          : []),
      ]}
    >
      {aheadLine(gd15?.ahead_in)}
    </Hero>
  )
}

function goldSteps(ladder: EconomyOut['ladder']): GapStep[] {
  const known = ladder.flatMap((l) =>
    l.gold_diff === null || l.league_gold_diff === null
      ? []
      : [
          {
            ...l,
            own: Math.round(l.gold_diff),
            league: Math.round(l.league_gold_diff),
          },
        ],
  )
  const points = known.map((l) => ({
    name: `${l.minute} min`,
    value: l.own,
    text: signedText(l.own),
    few: l.games.count < GREY_UNDER,
  }))
  const league = known.map((l) => l.league || null)
  return known.map((l, i) => {
    const gap = l.own - l.league
    return {
      key: String(l.minute),
      label: `${l.minute} min`,
      gap,
      text: gapInThousands(gap),
      few: l.games.count < GREY_UNDER,
      tip: seriesCard('Gold lead', points, i, {
        league,
        text: signedText,
        count: sampleText(l.games),
      }),
    }
  })
}

type RoleNameProps = { name: string; role: string }

const RoleName = ({ name, role }: RoleNameProps) => (
  <>
    {name}
    <span className="inline-block whitespace-pre text-muted-foreground capitalize">
      {` ${role}`}
    </span>
  </>
)

type Lineup = ReturnType<typeof useLineup>
type Five = ReturnType<typeof useFive>

const pictureOf = (champion?: string) =>
  champion ? (
    <ChampionIcon name={champion} size={40} className="rounded-full" />
  ) : (
    <span
      aria-hidden
      className="grid size-10 shrink-0 place-items-center rounded-full bg-track text-muted-foreground"
    >
      <UserRound className="size-5" />
    </span>
  )

const traitOf = (five: Five, name: string | undefined, trait: string) =>
  five?.find((p) => p.name === name)?.traits?.find((t) => t.trait === trait)

function laneCard(r: EconomyOut['roles'][number], name: string | undefined, five: Five): TipCard {
  const rows = [10, 20].flatMap((minute) => {
    const t = traitOf(five, name, `gold_diff_${minute}`)
    return t ? [{ name: `At ${minute}:00`, value: signedText(t.value) }] : []
  })
  const same = traitOf(five, name, 'gold_diff_15')?.played.total === r.games
  return {
    title: name ?? capitalise(r.role),
    value: signedText(r.gold_diff_15!),
    count: unitCount(r.games),
    few: r.games < GREY_UNDER,
    ...(same && rows.length && { sub: 'Gold lead at 15:00 on the lane opponent', rows }),
  }
}

function farmCard(p: EconomyOut['players'][number], five: Five): TipCard {
  const t = traitOf(five, p.name, 'cs_per_min_15')
  const card = {
    title: p.name,
    count: unitCount(p.games),
    few: p.games < GREY_UNDER,
  }
  if (t?.played.total !== p.games) return card
  return valueCard(p.name, p.cs_per_min_15!, {
    ...card,
    text: perMinute,
    league: p.league_cs_per_min_15,
    sub: 'Creeps per minute, first 15 minutes',
    rows: [rankRow(t)],
  })
}

const perMinute = (v: number) => v.toFixed(1)

const laneGaps = (
  { roles, players }: EconomyOut,
  player: Lineup['player'],
  five: Five,
): GapItem[] =>
  roles.flatMap((r) => {
    const laner = players.find((p) => p.role === r.role)
    return r.gold_diff_15 === null
      ? []
      : [
          {
            key: r.role,
            link: laner && player(laner.name),
            icon: pictureOf(mainOf(five, r.role)),
            label: laner ? (
              <RoleName name={laner.name} role={r.role} />
            ) : (
              <span className="capitalize">{r.role}</span>
            ),
            value: r.gold_diff_15,
            league: 0,
            text: signedText(r.gold_diff_15),
            games: unitCount(r.games),
            small: r.games < GREY_UNDER,
            tip: laneCard(r, laner?.name, five),
          },
        ]
  })

const farmGaps = (players: EconomyOut['players'], to: Lineup['player'], five: Five): GapItem[] =>
  players.flatMap((p) => {
    const { cs_per_min_15: own, league_cs_per_min_15: league } = p
    if (own === null || league === null) return []
    return [
      {
        key: p.role,
        link: to(p.name),
        icon: pictureOf(mainOf(five, p.name)),
        label: <RoleName name={p.name} role={p.role} />,
        value: own,
        league,
        text: perMinute(own),
        leagueText: perMinute(league),
        games: unitCount(p.games),
        small: p.games < GREY_UNDER,
        tip: farmCard(p, five),
      },
    ]
  })

export function EconomyBody({ e }: { e: EconomyOut }) {
  const { player } = useLineup()
  const five = useFive()
  return (
    <Bento page="economy">
      <Tile id="answer" span={8} tall narrow="row">
        <GoldHero e={e} />
      </Tile>
      <Tile id="lanes" span={4} tall narrow="row">
        <Block
          mark="gold"
          title="Which lane wins gold?"
          lead="Right of the line: ahead of the lane opponent at 15:00."
          sub="Mean gold against the opposing laner at 15:00, over the games with a value."
        >
          <GapList least={200} items={laneGaps(e, player, five)} />
        </Block>
      </Tile>
      <Tile id="farm" span={6}>
        <Block
          mark="camp"
          title="Who farms more than the league?"
          test={<Holds kind="cs15" />}
          lead="Creeps per minute. Right of the line: more than the league in the role."
          sub="Minions and monsters killed per minute in the first 15 minutes, by the current five. Roles with under 2 games are left out."
        >
          <GapList items={farmGaps(e.players, player, five)} />
        </Block>
      </Tile>
      {e.ladder.length > 0 && (
        <Tile id="growth" span={6}>
          <Block
            mark="gold"
            title="How does their gold lead grow?"
            test={e.gd15 && <Holds kind={e.gd15.kind ?? 'gd15'} />}
            lead="Dot above the line: ahead."
            sub="Mean gold lead at each checkpoint. Checkpoints under 2 games are left out."
          >
            <GapChart
              steps={goldSteps(e.ladder)}
              least={400}
              axis="Minute of the game"
              few="games"
            />
          </Block>
        </Tile>
      )}
      {e.players.some((p) => p.levels?.length) && (
        <Tile id="levels" span={12}>
          <Block
            mark="level"
            title="Who levels early?"
            lead="Left of the line: faster than the league in the role."
            sub="Median time each role's main player reaches the level, over the games they did."
          >
            <LevelTimes
              label="Level times by player"
              rows={e.players.map((p) => ({
                key: p.name,
                name: (
                  <>
                    <span className="font-medium">
                      <GoLink go={player(p.name)}>{p.name}</GoLink>
                    </span>{' '}
                    <span className="text-caption text-muted-foreground capitalize @md:block">
                      {p.role}
                    </span>
                  </>
                ),
                levels: p.levels ?? [],
              }))}
            />
          </Block>
        </Tile>
      )}
    </Bento>
  )
}
