import { GoLink } from './go'
import { useLineup } from '@/hooks/use-lineup'
import { useLinks } from '@/hooks/use-links'
import { useTeamList, useTeamOption } from '@/hooks/use-teams'

type TeamNameProps = { slug: string; className?: string }

export function TeamName({ slug, className }: TeamNameProps) {
  const team = useTeamOption(slug)
  const links = useLinks()
  const { name } = useTeamList()
  return (
    <GoLink go={team && links.team(slug)} className={className}>
      {name(slug)}
    </GoLink>
  )
}

type ChampionNameProps = { name: string; of?: string }

export function ChampionName({ name, of }: ChampionNameProps) {
  const links = useLinks(of)
  return <GoLink go={links.champion(name)}>{name}</GoLink>
}

type PlayerNameProps = { name?: string; of?: string }

export function PlayerName({ name, of }: PlayerNameProps) {
  const { player } = useLineup(of)
  if (!name) return <span className="text-muted-foreground">—</span>
  return <GoLink go={player(name)}>{name}</GoLink>
}
