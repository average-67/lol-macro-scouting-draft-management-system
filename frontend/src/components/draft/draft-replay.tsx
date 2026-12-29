import { useState } from 'react'
import { useHistory, useReplay } from '@/api/generated'
import type { ReplayGame, ReplayOut, ReplayStep } from '@/api/generated'
import { FailedNote } from '@/components/errors/failed-note'
import { Select } from '@/components/filters/filter-panel'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Holds } from '@/components/shared/holds'
import { Block, Note } from '@/components/shared/layout'
import { Legend, Mark } from '@/components/shared/legend'
import { Share } from '@/components/shared/share'
import { Skeleton } from '@/components/ui/skeleton'
import { useTeamList } from '@/hooks/use-teams'
import { firstPicks } from '@/lib/draft/first-picks'
import { ok } from '@/lib/query/api'
import { shortDate } from '@/lib/text/history-text'
import { cn } from '@/lib/utils'

type Marks = ReturnType<typeof firstPicks>
type At = { game: number; step: number }

const SUB =
  'The five names our list gave before each ban and pick, from earlier games only, next to what they took. A gold frame marks a champion the player had not picked for this team before, in 20 or more games here.'

const word = (s: ReplayStep) =>
  s.hit === null ? 'no list' : s.hit ? 'in our list' : 'not in our list'

type StepIconProps = { s: ReplayStep; first: boolean; on: boolean; onClick: () => void }

function StepIcon({ s, first, on, onClick }: StepIconProps) {
  const champion = s.played[0]
  const label = `${s.kind === 'ban' ? 'Ban' : 'Pick'} ${champion ?? 'left empty'}, ${word(s)}${first ? ', first time' : ''}`
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={onClick}
      className={cn(
        'grid justify-items-center gap-1 rounded-md p-1 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring',
        on && 'bg-accent-tint',
      )}
    >
      {champion ? (
        <ChampionIcon
          name={champion}
          size={34}
          banned={s.kind === 'ban'}
          className={cn('rounded-md', first && 'outline-2 outline-gold')}
        />
      ) : (
        <span className="grid size-[34px] place-items-center rounded-md bg-secondary">–</span>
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

type GameRowProps = { g: ReplayGame; marks: Marks; at: At; onStep: (at: At) => void }

function GameRow({ g, marks, at, onStep }: GameRowProps) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
      <span className="w-16 font-medium">Game {g.game_number}</span>
      <span className="flex flex-wrap gap-0.5">
        {g.steps.map((s) => (
          <StepIcon
            key={s.step}
            s={s}
            first={s.kind === 'pick' && marks.has(`${g.game_number}|${s.played[0]}`)}
            on={at.game === g.game_number && at.step === s.step}
            onClick={() => onStep({ game: g.game_number, step: s.step })}
          />
        ))}
      </span>
    </li>
  )
}

type OurListProps = { s: ReplayStep; first?: { player: string; before: number } }

function OurList({ s, first }: OurListProps) {
  return (
    <div className="mt-3 border-t border-border pt-3" aria-live="polite">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="font-medium">
          Our list, {s.kind} step {s.step}
        </span>
        {s.shown.length > 0 ? (
          <span className="flex flex-wrap gap-1.5">
            {s.shown.map((c) => (
              <ChampionIcon
                key={c}
                name={c}
                size={34}
                className={cn('rounded-md', s.hit && !s.played.includes(c) && 'opacity-45')}
              />
            ))}
          </span>
        ) : (
          <span className="text-muted-foreground">none for this step</span>
        )}
        <span>
          They took {s.played[0] ?? 'nothing'}, {word(s)}
        </span>
      </div>
      {first && (
        <p className="mt-2 text-label text-muted-foreground">
          First {s.played[0]} by {first.player} for this team, after {first.before} games here.
        </p>
      )}
    </div>
  )
}

type SeriesReplayProps = { r: ReplayOut; marks: Marks }

function SeriesReplay({ r, marks }: SeriesReplayProps) {
  const [asked, setAsked] = useState<At>()
  const at = asked ?? { game: r.games[0].game_number, step: r.games[0].steps[0].step }
  const step = r.games.find((g) => g.game_number === at.game)?.steps.find((s) => s.step === at.step)
  return (
    <>
      <p className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="font-medium">
          In our list: <Share share={r.hit} unit="bans and picks" percent />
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
      <Legend
        items={[
          { name: 'in our list', look: 'border border-foreground bg-foreground', mark: Mark.dot },
          { name: 'not in it', look: 'border border-foreground', mark: Mark.dot },
        ]}
      />
      <ol className="divide-y divide-border">
        {r.games.map((g) => (
          <GameRow key={g.game_number} g={g} marks={marks} at={at} onStep={setAsked} />
        ))}
      </ol>
      {step && (
        <OurList
          s={step}
          first={step.kind === 'pick' ? marks.get(`${at.game}|${step.played[0]}`) : undefined}
        />
      )}
    </>
  )
}

type DraftReplayProps = { team: string; name: string }

/** A past series of the team, step by step: what our lists said and what it took. */
export function DraftReplay({ team, name }: DraftReplayProps) {
  const teams = useTeamList()
  const [picked, setPicked] = useState<string>()
  const index = useHistory(team, { window: 'all' })
  const matches = ok(index.data)?.matches
  const list = matches?.filter((m) => m.replay) ?? []
  const series = (list.find((m) => m.key === picked) ?? list[0])?.key
  const one = useReplay(team, series ?? '', { query: { enabled: !!series } })
  const replay = ok(one.data)
  return (
    <Block
      className="mt-(--g)"
      mark="sword"
      busy={one.isPlaceholderData}
      title={`Would our lists have been right about ${name}?`}
      lead="Pick a past series, then a step, to see our list for it."
      sub={SUB}
      controls={
        series && (
          <Select
            label="Series"
            value={series}
            required
            options={list.map((m) => ({
              value: m.key,
              label: `${shortDate(m.date)} vs ${teams.name(m.opponent)}`,
            }))}
            onChange={setPicked}
          />
        )
      }
    >
      {index.data && !matches && <FailedNote res={index.data} />}
      {matches && list.length === 0 && <Note>No past series to replay yet.</Note>}
      {(index.isPending || (series && one.isPending)) && (
        <Skeleton role="status" aria-label="Loading" className="late-in h-40" />
      )}
      {one.data && !replay && <FailedNote res={one.data} />}
      {matches && replay && (
        <SeriesReplay key={replay.key} r={replay} marks={firstPicks(matches, replay.key)} />
      )}
    </Block>
  )
}
