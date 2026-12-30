import { ChampionIcon } from '@/components/shared/champion-icon'
import type { TipStrip } from '@/lib/stats/tip'

export const championStrip = (name: string, champions: string[], quiet?: boolean): TipStrip => ({
  name: `${name} ${champions.length}`,
  icons: champions.map((c) => ({
    name: c,
    icon: <ChampionIcon name={c} size={24} quiet={quiet} bare />,
  })),
})
