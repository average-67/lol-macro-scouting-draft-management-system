import { unitCount } from '@/lib/text/units'
import type { ObjectivesOut } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { Bento, Tile } from '@/components/shared/bento'
import { GapList, type GapItem } from '@/components/shared/gap-list'
import { Holds } from '@/components/shared/holds'
import { Block } from '@/components/shared/layout'
import { Against } from '@/components/shared/row'
import { Stat, Stats } from '@/components/shared/stat'
import { TimeDots, type TimeRow } from '@/components/shared/time-dots'
import { useAccuracyRow } from '@/hooks/use-accuracy'
import { useTeamName } from '@/hooks/use-teams'
import { isSmall, xOfN } from '@/lib/stats/shapes'
import { sampleLine } from '@/lib/stats/count'
import { gamesLine, gapLine, tip } from '@/lib/stats/tip'
import { clock, clockLine, sampleText } from '@/lib/text/format'
import {
  dragonsAGame,
  type EarlyMark,
  earlyMarks,
  type MacroLine,
  macroLines,
} from './objective-data'
import { Glyph } from '@/components/shared/glyph'
import { TONE } from '@/lib/game/tones'
import { BigOnes } from './big-ones'
import { EarlyGoals } from './early-goals'
import { FirstHero, firstsOf, FirstTile } from './firsts'
import { VisionBeforeBlock } from './vision-before'
import { FirstInhibitor } from './first-inhibitor'
import { Timeline } from './timeline'
import { TurretMap } from './turret-map'

const earlyRow = (m: EarlyMark): TimeRow => ({
  key: m.label,
  group: m.label,
  label: m.label,
  icon: (
    <span data-tone={TONE[m.mark]} className="inline-flex">
      <Glyph name={m.mark} className="size-5 text-tone" />
    </span>
  ),
  value: (
    <Against
      text={clock(m.seconds)}
      league={m.league === null ? undefined : clock(m.league)}
      sample={xOfN(m.sample)}
      few={isSmall(m.sample)}
    />
  ),
  dots: [
    { key: 'league', seconds: m.league },
    { key: 'team', seconds: m.seconds },
  ],
  few: isSmall(m.sample),
  tip: tip(
    `${m.label} at ${clock(m.seconds)}`,
    clockLine(m.seconds, m.league),
    `They took it first: ${gamesLine(m.sample)}`,
  ),
})

function macroGap(l: MacroLine): GapItem[] {
  if (l.team === null) return []
  const own = l.fmt(l.team)
  return [
    {
      key: l.name,
      label: l.name,
      badge: <Holds kind={l.kind} />,
      value: l.team,
      league: l.league,
      text: own,
      leagueText: l.league === null ? undefined : l.fmt(l.league),
      games: sampleText(l.games),
      small: isSmall(l.games),
      tip: tip(`${l.name}: ${own}`, gapLine(l.team, l.league, l.fmt), sampleLine(l.games)),
    },
  ]
}

function DragonShare({ o }: { o: ObjectivesOut }) {
  return (
    <BarList
      unit="dragons"
      items={[
        {
          key: 'dragons',
          label: 'Dragon share',
          test: { row: useAccuracyRow('dragon_share') },
          note: dragonsAGame(o),
          share: o.dragon_share.dragons,
          ref: o.dragon_share.league,
        },
      ]}
    />
  )
}

export function Body({ o }: { o: ObjectivesOut }) {
  const team = useTeamName()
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
      <Tile id="times" span={8}>
        <Block
          mark="herald"
          title="How early do they take the first ones?"
          lead="Bright line: faster than the league. Gray line: slower."
          sub="Median time, over the games of 10:00 or longer where they took it first."
        >
          <div className="[--label:7rem]">
            <TimeDots
              label="Median time of each first objective"
              format={clock}
              few="games"
              joined
              marks={[
                { key: 'team', name: team, look: 'bg-bar' },
                { key: 'league', name: 'League', look: 'bg-muted-foreground' },
              ]}
              rows={earlyMarks(o).map(earlyRow)}
            />
          </div>
        </Block>
      </Tile>
      <Tile id="firsts" span={4}>
        <Block
          mark="dragon"
          title="Other firsts"
          lead="Bar past the line: more often than the league."
          sub="Out of the games where one fell. The line is the league for their mix of sides."
        >
          <Stats label="Other first objectives">
            {rest.map(({ name, mark, side }) => (
              <Stat
                key={name}
                label={`First ${name}`}
                share={side.took}
                league={side.league ? 100 * side.league.share : undefined}
                mark={mark}
              />
            ))}
            <Stat
              label="Herald, grubs or dragon by 9:00"
              share={o.first_epic_by_9.took}
              league={o.first_epic_by_9.league}
            />
          </Stats>
        </Block>
      </Tile>
      <Tile id="big-ones" span={12}>
        <BigOnes o={o} />
      </Tile>
      <Tile id="early" span={12}>
        <EarlyGoals />
      </Tile>
      <Tile id="map" span={12}>
        <Block
          mark="turret"
          title="What falls, and when?"
          lead="The enemy turrets they take, and their own that fall. Coloured line: earlier than the league."
          sub={`How often each turret fell in ${unitCount(o.turrets[0]?.took.total ?? 0)}, and its median time. Drawn from their base, on either side.`}
        >
          <div className="grid gap-x-10 gap-y-6 @3xl:grid-cols-2">
            <TurretMap turrets={o.turrets} />
            <div className="min-w-0">
              <Timeline turrets={o.turrets} />
            </div>
          </div>
        </Block>
      </Tile>
      <Tile id="inhibitor" span={6} tall>
        <Block
          mark="inhibitor"
          title="Who breaks the first inhibitor?"
          lead="How often, when and in which lane."
          sub="Who took the game's first inhibitor, its median time and lane, over the games where one fell. A record, not a forecast."
        >
          <FirstInhibitor first={o.first_inhibitor} />
        </Block>
      </Tile>
      <Tile id="macro" span={6}>
        <Block
          mark="ward"
          title="Dragons and vision"
          lead="Past the line: more than the league."
          sub="Their average a game against the league's."
        >
          <DragonShare o={o} />
          <GapList items={macroLines(o).flatMap(macroGap)} />
        </Block>
      </Tile>
      <Tile id="wards" span={6}>
        <VisionBeforeBlock rows={o.vision_before ?? []} />
      </Tile>
    </Bento>
  )
}
