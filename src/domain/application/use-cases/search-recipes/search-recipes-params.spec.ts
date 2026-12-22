import {
  RecipeSearchScope,
  hasCatalogFilters,
  IngredientMatchMode,
  UtensilMatchMode,
  normalizeCatalogFilters,
  RecipeListReadModel,
  RecipeSearchSortBy,
  resolveRecipeListReadModel,
} from './search-recipes-params'
import { DifficultyLevel } from '@/domain/enterprise/entities/recipe'

describe('SearchRecipesParams helpers', () => {
  describe('normalizeCatalogFilters', () => {
    it('should treat empty query as omitted', () => {
      const filters = normalizeCatalogFilters({
        query: '   ',
      })

      expect(filters.query).toBeUndefined()
    })

    it('should treat empty ingredient list as omitted', () => {
      const filters = normalizeCatalogFilters({
        ingredients: [],
      })

      expect(filters.ingredients).toBeUndefined()
    })

    it('should treat empty utensil list as omitted', () => {
      const filters = normalizeCatalogFilters({
        utensils: [],
      })

      expect(filters.utensils).toBeUndefined()
    })

    it('should treat empty pantry ingredients list as omitted', () => {
      const filters = normalizeCatalogFilters({
        pantryIngredients: [],
      })

      expect(filters.pantryIngredients).toBeUndefined()
    })

    it('should omit minCoveragePercent from catalog filters', () => {
      const filters = normalizeCatalogFilters({})

      expect(filters).not.toHaveProperty('minCoveragePercent')
    })

    it('should keep maxMissingIngredients when present', () => {
      const filters = normalizeCatalogFilters({
        maxMissingIngredients: 2,
      })

      expect(filters.maxMissingIngredients).toBe(2)
    })

    it('should trim non-empty query', () => {
      const filters = normalizeCatalogFilters({
        query: '  cake  ',
      })

      expect(filters.query).toBe('cake')
    })
  })

  describe('hasCatalogFilters', () => {
    it('should return false when no catalog filters are present', () => {
      expect(hasCatalogFilters({})).toBe(false)
    })

    it('should return true when query is present', () => {
      expect(hasCatalogFilters({ query: 'cake' })).toBe(true)
    })

    it('should return true when difficulty levels are present', () => {
      expect(
        hasCatalogFilters({ difficultyLevel: [DifficultyLevel.EASY] }),
      ).toBe(true)
    })

    it('should return true when max total time is present', () => {
      expect(hasCatalogFilters({ maxTotalTimeInMinutes: 30 })).toBe(true)
    })

    it('should return true when utensils are present', () => {
      expect(hasCatalogFilters({ utensils: ['skillet'] })).toBe(true)
    })

    it('should return true when pantry ingredients are present', () => {
      expect(hasCatalogFilters({ pantryIngredients: ['tomato'] })).toBe(true)
    })

    it('should return true when resolved pantry ingredients are empty', () => {
      expect(hasCatalogFilters({ pantryIngredients: [] })).toBe(true)
    })

    it('should not treat maxMissingIngredients alone as a catalog filter', () => {
      expect(hasCatalogFilters({ maxMissingIngredients: 1 })).toBe(false)
    })

    it('should not treat includeUnspecifiedTime alone as a catalog filter', () => {
      expect(hasCatalogFilters({ includeUnspecifiedTime: true })).toBe(false)
    })
  })

  describe('resolveRecipeListReadModel', () => {
    it('should return catalog card for global scope without filters', () => {
      expect(resolveRecipeListReadModel(RecipeSearchScope.GLOBAL, {})).toBe(
        RecipeListReadModel.CATALOG_CARD,
      )
    })

    it('should return author workspace item for mine scope without filters', () => {
      expect(resolveRecipeListReadModel(RecipeSearchScope.MINE, {})).toBe(
        RecipeListReadModel.AUTHOR_WORKSPACE_ITEM,
      )
    })

    it('should return search result item when catalog filters are present', () => {
      expect(
        resolveRecipeListReadModel(RecipeSearchScope.GLOBAL, {
          query: 'cake',
        }),
      ).toBe(RecipeListReadModel.SEARCH_RESULT_ITEM)

      expect(
        resolveRecipeListReadModel(RecipeSearchScope.MINE, {
          ingredients: ['thyme'],
        }),
      ).toBe(RecipeListReadModel.SEARCH_RESULT_ITEM)
    })

    it('should not treat sortBy alone as a catalog filter', () => {
      expect(hasCatalogFilters({ sortBy: RecipeSearchSortBy.NAME_ASC })).toBe(
        false,
      )
    })

    it('should not treat ingredientMatch alone as a catalog filter', () => {
      expect(
        hasCatalogFilters({ ingredientMatch: IngredientMatchMode.ALL }),
      ).toBe(false)
    })

    it('should not treat utensilMatch alone as a catalog filter', () => {
      expect(hasCatalogFilters({ utensilMatch: UtensilMatchMode.ANY })).toBe(
        false,
      )
    })
  })
})
