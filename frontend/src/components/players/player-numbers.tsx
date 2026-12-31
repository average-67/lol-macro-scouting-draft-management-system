import { type NumberKey, type Player } from '@/api/generated'
import { GapList, type GapItem } from '@/components/shared/gap-list'
import { Block } from '@/components/shared/layout'
import { GREY_UNDER } from '@/lib/stats/shapes'
import { fewNote, gapLine, tip } from '@/lib/stats/tip'
import { unitCount } from '@/lib/text/units'

const one = (v: number) => v.toFixed(1)
const whole = (v: number) => String(Math.round(v))
const part = (v: number) => `${Math.round(100 * v)}%`

const NUMBERS: Record<NumberKey, { label: string; text: (v: number) => string }> = {
  kills: { label: 'Kills a game', text: one },
  deaths: { label: 'Deaths a game', text: one },
  assists: { label: 'Assists a game', text: one },
  gold_per_min: { label: 'Gold a minute', text: whole },
  kill_share: { label: "Part in the team's kills", text: part },
  damage_taken_per_min: { label: 'Damage taken a minute', text: whole },
  enemy_half: { label: 'Time on the enemy half', text: part },
}

type NumbersBlockProps = { p: Player }

const rows = (p: Player): GapItem[] =>
  (p.numbers ?? []).map(({ number, value, league, games }) => {
    const { label, text } = NUMBERS[number]
    return {
      key: number,
      label,
      value,
      league,
      text: text(value),
      leagueText: text(league),
      games: unitCount(games),
      small: games < GREY_UNDER,
      tip: tip(
        `${label}: ${text(value)}`,
        gapLine(value, league, text),
        `From ${unitCount(games)}${fewNote(games)}`,
      ),
    }
  })

export const NumbersBlock = ({ p }: NumbersBlockProps) => (
  <Block
    mark="sword"
    title={`What are ${p.name}'s numbers?`}
    lead="Right of the line: more than the role in the league."
    sub="Means over the games of the window. A record, not a forecast."
  >
    <GapList items={rows(p)} />
  </Block>
)
