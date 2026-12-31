import type { ChampionCount } from '@/api/generated'
import { BarList } from '@/components/shared/charts/bars'
import { ChampionIcon } from '@/components/shared/pictures/champion-icon'
import { Note, Part } from '@/components/shared/layout/block'
import { TeamName } from '@/components/shared/layout/names'
import { useLinks } from '@/hooks/address/use-links'

type CountsProps = {
  rows: ChampionCount[]
  by: { slug: string; name: string }
  into: { slug: string; name: string }
  fill: string
}

export function Counts({ rows, by, into, fill }: CountsProps) {
  const links = useLinks(by.slug)
  return (
    <Part
      title={
        <>
          <TeamName slug={by.slug} /> picks
        </>
      }
    >
      {rows.length === 0 ? (
        <Note>Too few games to show in this window.</Note>
      ) : (
        <BarList
          label={`${by.name} picks against ${into.name}`}
          unit="games"
          items={rows.map((r) => ({
            key: r.champion,
            label: r.champion,
            icon: <ChampionIcon name={r.champion} size={32} />,
            link: links.champion(r.champion),
            share: r.rate,
            fill,
          }))}
        />
      )}
    </Part>
  )
}
