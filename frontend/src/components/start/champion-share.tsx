import type { HistoryHow, Share } from '@/api/generated'
import { ICON_SIZE, type IconShare } from '@/components/shared/icon-shares'
import { PickIcon } from '@/components/shared/pick-icon'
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
}

export const championShare = ({ champion, share, league, how }: ChampionShare): IconShare => ({
  key: champion,
  icon: <PickIcon kind="champion" name={champion} size={ICON_SIZE} />,
  name: champion,
  share,
  league,
  tip: tip(champion, `${VERB[how]} in ${gamesLine(share)}`, againstLine(share, league)),
})
