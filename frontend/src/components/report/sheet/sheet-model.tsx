import type { ChampionEntry, SheetOut } from '@/api/generated'
import { ChampionIcon, MAP_IMAGE } from '@/components/shared/pictures/champion-icon'
import type { useLinks } from '@/hooks/address/use-links'
import { SlotKind } from '@/lib/report/report-store'
import type { BoardDef, Entity, MapChoice } from '@/components/report/editor/dnd'

type Links = ReturnType<typeof useLinks>

const side = (who: 'our' | 'their') =>
  (['bans', 'picks'] as const).map((what) => ({
    id: `${who}-${what}`,
    label: `${who === 'our' ? 'Our' : 'Their'} ${what}`,
    kind: SlotKind.entity,
    max: 5,
    items: [],
  }))

export const sheetBoard = (champions: ChampionEntry[], links: Links): BoardDef => ({
  title: 'Draft plan',
  noun: 'champion',
  rows: [...side('our'), ...side('their')],
  entity: champions.map((c) => ({
    name: c.name,
    icon: <ChampionIcon name={c.name} size={48} />,
    go: links.champion(c.name),
  })),
})

export const championPool = (s: SheetOut, links: Links): Entity[] =>
  [
    ...new Set(
      [...s.first_bans, ...s.first_picks, ...s.players.flatMap((p) => p.champions)]
        .map((c) => c.champion)
        .concat(s.team_bans.map((b) => b.subject)),
    ),
  ]
    .sort()
    .map((name) => ({
      name,
      icon: <ChampionIcon name={name} size={32} />,
      go: links.champion(name),
    }))

export const MAP_CHOICES: MapChoice[] = [
  {
    id: 'rift',
    label: "Summoner's Rift",
    node: (
      <img src={MAP_IMAGE} alt="Summoner's Rift" width={280} height={280} className="opacity-60" />
    ),
  },
]
