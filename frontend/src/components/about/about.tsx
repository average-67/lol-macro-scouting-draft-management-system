import { ArrowUpRight } from 'lucide-react'
import { Section } from '@/components/shared/section'
import { Card } from '@/components/ui/card'
import { usePlaces } from '@/hooks/use-player-places'
import { placesCredit } from '@/lib/text/notices'

const LINKS = [
  {
    group: 'GitHub',
    items: [
      {
        name: 'average-67',
        note: 'team',
        href: 'https://github.com/average-67',
        text: 'github.com/average-67',
      },
      { name: 'bury7', href: 'https://github.com/bury7', text: 'github.com/bury7' },
      { name: 'zdtexus', href: 'https://github.com/zdtexus', text: 'github.com/zdtexus' },
    ],
  },
  {
    group: 'LinkedIn',
    items: [
      {
        name: 'Vladyslav Chelyk',
        href: 'https://www.linkedin.com/in/vladyslav-chelyk',
        text: 'linkedin.com/in/vladyslav-chelyk',
      },
      { name: 'bury7', href: 'https://www.linkedin.com/in/bury7', text: 'linkedin.com/in/bury7' },
    ],
  },
] as const

export function AboutTeam({ app, sibling }: { app: string; sibling: string }) {
  const places = usePlaces()
  return (
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_320px]">
      <Card className="shadow-1 p-6">
        <div className="flex items-center gap-4">
          <img src="/favicon.png" alt="average-67 logo" className="size-16 rounded-lg" />
          <div>
            <h2 className="text-page leading-tight font-semibold">average-67</h2>
            <p className="text-muted-foreground">
              Just an average team with above-average ambitions. Ukraine.
            </p>
          </div>
        </div>
        <p className="mt-5 max-w-[62ch] text-muted-foreground">
          We built {app} and its sibling, {sibling}, for the Cloud9 × JetBrains “Sky’s the Limit”
          Hackathon 2026, with JetBrains IDEs, Junie and Air. Every number in the app comes with the
          games behind it, so a coach can tell a habit from a coincidence.
        </p>
        {places && (
          <p className="mt-3 max-w-[62ch] text-label text-faint">{placesCredit(places)}</p>
        )}
      </Card>
      <Section title="Links">
        <div className="space-y-4">
          {LINKS.map((g) => (
            <div key={g.group}>
              <div className="mb-1.5 text-label text-faint">{g.group}</div>
              <Card asChild className="divide-y divide-border shadow-1">
                <ul>
                  {g.items.map((l) => (
                    <li key={l.href}>
                      <a
                        href={l.href}
                        target="_blank"
                        rel="noreferrer"
                        className="group flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium text-foreground">
                            {l.name}
                            {'note' in l && (
                              <span className="ml-1.5 text-label font-normal text-faint">
                                {l.note}
                              </span>
                            )}
                          </span>
                          <span className="block truncate font-mono text-label text-muted-foreground">
                            {l.text}
                          </span>
                        </span>
                        <ArrowUpRight
                          className="size-4 shrink-0 text-faint group-hover:text-accent-text"
                          aria-hidden
                        />
                      </a>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}
