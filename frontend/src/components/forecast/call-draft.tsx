import { useChampions } from '@/api/generated'
import type { HistorySeries, ReplayOut, Role } from '@/api/generated'
import { ChampionGrid } from '@/components/draft/champion-grid'
import { StageArt } from '@/components/draft/stage-art'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Holds } from '@/components/shared/holds'
import { Note } from '@/components/shared/layout'
import { ChampionName } from '@/components/shared/names'
import { useCalls } from '@/hooks/use-calls'
import { useLinks } from '@/hooks/use-links'
import { ROLES } from '@/lib/draft/series'
import { type DraftTurn, draftTurns, goneBefore } from '@/lib/draft/turns'
import { APP } from '@/lib/game/app'
import { ok } from '@/lib/query/api'
import { once } from '@/lib/query/query'
import { CallBar } from './call-bar'
import { DraftSoFar } from './draft-so-far'
import { Outcome } from './outcome'
import { ScoreLine } from './score-line'

const art = (name: string) => <ChampionIcon name={name} size={72} className="rounded-lg" />

const asks = ({ step }: DraftTurn, team: string) =>
  step.kind === 'ban'
    ? `What does ${team} ban?`
    : `Who does ${team} pick${step.role ? ` for ${ROLES[step.role as Role].toLowerCase()}` : ''}?`

type CallDraftProps = {
  replay: ReplayOut
  series: HistorySeries
  teams: readonly [string, string]
}

/** A past series of the team, one step at a time: name what it takes, then see it beside our first name. */
export function CallDraft({ replay, series, teams }: CallDraftProps) {
  const champions = ok(useChampions(once).data) ?? []
  const links = useLinks()
  const turns = draftTurns(replay, series)
  const { turn, ...calls } = useCalls(replay.key, turns)
  if (!turn) return <Note>We made no call on this series.</Note>
  const { open, said, chosen, choose } = calls
  const { step, taken, list } = turn
  const last = open ? turn.before.findLast((s) => s.champion) : step
  const named = (name: string) => (calls.over ? <ChampionName name={name} /> : name)
  return (
    <>
      <ScoreLine {...calls.score} unit="steps" left={turns.length} />
      <div
        data-game="lol"
        className="stage relative isolate mt-4 flex min-h-[600px] flex-col gap-4 overflow-clip rounded-lg border border-border p-4 lg:h-[clamp(600px,calc(100dvh-32px),760px)] lg:p-6"
      >
        <StageArt
          icon={champions.find((c) => c.name === last?.champion)?.icon}
          banned={last?.kind === 'ban'}
        />
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h3 aria-live="polite" className="text-2xl leading-8 font-bold">
            {asks(turn, teams[0])}
          </h3>
          <p className="text-label text-muted-foreground">
            Game {turn.game}, step {step.step} of 20. Call {calls.no} of {turns.length}
          </p>
        </div>
        <DraftSoFar
          steps={open ? turn.before : [...turn.before, step]}
          asks={open ? step.kind : undefined}
          teams={teams}
        />
        {open ? (
          <ChampionGrid
            key={turn.id}
            champions={champions}
            gone={goneBefore(series, turn)}
            chosen={chosen}
            onChoose={choose}
            onLock={calls.call}
          />
        ) : (
          <Outcome
            said={[
              { who: 'You said', name: named(said), art: art(said), right: taken.includes(said) },
              {
                who: `${APP.name} said`,
                name: named(list[0]),
                art: art(list[0]),
                right: taken.includes(list[0]),
              },
              { who: `${teams[0]} took`, name: named(taken[0]), art: art(taken[0]) },
            ]}
          >
            <p className="flex flex-wrap items-center justify-center gap-2 text-label text-muted-foreground">
              Our five:
              {list.map((c) => (
                <ChampionIcon key={c} name={c} size={28} className="rounded-md" />
              ))}
              <Holds kind={step.kind === 'ban' ? 'ban_in_list' : 'pick_in_list'} />
            </p>
          </Outcome>
        )}
        <CallBar calls={calls} ask="Choose a champion" match={links.match(series.key)} />
      </div>
    </>
  )
}
