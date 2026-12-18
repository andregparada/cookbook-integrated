import { InvalidRecipeUtensilsError } from '@/domain/enterprise/errors/invalid-recipe-utensils-error'
import {
  RecipeUtensilNames,
  toRecipeUtensilNameInputs,
} from './recipe-utensil-names'

describe('RecipeUtensilNames', () => {
  it('should treat a string as a mandatory utensil and trim the name', () => {
    const result = RecipeUtensilNames.create(
      toRecipeUtensilNameInputs(['  panela de pressão  ']),
    )

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.items).toHaveLength(1)
      expect(result.value.items[0].name.value).toBe('Panela de Pressão')
      expect(result.value.items[0].optional).toBe(false)
    }
  })

  it('should treat an object with omitted optional as mandatory', () => {
    const result = RecipeUtensilNames.create(
      toRecipeUtensilNameInputs([{ name: '  faca  ' }]),
    )

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.items).toHaveLength(1)
      expect(result.value.items[0].name.value).toBe('Faca')
      expect(result.value.items[0].optional).toBe(false)
    }
  })

  it('should keep optional when the object sets it', () => {
    const result = RecipeUtensilNames.create(
      toRecipeUtensilNameInputs([{ name: 'Faca', optional: true }]),
    )

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.items[0].optional).toBe(true)
    }
  })

  it('should reject empty utensil names', () => {
    const result = RecipeUtensilNames.create(toRecipeUtensilNameInputs(['']))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeUtensilsError)
  })

  it('should reject whitespace-only utensil names', () => {
    const result = RecipeUtensilNames.create(toRecipeUtensilNameInputs(['   ']))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeUtensilsError)
  })

  it('should reject utensil names that normalize to empty', () => {
    const result = RecipeUtensilNames.create(toRecipeUtensilNameInputs(['!!!']))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeUtensilsError)
  })

  it('should accept utensil names at the maximum length', () => {
    const result = RecipeUtensilNames.create(
      toRecipeUtensilNameInputs([
        'a'.repeat(RecipeUtensilNames.MAX_NAME_LENGTH),
      ]),
    )

    expect(result.isRight()).toBe(true)
  })

  it('should reject utensil names longer than the maximum length', () => {
    const result = RecipeUtensilNames.create(
      toRecipeUtensilNameInputs([
        'a'.repeat(RecipeUtensilNames.MAX_NAME_LENGTH + 1),
      ]),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeUtensilsError)
  })

  it('should deduplicate utensils by normalized name keeping the first occurrence', () => {
    const result = RecipeUtensilNames.create(
      toRecipeUtensilNameInputs(['Panela de Pressão', 'panela de pressao']),
    )

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.items).toHaveLength(1)
      expect(result.value.items[0].name.value).toBe('Panela de Pressão')
      expect(result.value.items[0].normalizedName.value).toBe(
        'panela-de-pressao',
      )
      expect(result.value.items[0].optional).toBe(false)
    }
  })

  it('should make the link mandatory when any repeated name is mandatory', () => {
    const result = RecipeUtensilNames.create([
      { name: 'Panela de Pressão', optional: true },
      { name: 'panela de pressao', optional: false },
    ])

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.items).toHaveLength(1)
      expect(result.value.items[0].name.value).toBe('Panela de Pressão')
      expect(result.value.items[0].optional).toBe(false)
    }
  })

  it('should keep the link mandatory when a later repeat is optional', () => {
    const result = RecipeUtensilNames.create([
      { name: 'Faca', optional: false },
      { name: 'faca', optional: true },
    ])

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.items).toHaveLength(1)
      expect(result.value.items[0].optional).toBe(false)
    }
  })

  it('should keep the link optional when every occurrence is optional', () => {
    const result = RecipeUtensilNames.create([
      { name: 'Faca', optional: true },
      { name: 'faca', optional: true },
    ])

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.items).toHaveLength(1)
      expect(result.value.items[0].name.value).toBe('Faca')
      expect(result.value.items[0].optional).toBe(true)
    }
  })

  it('should accept at most the maximum number of utensils', () => {
    const utensils = Array.from(
      { length: RecipeUtensilNames.MAX_UTENSILS },
      (_, index) => `utensil-${index}`,
    )

    const result = RecipeUtensilNames.create(
      toRecipeUtensilNameInputs(utensils),
    )

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.items).toHaveLength(RecipeUtensilNames.MAX_UTENSILS)
    }
  })

  it('should accept more than the maximum raw entries when deduplication stays within the cap', () => {
    const utensils = Array.from(
      { length: RecipeUtensilNames.MAX_UTENSILS },
      (_, index) => ({
        name: `utensil-${index}`,
        optional: false,
      }),
    )
    utensils.push({ name: 'utensil-0', optional: true })

    const result = RecipeUtensilNames.create(utensils)

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.items).toHaveLength(RecipeUtensilNames.MAX_UTENSILS)
      expect(result.value.items[0].optional).toBe(false)
    }
  })

  it('should reject more than the maximum number of utensils after deduplication', () => {
    const utensils = Array.from(
      { length: RecipeUtensilNames.MAX_UTENSILS + 1 },
      (_, index) => `utensil-${index}`,
    )

    const result = RecipeUtensilNames.create(
      toRecipeUtensilNameInputs(utensils),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeUtensilsError)
  })
})
