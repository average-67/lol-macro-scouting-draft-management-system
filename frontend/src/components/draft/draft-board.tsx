import { useMemo, useState } from 'react'
import type { ActionIn, Board, GameIn, Option, Role } from '@/api/generated'
import { useChampions } from '@/api/generated'
import { cn } from '@/lib/utils'
import { ChampionIcon, LoadingArt, Spells } from '../shared/champion-icon'
import { WhyText } from '../shared/why-text'

export type Game = GameIn & { actions: ActionIn[] }
export type Roles = Record<string, Role>

/** The real order of a 20-step draft; A is the team that picks first (checked against the API). */
const ORDER = 'ABABAB' + 'ABBAAB' + 'BABA' + 'BAAB'
export const KIND = (seq: number) => (seq <= 6 || (seq >= 13 && seq <= 16) ? 'ban' : 'pick')
export const ROLES: Record<Role, string> = {
  top: 'Top',
  jungle: 'Jungle',
  mid: 'Mid',
  bot: 'Bot',
  support: 'Support',
}
const PHASES = [
  { label: 'Ban 1', from: 1, to: 6 },
  { label: 'Pick 1', from: 7, to: 12 },
  { label: 'Ban 2', from: 13, to: 16 },
  { label: 'Pick 2', from: 17, to: 20 },
]

/** Who acts at step `seq` (1-based) of a game. */
export const teamAt = (g: Game, seq: number) =>
  ORDER[seq - 1] === 'A' ? g.first_pick : g.first_pick === g.blue ? g.red : g.blue
export const sideOf = (g: Game, team: string) => (team === g.blue ? 'blue' : 'red')
// Opaque tints: the page background (snow pixels) must not show through a panel.
export const TINT = {
  blue: 'bg-[color-mix(in_srgb,var(--side-1)_10%,var(--card))]',
  red: 'bg-[color-mix(in_srgb,var(--side-2)_10%,var(--card))]',
}
export const TOP = { blue: 'border-t-side-1', red: 'border-t-side-2' }
// Mixed toward the text colour: the plain side colours are too pale for text on a light card.
export const TEXT = {
  blue: 'text-[color-mix(in_srgb,var(--side-1)_65%,var(--foreground))]',
  red: 'text-[color-mix(in_srgb,var(--side-2)_65%,var(--foreground))]',
}
export const LINE = { blue: 'border-side-1', red: 'border-side-2' }

/** The 20 steps in true order, grouped by phase, each in its side's colour; filled with the champion once entered. */
export function PhaseTimeline({
  game,
  next,
  onJump,
}: {
  game: Game
  next: number
  onJump?: (seq: number) => void
}) {
  return (
    <ol
      className="flex flex-wrap items-end gap-x-2 gap-y-2"
      aria-label="The 20 steps of the draft in order"
    >
      {PHASES.map((p) => (
        <li key={p.label}>
          <div className="mb-1 text-caption text-faint">{p.label}</div>
          <ol className="flex gap-px">
            {Array.from({ length: p.to - p.from + 1 }, (_, i) => p.from + i).map((seq) => {
              const a = game.actions[seq - 1]
              const side = sideOf(game, teamAt(game, seq))
              const isBan = KIND(seq) === 'ban'
              return (
                <li key={seq}>
                  <button
                    type="button"
                    disabled={!a || !onJump}
                    onClick={() => onJump?.(seq)}
                    title={`Step ${seq}: ${isBan ? 'ban' : 'pick'}${a ? `, ${a.champion ?? 'missed ban'}` : ''}`}
                    className={cn(
                      'relative grid size-5 place-items-center overflow-hidden rounded-[3px] border-b-2 font-mono text-caption leading-none',
                      LINE[side],
                      a ? 'bg-secondary' : cn(TINT[side], 'text-faint'),
                      seq === next &&
                        'ring-2 ring-brand ring-offset-1 ring-offset-card text-foreground',
                    )}
                  >
                    {a?.champion ? (
                      <ChampionIcon
                        name={a.champion}
                        size={20}
                        banned={isBan}
                        className="rounded-none"
                      />
                    ) : a ? (
                      '–'
                    ) : (
                      seq
                    )}
                  </button>
                </li>
              )
            })}
          </ol>
        </li>
      ))}
    </ol>
  )
}

/** One side: acting badge, 5 bans (small, struck) and 5 picks (large, name, role and player). */
export function SideColumn({
  game,
  side,
  name,
  us,
  next,
  board,
  roles,
  gameNo,
}: {
  game: Game
  side: 'blue' | 'red'
  name: (s: string) => string
  us: string
  next: number
  board?: Board
  roles: Roles
  gameNo: number
}) {
  const slug = game[side]
  const seqs = (kind: 'ban' | 'pick') =>
    Array.from({ length: 20 }, (_, i) => i + 1).filter(
      (s) => KIND(s) === kind && teamAt(game, s) === slug,
    )
  const acting = next <= 20 && teamAt(game, next) === slug
  const lineup = board?.lineups[slug]
  return (
    <div
      data-border="full"
      className={cn(
        'min-w-0 rounded-lg border border-t-2 border-border bg-card shadow-1 p-3',
        TOP[side],
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className={cn('truncate font-semibold', TEXT[side])}>{name(slug)}</div>
          <div className="text-caption text-faint">
            {side === 'blue' ? 'Blue' : 'Red'} side{slug === us ? ', us' : ''}
            {slug === game.first_pick ? ', first pick' : ''}
          </div>
        </div>
        {acting && (
          <span
            className={cn(
              'shrink-0 rounded-[4px] border px-1.5 py-0.5 text-caption font-medium',
              LINE[side],
              TEXT[side],
            )}
          >
            {KIND(next) === 'ban' ? 'Banning' : 'Picking'}
          </span>
        )}
      </div>
      <div role="group" className="mt-3 flex flex-wrap gap-1" aria-label="Bans">
        {seqs('ban').map((seq, i) => {
          const a = game.actions[seq - 1]
          return (
            <span
              key={seq}
              title={`Ban, step ${seq}${a ? `: ${a.champion ?? 'missed ban'}` : ''}`}
              className={cn(
                'relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-md bg-background',
                i === 2 && 'lg:mr-1.5',
                seq === next && 'ring-2 ring-brand',
              )}
            >
              {a?.champion ? (
                <ChampionIcon name={a.champion} size={36} banned className="rounded-md" />
              ) : (
                <>
                  <span className="font-mono text-caption text-faint">{a ? '–' : seq}</span>
                  {!a && (
                    <span aria-hidden className="absolute h-px w-[140%] rotate-45 bg-border" />
                  )}
                </>
              )}
            </span>
          )
        })}
      </div>
      <ul className="mt-3 space-y-1.5">
        {seqs('pick').map((seq) => {
          const a = game.actions[seq - 1]
          const role = a?.champion ? roles[`${gameNo}|${a.champion}`] : undefined
          const who = role && lineup ? (lineup as Record<string, string>)[role] : undefined
          return (
            <li
              key={seq}
              title={`Step ${seq}`}
              className={cn(
                'flex items-center gap-2.5 rounded-md border bg-background p-1',
                a?.champion ? LINE[side] : 'border-transparent',
                seq === next && 'ring-2 ring-brand',
              )}
            >
              {a?.champion ? (
                <ChampionIcon name={a.champion} size={48} className="rounded-md" />
              ) : (
                <span className="grid size-12 shrink-0 place-items-center rounded-md border border-dashed border-border font-mono text-label text-faint">
                  {seq}
                </span>
              )}
              <span className="min-w-0">
                <span
                  className={cn('block truncate', a?.champion ? 'font-semibold' : 'text-faint')}
                >
                  {a?.champion ?? (seq === next ? 'Next pick' : 'Pick')}
                </span>
                {a?.champion && (role || who) && (
                  <span className="block truncate text-caption text-muted-foreground">
                    {[role && ROLES[role], who].filter(Boolean).join(', ')}
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Type-ahead over every champion: icons, and the ones that cannot be taken are greyed with the reason. */
export function ChampionPicker({
  gone,
  kind,
  onChoose,
}: {
  gone: Map<string, string>
  kind: 'ban' | 'pick'
  onChoose: (champion: string) => void
}) {
  const champs = useChampions({ query: { staleTime: Infinity } })
  const all = champs.data?.status === 200 ? champs.data.data : []
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (!t) return []
    const clean = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')
    const c = clean(t)
    return all
      .filter((x) => x.name.toLowerCase().includes(t) || clean(x.name).includes(c))
      .sort(
        (a, b) =>
          Number(b.name.toLowerCase().startsWith(t)) - Number(a.name.toLowerCase().startsWith(t)) ||
          a.name.localeCompare(b.name),
      )
      .slice(0, 8)
  }, [q, all])
  const choose = (n: string) => {
    if (gone.has(n)) return
    onChoose(n)
    setQ('')
    setHi(0)
  }
  return (
    <div className="relative">
      <input
        role="combobox"
        aria-expanded={hits.length > 0}
        aria-controls="champion-hits"
        aria-label={`Find a champion to ${kind}`}
        value={q}
        placeholder={`Find a champion to ${kind}`}
        onChange={(e) => {
          setQ(e.target.value)
          setHi(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown')
            (e.preventDefault(), setHi((h) => Math.min(h + 1, hits.length - 1)))
          else if (e.key === 'ArrowUp') (e.preventDefault(), setHi((h) => Math.max(h - 1, 0)))
          else if (e.key === 'Enter' && hits[hi]) choose(hits[hi].name)
          else if (e.key === 'Escape') setQ('')
        }}
        className="w-full rounded-md border border-input bg-background px-3 py-2"
      />
      {hits.length > 0 && (
        <ul
          id="champion-hits"
          role="listbox"
          data-card="off"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-lg border border-border bg-card p-1 shadow-3"
        >
          {hits.map((c, i) => {
            const why = gone.get(c.name)
            return (
              <li key={c.name} role="option" aria-selected={i === hi} aria-disabled={!!why}>
                <button
                  type="button"
                  disabled={!!why}
                  onMouseEnter={() => setHi(i)}
                  onClick={() => choose(c.name)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-md px-2 py-1 text-left',
                    i === hi && 'bg-accent',
                    why && 'cursor-not-allowed opacity-50',
                  )}
                >
                  <ChampionIcon name={c.name} size={28} banned={!!why} />
                  <span className="flex-1">{c.name}</span>
                  {why && <span className="text-caption text-faint">{why}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/** Picks of finished games lock for both teams: how far this pick shrinks the pool for the games after it. */
export type PoolEffect = { open: number; after: number; later: number } | null

/** The best next steps with their reasons; the first one gets the loading-screen art and the champion's abilities. */
export function Recommendations({
  b,
  us,
  onPick,
  effect,
}: {
  b: Board
  us: string
  onPick: (champion: string, role?: Role | null) => void
  effect: PoolEffect
}) {
  const { next, next_team: team } = b.state
  const o = b.options
  if (!next || !team || !o) return null
  const ours = team === us
  const list: Option[] =
    o.kind === 'pick'
      ? (o.role_order ?? [])
          .slice(0, 4)
          .flatMap((r) => o.options.filter((x) => x.role === r).slice(0, 1))
      : o.options.slice(0, 4)
  const [top, ...rest] = list
  return (
    <div>
      {top && (
        <button
          type="button"
          data-rec="top"
          data-card="off"
          onClick={() => onPick(top.champion, top.role)}
          className="row-live flex w-full gap-3 overflow-hidden rounded-lg border border-border bg-card p-2.5 text-left"
        >
          <LoadingArt
            name={top.champion}
            className="h-[108px] w-[60px] shrink-0 rounded-md object-cover"
          />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-baseline gap-x-2 text-section font-semibold">
              {ours ? (next.kind === 'ban' ? 'Ban' : 'Pick') : 'Expect'} {top.champion}
              {top.role && (
                <span className="text-label font-normal text-muted-foreground">
                  {ROLES[top.role]}
                </span>
              )}
            </span>
            <span className="mt-1 block">
              <Spells name={top.champion} size={20} />
            </span>
            <ul className="mt-1.5 space-y-0.5 text-label text-muted-foreground">
              {top.why.slice(0, 3).map((w, i) => (
                <li key={i}>
                  <WhyText w={w} />
                </li>
              ))}
            </ul>
            <span className="mt-1.5 block text-caption text-faint">
              {next.kind === 'ban'
                ? 'A ban never locks a champion in Fearless.'
                : effect
                  ? `Locks it for both teams when this game ends: ${effect.later} later ${effect.later === 1 ? 'game' : 'games'} start with ${effect.after} of ${effect.open} open.`
                  : 'Last possible game: nothing left to lock.'}
            </span>
          </span>
        </button>
      )}
      <ul className="mt-1.5 divide-y divide-border">
        {rest.map((x) => (
          <li key={`${x.champion}${x.role}`}>
            <button
              type="button"
              onClick={() => onPick(x.champion, x.role)}
              className="row-live flex w-full items-center gap-2.5 py-1.5 text-left"
            >
              <ChampionIcon name={x.champion} size={36} />
              <span className="min-w-0 flex-1">
                <span className="font-medium">{x.champion}</span>
                {x.role && <span className="ml-2 text-label text-faint">{ROLES[x.role]}</span>}
                <span className="block truncate text-label text-muted-foreground">
                  {x.why[0] && <WhyText w={x.why[0]} />}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Game tabs that are also the Fearless pool: per game the open count, its bar and the champions locked going in. */
export function FearlessPool({
  games,
  bestOf,
  view,
  onView,
  name,
}: {
  games: Game[]
  bestOf: number
  view: number
  onView: (i: number) => void
  name: (s: string) => string
}) {
  const champs = useChampions({ query: { staleTime: Infinity } })
  const total = champs.data?.status === 200 ? champs.data.data.length : 0
  let locked: string[] = []
  const cols = Array.from({ length: Math.min(bestOf, 5) }, (_, i) => {
    const g = games[i]
    const picks = g
      ? g.actions.filter((a) => a.kind === 'pick' && a.champion).map((a) => a.champion as string)
      : []
    // Fearless locks a game's picks once it is finished (20 steps).
    const done = !!g && g.actions.length === 20
    const going = locked
    if (done) locked = [...locked, ...picks]
    return {
      n: i + 1,
      picks,
      going,
      open: total - going.length,
      done,
      reached: !!g,
      ready: !!g || (i > 0 && games[i - 1]?.actions.length === 20),
      g,
    }
  })
  return (
    <div
      data-attn="fearless-pool"
      role="tablist"
      aria-label="Games of the series and their Fearless pool"
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(112px, 1fr))` }}
    >
      {cols.map((c) => (
        <button
          key={c.n}
          type="button"
          role="tab"
          data-border="full"
          aria-selected={view === c.n - 1}
          disabled={!c.reached}
          onClick={() => onView(c.n - 1)}
          className={cn(
            'min-w-0 rounded-lg border p-2.5 text-left',
            view === c.n - 1 ? 'border-brand' : 'border-border',
            'bg-card',
            c.reached ? 'row-live' : 'border-dashed',
          )}
        >
          <span className="flex items-baseline justify-between gap-2">
            <span className="font-semibold">Game {c.n}</span>
            <span className="truncate text-caption text-faint">
              {c.done && c.g?.winner
                ? `${name(c.g.winner)} won`
                : c.reached
                  ? 'live'
                  : 'not reached'}
            </span>
          </span>
          <span className="mt-1 flex items-baseline gap-1.5">
            <span className="text-kpi leading-none font-semibold tabular-nums">
              {c.ready && total ? c.open : '–'}
            </span>
            <span className="xn">
              {c.ready ? `of ${total} open` : 'opens after game ' + (c.n - 1)}
            </span>
          </span>
          <span className="relative mt-1.5 block h-1.5 rounded-[2px] bg-track">
            {c.ready && (
              <span
                className="absolute inset-y-0 left-0 bg-chart-1"
                style={{ width: total ? `${(100 * c.open) / total}%` : 0 }}
              />
            )}
          </span>
          <span
            className="mt-1.5 flex min-h-[18px] flex-wrap gap-0.5 overflow-hidden"
            title={c.going.length ? `Locked going in: ${c.going.join(', ')}` : undefined}
          >
            {c.going.slice(0, 12).map((p) => (
              <ChampionIcon key={p} name={p} size={18} quiet />
            ))}
            {c.going.length > 12 && <span className="xn">+{c.going.length - 12}</span>}
            {c.reached && c.going.length === 0 && (
              <span className="text-caption text-faint">Nothing locked yet</span>
            )}
          </span>
        </button>
      ))}
    </div>
  )
}
