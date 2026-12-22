import { ChampionIcon } from '@/components/shared/champion-icon'
import type { GameItem } from '@/lib/text/game-items'

/** One game in GamesBoard: the five champions the team played. */
export const GameTile = ({ g }: { g: GameItem }) => (
  <span className="flex">
    {g.picks.map((c) => (
      <ChampionIcon key={c} name={c} size={22} className="rounded-none" />
    ))}
  </span>
)
