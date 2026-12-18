import { expect } from 'vitest'
import { NormalizedName } from './normalized-name'

it('should be able to create a normalized name from text', () => {
  const normalizedName = NormalizedName.createFromText('Crème de Menthe')

  expect(normalizedName.value).toEqual('creme-de-menthe')
})

it('should treat different casing as the same normalized name', () => {
  const first = NormalizedName.createFromText('Egg')
  const second = NormalizedName.createFromText('egg')

  expect(first.value).toEqual(second.value)
})
