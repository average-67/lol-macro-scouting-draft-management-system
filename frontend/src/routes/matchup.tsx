import { createFileRoute, useNavigate } from '@tanstack/react-router'
import type { ChampionCount, MatchupOut, TargetBan } from '@/api/generated'
import { useMatchup, useTeams } from '@/api/generated'
import { ChampionIcon } from '@/components/scout/champion-icon'
import { RateText } from '@/components/scout/rate'
import { Section } from '@/components/scout/section'
import { PageHead, Status } from '@/components/scout/shell'

export const Route = createFileRoute('/matchup')({ component: Matchup })

function Matchup() {
  const search = Route.useSearch()
  const { team, window, opponent } = search
  const navigate = useNavigate()
  const teams = useTeams()
  const list = teams.data?.status === 200 ? teams.data.data : []
  const name = (slug: string) => list.find((t) => t.slug === slug)?.name ?? slug
  const q = useMatchup(team, { opponent: opponent ?? '', window }, { query: { enabled: !!opponent } })
  const m = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead>
        <label className="flex items-center gap-2 text-label text-muted-foreground">
          Against
          <select
            className="rounded-md border border-input bg-background px-2 py-1 text-foreground"
            value={opponent ?? ''}
            onChange={(e) => navigate({ to: '.', search: { ...search, opponent: e.target.value || undefined } })}
          >
            <option value="">Pick a team</option>
            {list
              .filter((t) => t.slug !== team)
              .map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
          </select>
        </label>
      </PageHead>
      {!opponent && <p className="mt-10 text-muted-foreground">Pick the team you meet to compare the two.</p>}
      {opponent && <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />}
      {m && opponent && <Body m={m} team={name(team)} opponent={name(opponent)} slugs={{ team, opponent }} />}
    </>
  )
}

function Body({ m, team, opponent, slugs }: { m: MatchupOut; team: string; opponent: string; slugs: { team: string; opponent: string } }) {
  const s = m.strength
  const h = m.head_to_head
  const better = s.favourite === slugs.team ? team : opponent
  const reasons = { too_few_games: 'one of them has under 10 games this season', no_shared_league: 'they have not played in the same league this season' } as const
  return (
    <>
      <p className="mt-5 border-y border-border py-3 text-muted-foreground">
        {team} <Rec r={s.records[slugs.team]} /> against {opponent} <Rec r={s.records[slugs.opponent]} /> in the {s.season} season
      </p>

      <Section title="Plan for">
        <ol className="border-t border-border">
          <li className="border-b border-border py-2.5 text-muted-foreground">
            <b className="mr-1.5 font-semibold text-foreground">
              {s.word === 'clear_edge' && `${better} has the clearly better season record.`}
              {s.word === 'close' && 'The two season records are close.'}
              {s.word === 'none' && 'No record comparison.'}
            </b>
            {s.word === 'none' && s.reason ? `Not enough to compare: ${reasons[s.reason]}.` : 'Win share 15+ points apart is a clear edge. This is not a win chance.'}
          </li>
          {h && h.word !== 'no_clear_pattern' && (
            <li className="border-b border-border py-2.5 text-muted-foreground">
              <b className="mr-1.5 font-semibold text-foreground">{h.word === 'team_ahead' ? team : opponent} wins their meetings.</b>
              {team} won <RateText rate={h.games} />.
            </li>
          )}
        </ol>
      </Section>

      <Section title="Bans they aimed at each other" sub="Past meetings in this window: history, not a forecast. The rate against all other opponents beside it">
        <div className="grid grid-cols-2 gap-8">
          <Bans title={`${team} banned`} bans={m.preview.our_bans} />
          <Bans title={`${opponent} banned`} bans={m.preview.their_bans_on_us} />
        </div>
        {m.preview.our_bans.length === 0 && <p className="mt-3 text-label text-faint">Under 2 meetings in this window.</p>}
      </Section>

      <Section title={`${opponent} first picks and the bans against ${team}`} sub="Their first pick of the game, and what every opponent banned most against the scouted team">
        <div className="grid grid-cols-2 gap-8">
          <Counts title={`${opponent} first picks`} rows={m.preview.their_first_picks} />
          <Counts title={`Banned against ${team}`} rows={m.bans_aimed} banned />
        </div>
      </Section>

      <Section title={`${opponent} players a ban can leave without a comfort pick`} sub="Players with at most one comfort champion (3+ games this season) still open">
        {m.empty_pools.length === 0 ? (
          <p className="text-muted-foreground">No player is down to one comfort champion or none.</p>
        ) : (
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Player</th>
                <th className="py-1.5 font-medium">Comfort champion</th>
                <th className="py-1.5 text-right font-medium">League: new picks in games 3-5 at this count</th>
              </tr>
            </thead>
            <tbody>
              {m.empty_pools.map((p) => (
                <tr key={p.player} className="h-9 border-b border-border hover:bg-accent">
                  <td className="font-medium">{p.player}</td>
                  <td>
                    {p.champions.length === 0 ? (
                      <span className="text-muted-foreground">none open</span>
                    ) : (
                      <span className="flex items-center gap-2.5">
                        {p.champions.map((c) => (
                          <span key={c} className="flex items-center gap-1.5">
                            <ChampionIcon name={c} />
                            {c}
                          </span>
                        ))}
                      </span>
                    )}
                  </td>
                  <td className="text-right">{p.band ? <RateText rate={p.band} /> : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      {h && (
        <Section title="Their meetings" sub="Games in this window, from the scouted team's side">
          <table className="w-full border-collapse">
            <tbody>
              {(
                [
                  [`${team} won`, h.games],
                  [`${team} won a series`, h.series_won],
                  [`${team} won on blue side`, h.blue],
                  [`${team} won on red side`, h.red],
                  [`${team} picked first`, h.first_pick],
                ] as const
              ).map(([label, rate]) => (
                <tr key={label} className="h-9 border-b border-border">
                  <td>{label}</td>
                  <td className="text-right">
                    <RateText rate={rate} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-6 grid grid-cols-2 gap-8">
            <Counts title={`${team} picks against ${opponent}`} rows={h.our_picks} />
            <Counts title={`${opponent} picks against ${team}`} rows={h.their_picks} />
          </div>
        </Section>
      )}

      <Section title={`${opponent} side and pick order by game`} sub="Over every series of theirs in this window">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Game</th>
              <th className="py-1.5 text-right font-medium">On red side</th>
              <th className="py-1.5 text-right font-medium">Picked first</th>
            </tr>
          </thead>
          <tbody>
            {m.side_by_game.map((g) => (
              <tr key={g.game_number} className="h-9 border-b border-border hover:bg-accent">
                <td>Game {g.game_number}</td>
                <td className="text-right">
                  <RateText rate={g.side} />
                </td>
                <td className="text-right">
                  <RateText rate={g.first_pick} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </>
  )
}

function Rec({ r }: { r?: MatchupOut['strength']['records'][string] }) {
  return r ? <RateText rate={r} className="[&>span:first-child]:text-foreground" /> : null
}

function Bans({ title, bans }: { title: string; bans: TargetBan[] }) {
  return (
    <div>
      <h3 className="mb-1 text-label text-muted-foreground">{title}</h3>
      <table className="w-full border-collapse">
        <tbody>
          {bans.map((b) => (
            <tr key={b.champion} className="h-9 border-b border-border">
              <td>
                <span className="flex items-center gap-2.5">
                  <ChampionIcon name={b.champion} banned />
                  {b.champion}
                </span>
              </td>
              <td className="text-right">
                <RateText rate={b.rate} />
              </td>
              <td className="text-right text-muted-foreground">
                <RateText rate={b.others} compact />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Counts({ title, rows, banned }: { title: string; rows: ChampionCount[]; banned?: boolean }) {
  return (
    <div>
      <h3 className="mb-1 text-label text-muted-foreground">{title}</h3>
      <table className="w-full border-collapse">
        <tbody>
          {rows.map((r) => (
            <tr key={r.champion} className="h-9 border-b border-border">
              <td>
                <span className="flex items-center gap-2.5">
                  <ChampionIcon name={r.champion} banned={banned} />
                  {r.champion}
                </span>
              </td>
              <td className="text-right">
                <RateText rate={r.rate} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
