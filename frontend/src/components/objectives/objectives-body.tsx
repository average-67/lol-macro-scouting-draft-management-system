import { unitCount } from '@/lib/text/units'
import type { ObjectivesOut } from '@/api/generated'
import { GapList, type GapItem } from '@/components/shared/gap-list'
import { Holds } from '@/components/shared/holds'
import { Bento, Tile } from '@/components/shared/bento'
import { Block } from '@/components/shared/layout'
import { StatTile } from '@/components/shared/plots'
import { isSmall, xOfN } from '@/lib/stats/shapes'
import { gapLine, tip } from '@/lib/stats/tip'
import { clock } from '@/lib/text/format'
import { type MacroLine, macroLines } from './objective-data'
import { EarlyGoals } from './early-goals'
import { FirstHero, firstsOf, FirstTile } from './firsts'
import { VisionBeforeBlock } from './vision-before'
import { FirstInhibitor } from './first-inhibitor'
import { Timeline } from './timeline'
import { TurretMap } from './turret-map'

function macroGap(l: MacroLine): GapItem[] {
  if (l.team === null) return []
  const own = l.teamText ?? l.fmt(l.team)
  const n = xOfN(l.games, l.unit)
  return [
    {
      key: l.name,
      label: (
        <>
          {l.name} <Holds kind={l.kind} />
        </>
      ),
      value: l.team,
      league: l.league,
      text: own,
      leagueText: l.league === null ? undefined : l.fmt(l.league),
      games: l.note ?? n,
      small: isSmall(l.games),
      tip: tip(`${l.name}: ${own}`, !l.teamText && gapLine(l.team, l.league, l.fmt), n),
    },
  ]
}

export function Body({ o }: { o: ObjectivesOut }) {
  const [top, ...others] = firstsOf(o)
  const beside = others.slice(0, 2)
  const rest = others.slice(2)
  return (
    <Bento page="objectives">
      <Tile id="answer" span={8} tall narrow="row">
        <FirstHero key={top!.name} f={top!} />
      </Tile>
      {beside.map((f, i) => (
        <Tile key={f.name} id={`first-${i + 2}`} span={4}>
          <FirstTile f={f} />
        </Tile>
      ))}
      <Tile id="firsts" span={5}>
        <Block
          mark={rest[0]?.mark ?? 'dragon'}
          title="What else do they take early?"
          lead="Bar past the line: more often than the league."
          sub="Out of the games where one fell. The line is the league for their mix of sides. The time is the median of those games."
        >
          <ul className="grid h-full auto-rows-fr gap-2">
            {rest.map(({ name, mark, side, clock_s, league_clock_s }) => (
              <StatTile
                key={name}
                mark={mark}
                foot={
                  clock_s !== null && (
                    <>
                      at <b className="text-foreground">{clock(clock_s)}</b>
                      {league_clock_s !== null && `, league ${clock(league_clock_s)}`}
                    </>
                  )
                }
                label={`First ${name}`}
                share={side.took}
                league={side.league ? 100 * side.league.share : undefined}
                unit="games"
              />
            ))}
            <StatTile
              label="Herald, grubs or dragon by 9:00"
              share={o.first_epic_by_9.took}
              league={o.first_epic_by_9.league}
              unit="games"
            />
          </ul>
        </Block>
      </Tile>
      <Tile id="early" span={7}>
        <EarlyGoals />
      </Tile>
      <Tile id="map" span={12}>
        <Block
          mark="turret"
          title="What falls, and when?"
          lead="Red: enemy turrets they take. Blue: their own that fall."
          sub={`How often each turret fell in ${unitCount(o.turrets[0]?.took.total ?? 0)}, and its median time. Drawn from their base, on either side.`}
        >
          <div className="grid items-center gap-x-10 gap-y-6 @3xl:grid-cols-2">
            <TurretMap turrets={o.turrets} />
            <div className="min-w-0">
              <Timeline turrets={o.turrets} />
            </div>
          </div>
        </Block>
      </Tile>
      <Tile id="inhibitor" span={4}>
        <Block
          mark="inhibitor"
          title="Who breaks the first inhibitor?"
          lead="How often they take it or lose it first, and in which lane."
          sub="Who took the game's first inhibitor, its median time and lane, over the games where one fell. A record, not a forecast."
        >
          <FirstInhibitor first={o.first_inhibitor} />
        </Block>
      </Tile>
      <Tile id="macro" span={4}>
        <Block
          mark="ward"
          title="Where do they differ on dragons and vision?"
          lead="Right of the line: more than the league."
          sub="Their average per game against the league's."
        >
          <GapList items={macroLines(o).flatMap(macroGap)} />
        </Block>
      </Tile>
      <Tile id="wards" span={4}>
        <VisionBeforeBlock rows={o.vision_before ?? []} />
      </Tile>
    </Bento>
  )
}
