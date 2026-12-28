import type { EconomyOut } from '@/api/generated'
import { GapList, type GapItem } from '@/components/shared/gap-list'
import { Holds } from '@/components/shared/holds'
import { Bento, Tile } from '@/components/shared/bento'
import { Block, type Line } from '@/components/shared/layout'
import { LevelTimes } from '@/components/shared/level-times'
import { Share } from '@/components/shared/share'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { CheckpointLine } from '@/components/viz/checkpoint-line'
import { GREY_UNDER, isSmall, solid, percent, xOfN } from '@/lib/stats/shapes'
import { gapLine, tip } from '@/lib/stats/tip'
import { capitalise } from '@/lib/text/format'
import { gold } from './gold'
import { unitCount } from '@/lib/text/units'

function verdictLines({ gd15 }: EconomyOut) {
  const items: Line[] = []
  if (gd15 && gd15.gold_at_15 !== null && solid(gd15.ahead_in))
    items.push({
      lead: `They are ahead in gold at 15:00 in ${percent(gd15.ahead_in)}% of games.`,
      rest: (
        <>
          Mean gold lead at 15:00{' '}
          <span className="font-medium text-gold">{gold(gd15.gold_at_15)}</span>, against a league
          mean of 0. <Share share={gd15.ahead_in} unit="games" percent />
        </>
      ),
    })
  return items
}

function Ladder({ ladder }: { ladder: EconomyOut['ladder'] }) {
  const rows = ladder.filter((l) => l.gold_diff !== null && l.league_gold_diff !== null)
  return (
    <>
      <CheckpointLine
        unit=""
        team={rows.map((l) => ({
          minute: l.minute,
          label: '',
          value: Math.round(l.gold_diff!),
          sample: l.games,
        }))}
        league={rows.map((l) => ({ minute: l.minute, value: Math.round(l.league_gold_diff!) }))}
      />
    </>
  )
}

const laneGaps = (roles: EconomyOut['roles']): GapItem[] =>
  roles.flatMap((r) =>
    r.gold_diff_15 === null
      ? []
      : [
          {
            key: r.role,
            label: <span className="capitalize">{r.role}</span>,
            value: r.gold_diff_15,
            league: 0,
            text: gold(r.gold_diff_15),
            games: unitCount(r.games),
            small: r.games < GREY_UNDER,
            tip: tip(
              `${capitalise(r.role)} lane`,
              `${gold(r.gold_diff_15)} gold on the lane opponent at 15:00`,
              `Mean of ${unitCount(r.games)}`,
            ),
          },
        ],
  )

const farmGaps = (players: EconomyOut['players']): GapItem[] =>
  players.flatMap((p) => {
    const { cs_per_min_15: own, league_cs_per_min_15: league } = p
    if (own === null || league === null) return []
    const cs = (v: number) => v.toFixed(1)
    return [
      {
        key: p.role,
        label: (
          <>
            {p.name} <span className="text-muted-foreground capitalize">{p.role}</span>
          </>
        ),
        value: own,
        league,
        text: cs(own),
        leagueText: cs(league),
        games: unitCount(p.games),
        small: p.games < GREY_UNDER,
        tip: tip(
          `${p.name}: ${cs(own)} creeps a minute at 15:00`,
          gapLine(own, league, cs),
          `Mean of ${unitCount(p.games)}`,
        ),
      },
    ]
  })

function wardsAndPlates({ control_wards: wards, outer_plates: plates }: EconomyOut): GapItem[] {
  const rows = [
    wards && {
      key: 'wards',
      name: 'Control wards bought, per minute',
      value: wards.buys_per_min,
      league: wards.league_buys_per_min,
      games: wards.games,
      kind: wards.kind ?? ('control_wards' as const),
    },
    plates && {
      key: 'plates',
      name: 'Turret plates before 14:00, per game',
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
            label: (
              <>
                {x.name} <Holds kind={x.kind} />
              </>
            ),
            value: x.value,
            league: x.league,
            text: two(x.value),
            leagueText: two(x.league),
            games: xOfN(x.games),
            small: isSmall(x.games),
            tip: tip(`${x.name}: ${two(x.value)}`, gapLine(x.value, x.league, two), xOfN(x.games)),
          },
        ],
  )
}

function EconomyBlocks({ e }: { e: EconomyOut }) {
  const extra = wardsAndPlates(e)
  return (
    <Bento page="economy">
      <Tile id="lanes" span={6}>
        <Block
          mark="gold"
          title="Which lane wins gold?"
          lead="Right of the line: ahead of the lane opponent at 15:00."
          sub="Mean gold against the opposing laner at 15:00, over the games with a value."
        >
          <GapList name="even" least={200} items={laneGaps(e.roles)} />
        </Block>
      </Tile>
      <Tile id="farm" span={6}>
        <Block
          mark="sword"
          title="Who farms more than the league?"
          aside={<Holds kind="cs15" />}
          lead="Creeps a minute. Right of the line: more than the league in the role."
          sub="Creep score per minute at 15:00, each role's main player. Roles with under 2 games are left out."
        >
          <GapList items={farmGaps(e.players)} />
        </Block>
      </Tile>
      {e.ladder.length > 0 && (
        <Tile id="growth" span={6}>
          <Block
            mark="gold"
            title="How does their gold lead grow?"
            aside={e.gd15 && <Holds kind={e.gd15.kind ?? 'gd15'} />}
            lead="Solid: them. Dashed: the league. Point at a dot for its games."
            sub="Mean gold lead at each checkpoint. Checkpoints under 2 games are left out."
          >
            <Ladder ladder={e.ladder} />
          </Block>
        </Tile>
      )}
      {extra.length > 0 && (
        <Tile id="wards" span={6}>
          <Block
            mark="ward"
            title="Do they buy more wards and take more plates?"
            lead="Right of the line: more than the league."
            sub="Averages over the games with a value. Plates are one number for all three lanes."
          >
            <GapList items={extra} />
          </Block>
        </Tile>
      )}
      {e.players.some((p) => p.levels?.length) && (
        <Tile id="levels" span={12}>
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
                    <span className="font-medium">{p.name}</span>{' '}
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

export function EconomyBody({ e }: { e: EconomyOut }) {
  return (
    <>
      <VerdictLines
        lines={verdictLines(e)}
        empty="Too few games for a verdict on their early gold."
      />
      <EconomyBlocks e={e} />
    </>
  )
}
