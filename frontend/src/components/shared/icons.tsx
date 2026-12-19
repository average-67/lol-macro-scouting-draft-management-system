import { cn } from '@/lib/utils'

export const SideDot = ({ side }: { side: string }) => (
  <span
    className={cn('size-2 shrink-0 rounded-full', side === 'blue' ? 'bg-side-1' : 'bg-side-2')}
  />
)
