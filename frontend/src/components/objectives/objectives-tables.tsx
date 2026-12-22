import type { ObjectivesOut, Turret, VisionBefore } from '@/api/generated'
import { Share } from '@/components/shared/share'
import { Section } from '@/components/shared/section'
import { TableWrap } from '@/components/shared/viz'
import { Waffle } from '@/components/viz/waffle'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { clock, gamesLabel } from '@/lib/text/format'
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
                  <Share share={t.took} compact unit="games" percent />
                </TableCell>
                <TableCell className="xn text-right">{clock(t.clock)}</TableCell>
                <TableCell className="text-right text-muted-foreground">
                  <Share share={t.league} compact unit="games" percent />
                </TableCell>
                <TableCell className="xn text-right">{clock(t.league_clock)}</TableCell>
                <TableCell className="text-right">
                  <Share share={t.lost} compact unit="games" percent />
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

export function VisionBeforeTable({ rows }: { rows: VisionBefore[] }) {
  if (rows.length === 0) return null
  const left = rows[0].no_data_games
  return (
    <Section
      title="Control Ward before the take"
      sub={`Control Wards only. A record, not a forecast. Games from 2026-01 to 2026-06 are left out${left > 0 ? `: ${gamesLabel(left)} left out, placements undercounted` : ''}`}
    >
      <ul className="grid gap-4 sm:grid-cols-2">
        {rows.map((r) => (
          <li key={r.objective}>
            {r.with_ward.total === 0 ? (
              <span className="capitalize">
                {r.objective}: <span className="normal-case">no takes in games with ward data</span>
              </span>
            ) : (
              <Waffle share={r.with_ward} unit="takes" label={`Ward before the ${r.objective}`} />
            )}
          </li>
        ))}
      </ul>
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
      <TableCell className="text-right font-medium">
        {line.team === null ? 'under 2 games' : (line.teamText ?? line.fmt(line.team))}
      </TableCell>
      <TableCell className="text-right text-muted-foreground">
        {line.league === null ? '—' : line.fmt(line.league)}
      </TableCell>
      <TableCell className="text-right">
        <Share share={line.games} unit={line.unit ?? 'games'} percent />
      </TableCell>
    </TableRow>
  )
}
