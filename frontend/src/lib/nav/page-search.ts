import { MapKind, MapPhase } from '@/api/generated'
import { type Area, AREAS } from '@/lib/map/areas'
import type { PageName } from './nav'

export type PageSearch = {
  window?: string
  vs?: string
  side?: 'blue' | 'red'
  game?: number
  gone?: string
  pick?: string
  item?: string
  player?: string
  kind?: MapKind
  view?: 'difference' | 'balance'
  phase?: MapPhase
  area?: Area
  cell?: string
  chosen?: string
  auto?: true
  show?: string
  league?: string
  patch?: string
  series?: string
  match?: string
  tab?: 'calls'
  matchVs?: string
  matchPick?: string
}

const text = (v: unknown) => (typeof v === 'string' ? v : undefined)
const textOrNumber = (v: unknown) =>
  (typeof v === 'string' || typeof v === 'number') && String(v) ? String(v) : undefined

const isKind = (v: unknown): v is MapKind => Object.values(MapKind).some((kind) => kind === v)

const READ: { [K in keyof PageSearch]-?: (v: unknown) => PageSearch[K] } = {
  window: textOrNumber,
  vs: text,
  side: (v) => (v === 'blue' || v === 'red' ? v : undefined),
  game: (v) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : undefined),
  gone: text,
  pick: text,
  item: text,
  player: text,
  kind: (v) => (v === MapKind.wards || v === MapKind.jungler || !isKind(v) ? undefined : v),
  view: (v) => (v === 'difference' || v === 'balance' ? v : undefined),
  phase: (v) => (typeof v === 'string' && Object.hasOwn(MapPhase, v) ? (v as MapPhase) : undefined),
  area: (v) => AREAS.find((a) => a === v),
  cell: (v) => (/^\d+$/.test(String(v)) ? String(v) : undefined),
  chosen: text,
  auto: (v) => (v === true || v === 'true' ? true : undefined),
  show: text,
  league: text,
  patch: textOrNumber,
  series: text,
  match: text,
  tab: (v) => (v === 'calls' ? v : undefined),
  matchVs: text,
  matchPick: text,
}

export const PAGE_KEYS = {
  start: ['window', 'vs', 'side', 'game'],
  draft: ['window', 'vs', 'auto', 'show'],
  players: ['window', 'side', 'game', 'player'],
  champions: ['window', 'pick', 'league', 'patch'],
  items: ['window', 'item', 'player'],
  jungle: ['window', 'side', 'view', 'phase', 'cell'],
  objectives: ['window', 'side', 'show'],
  maps: ['window', 'kind', 'side', 'view', 'phase', 'area', 'cell'],
  economy: ['window', 'side'],
  matchup: ['window', 'vs', 'gone', 'chosen', 'matchPick'],
  forecast: ['vs', 'series'],
  report: ['window', 'vs'],
  match: ['window', 'match', 'game', 'tab'],
} as const satisfies Record<PageName | 'start', readonly (keyof PageSearch)[]>

export const pageSearch =
  <K extends keyof PageSearch>(...keys: K[]) =>
  (raw: Record<string, unknown>) =>
    Object.fromEntries(keys.map((k) => [k, READ[k](raw[k])])) as Pick<PageSearch, K>

export const searchFor = (page: PageName | 'start' | undefined, raw: Record<string, unknown>) =>
  pageSearch(...(PAGE_KEYS[page ?? 'start'] as readonly (keyof PageSearch)[]))(raw)

export const dropTeam = ({ team: _team, ...rest }: Record<string, unknown>) => rest

export const teamOf = ({ team }: Record<string, unknown>) =>
  typeof team === 'string' && team ? team : undefined

const VERSUS_PAGES: readonly (string | undefined)[] = [undefined, 'draft', 'matchup', 'report']

export const renameOpponent = (
  page: string | undefined,
  { opponent, ...rest }: Record<string, unknown>,
) =>
  typeof opponent === 'string' && opponent && rest.vs === undefined && VERSUS_PAGES.includes(page)
    ? { ...rest, vs: opponent }
    : rest
