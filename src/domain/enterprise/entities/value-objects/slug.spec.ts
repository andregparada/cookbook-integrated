import { expect } from 'vitest'
import { Slug } from './slug'

it('should be able to create a new slug from text', () => {
  const slug = Slug.createFromText('Example question title')

  expect(slug.value).toEqual('example-question-title')
})

it('should be able to create a slug from text with accents', () => {
  const slug = Slug.createFromText('Soufflé Dish')

  expect(slug.value).toEqual('souffle-dish')
})
