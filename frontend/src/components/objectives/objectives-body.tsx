import type { GlyphName } from '@/lib/game/glyphs'
import { unitCount } from '@/lib/text/units'
import type { FirstSide, ObjectivesOut } from '@/api/generated'
import { GapList, type GapItem } from '@/components/shared/gap-list'
import { Holds } from '@/components/shared/holds'
import { Bento, Tile } from '@/components/shared/bento'
import { Block } from '@/components/shared/layout'
import { StatTile } from '@/components/shared/plots'
import { Share } from '@/components/shared/share'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { solid, isSmall, percent, xOfN } from '@/lib/stats/shapes'
import { gapLine, tip } from '@/lib/stats/tip'
import { clock, clockGap } from '@/lib/text/format'
import { earlyMarks, FIRST, type MacroLine, macroLines, markOf } from './objective-data'
import { VisionBeforeBlock } from './vision-before'
import { Glyph } from '@/components/shared/glyph'
import { FirstInhibitor } from './first-inhibitor'
import { Timeline } from './timeline'
import { TurretMap } from './turret-map'

const THRESHOLD = 10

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

const earlyGaps = (o: ObjectivesOut): GapItem[] =>
  earlyMarks(o).map((m) => ({
    key: m.label,
    label: m.label,
    icon: <Mark of={m.label} />,
    value: m.seconds,
    league: m.league,
    text: clock(m.seconds),
    leagueText: m.league === null ? undefined : clock(m.league),
    games: xOfN(m.sample),
    small: isSmall(m.sample),
    tip: tip(
      `${m.label} at ${clock(m.seconds)}`,
      m.league !== null && `${clockGap(m.seconds, m.league)}, league ${clock(m.league)}`,
      `They took it first in ${xOfN(m.sample)}`,
    ),
  }))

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
  const verdicts = firsts.flatMap(({ name, side }) => verdict(name, side) ?? [])
  return (
    <>
      <VerdictLines
        lines={verdicts
          .slice(0, 3)
          .map((v) => ({ lead: v.lead, rest: <Share share={v.rate} unit="games" percent /> }))}
        empty="They take the first objectives about as often as the league does."
      />
      <Bento page="objectives">
        <Tile id="firsts" span={12}>
          <Block
            mark="dragon"
            title="Which do they take first?"
            lead="Bar past the line: more often than the league."
            sub="Games they took it first, out of the games where one fell. The line is the league for their mix of sides."
          >
            <ul className="grid h-full auto-rows-fr grid-cols-2 gap-2 @xl:grid-cols-3 @3xl:grid-cols-5">
              {firsts.map(({ name, mark, side }) => (
                <StatTile
                  key={name}
                  mark={mark}
                  label={name.replace('the first ', 'First ')}
                  share={side.took}
                  league={leagueShare(side)}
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
        <Tile id="early" span={6}>
          <Block
            mark="herald"
            title="How early do they take the first ones?"
            lead="Left of the line: earlier than the league."
            sub="Median time, over the games of 10:00 or longer where they took it first."
          >
            <GapList label="Median time of each first objective" items={earlyGaps(o)} />
          </Block>
        </Tile>
        <Tile id="inhibitor" span={6}>
          <Block
            mark="inhibitor"
            title="Who breaks the first inhibitor?"
            lead="Red: the enemy inhibitor they take first. Blue: their own, lost first."
            sub="Who took the game's first inhibitor, its median time and lane, over the games where one fell. A record, not a forecast."
          >
            <FirstInhibitor first={o.first_inhibitor} />
          </Block>
        </Tile>
        <Tile id="map" span={12}>
          <Block
            mark="turret"
            title="What falls, and when?"
            lead="Red: enemy turrets they take. Blue: their own that fall."
            sub={`How often each turret fell in ${unitCount(o.turrets[0]?.took.total ?? 0)}, and its median time. Drawn from their base, on either side. Monsters: how often they take the first one.`}
          >
            <div className="grid items-center gap-x-10 gap-y-6 @3xl:grid-cols-2">
              <TurretMap turrets={o.turrets} firsts={o.first_takes} />
              <div className="min-w-0">
                <Timeline turrets={o.turrets} />
              </div>
            </div>
          </Block>
        </Tile>
        <Tile id="macro" span={7}>
          <Block
            mark="ward"
            title="Where do they differ on dragons and vision?"
            lead="Right of the line: more than the league."
            sub="Their average per game against the league's."
          >
            <GapList items={macroLines(o).flatMap(macroGap)} />
          </Block>
        </Tile>
        <Tile id="wards" span={5}>
          <VisionBeforeBlock rows={o.vision_before ?? []} />
        </Tile>
      </Bento>
    </>
  )
}
