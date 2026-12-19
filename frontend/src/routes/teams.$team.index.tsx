import { createFileRoute } from '@tanstack/react-router'
import { useMemo } from 'react'
import type { EvalRow, HabitsOut, ReferenceOut } from '@/api/generated'
import {
  useChampions,
  useDraftHabits,
  useEconomy,
  useMaps,
  useMatchup,
  useObjectives,
  usePlayers,
  useReference,
} from '@/api/generated'
import { ChampionIcon, MAP_IMAGE } from '@/components/shared/champion-icon'
import { DraftDetail } from '@/components/start/draft-detail'
import { FeatureTile, Peek, TileGrid } from '@/components/start/feature-tile'
import { Held, TargetBans } from '@/components/start/habits-extra'
import { HeatLayer } from '@/components/map/heat-layer'
import { LolFilters } from '@/components/legacy/lol-filters'
import { allSpots, cellsOf, heatRadius, heatWeight } from '@/components/map/map-explorer'
import { RateText } from '@/components/legacy/rate'
import { Card } from '@/components/legacy/section'
import {
  GapList,
  HeldStrip,
  type HeldItem,
  type Sure,
  SureCards,
  useGap,
} from '@/components/start/start-blocks'
import { PageHead, Status } from '@/components/legacy/page-head'
import { useChooseTeam } from '@/components/legacy/team-picker'
import { useLegacySearch, useTeamOptions } from '@/hooks/use-legacy-search'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'
import { confident, solid } from '@/lib/stats/rate'

export const Route = createFileRoute('/teams/$team/')({
  validateSearch: pageSearch(...PAGE_KEYS.start),
  component: Start,
})

const ok = <T extends { status: number; data: unknown }>(r?: T) =>
  r?.status === 200 ? (r.data as Extract<T, { status: 200 }>['data']) : undefined
const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="text-label text-muted-foreground">{children}</p>
)

/** Start opens on all games; the other pages keep their own default window. */
const useStart = () => {
  const s = useLegacySearch()
  return { ...s, window: s.window ?? 'all' }
}

const latest = (r?: ReferenceOut) => Math.max(0, ...(r?.evaluation ?? []).map((e) => e.season))

/** The latest season's test of one kind of list, when it beat the plain league list there. */
function tested(r: ReferenceOut | undefined, kind: EvalRow['kind'], phase: number) {
  const e = r?.evaluation.find(
    (x) => x.season === latest(r) && x.kind === kind && x.phase === phase && x.lists === 'all',
  )
  return e && e.league && solid(e.hit) && e.hit.x / e.hit.n > e.league.x / e.league.n
    ? e
    : undefined
}

const HeldLine = ({ e, what }: { e: EvalRow; what: string }) => (
  <>
    {what} {e.hit.x}/{e.hit.n} times in {e.season}. A plain list of the most common champions did it{' '}
    {e.league!.x}/{e.league!.n} times.
  </>
)

/** Up to three tested findings: their first pick, then the bans that take a champion away from you. Each also needs a confident number for this team (30%+ of 10+ games): a kind of list that held league-wide says little about a champion they pick one game in ten. */
function sureCards(h: HabitsOut, r: ReferenceOut | undefined): Sure[] {
  const out: Sure[] = []
  const icons = (list: string[], banned?: boolean) => (
    <span className="flex -space-x-2">
      {list.slice(0, 3).map((c) => (
        <ChampionIcon key={c} name={c} size={36} banned={banned} />
      ))}
    </span>
  )
  const first = h.first_picks[0]
  const firstTest = tested(r, 'pick_first', 1)
  if (firstTest && confident(first?.rate))
    out.push({
      key: 'first-pick',
      visual: icons([first.champion]),
      sentence: <>Expect {first.champion} as their first pick.</>,
      rate: first.rate,
      held: <HeldLine e={firstTest} what="Our first name was their real first pick" />,
      to: '/teams/$team/draft',
      more: 'Open the Draft board',
    })
  const ban = h.first_bans[0]
  const banTest = tested(r, 'ban_in_list', 1)
  if (banTest && confident(ban?.rate))
    out.push({
      key: 'first-ban',
      visual: icons([ban.champion], true),
      sentence: (
        <>
          They take {ban.champion} away in the first ban phase. Don't build your draft on{' '}
          {ban.champion}.
        </>
      ),
      rate: ban.rate,
      held: (
        <HeldLine e={banTest} what="A five-name ban list like this held the real first-phase ban" />
      ),
      to: '/teams/$team/draft',
      more: 'Open the Draft board',
    })
  return out.slice(0, 3)
}

const HELD: [EvalRow['kind'], number, string][] = [
  ['pick_in_list', 1, 'Real pick in our five, first phase'],
  ['pick_in_list', 2, 'Real pick in our five, second phase'],
  ['pick_first', 1, 'Real first pick named first'],
  ['ban_in_list', 1, 'Real ban in our five, first phase'],
  ['ban_in_list', 2, 'Real ban in our five, second phase'],
]

function Start() {
  const { team, window, side, game } = useStart()
  const habits = useDraftHabits(team, { window, side, game_number: game })
  const ref = useReference({ query: { staleTime: Infinity } })
  const h = ok(habits.data)
  const r = ok(ref.data)
  const cards = h ? sureCards(h, r) : []
  const held: HeldItem[] = HELD.flatMap(([kind, phase, label]) => {
    const e = tested(r, kind, phase)
    return e
      ? [
          {
            key: `${kind}${phase}`,
            label,
            ours: <RateText rate={e.hit} />,
            league: e.league && <RateText rate={e.league} compact />,
          },
        ]
      : []
  })
  const choose = useChooseTeam()
  const name = useTeamOptions().find((t) => t.slug === team)?.name ?? team
  return (
    <>
      <PageHead title={`Scouting ${name}`} answer={h?.scope}>
        {h && (
          <span className="text-label text-muted-foreground">
            Won <RateText rate={h.record.games} />
          </span>
        )}
        <button
          type="button"
          onClick={choose}
          className="rounded-md border border-border px-3 py-1.5 text-label font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
        >
          Change team
        </button>
      </PageHead>
      <LolFilters
        kinds={['window', 'opponent', 'side', 'game']}
        answer={h?.scope}
        defaultWindow="all"
        quick
      />
      {/* nothing below the one skeleton until the draft answer is in: blocks that load later then add below, never push the page down */}
      <Status pending={habits.isPending || ref.isPending} res={habits.data} />
      {!habits.isPending && !ref.isPending && (
        <GapList>
          <SureCards cards={cards} />
          <NoCards empty={!!h && !ref.isPending && cards.length === 0} />
          {h && (
            <section aria-label="Their draft" className="mt-8">
              <Card
                attn="repeat"
                title="Which bans and picks repeat?"
                sub="Their first-phase bans and their first pick, out of all their games"
              >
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
                            <span className="min-w-0 flex-1 truncate">{c.champion}</span>
                            <Held c={c} />
                            <RateText rate={c.rate} compact />
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </Card>
              <TargetBans h={h} />
              {/* a rule, not a box: the cards inside keep the one box level */}
              <details className="group mt-6 border-t border-border pt-4">
                <summary className="cursor-pointer text-section font-semibold">
                  More on their draft: record, how they open, champion pool
                </summary>
                <DraftDetail h={h} />
              </details>
            </section>
          )}
          <h2 className="mt-8 text-section font-semibold">Tools</h2>
          <TileGrid>
            <DraftTile />
            <CounterTile />
            <BriefTile />
            <PlayersTile />
            <ObjectivesTile />
            <JungleTile />
            <EconomyTile />
            <MapTile />
            <MatchupTile />
          </TileGrid>
          <HeldStrip
            items={held}
            note={`Every team's real drafts in ${latest(r)}, checked against our lists and against a plain list of the most common champions.`}
          />
        </GapList>
      )}
    </>
  )
}

/** No tested finding is strong enough: that goes to the end, with the way to widen the window. */
function NoCards({ empty }: { empty: boolean }) {
  const { window } = Route.useSearch()
  const navigate = Route.useNavigate()
  useGap(
    'sure',
    empty
      ? {
          title: "What we're sure of",
          reason: 'No pick or ban of theirs reaches 30% of 10 or more games here.',
          fix:
            window && window !== 'all'
              ? {
                  label: 'Try all games',
                  run: () => navigate({ search: (s) => ({ ...s, window: undefined }) }),
                }
              : undefined,
        }
      : undefined,
  )
  return null
}

function DraftTile() {
  const champs = useChampions({ query: { staleTime: Infinity } })
  const total = ok(champs.data)?.length
  return (
    <FeatureTile
      to="/teams/$team/draft"
      name="Draft board"
      line="Plan a Fearless series: what is locked, what to ban next."
      lead
      empty={!champs.isPending && total === undefined}
    >
      <Peek pending={champs.isPending} data={total}>
        {(n) => (
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span className="text-kpi leading-none font-semibold">{n} open</span>
            <span className="xn">
              champions in game 1; each Fearless game locks the ones picked
            </span>
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

function CounterTile() {
  const { team, window } = useStart()
  const q = useDraftHabits(team, { window })
  const pick = ok(q.data)?.first_picks.find((c) => c.rate.n > 0)
  return (
    <FeatureTile
      to="/teams/$team/draft"
      name="Counter-plan"
      line="For each of their picks, the strongest lane answer still open to us."
      lead
      empty={!q.isPending && !pick}
    >
      <Peek pending={q.isPending} data={pick}>
        {(c) => (
          <div className="flex items-center gap-2">
            <ChampionIcon name={c.champion} size={28} />
            <span className="min-w-0 flex-1">Likeliest first pick: {c.champion}</span>
            <RateText rate={c.rate} compact />
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

function BriefTile() {
  const { team, window } = useStart()
  const q = useDraftHabits(team, { window })
  const ban = ok(q.data)?.first_bans.find((c) => c.rate.n > 0)
  return (
    <FeatureTile
      to="/teams/$team/report"
      name="Match report"
      line="One to three printable pages for the desk, light or dark."
      lead
      empty={!q.isPending && !ban}
    >
      <Peek pending={q.isPending} data={ban}>
        {(c) => (
          <div className="flex items-center gap-2">
            <ChampionIcon name={c.champion} size={28} banned />
            <span className="min-w-0 flex-1">First ban: {c.champion}</span>
            <RateText rate={c.rate} compact />
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

function PlayersTile() {
  const { team, window } = useStart()
  const q = usePlayers(team, { window })
  const p = ok(q.data)
  return (
    <FeatureTile
      to="/teams/$team/players"
      name="Players"
      line="Who is on stage and what each plays."
      empty={!q.isPending && !p}
    >
      <Peek pending={q.isPending} data={p}>
        {(p) => (
          <>
            <div className="text-kpi leading-none font-semibold">
              {p.kept !== null ? `${p.kept} of 5 players stayed` : `${p.players.length} players`}
            </div>
            <Note>
              {p.stale
                ? `Check the lineup: they have not played since ${p.event}.`
                : `Lineup from ${p.event}.`}
            </Note>
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}

function ObjectivesTile() {
  const { team, window } = useStart()
  const q = useObjectives(team, { window })
  const o = ok(q.data)
  return (
    <FeatureTile
      to="/teams/$team/objectives"
      name="Objectives"
      line="Who takes the first turret, dragon, herald and grubs."
      empty={!q.isPending && !o}
    >
      <Peek pending={q.isPending} data={o}>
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
  const { team, window } = useStart()
  const q = useObjectives(team, { window })
  const j = ok(q.data)?.jungle ?? undefined
  return (
    <FeatureTile
      to="/teams/$team/jungle"
      name="Jungle"
      line="Which half of the map their jungler starts on."
      empty={!q.isPending && !j}
    >
      <Peek pending={q.isPending} data={j}>
        {(j) => (
          <>
            <div className="text-label text-muted-foreground">
              Top-half starts, season {j.split.match(/\d{4}$/)?.[0]}
            </div>
            <RateText rate={j.team} className="text-kpi" />
          </>
        )}
      </Peek>
    </FeatureTile>
  )
}

function EconomyTile() {
  const { team, window } = useStart()
  const q = useEconomy(team, { window })
  const e = ok(q.data)?.gd15 ?? undefined
  return (
    <FeatureTile
      to="/teams/$team/economy"
      name="Economy"
      line="Gold lead at 15:00 and whether they close it out."
      empty={!q.isPending && !e}
    >
      <Peek pending={q.isPending} data={e}>
        {(e) => {
          const g = Math.round(e.shrunk)
          return (
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-kpi leading-none font-semibold">
                {g > 0 ? '+' : g < 0 ? '−' : ''}
                {Math.abs(g)}
              </span>
              <span className="xn">
                gold at 15:00, {e.games.x}/{e.games.n} games
              </span>
            </div>
          )
        }}
      </Peek>
    </FeatureTile>
  )
}

function MapTile() {
  const { team, window } = useStart()
  const q = useMaps(team, 'wards', { window })
  const m = ok(q.data)
  const cells = useMemo(() => (m ? cellsOf(m.team, m.games, 'all') : []), [m])
  const heat = useMemo(() => {
    const max = Math.max(0.001, ...cells.map((c) => c.perGame))
    return cells.map((c) => ({ u: c.u, v: c.v, w: heatWeight(c.perGame, max) }))
  }, [cells])
  return (
    <FeatureTile
      to="/teams/$team/maps"
      name="Vision and fights"
      line="Where their control wards, kills and deaths happen."
      empty={!q.isPending && !m}
    >
      <Peek pending={q.isPending} data={m}>
        {(d) => (
          <div className="flex items-center gap-3">
            <div className="relative aspect-square w-20 shrink-0 overflow-hidden rounded-md border border-border bg-card">
              <img
                src={MAP_IMAGE}
                alt="Summoner's Rift map"
                className="size-full opacity-60 saturate-50 [[data-theme=light]_&]:opacity-40"
                draggable={false}
              />
              <HeatLayer points={heat} max={1} radius={heatRadius(d.team.grid)} />
            </div>
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-kpi leading-none font-semibold">{allSpots(d)}</span>
              <span className="xn">control wards in {d.games} games</span>
            </span>
          </div>
        )}
      </Peek>
    </FeatureTile>
  )
}

function MatchupTile() {
  const { team, window, opponent } = useStart()
  const q = useMatchup(
    team,
    { opponent: opponent ?? '', window },
    { query: { enabled: !!opponent } },
  )
  const m = ok(q.data)
  const habits = useDraftHabits(team, { window: m?.scope.window }, { query: { enabled: !!m } })
  const aimed = ok(habits.data)
    ?.champions.filter((c) => c.banned_against.x > 0)
    .sort((a, b) => b.banned_against.x - a.banned_against.x)[0]
  return (
    <FeatureTile
      to="/teams/$team/matchup"
      name="Head to head"
      line="Their team and yours side by side: bans aimed at each other, past meetings."
    >
      {!opponent ? (
        <Note>Pick your team to see the two side by side.</Note>
      ) : (
        <Peek pending={q.isPending || (!!m && habits.isPending)} data={aimed}>
          {(a) => (
            <div className="flex items-center gap-2">
              <ChampionIcon name={a.champion} size={28} banned />
              <span>Ban aimed at them: {a.champion}</span>
              <RateText rate={a.banned_against} compact />
            </div>
          )}
        </Peek>
      )}
    </FeatureTile>
  )
}
