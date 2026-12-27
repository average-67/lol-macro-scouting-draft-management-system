import type { GlyphName } from '@/lib/game/glyphs'
import type { FirstSide, ObjectivesOut } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { GapList, type GapItem } from '@/components/shared/gap-list'
import { Holds } from '@/components/shared/holds'
import { Block, Grid2 } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { Kpi, KpiStrip } from '@/components/shared/viz'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { solid, isSmall, percent, xOfN } from '@/lib/stats/shapes'
import { gapLine, tip } from '@/lib/stats/tip'
import { clock, clockGap } from '@/lib/text/format'
import { earlyMarks, FIRST, type MacroLine, macroLines, markOf, TURRET } from './objective-data'
import { TurretTable, VisionBeforeTable } from './objectives-tables'
import { Glyph } from '@/components/shared/glyph'
import { FirstInhibitor } from './first-inhibitor'
import { FirstsBySide } from './first-sides'
import { Timeline } from './timeline'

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
      games: n,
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
      <KpiStrip>
        {firsts.map(({ name, mark, side }) => (
          <Kpi
            mark={mark}
            key={name}
            label={name.replace('the first ', 'First ')}
            rate={side.took}
            leaguePct={leagueShare(side)}
            note="League for their side mix"
          />
        ))}
        <Kpi
          label="Herald, grubs or dragon by 9:00"
          rate={o.first_epic_by_9.took}
          league={o.first_epic_by_9.league}
          note="League, same games"
        />
      </KpiStrip>
      <Grid2>
        <Block
          mark="herald"
          title="How early do they take the first ones?"
          lead="Left of the line: earlier than the league."
          sub="Median time, over the games of 10:00 or longer where they took it first."
        >
          <GapList label="Median time of each first objective" items={earlyGaps(o)} />
        </Block>
        <Block
          mark="turret"
          title="Who breaks the first inhibitor?"
          lead="Bigger dot: more games. Their base is bottom left."
          sub="Who took the game's first inhibitor, its median time and lane, over the games where one fell. A record, not a forecast."
        >
          <FirstInhibitor first={o.first_inhibitor} />
        </Block>
      </Grid2>

      <Grid2>
        <Block
          mark="turret"
          title="When do turrets fall?"
          lead="Point at a dot for its time and games."
          sub="Median time of each turret: they destroy it, the league destroys it, they lose theirs."
        >
          <Timeline turrets={o.turrets} />
        </Block>
        <Block
          mark="turret"
          title="Which turrets do they take?"
          lead="Bar past the line: more often than the league."
          sub="Games they destroyed it, out of their games."
        >
          <BarList
            unit="games"
            items={o.turrets.map((t) => ({
              key: t.turret,
              label: TURRET(t.turret),
              rate: t.took,
              ref: t.league,
            }))}
          />
        </Block>
        <Block
          mark="dragon"
          title="Where do they differ on dragons and vision?"
          lead="Right of the line: more than the league."
          sub="Their average per game against the league's."
        >
          <GapList items={macroLines(o).flatMap(macroGap)} />
        </Block>
      </Grid2>

      <TurretTable turrets={o.turrets} />
      <FirstsBySide firsts={firsts} />
      <VisionBeforeTable rows={o.vision_before ?? []} />
    </>
  )
}
