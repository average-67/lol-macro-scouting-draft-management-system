import { Sword } from 'lucide-react'
import type { Player, PoolChampion, Share } from '@/api/generated'
import { Dashes } from '@/components/shared/bars'
import { ChampionIcon, TileArt, useSplash } from '@/components/shared/champion-icon'
import { GoPicture } from '@/components/shared/go'
import { Hero, type HeroStat, PictureTile } from '@/components/shared/hero'
import { Hint } from '@/components/shared/hint'
import { LaneLeaders } from '@/components/shared/lane-leaders'
import { Block } from '@/components/shared/layout'
import { ChampionName } from '@/components/shared/names'
import { withCounts } from '@/components/shared/share'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useLinks } from '@/hooks/use-links'
import { isSmall, live, numberOf, pct, percentText, shareText } from '@/lib/stats/shapes'
import { cn } from '@/lib/utils'
import { tipOn } from '@/lib/app/tips'
import { pairCard } from '@/lib/stats/tip-cards'
import { shareRow } from '@/lib/stats/tip-rows'
import { capitalise } from '@/lib/text/format'
import { knownFor } from './known-for'
import { PlayerName } from './player-name'
import { TraitList } from './trait-list'

const ROWS = 6
const MOST = 3
const NOTHING: Share = { count: 0, total: 0 }
const COLUMNS: {
  label: string
  of: (c: PoolChampion) => Share | null | undefined
  look: string
}[] = [
  { label: 'Picked', of: (c) => c.games, look: 'bg-(--kind-smoke)' },
  { label: 'Won', of: (c) => c.won, look: 'bg-(--kind-recon)' },
  { label: 'Picked when open', of: (c) => c.open_picked, look: 'bg-(--kind-placeable)' },
]

type PoolProps = { player: string; list: PoolChampion[]; elsewhere?: boolean }

function Pool({ player, list, elsewhere }: PoolProps) {
  const rows = list.slice(0, ROWS)
  const columns = COLUMNS.filter(({ of }) => rows.some((c) => live(of(c)))).map((x) => ({
    ...x,
    most: Math.max(1, ...rows.map((c) => pct(x.of(c) ?? NOTHING))),
  }))
  return (
    <Table
      label={`${player} champions${elsewhere ? ' for other teams' : ''}`}
      className="max-sm:[&_td]:px-1.5 max-sm:[&_th]:px-1.5"
    >
      <TableHeader>
        <TableRow>
          <TableHead>Champion</TableHead>
          {columns.map((x) => (
            <TableHead key={x.label}>{x.label}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((c) => (
          <TableRow
            key={c.champion}
            {...tipOn({
              title: c.champion,
              sub: player,
              rows: COLUMNS.flatMap(({ label, of, look }) => {
                const share = of(c)
                return live(share) ? [shareRow(label, share, look)] : []
              }),
            })}
          >
            <TableCell>
              <span className="flex items-center gap-2 font-medium">
                <ChampionIcon name={c.champion} size={32} />
                <ChampionName name={c.champion} />
              </span>
            </TableCell>
            {columns.map(({ label, of, most, look }) => {
              const share = of(c)
              return (
                <TableCell key={label}>
                  {live(share) ? (
                    <span
                      className={cn(
                        'inline-block w-24 text-left',
                        isSmall(share) && 'text-muted-foreground',
                      )}
                    >
                      {percentText(share)}
                      <Dashes
                        part={pct(share) / most}
                        look={cn(look, isSmall(share) && 'opacity-few')}
                      />
                    </span>
                  ) : (
                    '—'
                  )}
                </TableCell>
              )
            })}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

type PlayerProps = { p: Player }

/** The player picked, on the champion they play most: what they are known for, and how that champion goes. */
export function PlayerHero({ p, main }: PlayerProps & { main?: PoolChampion }) {
  const links = useLinks()
  const known = knownFor(p)
  const stats: HeroStat[] = main
    ? [
        { label: 'Picked', ...numberOf(main.games) },
        { label: 'Won', ...numberOf(main.won) },
        ...(live(main.open_picked)
          ? [
              {
                label: 'When open',
                ...numberOf(main.open_picked),
                tip: {
                  title: `${main.champion} when open`,
                  foot: ['Open: neither team had banned or picked it.'],
                },
              },
            ]
          : []),
      ]
    : []
  return (
    <Hero
      mark="crown"
      title={p.role ? capitalise(p.role) : 'Role unknown'}
      lead="On the champion they play most."
      name={<PlayerName name={p.name} />}
      note={
        main && (
          <span className="mt-1 inline-flex gap-2 align-middle">
            {p.champions
              .filter((c) => c.games.count > 0)
              .slice(0, MOST)
              .map((c) => (
                <span
                  key={c.champion}
                  className="flex"
                  {...tipOn(
                    pairCard(c.champion, [
                      {
                        name: 'Picked',
                        share: c.games,
                        look: COLUMNS[0]!.look,
                      },
                      { name: 'Won', share: c.won, look: COLUMNS[1]!.look },
                    ]),
                  )}
                >
                  <GoPicture
                    go={links.champion(c.champion)}
                    label={c.champion}
                    className="lift shadow-none! hover:shadow-(--shadow-2)!"
                  >
                    <ChampionIcon name={c.champion} size={32} />
                  </GoPicture>
                </span>
              ))}
          </span>
        )
      }
      ground={useSplash(main?.champion)}
      stats={stats}
    >
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
        {known.map((k) => (
          <li key={k.label} className="self-center text-label font-medium">
            <Hint tip={k.why}>{k.label}</Hint>
          </li>
        ))}
        {main && (
          <li>
            <LaneLeaders
              champion={main.champion}
              role={p.role}
              label={`Who beats ${main.champion} in lane?`}
            />
          </li>
        )}
      </ul>
    </Hero>
  )
}

/** Another champion of theirs; it opens the page of that champion. */
export function AlsoPlays({ c }: { c: PoolChampion }) {
  const links = useLinks()
  const won = numberOf(c.won, 'games won')
  return (
    <PictureTile
      name="Also plays"
      call={{
        page: links.champion(c.champion),
        title: c.champion,
        ...won,
        word: 'won',
        league: (
          <>
            {withCounts(`Picked ${shareText(c.games)}`)}
            {live(c.open_picked) && (
              <span className="ml-2 whitespace-nowrap">
                <span data-tip="Picked when open: not banned and not taken by the other team">
                  <Sword aria-hidden className="mr-1 inline size-3.5 align-[-2px]" />
                  <span className="sr-only">when open </span>
                </span>
                {withCounts(shareText(c.open_picked))}
              </span>
            )}
          </>
        ),
        art: <TileArt name={c.champion} />,
      }}
    />
  )
}

export const PoolBlock = ({ p, list }: PlayerProps & { list: PoolChampion[] }) => (
  <Block
    mark="crown"
    title={`What else does ${p.name} play?`}
    lead="The most played first."
    sub="Picked when open: games they took it when neither team had banned or picked it."
  >
    <Pool player={p.name} list={list} />
  </Block>
)

export const BeforeBlock = ({ p }: PlayerProps) => (
  <Block
    mark="crown"
    title="What did they play before?"
    lead={`${p.name}'s champions with other teams.`}
    sub="History only: it does not count for the forecasts."
  >
    <Pool player={p.name} list={p.before ?? []} elsewhere />
  </Block>
)

export const TraitsBlock = ({ p }: PlayerProps) => (
  <Block
    mark="level"
    title={`How does ${p.name} play?`}
    lead="Further right: higher in the role."
    sub="The bar is the rank in the role, the line in the middle is the middle rank. The cup: the average of the role in their league."
  >
    <TraitList traits={p.traits ?? []} />
  </Block>
)
