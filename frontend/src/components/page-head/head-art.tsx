import { MAP_IMAGE } from '@/components/shared/champion-icon'
import { Palette, usePalette } from '@/lib/app/theme'

const FADE = 'linear-gradient(90deg, transparent 10%, black 70%)'

export function HeadArt({ src = MAP_IMAGE }: { src?: string }) {
  const palette = usePalette((s) => s.palette)
  if (palette === Palette.a) return null
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 print:hidden"
      style={{ maskImage: FADE, WebkitMaskImage: FADE }}
    >
      <img
        src={src}
        alt={src === MAP_IMAGE ? "Summoner's Rift map" : ''}
        draggable={false}
        className="size-full object-cover opacity-60 saturate-50 [[data-theme=light]_&]:opacity-40"
      />
    </div>
  )
}
