import type { ReactNode } from 'react'
import { HEAD_FLAG, PlayerFlag } from '@/components/shared/pictures/player-flag'

type PlayerNameProps = { name: string; children?: ReactNode }

export const PlayerName = ({ name, children = name }: PlayerNameProps) => (
  <span className="flex items-center gap-x-3">
    <PlayerFlag handle={name} className={HEAD_FLAG} />
    <span className="min-w-0">{children}</span>
  </span>
)
