import { isSmall } from '@/lib/stats/count'
import type { Player, PlayersOut } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { Block, Grid2, KpiStrip, type Line, Verdict } from '@/components/shared/layout'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/count'
import { Section } from '@/components/shared/section'
import { Kpi, TableWrap } from '@/components/shared/viz'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const TAGS = { new_to_pro: 'New to pro', new_this_split: 'New this split' } as const

function verdict(p: PlayersOut): Line[] {
  const rookies = p.players.filter((pl) => pl.rookie || pl.tags?.includes('new_to_pro'))
  const thin = p.players.filter((pl) => isSmall(pl.played))
  const items: Line[] = []
  if (p.stale)
    items.push({
      lead: `Check the lineup: they have not played since ${p.event}.`,
      rest: 'The league has played a later event without them.',
    })
  else if (p.kept !== null)
    items.push({
      lead: `${p.kept} of 5 players stayed from the previous event's core.`,
      rest: <>Lineup from {p.event}.</>,
    })
  else items.push({ lead: `Lineup from ${p.event}.`, rest: 'No earlier event to compare it with.' })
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
  return (
    <>
      <Verdict lines={verdict(p)} />
      <KpiStrip>
        {p.players.map((pl) => (
          <Kpi
            key={pl.name}
            label={`${pl.role ?? 'Player'}: ${pl.name}`}
            rate={pl.played}
            note={pl.career !== null ? `${pl.career} pro games` : flags(pl) || undefined}
          />
        ))}
      </KpiStrip>

      <Grid2>
        {p.players.map((pl) => (
          <Block
            key={pl.name}
            title={`${pl.name}, ${pl.role ?? 'role unknown'}`}
            sub={`Games on each champion out of ${pl.name}'s games; wins out of games on it${isSmall(pl.played) ? '. Few games: most picks will be outside this pool' : ''}`}
          >
            <BarList
              items={pl.champions
                .filter((c) => c.games.count > 0)
                .slice(0, 5)
                .map((c) => ({
                  key: c.champion,
                  icon: <ChampionIcon name={c.champion} size={22} />,
                  label: c.champion,
                  rate: c.games,
                  sub: (
                    <span className="ml-2 text-label text-muted-foreground max-sm:ml-0 max-sm:block">
                      won <Share value={c.won} compact />
                    </span>
                  ),
                }))}
            />
          </Block>
        ))}
      </Grid2>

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
              <TableHead className="text-right">Pro games</TableHead>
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
                  {flags(pl) || '—'}
                </TableCell>
                <TableCell className="xn text-right">{pl.career ?? '—'}</TableCell>
                <TableCell className="text-right">
                  <Share value={pl.played} />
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

const flags = (pl: Player) => {
  const tags = pl.tags ?? []
  return [
    ...(pl.rookie && !tags.includes('new_to_pro') ? ['New to pro'] : []),
    ...tags.map((t) => TAGS[t]),
  ].join(', ')
}
