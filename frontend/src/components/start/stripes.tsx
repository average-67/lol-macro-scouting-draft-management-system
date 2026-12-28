import type { Picture } from '@/components/shared/call-cards'
import { sliceOf } from '@/lib/game/head-art'

/** Several champions side by side as one picture. */
export const stripes = (icons: string[]): Picture => {
  const strips = icons.map((icon) => (
    <img
      key={icon}
      src={sliceOf(icon)}
      alt=""
      className="h-full min-w-0 flex-1 object-cover object-[50%_20%]"
    />
  ))
  return {
    ground: <span className="absolute inset-0 flex scale-150 blur-2xl">{strips}</span>,
    art: <span className="absolute inset-0 flex">{strips}</span>,
  }
}
