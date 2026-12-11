import { createFileRoute } from '@tanstack/react-router'
import type { SheetOut } from '@/api/generated'
import { useSheet } from '@/api/generated'
import { ChampionIcon } from '@/components/scout/champion-icon'
import { Bans, Counts } from '@/components/scout/champion-lists'
import { OpponentSelect } from '@/components/scout/opponent-select'
import { RateText } from '@/components/scout/rate'
import { Section } from '@/components/scout/section'
import { PageHead, Status } from '@/components/scout/shell'

export const Route = createFileRoute('/brief')({ component: Brief })

function Brief() {
  const { team, window, opponent } = Route.useSearch()
  const q = useSheet(team, { opponent: opponent ?? '', window }, { query: { enabled: !!opponent } })
  const s = q.data?.status === 200 ? q.data.data : undefined
  const pdf = `/api/teams/${team}/sheet.pdf?${new URLSearchParams({ opponent: opponent ?? '', ...(window ? { window } : {}) })}`
  return (
    <>
      <PageHead>
        <OpponentSelect />
        {opponent && (
          <a href={pdf} className="rounded-md bg-primary px-3 py-1 text-label text-primary-foreground" target="_blank" rel="noreferrer">
            Open the PDF
          </a>
        )}
      </PageHead>
      {!opponent && <p className="mt-10 text-muted-foreground">Pick the team you meet to build the brief for the desk.</p>}
      {opponent && <Status pending={q.isPending} status={q.data?.status} code={q.data && q.data.status !== 200 ? q.data.data.code : undefined} />}
      {s && <Body s={s} />}
    </>
  )
}

function Body({ s }: { s: SheetOut }) {
  const roles = Object.entries(s.priority_by_role)
  return (
    <>
      <p className="mt-5 border-y border-border py-3 text-muted-foreground">One page to keep on the desk during the draft. The PDF holds the same numbers for printing.</p>

      <Section title="Lineup and pools" sub="Games on each champion out of the player's games in this window">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border text-left text-label text-muted-foreground">
              <th className="py-1.5 font-medium">Role</th>
              <th className="py-1.5 font-medium">Player</th>
              <th className="py-1.5 font-medium">Most played</th>
            </tr>
          </thead>
          <tbody>
            {s.players.map((p) => (
              <tr key={p.name} className="border-b border-border align-top">
                <td className="py-2 text-muted-foreground capitalize">{p.role ?? '—'}</td>
                <td className="py-2 font-medium">
                  {p.name}
                  <span className="block text-label font-normal text-faint">{p.thin ? 'few games: most picks outside this pool' : ''}</span>
                </td>
                <td className="py-2">
                  <ul className="flex flex-wrap gap-x-5 gap-y-1">
                    {p.champions
                      .filter((c) => !c.games.hidden && c.games.x > 0)
                      .slice(0, 5)
                      .map((c) => (
                        <li key={c.champion} className="flex items-center gap-1.5">
                          <ChampionIcon name={c.champion} size={20} />
                          {c.champion} <RateText rate={c.games} compact />
                        </li>
                      ))}
                  </ul>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="First bans and first picks" sub="Their first ban phase, and their first pick of the game">
        <div className="grid grid-cols-2 gap-8">
          <Counts title="First bans" rows={s.first_bans} banned />
          <Counts title="First picks" rows={s.first_picks} />
        </div>
      </Section>

      <Section title="Bans against this opponent" sub="History in this window, with the rate against every other opponent beside it">
        {s.bans_on_us.length === 0 ? <p className="text-muted-foreground">Under 2 meetings in this window.</p> : <Bans title="Banned against them" bans={s.bans_on_us} />}
      </Section>

      <Section title="Most picked by role" sub="Games picked out of their games in this window">
        <table className="w-full border-collapse">
          <tbody>
            {roles.map(([role, rows]) => (
              <tr key={role} className="border-b border-border align-top">
                <td className="w-24 py-2 text-muted-foreground capitalize">{role}</td>
                <td className="py-2">
                  <ul className="flex flex-wrap gap-x-5 gap-y-1">
                    {(rows ?? []).map((c) => (
                      <li key={c.champion} className="flex items-center gap-1.5">
                        <ChampionIcon name={c.champion} size={20} />
                        {c.champion} <RateText rate={c.rate} compact />
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Fearless: main champions by game" sub="Picked or banned in that game of a series, out of their games where it was still open">
        <div className="grid grid-cols-5 gap-4">
          {s.fearless_tracker.map((g) => (
            <div key={g.game_number}>
              <h3 className="mb-1 text-label text-muted-foreground">Game {g.game_number}</h3>
              <ul className="border-t border-border">
                {g.champions.map((c) => (
                  <li key={c.champion} className="flex h-9 items-center justify-between gap-1 border-b border-border">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <ChampionIcon name={c.champion} size={20} />
                      <span className="truncate">{c.champion}</span>
                    </span>
                    <RateText rate={c.rate} compact />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
    </>
  )
}
