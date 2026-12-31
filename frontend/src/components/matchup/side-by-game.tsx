import type { MatchupOut, Share } from '@/api/generated'
import { Block } from '@/components/shared/layout/block'
import { Legend } from '@/components/shared/charts/legend'
import { Counts, NAME_CELL, type Pair } from '@/components/shared/charts/pair-counts'
import { Table } from '@/components/ui/table'
import { tipOn } from '@/lib/app/tips/tips'
import { cellCard, type HalfTips, shareCard } from '@/lib/stats/tip-cards'
import { cn } from '@/lib/utils'

const SIDES =
  '[--chart-1:var(--rift-blue)] [--chart-2:oklch(from_var(--rift-red)_calc(l-0.08)_calc(c*1.5)_h)] [--fill-right:60%]'
const PICKS = '[--chart-2:var(--kind-flash)] [--fill-right:55%]'

const pairOf = (left: Share): Pair => ({
  left,
  right: { count: left.total - left.count, total: left.total },
})

const sidesOf = (red: Share): Pair => {
  const { left, right } = pairOf(red)
  return { left: right, right: left }
}

const LEGEND = [
  { name: 'Blue', look: 'bg-rift-blue' },
  { name: 'Red', look: 'bg-rift-red' },
  { name: '1st pick', look: 'bg-chart-1' },
  { name: '2nd pick', look: 'bg-(--kind-flash)' },
]

type CellProps = { pair: Pair; names: [left: string, right: string]; look: string }

function Cell({ pair, names, look }: CellProps) {
  const tips: HalfTips = [shareCard(names[0], pair.left), shareCard(names[1], pair.right)]
  return (
    <td
      tabIndex={0}
      {...tipOn(cellCard(tips))}
      className={cn(
        'relative h-14 border-t px-0.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
        look,
      )}
    >
      <Counts {...pair} tips={tips} beside={false} narrow filled />
    </td>
  )
}

type SideByGameProps = { m: MatchupOut; opponent: string }

export function SideByGame({ m, opponent }: SideByGameProps) {
  return (
    <Block
      mark="sword"
      title={`${opponent}, game by game`}
      lead="Number of games with each start."
      sub="Their side and pick order, over every series of theirs in this window."
    >
      <Legend items={LEGEND} />
      <Table label="Side and first pick by game">
        <thead>
          <tr>
            <th scope="col" className={NAME_CELL}>
              Game
            </th>
            <th scope="col" className="px-2">
              Side
            </th>
            <th scope="col" className="px-2">
              Pick order
            </th>
          </tr>
        </thead>
        <tbody>
          {m.side_by_game.map((g) => (
            <tr key={g.game_number}>
              <th scope="row" className={cn(NAME_CELL, 'border-t')}>
                Game {g.game_number}
              </th>
              <Cell pair={sidesOf(g.side)} names={['On blue', 'On red']} look={SIDES} />
              <Cell
                pair={pairOf(g.first_pick)}
                names={['Picked first', 'Picked second']}
                look={PICKS}
              />
            </tr>
          ))}
        </tbody>
      </Table>
    </Block>
  )
}
