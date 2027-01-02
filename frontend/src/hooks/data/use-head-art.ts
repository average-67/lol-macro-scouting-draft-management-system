import { once } from '@/lib/query/query'
import {
  type ChampionEntry,
  type Share,
  useChampions,
  useHabits,
  usePlayers,
} from '@/api/generated'
import type { HeadPicture } from '@/lib/app/head-picture'
import { COLLAGE, picturesOf, sliceOf } from '@/lib/game/head-art'
import { USES } from '@/lib/nav/nav'
import type { PageSearch } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { shareCard } from '@/lib/stats/tip-cards'
import { useHeadPick } from '@/hooks/address/use-head-pick'
import { useScouting, useTab, useTeamList } from './use-teams'

const SLICES = 7
const PLAIN: HeadPicture = {
  id: 'plain',
  slices: COLLAGE.map((id) => ({ id, image: sliceOf(id) })),
}

type Most = { champion: string; won: Share; who?: string }

const slicesOf = (most: Most[], names: ChampionEntry[], byPlayer: boolean) =>
  most.flatMap(({ champion, won, who }) => {
    const icon = names.find((c) => c.name === champion)?.icon
    if (!icon || !won.total) return []
    const tip = shareCard(champion, won, { sub: who ? `${who}, games won` : 'Games won' })
    return [{ id: byPlayer && who ? who : champion, image: sliceOf(icon), tip }]
  })

type HeadAsk = {
  slug: string
  rival: string
  window: string
  side?: PageSearch['side']
  game?: number
  byPlayer: boolean
}

function useHeadAnswers({ slug, rival, window, side, game, byPlayer }: HeadAsk) {
  const ours = useHabits(slug, { window }, { query: { enabled: !!slug } })
  const theirs = useHabits(rival, { window }, { query: { enabled: !!rival } })
  const roster = usePlayers(
    slug,
    { window, side, game_number: game },
    { query: { enabled: !!slug && byPlayer } },
  )
  const pending = (byPlayer ? roster : ours).isPending || (!!rival && theirs.isPending)
  return { ours, theirs, roster, pending }
}

export function useHeadArt(): HeadPicture | undefined {
  const { slug = '', window, search } = useScouting()
  const page = useTab()
  const picked = useHeadPick()
  const byPlayer = page === 'players'
  const names = ok(useChampions(once).data)
  const { name } = useTeamList()
  const rival = (page && USES[page]?.vs && search.vs !== slug && search.vs) || ''
  const asked = { slug, rival, window, side: search.side, game: search.game, byPlayer }
  const { ours, theirs, roster, pending } = useHeadAnswers(asked)
  if (picked) return { id: picked.icon, pictures: picturesOf(picked.icon) }
  if (!slug || page === 'match') return PLAIN
  if (!names || pending) return undefined

  const top = (q: typeof ours, count: number, who?: string) =>
    [...(ok(q.data)?.champions ?? [])]
      .sort((a, b) => b.picked.count - a.picked.count)
      .slice(0, count)
      .map((c) => ({ ...c, who }))
  const both = () => [...top(theirs, 4, name(rival)), ...top(ours, 3, name(slug))]
  const most: Most[] = byPlayer
    ? (ok(roster.data)?.players ?? []).flatMap((p) =>
        p.champions.slice(0, 1).map((c) => ({ ...c, who: p.name })),
      )
    : rival
      ? both()
      : top(ours, SLICES)
  const slices = slicesOf(most, names, byPlayer)
  if (!slices.length) return PLAIN
  return {
    id: slices.map((s) => s.id).join(),
    slices: slices.reverse(),
  }
}
