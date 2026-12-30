import type { ReactNode } from 'react'
import type { Option, Why, WhyCode } from '@/api/generated'
import { isSmall, percentText, type Share, xOfN } from '@/lib/stats/shapes'
import type { TipCard, TipRow } from '@/lib/stats/tip'
import { shareRow } from '@/lib/stats/tip-cards'
import { LeagueNumber } from './league'
import { ChampionName, PlayerName } from './names'
import { Share as ShareText } from './share'

function reason(w: Why, subject: ReactNode = w.subject, end = ':') {
  const phase = w.phase ? `phase ${w.phase}` : 'any phase'
  const named = (before: string, after: string) =>
    typeof subject === 'string' ? (
      `${before}${subject}${after}`
    ) : (
      <>
        {before}
        {subject}
        {after}
      </>
    )
  const text: Record<WhyCode, ReactNode> = {
    player_plays: named('', ` plays it${end}`),
    enemy_answers: named('Teams pick it into ', end),
    pair_with: named('Picked beside ', end),
    team_picks_phase: `This team picks it in ${phase}${end}`,
    team_bans_phase: `This team bans it in ${phase}${end}`,
    league_picks_role: `The league picks it in this role${end}`,
    league_bans_phase: `The league bans it in ${phase}${end}`,
    banned_against_opponent: `Teams ban it against the other team in phase 1${end}`,
    team_banned_versus: `This team bans it against this opponent in phase 1${end}`,
    in_player_pool: named('', ` plays it${end}`),
    banned_against_us: `Banned against this team in phase 1${end}`,
    league_priority: `The league bans it in ${phase}${end}`,
    team_banned_series: 'This team banned it earlier in the series',
  }
  return text[w.code]
}

export type Teams = { of: string; vs: string }

type SubjectProps = { code: WhyCode; name: string; teams: Teams }

function Subject({ code, name, teams }: SubjectProps) {
  if (code === 'player_plays') return <PlayerName name={name} of={teams.of} />
  if (code === 'in_player_pool') return <PlayerName name={name} of={teams.vs} />
  return <ChampionName name={name} of={code === 'pair_with' ? teams.of : teams.vs} />
}

const BY_LEAGUE: Partial<Record<WhyCode, string>> = {
  league_picks_role: 'Picked',
  league_bans_phase: 'Banned',
  league_priority: 'Banned',
}

export const isLeague = (w: Why) => w.code in BY_LEAGUE

type WhyShortProps = { w: Why; teams: Teams }

export const WhyShort = ({ w, teams }: WhyShortProps) =>
  isLeague(w) ? (
    <LeagueNumber>{BY_LEAGUE[w.code]}</LeagueNumber>
  ) : (
    <WhyText w={w} teams={teams} end="" />
  )

type WhyTextProps = { w: Why; teams?: Teams; end?: string }

/** Each reason code in words, with its count. */
export const WhyText = ({ w, teams, end }: WhyTextProps) => (
  <>
    {reason(
      w,
      teams && w.subject ? <Subject code={w.code} name={w.subject} teams={teams} /> : undefined,
      end,
    )}{' '}
    {w.rate && end === undefined && <ShareText share={w.rate} unit="games" percent />}
  </>
)

function whyName(w: Why) {
  const by = BY_LEAGUE[w.code]
  if (!by) return String(reason(w, w.subject ?? undefined, ''))
  if (w.code === 'league_picks_role') return `${by} in this role`
  return `${by} in ${w.phase ? `phase ${w.phase}` : 'any phase'}`
}

function whyRow(w: Why): TipRow {
  if (!w.rate) return { name: whyName(w) }
  if (!isLeague(w)) return shareRow(whyName(w), w.rate)
  return { name: whyName(w), note: `league ${percentText(w.rate)}, ${xOfN(w.rate)}` }
}

type Reasons = Pick<Option, 'champion' | 'why'>

const numbersOf = (rate: Share) => ({ value: percentText(rate), count: xOfN(rate) })

const isLeagueBan = (w: Why) => isLeague(w) && w.code !== 'league_picks_role'

export function whyTip({ champion, why: [first, ...rest] }: Reasons): TipCard {
  const bans = first?.code === 'team_bans_phase'
  const theirs = rest.find((w) => bans && w.rate && isLeagueBan(w) && w.phase === first.phase)
  const card = {
    title: champion,
    sub: first && whyName(first),
    league: theirs?.rate ? numbersOf(theirs.rate) : undefined,
    rows: rest.filter((w) => w !== theirs).map(whyRow),
  }
  if (!first?.rate) return card
  const own = numbersOf(first.rate)
  return isLeague(first) ? { ...card, league: own } : { ...card, ...own, few: isSmall(first.rate) }
}

export const moreWhy = ({ champion, why }: Reasons, printed: Why[]): TipCard => ({
  ...whyTip({ champion, why: why.filter((w) => !printed.includes(w)) }),
  parts: printed.map(whyRow),
})
