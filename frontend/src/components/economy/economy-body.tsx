import type { EconomyOut } from '@/api/generated'
import { CompareBars } from '@/components/shared/bars'
import { Block, Grid2, KpiStrip, type Line, Verdict } from '@/components/shared/layout'
import { Share } from '@/components/shared/count'
import { Section } from '@/components/shared/section'
import { Kpi, KpiStat, TableWrap } from '@/components/shared/viz'
import { enough, percent } from '@/lib/stats/count'
import { GoldChart, LaneBars } from './economy-charts'
import { gold } from './gold'

const TREND = {
  ahead: 'On average they lead in gold at 15:00: play to stop the early lead.',
  behind: 'On average they trail in gold at 15:00: they need the game to go long.',
  even: 'Their gold lead at 15:00 is small enough to call the early game even.',
} as const

function verdictLines({ gd15, closes_when_ahead: closes }: EconomyOut) {
  const trend = gd15?.trend
  const items: Line[] = []
  if (gd15 && trend && enough(gd15.games))
    items.push({
      lead: TREND[trend],
      rest: (
        <>
          Gold lead at 15:00 <span className="font-medium text-gold">{gold(gd15.shrunk)}</span>{' '}
          <span className="xn">
            {gd15.games.count}/{gd15.games.total} games
          </span>
          , pulled toward the league's zero when games are few.
        </>
      ),
    })
  if (enough(closes))
    items.push({
      lead: `When they lead by 2,000+ gold at 15:00 they win ${percent(closes)}% of those games.`,
      rest: <Share value={closes} />,
    })
  return items
}

function EconomyKpis({ e }: { e: EconomyOut }) {
  const { gd15, gold: curve, closes_when_ahead: closes } = e
  return (
    <>
      <KpiStrip>
        {gd15 && (
          <KpiStat
            label="Gold lead at 15:00"
            value={<span className="text-gold">{gold(gd15.shrunk)}</span>}
            n={`${gd15.games.count}/${gd15.games.total} games`}
            note="League: 0, gold is zero-sum"
          />
        )}
        {curve && <Kpi label="Ahead in gold at 15:00" rate={curve.ahead.at_15} />}
        {curve && <Kpi label="Ahead in gold at 20:00" rate={curve.ahead.at_20} />}
        {closes && <Kpi label="Won when 2,000+ ahead at 15:00" rate={closes} />}
      </KpiStrip>
      <p className="mt-2 text-label text-faint">Games of 10:00 or longer</p>
    </>
  )
}

function EconomyBlocks({ e }: { e: EconomyOut }) {
  const plates = e.outer_plates
  return (
    <Grid2>
      <Block
        title="When do they pull ahead?"
        sub="Mean gold against the opponent by minute, only minutes that 8+ games reached"
      >
        <GoldChart g={e.gold} />
      </Block>
      <Block
        title="Which lane wins gold?"
        sub="Mean gold against the opposing laner at 15:00; the games are those with a value"
      >
        <LaneBars roles={e.roles} />
      </Block>
      <Block
        title="Who farms more than the league?"
        sub="Creep score per minute at 15:00, each role's main player, pulled toward the league when few games"
      >
        <ul className="space-y-4">
          {e.players.map((p) => (
            <CompareBars
              key={p.role}
              name={
                <>
                  <span className="capitalize">{p.role}</span>, {p.name}
                </>
              }
              them={p.line.shrunk}
              league={p.line.league}
              fmt={(v) => v.toFixed(1)}
              n={`${p.games} games`}
            />
          ))}
        </ul>
      </Block>
      {plates && (
        <Block
          title="How many plates do they take?"
          sub="One number for all three lanes, beside the league's; the games are those with a value"
        >
          <ul className="space-y-4">
            <CompareBars
              name="Outer-turret plates before 14:00, per game"
              them={plates.line.team}
              league={plates.line.league}
              fmt={(v) => v.toFixed(2)}
              n={`${plates.line.games.count}/${plates.line.games.total} games`}
            />
          </ul>
        </Block>
      )}
    </Grid2>
  )
}

function LaneTable({ roles }: { roles: EconomyOut['roles'] }) {
  return (
    <Section
      title="Lane gold at 15:00"
      sub="Mean gold against the opposing laner; the games are those with a value"
    >
      <TableWrap>
        <table className="w-full min-w-[420px] border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Role</th>
              <th className="py-1.5 text-right font-medium">Gold lead</th>
              <th className="py-1.5 text-right font-medium">Games</th>
            </tr>
          </thead>
          <tbody>
            {roles.map((r) => (
              <tr key={r.role} className="h-9 border-b border-border row-live">
                <td className="capitalize">{r.role}</td>
                <td className="text-right font-medium text-gold">
                  {r.gd15 === null ? '—' : gold(r.gd15)}
                </td>
                <td className="xn text-right">{r.games} games</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </Section>
  )
}

function CsTable({ players }: { players: EconomyOut['players'] }) {
  return (
    <Section
      title="Creep score per minute at 15:00"
      sub="Each role's main player, pulled toward the league when they have few games; Raw is their own average before that"
    >
      <TableWrap>
        <table className="w-full min-w-[560px] border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Role</th>
              <th className="py-1.5 font-medium">Player</th>
              <th className="py-1.5 text-right font-medium">Them</th>
              <th className="py-1.5 text-right font-medium">Raw</th>
              <th className="py-1.5 text-right font-medium">League in role</th>
              <th className="py-1.5 text-right font-medium">Games</th>
            </tr>
          </thead>
          <tbody>
            {players.map((p) => (
              <tr key={p.role} className="h-9 border-b border-border row-live">
                <td className="capitalize">{p.role}</td>
                <td>{p.name}</td>
                <td className="text-right font-medium">{p.line.shrunk.toFixed(1)}</td>
                <td className="text-right text-muted-foreground">
                  {p.cs_min === null ? 'under 2 games' : p.cs_min.toFixed(1)}
                </td>
                <td className="text-right text-muted-foreground">{p.line.league.toFixed(1)}</td>
                <td className="xn text-right">{p.games} games</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </Section>
  )
}

export function EconomyBody({ e }: { e: EconomyOut }) {
  return (
    <>
      <Verdict lines={verdictLines(e)} empty="Too few games for a verdict on their early gold." />
      <EconomyKpis e={e} />
      <EconomyBlocks e={e} />
      <LaneTable roles={e.roles} />
      <CsTable players={e.players} />
    </>
  )
}
