import type { ReactNode } from 'react'
import type { Board, HabitsOut, Role } from '@/api/generated'
import { PageFilters } from '@/components/filters/page-filters'
import { Status } from '@/components/page-head/page-head'
import { Holds } from '@/components/shared/holds'
import { Block, Note, Seg } from '@/components/shared/layout'
import { usePick } from '@/hooks/use-pick'
import type { Series } from '@/hooks/use-series'
import { goneOf, isFinished, sideOf } from '@/lib/draft/series'
import { unitCount } from '@/lib/text/units'
import { AllOptions } from './all-options'
import { BanEffect } from './ban-effect'
import { EarlyGame } from './early-game'
import { ComfortLeft, LaneAnswers, Plan } from './ledger'
import { PastSeries } from './past-series'
import { ReadDraft } from './read-draft'
import { Replies } from './replies'
import { Lanes, SeriesPlan, SeriesStart } from './series-card'
import { SeriesPools } from './series-pools'
import { WinSteps } from './win-chance'

const TABS = [
  ['habits', 'Their habits'],
  ['comfort', 'Comfort picks'],
  ['lanes', 'Lanes'],
  ['options', 'This step'],
  ['series', 'Series plan'],
  ['past', 'Past series'],
] as const

type Tab = (typeof TABS)[number][0]

type DraftMoreProps = {
  s: Series
  us: string
  them: string
  name: (slug: string) => string
  /** what the opponent does, and what we do */
  habits?: HabitsOut
  ours?: HabitsOut
  /** while their habits load, or why they did not */
  waiting: ReactNode
  window: string
}

/** Everything behind the room, one view at a time. */
export function DraftMore(props: DraftMoreProps) {
  const { pick, setPick } = usePick('show')
  const [tab] = TABS.find(([key]) => key === pick) ?? TABS[0]
  const { s, them, name, habits, ours, waiting, window } = props
  const l = s.ledger
  const views: Record<Tab, () => ReactNode> = {
    habits: () => (
      <>
        {habits ? <ReadDraft h={habits} team={them} name={name(them)} /> : waiting}
        <EarlyGame team={them} name={name(them)} window={window} />
      </>
    ),
    comfort: () =>
      l && (
        <>
          <ComfortLeft l={l} />
          {s.games.length > 1 && l.pool_by_game.length > 0 && (
            <Block
              className="mt-(--g)"
              mark="crown"
              title="How did the pools shrink?"
              lead="Comfort picks open at the start of each game."
              sub="Each player's pool champions: recent games, weighted."
            >
              <SeriesPools l={l} name={name} />
            </Block>
          )}
        </>
      ),
    lanes: () => <LaneView {...props} />,
    options: () => <StepView {...props} />,
    series: () =>
      l && (
        <>
          <SeriesPlan l={l} name={name} />
          <Block
            className="mt-(--g)"
            mark="nexus"
            title="How does the series stand?"
            lead="Sides and first picks so far."
            sub="Who has First Selection chooses the side or the pick order."
          >
            <SeriesStart l={l} name={name} />
          </Block>
        </>
      ),
    past: () => <PastSeries team={them} name={name(them)} window={window} />,
  }
  return (
    <div data-settling={s.stale || s.ledgerStale || undefined}>
      <PageFilters
        keys={['window']}
        answer={ours}
        actions={
          <Seg
            label="Show"
            value={tab}
            options={TABS}
            onChange={(t) => setPick(t === TABS[0][0] ? undefined : t)}
          />
        }
      />
      {views[tab]() ?? <Status pending={!s.err} />}
    </div>
  )
}

function LaneView({ s, us, them }: DraftMoreProps) {
  const lanes = s.board?.lanes ?? []
  const l = s.ledger
  return (
    <>
      {lanes.length > 0 && <Lanes lanes={lanes} />}
      {l && <Plan l={l} us={us} />}
      <Block
        className="mt-(--g)"
        mark="sword"
        title="Who answers each pick?"
        aside={<Holds kind="lane_flag" />}
        lead="Champions expected to lead that lane by 250 gold or more at 15:00."
        sub="From the lane gold of both champions in the role, and their meetings."
      >
        {l && <LaneAnswers l={l} us={us} them={them} />}
      </Block>
    </>
  )
}

type StepListProps = { b: Board; us: string; them: string; onAdd: Series['add'] }

function StepList({ b, us, them, onAdd }: StepListProps) {
  const of = b.state.next_team
  if (!of) return null
  return (
    <>
      <AllOptions b={b} teams={{ of, vs: of === us ? them : us }} onAdd={onAdd} />
      {b.options && <Replies o={b.options} of={of} />}
    </>
  )
}

function StepView({ s, us, them, name, habits }: DraftMoreProps) {
  const b = s.board
  const next = b?.state.next
  if (!b) return null
  const open = s.live && !isFinished(s.current) && next && b.options
  const add = (champion: string, role?: Role | null) =>
    next && b.state.next_team && s.add({ kind: next.kind, team: b.state.next_team, champion }, role)
  const w = b.window
  return (
    <>
      <Block
        className="mt-(--g)"
        mark="sword"
        title="What are all the options for this step?"
        aside={open && <Holds kind={open.kind === 'pick' ? 'pick_in_list' : 'ban_in_list'} />}
        lead={
          w
            ? `From each team's latest ${w.team_games} games, each player's latest ${w.player_games} and the league's latest ${w.league_games}.`
            : 'From the latest games.'
        }
        sub={
          open
            ? `Step ${next.step}, ${b.state.next_team === us ? 'our options, best first' : 'a forecast of what they will do, from their counted habits'}. A click takes the champion.`
            : ''
        }
      >
        {open ? (
          <StepList b={b} us={us} them={them} onAdd={s.add} />
        ) : (
          <Note>This draft is done.</Note>
        )}
      </Block>
      {open && habits && next.kind === 'ban' && b.state.next_team === us && (
        <BanEffect
          champions={habits.champions}
          gone={goneOf(s.games)}
          name={name(them)}
          onBan={add}
        />
      )}
      {b.win && (
        <Block
          className="mt-(--g)"
          mark="crown"
          title="How did the win chance move?"
          lead={`The chance of ${name(us)} after each step.`}
          sub={
            b.win.draft_change.used
              ? `An estimate from rating, side and picks; picks move it by a little (tested on ${unitCount(b.win.draft_change.games)}).`
              : 'An estimate from rating and side only: the picks do not move it.'
          }
        >
          <WinSteps win={b.win} side={sideOf(s.current, us)} />
        </Block>
      )}
    </>
  )
}
