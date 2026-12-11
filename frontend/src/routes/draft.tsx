import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import type { ActionIn, Board, BoardIn, GameIn, Ledger, Option, Role } from '@/api/generated'
import { useBoard, useChampions, useLedger, useTeams } from '@/api/generated'
import { ChampionIcon, SplashImage } from '@/components/scout/champion-icon'
import { LaneLeaders } from '@/components/scout/lane-leaders'
import { RateText } from '@/components/scout/rate'
import { Card, Grid2, Section } from '@/components/scout/section'
import { KpiStat, KpiStrip, VerdictBand } from '@/components/scout/viz'
import { WhyText } from '@/components/scout/why-text'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/draft')({ component: DraftHelper })

type BestOf = 1 | 3 | 5
type Game = GameIn & { actions: ActionIn[] }

const ERRORS: Record<string, string> = {
  invalid_draft_action: 'That step does not fit the draft order.',
  picked_earlier: 'Already picked in an earlier game: locked by Fearless.',
  banned_this_game: 'Already banned in this game.',
  wrong_turn: 'It is not that team\'s turn.',
  too_many_actions: 'A draft has 20 steps.',
  invalid_winner: 'The winner must be one of the two teams.',
  series_over: 'The series is over.',
  game_incomplete: 'Finish the 20 steps of the game first.',
  champion_not_found: 'Unknown champion name.',
}
const ROLES: Record<Role, string> = { top: 'Top', jungle: 'Jungle', mid: 'Mid', bot: 'Bot', support: 'Support' }

function DraftHelper() {
  const search = Route.useSearch()
  const teams = useTeams()
  const list = teams.data?.status === 200 ? teams.data.data : []
  const name = (slug: string) => list.find((t) => t.slug === slug)?.name ?? slug

  const [us, setUs] = useState(search.opponent ?? 'cloud9-kia')
  const [them, setThem] = useState(search.team === (search.opponent ?? 'cloud9-kia') ? 'team-liquid-alienware' : search.team)
  const [bestOf, setBestOf] = useState<BestOf>(3)
  const [games, setGames] = useState<Game[]>([{ blue: us, red: them, first_pick: us, actions: [], winner: null }])
  const current = games[games.length - 1]
  const started = games.length > 1 || current.actions.length > 0

  const body: BoardIn = useMemo(() => ({ teams: [us, them], best_of: bestOf, game1_holder: games[0].first_pick, games }), [us, them, bestOf, games])
  const board = useBoard()
  const ledger = useLedger()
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

  const setCurrent = (patch: Partial<Game>) => setGames((g) => [...g.slice(0, -1), { ...g[g.length - 1], ...patch }])
  const reset = (nextUs = us, nextThem = them) => setGames([{ blue: nextUs, red: nextThem, first_pick: nextUs, actions: [], winner: null }])
  const add = (action: ActionIn) => setCurrent({ actions: [...current.actions, action] })
  const other = (slug: string) => (slug === us ? them : us)

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-page font-semibold tracking-[-0.02em]">Draft helper</h1>
          <p className="mt-1 text-muted-foreground">
            {name(us)} against {name(them)} · best of {bestOf} · Fearless
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-label text-muted-foreground">
          <Pick label="Us" value={us} disabled={started} onChange={(v) => { setUs(v); reset(v, them) }} options={list} exclude={them} />
          <Pick label="Them" value={them} disabled={started} onChange={(v) => { setThem(v); reset(us, v) }} options={list} exclude={us} />
          <label className="flex items-center gap-2">
            Series
            <select
              className="rounded-md border border-input bg-background px-2 py-1 text-foreground"
              value={bestOf}
              onChange={(e) => setBestOf(Number(e.target.value) as BestOf)}
            >
              {[1, 3, 5].map((n) => (
                <option key={n} value={n}>
                  Best of {n}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {b && <Verdict b={b} name={name} us={us} game={games.length} />}
      {b && (
        <KpiStrip>
          <KpiStat label="Step of this game" value={`${Math.min(b.state.next?.seq ?? 20, 20)}/20`} n={`game ${games.length}, best of ${bestOf}`} note={b.state.next_team ? `${name(b.state.next_team)} to ${b.state.next?.kind}` : 'Game finished'} />
          <KpiStat label="Series score" value={Object.keys(b.lineups).map((t) => b.state.wins[t] ?? 0).join(' – ')} n={Object.keys(b.lineups).map((t) => name(t)).join(' – ')} note={b.state.over ? 'Series over' : `First to ${Math.ceil(bestOf / 2)}`} />
          <KpiStat label="Locked by Fearless" value={b.state.locked.length} n="champions" note="Gone for both teams for the rest of the series" />
          {l?.coverage[us] && <KpiStat label="Our comfort slots covered" value={`${l.coverage[us].filled}/${l.coverage[us].total}`} n="slots" note="Players with an open champion they know" />}
        </KpiStrip>
      )}

      <Grid2>
        <Card title={`Game ${games.length}: what has been drafted?`} sub="Sides and who picks first are two separate choices; set them before the first step">
        <div className="mb-4 flex flex-wrap items-center gap-4 text-label text-muted-foreground">
          <label className="flex items-center gap-2">
            Blue side
            <select
              className="rounded-md border border-input bg-background px-2 py-1 text-foreground"
              disabled={current.actions.length > 0}
              value={current.blue}
              onChange={(e) => setCurrent({ blue: e.target.value, red: other(e.target.value) })}
            >
              {[us, them].map((s) => (
                <option key={s} value={s}>
                  {name(s)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            Picks first
            <select
              className="rounded-md border border-input bg-background px-2 py-1 text-foreground"
              disabled={current.actions.length > 0}
              value={current.first_pick}
              onChange={(e) => setCurrent({ first_pick: e.target.value })}
            >
              {[us, them].map((s) => (
                <option key={s} value={s}>
                  {name(s)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="ml-auto rounded-md border border-input px-2.5 py-1 row-live disabled:opacity-40"
            disabled={current.actions.length === 0}
            onClick={() => setCurrent({ actions: current.actions.slice(0, -1) })}
          >
            Undo last step
          </button>
          <button type="button" className="rounded-md border border-input px-2.5 py-1 row-live" onClick={() => reset()}>
            Start over
          </button>
        </div>
        <Record game={current} name={name} />
        </Card>
        {b && <Series b={b} name={name} />}
      </Grid2>

      {err && <p className="mt-6 text-negative">{ERRORS[err] ?? 'Could not read the draft.'}</p>}

      {b && <Next b={b} name={name} us={us} onAdd={add} />}

      {b && current.actions.length === 20 && (
        <Section title="Game finished" sub="Say who won to open the next game">
          <div className="flex flex-wrap items-center gap-3">
            {[us, them].map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={current.winner === s}
                className={cn('rounded-md border border-input px-3 py-1.5 row-live', current.winner === s && 'bg-primary text-primary-foreground hover:bg-primary')}
                onClick={() => setCurrent({ winner: s })}
              >
                {name(s)} won
              </button>
            ))}
            {current.winner && !b.state.over && (
              <button
                type="button"
                className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground"
                onClick={() =>
                  setGames((g) => [...g, { blue: g[g.length - 1].red, red: g[g.length - 1].blue, first_pick: other(current.winner as string), actions: [], winner: null }])
                }
              >
                Start game {games.length + 1}
              </button>
            )}
            {b.state.over && <span className="text-muted-foreground">Series over.</span>}
          </div>
        </Section>
      )}

      {l && <LedgerView l={l} name={name} />}
    </>
  )
}

/** The answer first: the best next step, with the counts behind it. */
function Verdict({ b, name, us, game }: { b: Board; name: (s: string) => string; us: string; game: number }) {
  const { next, next_team: team } = b.state
  const o = b.options
  if (!next || !team || !o) return <VerdictBand kicker={`Game ${game}`} items={[]} empty="Game finished: say who won to open the next one." />
  const ours = team === us
  const top = o.kind === 'pick' ? (o.options.find((x) => x.role === o.role_order?.[0]) ?? o.options[0]) : o.options[0]
  const second = o.kind === 'ban' ? o.options[1] : undefined
  const line = (x: Option) => (ours ? `${o.kind === 'ban' ? 'Ban' : 'Pick'} ${x.champion}${o.kind === 'pick' && x.role ? ` (${x.role})` : ''}.` : `Expect ${name(team)} to ${o.kind} ${x.champion}.`)
  const why = (x: Option) => (
    <>
      {x.why.slice(0, 2).map((w, i) => (
        <span key={i} className="mr-3 inline-block">
          <WhyText w={w} />
        </span>
      ))}
    </>
  )
  return (
    <VerdictBand
      kicker={`${name(team)}, ${next.kind} ${next.seq} of 20, game ${game}`}
      items={[top, second].flatMap((x) => (x ? [{ lead: line(x), rest: why(x) }] : []))}
      empty="No list for this step."
      image={top ? <SplashImage name={top.champion} /> : null}
    />
  )
}

function Pick({ label, value, onChange, options, exclude, disabled }: { label: string; value: string; onChange: (v: string) => void; options: { slug: string; name: string }[]; exclude: string; disabled: boolean }) {
  return (
    <label className="flex items-center gap-2">
      {label}
      <select className="rounded-md border border-input bg-background px-2 py-1 text-foreground disabled:opacity-60" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        {options
          .filter((t) => t.slug !== exclude)
          .map((t) => (
            <option key={t.slug} value={t.slug}>
              {t.name}
            </option>
          ))}
      </select>
    </label>
  )
}

/** The game so far: each side's bans and picks in the order they were made. */
function Record({ game, name }: { game: Game; name: (s: string) => string }) {
  return (
    <div className="grid grid-cols-2 gap-8">
      {(['blue', 'red'] as const).map((side) => {
        const slug = game[side]
        const mine = game.actions.filter((a) => a.team === slug)
        return (
          <div key={side} className={cn('border-t-2 pt-3', side === 'blue' ? 'border-side-1' : 'border-side-2')}>
            <div className={cn('mb-2 font-semibold', side === 'blue' ? 'text-side-1' : 'text-side-2')}>
              {name(slug)} <span className="font-normal text-muted-foreground">{side} side</span>
            </div>
            {(['ban', 'pick'] as const).map((kind) => (
              <div key={kind} className="mb-2 flex items-center gap-2">
                <span className="w-10 text-label text-faint">{kind === 'ban' ? 'Bans' : 'Picks'}</span>
                {Array.from({ length: 5 }, (_, i) => mine.filter((a) => a.kind === kind)[i]).map((a, i) =>
                  a?.champion ? <ChampionIcon key={i} name={a.champion} size={32} banned={kind === 'ban'} /> : <span key={i} className="grid size-8 place-items-center rounded-sm bg-track text-label text-faint">{a ? '—' : ''}</span>,
                )}
              </div>
            ))}
          </div>
        )
      })}
    </div>
  )
}

/** Who acts next and the lists for that step; click a champion to enter it. */
function Next({ b, name, us, onAdd }: { b: Board; name: (s: string) => string; us: string; onAdd: (a: ActionIn) => void }) {
  const { next, next_team: team } = b.state
  const champions = useChampions({ query: { staleTime: Infinity } })
  const [typed, setTyped] = useState('')
  if (!next || !team || !b.options) return null
  const o = b.options
  const ours = team === us
  const groups: { title: string; items: Option[] }[] =
    o.kind === 'pick' ? (o.role_order ?? []).map((r) => ({ title: ROLES[r], items: o.options.filter((x) => x.role === r) })) : [{ title: 'Bans', items: o.options }]
  const add = (champion: string | null) => onAdd({ kind: next.kind, team, champion })
  const names = champions.data?.status === 200 ? champions.data.data.map((c) => c.name) : []
  return (
    <Section
      title={`${name(team)}: ${next.kind} ${next.seq} of 20, all options`}
      sub={ours ? 'Our options, best first. Plain sums of counted rates, not win chances.' : 'A forecast of what they will do. Counted rates, not win chances.'}
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          list="champions"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Another champion"
          className="rounded-md border border-input bg-background px-2 py-1"
        />
        <datalist id="champions">
          {names.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <button
          type="button"
          className="rounded-md bg-primary px-3 py-1 text-primary-foreground disabled:opacity-40"
          disabled={!names.includes(typed)}
          onClick={() => {
            add(typed)
            setTyped('')
          }}
        >
          Add {next.kind}
        </button>
        {next.kind === 'ban' && (
          <button type="button" className="rounded-md border border-input px-3 py-1 row-live" onClick={() => add(null)}>
            Missed ban
          </button>
        )}
      </div>
      <div className={cn('grid gap-x-8', o.kind === 'pick' ? 'grid-cols-1' : 'grid-cols-1')}>
        {groups.map((g) => (
          <div key={g.title} className="mb-4">
            {o.kind === 'pick' && <h3 className="mb-1 text-label text-muted-foreground">{g.title}</h3>}
            <ul className="border-t border-border">
              {g.items.map((x) => (
                <li key={`${x.champion}${x.role}`} className="flex items-start gap-2 border-b border-border row-live">
                  <button type="button" className="flex min-w-0 flex-1 items-start gap-3 py-2 text-left" onClick={() => add(x.champion)}>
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
                          .join(' · ')}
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
    <Card title="What is locked in the series?" sub="Fearless: champions picked in a finished game are gone for both teams for the rest of the series">
      <p className="mb-3 text-muted-foreground">
        {slugs.map((t) => `${name(t)} ${s.wins[t] ?? 0}`).join(' – ')}
      </p>
      <p className="mb-1 text-label text-muted-foreground">Locked</p>
      <div className="mb-4 flex flex-wrap gap-1">
        {s.locked.length === 0 && <span className="text-label text-faint">None yet</span>}
        {s.locked.map((c) => (
          <ChampionIcon key={c} name={c} size={32} banned />
        ))}
      </div>
      {(b.lanes?.length ?? 0) > 0 && (
        <>
          <p className="mb-1 text-label text-muted-foreground">Lanes picked so far: expected gold at 15:00 for the first team in the series</p>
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

function LedgerView({ l, name }: { l: Ledger; name: (s: string) => string }) {
  const slugs = Object.keys(l.comfort_left)
  return (
    <>
      <Section title="Lane answers still open" sub="For each pick in this game: champions expected to lead its lane by 250+ gold at 15:00">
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
                        <li key={o.champion} className="flex items-center gap-1.5" title={`${o.lane_games} games in the role`}>
                          <ChampionIcon name={o.champion} size={20} />
                          {o.champion} <span className="text-gold">+{o.edge_gold}</span>
                          <span className="xn">{o.met.n > 0 ? `${o.met.x}/${o.met.n} meetings` : 'never met'}</span>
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

      <Section title="Comfort picks left" sub="Champions a player has 3+ games on this season that are still open in the series">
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
            <p key={`${n.game_number}${n.team}`} className="border-b border-border py-2 text-muted-foreground">
              Game {n.game_number}, {name(n.team)}: {n.new.length} of {n.picks} picks new on stage{n.new.length > 0 && ` (${n.new.join(', ')})`}. League:{' '}
              <RateText rate={n.league} />
            </p>
          ))}
        </Section>
      )}
    </>
  )
}
