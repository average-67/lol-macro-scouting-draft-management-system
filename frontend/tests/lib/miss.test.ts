import { expect, it } from 'vitest'
import { stood } from '@/lib/forecast/miss'
import { nth } from '@/lib/text/format'

it('counts places the English way', () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 102, 112].map(nth)).toEqual([
    '1st',
    '2nd',
    '3rd',
    '4th',
    '11th',
    '12th',
    '13th',
    '21st',
    '102nd',
    '112th',
  ])
})

it('says where the champion taken stood, and why it was missed', () => {
  expect(stood({ hit: true, place: 2, miss: null })).toBe('2nd on our list')
  expect(stood({ hit: false, place: 7, miss: 'close' })).toBe('7th on our list')
  expect(stood({ hit: false, place: 23, miss: 'new_to_player' })).toBe(
    'First time for the player, 23rd on our list',
  )
  expect(stood({ hit: false, place: null, miss: 'unseen' })).toBe('Never picked or banned before')
  expect(stood({ hit: null, place: null, miss: null })).toBe('No list for this step')
})
