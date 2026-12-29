import type { GlyphName } from '@/lib/game/glyphs'
import { unitCount } from '@/lib/text/units'
import type { FirstSide, ObjectivesOut } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { GapList, type GapItem } from '@/components/shared/gap-list'
import { Holds } from '@/components/shared/holds'
import { Block, Grid2, Verdict } from '@/components/shared/layout'
import { LEAGUE_DOT } from '@/components/shared/legend'
import { Against } from '@/components/shared/row'
import { Share } from '@/components/shared/share'
import { Stat, Stats } from '@/components/shared/stat'
import { TimeDots, type TimeRow } from '@/components/shared/time-dots'
import { useAccuracyRow } from '@/hooks/use-accuracy'
import { useTeamName } from '@/hooks/use-teams'
import { solid, isSmall, percent, xOfN } from '@/lib/stats/shapes'
import { sampleLine } from '@/lib/stats/count'
import { gamesLine, gapLine, tip } from '@/lib/stats/tip'
import { clock, clockLine, sampleText } from '@/lib/text/format'
import {
  dragonsAGame,
  type EarlyMark,
  earlyMarks,
  FIRST,
  type MacroLine,
  macroLines,
  markOf,
} from './objective-data'
import { VisionBeforeTable } from './objectives-tables'
import { Glyph } from '@/components/shared/glyph'
import { FirstInhibitor } from './first-inhibitor'
import { FirstsBySide } from './first-sides'
import { Timeline } from './timeline'
import { TurretMap } from './turret-map'

const THRESHOLD = 10
const SIDE_MIX = 'League for their side mix'
const SAME_GAMES = 'League, same games'

function verdict(name: string, s: Pick<FirstSide, 'took' | 'league'>) {
  const lg = s.league
  if (!solid(s.took) || !lg) return null
  const diff = percent(s.took) - Math.round(lg.share * 100)
  if (Math.abs(diff) < THRESHOLD) return null
  return {
    lead: `They take ${name} ${diff > 0 ? 'more' : 'less'} often than the league.`,
    rate: s.took,
  }
}

const leagueShare = (s: Pick<FirstSide, 'took' | 'league'>) =>
  s.league ? 100 * s.league.share : undefined

function Mark({ of }: { of: string }) {
  const name = markOf(of)
  return name && <Glyph name={name} className="size-[18px] shrink-0 text-brand" />
}

const earlyRow = (m: EarlyMark): TimeRow => ({
  key: m.label,
  label: m.label,
  icon: <Mark of={m.label} />,
  value: (
    <Against
      text={<span className="font-medium">{clock(m.seconds)}</span>}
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
  const firsts = [
    {
      name: 'the first turret',
      mark: 'turret' as GlyphName,
      side: {
        first: 'tower' as const,
        took: o.first_turret.took,
        league: o.first_turret.league,
      },
    },
    ...o.first_takes.map((s) => ({
      name: `the first ${FIRST[s.first]}`,
      mark: s.first as GlyphName,
      side: s,
    })),
  ]
  const [line, ...more] = firsts
    .flatMap(({ name, side }) => verdict(name, side) ?? [])
    .slice(0, 3)
    .map((v) => ({ lead: v.lead, rest: <Share share={v.rate} unit="games" percent /> }))
  return (
    <>
      <Verdict
        line={line}
        more={more}
        empty="They take the first objectives about as often as the league does."
      />
      <Block
        className="mt-(--g)"
        mark="turret"
        title="Which first objectives do they take?"
        lead="Games they took it first, out of the games where one fell."
        sub="The league is counted for their mix of blue and red games. By 9:00 counts every game with objective times."
      >
        <Stats label="First objectives">
          {firsts.map(({ name, mark, side }) => (
            <Stat
              key={name}
              label={name.replace('the first ', 'First ')}
              share={side.took}
              league={leagueShare(side)}
              note={SIDE_MIX}
              hint={SIDE_MIX}
              art={<Glyph name={mark} className="size-6 shrink-0 text-brand" />}
            />
          ))}
          <Stat
            label="Herald, grubs or dragon by 9:00"
            share={o.first_epic_by_9.took}
            league={o.first_epic_by_9.league}
            note={SAME_GAMES}
            hint={SAME_GAMES}
          />
        </Stats>
      </Block>
      <Grid2>
        <Block
          mark="herald"
          title="How early do they take the first ones?"
          lead="Filled dot left of the hollow one: earlier than the league."
          sub="Median time, over the games of 10:00 or longer where they took it first."
        >
          <div className="[--label:7rem]">
            <TimeDots
              label="Median time of each first objective"
              format={clock}
              few="games"
              marks={[
                { key: 'team', name: team, look: 'bg-bar' },
                { key: 'league', name: 'League', look: LEAGUE_DOT },
              ]}
              rows={earlyMarks(o).map(earlyRow)}
            />
          </div>
        </Block>
        <Block
          mark="turret"
          title="Who breaks the first inhibitor?"
          lead="Red: the enemy inhibitor they take first. Blue: their own, lost first."
          sub="Who took the game's first inhibitor, its median time and lane, over the games where one fell. A record, not a forecast."
        >
          <FirstInhibitor first={o.first_inhibitor} />
        </Block>
      </Grid2>

      <Block
        className="mt-(--g)"
        mark="turret"
        title="What falls, and when?"
        lead="Red: enemy turrets they take. Blue: their own that fall."
        sub={`How often each turret fell in ${unitCount(o.turrets[0]?.took.total ?? 0)}, and its median time. Drawn from their base, on either side. Monsters: how often they take the first one.`}
      >
        <div className="grid items-center gap-x-10 gap-y-6 lg:grid-cols-2">
          <TurretMap turrets={o.turrets} firsts={o.first_takes} />
          <div className="min-w-0">
            <Timeline turrets={o.turrets} />
          </div>
        </div>
      </Block>
      <div className="mt-(--g)">
        <Block
          mark="dragon"
          title="Where do they differ on dragons and vision?"
          lead="Past the line: more than the league."
          sub="Their average a game against the league's."
        >
          <DragonShare o={o} />
          <GapList name="" items={macroLines(o).flatMap(macroGap)} />
        </Block>
      </div>

      <FirstsBySide firsts={firsts} />
      <VisionBeforeTable rows={o.vision_before ?? []} />
    </>
  )
}
