import type { ObjectivesOut } from '@/api/generated'
import { withLeague } from '@/components/shared/league'
import { Block } from '@/components/shared/layout'
import { Stat, Stats } from '@/components/shared/stat'
import { live, percentText, shareText } from '@/lib/stats/shapes'
import { gamesLine, tip } from '@/lib/stats/tip'
import { clock } from '@/lib/text/format'
import { inThousands, unitCount } from '@/lib/text/units'

type BigOnesProps = { o: ObjectivesOut }

export function BigOnes({ o }: BigOnesProps) {
  const { first_blood: blood, dragon_soul: soul, barons, late_grouping: late } = o
  return (
    <Block
      mark="baron"
      title="What do the big moments bring?"
      lead="Past the line: more often than the league."
      sub="A record of past games, not a forecast. Together after 20:00: four or more players away from the base, counted every 15 seconds."
    >
      <Stats label="Big moments">
        <Stat
          mark="sword"
          label="First kill of the game"
          share={blood.took.team}
          league={blood.took.league}
          note={
            <>
              {blood.clock_s !== null && `At ${clock(blood.clock_s)}. `}
              {live(blood.won) && `Then won ${percentText(blood.won)}`}
            </>
          }
          hint={live(blood.won) ? `Then won: ${gamesLine(blood.won)}` : undefined}
        />
        <Stat
          mark="dragon"
          label="Dragon soul"
          share={soul.reached.team}
          league={soul.reached.league}
          note={live(soul.won) && `Then won ${percentText(soul.won)}`}
          hint={live(soul.won) ? `Then won: ${gamesLine(soul.won)}` : undefined}
        />
        <Stat
          mark="baron"
          label="Took a Baron"
          share={barons.games.team}
          league={barons.games.league}
          note={
            barons.buildings_per_baron !== null && (
              <span
                tabIndex={0}
                data-tip={tip(
                  'After a Baron',
                  `${barons.buildings_per_baron} turrets and inhibitors within 3 minutes`,
                  barons.gold_per_baron !== null &&
                    `${inThousands(barons.gold_per_baron)} gold while the buff lasted`,
                  barons.league_gold_per_baron !== null &&
                    `The league: ${inThousands(barons.league_gold_per_baron)} gold`,
                  `Mean of ${unitCount(barons.barons, 'Barons')}`,
                )}
                className="rounded-xs focus-visible:outline-2 focus-visible:outline-ring"
              >
                {barons.buildings_per_baron.toFixed(1)} buildings each{' '}
                {barons.league_buildings_per_baron !== null &&
                  withLeague(`league ${barons.league_buildings_per_baron.toFixed(1)}`)}
              </span>
            )
          }
        />
        <Stat
          mark="support"
          label="Together after 20:00"
          share={late.team}
          league={late.league}
          unit="moments"
          tip={tip(
            'Together after 20:00',
            `${shareText(late.team, 'moments')}`,
            `The league: ${shareText(late.league, 'moments')}`,
          )}
        />
      </Stats>
    </Block>
  )
}
