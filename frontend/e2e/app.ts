import type { Page } from '@playwright/test'
import { openFilters } from './helpers'

/** What differs between the two apps; the specs next to this file are shared. */
export const APP = {
  name: 'Draftbook',
  team: 'cloud9-kia',
  opponent: 'team-liquid-alienware',
  // Every page in the side navigation.
  routes: ['/', '/draft', '/players', '/objectives', '/jungle', '/economy', '/maps', '/matchup', '/report', '/accuracy', '/about'],
  // Old addresses and where they lead.
  redirects: [['/summary', '/'], ['/brief', '/report'], ['/reference', '/accuracy']],
  tools: ['Draft board'],
  // Percentages with no x/n beside them, and why.
  percentAllowlist: ['0%', '25%', '50%', '75%', '100%'], // chart axis ticks
  // Endpoints no page calls on purpose, with the reason.
  unusedEndpoints: {
    'GET /api/champions/{champion}/lanes': 'Finding: no page shows a champion\'s lane counters yet; allowlisted until the Draft board gets that view.',
  } as Record<string, string>,
  // Any report page, for the checks that need one.
  anyPage: '/players',
  mapPage: '/maps',
  report: { path: '/report', board: { button: 'Draft plan', rows: ['Our bans', 'Our picks'], names: ['Ahri', 'Azir'], type: 'az' } },
  // Filters that change the API call: one per kind, on a page that has them.
  filters: [
    { name: 'window', path: '/objectives', param: 'window', act: async (p: Page) => (await openFilters(p)).getByRole('button', { name: /^All games/ }).click() },
    { name: 'side', path: '/', param: 'side', act: async (p: Page) => (await openFilters(p)).getByRole('button', { name: /^Blue/ }).click() },
    { name: 'side (objectives)', path: '/objectives', param: 'side', act: async (p: Page) => (await openFilters(p)).getByRole('button', { name: /^Blue/ }).click() },
    { name: 'side (economy)', path: '/economy', param: 'side', act: async (p: Page) => (await openFilters(p)).getByRole('button', { name: /^Blue/ }).click() },
  ],
}
