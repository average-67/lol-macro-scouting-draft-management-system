import type { HabitsOut, Share as ShareValue } from '@/api/generated'
import { Block } from '@/components/shared/layout/block'
import { BarList, ShareBar } from '@/components/shared/charts/bars'
import { Share } from '@/components/shared/charts/share'
import { useAccuracyRow } from '@/hooks/data/use-accuracy'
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
      title={`${name} drafts by game`}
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
  const tested = useAccuracyRow('proven_bans')
  const rows = (h.fearless?.champions ?? []).slice(0, 5)
  const aimed = h.fearless?.proven_bans
  if (rows.length === 0) return null
  return (
    <Block
      mark="crown"
      title={`${name} priority champions`}
      lead={fearlessSentence(rows)}
      sub="Games where the champion was still open. Left: they picked or banned it. Right: they did not. The bigger one is filled. A record, not a forecast."
    >
      <FearlessStrip rows={rows} of={team} />
      {aimed && aimed.team.total > 0 && (
        <div className="mt-4">
          <BarList
            unit="bans"
            items={[
              {
                key: 'aimed',
                label: 'Bans aimed at comfort picks',
                hint: 'Bans on the champions the other lineup plays most, from the latest games of each player before that day.',
                share: aimed.team,
                ref: aimed.league,
                test: { row: tested },
              },
            ]}
          />
        </div>
      )}
    </Block>
  )
}
