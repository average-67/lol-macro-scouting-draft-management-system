import type { PlayersOut } from '@/api/generated'
import { BeforeBlock, PlayerCard, TraitsBlock } from '@/components/players/player-card'
import { Bento, Tile } from '@/components/shared/bento'
import { ChampionIcon } from '@/components/shared/champion-icon'
import type { Line } from '@/components/shared/layout'
import { Share } from '@/components/shared/share'
import { PickTiles } from '@/components/shared/pick-tiles'
import { Card } from '@/components/ui/card'
import { VerdictLines } from '@/components/shared/verdict-lines'
import { isSmall, percentOf, solid, xOfN } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'
import { usePick } from '@/hooks/use-pick'

/** The champion a player leaves on the table least often. */
const surest = (p: PlayersOut) =>
  p.players
    .flatMap((pl) =>
      pl.champions.flatMap(({ champion, open_picked: taken }) =>
        taken && solid(taken) && percentOf(taken) >= 50
          ? [{ player: pl.name.trim(), champion, taken }]
          : [],
      ),
    )
    .sort((a, b) => percentOf(b.taken) - percentOf(a.taken) || b.taken.total - a.taken.total)[0]

function verdict(p: PlayersOut): Line[] {
  const rookies = p.players.filter((pl) => pl.rookie)
  const thin = p.players.filter((pl) => isSmall(pl.played))
  const items: Line[] = []
  const sure = surest(p)
  if (sure)
    items.push({
      lead: `${sure.player} takes ${sure.champion} when it is open.`,
      rest: <Share share={sure.taken} unit="games" percent />,
    })
  if (rookies.length > 0)
    items.push({
      lead: `${rookies.map((r) => r.name).join(', ')} ${rookies.length > 1 ? 'are' : 'is'} new to pro.`,
      rest: 'Expect picks outside the shown pool.',
    })
  if (thin.length > 0)
    items.push({
      lead: `Few games on ${thin.map((t) => t.name).join(', ')}.`,
      rest: 'Fewer than 8: no verdict from them.',
    })
  return items
}

export function Body({ players: p }: { players: PlayersOut }) {
  const { pick: asked, setPick: setAsked } = usePick('player')
  const open = p.players.find((x) => x.name === asked) ?? p.players[0]
  return (
    <>
      <VerdictLines lines={verdict(p)} />
      <Card className="mt-(--g) p-3">
        <PickTiles
          beside
          label="Players"
          value={open?.name}
          onPick={setAsked}
          tiles={p.players.map((pl) => ({
            key: pl.name,
            name: pl.name,
            image: pl.champions[0] && <ChampionIcon name={pl.champions[0].champion} size={72} />,
            note: (
              <>
                {capitalise(pl.role ?? 'player')}
                <br />
                {xOfN(pl.played)}
              </>
            ),
          }))}
        />
      </Card>
      {open && (
        <Bento page="players">
          <Tile id="player" span={open.before?.length ? 8 : 12}>
            <PlayerCard key={open.name} p={open} />
          </Tile>
          {!!open.before?.length && (
            <Tile id="before" span={4}>
              <BeforeBlock key={open.name} p={open} />
            </Tile>
          )}
          {!!open.traits?.length && (
            <Tile id="traits" span={12}>
              <TraitsBlock p={open} />
            </Tile>
          )}
        </Bento>
      )}
      {p.also_played.length > 0 && (
        <p className="mt-3 text-label text-faint">
          Also played in their last five games: {p.also_played.map((a) => a.name).join(', ')}
        </p>
      )}
    </>
  )
}
