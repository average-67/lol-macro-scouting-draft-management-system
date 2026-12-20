import type { FirstSide, ObjectivesOut, Turret, VisionBefore } from '@/api/generated'
import { FilterBy } from '@/components/filters/page-filters'
import { Share } from '@/components/shared/count'
import { Section } from '@/components/shared/section'
import { TableWrap } from '@/components/shared/viz'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { clock } from '@/lib/text/format'
import { type MacroLine, macroLines, TURRET } from './objective-data'

export function TurretTable({ turrets }: { turrets: Turret[] }) {
  return (
    <Section
      title="Turrets"
      sub="Games they destroyed it and games they lost their own, with the median time"
    >
      <TableWrap>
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
              <TableRow key={t.turret} className="h-9 row-live">
                <TableCell>{TURRET(t.turret)}</TableCell>
                <TableCell className="text-right">
                  <Share value={t.took} compact />
                </TableCell>
                <TableCell className="xn text-right">{clock(t.clock)}</TableCell>
                <TableCell className="text-right text-muted-foreground">
                  <Share value={t.league} compact />
                </TableCell>
                <TableCell className="xn text-right">{clock(t.league_clock)}</TableCell>
                <TableCell className="text-right">
                  <Share value={t.lost} compact />
                </TableCell>
                <TableCell className="xn text-right">{clock(t.lost_clock)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrap>
    </Section>
  )
}

export function FirstsTable({
  firsts,
}: {
  firsts: { name: string; side: Pick<FirstSide, 'took' | 'league'> }[]
}) {
  return (
    <Section
      title="First objectives, by side"
      sub="Games they took it first, beside the league on blue side and on red side"
    >
      <TableWrap>
        <Table className="min-w-[520px]">
          <TableHeader>
            <TableRow>
              <TableHead>Objective</TableHead>
              <TableHead className="text-right">Them</TableHead>
              <TableHead className="text-right">
                League on{' '}
                <FilterBy param="side" value="blue" name="blue side">
                  blue
                </FilterBy>
              </TableHead>
              <TableHead className="text-right">
                League on{' '}
                <FilterBy param="side" value="red" name="red side">
                  red
                </FilterBy>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {firsts.map(({ name, side }) => (
              <TableRow key={name} className="h-9 row-live">
                <TableCell>{name.replace('the first ', 'First ')}</TableCell>
                <TableCell className="text-right">
                  <Share value={side.took} />
                </TableCell>
                <TableCell className="text-right text-muted-foreground">
                  {side.league ? <Share value={side.league.blue} compact /> : '—'}
                </TableCell>
                <TableCell className="text-right text-muted-foreground">
                  {side.league ? <Share value={side.league.red} compact /> : '—'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrap>
    </Section>
  )
}

export function VisionBeforeTable({ rows }: { rows: VisionBefore[] }) {
  if (rows.length === 0) return null
  const left = rows[0].no_data_games
  return (
    <Section
      title="Control Ward before the take"
      sub={`Control Wards only. A record, not a forecast. Games from 2026-01 to 2026-06 are left out${left > 0 ? `: ${left} games left out, placements undercounted` : ''}`}
    >
      <TableWrap>
        <Table className="min-w-[420px] [&_td]:py-1.5">
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.objective} className="h-9 row-live">
                <TableCell className="capitalize">{r.objective}</TableCell>
                <TableCell className="text-right">
                  {r.with_ward.total === 0 ? (
                    'no takes in games with ward data'
                  ) : (
                    <Share value={r.with_ward} unit="takes" />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrap>
    </Section>
  )
}

export function VisionTable({ o }: { o: ObjectivesOut }) {
  return (
    <Section title="Dragons and vision" sub="Their average per game beside the league's">
      <TableWrap>
        <Table className="min-w-[560px] [&_td]:py-1.5">
          <TableHeader>
            <TableRow>
              <TableHead>Measure</TableHead>
              <TableHead className="text-right">Them</TableHead>
              <TableHead className="text-right">League</TableHead>
              <TableHead className="text-right">Counted</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {macroLines(o).map((l) => (
              <Line key={l.name} line={l} />
            ))}
          </TableBody>
        </Table>
      </TableWrap>
    </Section>
  )
}

function Line({ line }: { line: MacroLine }) {
  return (
    <TableRow className="h-9 row-live">
      <TableCell>{line.name}</TableCell>
      <TableCell className="text-right font-medium">{line.fmt(line.team)}</TableCell>
      <TableCell className="text-right text-muted-foreground">{line.fmt(line.league)}</TableCell>
      <TableCell className="text-right">
        <Share value={line.games} unit={line.unit} />
      </TableCell>
    </TableRow>
  )
}
