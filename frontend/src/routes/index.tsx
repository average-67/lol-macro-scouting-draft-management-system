import { createFileRoute, Link, useSearch } from '@tanstack/react-router'
import { useMemo } from 'react'
import type { Rate } from '@/api/generated'
import { useChampions, useDraftHabits, useEconomy, useFearless, useJungle, useMaps, useMatchup, useObjectives, usePlayers, useReference } from '@/api/generated'
import { ChampionIcon, SplashImage } from '@/components/scout/champion-icon'
import { DraftDetail } from '@/components/scout/draft-detail'
import { fearlessSentence, FearlessStrip, strong } from '@/components/scout/draft-calls'
import { FeatureTile, Peek, Showcase, TileGrid } from '@/components/scout/feature-tile'
import { earlyBan, Held, TargetBans } from '@/components/scout/habits-extra'
import { HeatLayer } from '@/components/scout/heat-layer'
import { LolFilters } from '@/components/scout/lol-filters'
import { cellsOf } from '@/components/scout/map-explorer'
import { RateText } from '@/components/scout/rate'
import { Card, Grid2 } from '@/components/scout/section'
import { ScoutedTeam } from '@/components/scout/team-picker'
import { PageHead, useChooseTeam, useTeamOptions } from '@/components/scout/shell'
import { VerdictBand } from '@/components/scout/viz'

export const Route = createFileRoute('/')({ component: Start })

// shortcut: one pinned Data Dragon version, same as the Vision and fights page.
const MAP_IMAGE = 'https://ddragon.leagueoflegends.com/cdn/16.24.1/img/map/map11.png'
const ok = <T extends { status: number; data: unknown }>(r?: T) => (r?.status === 200 ? (r.data as Extract<T, { status: 200 }>['data']) : undefined)
const Note = ({ children }: { children: React.ReactNode }) => <p className="text-label text-muted-foreground">{children}</p>

const More = ({ to, children }: { to: React.ComponentProps<typeof Link>['to']; children: React.ReactNode }) => {
  const search = useSearch({ from: '__root__' })
  return <Link to={to} search={search as never} className="ml-2 whitespace-nowrap text-label text-accent-text hover:underline">{children}</Link>
}

function Start() {
  const { team, window, opponent, side, game } = Route.useSearch()
  const habits = useDraftHabits(team, { window, opponent, side, game_number: game })
  const fearless = useFearless(team, { window })
  const h = ok(habits.data)
  const f = ok(fearless.data)
  const ban = h?.first_bans[0]
  const pick = h?.first_picks[0]
  const items: { lead: string; rest: React.ReactNode }[] = []
  if (ban && strong(ban.rate)) items.push({ lead: `Plan around ${ban.champion}.`, rest: <>Their most common first-phase ban: <RateText rate={ban.rate} />.<More to="/draft">Draft board</More></> })
  if (pick && strong(pick.rate)) items.push({ lead: `Expect ${pick.champion} early.`, rest: <>Picked in their first phase in <RateText rate={pick.rate} />.<More to="/draft">Draft board</More></> })
  if (f && f.champions.length > 0) {
    // fearlessSentence calls fewer than 8 games "too few for a verdict": the headline must not claim a shift then.
    const late = Math.max(0, ...f.champions.flatMap((c) => [2, 3, 4].map((g) => c.team[g]?.n ?? 0)))
    items.push({ lead: late < 8 ? 'Too few games past game 2 to call a Fearless shift.' : 'How the draft shifts in Fearless games 3 to 5.', rest: <>{fearlessSentence(f.champions)}<More to="/draft">Plan the series</More></> })
  }
  const choose = useChooseTeam()
  const name = useTeamOptions().find((t) => t.slug === team)?.name ?? team
  return (
    <>
      <PageHead title={`Prepare against ${name}`} games={h?.games} />
      <ScoutedTeam onChange={choose} />
      <LolFilters kinds={['window', 'opponent', 'side', 'game']} games={h?.games} />
      <VerdictBand
        attn="verdict"
        kicker="What repeats in their draft"
        items={items}
        empty={habits.isPending ? 'Reading their games…' : 'No habit stands out: their draft is spread out in this window.'}
        image={<SplashImage name={ban?.champion ?? pick?.champion ?? ''} />}
      />
      {h && (
        <Grid2>
          <Card attn="repeat" title="Which bans and picks repeat?" sub="Their first-phase bans and their first pick, out of all their games">
            <div className="grid gap-6 sm:grid-cols-2">
              {[
                { head: 'Banned first', list: h.first_bans, banned: true },
                { head: 'Picked first', list: h.first_picks, banned: false },
              ].map((col) => (
                <div key={col.head} className="min-w-0">
                  <div className="mb-1 text-label text-faint">{col.head}</div>
                  <ul className="space-y-1.5">
                    {col.list.slice(0, 5).map((c) => (
                      <li key={c.champion} className="flex items-center gap-2">
                        <ChampionIcon name={c.champion} size={28} banned={col.banned} />
                        <span className="min-w-0 flex-1 truncate" title={col.banned ? earlyBan(h, c.champion) : undefined}>{c.champion}</span>
                        <Held c={c} />
                        <RateText rate={c.rate} compact />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Card>
          <Card attn="fearless-shift" title="How does their draft shift in Fearless game 1 to 5?" sub="Picked or banned in that game of a series, out of their games where it was still open">
            {f && f.champions.length > 0 ? <FearlessStrip rows={f.champions.slice(0, 5)} /> : <p className="text-muted-foreground">No series games in this window.</p>}
          </Card>
        </Grid2>
      )}
      {h && <TargetBans h={h} opponent={opponent} />}
      {h && (
        <details className="group mt-6 rounded-lg border border-border bg-card p-4">
          <summary className="cursor-pointer text-section font-semibold">More on their draft: record, slot by slot, how they open, every champion in Fearless, champion pool</summary>
          <DraftDetail h={h} fearless={f} />
        </details>
      )}
      <h2 className="mt-8 text-section font-semibold">Key tools</h2>
      <Showcase three>
        <DraftTile />
        <CounterTile />
        <BriefTile />
      </Showcase>
      <h2 className="mt-8 text-section font-semibold">More to scout</h2>
      <TileGrid>
        <PlayersTile />
        <ObjectivesTile />
        <JungleTile />
        <EconomyTile />
        <MapTile />
        <MatchupTile />
        <MethodTile />
      </TileGrid>
    </>
  )
}

function DraftTile() {
  const { team, window } = Route.useSearch()
  const champs = useChampions({ query: { staleTime: Infinity } })
  const fearless = useFearless(team, { window })
  const total = ok(champs.data)?.length
  const rows = ok(fearless.data)?.champions.slice(0, 6)
  return (
    <FeatureTile to="/draft" name="Draft board" line="Plan a Fearless series: what is locked, what to ban next." lead>
      <Peek pending={champs.isPending} data={total}>
        {(n) => (
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span className="text-kpi leading-none font-semibold">{n} open</span>
            <span className="xn">champions in game 1; each Fearless game locks the ones picked</span>
          </div>
        )}
      </Peek>
      {rows && rows.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {rows.map((r) => <ChampionIcon key={r.champion} name={r.champion} size={32} />)}
          <span className="text-label text-faint">
            their game 1 favourite {rows[0].champion}: <RateText rate={rows[0].team[0]} />
          </span>
        </div>
      )}
    </FeatureTile>
  )
}

function CounterTile() {
  const { team, window } = Route.useSearch()
  const q = useDraftHabits(team, { window })
  const picks = ok(q.data)?.first_picks.filter((c) => c.rate.n > 0).slice(0, 3)
  return (
    <FeatureTile to="/draft" name="Counter-plan" line="For each of their picks, the strongest lane answer still open to us, with lane games and meetings." lead>
      <Peek pending={q.isPending} data={picks && picks.length > 0 ? picks : undefined}>
        {(rows) => (
          <>
            <div className="text-label text-muted-foreground">Their likeliest first picks, each one gets an answer on the board</div>
            {rows.map((c) => (
              <div key={c.champion} className="flex items-center gap-2">
                <ChampionIcon name={c.champion} size={28} />
                <span className="min-w-0 flex-1 truncate">{c.champion}</span>
                <RateText rate={c.rate} compact />
              </div>
            ))}
          </>
        )}
      </Peek>
      <span className="mt-auto text-label font-medium text-brand-2">Open the board and enter their picks</span>
    </FeatureTile>
  )
}

function PlayersTile() {
  const { team, window } = Route.useSearch()
  const q = usePlayers(team, { window })
  return (
    <FeatureTile to="/players" name="Players" line="Who is on stage and what each plays.">
      <Peek pending={q.isPending} data={ok(q.data)}>
        {(p) => (
          <>
            <div className="text-kpi leading-none font-semibold">{p.kept !== null ? `${p.kept} of 5 kept` : `${p.players.length} players`}</div>
            <Note>{p.stale ? 'Confirm the lineup: a later event was played without them.' : `Latest lineup from ${p.event}.`}</Note>
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}

function ObjectivesTile() {
  const { team, window } = Route.useSearch()
  const q = useObjectives(team, { window })
  return (
    <FeatureTile to="/objectives" name="Objectives" line="Who takes the first turret, dragon, herald and grubs.">
      <Peek pending={q.isPending} data={ok(q.data)}>
        {(o) => (
          <>
            <div className="text-label text-muted-foreground">First turret taken</div>
            <RateText rate={o.first_turret.took} className="text-kpi" />
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}

function JungleTile() {
  const { team, window } = Route.useSearch()
  const q = useJungle(team, { window })
  return (
    <FeatureTile to="/jungle" name="Jungle" line="Which half of the map their jungler starts on.">
      <Peek pending={q.isPending} data={ok(q.data)}>
        {(j) => (
          <>
            <div className="text-label text-muted-foreground">Top-half starts</div>
            <RateText rate={j.team} className="text-kpi" />
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}

function EconomyTile() {
  const { team, window } = Route.useSearch()
  const q = useEconomy(team, { window })
  return (
    <FeatureTile to="/economy" name="Economy" line="Gold lead at 15:00 and whether they close it out.">
      <Peek pending={q.isPending} data={ok(q.data)}>
        {(e) => {
          const g = Math.round(e.gd15.shrunk)
          return (
            <>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-kpi leading-none font-semibold">{g > 0 ? '+' : g < 0 ? '−' : ''}{Math.abs(g)}</span>
                <span className="xn">gold at 15:00 · {e.gd15.games.x}/{e.gd15.games.n} games</span>
              </div>
            </>
          )
        }}
      </Peek>
    </FeatureTile>
  )
}

function MapTile() {
  const { team, window } = Route.useSearch()
  const q = useMaps(team, 'wards', { window })
  const m = ok(q.data)
  const cells = useMemo(() => (m ? cellsOf(m.team, m.games, 'all') : []), [m])
  const heat = useMemo(() => cells.map((c) => ({ u: c.u, v: c.v, w: c.perGame })), [cells])
  const max = Math.max(0.001, ...cells.map((c) => c.perGame))
  return (
    <FeatureTile to="/maps" name="Vision and fights" line="Where their control wards, kills and deaths happen.">
      <Peek pending={q.isPending} data={m}>
        {(d) => (
          <>
            <div className="relative aspect-square w-32 overflow-hidden rounded-md border border-border bg-card">
              <img src={MAP_IMAGE} alt="Summoner's Rift map" className="size-full opacity-60 saturate-50 [[data-theme=light]_&]:opacity-40" draggable={false} />
              <HeatLayer points={heat} max={max} radius={1.35 / d.team.grid} />
            </div>
            <span className="xn">wards in {d.games} games</span>
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}

function MatchupTile() {
  const { team, window, opponent } = Route.useSearch()
  const q = useMatchup(team, { opponent: opponent ?? '', window }, { query: { enabled: !!opponent } })
  const aimed = ok(q.data)?.bans_aimed[0]
  return (
    <FeatureTile to="/matchup" name="Head to head" line="Two teams side by side: bans aimed at them, head to head.">
      {!opponent ? (
        <Note>Pick the team you meet to compare the two.</Note>
      ) : (
        <Peek pending={q.isPending} data={aimed}>
          {(a) => (
            <div className="flex items-center gap-2">
              <ChampionIcon name={a.champion} size={28} banned />
              <span>Ban aimed at them: {a.champion}</span>
              <RateText rate={a.rate} compact />
            </div>
          )}
        </Peek>
      )}
    </FeatureTile>
  )
}

function BriefTile() {
  const { team, window } = Route.useSearch()
  const q = useDraftHabits(team, { window })
  return (
    <FeatureTile to="/report" name="Match report" line="One to three printable pages for the desk, light or dark." lead>
      <Peek pending={q.isPending} data={ok(q.data)}>
        {(h) => (
          <div className="grid gap-y-2">
            {[{ head: 'Banned first', list: h.first_bans, banned: true }, { head: 'Picked first', list: h.first_picks, banned: false }].map((col) => (
              <div key={col.head}>
                <div className="mb-1 text-label text-faint">{col.head}</div>
                {col.list.slice(0, 2).map((c) => (
                  <div key={c.champion} className="flex items-center gap-2 py-1">
                    <ChampionIcon name={c.champion} size={36} banned={col.banned} />
                    <span className="min-w-0 flex-1 truncate">{c.champion}</span>
                    <RateText rate={c.rate} compact />
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </Peek>
      <span className="text-label font-medium text-brand-2">Edit and print</span>
    </FeatureTile>
  )
}

function MethodTile() {
  const q = useReference({ query: { staleTime: Infinity } })
  const r = ok(q.data)
  const row = r?.evaluation.filter((e) => e.kind === 'ban_in_list' && e.scope === 'all' && !e.hit.hidden).sort((a, b) => b.season - a.season)[0]
  return (
    <FeatureTile to="/accuracy" name="Accuracy" line="How often the lists held in past games.">
      <Peek pending={q.isPending} data={row}>
        {(e) => (
          <>
            <div className="text-label text-muted-foreground">The real ban was in the five shown</div>
            <RateText rate={e.hit as Rate} className="text-kpi" />
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}
