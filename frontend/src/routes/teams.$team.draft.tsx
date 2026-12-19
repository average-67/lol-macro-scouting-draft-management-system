import { createFileRoute } from '@tanstack/react-router'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import type { ActionIn, Board, BoardIn, Ledger, Option, Role } from '@/api/generated'
import { useBoard, useChampions, useDraftHabits, useFearless, useTeams } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { RateText } from '@/components/legacy/rate'
import { Card, Panel, Section } from '@/components/legacy/section'
import { fearlessSentence, FearlessStrip } from '@/components/draft/draft-calls'
import {
  ChampionPicker,
  FearlessPool,
  type Game,
  PhaseTimeline,
  type PoolEffect,
  Recommendations,
  type Roles,
  SideColumn,
  TEXT,
  TOP,
  sideOf,
} from '@/components/draft/draft-board'
import { NeedOpponent, rememberMyTeam, TeamField, useMyTeam } from '@/components/legacy/team-picker'
import { Segmented } from '@/components/legacy/viz'
import { WhyText } from '@/components/shared/why-text'
import { cn } from '@/lib/utils'
import { useLegacyNavigate, useLegacySearch } from '@/hooks/use-legacy-search'
import { pageSearch, PAGE_KEYS } from '@/lib/nav/page-search'

export const Route = createFileRoute('/teams/$team/draft')({
  validateSearch: pageSearch(...PAGE_KEYS.draft),
  component: DraftHelper,
})

type BestOf = 1 | 3 | 5

const ERRORS: Record<string, string> = {
  invalid_draft_action: 'That step does not fit the draft order.',
  picked_earlier: 'Already picked in an earlier game: locked by Fearless.',
  banned_this_game: 'Already banned in this game.',
  wrong_turn: "It is not that team's turn.",
  too_many_actions: 'A draft has 20 steps.',
  invalid_winner: 'The winner must be one of the two teams.',
  series_over: 'The series is over.',
  game_incomplete: 'Finish the 20 steps of the game first.',
  champion_not_found: 'Unknown champion name.',
}
const ROLES: Record<Role, string> = {
  top: 'Top',
  jungle: 'Jungle',
  mid: 'Mid',
  bot: 'Bot',
  support: 'Support',
}

function DraftHelper() {
  const search = useLegacySearch()
  const teams = useTeams()
  const champions = useChampions({ query: { staleTime: Infinity } })
  const total = champions.data?.status === 200 ? champions.data.data.length : 0
  const list = teams.data?.status === 200 ? teams.data.data : []
  const name = (slug: string) => list.find((t) => t.slug === slug)?.name ?? slug

  const go = useLegacyNavigate()
  const mine = useMyTeam()
  // the scouted team is always "Them"; "Us" is the coach's team (the URL's opponent, else the one remembered), never the scouted team
  const { team: them } = search
  const own = search.opponent ?? mine
  const us = own && own !== them && list.some((t) => t.slug === own) ? own : undefined
  if (!us)
    return (
      <>
        <h1 className="text-page font-semibold tracking-[-0.02em]">Draft board</h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-label text-muted-foreground">
          <TeamField
            label="Us"
            value=""
            exclude={them}
            onPick={(v) => (rememberMyTeam(v), go({ ...search, opponent: v }))}
          />
          <TeamField
            label="Them"
            value={them}
            onPick={(v) => go({ ...search, team: v, window: undefined })}
          />
        </div>
        {!teams.isPending && (
          <NeedOpponent
            what={`Pick your team as Us to plan the series against ${name(them)}: what is locked, and what to ban and pick next.`}
          />
        )}
      </>
    )
  return <DraftSeries us={us} them={them} name={name} total={total} />
}

function DraftSeries({
  us,
  them,
  name,
  total,
}: {
  us: string
  them: string
  name: (slug: string) => string
  total: number
}) {
  const search = useLegacySearch()
  const go = useLegacyNavigate()
  const [bestOf, setBestOf] = useState<BestOf>(3)
  const [games, setGames] = useState<Game[]>([
    { blue: us, red: them, first_pick: us, actions: [], winner: null },
  ])
  const [view, setView] = useState<number | null>(null)
  const [roles, setRoles] = useState<Roles>({})
  // a new team on either side starts a new series
  useEffect(() => reset(us, them), [us, them]) // eslint-disable-line react-hooks/exhaustive-deps
  const current = games[games.length - 1]
  const vi = Math.min(view ?? games.length - 1, games.length - 1)
  const live = vi === games.length - 1
  const started = games.length > 1 || current.actions.length > 0

  const body: BoardIn = useMemo(
    () => ({ teams: [us, them], best_of: bestOf, game1_holder: games[0].first_pick, games }),
    [us, them, bestOf, games],
  )
  const board = useBoard()
  const ledger = useFearless()
  const key = JSON.stringify(body)
  useEffect(() => {
    board.mutate({ data: body })
    ledger.mutate({ data: body })
    // the mutations are stable enough for a request per change of the series
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const b = board.data?.status === 200 ? board.data.data : undefined
  const l = ledger.data?.status === 200 ? ledger.data.data : undefined
  const err = board.data && board.data.status !== 200 ? board.data.data.code : undefined

  const setCurrent = (patch: Partial<Game>) =>
    setGames((g) => [...g.slice(0, -1), { ...g[g.length - 1], ...patch }])
  const reset = (nextUs = us, nextThem = them) => {
    setGames([{ blue: nextUs, red: nextThem, first_pick: nextUs, actions: [], winner: null }])
    setView(null)
    setRoles({})
  }
  const add = (action: ActionIn, role?: Role | null) => {
    if (role && action.champion)
      setRoles((r) => ({ ...r, [`${games.length}|${action.champion}`]: role }))
    setCurrent({ actions: [...current.actions, action] })
  }
  const undo = () => {
    if (current.actions.length > 0) setCurrent({ actions: current.actions.slice(0, -1) })
    else if (games.length > 1)
      setGames((g) => [...g.slice(0, -2), { ...g[g.length - 2], winner: null }])
    setView(null)
  }
  const other = (slug: string) => (slug === us ? them : us)
  const wins = b?.state.wins ?? {}
  // Typed picks carry no role; the lanes the board already matched (both laners picked) tell it.
  const shownRoles: Roles = { ...roles }
  b?.lanes?.forEach((ln) =>
    Object.values(ln.champions).forEach((c) => (shownRoles[`${games.length}|${c}`] ??= ln.role)),
  )

  const next = b?.state.next
  const team = b?.state.next_team
  const finished = current.actions.length === 20
  const gone = new Map<string, string>()
  if (b) {
    b.state.locked.forEach((c) => gone.set(c, 'Locked by Fearless'))
    Object.values(b.state.picked_now)
      .flat()
      .forEach((c) => gone.set(c, 'Picked this game'))
    b.state.banned_now.forEach((c) => gone.set(c, 'Banned this game'))
  }
  const picksNow = current.actions.filter((a) => a.kind === 'pick' && a.champion).length
  const laterGames = bestOf - games.length
  const openNow = total - (b?.state.locked.length ?? 0) - picksNow
  const effect: PoolEffect =
    laterGames > 0 && total ? { open: openNow, after: openNow - 1, later: laterGames } : null
  const enter = (champion: string, role?: Role | null) =>
    next &&
    team &&
    add(
      { kind: next.kind, team, champion },
      role ?? b?.options?.options.find((x) => x.champion === champion)?.role,
    )
  const turnSide = next && team ? sideOf(current, team) : 'blue'
  const loser = current.winner ? other(current.winner) : undefined

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-page font-semibold tracking-[-0.02em]">Draft board</h1>
        <div className="flex gap-2 text-label">
          <button
            type="button"
            className="rounded-md border border-input px-2.5 py-1 row-live disabled:opacity-40"
            disabled={!started}
            onClick={undo}
          >
            Undo
          </button>
          <button
            type="button"
            className="rounded-md border border-input px-2.5 py-1 row-live"
            onClick={() => reset()}
          >
            Start over
          </button>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-label text-muted-foreground">
        <TeamField
          label="Us"
          value={us}
          exclude={them}
          disabled={started}
          reason="draft-lock"
          onPick={(v) => (rememberMyTeam(v), go({ ...search, opponent: v }))}
        />
        <TeamField
          label="Them"
          value={them}
          exclude={us}
          disabled={started}
          reason="draft-lock"
          onPick={(v) => go({ ...search, team: v, window: undefined })}
        />
        <Pair label="Series">
          <Segmented
            label="Series"
            value={String(bestOf)}
            disabled={games.length > 1}
            describedBy="draft-lock"
            onChange={(v) => setBestOf(Number(v) as BestOf)}
            options={[1, 3, 5].map((n) => ({ value: String(n), label: `Best of ${n}` }))}
          />
        </Pair>
        <Pair label="Blue side">
          <Segmented
            label="Blue side"
            value={current.blue}
            disabled={current.actions.length > 0}
            describedBy="draft-lock"
            onChange={(v) => setCurrent({ blue: v, red: other(v) })}
            options={[us, them].map((s) => ({ value: s, label: name(s) }))}
          />
        </Pair>
        <Pair label="Picks first">
          <Segmented
            label="Picks first"
            value={current.first_pick}
            disabled={current.actions.length > 0}
            describedBy="draft-lock"
            onChange={(v) => setCurrent({ first_pick: v })}
            options={[us, them].map((s) => ({ value: s, label: name(s) }))}
          />
        </Pair>
      </div>
      {started && (
        <p id="draft-lock" className="mt-1.5 text-label text-faint">
          {games.length > 1 ? 'Us, Them and Series are locked' : 'Us and Them are locked'}: the
          draft has started.
          {current.actions.length > 0 &&
            ' Blue side and Picks first are locked for this game.'}{' '}
          Start over to change.
        </p>
      )}

      <div className="mt-3">
        <FearlessPool
          games={games}
          bestOf={bestOf}
          view={vi}
          onView={(i) => setView(i === games.length - 1 ? null : i)}
          name={name}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)_minmax(0,1fr)]">
        <div data-attn="draft-board" className="contents">
          <SideColumn
            game={games[vi]}
            side="blue"
            name={name}
            us={us}
            next={live ? current.actions.length + 1 : 21}
            board={b}
            roles={shownRoles}
            gameNo={vi + 1}
          />
          <SideColumn
            game={games[vi]}
            side="red"
            name={name}
            us={us}
            next={live ? current.actions.length + 1 : 21}
            board={b}
            roles={shownRoles}
            gameNo={vi + 1}
          />
        </div>
        <div
          className="order-first col-span-2 min-w-0 space-y-3 lg:order-none lg:col-span-1 lg:row-start-1 lg:col-start-2"
          data-attn="recommendations"
        >
          <PhaseTimeline game={games[vi]} next={live ? current.actions.length + 1 : 21} />
          {!live ? (
            <div className="rounded-lg border border-border p-3">
              <p className="font-semibold">
                Game {vi + 1} is finished
                {games[vi].winner ? `: ${name(games[vi].winner as string)} won` : ''}
              </p>
              <p className="mt-0.5 text-label text-muted-foreground">
                You are looking at a finished draft. Its picks are locked for the games after it.
              </p>
              <button
                type="button"
                className="mt-2 rounded-md bg-primary px-3 py-1.5 text-primary-foreground"
                onClick={() => setView(null)}
              >
                Back to game {games.length}
              </button>
            </div>
          ) : finished ? (
            <div className="rounded-lg border border-border p-3">
              <p className="text-section font-semibold">Game {games.length} is drafted. Who won?</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {[us, them].map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={current.winner === s}
                    className={cn(
                      'rounded-md border border-input px-3 py-1.5 row-live',
                      current.winner === s && 'bg-primary text-primary-foreground hover:bg-primary',
                    )}
                    onClick={() => setCurrent({ winner: s })}
                  >
                    {name(s)} won
                  </button>
                ))}
              </div>
              {current.winner && b?.state.over && (
                <p className="mt-3 font-semibold">
                  Series over: {name(current.winner)} {wins[current.winner] ?? 0} to{' '}
                  {wins[other(current.winner)] ?? 0}.
                </p>
              )}
              {current.winner && b && !b.state.over && (
                <div className="mt-3">
                  <p className="text-label text-muted-foreground">
                    Sides swap: {name(current.red)} on blue, {name(current.blue)} on red.{' '}
                    {name(loser as string)} lost, so it picks first.{' '}
                    {b.state.locked.length + picksNow} champions are locked.
                  </p>
                  <button
                    type="button"
                    className="mt-2 rounded-md bg-primary px-3 py-1.5 text-primary-foreground"
                    onClick={() => {
                      setGames((g) => [
                        ...g,
                        {
                          blue: current.red,
                          red: current.blue,
                          first_pick: loser as string,
                          actions: [],
                          winner: null,
                        },
                      ])
                      setView(null)
                    }}
                  >
                    Start game {games.length + 1}
                  </button>
                </div>
              )}
            </div>
          ) : b && next && team ? (
            <>
              <div
                data-border="full"
                className={cn(
                  'rounded-lg border border-t-2 border-border bg-card shadow-1 p-3',
                  TOP[turnSide],
                )}
              >
                <div className="text-caption text-faint">
                  Step {next.seq} of 20, phase {next.phase}
                </div>
                <div className={cn('text-lg leading-6 font-semibold', TEXT[turnSide])}>
                  {name(team)} {next.kind === 'ban' ? 'bans' : 'picks'} next
                </div>
                <div className="text-label text-muted-foreground">
                  {team === us
                    ? 'Our options, best first, ranked by counted rates.'
                    : 'A forecast of what they will do, from their counted habits.'}
                </div>
              </div>
              <div className="flex gap-2">
                <div className="min-w-0 flex-1">
                  <ChampionPicker gone={gone} kind={next.kind} onChoose={(c) => enter(c)} />
                </div>
                {next.kind === 'ban' && (
                  <button
                    type="button"
                    className="shrink-0 rounded-md border border-input px-3 row-live"
                    onClick={() => add({ kind: 'ban', team, champion: null })}
                  >
                    Missed ban
                  </button>
                )}
              </div>
              <Recommendations b={b} us={us} onPick={enter} effect={effect} />
            </>
          ) : (
            <p className="text-muted-foreground">Loading</p>
          )}
          {err && <p className="text-negative">{ERRORS[err] ?? 'Could not read the draft.'}</p>}
        </div>
      </div>

      {b && (
        <Section title="Series">
          <Series b={b} name={name} />
        </Section>
      )}

      {b && live && !finished && <Next b={b} us={us} onAdd={add} />}

      {l && <Plan l={l} us={us} name={name} />}
      {l && <LedgerView l={l} name={name} />}
      <FearlessHistory team={them} name={name(them)} window={search.window} />
    </>
  )
}

/** How the scouted team's draft moved from game 1 to 5 of past Fearless series: history beside the live board. */
function FearlessHistory({ team, name, window }: { team: string; name: string; window?: string }) {
  const q = useDraftHabits(team, { window })
  const rows = q.data?.status === 200 ? (q.data.data.fearless?.champions ?? []) : []
  if (rows.length === 0) return null
  return (
    <Section
      title="How does their draft shift in Fearless game 1 to 5?"
      sub={`${name}'s past series: picked or banned in that game of a series, out of their games where it was still open`}
    >
      <Panel>
        <p className="mb-3 text-muted-foreground">{fearlessSentence(rows)}</p>
        <FearlessStrip rows={rows.slice(0, 5)} />
      </Panel>
    </Section>
  )
}

function Pair({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      {label}
      {children}
    </div>
  )
}

/** Who acts next and the lists for that step; click a champion to enter it. */
function Next({
  b,
  us,
  onAdd,
}: {
  b: Board
  us: string
  onAdd: (a: ActionIn, role?: Role | null) => void
}) {
  const { next, next_team: team } = b.state
  if (!next || !team || !b.options) return null
  const o = b.options
  const ours = team === us
  const groups: { title: string; items: Option[] }[] =
    o.kind === 'pick'
      ? (o.role_order ?? []).map((r) => ({
          title: ROLES[r],
          items: o.options.filter((x) => x.role === r),
        }))
      : [{ title: 'Bans', items: o.options }]
  const add = (champion: string | null, role?: Role | null) =>
    onAdd({ kind: next.kind, team, champion }, role)
  return (
    <Section
      title={`All options for step ${next.seq}`}
      sub={
        ours
          ? 'Our options, best first: each score adds up counted rates.'
          : 'A forecast of what they will do, from their counted habits.'
      }
    >
      <div className={cn('grid gap-x-8', o.kind === 'pick' ? 'grid-cols-1' : 'grid-cols-1')}>
        {groups.map((g) => (
          <div key={g.title} className="mb-4">
            {o.kind === 'pick' && (
              <h3 className="mb-1 text-label text-muted-foreground">{g.title}</h3>
            )}
            <ul className="border-t border-border">
              {g.items.map((x) => (
                <li
                  key={`${x.champion}${x.role}`}
                  className="flex items-start gap-2 border-b border-border row-live"
                >
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-start gap-3 py-2 text-left"
                    onClick={() => add(x.champion, x.role)}
                  >
                    <ChampionIcon name={x.champion} size={32} />
                    <span className="w-40 shrink-0">
                      <span className="block font-medium">{x.champion}</span>
                      <span className="block text-label text-faint">
                        {[
                          o.kind === 'ban' && x.role ? `Wanted by their ${x.role}` : '',
                          (x.flex?.length ?? 0) > 0 ? `Also ${x.flex?.join(', ')}` : '',
                          x.sure ? (x.sure === 'sure' ? 'Clear first choice' : 'List is open') : '',
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </span>
                    </span>
                    <ul className="min-w-0 flex-1 text-label text-muted-foreground">
                      {x.why.map((w, i) => (
                        <li key={i}>
                          <WhyText w={w} />
                        </li>
                      ))}
                    </ul>
                  </button>
                  {o.kind === 'pick' && (
                    <span className="py-2">
                      <LaneLeaders champion={x.champion} role={x.role} />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  )
}

function Series({ b, name }: { b: Board; name: (s: string) => string }) {
  const { state: s } = b
  const slugs = Object.keys(b.lineups)
  return (
    <Card
      title="What is locked in the series?"
      sub="Fearless: champions picked in a finished game are gone for both teams for the rest of the series"
    >
      <p className="mb-3 text-muted-foreground">
        {slugs.map((t) => `${name(t)} ${s.wins[t] ?? 0}`).join(' – ')}
      </p>
      <p className="mb-1 text-label text-muted-foreground">Locked</p>
      <div className="mb-4 flex flex-wrap gap-1">
        {s.locked.length === 0 && <span className="text-label text-faint">None yet</span>}
        {s.locked.map((c) => (
          <ChampionIcon key={c} name={c} size={32} quiet />
        ))}
      </div>
      {(b.lanes?.length ?? 0) > 0 && (
        <>
          <p className="mb-1 text-label text-muted-foreground">
            Lanes picked so far: expected gold at 15:00 for the first team in the series
          </p>
          <table className="mb-4 w-full border-collapse">
            <tbody>
              {b.lanes?.map((ln) => (
                <tr key={ln.role} className="h-9 border-b border-border">
                  <td className="w-24">{ROLES[ln.role]}</td>
                  <td>{Object.values(ln.champions).join(' against ')}</td>
                  <td className="text-right font-medium text-gold">
                    {ln.edge_gold > 0 ? '+' : ''}
                    {ln.edge_gold}
                  </td>
                  <td className="text-right">
                    <RateText rate={ln.met} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <div className="grid grid-cols-2 gap-8">
        {slugs.map((t) => (
          <div key={t}>
            <p className="mb-1 text-label text-muted-foreground">{name(t)} lineup</p>
            <table className="w-full border-collapse">
              <tbody>
                {(Object.entries(b.lineups[t]) as [Role, string][]).map(([role, player]) => (
                  <tr key={role} className="h-9 border-b border-border">
                    <td className="w-24 text-muted-foreground">{ROLES[role]}</td>
                    <td>{player}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </Card>
  )
}

/** The counter-plan in words: for each of their picks, the best lane answer still open to us, with its evidence. */
function Plan({ l, us, name }: { l: Ledger; us: string; name: (s: string) => string }) {
  const rows = l.answers_left.filter((a) => a.team !== us && a.open.length > 0)
  if (rows.length === 0) return null
  return (
    <Section
      title="Counter-plan"
      sub="Their picks so far, and the strongest lane answer we can still pick. Ranked by lane gold at 15:00."
    >
      <ul className="space-y-2">
        {rows.map((a) => {
          const o = a.open[0]
          return (
            <li key={a.champion} className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <ChampionIcon name={a.champion} size={20} />
              <span>
                Answer {name(a.team)}'s <strong className="font-semibold">{a.champion}</strong>
                {a.role && ` (${ROLES[a.role]})`} with
              </span>
              <ChampionIcon name={o.champion} size={20} />
              <strong className="font-semibold">{o.champion}</strong>
              <span className="text-muted-foreground">
                : expected to lead the lane by <span className="text-gold">{o.edge_gold}</span> gold
                at 15:00
                {a.open.length > 1 &&
                  `; next ${a.open
                    .slice(1, 3)
                    .map((x) => x.champion)
                    .join(', ')}`}
                .
              </span>
              <span className="xn">
                {o.lane_games} games in the role
                {o.met.n > 0
                  ? `, ${a.champion} behind in ${o.met.x}/${o.met.n} meetings`
                  : ', never met'}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-label text-faint">
        There is no live win chance here: on the Accuracy page, calling winners from the draft did
        no better than the season record alone.
      </p>
    </Section>
  )
}

function LedgerView({ l, name }: { l: Ledger; name: (s: string) => string }) {
  const slugs = Object.keys(l.comfort_left)
  return (
    <>
      <Section
        title="Lane answers still open"
        sub="For each pick in this game: champions expected to lead its lane by 250+ gold at 15:00"
      >
        {l.answers_left.length === 0 ? (
          <p className="text-muted-foreground">No pick in this game yet.</p>
        ) : (
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">Pick</th>
                <th className="py-1.5 font-medium">Open answers</th>
                <th className="py-1.5 font-medium">Gone</th>
              </tr>
            </thead>
            <tbody>
              {l.answers_left.map((a) => (
                <tr key={a.champion} className="border-b border-border align-top">
                  <td className="py-2">
                    <span className="flex items-center gap-2.5">
                      <ChampionIcon name={a.champion} />
                      <span>
                        {a.champion}
                        <span className="block text-label text-faint">
                          {name(a.team)}
                          {a.role && `, ${a.role}`}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td className="py-2">
                    <ul className="flex flex-wrap gap-x-4 gap-y-1">
                      {a.open.map((o) => (
                        <li
                          key={o.champion}
                          className="flex items-center gap-1.5"
                          title={`${o.lane_games} games in the role`}
                        >
                          <ChampionIcon name={o.champion} size={20} />
                          {o.champion} <span className="text-gold">+{o.edge_gold}</span>
                          <span className="xn">
                            {o.met.n > 0 ? `${o.met.x}/${o.met.n} meetings` : 'never met'}
                          </span>
                        </li>
                      ))}
                      {a.open.length === 0 && <li className="text-faint">none open</li>}
                    </ul>
                  </td>
                  <td className="py-2 text-muted-foreground">{a.gone.join(', ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section
        title="Comfort picks left"
        sub="Each player's pool champions (recent games, weighted) that are still open in the series"
      >
        <div className="grid grid-cols-2 gap-8">
          {slugs.map((t) => (
            <div key={t}>
              <p className="mb-1 text-label text-muted-foreground">
                {name(t)}
                {l.coverage[t] && (
                  <span className="ml-2 xn">
                    {l.coverage[t].filled}/{l.coverage[t].total} slots covered
                  </span>
                )}
              </p>
              <table className="w-full border-collapse">
                <tbody>
                  {l.comfort_left[t].map((p) => (
                    <tr key={p.player} className="h-9 border-b border-border">
                      <td className="w-24 font-medium">{p.player}</td>
                      <td className={cn('w-16', p.left <= 1 && 'text-negative')}>{p.left} left</td>
                      <td className="text-label text-muted-foreground">{p.champions.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </Section>

      {(l.streak_ended.length > 0 || l.new_on_stage.length > 0) && (
        <Section title="Ban streaks and new picks">
          {l.streak_ended.map((s) => (
            <p key={s.champion} className="border-b border-border py-2 text-muted-foreground">
              {name(s.team)} banned {s.champion} in each of the last two games and left it open now.
            </p>
          ))}
          {l.new_on_stage.map((n) => (
            <p
              key={`${n.game_number}${n.team}`}
              className="border-b border-border py-2 text-muted-foreground"
            >
              Game {n.game_number}, {name(n.team)}: {n.new.length} of {n.picks} picks new on stage
              {n.new.length > 0 && ` (${n.new.join(', ')})`}.
            </p>
          ))}
        </Section>
      )}
    </>
  )
}
