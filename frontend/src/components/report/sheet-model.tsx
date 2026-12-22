import type { ChampionEntry, SheetOut } from '@/api/generated'
import { ChampionIcon, MAP_IMAGE } from '@/components/shared/champion-icon'
import { SlotKind } from '@/lib/report/report-store'
import type { BoardDef, Entity, MapChoice } from './dnd'

const side = (who: 'our' | 'their') =>
  (['bans', 'picks'] as const).map((what) => ({
    id: `${who}-${what}`,
    label: `${who === 'our' ? 'Our' : 'Their'} ${what}`,
    kind: SlotKind.entity,
    max: 5,
    items: [],
  }))

export const sheetBoard = (champions: ChampionEntry[]): BoardDef => ({
  title: 'Draft plan',
  noun: 'champion',
  rows: [...side('our'), ...side('their')],
  entity: champions.map((c) => ({ name: c.name, icon: <ChampionIcon name={c.name} size={44} /> })),
})

export const championPool = (s: SheetOut): Entity[] =>
  [
    ...new Set(
      [...s.first_bans, ...s.first_picks, ...s.players.flatMap((p) => p.champions)]
        .map((c) => c.champion)
        .concat(s.team_bans.map((b) => b.subject)),
    ),
  ]
    .sort()
    .map((name) => ({ name, icon: <ChampionIcon name={name} size={32} /> }))

export const MAP_CHOICES: MapChoice[] = [
  {
    id: 'rift',
    label: "Summoner's Rift",
    node: (
      <img src={MAP_IMAGE} alt="Summoner's Rift" width={280} height={280} className="opacity-60" />
    ),
  },
]
