import { useHabits } from '@/api/generated'
import { PairBars } from '@/components/shared/bars'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { useLinks } from '@/hooks/use-links'
import { Holds } from '@/components/shared/holds'
import { Block, Note } from '@/components/shared/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { banRows } from '@/lib/draft/ban-impact'
import { ok } from '@/lib/query/api'

/** Their results with a pool champion banned against them beside when it was open. */
export function BanImpact({
  opponent,
  name,
  window,
}: {
  opponent: string
  name: string
  window: string
}) {
  const q = useHabits(opponent, { window })
  const links = useLinks(opponent)
  const rows = banRows(ok(q.data)?.champions ?? [])
    .slice(0, 6)
    .map(({ champion, impact }) => ({
      key: champion,
      label: champion,
      icon: <ChampionIcon name={champion} size={32} />,
      link: links.champion(champion),
      a: impact.banned,
      b: impact.open,
      note: impact.code === 'no_clear_drop' ? 'No clear drop' : undefined,
    }))
  return (
    <Block
      mark="ban"
      title={`Which ban hurts ${name} most?`}
      aside={<Holds kind="ban_impact" />}
      lead="The bigger the drop from open to banned, the more the ban hurts."
      sub="Games won when the champion was banned against them, beside games won when it stayed open."
    >
      {q.isPending ? (
        <Skeleton role="status" className="h-24" aria-label="Loading" />
      ) : rows.length === 0 ? (
        <Note>No pool champion was banned against them in this window.</Note>
      ) : (
        <PairBars
          label="Games won with the champion banned and open"
          names={['Won when banned', 'Won when open']}
          unit="games"
          items={rows}
        />
      )}
    </Block>
  )
}
