import { PlayerFlag } from '@/components/shared/player-flag'
import { createFileRoute } from '@tanstack/react-router'
import type { Player, PlayersOut } from '@/api/generated'
import { usePlayers } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { RateText } from '@/components/legacy/rate'
import { Card, EmptyState, Grid2, Section } from '@/components/legacy/section'
import { LolFilters } from '@/components/legacy/lol-filters'
import { PageHead, Status } from '@/components/legacy/page-head'
import { useLegacyNavigate, useLegacySearch } from '@/hooks/use-legacy-search'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { BarRows, Kpi, KpiStrip, TableWrap, VerdictBand } from '@/components/legacy/viz'

export const Route = createFileRoute('/teams/$team/players')({
  validateSearch: pageSearch(...PAGE_KEYS.players),
  component: Players,
})

const TAGS = { new_to_pro: 'New to pro', new_this_split: 'New this split' } as const

function Players() {
  const search = useLegacySearch()
  const { team, window, side, game } = search
  const go = useLegacyNavigate()
  const q = usePlayers(team, { window, side, game_number: game })
  const p = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead answer={p?.scope} />
      <LolFilters kinds={['window', 'side', 'game']} answer={p?.scope} />
      <Status pending={q.isPending} res={q.data} />
      {p && p.players.every((pl) => pl.champions.every((c) => c.games.x === 0)) ? (
        <EmptyState
          what="No champion on record for this cut"
          why={`No player has a champion in ${p.scope.played} games${game !== undefined ? ` at game ${game} of a series` : ''}${side ? ` on ${side} side` : ''}.`}
          remove={[
            ...(game !== undefined
              ? [
                  {
                    label: `Remove Game in series: ${game}`,
                    run: () => go({ ...search, game: undefined }),
                  },
                ]
              : []),
            ...(side
              ? [
                  {
                    label: `Remove Side: ${side === 'blue' ? 'Blue' : 'Red'}`,
                    run: () => go({ ...search, side: undefined }),
                  },
                ]
              : []),
            {
              label: 'Show all games',
              run: () => go({ ...search, window: 'all' }),
            },
          ]}
        />
      ) : (
        p && <Body players={p} />
      )}
    </>
  )
}

function Body({ players: p }: { players: PlayersOut }) {
  const rookies = p.players.filter((pl) => pl.rookie || pl.tags?.includes('new_to_pro'))
  const thin = p.players.filter((pl) => pl.thin)
  const items: { lead: string; rest?: React.ReactNode }[] = []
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
  return (
    <>
      <VerdictBand items={items.slice(0, 3)} />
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
          <Card
            key={pl.name}
            title={`${pl.name}, ${pl.role ?? 'role unknown'}`}
            sub={`Games on each champion out of ${pl.name}'s games; wins out of games on it${pl.thin ? '. Few games: most picks will be outside this pool' : ''}`}
          >
            <BarRows
              items={pl.champions
                .filter((c) => c.games.x > 0)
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
                  sub: (
                    <span className="ml-2 text-label text-muted-foreground">
                      won <RateText rate={c.won} compact />
                    </span>
                  ),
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
                  <td className="font-medium">
                    <PlayerFlag handle={pl.name} />
                    {pl.name}
                  </td>
                  <td className="text-label text-muted-foreground">{flags(pl) || '—'}</td>
                  <td className="xn text-right">{pl.career ?? '—'}</td>
                  <td className="text-right">
                    <RateText rate={pl.played} />
                  </td>
                  <td className="text-right">
                    {pl.champions[0] ? (
                      <LaneLeaders
                        champion={pl.champions[0].champion}
                        role={pl.role}
                        label={`${pl.champions[0].champion} answers`}
                      />
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
        {p.also_played.length > 0 && (
          <p className="mt-3 text-label text-faint">
            Also played in their last five games: {p.also_played.map((a) => a.name).join(', ')}
          </p>
        )}
      </Section>
    </>
  )
}

const flags = (pl: Player) => {
  const tags = pl.tags ?? []
  return [
    ...(pl.rookie && !tags.includes('new_to_pro') ? ['New to pro'] : []),
    ...tags.map((t) => TAGS[t]),
  ].join(', ')
}
