import type { Share } from '@/api/generated'
import { PixelMap } from '@/components/map/pixel-map'
import { Landmarks, RIFT_FLOOR } from '@/components/map/rift-marks'
import { MAP_IMAGE } from '@/components/shared/pictures/champion-icon'
import { pct } from '@/lib/stats/shapes'

export const StartArt = ({ top }: { top: Share }) => (
  <span className="stage absolute inset-y-0 right-0 aspect-square h-full [mask-image:linear-gradient(to_right,transparent,black_40%)]">
    <PixelMap src={MAP_IMAGE} className={RIFT_FLOOR} />
    <Landmarks />
    <span
      className="absolute inset-0 bg-brand [clip-path:polygon(0_0,100%_0,0_100%)]"
      style={{ opacity: pct(top) / 220 }}
    />
    <span
      className="absolute inset-0 bg-brand [clip-path:polygon(100%_0,100%_100%,0_100%)]"
      style={{ opacity: (100 - pct(top)) / 220 }}
    />
  </span>
)
