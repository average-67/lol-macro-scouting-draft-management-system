import { isSmall } from '@/lib/stats/count'
import type { PlayersOut, Share as ShareValue } from '@/api/generated'
import { BarList } from '@/components/shared/bars'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { Block, Grid2, KpiStrip, type Line, Verdict } from '@/components/shared/layout'
import { PlayerFlag } from '@/components/shared/player-flag'
import { Share } from '@/components/shared/count'
import { GamesPopover } from '@/components/shared/games-popover'
import { PickChip } from '@/components/shared/pick-chip'
import { PickIcon } from '@/components/shared/pick-icon'
import { useHistoryGames } from '@/hooks/use-history-games'
import { usePick } from '@/hooks/use-pick'
import { Section } from '@/components/shared/section'
import { TraitList } from '@/components/players/trait-list'
import { Kpi, TableWrap } from '@/components/shared/viz'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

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

/** Games on one champion by one player, and the won ones, each opening its list. */
function Games({ player, champion, won }: { player: string; champion: string; won?: ShareValue }) {
  const all = useHistoryGames({ player, champion })
  const wins = useHistoryGames({ player, champion, result: 'won' })
  return (
    <span className="ml-2 text-label text-muted-foreground max-sm:ml-0 max-sm:block">
      <GamesPopover load={all} title={`${player} on ${champion}`}>
        games
      </GamesPopover>
      {won && (
        <>
          {', '}
          <GamesPopover load={wins} title={`${player} won on ${champion}`}>
            won <Share value={won} compact />
          </GamesPopover>
        </>
      )}
    </span>
  )
}

export function Body({ players: p }: { players: PlayersOut }) {
  const { pick } = usePick()
  return (
    <>
      <PickChip />
      <Verdict lines={verdict(p)} />
      <KpiStrip>
        {p.players.map((pl) => (
          <Kpi
            key={pl.name}
            label={`${pl.role ?? 'Player'}: ${pl.name}`}
            rate={pl.played}
            note={pl.rookie ? 'New to pro' : undefined}
          />
        ))}
      </KpiStrip>

      <Grid2>
        {p.players.map((pl) => (
          <Block
            key={pl.name}
            title={`${pl.name}, ${pl.role ?? 'role unknown'}`}
            sub={`From pro games. Games on each champion out of ${pl.name}'s games; wins out of games on it${isSmall(pl.played) ? '. Few games: most picks will be outside this pool' : ''}`}
          >
            <BarList
              hl={pick}
              items={pl.champions
                .filter((c) => c.games.count > 0)
                .slice(0, 5)
                .map((c) => ({
                  key: c.champion,
                  icon: <PickIcon kind="champion" name={c.champion} size={22} />,
                  label: c.champion,
                  rate: c.games,
                  sub: (
                    <>
                      <Games player={pl.name} champion={c.champion} won={c.won} />
                      {c.open_picked && c.open_picked.total > 0 && (
                        <span className="ml-2 block text-caption text-muted-foreground max-sm:ml-0">
                          picked when open <Share value={c.open_picked} compact />
                        </span>
                      )}
                    </>
                  ),
                }))}
            />
          </Block>
        ))}
      </Grid2>

      <Grid2>
        {p.players
          .filter((pl) => pl.traits?.length)
          .map((pl) => (
            <Block
              key={pl.name}
              title={`${pl.name}, how he plays`}
              sub="His mean over the games with the measure, beside the role's league mean. Holds is shown for the top and bottom three of the role."
            >
              <TraitList traits={pl.traits ?? []} />
            </Block>
          ))}
        {p.players
          .filter((pl) => pl.before?.length)
          .map((pl) => (
            <Block
              key={`before-${pl.name}`}
              title={`${pl.name}, with other teams`}
              sub="New to this lineup: his champions before, history only"
            >
              <BarList
                hl={pick}
                items={(pl.before ?? []).slice(0, 5).map((c) => ({
                  key: c.champion,
                  icon: <PickIcon kind="champion" name={c.champion} size={22} />,
                  label: c.champion,
                  rate: c.games,
                  sub: <Games player={pl.name} champion={c.champion} won={c.won} />,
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
