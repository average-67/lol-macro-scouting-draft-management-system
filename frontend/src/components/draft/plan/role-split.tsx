import type { Option } from '@/api/generated'
import { Share } from '@/components/shared/charts/share'
import { ROLES } from '@/lib/draft/series'

export function RoleSplit({ x }: { x: Option }) {
  const roles = x.roles ?? []
  if (roles.length === 0) return null
  return (
    <span className="block text-caption text-faint">
      {x.flex ? 'Flex: ' : 'Played '}
      {roles.map((r, i) => (
        <span key={r.role}>
          {i > 0 && ', '}
          {ROLES[r.role]} <Share share={r.rate} unit="picks" compact percent />
        </span>
      ))}
    </span>
  )
}
