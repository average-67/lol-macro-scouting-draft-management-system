import type { AccuracyKind, Flag, Player } from '@/api/generated'
import { useChampions, useFlags, usePlayers } from '@/api/generated'
import {
  type Call,
  CallCards,
  type CallPage,
  type Picture,
  pictured,
} from '@/components/shared/call-cards'
import { Holds } from '@/components/shared/holds'
import { Block } from '@/components/shared/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccuracyTable } from '@/hooks/use-accuracy'
import { usePageSearch } from '@/hooks/use-teams'
import { type PageName, teamTarget } from '@/lib/nav/nav'
import { ok } from '@/lib/query/api'
import { xOfN } from '@/lib/stats/shapes'
import {
  flagGap,
  flagLabel,
  flagLeague,
  flagValue,
  heldFlags,
  isEarly,
  type PlayerCall,
  playerCalls,
} from '@/lib/text/flags'

const ART = 'https://ddragon.leagueoflegends.com/cdn/img/champion'

const GAP = 0.03

const NOTE: Partial<Record<AccuracyKind, string>> = {
  after_win_red: 'In the next game of the series',
  gd15: 'Their gold minus the opponent’s, on average',
  vision: 'All five players together',
  wards_cleared: 'All five players together',
}

const PAGE: Partial<Record<AccuracyKind, PageName>> = {
  gd15: 'economy',
  vision: 'objectives',
  wards_cleared: 'objectives',
}

const lineupPicture = (icons: string[]): Picture => {
  const strips = icons.map((icon) => (
    <img
      key={icon}
      src={`${ART}/loading/${icon}_0.jpg`}
      alt=""
      className="h-full min-w-0 flex-1 object-cover object-[50%_20%]"
    />
  ))
  return {
    ground: <span className="absolute inset-0 flex scale-150 blur-2xl">{strips}</span>,
    art: <span className="absolute inset-0 flex">{strips}</span>,
  }
}

const teamCall = (f: Flag, icons: string[], page: CallPage): Call => {
  const league = flagLeague(f)
  return {
    id: f.kind,
    page,
    ...lineupPicture(icons),
    title: flagLabel(f),
    note: NOTE[f.kind],
    value: flagValue(f),
    league: league && `League ${league.text}`,
    versus: league?.versus,
    sample: xOfN(f),
    test: <Holds kind={f.kind} />,
  }
}

const playerCall = (
  { flag, player, trait }: PlayerCall,
  icon: string | undefined,
  page: CallPage,
): Call => {
  const role = flagLeague(flag)
  const label = flagLabel({ ...flag, subject: null })
  const rank = trait && `rank ${Math.min(trait.rank, trait.ranked)} of ${trait.ranked}`
  return {
    id: `${flag.kind}${flag.subject}`,
    page,
    ...(icon ? pictured(`${ART}/splash/${icon}_0.jpg`) : {}),
    title: flag.subject ?? '',
    note: rank ? `${label}, ${rank} in ${player?.role}` : label,
    value: flagValue(flag),
    league: role && `Role ${role.text}`,
    versus: role?.versus,
    sample: xOfN(flag),
    test: <Holds kind={flag.kind} />,
  }
}

type HeldCallsProps = { team: string; window: string; cut?: boolean }

export function HeldCalls({ team, window, cut }: HeldCallsProps) {
  const flags = useFlags(team, { window })
  const lineup = usePlayers(team, { window })
  const champions = ok(useChampions({ query: { staleTime: Infinity } }).data)
  const table = useAccuracyTable()
  const search = usePageSearch()
  if (flags.isPending || lineup.isPending || table.q.isPending)
    return <Skeleton role="status" aria-label="Loading" className="h-272 md:h-115" />
  const held = heldFlags(ok(flags.data)?.flags, table.data?.rows).filter((f) => flagGap(f) >= GAP)
  const players = ok(lineup.data)?.players ?? []
  const own = held.filter((f) => f.subject)
  const iconOf = (p: Player | undefined, nth: number) => {
    const played = p?.champions[nth] ?? p?.champions[0]
    return champions?.find((c) => c.name === played?.champion)?.icon
  }
  const cards = (list: Flag[], nth: number) =>
    playerCalls(list, players).map((c) =>
      playerCall(
        c,
        iconOf(c.player, nth),
        teamTarget(team, 'players', { window, player: c.flag.subject }),
      ),
    )
  const pageOf = ({ kind }: Flag): CallPage =>
    PAGE[kind]
      ? teamTarget(team, PAGE[kind], { window })
      : {
          ...teamTarget(team, undefined, { ...search, side: undefined, game: undefined }),
          hash: kind,
        }
  const groups = [
    {
      name: 'Team',
      calls: held
        .filter((f) => !f.subject)
        .toSorted((a, b) => flagGap(b) - flagGap(a))
        .map((f, nth) =>
          teamCall(
            f,
            players.flatMap((p) => iconOf(p, nth) ?? []),
            pageOf(f),
          ),
        ),
    },
    { name: 'Early game', calls: cards(own.filter(isEarly), 0) },
    {
      name: 'Damage and vision',
      calls: cards(
        own.filter((f) => !isEarly(f)),
        1,
      ),
    },
  ]
  if (groups.every((g) => g.calls.length === 0)) return null
  return (
    <Block
      mark="sword"
      title="Plan against these first"
      lead={`Where they differ from the league, and it kept coming back in later games.${cut ? ' Both sides, every game of a series.' : ''}`}
      sub="Only calls that beat a plain guess on later games. A line on the bar is the league."
    >
      <CallCards groups={groups} />
    </Block>
  )
}
