import type { ReactNode } from 'react'
import type { Option, Why, WhyCode } from '@/api/generated'
import { shareRow } from '@/lib/draft/share-row'
import type { TipCard, TipRow } from '@/lib/stats/tip'
import { ChampionIcon } from './champion-icon'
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

function whyRow(w: Why): TipRow {
  const by = BY_LEAGUE[w.code]
  const where =
    w.code === 'league_picks_role' ? 'this role' : w.phase ? `phase ${w.phase}` : 'any phase'
  const name = by ? `${by} in ${where}` : String(reason(w, w.subject ?? undefined, ''))
  if (!w.rate) return { name }
  const row = shareRow(name, w.rate)
  return by ? { ...row, note: `league ${row.note}` } : row
}

/** Every reason for a suggested champion, for its tooltip. */
export const whyTip = (o: Pick<Option, 'champion' | 'why'>): TipCard => ({
  title: o.champion,
  picture: <ChampionIcon name={o.champion} size={36} bare />,
  rows: o.why.map(whyRow),
})
