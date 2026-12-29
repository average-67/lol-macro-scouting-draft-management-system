import { useLinks } from '@/hooks/use-links'
import { ChampionIcon } from './champion-icon'
import { GoPicture } from './go'

type ChampionPictureProps = {
  name: string
  of?: string
  size?: number
  banned?: boolean
  quiet?: boolean
  className?: string
}

export function ChampionPicture({ name, of, ...icon }: ChampionPictureProps) {
  const links = useLinks(of)
  return (
    <GoPicture go={links.champion(name)} label={name}>
      <ChampionIcon name={name} {...icon} />
    </GoPicture>
  )
}
