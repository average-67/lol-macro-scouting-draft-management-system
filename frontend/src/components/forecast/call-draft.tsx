import { useState } from 'react'
import { useChampions } from '@/api/generated'
import type { HistorySeries, ReplayOut, Role } from '@/api/generated'
import { ChampionGrid } from '@/components/draft/champion-grid'
import { StageArt } from '@/components/draft/stage-art'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Holds } from '@/components/shared/holds'
import { Note } from '@/components/shared/layout'
import { Legend } from '@/components/shared/legend'
import { ChampionName } from '@/components/shared/names'
import { type Calls, useCalls } from '@/hooks/use-calls'
import { useLinks } from '@/hooks/use-links'
import { ROLES } from '@/lib/draft/series'
import { type DraftTurn, draftTurns, goneBefore } from '@/lib/draft/turns'
import { earlier } from '@/lib/forecast/earlier'
import { stood } from '@/lib/forecast/miss'
import { APP } from '@/lib/game/app'
import { splashOf } from '@/lib/game/head-art'
import { ok } from '@/lib/query/api'
import { once } from '@/lib/query/query'
import { cn } from '@/lib/utils'
import { CallBar, StepMarks } from './call-bar'
import { DraftSoFar } from './draft-so-far'
import { Mark, Outcome } from './outcome'
import { SeriesEnd } from './series-end'

const art = (name: string) => <ChampionIcon name={name} size={48} className="rounded-md" />

const roleOf = ({ step }: DraftTurn) =>
  step.role ? ` for ${ROLES[step.role as Role].toLowerCase()}` : ''

const asks = (turn: DraftTurn, team: string) =>
  turn.step.kind === 'ban' ? `What does ${team} ban?` : `Who does ${team} pick${roleOf(turn)}?`

const took = (turn: DraftTurn, team: string) =>
  `${team} ${turn.step.kind === 'ban' ? 'banned' : 'picked'}${roleOf(turn)}`

type OurFiveProps = { turn: DraftTurn; className?: string }

const OurFive = ({ turn, className }: OurFiveProps) => (
  <div className={cn('grid gap-2 text-label text-muted-foreground', className)}>
    <p className="flex flex-wrap items-center gap-2">
      Our five:
      {turn.list.map((c) => (
        <ChampionIcon
          key={c}
          name={c}
          size={28}
          className={cn('rounded-md', turn.taken.includes(c) && 'outline-2 outline-positive')}
        />
      ))}
      <span>
        {turn.taken[0]}: {stood(turn.call)}
      </span>
    </p>
    <p className="flex items-center gap-2">
      How often our calls are right
      <Holds kind={turn.step.kind === 'ban' ? 'ban_in_list' : 'pick_in_list'} />
    </p>
  </div>
)

type CallDraftProps = {
  replay: ReplayOut
  series: HistorySeries
  /** every series of the team, newest first */
  matches: HistorySeries[]
  team: string
  teams: readonly [string, string]
  /** the opponent to draft against, once the series is called */
  vs?: string
}

/** A past series of the team, one step at a time: name what it takes, then see it beside our first name and why. */
export function CallDraft({ replay, series, matches, team, teams, vs }: CallDraftProps) {
  const champions = ok(useChampions(once).data) ?? []
  const links = useLinks()
  const turns = draftTurns(replay, series)
  const { turn, ...calls } = useCalls(turns, `${team}|${series.key}`)
  if (!turns.length) return <Note>We made no call on this series.</Note>
  const { said, chosen, choose } = calls
  const why = (t: DraftTurn) => earlier(matches, series.key, t, teams[0])
  const last = said ? turn?.step : turn?.before.findLast((s) => s.champion)
  return (
    <div className="flex h-full flex-col gap-4">
      <StepMarks calls={calls} />
      {turn ? (
        <div className="stage relative isolate flex min-h-[600px] grow flex-col gap-4 overflow-clip rounded-lg border border-border p-4 lg:h-[660px] @3xl:p-6">
          <StageArt
            icon={champions.find((c) => c.name === (chosen ?? last?.champion))?.icon}
            banned={!chosen && last?.kind === 'ban'}
          />
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h3 aria-live="polite" className="text-2xl leading-8 font-bold">
              {asks(turn, teams[0])}
            </h3>
            <p className="text-label text-muted-foreground">
              Game {turn.game}, step {turn.step.step}/20
            </p>
          </div>
          <DraftSoFar
            steps={said ? [...turn.before, turn.step] : turn.before}
            asks={said ? undefined : turn.step.kind}
            teams={teams}
          />
          {said ? (
            <Outcome
              title={took(turn, teams[0])}
              taken={<ChampionName name={turn.taken[0]} />}
              said={[
                { who: 'You said', name: said.name, art: art(said.name), right: said.you },
                {
                  who: `${APP.name} said`,
                  name: turn.list[0],
                  art: art(turn.list[0]),
                  right: said.us,
                },
              ]}
              why={why(turn)}
            >
              <OurFive turn={turn} className="justify-items-center *:justify-center" />
            </Outcome>
          ) : (
            <ChampionGrid
              key={turn.id}
              champions={champions}
              gone={goneBefore(series, turn)}
              chosen={chosen}
              onChoose={choose}
              onLock={calls.call}
            />
          )}
          <CallBar calls={calls} ask="Choose a champion" />
        </div>
      ) : (
        <SeriesEnd
          team={team}
          page="draft"
          plan="Try the draft"
          vs={vs}
          match={links.match(series.key)}
          again={calls.again}
          called={calls.calls.some(Boolean)}
        >
          <Steps turns={turns} calls={calls.calls} team={teams[0]} why={why} />
        </SeriesEnd>
      )}
    </div>
  )
}

type StepsProps = {
  turns: DraftTurn[]
  calls: Calls['calls']
  team: string
  why: (turn: DraftTurn) => string | undefined
}

/** Every step of the series by game, a click for one of them: what our five were, who had named it, and why. */
function Steps({ turns, calls, team, why }: StepsProps) {
  const inList = (t: DraftTurn) => t.list.some((c) => t.taken.includes(c))
  // it opens on the first pick that none of our five named
  const [id, setId] = useState(
    () => (turns.find((t) => t.step.kind === 'pick' && !inList(t)) ?? turns[0]).id,
  )
  const at = turns.findIndex((t) => t.id === id)
  const turn = turns[at]
  const you = calls[at]
  const icon = ok(useChampions(once).data)?.find((c) => c.name === turn.taken[0])?.icon
  const games = [...new Set(turns.map((t) => t.game))]
  return (
    <div className="flex h-full flex-col gap-5">
      <p className="font-medium">
        Our five held {turns.filter(inList).length}/{turns.length} bans and picks of {team}.
      </p>
      <div>
        <Legend
          items={[
            { name: 'In our five', look: 'bg-positive' },
            { name: 'Not in our five', look: 'bg-foreground/25' },
          ]}
        />
        <ol className="grid gap-3">
          {games.map((g) => (
            <li key={g} className="grid gap-1.5 @xl:grid-cols-[4.5rem_1fr] @xl:items-center">
              <span className="font-medium">Game {g}</span>
              <span className="flex flex-wrap gap-1">
                {turns
                  .filter((t) => t.game === g)
                  .map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={t.id === id}
                      aria-label={`${t.step.kind === 'ban' ? 'Ban' : 'Pick'} ${t.taken[0]}, ${inList(t) ? 'in our five' : 'not in our five'}`}
                      onClick={() => setId(t.id)}
                      className="press grid justify-items-center gap-1.5 rounded-md p-1 hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-accent-tint"
                    >
                      <ChampionIcon
                        name={t.taken[0]}
                        size={40}
                        banned={t.step.kind === 'ban'}
                        className="rounded-md"
                      />
                      <span
                        aria-hidden
                        className={cn(
                          'h-1 w-full rounded-full',
                          inList(t) ? 'bg-positive' : 'bg-foreground/25',
                        )}
                      />
                    </button>
                  ))}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <section
        aria-live="polite"
        className="stage relative isolate flex min-h-72 grow flex-wrap content-end items-end gap-x-6 gap-y-3 overflow-clip rounded-lg border border-border p-4 @3xl:p-6"
      >
        {icon && (
          <img
            key={icon}
            src={splashOf(icon)}
            alt=""
            className="stage-in absolute inset-0 -z-20 size-full object-cover object-[50%_20%]"
          />
        )}
        <span className="absolute inset-0 -z-10 bg-linear-to-t from-black/95 from-15% to-transparent to-75%" />
        <div className="min-w-60 flex-1">
          <p className="text-label">
            Game {turn.game}: {took(turn, team)}
          </p>
          <h3 className="font-heading text-[calc(32px*var(--fs,1))] leading-10 font-bold">
            <ChampionName name={turn.taken[0]} />
          </h3>
          <p className="text-pretty">{why(turn)}</p>
          {you && (
            <p className="mt-1 flex items-center gap-1 text-label">
              <Mark right={you.you} /> You said {you.name}
            </p>
          )}
        </div>
        <OurFive turn={turn} />
      </section>
    </div>
  )
}
