import type { HabitsOut, Share as ShareValue } from '@/api/generated'
import { Block } from '@/components/shared/layout/block'
import { ShareBar } from '@/components/shared/charts/bars'
import { Share } from '@/components/shared/charts/share'
import { unitCount } from '@/lib/text/units'
import { fearlessSentence, FearlessStrip } from './draft-calls'
import { entries, GameCards, markFresh } from './game-grid'

const SHOWN = 5

const NewPicks = ({ share }: { share: ShareValue }) => (
  <span className="flex items-center gap-3">
    <span className="grow">
      <ShareBar share={share} />
    </span>
    <Share share={share} unit="picks" percent compact className="font-label font-bold" />
  </span>
)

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
            cells: markFresh(games.map((g) => entries(g.top_bans))).map((c) => c.slice(0, SHOWN)),
          },
          {
            name: 'New picks',
            cells: games.map((g) => <NewPicks key={g.game_number} share={g.new_picks} />),
          },
        ]}
      />
    </Block>
  )
}

export function TopByGame({ h, team, name }: ReadDraftProps) {
  const rows = (h.fearless?.champions ?? []).slice(0, 5)
  if (rows.length === 0) return null
  return (
    <Block
      mark="crown"
      title={`Which champions does ${name} want most?`}
      lead={fearlessSentence(rows)}
      sub="Games where the champion was still open. Left: they picked or banned it. Right: they did not. The bigger one is filled. A record, not a forecast."
    >
      <FearlessStrip rows={rows} of={team} />
    </Block>
  )
}
