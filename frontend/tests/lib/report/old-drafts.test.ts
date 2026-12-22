import { expect, test, vi } from 'vitest'
import oldDrafts from '../../../e2e/fixtures/old-report-draft.json'
import { NOT_IN_DATA } from '@/lib/nav/carry'
import { draftKey, loadDraft, loadTemplates, withoutBadges } from '@/lib/report/report-store'

const { 'report-templates:lol': templates, 'report-sheet-theme': _, ...drafts } = oldDrafts

const oneList = <T extends { cover: string[]; later: string[] }>({ cover, later, ...rest }: T) => ({
  ...rest,
  sections: [...cover, ...later],
  size: {},
})

test('every old saved draft and template loads as one list with all its content', () => {
  expect(Object.keys(drafts).length).toBeGreaterThan(0)
  for (const [key, value] of Object.entries(drafts)) {
    localStorage.setItem(key, JSON.stringify(value))
    expect(loadDraft(key)).toEqual(oneList(value))
  }
  localStorage.setItem('report-templates:lol', JSON.stringify(templates))
  expect(loadTemplates('lol')).toEqual(
    templates.map((t) => ({ name: t.name, layout: withoutBadges(oneList(t.layout) as never) })),
  )
})

test('the saved keys stay as they were, with none for an opponent not in the data', () => {
  expect(draftKey('lol', 'cloud9-kia', NOT_IN_DATA)).toBe(
    'report-draft:lol:cloud9-kia:none:default',
  )
  expect(draftKey('lol', 'cloud9-kia', 'lyon', 'lcs-split-3-2026')).toBe(
    'report-draft:lol:cloud9-kia:lyon:lcs-split-3-2026',
  )
})

test('the paper colour loads from and saves to report-sheet-theme', async () => {
  const load = async (stored: string) => {
    localStorage.setItem('report-sheet-theme', stored)
    vi.resetModules()
    return (await import('@/lib/report/sheet-theme')).useSheetTheme
  }
  const store = await load(JSON.stringify('dark'))
  expect(store.getState().theme).toBe('dark')
  store.getState().set('light')
  expect(localStorage.getItem('report-sheet-theme')).toBe(JSON.stringify('light'))
  expect((await load('not json')).getState().theme).toBe('light')
})
