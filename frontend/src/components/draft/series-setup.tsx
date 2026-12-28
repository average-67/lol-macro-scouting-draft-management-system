import { Settings2 } from 'lucide-react'
import { Popover } from 'radix-ui'
import type { ReactNode } from 'react'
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
  /** they take their steps from our lists */
  auto?: boolean
  onAuto?: (auto: boolean) => void
}

function Pair({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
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
          onChange={sides.onThem}
        />
      </Pair>
    </>
  )
}

function LockNote({ s }: { s: Series }) {
  if (!s.started) return null
  return (
    <p id="draft-lock" className="text-faint">
      {s.games.length > 1 ? 'Us, Them and Series are locked' : 'Us and Them are locked'}: the draft
      has started.
      {s.current.actions.length > 0 && ' Blue side and Picks first are locked for this game.'} Start
      over to change.
    </p>
  )
}

/** Who plays, how many games, who is on blue and who picks first: one button that says it, and opens it. */
export function SeriesSetup({ s, sides }: { s: Series; sides: Sides }) {
  const { us, them, name } = sides
  const teams = [us, them].map((t) => [t, name(t)] as const)
  const sideLocked = s.current.actions.length > 0
  return (
    <Popover.Root>
      <Popover.Trigger className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-card px-3 text-label font-medium hover:border-brand focus-visible:outline-2 focus-visible:outline-ring">
        <Settings2 aria-hidden className="size-4 text-faint" />
        Best of {s.bestOf}, {name(s.current.blue)} on blue
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          collisionPadding={12}
          aria-label="Series"
          className="z-20 grid w-[min(24rem,calc(100vw-24px))] gap-3 rounded-lg border border-border bg-popover p-4 text-label text-muted-foreground shadow-3"
        >
          <TeamFields sides={sides} locked={s.started} />
          <fieldset disabled={s.games.length > 1} aria-describedby="draft-lock">
            <Seg
              label="Series"
              value={String(s.bestOf)}
              onChange={(v) => s.setBestOf(Number(v) as BestOf)}
              options={[1, 3, 5].map((n) => [String(n), `Best of ${n}`] as const)}
            />
          </fieldset>
          <fieldset disabled={sideLocked} aria-describedby="draft-lock">
            <Seg
              label="Blue side"
              value={s.current.blue}
              onChange={(v) => s.setCurrent({ blue: v, red: v === us ? them : us })}
              options={teams}
            />
          </fieldset>
          <fieldset disabled={sideLocked} aria-describedby="draft-lock">
            <Seg
              label="Picks first"
              value={s.current.first_pick}
              onChange={(v) => s.setCurrent({ first_pick: v })}
              options={teams}
            />
          </fieldset>
          <LockNote s={s} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
