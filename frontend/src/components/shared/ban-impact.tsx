import type { ReactNode } from 'react'
import type { ChampionStat } from '@/api/generated'
import { useLinks } from '@/hooks/use-links'
import { banRows, type Gone } from '@/lib/draft/ban-impact'
import { isSmall } from '@/lib/stats/shapes'
import { PairBars } from './bars'
import { ChampionIcon } from './champion-icon'
import { Holds } from './holds'
import { Block, Note } from './layout'

const SHOWN = 6

type BanImpactProps = {
  champions?: ChampionStat[]
  name: string
  /** whose champions these are, for the links */
  of?: string
  gone?: Gone
  /** in the draft room a click on the icon bans the champion */
  onBan?: (champion: string) => void
  waiting?: ReactNode
}

/** Games they won with a champion of theirs banned, beside when it stayed open. */
export function BanImpact({ champions, name, of, gone, onBan, waiting }: BanImpactProps) {
  const links = useLinks(of)
  const rows = banRows(champions ?? [], gone).slice(0, SHOWN)
  return (
    <Block
      mark="ban"
      title={`Bans that hurt ${name}`}
      test={<Holds kind="ban_impact" />}
      lead={`The bigger the drop from open to banned, the more the ban hurts.${onBan ? ' Press an icon to ban it.' : ''}`}
      sub="Games won when the champion was banned against them, beside games won when it stayed open. One team's record: across the league a ban changes little."
    >
      {!champions ? (
        waiting
      ) : rows.length === 0 ? (
        <Note>No champion of theirs was banned against them in this window.</Note>
      ) : rows.every(({ impact }) => isSmall(impact.banned) && isSmall(impact.open)) ? (
        <Note>Every champion has fewer than 8 games, banned or open: too few to compare.</Note>
      ) : (
        <PairBars
          unit="games"
          names={['Won when banned', 'Won when open']}
          items={rows.map(({ champion, impact }) => ({
            key: champion,
            label: champion,
            link: onBan ? undefined : links.champion(champion),
            icon: onBan ? (
              <button
                type="button"
                aria-label={`Ban ${champion}`}
                onClick={() => onBan(champion)}
                className="press rounded-sm focus-visible:outline-2 focus-visible:outline-ring"
              >
                <ChampionIcon name={champion} size={36} banned bare />
              </button>
            ) : (
              <ChampionIcon name={champion} size={32} />
            ),
            a: impact.banned,
            b: impact.open,
          }))}
        />
      )}
    </Block>
  )
}
