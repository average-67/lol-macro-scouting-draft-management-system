import type { EconomyOut } from '@/api/generated'
import { CompareBars } from '@/components/shared/compare-bars'
import { Holds } from '@/components/shared/holds'
import { Block, Grid2, type Line } from '@/components/shared/layout'
import { LevelTimes } from '@/components/shared/level-times'
import { Share } from '@/components/shared/share'
import { Section } from '@/components/shared/section'
import { Kpi, KpiStat, TableWrap, KpiStrip } from '@/components/shared/viz'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { CheckpointLine } from '@/components/viz/checkpoint-line'
import { cn } from '@/lib/utils'
import { percent, xOfN } from '@/lib/stats/count'
import { solid, isSmall } from '@/lib/stats/shapes'
import { LaneBars } from './economy-charts'
import { gold } from './gold'
import { gamesLabel } from '@/lib/text/format'

function verdictLines({ gd15 }: EconomyOut) {
  const items: Line[] = []
  if (gd15 && gd15.gold_at_15 !== null && solid(gd15.ahead_in))
    items.push({
      lead: `They are ahead in gold at 15:00 in ${percent(gd15.ahead_in)}% of games.`,
      rest: (
        <>
          Mean gold lead at 15:00{' '}
          <span className="font-medium text-gold">{gold(gd15.gold_at_15)}</span>, against a league
          mean of 0. <Share share={gd15.ahead_in} unit="games" percent />
        </>
      ),
    })
  return items
}

function EconomyKpis({ e }: { e: EconomyOut }) {
  const { gd15 } = e
  return (
    <KpiStrip>
      {gd15 && (
        <KpiStat
          label="Gold lead at 15:00"
          value={
            <span className="text-gold">
              {gd15.gold_at_15 === null ? '—' : gold(gd15.gold_at_15)}
            </span>
          }
          n={xOfN(gd15.games)}
          note="League: 0, gold is zero-sum"
        />
      )}
      {gd15 && <Kpi label="Ahead in gold at 15:00" rate={gd15.ahead_in} />}
    </KpiStrip>
  )
}

function Ladder({ ladder }: { ladder: EconomyOut['ladder'] }) {
  const rows = ladder.filter((l) => l.gold_diff !== null && l.league_gold_diff !== null)
  return (
    <>
      <CheckpointLine
        unit=" gold"
        team={rows.map((l) => ({
          minute: l.minute,
          label: '',
          value: l.gold_diff!,
          sample: l.games,
        }))}
        league={rows.map((l) => ({ minute: l.minute, value: l.league_gold_diff! }))}
      />
      <ul className="mt-2 grid gap-0.5 text-sm">
        {ladder.map((l) => (
          <li key={l.minute} className={cn(isSmall(l.games) && 'text-faint')}>
            {l.minute} min{' '}
            <span className="num">{l.gold_diff === null ? '—' : gold(l.gold_diff)}</span>{' '}
            <span className="xn">{xOfN(l.games)}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

function EconomyBlocks({ e }: { e: EconomyOut }) {
  const { control_wards: wards, outer_plates: plates } = e
  return (
    <Grid2>
      <Block
        title="Which lane wins gold?"
        sub="Mean gold against the opposing laner at 15:00; the games are those with a value"
      >
        <LaneBars roles={e.roles} />
      </Block>
      <Block
        title="Who farms more than the league?"
        sub="Creep score per minute at 15:00, each role's main player; roles with under 2 games are left out"
      >
        <ul className="space-y-4">
          {e.players.map((p) =>
            p.cs_per_min_15 === null || p.league_cs_per_min_15 === null ? null : (
              <CompareBars
                key={p.role}
                name={
                  <>
                    <span className="capitalize">{p.role}</span>, {p.name}
                  </>
                }
                them={p.cs_per_min_15}
                league={p.league_cs_per_min_15}
                fmt={(v) => v.toFixed(1)}
                n={gamesLabel(p.games)}
              />
            ),
          )}
        </ul>
      </Block>
      {e.players.some((p) => p.levels?.length) && (
        <Block
          title="Who levels early?"
          sub="Median time each role's main player reaches the level, over the games they did. The white line is the league in the role: left of it is earlier, right is later"
        >
          <LevelTimes
            label="Level times by player"
            rows={e.players.map((p) => ({
              key: p.role,
              name: (
                <>
                  <span className="font-medium">{p.name}</span>{' '}
                  <span className="text-caption text-muted-foreground capitalize sm:block">
                    {p.role}
                  </span>
                </>
              ),
              levels: p.levels ?? [],
            }))}
          />
        </Block>
      )}
      {e.ladder.length > 0 && (
        <Block
          title="How does their gold lead grow?"
          aside={e.gd15 && <Holds kind={e.gd15.kind ?? 'gd15'} />}
          sub="Mean gold lead at each checkpoint beside the league's; checkpoints under 2 games are left out"
        >
          <Ladder ladder={e.ladder} />
        </Block>
      )}
      {wards && wards.buys_per_min !== null && wards.league_buys_per_min !== null && (
        <Block
          title="Do they buy control wards?"
          aside={<Holds kind={wards.kind ?? 'control_wards'} />}
          sub="Bought per minute, beside the league's"
        >
          <ul className="space-y-4">
            <CompareBars
              name="Control wards bought per minute"
              them={wards.buys_per_min}
              league={wards.league_buys_per_min}
              fmt={(v) => v.toFixed(2)}
              n={xOfN(wards.games)}
            />
          </ul>
        </Block>
      )}
      {plates && plates.plates_per_game !== null && plates.league_plates_per_game !== null && (
        <Block
          title="How many plates do they take?"
          aside={<Holds kind={plates.kind ?? 'outer_plates'} />}
          sub="One number for all three lanes, beside the league's; the games are those with a value"
        >
          <ul className="space-y-4">
            <CompareBars
              name="Outer-turret plates before 14:00, per game"
              them={plates.plates_per_game}
              league={plates.league_plates_per_game}
              fmt={(v) => v.toFixed(2)}
              n={xOfN(plates.games)}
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
                  {r.gold_diff_15 === null ? '—' : gold(r.gold_diff_15)}
                </td>
                <td className="xn text-right">{gamesLabel(r.games)}</td>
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
      sub="Each role's main player against the league's players in that role"
    >
      <TableWrap>
        <table className="w-full min-w-[560px] border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Role</th>
              <th className="py-1.5 font-medium">Player</th>
              <th className="py-1.5 text-right font-medium">Them</th>
              <th className="py-1.5 text-right font-medium">League in role</th>
              <th className="py-1.5 text-right font-medium">Games</th>
            </tr>
          </thead>
          <tbody>
            {players.map((p) => (
              <tr key={p.role} className="h-9 border-b border-border row-live">
                <td className="capitalize">{p.role}</td>
                <td>{p.name}</td>
                <td className="text-right font-medium">
                  {p.cs_per_min_15 === null ? 'under 2 games' : p.cs_per_min_15.toFixed(1)}
                </td>
                <td className="text-right text-muted-foreground">
                  {p.league_cs_per_min_15 === null ? '—' : p.league_cs_per_min_15.toFixed(1)}
                </td>
                <td className="xn text-right">{gamesLabel(p.games)}</td>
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
      <VerdictLines
        lines={verdictLines(e)}
        empty="Too few games for a verdict on their early gold."
      />
      <EconomyKpis e={e} />
      <EconomyBlocks e={e} />
      <LaneTable roles={e.roles} />
      <CsTable players={e.players} />
    </>
  )
}
