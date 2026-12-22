import type { HabitsOut } from '@/api/generated'
import { Block } from '@/components/shared/layout'
import { RepeatsList } from '@/components/start/repeats'
import { GamesOf } from '@/hooks/use-history-games'
import { windowKey, windowLabel } from '@/lib/nav/window'
import { xOfN } from '@/lib/stats/count'
import { gamesLabel } from '@/lib/text/format'
import { fearlessSentence, FearlessStrip } from './draft-calls'
import { entries, GameGrid, markFresh } from './game-grid'

type ReadDraftProps = { h: HabitsOut; team: string; name: string }

export function ReadDraft({ h, team, name }: ReadDraftProps) {
  const games = h.by_game_number ?? []
  const rows = h.fearless?.champions ?? []
  return (
    <section aria-labelledby="read-draft" className="mt-6 grid gap-(--g)">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 id="read-draft" className="text-section font-semibold">
          How does {name} draft?
        </h2>
        <p className="text-label text-muted-foreground">
          {windowLabel(h.window)}, {gamesLabel(h.games)}
        </p>
      </div>
      <GamesOf value={{ team, window: windowKey(h.window) }}>
        <RepeatsList h={h} limit={4} />
      </GamesOf>
      {games.length > 0 && (
        <Block
          title="How does it change from game 1 to 5?"
          sub="Most picked and banned in each game of their past series. A gold frame marks a champion missing from the earlier games. A record, not a forecast."
        >
          <GameGrid
            label={`${name} by game of the series`}
            columns={games.map((g) => ({
              title: `Game ${g.game_number}`,
              note: gamesLabel(g.games),
            }))}
            rows={[
              { name: 'Picks', cells: markFresh(games.map((g) => entries(g.top_picks))) },
              {
                name: 'Bans',
                banned: true,
                cells: markFresh(games.map((g) => entries(g.top_bans))),
              },
              { name: 'New picks', cells: games.map((g) => xOfN(g.new_picks, 'picks')) },
            ]}
          />
          {rows.length > 0 && (
            <div className="mt-4 border-t border-border pt-4">
              <p className="mb-3 text-muted-foreground">{fearlessSentence(rows)}</p>
              <FearlessStrip rows={rows.slice(0, 5)} />
            </div>
          )}
        </Block>
      )}
    </section>
  )
}
