import { useHistory } from '@/api/generated'
import { PairBars } from '@/components/shared/bars'
import { ChampionIcon } from '@/components/shared/champion-icon'
import { Block } from '@/components/shared/layout'
import { useLinks } from '@/hooks/use-links'
import { usePick } from '@/hooks/use-pick'
import { usePageSearch } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'
import { patchMoves } from '@/lib/stats/patch-moves'

/** What they pick more or less than on the patch before. */
export function PatchMoves({ team }: { team: string }) {
  const { window } = usePageSearch()
  const { pick } = usePick()
  const links = useLinks()
  const moves = patchMoves(ok(useHistory(team, { window }).data)?.matches ?? [])
  if (!moves) return null
  return (
    <Block
      mark="crown"
      title={`What changed on patch ${moves.now}?`}
      lead={
        moves.ranked
          ? 'The picks that moved most since the patch they played before.'
          : 'Fewer than 8 games on one patch, so no move is ranked: the most picked first.'
      }
      sub="Games they picked it, out of their games on each patch. A record, not a forecast."
    >
      <PairBars
        unit="games"
        hl={pick}
        names={[`Patch ${moves.now}`, `Patch ${moves.before}`]}
        items={moves.champions.map(({ champion, ...sides }) => ({
          key: champion,
          label: champion,
          icon: <ChampionIcon name={champion} size={32} />,
          link: links.champion(champion),
          ...sides,
        }))}
      />
    </Block>
  )
}
