import { MapKind, useMaps } from '@/api/generated'
import { JUNGLER, type Side } from '@/components/map/vision/vision-data'
import { VisionMap } from '@/components/map/vision/vision-map'
import { Status } from '@/components/page-head/page-head'
import { Seg } from '@/components/shared/layout/block'
import { usePick } from '@/hooks/address/use-pick'
import { usePageSearch, useRouteTeam } from '@/hooks/data/use-teams'
import { ok } from '@/lib/query/api'

const SIDES: readonly (readonly [Side, string])[] = [
  ['all', 'All'],
  ['blue', 'Blue'],
  ['red', 'Red'],
]

export function JunglerMap() {
  const team = useRouteTeam() ?? ''
  const { window, side = 'all', phase } = usePageSearch()
  const { setPick } = usePick('side')
  const q = useMaps(team, MapKind.jungler, { window, phase })
  const m = ok(q.data)
  if (!m) return <Status pending={q.isPending} res={q.data} />
  return (
    <VisionMap
      m={m}
      kind={JUNGLER}
      side={side}
      mark="jungle"
      controls={
        <Seg
          label="Side"
          options={SIDES}
          value={side}
          onChange={(v) => setPick(v === 'all' ? undefined : v)}
        />
      }
    />
  )
}
