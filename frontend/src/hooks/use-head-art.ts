import { once } from '@/lib/query/query'
import { useNavigate } from '@tanstack/react-router'
import { type Share, useChampions, useHabits, usePlayers } from '@/api/generated'
import type { HeadPicture } from '@/lib/app/head-picture'
import { COLLAGE, picturesOf, sliceOf } from '@/lib/game/head-art'
import { USES } from '@/lib/nav/nav'
import { PAGE_KEYS } from '@/lib/nav/page-search'
import { ok } from '@/lib/query/api'
import { shareText } from '@/lib/stats/shapes'
import { useHeadPick } from './use-head-pick'
import { useScouting, useTab, useTeamList } from './use-teams'

const SLICES = 7
const PLAIN: HeadPicture = {
  id: 'plain',
  slices: COLLAGE.map((id) => ({ id, image: sliceOf(id) })),
}

/** The banner: the picked champion, else a slice for each of the team's own (beside the opponent's, where a page is about both); nothing while they load. */
export function useHeadArt(): HeadPicture | undefined {
  const { slug = '', window, search } = useScouting()
  const page = useTab()
  const navigate = useNavigate()
  const choose = (next: { pick?: string; player?: string }) =>
    void navigate({ to: '.', replace: true, search: (s) => ({ ...s, ...next }) })
  const picked = useHeadPick()
  const byPlayer = page === 'players'
  const names = ok(useChampions(once).data)
  const { name } = useTeamList()
  const rival = (page && USES[page]?.vs && search.vs) || ''
  const ours = useHabits(slug, { window }, { query: { enabled: !!slug } })
  const theirs = useHabits(rival, { window }, { query: { enabled: !!rival } })
  const roster = usePlayers(
    slug,
    { window, side: search.side, game_number: search.game },
    { query: { enabled: !!slug && byPlayer } },
  )
  if (picked)
    return {
      id: picked.icon,
      pictures: picturesOf(picked.icon),
      onPick: page === 'draft' ? undefined : () => choose({ pick: undefined, player: undefined }),
    }
  if (!slug) return PLAIN
  if (!names || (byPlayer ? roster : ours).isPending || (rival && theirs.isPending))
    return undefined

  const top = (q: typeof ours, count: number, who?: string) =>
    [...(ok(q.data)?.champions ?? [])]
      .sort((a, b) => b.picked.count - a.picked.count)
      .slice(0, count)
      .map((c) => ({ ...c, who }))
  const both = () => [...top(theirs, 4, name(rival)), ...top(ours, 3, name(slug))]
  const most: { champion: string; won: Share; who?: string }[] = byPlayer
    ? (ok(roster.data)?.players ?? []).flatMap((p) =>
        p.champions.slice(0, 1).map((c) => ({ ...c, who: p.name })),
      )
    : rival
      ? both()
      : top(ours, SLICES)
  const slices = most.flatMap(({ champion, won, who }) => {
    const icon = names.find((c) => c.name === champion)?.icon
    if (!icon || !won.total) return []
    const tip = `${who ? `${who}: ` : ''}${champion}, won ${shareText(won, 'games')}`
    return [{ id: byPlayer && who ? who : champion, image: sliceOf(icon), tip }]
  })
  if (!slices.length) return PLAIN
  const here = !!page && (PAGE_KEYS[page] as readonly string[]).includes('pick')
  return {
    id: slices.map((s) => s.id).join(),
    // the most played stands on the right, where the picture is whole
    slices: slices.reverse(),
    onPick: here ? (id) => choose(byPlayer ? { player: id } : { pick: id }) : undefined,
  }
}
