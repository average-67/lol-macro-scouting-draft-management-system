import type { ChampionStat } from '@/api/generated'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { PairBars } from '@/components/shared/bars'
import { Block } from '@/components/shared/layout'
import { banRows, type Gone } from '@/lib/draft/ban-impact'

type BanEffectProps = {
  champions: ChampionStat[]
  gone: Gone
  name: string
  onBan: (champion: string) => void
}

export function BanEffect({ champions, gone, name, onBan }: BanEffectProps) {
  const rows = banRows(champions, gone).slice(0, 4)
  if (rows.length === 0) return null
  return (
    <Block
      className="mt-(--g)"
      mark="sword"
      title="What if we ban it?"
      lead={`Games ${name} won with it banned, and with it open.`}
      sub="One team's record: across the league a ban changes little."
    >
      <PairBars
        names={['Banned', 'Open']}
        unit="games"
        onPick={onBan}
        items={rows.map(({ champion, impact }) => ({
          key: champion,
          label: champion,
          name: `Ban ${champion}?`,
          hint: 'Games they won',
          icon: <ChampionIcon name={champion} size={32} banned />,
          a: impact.banned,
          b: impact.open,
        }))}
      />
    </Block>
  )
}
