import type { EconomyOut } from '@/api/generated'
import { useLineup } from '@/hooks/use-lineup'
import { GapChart } from '@/components/shared/gap-chart'
import { GapList, type GapItem } from '@/components/shared/gap-list'
import { GoLink } from '@/components/shared/go'
import { Holds } from '@/components/shared/holds'
import { Block, Grid2, type Line, Verdict } from '@/components/shared/layout'
import { LevelTimes } from '@/components/shared/level-times'
import { Share } from '@/components/shared/share'
import { useTeamName } from '@/hooks/use-teams'
import { countText, GREY_UNDER, isSmall, percentText, solid } from '@/lib/stats/shapes'
import { sampleLine } from '@/lib/stats/count'
import { fewNote, gapLine, tip } from '@/lib/stats/tip'
import { capitalise, sampleText } from '@/lib/text/format'
import { gapInThousands, signedText, unitCount } from '@/lib/text/units'

function verdictLines({ gd15 }: EconomyOut) {
  const items: Line[] = []
  if (gd15 && gd15.gold_at_15 !== null && solid(gd15.ahead_in))
    items.push({
      lead: `They are ahead in gold at 15:00 in ${percentText(gd15.ahead_in)} of games.`,
      rest: (
        <>
          Mean gold lead at 15:00{' '}
          <span className="font-medium text-foreground">{signedText(gd15.gold_at_15)}</span>, the
          league 0. Ahead in <Share share={gd15.ahead_in} unit="games" percent />.
        </>
      ),
    })
  return items
}

const goldSteps = (ladder: EconomyOut['ladder']) =>
  ladder.flatMap((l) => {
    if (l.gold_diff === null || l.league_gold_diff === null) return []
    const own = Math.round(l.gold_diff)
    const league = Math.round(l.league_gold_diff)
    const gap = own - league
    return [
      {
        key: String(l.minute),
        label: `${l.minute} min`,
        gap,
        text: gapInThousands(gap),
        amount: countText(l.games.count),
        few: l.games.count < GREY_UNDER,
        tip: tip(
          `${l.minute} min: ${signedText(own)} gold`,
          gapLine(own, league, countText),
          sampleLine(l.games, l.games.count),
        ),
      },
    ]
  })

type Lineup = ReturnType<typeof useLineup>

const laneGaps = (roles: EconomyOut['roles'], { lineup, player }: Lineup): GapItem[] =>
  roles.flatMap((r) => {
    const laner = lineup.find((p) => p.role === r.role)
    return r.gold_diff_15 === null
      ? []
      : [
          {
            key: r.role,
            link: laner && player(laner.name),
            label: <span className="capitalize">{r.role}</span>,
            value: r.gold_diff_15,
            league: 0,
            text: signedText(r.gold_diff_15),
            games: unitCount(r.games),
            small: r.games < GREY_UNDER,
            tip: tip(
              capitalise(r.role),
              `${signedText(r.gold_diff_15)} gold on the lane opponent at 15:00`,
              `Mean of ${unitCount(r.games)}${fewNote(r.games)}`,
            ),
          },
        ]
  })

const farmGaps = (players: EconomyOut['players'], to: Lineup['player']): GapItem[] =>
  players.flatMap((p) => {
    const { cs_per_min_15: own, league_cs_per_min_15: league } = p
    if (own === null || league === null) return []
    const cs = (v: number) => v.toFixed(1)
    return [
      {
        key: p.role,
        link: to(p.name),
        label: (
          <>
            {p.name}
            <span className="inline-block whitespace-pre text-muted-foreground capitalize">
              {` ${p.role}`}
            </span>
          </>
        ),
        value: own,
        league,
        text: cs(own),
        leagueText: cs(league),
        games: unitCount(p.games),
        small: p.games < GREY_UNDER,
        tip: tip(
          `${p.name}: ${cs(own)} creeps a minute to 15:00`,
          gapLine(own, league, cs),
          `Mean of ${unitCount(p.games)}${fewNote(p.games)}`,
        ),
      },
    ]
  })

function wardsAndPlates({ control_wards: wards, outer_plates: plates }: EconomyOut): GapItem[] {
  const rows = [
    wards && {
      key: 'wards',
      name: 'Control wards bought a minute',
      value: wards.buys_per_min,
      league: wards.league_buys_per_min,
      games: wards.games,
      kind: wards.kind ?? ('control_wards' as const),
    },
    plates && {
      key: 'plates',
      name: 'Turret plates a game, before 14:00',
      value: plates.plates_per_game,
      league: plates.league_plates_per_game,
      games: plates.games,
      kind: plates.kind ?? ('outer_plates' as const),
    },
  ]
  const two = (v: number) => v.toFixed(2)
  return rows.flatMap((x) =>
    !x || x.value === null || x.league === null
      ? []
      : [
          {
            key: x.key,
            label: x.name,
            badge: <Holds kind={x.kind} />,
            value: x.value,
            league: x.league,
            text: two(x.value),
            leagueText: two(x.league),
            games: sampleText(x.games),
            small: isSmall(x.games),
            tip: tip(
              `${x.name}: ${two(x.value)}`,
              gapLine(x.value, x.league, two),
              sampleLine(x.games),
            ),
          },
        ],
  )
}

function EconomyBlocks({ e }: { e: EconomyOut }) {
  const team = useTeamName()
  const lineup = useLineup()
  const extra = wardsAndPlates(e)
  return (
    <Grid2>
      <Block
        mark="gold"
        title="Which lane wins gold?"
        lead="Right of the line: ahead of the lane opponent at 15:00."
        sub="Mean gold against the opposing laner at 15:00, over the games with a value."
      >
        <GapList name="even" least={200} items={laneGaps(e.roles, lineup)} />
      </Block>
      <Block
        mark="sword"
        title="Who farms more than the league?"
        aside={<Holds kind="cs15" />}
        lead="Creeps a minute. Right of the line: more than the league in the role."
        sub="Creeps a minute to 15:00, each role's main player. Roles with under 2 games are left out."
      >
        <GapList items={farmGaps(e.players, lineup.player)} />
      </Block>
      {e.ladder.length > 0 && (
        <Block
          mark="gold"
          title="How does their gold lead grow?"
          aside={e.gd15 && <Holds kind={e.gd15.kind ?? 'gd15'} />}
          lead="Dot above the line: ahead. Point at a dot for its games."
          sub="Mean gold lead at each checkpoint. Checkpoints under 2 games are left out."
        >
          <GapChart
            names={[team, 'League']}
            steps={goldSteps(e.ladder)}
            least={400}
            caption={`Games with a value, of ${countText(e.ladder[0].games.total)}`}
            axis="Minute of the game"
            few="games"
          />
        </Block>
      )}
      {extra.length > 0 && (
        <Block
          mark="ward"
          title="Do they buy more wards and take more plates?"
          lead="Right of the line: more than the league."
          sub="Averages over the games with a value. Plates are one number for all three lanes."
        >
          <GapList items={extra} />
        </Block>
      )}
      {e.players.some((p) => p.levels?.length) && (
        <Block
          mark="level"
          title="Who levels early?"
          lead="Left of the line: earlier than the league in the role."
          sub="Median time each role's main player reaches the level, over the games they did."
        >
          <LevelTimes
            label="Level times by player"
            rows={e.players.map((p) => ({
              key: p.name,
              name: (
                <>
                  <span className="font-medium">
                    <GoLink go={lineup.player(p.name)}>{p.name}</GoLink>
                  </span>{' '}
                  <span className="text-caption text-muted-foreground capitalize sm:block">
                    {p.role}
                  </span>
                </>
              ),
              levels: p.levels ?? [],
            }))}
          />
        </Block>
      )}
    </Grid2>
  )
}

export function EconomyBody({ e }: { e: EconomyOut }) {
  const [line, ...more] = verdictLines(e)
  return (
    <>
      <Verdict line={line} more={more} empty="Too few games for a verdict on their early gold." />
      <EconomyBlocks e={e} />
    </>
  )
}
