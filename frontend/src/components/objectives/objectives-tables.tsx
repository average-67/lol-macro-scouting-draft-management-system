import { isSmall } from '@/lib/stats/count'
import type { FirstSide, MacroLine, ObjectivesOut, Turret } from '@/api/generated'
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
import { TURRET } from './objective-data'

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
              <TableHead className="text-right">Games with a value</TableHead>
              <TableHead className="text-right">League team games</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <Line
              name="Dragon share"
              line={o.dragon_share}
              fmt={(v) => `${Math.round(v * 100)}%`}
            />
            <TableRow className="h-9 row-live">
              <TableCell>Control wards past the halfway line</TableCell>
              <TableCell className="text-right">
                <Share value={o.control_wards.placed} />
              </TableCell>
              <TableCell className="text-right text-muted-foreground">—</TableCell>
              <TableCell className="text-right text-muted-foreground">—</TableCell>
              <TableCell className="text-right text-muted-foreground">—</TableCell>
            </TableRow>
            <Line
              name="Control wards bought per minute"
              line={o.control_wards}
              fmt={(v) => v.toFixed(2)}
            />
            <Line name="Vision score per minute" line={o.vision} fmt={(v) => v.toFixed(1)} />
            <Line
              name="Wards cleared per minute"
              line={o.wards_cleared}
              fmt={(v) => v.toFixed(2)}
            />
          </TableBody>
        </Table>
      </TableWrap>
    </Section>
  )
}

function Line({ name, line, fmt }: { name: string; line: MacroLine; fmt: (v: number) => string }) {
  const value = isSmall(line.games) ? line.shrunk : line.team
  return (
    <TableRow className="h-9 row-live">
      <TableCell>{name}</TableCell>
      <TableCell className="text-right font-medium">{fmt(value)}</TableCell>
      <TableCell className="text-right text-muted-foreground">{fmt(line.league)}</TableCell>
      <TableCell className="text-right">
        <Share value={line.games} />
      </TableCell>
      <TableCell className="xn text-right">{line.league_games}</TableCell>
    </TableRow>
  )
}
