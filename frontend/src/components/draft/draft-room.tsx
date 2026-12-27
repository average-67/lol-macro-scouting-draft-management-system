import { once } from '@/lib/query/query'
import { RotateCcw, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { type ChampionEntry, useChampions } from '@/api/generated'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { Series } from '@/hooks/use-series'
import {
  ERRORS,
  goneOf,
  isFinished,
  KIND,
  openSeat,
  poolEffect,
  seatsOf,
  sideOf,
  teamAt,
} from '@/lib/draft/series'
import { ok } from '@/lib/query/api'
import { cn } from '@/lib/utils'
import { ChampionGrid } from './champion-grid'
import { Finished, WhoWon } from './game-end'
import { GameTabs } from './game-tabs'
import { LockBar } from './lock-bar'
import { PhaseTimeline } from './phase-timeline'
import { type Sides, SeriesSetup } from './series-setup'
import { SideColumn, type Turn } from './side-column'
import { TEXT } from './sides'
import { Suggestions } from './suggestions'
import { WinBar } from './win-chance'

const NONE: ChampionEntry[] = []

type DraftRoomProps = { s: Series; sides: Sides }

/** The draft as it runs on stage: both teams at the sides, the champions between them, one button to take one. */
export function DraftRoom({ s, sides }: DraftRoomProps) {
  const { us, them, name, teams } = sides
  const list = useChampions(once)
  const champions = ok(list.data) ?? NONE
  const [asked, setAsked] = useState({ at: '', champion: '' })
  const { current } = s
  const no = s.games.length
  const seq = s.live && !isFinished(current) ? current.actions.length + 1 : 0
  const gone = goneOf(s.games)
  const at = `${no}|${seq}`
  const chosen = asked.at === at && !gone.has(asked.champion) ? asked.champion : undefined
  const choose = seq ? (champion: string) => setAsked({ at, champion }) : undefined
  const team = seq ? teamAt(current, seq) : undefined
  const kind = KIND(seq)
  const ready = s.board?.state.next?.step === seq && s.board.state.game_number === no
  const o = ready ? s.board?.options : undefined
  const known = (champion?: string) => champions.find((c) => c.name === champion)
  const inList = (champion?: string) => o?.options.find((x) => x.champion === champion)
  const seatFor = (champion?: string) =>
    team && champion && kind === 'pick'
      ? openSeat(seatsOf(current, team, no, s.roles), [
          inList(champion)?.role,
          ...(known(champion)?.roles ?? []),
        ])
      : undefined
  const lock = (champion = chosen) => {
    if (team && champion && !gone.has(champion)) s.add({ kind, team, champion }, seatFor(champion))
  }
  const game = s.games[s.shown]
  const turn: Turn | undefined = seq
    ? { kind, seq, champion: chosen, role: seatFor(chosen) }
    : undefined
  const column = (side: 'blue' | 'red') => (
    <SideColumn
      game={game}
      gameNo={s.shown + 1}
      side={side}
      team={teams.find((t) => t.slug === game[side]) ?? { name: name(game[side]), tag: '' }}
      roles={s.roles}
      lineup={s.board?.lineups[game[side]]}
      comfort={s.ledger?.comfort_left[game[side]]}
      turn={team === game[side] ? turn : undefined}
      onChoose={choose}
    />
  )
  return (
    <Card
      className="mt-(--g) min-w-0 overflow-clip"
      data-attn="draft-board"
      data-settling={s.stale || undefined}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border p-3">
        <GameTabs s={s} total={champions.length} name={name} />
        <div className="flex flex-wrap items-center gap-2 text-label">
          <SeriesSetup s={s} sides={sides} />
          <Button
            variant="outline"
            size="touch"
            aria-label="Undo"
            data-tip="Undo the last step"
            disabled={!s.started}
            onClick={s.undo}
          >
            <Undo2 aria-hidden className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="touch"
            aria-label="Start over"
            data-tip="Start the series over"
            disabled={!s.started}
            onClick={s.reset}
          >
            <RotateCcw aria-hidden className="size-4" />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,15rem)]">
        {column('blue')}
        <div className="order-last col-span-2 flex min-w-0 flex-col gap-3 border-t border-border p-3 lg:order-none lg:col-span-1 lg:border-x lg:p-4">
          <WinBar
            win={s.board?.win}
            side={sideOf(current, us)}
            blue={name(current.blue)}
            red={name(current.red)}
          />
          {team && (
            <>
              <div className="text-center">
                <h2
                  aria-live="polite"
                  className={cn('text-2xl leading-8 font-bold', TEXT[sideOf(current, team)])}
                >
                  {name(team)} {kind}s
                </h2>
                <p className="mb-2 text-label text-muted-foreground">
                  Step {seq} of 20, phase {seq <= 12 ? 1 : 2}
                </p>
                <PhaseTimeline game={current} next={seq} />
              </div>
              <Suggestions
                o={o}
                kind={kind}
                ours={team === us}
                chosen={chosen}
                onChoose={choose!}
                onLock={lock}
              />
              <ChampionGrid
                champions={champions}
                missing={
                  champions.length > 0 ? undefined : list.isFetching ? (
                    'Loading the champions'
                  ) : (
                    <Button onClick={() => void list.refetch()}>Load the champions again</Button>
                  )
                }
                gone={gone}
                chosen={chosen}
                onChoose={choose!}
                onLock={lock}
              />
              <LockBar
                kind={kind}
                chosen={known(chosen)}
                option={inList(chosen)}
                effect={poolEffect(
                  champions.length,
                  s.board?.state.locked.length ?? 0,
                  s.games,
                  s.bestOf,
                )}
                busy={s.stale}
                onLock={() => lock()}
                onSkip={() => s.add({ kind: 'ban', team, champion: null })}
              />
            </>
          )}
          {!team &&
            (s.live ? (
              <WhoWon s={s} teams={[us, them]} name={name} />
            ) : (
              <Finished s={s} name={name} />
            ))}
          {s.err && (
            <div role="alert" className="space-y-2">
              <p className="text-negative">{ERRORS[s.err] ?? 'Could not read the draft.'}</p>
              {!ERRORS[s.err] && <Button onClick={s.retry}>Try again</Button>}
            </div>
          )}
        </div>
        {column('red')}
      </div>
    </Card>
  )
}
