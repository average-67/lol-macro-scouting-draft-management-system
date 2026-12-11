import { createFileRoute } from '@tanstack/react-router'
import { Fragment } from 'react'
import type { Player, PlayersOut } from '@/api/generated'
import { usePlayers } from '@/api/generated'
import { ChampionIcon } from '@/components/scout/champion-icon'
import { RateBar, RateText } from '@/components/scout/rate'
import { Section } from '@/components/scout/section'
import { PageHead, Status } from '@/components/scout/shell'

export const Route = createFileRoute('/players')({ component: Players })

const TAGS = { new_to_pro: 'New to pro', new_this_split: 'New this split' } as const

function Players() {
  const { team, window } = Route.useSearch()
  const q = usePlayers(team, { window })
  const p = q.data?.status === 200 ? q.data.data : undefined
  return (
    <>
      <PageHead />
      <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />
      {p && <Body players={p} />}
    </>
  )
}

function Body({ players: p }: { players: PlayersOut }) {
  return (
    <>
      <p className="mt-5 border-y border-border py-3 text-muted-foreground">
        Latest lineup from {p.event}
        {p.kept !== null && ` · ${p.kept} of 5 kept from the previous event's core`}
        {p.stale && ' · the league has played a later event without them: confirm the lineup'}
      </p>

      <Section title="Lineup" sub="Role of each player in their latest game in this window">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Role</th>
              <th className="py-1.5 font-medium">Player</th>
              <th className="py-1.5 font-medium">Flags</th>
              <th className="py-1.5 text-right font-medium">Pro games</th>
              <th className="py-1.5 text-right font-medium">Played for the team</th>
            </tr>
          </thead>
          <tbody>
            {p.players.map((pl) => (
              <tr key={pl.name} className="h-9 border-b border-border hover:bg-accent">
                <td className="text-muted-foreground capitalize">{pl.role ?? '—'}</td>
                <td className="font-medium">{pl.name}</td>
                <td className="text-label text-muted-foreground">{flags(pl) || '—'}</td>
                <td className="xn text-right">{pl.career ?? '—'}</td>
                <td className="text-right">
                  <RateText rate={pl.games} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {p.also_played.length > 0 && (
          <p className="mt-3 text-label text-faint">Also played in their last five games: {p.also_played.map((a) => a.name).join(', ')}</p>
        )}
      </Section>

      <Section title="Champion pools" sub="Games on each champion out of the player's games in this window; wins out of games on it">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Champion</th>
              <th className="py-1.5 text-right font-medium">Played</th>
              <th className="py-1.5 text-right font-medium">Won</th>
            </tr>
          </thead>
          <tbody>
            {p.players.map((pl) => (
              <Fragment key={pl.name}>
                <tr className="h-9 border-b border-border">
                  <th colSpan={3} className="pt-3 text-left font-semibold">
                    {pl.name} <span className="font-normal text-muted-foreground capitalize">{pl.role}</span>
                    {pl.thin && <span className="ml-2 text-label font-normal text-faint">few games: most picks will be outside this pool</span>}
                  </th>
                </tr>
                {pl.champions
                  .filter((c) => !c.games.hidden && c.games.x > 0)
                  .slice(0, 8)
                  .map((c) => (
                    <tr key={c.champion} className="h-9 border-b border-border hover:bg-accent">
                      <td>
                        <span className="flex items-center gap-2.5">
                          <ChampionIcon name={c.champion} />
                          {c.champion}
                        </span>
                      </td>
                      <td className="text-right">
                        <RateBar rate={c.games} />
                        <RateText rate={c.games} />
                      </td>
                      <td className="text-right">
                        <RateText rate={c.won} compact />
                      </td>
                    </tr>
                  ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </Section>
    </>
  )
}

const flags = (pl: Player) => {
  const tags = pl.tags ?? []
  return [...(pl.rookie && !tags.includes('new_to_pro') ? ['New to pro'] : []), ...tags.map((t) => TAGS[t])].join(', ')
}
