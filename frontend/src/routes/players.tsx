import { PlayerFlag } from '@/components/scout/player-flag'
import { createFileRoute } from '@tanstack/react-router'
import type { Player, PlayersOut } from '@/api/generated'
import { usePlayers } from '@/api/generated'
import { ChampionIcon } from '@/components/scout/champion-icon'
import { LaneLeaders } from '@/components/scout/lane-leaders'
import { RateText } from '@/components/scout/rate'
import { Card, Grid2, Section } from '@/components/scout/section'
import { LolFilters } from '@/components/scout/lol-filters'
import { PageHead, Status } from '@/components/scout/shell'
import { BarRows, Kpi, KpiStrip, TableWrap, VerdictBand } from '@/components/scout/viz'

export const Route = createFileRoute('/players')({ component: Players })

const TAGS = { new_to_pro: 'New to pro', new_this_split: 'New this split' } as const

function Players() {
  const { team, window, side, game } = Route.useSearch()
  const q = usePlayers(team, { window, side, game_number: game })
  const p = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead />
      <LolFilters kinds={['window', 'side', 'game']} />
      <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />
      {p && <Body players={p} />}
    </>
  )
}

function Body({ players: p }: { players: PlayersOut }) {
  const rookies = p.players.filter((pl) => pl.rookie || pl.tags?.includes('new_to_pro'))
  const thin = p.players.filter((pl) => pl.thin)
  const items: { lead: string; rest?: React.ReactNode }[] = []
  if (p.stale) items.push({ lead: 'Confirm the lineup: the league has played a later event without them.', rest: <>Latest lineup is from {p.event}.</> })
  else if (p.kept !== null)
    items.push({ lead: `${p.kept} of 5 kept from the previous event's core.`, rest: <>Latest lineup from {p.event}.</> })
  else items.push({ lead: 'Latest lineup is known.', rest: <>From {p.event}.</> })
  if (rookies.length > 0) items.push({ lead: `${rookies.map((r) => r.name).join(', ')} ${rookies.length > 1 ? 'are' : 'is'} new to pro.`, rest: 'Little history to scout: expect picks outside the shown pool.' })
  if (thin.length > 0)
    items.push({ lead: `Few games on ${thin.map((t) => t.name).join(', ')}.`, rest: <>Their pools below rest on fewer than 8 games; no verdict from them.</> })
  return (
    <>
      <VerdictBand kicker="Who will be on stage" items={items.slice(0, 3)} />
      <KpiStrip>
        {p.players.map((pl) => (
          <Kpi key={pl.name} label={`${pl.role ?? 'Player'}: ${pl.name}`} rate={pl.games} note={pl.career !== null ? `${pl.career} pro games` : flags(pl) || undefined} />
        ))}
      </KpiStrip>

      <Grid2>
        {p.players.map((pl) => (
          <Card key={pl.name} title={`${pl.name} · ${pl.role ?? 'role unknown'}`} sub={`Games on each champion out of ${pl.name}'s games; wins out of games on it${pl.thin ? '. Few games: most picks will be outside this pool' : ''}`}>
            <BarRows
              items={pl.champions
                .filter((c) => !c.games.hidden && c.games.x > 0)
                .slice(0, 5)
                .map((c) => ({
                  key: c.champion,
                  label: (
                    <>
                      <ChampionIcon name={c.champion} size={22} />
                      {c.champion}
                    </>
                  ),
                  rate: c.games,
                  sub: <span className="ml-2 text-label text-muted-foreground">won <RateText rate={c.won} compact /></span>,
                }))}
            />
          </Card>
        ))}
      </Grid2>

      <Section title="Lineup" sub="Role of each player in their latest game in this window">
        <TableWrap>
        <table className="w-full min-w-[560px] border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Role</th>
              <th className="py-1.5 font-medium">Player</th>
              <th className="py-1.5 font-medium">Flags</th>
              <th className="py-1.5 text-right font-medium">Pro games</th>
              <th className="py-1.5 text-right font-medium">Played for the team</th>
              <th className="py-1.5 text-right font-medium">Top champion lane</th>
            </tr>
          </thead>
          <tbody>
            {p.players.map((pl) => (
              <tr key={pl.name} className="h-9 border-b border-border row-live">
                <td className="text-muted-foreground capitalize">{pl.role ?? '—'}</td>
                <td className="font-medium"><PlayerFlag handle={pl.name} />{pl.name}</td>
                <td className="text-label text-muted-foreground">{flags(pl) || '—'}</td>
                <td className="xn text-right">{pl.career ?? '—'}</td>
                <td className="text-right">
                  <RateText rate={pl.games} />
                </td>
                <td className="text-right">
                  {pl.champions[0] && !pl.champions[0].games.hidden ? <LaneLeaders champion={pl.champions[0].champion} role={pl.role} label={`${pl.champions[0].champion} answers`} /> : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </TableWrap>
        {p.also_played.length > 0 && (
          <p className="mt-3 text-label text-faint">Also played in their last five games: {p.also_played.map((a) => a.name).join(', ')}</p>
        )}
      </Section>
    </>
  )
}

const flags = (pl: Player) => {
  const tags = pl.tags ?? []
  return [...(pl.rookie && !tags.includes('new_to_pro') ? ['New to pro'] : []), ...tags.map((t) => TAGS[t])].join(', ')
}
