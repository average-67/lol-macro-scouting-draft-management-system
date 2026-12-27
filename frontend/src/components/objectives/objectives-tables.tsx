import { Block } from '@/components/shared/layout'
import type { Turret, VisionBefore } from '@/api/generated'
import { Share } from '@/components/shared/share'
import { TableWrap } from '@/components/shared/viz'
import { BarList } from '@/components/shared/bars'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { clock, clockGap } from '@/lib/text/format'
import { unitCount } from '@/lib/text/units'
import { TURRET } from './objective-data'

export function TurretTable({ turrets }: { turrets: Turret[] }) {
  return (
    <Block
      className="mt-(--g)"
      mark="turret"
      title="Which turrets fall, and when?"
      lead="Every turret with its games and its usual time."
      sub="Games they destroyed it and games they lost their own, with the median time."
    >
      <TableWrap label="Turrets table">
        <Table className="min-w-[720px]">
          <TableHeader>
            <TableRow>
              <TableHead>Turret</TableHead>
              <TableHead className="text-right">They took it</TableHead>
              <TableHead className="text-right">When</TableHead>
              <TableHead className="text-right">League took it</TableHead>
              <TableHead className="text-right">League when</TableHead>
              <TableHead className="text-right">They lost theirs</TableHead>
              <TableHead className="text-right">When</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {turrets.map((t) => (
              <TableRow
                key={t.turret}
                data-tip={tip(
                  TURRET(t.turret),
                  `They take it: ${gamesLine(t.took)}`,
                  againstLine(t.took, t.league),
                  t.clock_s !== null && clockGap(t.clock_s, t.league_clock_s),
                  `They lose theirs: ${gamesLine(t.lost)}`,
                )}
                className="h-9 row-live"
              >
                <TableCell>{TURRET(t.turret)}</TableCell>
                <TableCell className="text-right">
                  <Share share={t.took} compact unit="games" percent />
                </TableCell>
                <TableCell className="xn text-right">{clock(t.clock_s)}</TableCell>
                <TableCell className="text-right text-muted-foreground">
                  <Share share={t.league} compact unit="games" percent />
                </TableCell>
                <TableCell className="xn text-right">{clock(t.league_clock_s)}</TableCell>
                <TableCell className="text-right">
                  <Share share={t.lost} compact unit="games" percent />
                </TableCell>
                <TableCell className="xn text-right">{clock(t.lost_clock_s)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrap>
    </Block>
  )
}

export function VisionBeforeTable({ rows }: { rows: VisionBefore[] }) {
  if (rows.length === 0) return null
  const left = rows[0].no_data_games
  return (
    <Block
      className="mt-(--g)"
      mark="ward"
      title="Do they ward before they take it?"
      lead="Takes with a Control Ward there in time."
      sub={`Control Wards only. A record, not a forecast. Games from 2026-01 to 2026-06 are left out${left > 0 ? `: ${unitCount(left)} left out, placements undercounted` : ''}`}
    >
      <BarList
        unit="takes"
        items={rows.map((r) => ({
          key: r.objective,
          label: <span className="capitalize">{r.objective}</span>,
          name: `Ward before the ${r.objective}`,
          share: r.with_ward,
        }))}
      />
    </Block>
  )
}
