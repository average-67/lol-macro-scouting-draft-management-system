import type { ReactNode } from 'react'
import type { CountsWindow } from '@/api/generated'
import { Seg } from '@/components/shared/layout'
import { Select } from '@/components/filters/filter-panel'
import type { Series } from '@/hooks/use-series'
import type { BestOf } from '@/lib/draft/series'
import type { TeamOption } from '@/lib/teams/team-option'

export type Sides = {
  us: string
  them: string
  teams: TeamOption[]
  name: (slug: string) => string
  onUs: (slug: string) => void
  onThem: (slug: string) => void
}

function Pair({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      {label}
      {children}
    </div>
  )
}

type TeamFieldsProps = { sides: Sides; locked?: boolean }

export function TeamFields({ sides, locked }: TeamFieldsProps) {
  const { us, them, teams } = sides
  const options = (other: string) =>
    teams.filter((t) => t.slug !== other).map((t) => ({ value: t.slug, label: t.name }))
  return (
    <>
      <Pair label="Us">
        <Select
          label="Us"
          any="Pick a team"
          required
          value={us}
          options={options(them)}
          disabled={locked}
          describedBy="draft-lock"
          onChange={sides.onUs}
        />
      </Pair>
      <Pair label="Them">
        <Select
          label="Them"
          any="Pick a team"
          required
          value={them}
          options={options(us)}
          disabled={locked}
          describedBy="draft-lock"
          onChange={sides.onThem}
        />
      </Pair>
    </>
  )
}

export function SampleNote({ w }: { w?: CountsWindow | null }) {
  return (
    <p data-sample className="basis-full text-label text-muted-foreground">
      The record and the Fearless history count these games.
      {w &&
        ` The draft lists count each team's latest ${w.team_games} games, each player's latest ${w.player_games} and the league's latest ${w.league_games}.`}
    </p>
  )
}

function LockNote({ s }: { s: Series }) {
  if (!s.started) return null
  return (
    <p id="draft-lock" className="mt-1.5 basis-full text-label text-faint">
      {s.games.length > 1 ? 'Us, Them and Series are locked' : 'Us and Them are locked'}: the draft
      has started.
      {s.current.actions.length > 0 && ' Blue side and Picks first are locked for this game.'} Start
      over to change.
    </p>
  )
}

export function SeriesControls({ s, sides }: { s: Series; sides: Sides }) {
  const { us, them, name } = sides
  const teams = [us, them].map((t) => [t, name(t)] as const)
  const sideLocked = s.current.actions.length > 0
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-label text-muted-foreground">
        <TeamFields sides={sides} locked={s.started} />
        <Pair label="Series">
          <Seg
            label="Series"
            value={String(s.bestOf)}
            disabled={s.games.length > 1}
            describedBy="draft-lock"
            onChange={(v) => s.setBestOf(Number(v) as BestOf)}
            options={[1, 3, 5].map((n) => [String(n), `Best of ${n}`] as const)}
          />
        </Pair>
        <Pair label="Blue side">
          <Seg
            label="Blue side"
            value={s.current.blue}
            disabled={sideLocked}
            describedBy="draft-lock"
            onChange={(v) => s.setCurrent({ blue: v, red: v === us ? them : us })}
            options={teams}
          />
        </Pair>
        <Pair label="Picks first">
          <Seg
            label="Picks first"
            value={s.current.first_pick}
            disabled={sideLocked}
            describedBy="draft-lock"
            onChange={(v) => s.setCurrent({ first_pick: v })}
            options={teams}
          />
        </Pair>
      </div>
      <div className="flex gap-2 text-label">
        <button
          type="button"
          className="rounded-md border border-input px-2.5 py-1 row-live disabled:opacity-40"
          disabled={!s.started}
          onClick={s.undo}
        >
          Undo
        </button>
        <button
          type="button"
          className="rounded-md border border-input px-2.5 py-1 row-live"
          onClick={s.reset}
        >
          Start over
        </button>
      </div>
      <LockNote s={s} />
    </>
  )
}
