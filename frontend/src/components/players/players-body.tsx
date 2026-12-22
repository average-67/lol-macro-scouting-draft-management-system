import { useState } from 'react'
import type { PlayersOut } from '@/api/generated'
import { PlayerCard } from '@/components/players/player-card'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import type { Line } from '@/components/shared/layout'
import { PickChip } from '@/components/shared/pick-chip'
import { PickTiles } from '@/components/shared/pick-tiles'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Section } from '@/components/shared/section'
import { Share } from '@/components/shared/share'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { TableWrap } from '@/components/shared/viz'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { xOfN } from '@/lib/stats/count'
import { isSmall } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'

function verdict(p: PlayersOut): Line[] {
  const rookies = p.players.filter((pl) => pl.rookie)
  const thin = p.players.filter((pl) => isSmall(pl.played))
  const items: Line[] = []
  if (p.event)
    items.push({ lead: `Lineup from ${p.event}.`, rest: "The team's latest game in this window." })
  if (rookies.length > 0)
    items.push({
      lead: `${rookies.map((r) => r.name).join(', ')} ${rookies.length > 1 ? 'are' : 'is'} new to pro.`,
      rest: 'Little history to scout: expect picks outside the shown pool.',
    })
  if (thin.length > 0)
    items.push({
      lead: `Few games on ${thin.map((t) => t.name).join(', ')}.`,
      rest: <>Their pools below rest on fewer than 8 games; no verdict from them.</>,
    })
  return items
}

export function Body({ players: p }: { players: PlayersOut }) {
  const [asked, setAsked] = useState<string>()
  const open = p.players.find((x) => x.name === asked) ?? p.players[0]
  return (
    <>
      <VerdictLines lines={verdict(p)} />
      <div className="mt-(--g) grid gap-3">
        <PickTiles
          label="Players"
          value={open?.name}
          onPick={setAsked}
          tiles={p.players.map((pl) => ({
            key: pl.name,
            name: pl.name,
            image: pl.champions[0] && <ChampionIcon name={pl.champions[0].champion} size={36} />,
            note: `${capitalise(pl.role ?? 'player')}, ${xOfN(pl.played)}`,
          }))}
        />
        <PickChip />
        {open && <PlayerCard key={open.name} p={open} />}
      </div>
      <Lineup p={p} />
    </>
  )
}

function Lineup({ p }: { p: PlayersOut }) {
  return (
    <Section title="Lineup" sub="Role of each player in their latest game in this window">
      <TableWrap>
        <Table className="min-w-[560px]">
          <TableHeader>
            <TableRow>
              <TableHead>Role</TableHead>
              <TableHead>Player</TableHead>
              <TableHead>Flags</TableHead>
              <TableHead className="text-right">Played for the team</TableHead>
              <TableHead className="text-right">Top champion lane</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {p.players.map((pl) => (
              <TableRow key={pl.name} className="h-9 row-live">
                <TableCell className="text-muted-foreground capitalize">{pl.role ?? '—'}</TableCell>
                <TableCell className="font-medium whitespace-nowrap">
                  <PlayerFlag handle={pl.name} />
                  {pl.name}
                </TableCell>
                <TableCell className="text-label text-muted-foreground">
                  {pl.rookie ? 'New to pro' : '—'}
                </TableCell>
                <TableCell className="text-right">
                  <Share share={pl.played} unit="games" percent />
                </TableCell>
                <TableCell className="text-right">
                  {pl.champions[0] ? (
                    <LaneLeaders
                      champion={pl.champions[0].champion}
                      role={pl.role}
                      label={`${pl.champions[0].champion} answers`}
                    />
                  ) : (
                    '—'
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrap>
      {p.also_played.length > 0 && (
        <p className="mt-3 text-label text-faint">
          Also played in their last five games: {p.also_played.map((a) => a.name).join(', ')}
        </p>
      )}
    </Section>
  )
}
