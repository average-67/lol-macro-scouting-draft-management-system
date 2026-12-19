import type { Page } from '@playwright/test'
import { openFilters } from './helpers'

const TEAM = '/teams/cloud9-kia'

/** What differs between the two apps; the specs next to this file are shared. */
export const APP = {
  name: 'Draftbook',
  team: 'cloud9-kia',
  opponent: 'team-liquid-alienware',
  teamPath: TEAM,
  // Every page in the side navigation.
  routes: [
    TEAM,
    `${TEAM}/draft`,
    `${TEAM}/players`,
    `${TEAM}/objectives`,
    `${TEAM}/jungle`,
    `${TEAM}/economy`,
    `${TEAM}/maps`,
    `${TEAM}/matchup`,
    `${TEAM}/report`,
    '/accuracy',
    '/about',
  ],
  // Old addresses and where they lead.
  redirects: [
    ['/summary', TEAM, '/teams'],
    ['/brief', `${TEAM}/report`, '/teams?from=/report'],
    ['/reference', '/accuracy', '/accuracy'],
  ],
  tools: ['Draft board'],
  // Percentages with no x/n beside them, and why.
  percentAllowlist: ['0%', '25%', '50%', '75%', '100%'], // chart axis ticks
  // Endpoints no page calls on purpose, with the reason.
  unusedEndpoints: {
    'GET /api/teams/{team}/flags': 'No LoL page reads it yet; this port adds no page for it.',
    'GET /api/teams/{team}/history': 'No LoL page reads it yet; this port adds no page for it.',
    'GET /api/teams/{team}/protect': 'No LoL page reads it yet; this port adds no page for it.',
    'GET /api/teams/{team}/replay': 'No LoL page reads it yet; this port adds no page for it.',
    'GET /api/players':
      'Player countries still come from player-countries.json; L3 moves them to this endpoint.',
  } as Record<string, string>,
  // Any report page, for the checks that need one.
  anyPage: `${TEAM}/players`,
  mapPage: '/maps',
  report: {
    path: '/report',
    board: {
      button: 'Draft plan',
      rows: ['Our bans', 'Our picks'],
      names: ['Ahri', 'Azir'],
      type: 'az',
    },
  },
  // Filters that change the API call: one per kind, on a page that has them.
  filters: [
    {
      name: 'window',
      path: '/objectives',
      param: 'window',
      act: async (p: Page) =>
        (await openFilters(p)).getByRole('button', { name: /^All games/ }).click(),
    },
    {
      name: 'side',
      path: '/',
      param: 'side',
      act: async (p: Page) => (await openFilters(p)).getByRole('button', { name: /^Blue/ }).click(),
    },
    {
      name: 'side (objectives)',
      path: '/objectives',
      param: 'side',
      act: async (p: Page) => (await openFilters(p)).getByRole('button', { name: /^Blue/ }).click(),
    },
    {
      name: 'side (economy)',
      path: '/economy',
      param: 'side',
      act: async (p: Page) => (await openFilters(p)).getByRole('button', { name: /^Blue/ }).click(),
    },
  ],
}
