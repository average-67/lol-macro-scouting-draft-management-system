import type { ReactNode } from 'react'
import { PlayerFlag } from '@/components/shared/player-flag'

/** A player as the name of a hero, with where they are from. */
type PlayerNameProps = { name: string; children?: ReactNode }

export const PlayerName = ({ name, children = name }: PlayerNameProps) => (
  <span className="flex flex-wrap items-center gap-x-3">
    {children}
    <span className="flex items-center text-section tracking-normal">
      <PlayerFlag handle={name} />
    </span>
  </span>
)
