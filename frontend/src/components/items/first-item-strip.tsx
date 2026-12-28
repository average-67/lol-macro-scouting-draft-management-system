import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { PlayerItems } from '@/api/generated'
import { Holds } from '@/components/shared/holds'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/share'
import { TableWrap } from '@/components/shared/viz'
import { xOfN } from '@/lib/stats/shapes'
import { greyClass } from '@/lib/stats/count'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'
import { clock, clockGap } from '@/lib/text/format'
import { cn } from '@/lib/utils'

const MINUTE = 60

export function FirstItemStrip({ players }: { players: PlayerItems[] }) {
  const timed = players.filter((p) => p.first_item_clock_s !== null)
  const clocks = timed.flatMap((p) =>
    [p.first_item_clock_s!, p.league_first_item_clock_s ?? []].flat(),
  )
  if (clocks.length === 0)
    return <p className="text-muted-foreground">Too few games to time a first item.</p>
  const from = Math.floor(Math.min(...clocks) / MINUTE - 0.5)
  const to = Math.ceil(Math.max(...clocks) / MINUTE + 0.5)
  const at = (seconds: number) => `${(100 * (seconds / MINUTE - from)) / (to - from)}%`
  const minutes = Array.from({ length: to - from + 1 }, (_, i) => from + i)
  return (
    <TableWrap label="First item times">
      <Table className="w-full min-w-[640px]">
        <TableHeader>
          <TableRow className="text-left text-label text-muted-foreground">
            <TableHead className="w-36 py-1.5 font-medium">Player</TableHead>
            <TableHead className="py-1.5 font-normal">
              <span className="relative block h-4">
                {minutes.map((m, i) => (
                  <span
                    key={m}
                    className={cn(
                      'absolute -translate-x-1/2 text-caption text-faint',
                      i % (to - from) && '@max-[54rem]:hidden',
                    )}
                    style={{ left: at(m * MINUTE) }}
                  >
                    {m}:00
                  </span>
                ))}
              </span>
            </TableHead>
            <TableHead className="w-48 py-1.5 pl-6 text-right font-medium">Usual time</TableHead>
            <TableHead className="w-52 py-1.5 pr-0.5 text-right font-medium @max-xl:pt-2.5 @max-xl:pr-2.5">
              Done by 12:00 <Holds kind="first_item_by_12" />
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {timed.map((p) => (
            <TableRow
              key={`${p.role}-${p.name}`}
              data-tip={tip(
                `${p.name}: first item at ${clock(p.first_item_clock_s)}`,
                p.league_first_item_clock_s !== null &&
                  `${clockGap(p.first_item_clock_s, p.league_first_item_clock_s)}, league ${clock(p.league_first_item_clock_s)}`,
                xOfN(p.first_item_games),
                `Done by 12:00: ${gamesLine(p.first_item_by_12)}`,
                againstLine(p.first_item_by_12, p.league_first_item_by_12),
              )}
              className={cn('h-12 border-t border-border row-live', greyClass(p.first_item_games))}
            >
              <TableCell>
                <span className="block font-medium">
                  <PlayerFlag handle={p.name} />
                  {p.name}
                </span>
                <span className="block text-caption text-muted-foreground capitalize">
                  {p.role}
                </span>
              </TableCell>
              <TableCell>
                <span aria-hidden className="relative block h-3 rounded-full bg-track">
                  {p.league_first_item_clock_s !== null && (
                    <span
                      className="absolute -inset-y-1 w-0.5 bg-foreground"
                      style={{ left: at(p.league_first_item_clock_s) }}
                    />
                  )}
                  <span
                    className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-chart-1"
                    style={{ left: at(p.first_item_clock_s!) }}
                  />
                </span>
              </TableCell>
              <TableCell className="pl-6 text-right">
                <span className="font-medium">{clock(p.first_item_clock_s)}</span>{' '}
                <span className="xn">{xOfN(p.first_item_games)}</span>
                <span className="block text-caption text-muted-foreground">
                  league {clock(p.league_first_item_clock_s)}
                </span>
              </TableCell>
              <TableCell className="text-right">
                <Share share={p.first_item_by_12} unit="games" percent compact />
                <span className="block text-caption text-muted-foreground">
                  league <Share share={p.league_first_item_by_12} unit="games" percent compact />
                </span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="mt-2 flex flex-wrap gap-4 text-label text-muted-foreground">
        <span>
          <span aria-hidden className="mr-1.5 inline-block size-2.5 rounded-full bg-chart-1" />
          Player
        </span>
        <span>
          <span aria-hidden className="mr-1.5 inline-block h-3 w-0.5 bg-foreground align-middle" />
          League, same role
        </span>
      </p>
    </TableWrap>
  )
}
