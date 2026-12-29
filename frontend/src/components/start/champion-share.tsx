import type { HistoryHow, Share } from '@/api/generated'
import { ICON_SIZE, type IconShare } from '@/components/shared/icon-shares'
import { ChampionIcon } from '@/components/shared/champion-icon'
import type { Go } from '@/lib/nav/go'
import { againstLine, gamesLine, tip } from '@/lib/stats/tip'

const VERB: Record<Exclude<HistoryHow, 'first_clear'>, string> = {
  picked: 'Picked',
  banned: 'Banned',
  first_picked: 'First picked',
  banned_against: 'Banned against them',
}

type ChampionShare = {
  champion: string
  share: Share
  league?: Share
  how: keyof typeof VERB
  link?: Go
}

export const championShare = ({
  champion,
  share,
  league,
  how,
  link,
}: ChampionShare): IconShare => ({
  key: champion,
  icon: <ChampionIcon name={champion} size={ICON_SIZE} />,
  name: champion,
  share,
  league,
  link,
  tip: tip(champion, `${VERB[how]} in ${gamesLine(share)}`, againstLine(share, league)),
})
