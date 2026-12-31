import type { Share } from '@/api/generated'
import { isSmall } from './shapes'

export const greyClass = (s: Share) => (isSmall(s) ? 'text-muted-foreground' : '')
