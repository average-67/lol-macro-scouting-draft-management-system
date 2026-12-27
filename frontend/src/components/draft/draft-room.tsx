import { once } from '@/lib/query/query'
import { RotateCcw, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { type ChampionEntry, useChampions } from '@/api/generated'
import { Button } from '@/components/ui/button'
import type { Series } from '@/hooks/use-series'
import {
  ERRORS,
  type Game,
  goneOf,
  isFinished,
  KIND,
  openSeat,
  poolEffect,
  seatsOf,
  type Side,
  sideOf,
  teamAt,
} from '@/lib/draft/series'
import { ok } from '@/lib/query/api'
import { cn } from '@/lib/utils'
import { ChampionGrid } from './champion-grid'
import { Finished, WhoWon } from './game-end'
import { GameTabs } from './game-tabs'
import { LaneMap } from './lane-map'
import { LockBar } from './lock-bar'
import { PhaseTimeline } from './phase-timeline'
import { Seats, type Turn } from './seats'
import { type Sides, SeriesSetup } from './series-setup'
import { TEXT } from './sides'
import { StageArt } from './stage-art'
import { Suggestions } from './suggestions'
import { TeamTop } from './team-top'
import { WinLine, winOf } from './win-chance'

const NONE: ChampionEntry[] = []

type TitleProps = { game: Game; no: number; seq: number; name: (slug: string) => string }

function Title({ game, no, seq, name }: TitleProps) {
  const team = seq ? teamAt(game, seq) : undefined
  return (
    <>
      <h2
        aria-live="polite"
        className={cn(
          'text-2xl leading-8 font-bold lg:text-4xl lg:leading-11',
          team && TEXT[sideOf(game, team)],
        )}
      >
        {team ? `${name(team)} ${KIND(seq)}s` : `Game ${no}`}
      </h2>
      <p className="mb-3 text-label text-muted-foreground">
        {seq
          ? `Step ${seq} of 20, phase ${seq <= 12 ? 1 : 2}`
          : isFinished(game) && 'All 20 steps are done'}
      </p>
    </>
  )
}

const Controls = ({ s, sides }: DraftRoomProps) => (
  <div className="flex flex-wrap items-center gap-2 text-label max-lg:order-2 max-lg:p-3 max-lg:pt-0 lg:justify-end">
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
)

type DraftRoomProps = { s: Series; sides: Sides }

/** The draft as it runs on stage: the players at the sides, the champions between them, one button to take one. */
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
  const known = (champion?: string | null) => champions.find((c) => c.name === champion)
  const inList = (champion?: string) => o?.options.find((x) => x.champion === champion)
  /** Where the chosen champion would sit; before that, the seat of the first name in our list. */
  const seatFor = (champion?: string) =>
    team && kind === 'pick'
      ? openSeat(
          seatsOf(current, team, no, s.roles),
          champion
            ? [inList(champion)?.role, ...(known(champion)?.roles ?? [])]
            : [o?.options[0]?.role],
        )
      : undefined
  const lock = (champion = chosen) => {
    if (team && champion && !gone.has(champion)) s.add({ kind, team, champion }, seatFor(champion))
  }
  const game = s.games[s.shown]
  const last = game.actions.findLast((a) => a.champion)
  const shown = chosen ? { champion: chosen, kind } : last
  const win = winOf(s.board?.win, sideOf(current, us))
  const sideTurn = (side: Side): Turn | undefined =>
    seq && team === game[side] ? { kind, seq, champion: chosen, role: seatFor(chosen) } : undefined
  const teamOf = (side: Side) =>
    teams.find((t) => t.slug === game[side]) ?? { name: name(game[side]), tag: '' }
  const top = (side: Side) => (
    <TeamTop
      game={game}
      side={side}
      team={teamOf(side)}
      win={win?.[side]}
      tested={game[side] === us}
      turn={sideTurn(side)}
    />
  )
  const seats = (side: Side) => (
    <Seats
      game={game}
      gameNo={s.shown + 1}
      side={side}
      team={teamOf(side).name}
      roles={s.roles}
      lineup={s.board?.lineups[game[side]]}
      comfort={s.ledger?.comfort_left[game[side]]}
      turn={sideTurn(side)}
      onChoose={choose}
    />
  )
  return (
    <div
      className="stage relative isolate mt-(--g) flex min-w-0 flex-col overflow-clip rounded-lg border border-border lg:h-[clamp(700px,calc(100dvh-32px),860px)]"
      data-game="lol"
      data-attn="draft-board"
      data-settling={s.stale || undefined}
    >
      <StageArt
        icon={known(shown?.champion)?.icon}
        banned={shown?.kind === 'ban'}
        turn={team ? sideOf(current, team) : undefined}
      />
      <WinLine win={win} />
      <div className="grid grid-cols-2 gap-x-3 gap-y-4 px-3 pt-4 lg:grid-cols-[15rem_minmax(0,1fr)_15rem] xl:grid-cols-[17rem_minmax(0,1fr)_17rem] lg:px-5 lg:pt-5">
        {top('blue')}
        <div className="order-first col-span-2 text-center lg:order-none lg:col-span-1 lg:px-8">
          <Title game={game} no={s.shown + 1} seq={seq} name={name} />
          <PhaseTimeline game={game} next={seq || 21} />
        </div>
        {top('red')}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-2 pt-3 lg:grid-cols-[15rem_minmax(0,1fr)_15rem] xl:grid-cols-[17rem_minmax(0,1fr)_17rem] lg:pt-4">
        {seats('blue')}
        <div className="order-last col-span-2 flex min-h-0 min-w-0 flex-col gap-3 px-3 pt-4 lg:order-none lg:col-span-1 lg:px-6 lg:pt-0">
          {team ? (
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
            >
              <Suggestions
                o={o}
                champions={champions}
                kind={kind}
                ours={team === us}
                chosen={chosen}
                onChoose={choose!}
                onLock={lock}
              />
            </ChampionGrid>
          ) : (
            <div className="my-auto grid items-center justify-items-center gap-4">
              <LaneMap game={game} gameNo={s.shown + 1} roles={s.roles} />
              {s.live ? (
                <WhoWon s={s} teams={[us, them]} name={name} />
              ) : (
                <Finished s={s} name={name} />
              )}
            </div>
          )}
          {s.err && (
            <div role="alert" className="space-y-2">
              <p className="text-negative">{ERRORS[s.err] ?? 'Could not read the draft.'}</p>
              {!ERRORS[s.err] && <Button onClick={s.retry}>Try again</Button>}
            </div>
          )}
        </div>
        {seats('red')}
      </div>
      <div className="items-end gap-3 px-5 pt-3 pb-5 max-lg:contents lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <div className="max-lg:order-1 max-lg:p-3">
          <GameTabs s={s} total={champions.length} name={name} />
        </div>
        <div className="max-lg:sticky max-lg:empty:hidden max-lg:bottom-2 max-lg:z-1 max-lg:mx-2 max-lg:rounded-lg max-lg:bg-raised max-lg:p-3 max-lg:shadow-2">
          {team && (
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
          )}
        </div>
        <Controls s={s} sides={sides} />
      </div>
    </div>
  )
}
