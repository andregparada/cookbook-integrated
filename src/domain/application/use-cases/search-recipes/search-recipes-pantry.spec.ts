import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import { RecipeStatus } from '@/domain/enterprise/entities/recipe'
import { RecipeSearchResultItem } from '@/domain/enterprise/entities/value-objects/recipe-search-result-item'
import { RecipeSearchScope } from '../../repositories/recipes-repository'
import { SearchRecipesUseCase } from './search-recipes'
import {
  RecipeListReadModel,
  RecipeSearchSortBy,
} from './search-recipes-params'
import { resolveRecipePantryCoverage } from './recipe-pantry-coverage'
import {
  makeSearchRecipesSut,
  SearchRecipesSut,
  seedChef,
  seedIngredient as seedIngredientFromSut,
  seedPublishedRecipe,
  seedPublishedRecipeWithIngredientLines,
} from 'test/sut/search-recipes-sut'

let ctx: SearchRecipesSut
let sut: SearchRecipesUseCase
let inMemoryRecipesRepository: SearchRecipesSut['inMemoryRecipesRepository']
let inMemoryIngredientsRepository: SearchRecipesSut['inMemoryIngredientsRepository']

beforeEach(() => {
  ctx = makeSearchRecipesSut()
  ;({ sut, inMemoryRecipesRepository, inMemoryIngredientsRepository } = ctx)
})

async function seedIngredient(name: string, id?: UniqueEntityID) {
  return seedIngredientFromSut(ctx, name, id)
}

function asSearchResultItem(item: unknown): RecipeSearchResultItem {
  expect(item).toBeInstanceOf(RecipeSearchResultItem)

  return item as RecipeSearchResultItem
}

describe('Search Recipes — pantry', () => {
  it('should return only recipes whose required ingredients are all in the pantry', async () => {
    const tomato = await seedIngredient('Tomato')
    const onion = await seedIngredient('Onion')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }],
      { name: 'Tomato Pasta' },
    )

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }, { ingredientId: onion.id }],
      { name: 'Tomato Onion Stew' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      pantryIngredients: ['tomato'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(
        RecipeListReadModel.SEARCH_RESULT_ITEM,
      )
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Tomato Pasta')

      const item = asSearchResultItem(result.value.result.items[0])

      expect(item.coveragePercent).toBe(100)
      expect(item.missingIngredients).toEqual([])
    }
  })

  it('should ignore an optional-only ingredient when checking full pantry coverage', async () => {
    const tomato = await seedIngredient('Tomato')
    const basil = await seedIngredient('Basil')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }, { ingredientId: basil.id, optional: true }],
      { name: 'Tomato Pasta' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      pantryIngredients: ['tomato'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Tomato Pasta')

      const item = asSearchResultItem(result.value.result.items[0])

      expect(item.coveragePercent).toBe(100)
      expect(item.missingIngredients).toEqual([])
    }
  })

  it('should treat an empty pantry ingredients list as pantry mode off', async () => {
    await seedPublishedRecipe(ctx, { name: 'Published Recipe' })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      pantryIngredients: [],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(RecipeListReadModel.CATALOG_CARD)
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0]).not.toHaveProperty('coveragePercent')
      expect(result.value.result.items[0]).not.toHaveProperty(
        'missingIngredients',
      )
    }
  })

  it('should ignore an unknown pantry term without creating an ingredient', async () => {
    const tomato = await seedIngredient('Tomato')
    const catalogSize = inMemoryIngredientsRepository.items.length

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }],
      { name: 'Tomato Pasta' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      pantryIngredients: ['tomato', 'ghost-pepper'],
    })

    expect(result.isRight()).toBe(true)
    expect(inMemoryIngredientsRepository.items).toHaveLength(catalogSize)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Tomato Pasta')
    }
  })

  it('should keep pantry mode on with an empty page when no pantry term resolves', async () => {
    const tomato = await seedIngredient('Tomato')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }],
      { name: 'Tomato Pasta' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      pantryIngredients: ['ghost-pepper'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(
        RecipeListReadModel.SEARCH_RESULT_ITEM,
      )
      expect(result.value.result.items).toHaveLength(0)
      expect(result.value.result.meta.totalItems).toBe(0)
    }
  })

  it('should expose integer coveragePercent 100 on pantry results', async () => {
    const tomato = await seedIngredient('Tomato')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }],
      { name: 'Tomato Pasta' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      pantryIngredients: ['tomato'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      const item = asSearchResultItem(result.value.result.items[0])

      expect(item.coveragePercent).toBe(100)
      expect(Number.isInteger(item.coveragePercent)).toBe(true)
    }
  })

  it('should return a mine draft with no required ingredient at full pantry coverage', async () => {
    const chef = seedChef(ctx, { userName: 'author' })
    const tomato = await seedIngredient('Tomato')

    await seedPublishedRecipe(ctx, {
      authorId: chef.id,
      name: 'Draft Without Required Ingredient',
      status: RecipeStatus.DRAFT,
      publishedAt: null,
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.MINE,
      actorId: chef.id.toString(),
      pantryIngredients: [tomato.id.toString()],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe(
        'Draft Without Required Ingredient',
      )

      const item = asSearchResultItem(result.value.result.items[0])

      expect(item.coveragePercent).toBe(100)
      expect(item.missingIngredients).toEqual([])
    }
  })

  it('should combine pantry coverage with query by AND', async () => {
    const tomato = await seedIngredient('Tomato')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }],
      { name: 'Tomato Pasta' },
    )

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }],
      { name: 'Tomato Soup' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      pantryIngredients: ['tomato'],
      query: 'pasta',
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Tomato Pasta')
    }
  })

  it('should keep the published recipe in pantry mode while hiding draft and soft-deleted in global scope', async () => {
    const tomato = await seedIngredient('Tomato')
    const lines = [{ ingredientId: tomato.id }]

    const { chef: author } = await seedPublishedRecipeWithIngredientLines(
      ctx,
      lines,
      { name: 'Published Tomato Pasta' },
    )

    await seedPublishedRecipeWithIngredientLines(ctx, lines, {
      authorId: author.id,
      name: 'Draft Tomato Pasta',
      status: RecipeStatus.DRAFT,
      publishedAt: null,
    })

    const { recipe: deleted } = await seedPublishedRecipeWithIngredientLines(
      ctx,
      lines,
      {
        authorId: author.id,
        name: 'Deleted Tomato Pasta',
      },
    )

    deleted.softDelete()
    await inMemoryRecipesRepository.save(deleted)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      pantryIngredients: ['tomato'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Published Tomato Pasta')
    }
  })

  it('should include a recipe missing up to maxMissingIngredients required items', async () => {
    const tomato = await seedIngredient('Tomato')
    const onion = await seedIngredient('Onion')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }, { ingredientId: onion.id }],
      { name: 'Tomato Onion Stew' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      pantryIngredients: ['tomato'],
      maxMissingIngredients: 1,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Tomato Onion Stew')

      const item = asSearchResultItem(result.value.result.items[0])

      expect(item.coveragePercent).toBe(50)
      expect(item.missingIngredients).toEqual([
        expect.objectContaining({
          name: 'Onion',
        }),
      ])
      expect(item.missingIngredients?.[0].id.equals(onion.id)).toBe(true)
    }
  })

  it('should exclude a recipe missing more required ingredients than maxMissingIngredients', async () => {
    const tomato = await seedIngredient('Tomato')
    const onion = await seedIngredient('Onion')
    const garlic = await seedIngredient('Garlic')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [
        { ingredientId: tomato.id },
        { ingredientId: onion.id },
        { ingredientId: garlic.id },
      ],
      { name: 'Tomato Onion Garlic Stew' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      pantryIngredients: ['tomato'],
      maxMissingIngredients: 1,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
      expect(result.value.result.meta.totalItems).toBe(0)
    }
  })

  it('should keep full-coverage recipes when maxMissingIngredients is present', async () => {
    const tomato = await seedIngredient('Tomato')
    const onion = await seedIngredient('Onion')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }],
      { name: 'Tomato Pasta' },
    )

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }, { ingredientId: onion.id }],
      { name: 'Tomato Onion Stew' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      pantryIngredients: ['tomato'],
      maxMissingIngredients: 1,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items.map((item) => item.name)).toEqual([
        'Tomato Pasta',
        'Tomato Onion Stew',
      ])

      const fullCoverage = asSearchResultItem(result.value.result.items[0])

      expect(fullCoverage.coveragePercent).toBe(100)
      expect(fullCoverage.missingIngredients).toEqual([])
    }
  })

  it('should rank by missing count, then integer coveragePercent, then id', async () => {
    const tomato = await seedIngredient('Tomato')
    const onion = await seedIngredient('Onion')
    const garlic = await seedIngredient('Garlic')
    const laterId = new UniqueEntityID('00000000-0000-0000-0000-000000000002')
    const earlierId = new UniqueEntityID('00000000-0000-0000-0000-000000000001')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [
        { ingredientId: tomato.id },
        { ingredientId: onion.id },
        { ingredientId: garlic.id },
      ],
      { name: 'Two Missing' },
    )

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }],
      { name: 'Full Coverage' },
    )

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }, { ingredientId: onion.id }],
      { name: 'Later Id Same Coverage' },
      laterId,
    )

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }, { ingredientId: onion.id }],
      { name: 'Earlier Id Same Coverage' },
      earlierId,
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      pantryIngredients: ['tomato'],
      maxMissingIngredients: 2,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items.map((item) => item.name)).toEqual([
        'Full Coverage',
        'Earlier Id Same Coverage',
        'Later Id Same Coverage',
        'Two Missing',
      ])
      expect(result.value.result.meta.totalItems).toBe(4)
    }
  })

  it('should rank two thirds coverage ahead of one half when both miss one required ingredient', async () => {
    const tomato = await seedIngredient('Tomato')
    const onion = await seedIngredient('Onion')
    const garlic = await seedIngredient('Garlic')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }, { ingredientId: garlic.id }],
      { name: 'One Half Coverage' },
    )

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [
        { ingredientId: tomato.id },
        { ingredientId: onion.id },
        { ingredientId: garlic.id },
      ],
      { name: 'Two Thirds Coverage' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      pantryIngredients: ['tomato', 'onion'],
      maxMissingIngredients: 1,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items.map((item) => item.name)).toEqual([
        'Two Thirds Coverage',
        'One Half Coverage',
      ])

      const twoThirds = asSearchResultItem(result.value.result.items[0])
      const oneHalf = asSearchResultItem(result.value.result.items[1])

      expect(twoThirds.coveragePercent).toBe(67)
      expect(oneHalf.coveragePercent).toBe(50)
    }
  })

  it('should ignore sortBy when maxMissingIngredients ranks the pantry list', async () => {
    const tomato = await seedIngredient('Tomato')
    const onion = await seedIngredient('Onion')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }, { ingredientId: onion.id }],
      { name: 'Apple Stew' },
    )

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }],
      { name: 'Zucchini Pasta' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      pantryIngredients: ['tomato'],
      maxMissingIngredients: 1,
      sortBy: RecipeSearchSortBy.NAME_ASC,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items.map((item) => item.name)).toEqual([
        'Zucchini Pasta',
        'Apple Stew',
      ])
    }
  })

  it('should ignore maxMissingIngredients when pantry ingredients are omitted', async () => {
    await seedPublishedRecipe(ctx, { name: 'Published Recipe' })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      maxMissingIngredients: 1,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(RecipeListReadModel.CATALOG_CARD)
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Published Recipe')
      expect(result.value.result.items[0]).not.toHaveProperty('coveragePercent')
      expect(result.value.result.items[0]).not.toHaveProperty(
        'missingIngredients',
      )
    }
  })

  it('should return a mine draft with no required ingredient at full coverage when maxMissingIngredients is present', async () => {
    const chef = seedChef(ctx, { userName: 'author' })
    const tomato = await seedIngredient('Tomato')

    await seedPublishedRecipe(ctx, {
      authorId: chef.id,
      name: 'Draft Without Required Ingredient',
      status: RecipeStatus.DRAFT,
      publishedAt: null,
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.MINE,
      actorId: chef.id.toString(),
      pantryIngredients: [tomato.id.toString()],
      maxMissingIngredients: 1,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe(
        'Draft Without Required Ingredient',
      )

      const item = asSearchResultItem(result.value.result.items[0])

      expect(item.coveragePercent).toBe(100)
      expect(item.missingIngredients).toEqual([])
    }
  })
})

describe('resolveRecipePantryCoverage', () => {
  it('should list missing required ingredients as id and catalog name in first required position order', () => {
    const coverage = resolveRecipePantryCoverage(
      [
        {
          ingredientId: 'basil',
          optional: true,
          position: 0,
          name: 'Basil',
        },
        {
          ingredientId: 'onion',
          optional: false,
          position: 2,
          name: 'Onion',
        },
        {
          ingredientId: 'tomato',
          optional: false,
          position: 1,
          name: 'Tomato',
        },
        {
          ingredientId: 'onion',
          optional: false,
          position: 3,
          name: 'Onion',
        },
      ],
      [],
    )

    expect(coverage.coveragePercent).toBe(0)
    expect(coverage.missingIngredients).toEqual([
      { id: 'tomato', name: 'Tomato' },
      { id: 'onion', name: 'Onion' },
    ])
  })

  it('should round coveragePercent to the nearest integer and round half up', () => {
    expect(
      resolveRecipePantryCoverage(
        [
          {
            ingredientId: 'a',
            optional: false,
            position: 0,
            name: 'A',
          },
          {
            ingredientId: 'b',
            optional: false,
            position: 1,
            name: 'B',
          },
          {
            ingredientId: 'c',
            optional: false,
            position: 2,
            name: 'C',
          },
        ],
        ['a'],
      ).coveragePercent,
    ).toBe(33)

    expect(
      resolveRecipePantryCoverage(
        [
          {
            ingredientId: 'a',
            optional: false,
            position: 0,
            name: 'A',
          },
          {
            ingredientId: 'b',
            optional: false,
            position: 1,
            name: 'B',
          },
          {
            ingredientId: 'c',
            optional: false,
            position: 2,
            name: 'C',
          },
        ],
        ['a', 'b'],
      ).coveragePercent,
    ).toBe(67)

    expect(
      resolveRecipePantryCoverage(
        Array.from({ length: 8 }, (_, position) => ({
          ingredientId: `ingredient-${position}`,
          optional: false,
          position,
          name: `Ingredient ${position}`,
        })),
        ['ingredient-0'],
      ).coveragePercent,
    ).toBe(13)
  })
})
