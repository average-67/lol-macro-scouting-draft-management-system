import { expect, it } from 'vitest'
import { forChampion, forItem, forPage } from '@/lib/game/outfit'

it('a champion has its own hat, thing and hair', () => {
  const jinx = forChampion('Jinx', 'Jinx')
  expect([jinx.hat[0], jinx.thing[0], jinx.tip]).toEqual(['braids', 'launcher', 'Dressed as Jinx'])
  expect(forChampion('Lux', 'Lux').hat[1]).not.toBe(forChampion('Lux', 'Lux').coat)
})

it('a champion newer than the list still gets something to wear', () => {
  expect(forChampion('Nobody', 'Nobody').thing[0]).toBe('sword')
})

it('reads the kind of an item from its name', () => {
  const holds = (item: string) => forItem(item).thing[0]
  expect(holds("Sorcerer's Shoes")).toBe('boots')
  expect(holds('Black Cleaver')).toBe('axe')
  expect(holds('Eclipse')).toBe('sword')
  expect(holds("Zhonya's Hourglass")).toBe('hourglass')
  expect(holds("Randuin's Omen")).toBe('shield')
  expect(forItem("Rabadon's Deathcap").hat[0]).toBe('wizard')
})

it('a page gives him something to hold, Start does not', () => {
  expect(forPage('economy')?.thing[0]).toBe('coin')
  expect(forPage('start')).toBeUndefined()
})
