import { once } from '@/lib/query/query'
import { useState } from 'react'
import { type ChampionEntry, type StepKind, useChampions } from '@/api/generated'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { Series } from '@/hooks/data/use-series'
import { useTheirStep } from '@/hooks/data/use-their-step'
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
import { suggested } from '@/lib/draft/suggested'
import { ok } from '@/lib/query/api'
import { cn } from '@/lib/utils'
import { ChampionGrid } from './champion-grid'
import { EndBar, WhoWon } from './game-end'
import { GameTabs } from './game-tabs'
import { LaneMap } from './lane-map'
import { LockBar } from './lock-bar'
import { PhaseTimeline } from './phase-timeline'
import { Seats, type Turn } from './seats'
import { RoomControls } from './room-controls'
import type { Sides } from './series-setup'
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
          'grid items-center text-kpi font-bold *:[grid-area:1/1] xl:text-page',
          team && TEXT[sideOf(game, team)],
        )}
      >
        <span>{team ? `${name(team)} ${KIND(seq)}s` : `Game ${no}`}</span>
        {[game.blue, game.red].map((slug) => (
          <span key={slug} aria-hidden className="invisible">
            {name(slug)} picks
          </span>
        ))}
      </h2>
      <p className="mb-3 text-label text-muted-foreground">
        {seq
          ? `Step ${seq}/20, phase ${seq <= 12 ? 1 : 2}`
          : isFinished(game) && 'All 20 steps are done'}
      </p>
    </>
  )
}

function useTurn(s: Series, { us, them, auto }: Sides, champions: ChampionEntry[]) {
  const [asked, setAsked] = useState({ at: '', champion: '' })
  const { current } = s
  const no = s.games.length
  const seq = s.live && !isFinished(current) ? current.actions.length + 1 : 0
  const gone = goneOf(s.games)
  const at = `${no}|${seq}`
  const chosen = asked.at === at && !gone.has(asked.champion) ? asked.champion : undefined
  const choose = seq ? (champion: string) => setAsked({ at, champion }) : undefined
  const team = seq ? teamAt(current, seq) : undefined
  const kind: StepKind = KIND(seq)
  const ready = s.board?.state.next?.step === seq && s.board.state.game_number === no
  const o = ready ? s.board?.options : undefined
  const known = (champion?: string | null) => champions.find((c) => c.name === champion)
  const inList = (champion?: string) => o?.options.find((x) => x.champion === champion)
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
  useTheirStep(auto && team === them && o && !s.stale ? at : undefined, () => {
    const first = o && suggested(o).find((x) => !gone.has(x.champion))?.champion
    if (first) lock(first)
    else if (kind === 'ban') s.add({ kind, team: them, champion: null })
  })
  const ours = team === us
  return { seq, team, ours, kind, gone, chosen, choose, o, known, inList, seatFor, lock }
}

type Turns = ReturnType<typeof useTurn>

type CentreProps = {
  s: Series
  sides: Sides
  turn: Turns
  list: ReturnType<typeof useChampions>
  champions: ChampionEntry[]
}

function Centre({ s, sides, turn, list, champions }: CentreProps) {
  const { team, ours, kind, gone, chosen, choose, o, lock } = turn
  const game = s.games[s.shown]
  return (
    <div className="@container order-last col-span-2 flex min-h-0 min-w-0 flex-col gap-3 px-3 pt-4 short:gap-2 xl:order-none xl:col-span-1 xl:px-6 xl:pt-0">
      {team ? (
        <>
          <Suggestions
            o={o}
            champions={champions}
            kind={kind}
            ours={ours}
            side={sideOf(game, team)}
            chosen={chosen}
            onChoose={choose!}
            onLock={lock}
          />
          <ChampionGrid
            champions={champions}
            missing={
              champions.length > 0 ? undefined : list.isFetching ? (
                <Skeleton role="status" aria-label="Loading" className="h-80" />
              ) : (
                <Button onClick={() => void list.refetch()}>Load the champions again</Button>
              )
            }
            gone={gone}
            chosen={chosen}
            onChoose={choose!}
            onLock={lock}
          />
        </>
      ) : (
        <div className="my-auto flex min-h-0 flex-col items-center gap-4 pb-4 text-center xl:pb-0">
          <LaneMap game={game} gameNo={s.shown + 1} roles={s.roles} />
          <WhoWon s={s} sides={sides} />
        </div>
      )}
      {s.err && (
        <div role="alert" className="space-y-2">
          <p className="text-negative">{ERRORS[s.err] ?? 'Could not read the draft.'}</p>
          {!ERRORS[s.err] && <Button onClick={s.retry}>Try again</Button>}
        </div>
      )}
    </div>
  )
}

type FootProps = { s: Series; sides: Sides; turn: Turns; total: number }

function Foot({ s, sides, turn, total }: FootProps) {
  const { team, kind, chosen, known, inList, lock } = turn
  return (
    <div className="items-end gap-3 px-5 pt-3 pb-5 short:pt-1 short:pb-3 max-xl:contents xl:grid xl:grid-cols-[minmax(0,1fr)_16rem_minmax(0,1fr)]">
      <div className="max-xl:order-1 max-xl:p-3">
        <GameTabs s={s} total={total} sides={sides} />
      </div>
      <div className="max-xl:sticky max-xl:bottom-2 max-xl:z-1 max-xl:mx-2 max-xl:rounded-lg max-xl:bg-raised max-xl:p-3 max-xl:shadow-2">
        {team ? (
          <LockBar
            kind={kind}
            chosen={known(chosen)}
            option={inList(chosen)}
            effect={poolEffect(total, s.board?.state.locked.length ?? 0, s.games, s.bestOf)}
            busy={s.stale}
            onLock={() => lock()}
            onSkip={() => s.add({ kind: 'ban', team, champion: null })}
          />
        ) : (
          <EndBar s={s} sides={sides} />
        )}
      </div>
      <RoomControls s={s} sides={sides} />
    </div>
  )
}

type DraftRoomProps = { s: Series; sides: Sides }

export function DraftRoom({ s, sides }: DraftRoomProps) {
  const { us, name, teams } = sides
  const list = useChampions(once)
  const champions = ok(list.data) ?? NONE
  const turn = useTurn(s, sides, champions)
  const { seq, team, kind, chosen, choose, o, known, seatFor } = turn
  const { current } = s
  const game = s.games[s.shown]
  const last = game.actions.findLast((a) => a.champion)
  const shown = chosen ? { champion: chosen, kind } : last
  const win = s.live ? winOf(s.board?.win, sideOf(current, us)) : undefined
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
      className="stage relative isolate mt-(--g) flex min-w-0 flex-col overflow-clip rounded-lg border border-border xl:h-[clamp(calc(35rem*var(--fs,1)),calc(100dvh-15.625rem),60rem)]"
      data-attn="draft-board"
      data-settling={s.stale || undefined}
    >
      <StageArt
        icon={known(shown?.champion ?? o?.options[0]?.champion)?.icon}
        banned={shown?.kind === 'ban'}
        turn={team ? sideOf(current, team) : undefined}
      />
      <WinLine win={win} />
      <div className="grid grid-cols-2 gap-x-3 gap-y-4 px-3 pt-4 xl:grid-cols-[17rem_minmax(0,1fr)_17rem] xl:px-5 xl:pt-5">
        {top('blue')}
        <div className="order-first col-span-2 text-center xl:order-none xl:col-span-1 xl:px-8">
          <Title game={game} no={s.shown + 1} seq={seq} name={name} />
          <PhaseTimeline game={game} next={seq || 21} />
        </div>
        {top('red')}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-2 pt-3 xl:grid-cols-[17rem_minmax(0,1fr)_17rem] xl:pt-4">
        {seats('blue')}
        <Centre s={s} sides={sides} turn={turn} list={list} champions={champions} />
        {seats('red')}
      </div>
      <Foot s={s} sides={sides} turn={turn} total={champions.length} />
    </div>
  )
}
