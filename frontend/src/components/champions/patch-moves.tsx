import { useHistory } from '@/api/generated'
import { PairBars } from '@/components/shared/bars'
import { ChampionPicture } from '@/components/shared/champion-picture'
import { Block } from '@/components/shared/layout'
import { usePick } from '@/hooks/use-pick'
import { usePageSearch } from '@/hooks/use-teams'
import { ok } from '@/lib/query/api'
import { patchMoves } from '@/lib/stats/patch-moves'

/** What they pick more or less than on the patch before. */
export function PatchMoves({ team }: { team: string }) {
  const { window } = usePageSearch()
  const { pick } = usePick()
  const moves = patchMoves(ok(useHistory(team, { window }).data)?.matches ?? [])
  if (!moves) return null
  return (
    <Block
      mark="level"
      title={`What changed on patch ${moves.now}?`}
      lead="The picks that moved most since the patch they played before."
      sub="Games they picked it, out of their games on each patch. A record, not a forecast."
    >
      <PairBars
        unit="games"
        hl={pick}
        names={[`Patch ${moves.now}`, `Patch ${moves.before}`]}
        items={moves.champions.map(({ champion, ...sides }) => ({
          key: champion,
          label: champion,
          icon: <ChampionPicture name={champion} size={32} />,
          ...sides,
        }))}
      />
    </Block>
  )
}
