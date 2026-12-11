import { createFileRoute } from '@tanstack/react-router'
import type { FirstSide, MacroLine, ObjectivesOut } from '@/api/generated'
import { useObjectives } from '@/api/generated'
import { RateText } from '@/components/scout/rate'
import { Section } from '@/components/scout/section'
import { PageHead, Status } from '@/components/scout/shell'
import { clock } from '@/lib/format'
import { percent, solid } from '@/lib/rate'

export const Route = createFileRoute('/objectives')({ component: Objectives })

const FIRST = { tower: 'turret', herald: 'herald', dragon: 'dragon', blood: 'blood', grubs: 'grubs' } as const
const TURRET = (t: string) => `${t.slice(0, -1) === 'bot' ? 'Bot' : t.startsWith('top') ? 'Top' : 'Mid'} lane, ${['outer', 'inner', 'inhibitor'][Number(t.slice(-1)) - 1]} turret`

function Objectives() {
  const { team, window } = Route.useSearch()
  const q = useObjectives(team, { window })
  const o = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead />
      <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />
      {o && <Body o={o} />}
    </>
  )
}

const THRESHOLD = 10

/** Their rate against the league's for their side mix: a verdict only when solid and 10+ points apart. */
function verdict(name: string, s: FirstSide) {
  const lg = s.league_for_sides
  if (!solid(s.took) || !lg) return null
  const diff = percent(s.took) - Math.round(lg.share * 100)
  if (Math.abs(diff) < THRESHOLD) return null
  return { lead: `They take ${name} ${diff > 0 ? 'more' : 'less'} often than the league.`, rate: s.took }
}

function Body({ o }: { o: ObjectivesOut }) {
  const firsts = [{ name: 'the first turret', side: { first: 'tower', took: o.first_turret.took, league_for_sides: o.first_turret.league_for_sides } as FirstSide }, ...o.first_takes.map((s) => ({ name: `the first ${FIRST[s.first]}`, side: s }))]
  const verdicts = firsts.flatMap(({ name, side }) => verdict(name, side) ?? [])
  return (
    <>
      <p className="mt-5 border-y border-border py-3 text-muted-foreground">
        Games of 10:00 or longer, against {o.league} {o.season} teams
      </p>

      {verdicts.length > 0 && (
        <Section title="Plan for">
          <ol className="border-t border-border">
            {verdicts.map((v) => (
              <li key={v.lead} className="border-b border-border py-2.5 text-muted-foreground">
                <b className="mr-1.5 font-semibold text-foreground">{v.lead}</b>
                <RateText rate={v.rate} />
              </li>
            ))}
          </ol>
        </Section>
      )}

      <Section title="First objectives" sub="Games they took it first, beside the league on blue side and on red side">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Objective</th>
              <th className="py-1.5 text-right font-medium">Them</th>
              <th className="py-1.5 text-right font-medium">League on blue</th>
              <th className="py-1.5 text-right font-medium">League on red</th>
            </tr>
          </thead>
          <tbody>
            {firsts.map(({ name, side }) => (
              <tr key={name} className="h-9 border-b border-border hover:bg-accent">
                <td>{name.replace('the first ', 'First ')}</td>
                <td className="text-right">
                  <RateText rate={side.took} />
                </td>
                <td className="text-right text-muted-foreground">{side.league_for_sides ? <RateText rate={side.league_for_sides.blue} compact /> : '—'}</td>
                <td className="text-right text-muted-foreground">{side.league_for_sides ? <RateText rate={side.league_for_sides.red} compact /> : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-label text-faint">
          Median time of the first turret: {clock(o.first_turret.clock)}, the league {clock(o.first_turret.league_clock)}
        </p>
      </Section>

      <Section title="Turrets" sub="Games they destroyed it and games they lost their own, with the median time">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Turret</th>
              <th className="py-1.5 text-right font-medium">They took it</th>
              <th className="py-1.5 text-right font-medium">When</th>
              <th className="py-1.5 text-right font-medium">League took it</th>
              <th className="py-1.5 text-right font-medium">League when</th>
              <th className="py-1.5 text-right font-medium">They lost theirs</th>
              <th className="py-1.5 text-right font-medium">When</th>
            </tr>
          </thead>
          <tbody>
            {o.turrets.map((t) => (
              <tr key={t.turret} className="h-9 border-b border-border hover:bg-accent">
                <td>{TURRET(t.turret)}</td>
                <td className="text-right">
                  <RateText rate={t.took} compact />
                </td>
                <td className="xn text-right">{clock(t.clock)}</td>
                <td className="text-right text-muted-foreground">
                  <RateText rate={t.league} compact />
                </td>
                <td className="xn text-right">{clock(t.league_clock)}</td>
                <td className="text-right">
                  <RateText rate={t.lost} compact />
                </td>
                <td className="xn text-right">{clock(t.lost_clock)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Dragons and vision" sub="Their average per game beside the league's, pulled toward the league when they have few games">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Measure</th>
              <th className="py-1.5 text-right font-medium">Them</th>
              <th className="py-1.5 text-right font-medium">League</th>
              <th className="py-1.5 text-right font-medium">Games with a value</th>
              <th className="py-1.5 text-right font-medium">League team-games</th>
            </tr>
          </thead>
          <tbody>
            <Line name="Dragon share" line={o.dragon_share} fmt={(v) => `${Math.round(v * 100)}%`} />
            <Line name="Control wards past the halfway line" line={o.control_wards} fmt={(v) => `${Math.round(v * 100)}%`} />
            <Line name="Vision score per minute" line={o.vision} fmt={(v) => v.toFixed(1)} />
            <Line name="Wards cleared per minute" line={o.wards_cleared} fmt={(v) => v.toFixed(2)} />
          </tbody>
        </table>
      </Section>

      <Section title={`${o.league} ${o.season}: what winners had first`} sub="Games the winner had it first, out of games where someone did">
        <table className="w-full border-collapse">
          <tbody>
            {o.firsts.map((f) => (
              <tr key={f.first} className="h-9 border-b border-border">
                <td className="first-letter:uppercase">{FIRST[f.first]}</td>
                <td className="text-right">
                  <RateText rate={f.rate} />
                </td>
              </tr>
            ))}
            <tr className="h-9 border-b border-border">
              <td>
                Blue side wins
                <span className="ml-2 text-label text-faint">{o.blue_wins.series_count} series</span>
              </td>
              <td className="text-right">
                <RateText rate={o.blue_wins.rate} />
              </td>
            </tr>
          </tbody>
        </table>
        <p className="mt-3 text-muted-foreground">
          {o.blue_wins.verdict === 'within_chance'
            ? 'Blue side wins no more often than chance would explain.'
            : `${o.blue_wins.verdict === 'blue' ? 'Blue' : 'Red'} side wins more often than chance would explain.`}
        </p>
      </Section>
    </>
  )
}

function Line({ name, line, fmt }: { name: string; line: MacroLine; fmt: (v: number) => string }) {
  const value = line.games.thin ? line.shrunk : line.team
  return (
    <tr className="h-9 border-b border-border hover:bg-accent">
      <td>{name}</td>
      <td className="text-right font-medium">{fmt(value)}</td>
      <td className="text-right text-muted-foreground">{fmt(line.league)}</td>
      <td className="text-right">
        <RateText rate={line.games} />
      </td>
      <td className="xn text-right">{line.league_games}</td>
    </tr>
  )
}
