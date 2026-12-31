import type { ReactNode } from 'react'
import { PlayerFlag } from '@/components/shared/pictures/player-flag'

type PlayerNameProps = { name: string; children?: ReactNode }

export const PlayerName = ({ name, children = name }: PlayerNameProps) => (
  <span className="flex flex-wrap items-center gap-x-3">
    {children}
    <span className="flex items-center text-section tracking-normal">
      <PlayerFlag handle={name} />
    </span>
  </span>
)
