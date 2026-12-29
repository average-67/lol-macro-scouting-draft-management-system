import { PlayerFlag, PlayerRegion } from '@/components/shared/player-flag'

/** A player as the name of a hero, with where they are from. */
export const PlayerName = ({ name }: { name: string }) => (
  <span className="flex flex-wrap items-center gap-x-3">
    {name}
    <span className="flex items-center text-section tracking-normal">
      <PlayerFlag handle={name} />
      <PlayerRegion handle={name} />
    </span>
  </span>
)
