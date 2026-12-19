import { createFileRoute } from '@tanstack/react-router'
import type { MatchupOut, Option } from '@/api/generated'
import {
  useChampions,
  useDraftHabits,
  useMatchup,
  useForecastRoute,
  useTeams,
} from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { OpponentSelect, useOpponentOff } from '@/components/legacy/opponent-select'
import { Bans, Counts } from '@/components/matchup/champion-lists'
import { RateText } from '@/components/legacy/rate'
import { NeedOpponent, NotInData, useVersus } from '@/components/legacy/team-picker'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { WhyText } from '@/components/shared/why-text'
import { Card, Grid2, Section } from '@/components/legacy/section'
import {
  HeatCell,
  HeatLegend,
  Kpi,
  KpiStrip,
  TableWrap,
  VerdictBand,
} from '@/components/legacy/viz'
import { LolFilters } from '@/components/legacy/lol-filters'
import { PageHead, Status } from '@/components/legacy/page-head'
import { useChooseTeam } from '@/components/legacy/team-picker'
import { useLegacyNavigate, useLegacySearch, useTeamOption } from '@/hooks/use-legacy-search'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { TeamPair } from '@/components/legacy/team-tag'

export const Route = createFileRoute('/teams/$team/matchup')({
  validateSearch: pageSearch(...PAGE_KEYS.matchup),
  component: Matchup,
})

function Matchup() {
  const off = useOpponentOff()
  const { team, window, opponent, gone } = useLegacySearch()
  const teams = useTeams()
  const list = teams.data?.status === 200 ? teams.data.data : []
  const name = (slug: string) => list.find((t) => t.slug === slug)?.name ?? slug
  const q = useMatchup(
    team,
    { opponent: opponent ?? '', window },
    { query: { enabled: !!opponent } },
  )
  const m = q.data?.status === 200 ? q.data.data : undefined
  const { missing, title } = useVersus()
  const choose = useChooseTeam()
  return (
    <>
      <PageHead title={title} answer={m?.scope}>
        <button
          type="button"
          onClick={choose}
          className="rounded-md border border-border px-2 py-1 text-label hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
        >
          Change their team
        </button>
        <OpponentSelect />
      </PageHead>
      <TeamPair team={useTeamOption(team)} opponent={useTeamOption(opponent)} />
      <LolFilters kinds={['window']} answer={m?.scope} />
      {missing && (
        <NotInData what="there is nothing to set side by side here. The match report still works without it." />
      )}
      {!opponent && !missing && (
        <NeedOpponent
          off={off}
          missing="If your team is not in the list, head to head has nothing to compare, but the match report still works."
          what="Head to head sets the two teams side by side: the bans aimed at each other and how they meet."
        />
      )}
      {opponent && <Status pending={q.isPending} res={q.data} />}
      {m && opponent && (
        <Body
          m={m}
          team={name(team)}
          opponent={name(opponent)}
          slugs={{ team, opponent }}
          gone={gone ? gone.split(',') : []}
        />
      )}
    </>
  )
}

function Body({
  m,
  team,
  opponent,
  slugs,
  gone,
}: {
  m: MatchupOut
  team: string
  opponent: string
  slugs: { team: string; opponent: string }
  gone: string[]
}) {
  const s = m.strength
  const h = m.head_to_head
  const better = s.favourite === slugs.team ? team : opponent
  const reasons = {
    too_few_games: 'one of them has under 10 games this season',
    no_shared_league: 'they have not played in the same league this season',
  } as const
  const preview = useForecastRoute(
    slugs.team,
    { opponent: slugs.opponent, gone: gone.length ? gone : undefined },
    undefined,
  )
  const pv = preview.data?.status === 200 ? preview.data.data : undefined
  const ours = useDraftHabits(slugs.team, { window: m.scope.window })
  const theirs = useDraftHabits(slugs.opponent, { window: m.scope.window })
  const aimed = (ours.data?.status === 200 ? ours.data.data.champions : [])
    .filter((c) => c.banned_against.x > 0)
    .sort((a, b) => b.banned_against.x - a.banned_against.x)
    .slice(0, 5)
    .map((c) => ({ champion: c.champion, rate: c.banned_against }))
  const firsts = theirs.data?.status === 200 ? theirs.data.data.first_picks.slice(0, 5) : []
  const won = (slug: string) => s.records[slug] && `${s.records[slug]!.x}/${s.records[slug]!.n}`
  const recordLine = () =>
    `In ${s.season}, ${team} won ${won(slugs.team) ?? 'no games'} and ${opponent} ${won(slugs.opponent) ?? 'no games'}.`
  const items: { lead: string; rest?: React.ReactNode }[] = [
    {
      lead:
        s.word === 'clear_edge'
          ? `${better} has the clearly better season record.`
          : s.word === 'close'
            ? 'The two season records are close.'
            : recordLine(),
      rest:
        s.word === 'none' && s.reason ? (
          `Side by side only: ${reasons[s.reason]}.`
        ) : (
          <>
            {team} <Rec r={s.records[slugs.team]} />, {opponent}{' '}
            <Rec r={s.records[slugs.opponent]} /> in {s.season}. A gap of 15+ points in win share
            counts as a clear edge.
          </>
        ),
    },
  ]
  if (pv?.bans[0])
    items.push({
      lead: `Expect a first ban on ${pv.bans[0].champion} from ${team}.`,
      rest: pv.bans[0].why[0] ? <WhyText w={pv.bans[0].why[0]} /> : undefined,
    })
  return (
    <>
      <VerdictBand items={items} />
      <KpiStrip>
        {s.records[slugs.team] && (
          <Kpi label={`${team}, ${s.season} season`} rate={s.records[slugs.team]!} />
        )}
        {s.records[slugs.opponent] && (
          <Kpi label={`${opponent}, ${s.season} season`} rate={s.records[slugs.opponent]!} />
        )}
        {h ? (
          <>
            <Kpi label={`${team} won their meetings`} rate={h.games} />
            <Kpi label={`${team} won a series`} rate={h.series_won} />
            <Kpi label={`${team} picked first`} rate={h.first_pick} />
          </>
        ) : (
          <div className="col-span-3 rounded-lg border border-border bg-card shadow-1 p-4 text-muted-foreground">
            Under 2 meetings in this window: no head-to-head.
          </div>
        )}
      </KpiStrip>

      <GonePicker gone={gone} />
      <Grid2>
        <Card
          title={`What will ${team} ban first?`}
          sub="Likeliest bans at the first step, from counted rates"
        >
          <Options options={pv?.bans} pending={preview.isPending} />
        </Card>
        <Card
          title={`What will ${team} pick first?`}
          sub="Likeliest first picks over all five roles"
        >
          <Options options={pv?.first_picks} pending={preview.isPending} />
        </Card>
        {(m.our_bans.length > 0 || m.their_bans.length > 0) && (
          <Card
            title="Which bans did they aim at each other?"
            sub="Their past meetings in this window, with the rate against all other opponents beside it"
          >
            <div className="grid gap-6">
              <Bans title={`${team} banned`} bans={m.our_bans} />
              <Bans title={`${opponent} banned`} bans={m.their_bans} />
            </div>
          </Card>
        )}
        <Card
          title={`What does ${opponent} open with?`}
          sub="Their first pick of the game, and what every opponent banned most against the scouted team"
        >
          <div className="grid gap-6 sm:grid-cols-2">
            <Counts title={`${opponent} first picks`} rows={firsts} />
            <Counts title={`Banned against ${team}`} rows={aimed} banned />
          </div>
        </Card>
        <Card
          title={`How do ${opponent}'s side and pick order shift by game?`}
          sub="Over every series of theirs in this window"
        >
          <table className="w-full border-separate border-spacing-0">
            <thead>
              <tr className="text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Game</th>
                <th className="w-[38%] text-center font-medium">On red side</th>
                <th className="w-[38%] text-center font-medium">Picked first</th>
              </tr>
            </thead>
            <tbody>
              {m.side_by_game.map((g) => (
                <tr key={g.game_number}>
                  <td>Game {g.game_number}</td>
                  <HeatCell rate={g.side} />
                  <HeatCell rate={g.first_pick} />
                </tr>
              ))}
            </tbody>
          </table>
          <HeatLegend />
        </Card>
      </Grid2>

      <Section
        title={`${opponent} players a ban can leave without a comfort pick`}
        sub="Players with at most one of their pool champions (recent games, weighted) still open"
      >
        {m.empty_pools.length === 0 ? (
          <p className="text-muted-foreground">
            No player is down to one comfort champion or none.
          </p>
        ) : (
          <TableWrap>
            <table className="w-full min-w-[420px] border-collapse">
              <thead>
                <tr className="border-b border-border text-left text-label text-muted-foreground">
                  <th className="py-1.5 font-medium">Player</th>
                  <th className="py-1.5 font-medium">Comfort champion</th>
                </tr>
              </thead>
              <tbody>
                {m.empty_pools.map((p) => (
                  <tr key={p.player} className="h-9 border-b border-border row-live">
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
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Section>

      {h && (
        <Section title="Their meetings" sub="Games in this window, from the scouted team's side">
          <TableWrap>
            <table className="w-full min-w-[420px] border-collapse">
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
          </TableWrap>
          <div className="mt-6 grid gap-8 sm:grid-cols-2">
            <Counts title={`${team} picks against ${opponent}`} rows={h.our_picks} />
            <Counts title={`${opponent} picks against ${team}`} rows={h.their_picks} />
          </div>
        </Section>
      )}
    </>
  )
}

/** Preview options: champion, the role it fills, and the first two reasons with their counts. */
function Options({ options, pending }: { options?: Option[]; pending: boolean }) {
  if (pending)
    return (
      <div
        role="status"
        className="h-24 animate-pulse rounded-lg bg-accent-tint"
        aria-label="Loading"
      />
    )
  if (!options || options.length === 0)
    return <p className="text-muted-foreground">No list for this matchup in this window.</p>
  return (
    <ul className="divide-y divide-border">
      {options.map((o) => (
        <li
          key={`${o.champion}${o.role}`}
          className="flex items-start gap-3 py-2 first:pt-0 last:pb-0"
        >
          <ChampionIcon name={o.champion} size={32} />
          <div className="min-w-0 flex-1">
            <div className="font-medium">
              {o.champion}{' '}
              <span className="text-label font-normal text-faint capitalize">{o.role ?? ''}</span>
            </div>
            <ul className="text-label text-muted-foreground">
              {o.why.slice(0, 2).map((w, i) => (
                <li key={i}>
                  <WhyText w={w} />
                </li>
              ))}
            </ul>
          </div>
          <LaneLeaders champion={o.champion} role={o.role} />
        </li>
      ))}
    </ul>
  )
}

function Rec({ r }: { r?: MatchupOut['strength']['records'][string] }) {
  return r ? <RateText rate={r} className="[&>span:first-child]:text-foreground" /> : null
}

/** Champions already gone in a Fearless series: the preview lists drop them. Lives in the URL as `gone`. */
function GonePicker({ gone }: { gone: string[] }) {
  const search = useLegacySearch()
  const go = useLegacyNavigate()
  const champs = useChampions({ query: { staleTime: Infinity } })
  const names = champs.data?.status === 200 ? champs.data.data.map((c) => c.name) : []
  const set = (next: string[]) => go({ ...search, gone: next.length ? next.join(',') : undefined })
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card shadow-1 px-3 py-2 text-label text-muted-foreground">
      <span>Fearless: already gone in this series</span>
      <input
        list="gone-champions"
        placeholder="Add a champion"
        aria-label="Add a champion that is gone"
        className="rounded-md border border-input bg-background px-2 py-1 text-foreground"
        onChange={(e) => {
          if (names.includes(e.target.value) && !gone.includes(e.target.value)) {
            set([...gone, e.target.value])
            e.target.value = ''
          }
        }}
      />
      <datalist id="gone-champions">
        {names.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      {gone.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => set(gone.filter((g) => g !== c))}
          className="flex items-center gap-1.5 rounded-md border border-input px-1.5 py-0.5 text-foreground hover:bg-accent"
          title="Remove"
        >
          <ChampionIcon name={c} size={20} banned />
          {c} ×
        </button>
      ))}
    </div>
  )
}
