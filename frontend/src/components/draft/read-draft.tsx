import type { HabitsOut } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { shareText } from '@/lib/stats/shapes'
import { unitCount } from '@/lib/text/units'
import { fearlessSentence, FearlessStrip } from './draft-calls'
import { entries, GameCards, markFresh } from './game-grid'

type ReadDraftProps = { h: HabitsOut; team: string; name: string }

export function ReadDraft({ h, team, name }: ReadDraftProps) {
  const games = h.by_game_number ?? []
  if (games.length === 0) return null
  return (
    <Block
      mark="sword"
      title={`How does ${name} draft from game 1 to 5?`}
      lead="Gold frame: not seen in the earlier games."
      sub="Most picked and banned in each game of their past series. A record, not a forecast."
    >
      <GameCards
        label={`${name} by game of the series`}
        of={team}
        columns={games.map((g) => ({
          title: `Game ${g.game_number}`,
          note: unitCount(g.games),
        }))}
        rows={[
          { name: 'Other picks', cells: markFresh(games.map((g) => entries(g.top_picks))) },
          {
            name: 'Bans',
            banned: true,
            cells: markFresh(games.map((g) => entries(g.top_bans))),
          },
          { name: 'New picks', cells: games.map((g) => shareText(g.new_picks, 'picks')) },
        ]}
      />
    </Block>
  )
}

export function TopByGame({ h, team, name }: ReadDraftProps) {
  const rows = h.fearless?.champions ?? []
  if (rows.length === 0) return null
  return (
    <Block
      mark="crown"
      title={`Which champions does ${name} want most?`}
      lead={fearlessSentence(rows)}
      sub="Games where the champion was still open. A record, not a forecast."
    >
      <FearlessStrip rows={rows.slice(0, 5)} of={team} />
    </Block>
  )
}
