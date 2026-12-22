import type { Option } from '@/api/generated'
import { Share } from '@/components/shared/share'
import { ROLES } from '@/lib/draft/series'

/** The roles the league plays a champion in, each x of n picks; a record, no verdict. Flex when it has more than one. */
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
