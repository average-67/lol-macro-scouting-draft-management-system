import { ChampionIcon } from '@/components/shared/champion-icon'
import type { TipStrip } from '@/lib/stats/tip'

export const championStrip = (name: string, champions: string[]): TipStrip => ({
  name: `${name} ${champions.length}`,
  icons: champions.map((c) => ({
    name: c,
    icon: <ChampionIcon name={c} size={24} bare />,
  })),
})
