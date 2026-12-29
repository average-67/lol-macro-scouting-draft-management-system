import { type ReplayStep, StepKind, useHistory, useReplay } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { GoPicture } from '@/components/shared/go'
import { Holds } from '@/components/shared/holds'
import { Note } from '@/components/shared/layout'
import { Legend, Mark } from '@/components/shared/legend'
import { Share } from '@/components/shared/share'
import { Skeleton } from '@/components/ui/skeleton'
import { useLinks } from '@/hooks/use-links'
import { usePick } from '@/hooks/use-pick'
import { firstPicks } from '@/lib/draft/first-picks'
import { WindowKind } from '@/lib/nav/window'
import { ok } from '@/lib/query/api'
import { cn } from '@/lib/utils'
import { ChampionName, PlayerName, TeamName } from '@/components/shared/names'
import type { MatchPartProps } from './part'

type FirstPick = { player: string; before: number }

const LEGEND = [
  { name: 'in our list', look: 'border border-foreground bg-foreground', mark: Mark.dot },
  { name: 'not in it', look: 'border border-foreground', mark: Mark.dot },
  { name: 'first time for the player', look: 'border-2 border-gold' },
]

const word = (s: ReplayStep) => {
  if (s.hit === null) return 'no list'
  return s.hit ? 'in our list' : 'not in our list'
}

type StepIconProps = { s: ReplayStep; first: boolean; on: boolean; onClick: () => void }

function StepIcon({ s, first, on, onClick }: StepIconProps) {
  const champion = s.played[0]
  const kind = s.kind === StepKind.ban ? 'Ban' : 'Pick'
  const label = `${kind} ${champion ?? 'left empty'}, ${word(s)}${first ? ', first time' : ''}`
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={onClick}
      className={cn(
        'grid min-w-11 justify-items-center gap-1 rounded-md border border-border p-1 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring',
        on && 'border-brand bg-accent-tint',
      )}
    >
      {champion ? (
        <ChampionIcon
          name={champion}
          size={34}
          banned={s.kind === StepKind.ban}
          className={cn('rounded-md', first && 'outline-2 outline-gold')}
        />
      ) : (
        <span className="grid size-[34px] place-items-center rounded-md bg-secondary">—</span>
      )}
      <span
        aria-hidden
        className={cn(
          'size-2 rounded-full border border-foreground',
          s.hit && 'bg-foreground',
          s.hit === null && 'invisible',
        )}
      />
    </button>
  )
}

type OurListProps = { s: ReplayStep; team: string; first?: FirstPick }

function OurList({ s, team, first }: OurListProps) {
  const links = useLinks()
  const taken = s.played[0]
  return (
    <div className="mt-3 border-t border-border pt-3" aria-live="polite">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="font-medium">
          Our list, {s.kind} step {s.step}
        </span>
        {s.shown.length > 0 ? (
          <span className="flex flex-wrap gap-1.5">
            {s.shown.map((c) => {
              const icon = (
                <ChampionIcon
                  name={c}
                  size={34}
                  className={cn('rounded-md', c === taken && 'outline-2 outline-foreground')}
                />
              )
              return (
                <GoPicture key={c} go={c === taken ? undefined : links.champion(c)} label={c}>
                  {icon}
                </GoPicture>
              )
            })}
          </span>
        ) : (
          <span className="text-muted-foreground">none for this step</span>
        )}
        <span>
          <TeamName slug={team} /> took{' '}
          {taken ? <ChampionName name={taken} of={team} /> : 'nothing'}, {word(s)}
        </span>
      </div>
      {first && (
        <p className="mt-2 text-label text-muted-foreground">
          First {taken} by <PlayerName name={first.player} of={team} /> for this team, after{' '}
          {first.before} games here.
        </p>
      )}
    </div>
  )
}

function Replayed({ s, game, team }: MatchPartProps) {
  const { pick, setPick } = usePick('step')
  const matches = ok(useHistory(team, { window: WindowKind.all }).data)?.matches
  const q = useReplay(team, s.key)
  if (q.isPending) return <Skeleton role="status" aria-label="Loading" className="late-in h-40" />
  const r = ok(q.data)
  if (!r) return q.data && <FailedNote res={q.data} />
  const steps = r.games.find((g) => g.game_number === game.game_number)?.steps ?? []
  if (steps.length === 0) return <Note>The lists for this game are not in the data.</Note>
  const marks = firstPicks(matches ?? [], s.key)
  const firstOf = (x: ReplayStep) =>
    x.kind === StepKind.pick ? marks.get(`${game.game_number}|${x.played[0]}`) : undefined
  const asked = steps.find((x) => String(x.step) === pick)
  const step = asked ?? steps[0]
  return (
    <>
      <p className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="font-medium">
          In our list over the whole match: <Share share={r.hit} unit="bans and picks" percent />
        </span>
        <span className="flex gap-3 text-label text-muted-foreground">
          <span>
            Ban list: <Holds kind="ban_in_list" />
          </span>
          <span>
            Pick list: <Holds kind="pick_in_list" />
          </span>
        </span>
      </p>
      <Legend items={LEGEND} />
      <div className="flex flex-wrap gap-1">
        {steps.map((x) => (
          <StepIcon
            key={x.step}
            s={x}
            first={!!firstOf(x)}
            on={step.step === x.step}
            onClick={() => setPick(String(x.step))}
          />
        ))}
      </div>
      {pick && !asked && <Note>Step {pick} is not in the data for this game.</Note>}
      <OurList s={step} team={team} first={firstOf(step)} />
    </>
  )
}

export function Calls(p: MatchPartProps) {
  if (!p.s.replay) return <Note>No lists were scored for this match.</Note>
  return <Replayed key={`${p.s.key}-${p.game.game_number}`} {...p} />
}
