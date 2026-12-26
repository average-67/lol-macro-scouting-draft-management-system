import type { Board, HabitsOut, Role } from '@/api/generated'
import { Button } from '@/components/ui/button'
import type { Series } from '@/hooks/use-series'
import { ERRORS, goneOf, isFinished, loserOf, poolEffect, sideOf } from '@/lib/draft/series'
import { cn } from '@/lib/utils'
import { BanEffect } from './ban-effect'
import { ChampionPicker } from './champion-picker'
import { Recommendations } from './recommendations'
import { Replies } from './replies'
import { TEXT, TOP } from './sides'

type Props = {
  s: Series
  us: string
  them: string
  name: (slug: string) => string
  total: number
  habits?: HabitsOut
}

function Finished({ s, name }: Props) {
  const g = s.games[s.shown]
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="font-semibold">
        Game {s.shown + 1} is finished
        {g.winner ? `: ${name(g.winner)} won` : ''}
      </p>
      <p className="mt-0.5 text-label text-muted-foreground">
        You are looking at a finished draft. Its picks are locked for the games after it.
      </p>
      <Button className="mt-2" onClick={() => s.view(s.games.length - 1)}>
        Back to game {s.games.length}
      </Button>
    </div>
  )
}

function NextGame({ s, b, name }: Props & { b: Board }) {
  const { current } = s
  return (
    <div className="mt-3">
      <p className="text-label text-muted-foreground">
        Sides swap: {name(current.red)} on blue, {name(current.blue)} on red.{' '}
        {name(loserOf(current) as string)} lost, so it picks first. {b.state.locked.length}{' '}
        champions are locked.
      </p>
      <Button className="mt-2" onClick={s.nextGame}>
        Start game {s.games.length + 1}
      </Button>
    </div>
  )
}

function WhoWon(p: Props) {
  const { s, us, them, name } = p
  const { current } = s
  const b = s.stale ? undefined : s.board
  const winner = current.winner
  const wins = b?.state.wins ?? {}
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="text-section font-semibold">Game {s.games.length} is drafted. Who won?</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {[us, them].map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={winner === t}
            className={cn(
              'rounded-md border border-input px-3 py-1.5 row-live',
              winner === t && 'bg-primary text-primary-foreground hover:bg-primary',
            )}
            onClick={() => s.setCurrent({ winner: t })}
          >
            {name(t)} won
          </button>
        ))}
      </div>
      {winner && b?.state.over && (
        <p className="mt-3 font-semibold">
          Series over: {name(winner)} {wins[winner] ?? 0} to {wins[loserOf(current) as string] ?? 0}
          .
        </p>
      )}
      {winner && b && !b.state.over && <NextGame {...p} b={b} />}
    </div>
  )
}

function NextStep(p: Props & { b: Board }) {
  const { s, us, them, name, total, b, habits } = p
  const next = b.state.next!
  const team = b.state.next_team!
  const side = sideOf(s.current, team)
  const enter = (champion: string, role?: Role | null) =>
    s.add(
      { kind: next.kind, team, champion },
      role ?? b.options?.options.find((x) => x.champion === champion)?.role,
    )
  return (
    <>
      <div
        data-border="full"
        className={cn('rounded-lg border border-t-2 border-border bg-background p-3', TOP[side])}
      >
        <div className="text-caption text-faint">
          Step {next.step} of 20, phase {next.phase}
        </div>
        <div className={cn('text-lg leading-6 font-semibold', TEXT[side])}>
          {name(team)} {next.kind === 'ban' ? 'bans' : 'picks'} next
        </div>
        <div className="text-label text-muted-foreground">
          {team === us
            ? 'Our options, best first, ranked by counted rates.'
            : 'A forecast of what they will do, from their counted habits.'}
        </div>
      </div>
      <div className="relative z-1 flex gap-2">
        <div className="min-w-0 flex-1">
          <ChampionPicker
            gone={goneOf(b)}
            kind={next.kind}
            busy={s.stale}
            onChoose={(c) => enter(c)}
          />
        </div>
        {next.kind === 'ban' && (
          <button
            type="button"
            className="shrink-0 rounded-md border border-input px-3 row-live"
            onClick={() => s.add({ kind: 'ban', team, champion: null })}
          >
            Missed ban
          </button>
        )}
      </div>
      <Recommendations
        b={b}
        us={us}
        onPick={enter}
        effect={poolEffect(total, b.state.locked.length, s.games, s.bestOf)}
      />
      {habits && next.kind === 'ban' && team === us && (
        <BanEffect
          champions={habits.champions}
          gone={goneOf(b)}
          name={name(them)}
          onBan={(c) => enter(c)}
        />
      )}
      {b.options && <Replies o={b.options} />}
    </>
  )
}

function BoardError({ err, retry }: { err: string; retry: () => void }) {
  return (
    <div role="alert" className="space-y-2">
      <p className="text-negative">{ERRORS[err] ?? 'Could not read the draft.'}</p>
      {!ERRORS[err] && <Button onClick={retry}>Try again</Button>}
    </div>
  )
}

function Step(p: Props) {
  const { s } = p
  if (!s.live) return <Finished {...p} />
  if (isFinished(s.current)) return <WhoWon {...p} />
  if (s.board?.state.next && s.board.state.next_team) return <NextStep {...p} b={s.board} />
  return s.err ? null : <p className="text-muted-foreground">Loading</p>
}

export function StepPanel(p: Props) {
  return (
    <>
      <Step {...p} />
      {p.s.err && <BoardError err={p.s.err} retry={p.s.retry} />}
    </>
  )
}
