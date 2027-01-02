import type { Share } from '@/api/generated'
import { PixelPicture } from '@/components/shared/pictures/pixel-picture'
import { Landmarks, RIFT_FLOOR } from '@/components/map/rift-marks'
import { MAP_IMAGE } from '@/components/shared/pictures/champion-icon'
import { pct } from '@/lib/stats/shapes'

export const StartArt = ({ top }: { top: Share }) => (
  <span className="floor absolute inset-y-0 right-0 aspect-square h-full fade-r">
    <PixelPicture src={MAP_IMAGE} className={RIFT_FLOOR} />
    <Landmarks />
    <span
      className="absolute inset-0 bg-brand dots [clip-path:polygon(0_0,100%_0,0_100%)]"
      style={{ opacity: pct(top) / 140 }}
    />
    <span
      className="absolute inset-0 bg-brand dots [clip-path:polygon(100%_0,100%_100%,0_100%)]"
      style={{ opacity: (100 - pct(top)) / 140 }}
    />
  </span>
)
