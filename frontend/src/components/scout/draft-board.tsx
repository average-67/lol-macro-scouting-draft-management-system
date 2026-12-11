import type { ActionIn, Board, GameIn, Option, Role } from '@/api/generated'
import { useChampions } from '@/api/generated'
import { cn } from '@/lib/utils'
import { ChampionIcon, LoadingArt, Spells } from './champion-icon'
import { WhyText } from './why-text'

export type Game = GameIn & { actions: ActionIn[] }

/** The real order of a 20-step draft; A is the team that picks first (checked against the API). */
const ORDER = 'ABABAB' + 'ABBAAB' + 'BABA' + 'BAAB'
const KIND = (seq: number) => (seq <= 6 || (seq >= 13 && seq <= 16) ? 'ban' : 'pick')
const ROLES: Record<Role, string> = { top: 'Top', jungle: 'Jungle', mid: 'Mid', bot: 'Bot', support: 'Support' }

/** Who acts at step `seq` (1-based) of a game. */
const teamAt = (g: Game, seq: number) => (ORDER[seq - 1] === 'A' ? g.first_pick : g.first_pick === g.blue ? g.red : g.blue)

/** Both sides with their bans and picks in the slots they belong to; the next step is ringed. */
export function DraftBoard({ game, name, us }: { game: Game; name: (s: string) => string; us: string }) {
  const next = game.actions.length + 1
  return (
    <div className="grid grid-cols-2 gap-4" data-attn="draft-board">
      {(['blue', 'red'] as const).map((side) => {
        const slug = game[side]
        const seqs = (kind: 'ban' | 'pick') => Array.from({ length: 20 }, (_, i) => i + 1).filter((s) => KIND(s) === kind && teamAt(game, s) === slug)
        const tint = side === 'blue' ? 'bg-side-1/10' : 'bg-side-2/10'
        const slot = (seq: number, size: number) => {
          const a = game.actions[seq - 1]
          return (
            <span key={seq} className="flex flex-col items-center gap-1" title={`Ban, step ${seq}${a ? `: ${a.champion ?? 'missed ban'}` : ''}`}>
              <span className={cn('relative grid place-items-center overflow-hidden rounded-md', tint, seq === next && 'ring-2 ring-brand')} style={{ width: size, height: size }}>
                {a?.champion ? (
                  <ChampionIcon name={a.champion} size={size} banned className="rounded-md" />
                ) : (
                  <>
                    <span className="font-mono text-caption text-faint">{a ? '—' : seq}</span>
                    {!a && <span aria-hidden className="absolute h-px w-[140%] rotate-45 bg-border" />}
                  </>
                )}
              </span>
            </span>
          )
        }
        return (
          <div key={side} className={cn('rounded-lg border-t-2 bg-background/40 p-3', side === 'blue' ? 'border-side-1' : 'border-side-2')}>
            <div className="flex items-baseline justify-between gap-2">
              <span className={cn('truncate font-semibold', side === 'blue' ? 'text-side-1' : 'text-side-2')}>{name(slug)}</span>
              <span className="text-caption text-faint">
                {side} side{slug === us ? ' · us' : ''}{slug === game.first_pick ? ' · first pick' : ''}
              </span>
            </div>
            <div className="mt-3 text-caption text-faint">Bans</div>
            <div className="mt-1 flex gap-2">{seqs('ban').map((s) => slot(s, 40))}</div>
            <div className="mt-3 text-caption text-faint">Picks</div>
            <ul className="mt-1 space-y-2">
              {seqs('pick').map((seq) => {
                const a = game.actions[seq - 1]
                return (
                  <li key={seq} className="flex items-center gap-3" title={`Step ${seq}`}>
                    <span className="w-5 font-mono text-caption text-faint">{seq}</span>
                    <span className={cn('grid size-14 shrink-0 place-items-center rounded-md', tint, seq === next && 'ring-2 ring-brand')}>
                      {a?.champion ? <ChampionIcon name={a.champion} size={56} className="rounded-md" /> : <span className="font-mono text-label text-faint">{seq}</span>}
                    </span>
                    <span className={cn('truncate', a?.champion ? 'font-medium' : 'text-faint')}>{a?.champion ?? (seq === next ? 'Next pick' : 'Pick')}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </div>
  )
}

/** The best next steps with their reasons; the first one gets the loading-screen art and the champion's abilities. */
export function Recommendations({ b, name, us, onPick }: { b: Board; name: (s: string) => string; us: string; onPick: (champion: string) => void }) {
  const { next, next_team: team } = b.state
  const o = b.options
  if (!next || !team || !o) return <p className="text-muted-foreground">Game finished: say who won to open the next one.</p>
  const ours = team === us
  const list: Option[] =
    o.kind === 'pick'
      ? (o.role_order ?? []).slice(0, 4).flatMap((r) => o.options.filter((x) => x.role === r).slice(0, 1))
      : o.options.slice(0, 4)
  const [top, ...rest] = list
  return (
    <div data-attn="recommendations">
      <p className="mb-3 text-muted-foreground">
        {ours ? 'We' : name(team)} {ours ? '' : 'will '}
        {next.kind} next · step {next.seq} of 20{ours ? '' : ' · a forecast from their counted habits'}
      </p>
      {top && (
        <button type="button" onClick={() => onPick(top.champion)} className="row-live relative flex w-full gap-4 overflow-hidden rounded-lg border border-border p-3 text-left">
          <LoadingArt name={top.champion} className="h-36 w-20 shrink-0 rounded-md object-cover" />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 text-section font-semibold">
              {ours ? (next.kind === 'ban' ? 'Ban' : 'Pick') : 'Expect'} {top.champion}
              {top.role && <span className="text-label font-normal text-faint">{ROLES[top.role]}</span>}
            </span>
            <span className="mt-1 block">
              <Spells name={top.champion} size={24} />
            </span>
            <ul className="mt-2 space-y-0.5 text-label text-muted-foreground">
              {top.why.slice(0, 3).map((w, i) => (
                <li key={i}>
                  <WhyText w={w} />
                </li>
              ))}
            </ul>
          </span>
        </button>
      )}
      <ul className="mt-2 divide-y divide-border">
        {rest.map((x) => (
          <li key={`${x.champion}${x.role}`}>
            <button type="button" onClick={() => onPick(x.champion)} className="row-live flex w-full items-start gap-3 py-2 text-left">
              <ChampionIcon name={x.champion} size={40} />
              <span className="min-w-0 flex-1">
                <span className="font-medium">{x.champion}</span>
                {x.role && <span className="ml-2 text-label text-faint">{ROLES[x.role]}</span>}
                <span className="block text-label text-muted-foreground">
                  {x.why[0] && <WhyText w={x.why[0]} />}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-caption text-faint">Click a champion to enter it. Counted rates, not win chances.</p>
    </div>
  )
}

/** The Fearless pool across the series: champions open after each game, and who left it. Future games are hatched. */
export function FearlessPool({ games, bestOf }: { games: Game[]; bestOf: number }) {
  const champs = useChampions({ query: { staleTime: Infinity } })
  const total = champs.data?.status === 200 ? champs.data.data.length : 0
  let locked = 0
  const cols = Array.from({ length: Math.min(bestOf, 5) }, (_, i) => {
    const g = games[i]
    const picks = g ? g.actions.filter((a) => a.kind === 'pick' && a.champion).map((a) => a.champion as string) : []
    // Fearless locks a game's picks once it is finished (20 steps).
    const done = !!g && g.actions.length === 20
    const open = total - locked
    if (done) locked += picks.length
    return { n: i + 1, picks, open, done, reached: !!g, now: i === games.length - 1 }
  })
  return (
    <div data-attn="fearless-pool" className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
      {cols.map((c) => (
        <div key={c.n} className={cn('rounded-lg border p-3', c.now ? 'border-brand' : 'border-border')}>
          <div className="flex items-baseline justify-between">
            <span className="font-medium">Game {c.n}</span>
            <span className="text-caption text-faint">{c.done ? 'finished' : c.now ? 'in progress' : 'not reached'}</span>
          </div>
          <div className="mt-2 text-kpi leading-none font-semibold tabular-nums">{total && c.reached ? c.open : '—'}</div>
          <div className="xn">{c.reached ? `of ${total} champions open at the start` : 'opens when the game before it ends'}</div>
          <div className="relative mt-2 h-2 rounded-[2px] bg-track">
            {c.reached && <div className="absolute inset-y-0 left-0 bg-chart-1" style={{ width: total ? `${(100 * c.open) / total}%` : 0 }} />}
          </div>
          <div className="mt-3 text-caption text-faint">{c.done ? `Locked by this game: ${c.picks.length}` : c.reached ? `Picked so far: ${c.picks.length}, locks when it ends` : ''}</div>
          <div className="mt-1 flex min-h-8 flex-wrap gap-1">
            {c.picks.map((p) => (
              <span key={p} className={c.done ? '' : 'opacity-60'}>
                <ChampionIcon name={p} size={28} banned={c.done} />
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
