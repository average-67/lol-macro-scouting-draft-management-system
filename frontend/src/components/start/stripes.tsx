import { MOSAIC, type Picture } from '@/components/shared/cards/call-cards'
import { PixelPicture } from '@/components/shared/pictures/pixel-picture'
import { sliceOf } from '@/lib/game/head-art'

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
    ground: (
      <span className="absolute inset-0 flex">
        {icons.map((icon) => (
          <PixelPicture
            key={icon}
            src={sliceOf(icon)}
            pixels={MOSAIC / 2}
            className="h-full min-w-0 flex-1 object-cover"
          />
        ))}
      </span>
    ),
    art: <span className="turn absolute inset-0 flex [--by:0deg]">{strips}</span>,
  }
}
