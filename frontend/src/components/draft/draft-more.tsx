import type { ReactNode } from 'react'
import type { Board, HabitsOut, Role } from '@/api/generated'
import { PageFilters } from '@/components/filters/page-filters'
import { Status } from '@/components/page-head/page-head'
import { BanImpact } from '@/components/shared/ban-impact'
import { Bento, Tile } from '@/components/shared/bento'
import { Holds } from '@/components/shared/holds'
import { Block, Note, Seg } from '@/components/shared/layout'
import { usePick } from '@/hooks/use-pick'
import type { Series } from '@/hooks/use-series'
import { goneOf, isFinished, sideOf } from '@/lib/draft/series'
import { unitCount } from '@/lib/text/units'
import { AllOptions } from './all-options'
import { ComfortLeft, LaneAnswers } from './ledger'
import { NextGame } from './next-game'
import { ProvenBans } from './proven-bans'
import { ReadDraft, TopByGame } from './read-draft'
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
}

/** Everything behind the room, one view at a time. */
export function DraftMore(props: DraftMoreProps) {
  const { pick, setPick } = usePick('show')
  const [tab] = TABS.find(([key]) => key === pick) ?? TABS[0]
  const { s, them, name, habits, ours, waiting } = props
  const l = s.ledger
  const views: Record<Tab, () => ReactNode> = {
    habits: () => (
      <>
        {!habits && waiting}
        <Bento page="draft-habits">
          <Tile id="games" span={12}>
            {habits && <ReadDraft h={habits} team={them} name={name(them)} />}
          </Tile>
          <Tile id="wanted" span={8}>
            {habits && <TopByGame h={habits} team={them} name={name(them)} />}
          </Tile>
          <Tile id="proven" span={4}>
            {habits?.fearless && <ProvenBans p={habits.fearless.proven_bans} name={name(them)} />}
          </Tile>
        </Bento>
      </>
    ),
    comfort: () =>
      l && (
        <Bento page="draft-comfort">
          <Tile id="next" span={12}>
            {Object.keys(l.next_game.teams).length > 0 && <NextGame l={l} name={name} />}
          </Tile>
          <Tile id="left" span={12}>
            <ComfortLeft l={l} />
          </Tile>
          {s.games.length > 1 && l.pool_by_game.length > 0 && (
            <Tile id="shrink" span={12}>
              <Block
                mark="crown"
                title="How did the pools shrink?"
                lead="Comfort picks open at the start of each game."
                sub="Each player's pool champions: recent games, weighted."
              >
                <SeriesPools l={l} name={name} />
              </Block>
            </Tile>
          )}
        </Bento>
      ),
    lanes: () => <LaneView {...props} />,
    options: () => <StepView {...props} />,
    series: () =>
      l && (
        <Bento page="draft-series">
          <Tile id="plan" span={12}>
            <SeriesPlan l={l} name={name} />
          </Tile>
          <Tile id="stand" span={12}>
            <Block
              mark="nexus"
              title="How does the series stand?"
              lead="Sides and first picks so far."
              sub="Who has First Selection chooses the side or the pick order."
            >
              <SeriesStart l={l} name={name} />
            </Block>
          </Tile>
        </Bento>
      ),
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
    <Bento page="draft-lanes">
      <Tile id="lanes" span={5}>
        {lanes.length > 0 && <Lanes lanes={lanes} />}
      </Tile>
      <Tile id="answers" span={lanes.length > 0 ? 7 : 12}>
        <Block
          mark="sword"
          title="Who answers each pick?"
          aside={<Holds kind="lane_flag" />}
          lead="Champions expected to lead that lane by 250 gold or more at 15:00."
          sub="From the lane gold of both champions in the role, and their meetings."
        >
          {l && <LaneAnswers l={l} us={us} them={them} />}
        </Block>
      </Tile>
    </Bento>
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
    <Bento page="draft-step">
      <Tile id="options" span={12}>
        <Block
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
      </Tile>
      {open && habits && next.kind === 'ban' && b.state.next_team === us && (
        <Tile id="impact" span={b.win ? 6 : 12}>
          <BanImpact
            champions={habits.champions}
            gone={goneOf(s.games)}
            name={name(them)}
            onBan={add}
          />
        </Tile>
      )}
      {b.win && (
        <Tile id="win" span={6}>
          <Block
            mark="crown"
            title="How did the win chance move?"
            lead={`The chance of ${name(us)} after each step.`}
            sub={
              b.win.draft_change.used
                ? `An estimate from rating, side and picks, the ratings from the games in the rings; picks move it by a little (tested on ${unitCount(b.win.draft_change.games)}).`
                : 'An estimate from rating and side only: the picks do not move it. The ratings come from the games in the rings.'
            }
          >
            <WinSteps win={b.win} side={sideOf(s.current, us)} name={name} />
          </Block>
        </Tile>
      )}
    </Bento>
  )
}
