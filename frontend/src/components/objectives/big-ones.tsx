import type { Compared, ObjectivesOut, Share } from '@/api/generated'
import { withLeague } from '@/components/shared/pictures/league'
import { Block } from '@/components/shared/layout/block'
import { Holds } from '@/components/shared/cards/holds'
import { Stat, Stats } from '@/components/shared/cards/stat'
import { tipOn } from '@/lib/app/tips/tips'
import { live, percentText } from '@/lib/stats/shapes'
import { shareCard, shareRow } from '@/lib/stats/tip-cards'
import { clock } from '@/lib/text/format'
import { dragonsAGame } from './objective-data'
import { inThousands, unitCount } from '@/lib/text/units'

const bigCard = (title: string, { team, league }: Compared, won: Share) =>
  shareCard(title, team, { league, rows: live(won) ? [shareRow('Then won', won)] : [] })

const leagueText = (value: number | null, text: (v: number) => string) =>
  value === null ? undefined : { value: text(value) }

type BigOnesProps = { o: ObjectivesOut }

export function BigOnes({ o }: BigOnesProps) {
  const { first_blood: blood, dragon_soul: soul, barons, late_grouping: late } = o
  return (
    <Block
      mark="baron"
      title="After big moments"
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
          tip={bigCard('First kill of the game', blood.took, blood.won)}
        />
        <Stat
          mark="dragon"
          label="Dragon soul"
          share={soul.reached.team}
          league={soul.reached.league}
          note={live(soul.won) && `Then won ${percentText(soul.won)}`}
          tip={bigCard('Dragon soul', soul.reached, soul.won)}
        />
        {live(o.dragon_share.dragons) && (
          <Stat
            mark="dragon"
            title="Dragon share"
            label={
              <span className="inline-flex items-center gap-2">
                Dragon share <Holds kind="dragon_share" />
              </span>
            }
            share={o.dragon_share.dragons}
            league={o.dragon_share.league}
            unit="dragons"
            note={dragonsAGame(o)}
          />
        )}
        <Stat
          mark="baron"
          label="Took a Baron"
          share={barons.games.team}
          league={barons.games.league}
          note={
            barons.buildings_per_baron !== null && (
              <span
                tabIndex={0}
                {...tipOn({
                  title: 'After a Baron',
                  count: unitCount(barons.barons, 'Barons'),
                  rows: [
                    {
                      name: 'Turrets and inhibitors in 3 minutes',
                      value: barons.buildings_per_baron.toFixed(1),
                      league: leagueText(barons.league_buildings_per_baron, (v) => v.toFixed(1)),
                    },
                    {
                      name: 'Gold while the buff lasted',
                      value:
                        barons.gold_per_baron === null ? '—' : inThousands(barons.gold_per_baron),
                      league: leagueText(barons.league_gold_per_baron, inThousands),
                    },
                  ],
                })}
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
          tip={shareCard('Together after 20:00', late.team, {
            unit: 'moments',
            league: late.league,
          })}
        />
      </Stats>
    </Block>
  )
}
