import type { PlayersOut } from '@/api/generated'
import {
  AlsoPlays,
  BeforeBlock,
  PlayerHero,
  PoolBlock,
  TraitsBlock,
} from '@/components/players/player-card'
import { Bento, Tile } from '@/components/shared/bento'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { PickTiles } from '@/components/shared/pick-tiles'
import { usePick } from '@/hooks/use-pick'
import { xOfN } from '@/lib/stats/shapes'
import { capitalise } from '@/lib/text/format'

const TILES = 2 // champions beside the hero

export function Body({ players: p }: { players: PlayersOut }) {
  const { pick: asked, setPick: setAsked } = usePick('player')
  const open = p.players.find((x) => x.name === asked) ?? p.players[0]
  const [main, ...others] = open?.champions.filter((c) => c.games.count > 0) ?? []
  const also = others.slice(0, TILES)
  const rest = others.slice(TILES)
  const before = !!open?.before?.length
  return (
    <>
      <div className="mt-(--g)">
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
      </div>
      {open && (
        <Bento page="players">
          <Tile id="answer" span={also.length ? 8 : 12} tall narrow="row">
            <PlayerHero key={open.name} p={open} main={main} />
          </Tile>
          {also.map((c, i) => (
            <Tile key={c.champion} id={`champion-${i + 2}`} span={4} tall={also.length === 1}>
              <AlsoPlays c={c} />
            </Tile>
          ))}
          {rest.length > 0 && (
            <Tile id="pool" span={before ? 7 : 12}>
              <PoolBlock key={open.name} p={open} list={rest} />
            </Tile>
          )}
          {before && (
            <Tile id="before" span={rest.length ? 5 : 12}>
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
