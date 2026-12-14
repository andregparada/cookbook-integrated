import { InvalidRecipeUtensilsError } from '@/domain/enterprise/errors/invalid-recipe-utensils-error'
import { RecipeUtensilNames } from './recipe-utensil-names'

describe('RecipeUtensilNames', () => {
  it('should trim utensil names', () => {
    const result = RecipeUtensilNames.create(['  panela de pressão  '])

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.items).toHaveLength(1)
      expect(result.value.items[0].name.value).toBe('Panela de Pressão')
    }
  })

  it('should reject empty utensil names', () => {
    const result = RecipeUtensilNames.create([''])

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeUtensilsError)
  })

  it('should reject whitespace-only utensil names', () => {
    const result = RecipeUtensilNames.create(['   '])

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeUtensilsError)
  })

  it('should reject utensil names that normalize to empty', () => {
    const result = RecipeUtensilNames.create(['!!!'])

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeUtensilsError)
  })

  it('should accept utensil names at the maximum length', () => {
    const result = RecipeUtensilNames.create([
      'a'.repeat(RecipeUtensilNames.MAX_NAME_LENGTH),
    ])

    expect(result.isRight()).toBe(true)
  })

  it('should reject utensil names longer than the maximum length', () => {
    const result = RecipeUtensilNames.create([
      'a'.repeat(RecipeUtensilNames.MAX_NAME_LENGTH + 1),
    ])

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeUtensilsError)
  })

  it('should deduplicate utensils by normalized name keeping the first occurrence', () => {
    const result = RecipeUtensilNames.create([
      'Panela de Pressão',
      'panela de pressao',
    ])

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.items).toHaveLength(1)
      expect(result.value.items[0].name.value).toBe('Panela de Pressão')
      expect(result.value.items[0].normalizedName.value).toBe(
        'panela-de-pressao',
      )
    }
  })

  it('should accept at most the maximum number of utensils', () => {
    const utensils = Array.from(
      { length: RecipeUtensilNames.MAX_UTENSILS },
      (_, index) => `utensil-${index}`,
    )

    const result = RecipeUtensilNames.create(utensils)

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.items).toHaveLength(RecipeUtensilNames.MAX_UTENSILS)
    }
  })

  it('should reject more than the maximum number of utensils after deduplication', () => {
    const utensils = Array.from(
      { length: RecipeUtensilNames.MAX_UTENSILS + 1 },
      (_, index) => `utensil-${index}`,
    )

    const result = RecipeUtensilNames.create(utensils)

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeUtensilsError)
  })
})
