import type { ReactNode } from 'react'
import type { HistoryParams } from '@/api/generated'
import { GamesPopover } from '@/components/shared/games-popover'
import { useHistoryGames } from '@/hooks/use-history-games'

type HistoryPopoverProps = {
  title: string
  extra?: HistoryParams
  children: ReactNode
}

export function HistoryPopover({ title, extra, children }: HistoryPopoverProps) {
  const { key, load } = useHistoryGames(extra)
  return (
    <GamesPopover key={key} load={load} title={title}>
      {children}
    </GamesPopover>
  )
}
