import { Flagged, PlayerFlag } from '@/components/shared/pictures/player-flag'
import { Coins, UserRound } from 'lucide-react'
import type { EconomyOut, Share } from '@/api/generated'
import { GapChart, type GapStep } from '@/components/shared/charts/gap-chart'
import { GapList, type GapItem } from '@/components/shared/charts/gap-list'
import { GoLink } from '@/components/shared/layout/go'
import { useSplash } from '@/components/shared/pictures/champion-icon'
import { Hero } from '@/components/shared/cards/hero'
import { Holds } from '@/components/shared/cards/holds'
import { Bento, Tile } from '@/components/shared/layout/bento'
import { Block } from '@/components/shared/layout/block'
import { LevelTimes } from '@/components/shared/charts/level-times'
import { GREY_UNDER, isSmall, numberOf, percent, solid } from '@/lib/stats/shapes'
import type { TipCard } from '@/lib/stats/tip'
import { valueCard } from '@/lib/stats/tip-cards'
import { rankRow } from '@/lib/stats/tip-rows'
import { capitalise, sampleText } from '@/lib/text/format'
import { ChampionIcon } from '@/components/shared/pictures/champion-icon'
import { mainOf, useFive } from '@/hooks/data/use-five'
import { useLineup } from '@/hooks/data/use-lineup'
import { WonWhenBlock } from './won-when'
import { gapInThousands, signedText, unitCount } from '@/lib/text/units'

const two = (v: number) => v.toFixed(2)
const EVEN = 5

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
                tip: {
                  title: 'Turret plates a game',
                  sub: 'Before 14:00, all three lanes',
                  count: sampleText(plates.games),
                },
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
                tip: {
                  title: 'Control wards a minute',
                  sub: 'Control wards bought',
                  count: sampleText(wards.games),
                },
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
  return known.map((l) => {
    const gap = l.own - l.league
    const few = l.games.count < GREY_UNDER
    return {
      key: String(l.minute),
      label: `${l.minute} min`,
      gap,
      text: gapInThousands(gap),
      few,
      tip: valueCard('Gold lead', l.own, {
        text: signedText,
        league: l.league || null,
        sub: `${l.minute} min`,
        count: sampleText(l.games),
        few,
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

const pictureOf = (champion?: string, player?: string) =>
  champion ? (
    <ChampionIcon name={champion} player={player} size={40} className="rounded-full" />
  ) : (
    <Flagged player={player} size={40}>
      <span
        aria-hidden
        className="grid size-10 shrink-0 place-items-center rounded-full bg-track text-muted-foreground"
      >
        <UserRound className="size-5" />
      </span>
    </Flagged>
  )

const traitOf = (five: Five, name: string | undefined, trait: string) =>
  five?.find((p) => p.name === name)?.traits?.find((t) => t.trait === trait)

function laneCard(r: EconomyOut['roles'][number], name: string | undefined, five: Five): TipCard {
  const rows = [10, 20].flatMap((minute) => {
    const t = traitOf(five, name, `gold_diff_${minute}`)
    return t ? [{ name: `At ${minute}:00`, value: signedText(t.value) }] : []
  })
  const same = traitOf(five, name, 'gold_diff_15')?.played.count === r.games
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
    count: sampleText(t.played),
    few: isSmall(t.played),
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
            icon: pictureOf(mainOf(five, r.role), laner?.name),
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
        icon: pictureOf(mainOf(five, p.name), p.name),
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
            <GapChart steps={goldSteps(e.ladder)} least={400} axis="Minute of the game" />
          </Block>
        </Tile>
      )}
      {e.won_when.length > 0 && (
        <Tile id="won-when" span={12}>
          <WonWhenBlock list={e.won_when} />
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
                      <PlayerFlag handle={p.name} />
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
