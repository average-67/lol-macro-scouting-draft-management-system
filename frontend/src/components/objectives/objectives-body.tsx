import type { GlyphName } from '@/lib/game/glyphs'
import type { FirstSide, ObjectivesOut } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { CompareBars } from '@/components/shared/compare-bars'
import { Holds } from '@/components/shared/holds'
import { Block, Grid2 } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { Kpi, KpiStrip } from '@/components/shared/viz'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { percent, xOfN } from '@/lib/stats/count'
import { solid } from '@/lib/stats/shapes'
import { earlyMarks, FIRST, type MacroLine, macroLines, TURRET } from './objective-data'
import { TurretTable, VisionBeforeTable } from './objectives-tables'
import { EarlyLanes } from './early-lanes'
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
          title="Early plan"
          sub="Median time they take each first objective (filled), beside the league's (hollow), over the games of 10:00 or longer they took it first"
        >
          <EarlyLanes marks={earlyMarks(o)} />
        </Block>
        <Block
          mark="turret"
          title="First inhibitor"
          sub="Who took the game's first inhibitor, its median time and lane, over the games where one fell. Bigger dots mean more games; their base is drawn bottom left on both sides. A record, not a forecast."
        >
          <FirstInhibitor first={o.first_inhibitor} />
        </Block>
      </Grid2>

      <Grid2>
        <Block
          mark="turret"
          title="When do turrets fall?"
          sub="Median time of each turret: they destroy it, the league destroys it, they lose theirs"
        >
          <Timeline turrets={o.turrets} />
        </Block>
        <Block
          mark="turret"
          title="Which turrets do they take?"
          sub="Games they destroyed it out of their games; the tick is the league's rate"
        >
          <BarList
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
          sub="Their average per game against the league's"
        >
          <ul className="space-y-4">
            {macroLines(o).map((l) => (
              <Compare key={l.name} line={l} />
            ))}
          </ul>
        </Block>
      </Grid2>

      <TurretTable turrets={o.turrets} />
      <FirstsBySide firsts={firsts} />
      <VisionBeforeTable rows={o.vision_before ?? []} />
    </>
  )
}

function Compare({ line }: { line: MacroLine }) {
  if (line.team === null) return null
  if (line.league === null)
    return (
      <li className="flex items-baseline justify-between gap-3">
        <span>
          {line.name} <span className="font-medium">{line.teamText ?? line.fmt(line.team)}</span>{' '}
          <Holds kind={line.kind} />
        </span>
        <span className="xn">{xOfN(line.games, line.unit)}</span>
      </li>
    )
  return (
    <CompareBars
      name={
        <>
          {line.name} <Holds kind={line.kind} />
        </>
      }
      them={line.team}
      league={line.league}
      fmt={line.fmt}
      themText={line.teamText}
      n={xOfN(line.games, line.unit)}
    />
  )
}
