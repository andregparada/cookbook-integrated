import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import {
  makeRecipe,
  makeRecipeWithIngredients,
} from 'test/factories/make-recipe'
import { makeChef } from 'test/factories/make-chef'
import { SearchRecipesUseCase } from './search-recipes'
import { RecipeStatus } from '@/domain/enterprise/entities/recipe'
import { RecipeSearchScope } from '../../repositories/recipes-repository'
import {
  IngredientMatchMode,
  RecipeListReadModel,
} from './search-recipes-params'
import {
  makeSearchRecipesSut,
  SearchRecipesSut,
  seedIngredient as seedIngredientFromSut,
  seedPublishedRecipeWithIngredientLines,
} from 'test/sut/search-recipes-sut'

let ctx: SearchRecipesSut
let sut: SearchRecipesUseCase
let inMemoryChefsRepository: SearchRecipesSut['inMemoryChefsRepository']
let inMemoryRecipesRepository: SearchRecipesSut['inMemoryRecipesRepository']

beforeEach(() => {
  ctx = makeSearchRecipesSut()
  ;({ sut, inMemoryChefsRepository, inMemoryRecipesRepository } = ctx)
})

async function seedIngredient(name: string, id?: UniqueEntityID) {
  return seedIngredientFromSut(ctx, name, id)
}

describe('Search Recipes — ingredients', () => {
  it('should treat empty ingredients list as no catalog filter', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const recipe = makeRecipe({
      authorId: author.id,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      ingredients: [],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(RecipeListReadModel.CATALOG_CARD)
    }
  })

  it('should return recipes that contain all required ingredients by default', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const chicken = await seedIngredient('Chicken')
    const potato = await seedIngredient('Potato')
    const onion = await seedIngredient('Onion')

    const matchingRecipe = makeRecipeWithIngredients(
      author.id,
      [chicken.id, potato.id],
      { name: 'Chicken Potato Stew' },
    )

    const partialRecipe = makeRecipeWithIngredients(author.id, [chicken.id], {
      name: 'Chicken Only',
    })

    const otherRecipe = makeRecipeWithIngredients(author.id, [onion.id], {
      name: 'Onion Soup',
    })

    await inMemoryRecipesRepository.create(matchingRecipe)
    await inMemoryRecipesRepository.create(partialRecipe)
    await inMemoryRecipesRepository.create(otherRecipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      ingredients: ['chicken', 'potato'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Chicken Potato Stew')
    }
  })

  it('should return recipes that contain any required ingredient when ingredientMatch is ANY', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const chicken = await seedIngredient('Chicken')
    const potato = await seedIngredient('Potato')

    const chickenRecipe = makeRecipeWithIngredients(author.id, [chicken.id], {
      name: 'Chicken Dish',
    })

    const potatoRecipe = makeRecipeWithIngredients(author.id, [potato.id], {
      name: 'Potato Dish',
    })

    await inMemoryRecipesRepository.create(chickenRecipe)
    await inMemoryRecipesRepository.create(potatoRecipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      ingredients: ['chicken', 'potato'],
      ingredientMatch: IngredientMatchMode.ANY,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(2)
      expect(result.value.result.items.map((item) => item.name)).toEqual(
        expect.arrayContaining(['Chicken Dish', 'Potato Dish']),
      )
    }
  })

  it('should return empty results when unknown ingredient is required in ALL mode', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const chicken = await seedIngredient('Chicken')
    const recipe = makeRecipeWithIngredients(author.id, [chicken.id])

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      ingredients: ['chicken', 'unknown-ingredient'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
      expect(result.value.result.meta.totalItems).toBe(0)
    }
  })

  it('should ignore unknown ingredients in ANY mode when at least one term resolves', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const chicken = await seedIngredient('Chicken')
    const recipe = makeRecipeWithIngredients(author.id, [chicken.id], {
      name: 'Chicken Dish',
    })

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      ingredients: ['chicken', 'unknown-ingredient'],
      ingredientMatch: IngredientMatchMode.ANY,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Chicken Dish')
    }
  })

  it('should deduplicate repeated ingredient terms without affecting ALL mode', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const chicken = await seedIngredient('Chicken')
    const recipe = makeRecipeWithIngredients(author.id, [chicken.id], {
      name: 'Chicken Dish',
    })

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      ingredients: ['Chicken', 'chicken', 'CHICKEN'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Chicken Dish')
    }
  })

  it('should filter ingredients by catalog id', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const chicken = await seedIngredient('Chicken')
    const recipe = makeRecipeWithIngredients(author.id, [chicken.id], {
      name: 'Chicken Dish',
    })

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      ingredients: [chicken.id.toString()],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Chicken Dish')
    }
  })

  it('should exclude recipes that contain any excluded ingredient', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const chicken = await seedIngredient('Chicken')
    const onion = await seedIngredient('Onion')

    const chickenRecipe = makeRecipeWithIngredients(author.id, [chicken.id], {
      name: 'Chicken Dish',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    const onionRecipe = makeRecipeWithIngredients(author.id, [onion.id], {
      name: 'Onion Soup',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(chickenRecipe)
    await inMemoryRecipesRepository.create(onionRecipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      excludeIngredients: ['chicken'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(
        RecipeListReadModel.SEARCH_RESULT_ITEM,
      )
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Onion Soup')
    }
  })

  it('should ignore unknown excluded ingredient names', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const chicken = await seedIngredient('Chicken')

    const chickenRecipe = makeRecipeWithIngredients(author.id, [chicken.id], {
      name: 'Chicken Dish',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(chickenRecipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      excludeIngredients: ['unknown-ingredient'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Chicken Dish')
    }
  })

  it('should deduplicate excluded ingredients before filtering', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const chicken = await seedIngredient('Chicken')

    const chickenRecipe = makeRecipeWithIngredients(author.id, [chicken.id], {
      name: 'Chicken Dish',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(chickenRecipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      excludeIngredients: ['Chicken', 'chicken', 'CHICKEN'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
    }
  })

  it('should filter excluded ingredients by catalog id', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const chicken = await seedIngredient('Chicken')
    const onion = await seedIngredient('Onion')

    await inMemoryRecipesRepository.create(
      makeRecipeWithIngredients(author.id, [chicken.id], {
        name: 'Chicken Dish',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipeWithIngredients(author.id, [onion.id], {
        name: 'Onion Soup',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      excludeIngredients: [chicken.id.toString()],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Onion Soup')
    }
  })

  it('should return empty page when the same ingredient is required and excluded', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const chicken = await seedIngredient('Chicken')

    await inMemoryRecipesRepository.create(
      makeRecipeWithIngredients(author.id, [chicken.id], {
        name: 'Chicken Dish',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      ingredients: ['chicken'],
      excludeIngredients: ['chicken'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
      expect(result.value.result.meta.totalItems).toBe(0)
    }
  })

  it('should return an empty page when the same optional-only ingredient is required and excluded', async () => {
    const basil = await seedIngredient('Basil')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: basil.id, optional: true }],
      { name: 'Basil Pasta' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      ingredients: ['basil'],
      excludeIngredients: ['basil'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
      expect(result.value.result.meta.totalItems).toBe(0)
    }
  })

  it('should apply required and excluded ingredients together', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const chicken = await seedIngredient('Chicken')
    const potato = await seedIngredient('Potato')
    const onion = await seedIngredient('Onion')

    await inMemoryRecipesRepository.create(
      makeRecipeWithIngredients(author.id, [chicken.id, potato.id], {
        name: 'Chicken Potato Stew',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipeWithIngredients(author.id, [chicken.id], {
        name: 'Chicken Only',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipeWithIngredients(author.id, [chicken.id, onion.id], {
        name: 'Chicken Onion Skillet',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipeWithIngredients(author.id, [onion.id], {
        name: 'Onion Soup',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipeWithIngredients(author.id, [potato.id], {
        name: 'Potato Mash',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      ingredients: ['chicken'],
      excludeIngredients: ['onion'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(2)
      expect(result.value.result.items.map((item) => item.name)).toEqual(
        expect.arrayContaining(['Chicken Potato Stew', 'Chicken Only']),
      )
    }
  })

  it('should treat empty excludeIngredients list as no catalog filter', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Published Recipe',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      excludeIngredients: [],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(RecipeListReadModel.CATALOG_CARD)
    }
  })

  it('should keep a recipe when the excluded ingredient is only optional', async () => {
    const basil = await seedIngredient('Basil')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: basil.id, optional: true }],
      { name: 'Basil Pasta' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      excludeIngredients: ['basil'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Basil Pasta')
    }
  })

  it('should exclude a recipe when the excluded ingredient has a mandatory line', async () => {
    const tomato = await seedIngredient('Tomato')
    const onion = await seedIngredient('Onion')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: tomato.id }],
      { name: 'Tomato Pasta' },
    )

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: onion.id }],
      { name: 'Onion Soup' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      excludeIngredients: ['tomato'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Onion Soup')
    }
  })

  it('should exclude a recipe when the same ingredient has a mandatory line and an optional line', async () => {
    const tomato = await seedIngredient('Tomato')
    const onion = await seedIngredient('Onion')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [
        { ingredientId: tomato.id, optional: false },
        { ingredientId: tomato.id, optional: true },
      ],
      { name: 'Tomato Pasta' },
    )

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: onion.id }],
      { name: 'Onion Soup' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      excludeIngredients: ['tomato'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Onion Soup')
    }
  })

  it('should match an optional ingredient line in ALL mode', async () => {
    const basil = await seedIngredient('Basil')
    const tomato = await seedIngredient('Tomato')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [
        { ingredientId: basil.id, optional: true },
        { ingredientId: tomato.id, optional: true },
      ],
      { name: 'Basil Tomato Pasta' },
    )

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: basil.id, optional: true }],
      { name: 'Basil Pasta' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      ingredients: ['basil', 'tomato'],
      ingredientMatch: IngredientMatchMode.ALL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Basil Tomato Pasta')
    }
  })

  it('should match an optional ingredient line in ANY mode', async () => {
    const basil = await seedIngredient('Basil')
    const onion = await seedIngredient('Onion')

    await seedIngredient('Tomato')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: basil.id, optional: true }],
      { name: 'Basil Pasta' },
    )

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: onion.id }],
      { name: 'Onion Soup' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      ingredients: ['basil', 'tomato'],
      ingredientMatch: IngredientMatchMode.ANY,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Basil Pasta')
    }
  })

  it('should combine ingredient exclusion with query by AND', async () => {
    const basil = await seedIngredient('Basil')

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: basil.id, optional: true }],
      { name: 'Basil Pasta' },
    )

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: basil.id }],
      { name: 'Weeknight Basil Pasta' },
    )

    await seedPublishedRecipeWithIngredientLines(
      ctx,
      [{ ingredientId: basil.id, optional: true }],
      { name: 'Basil Salad' },
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      query: 'pasta',
      excludeIngredients: ['basil'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Basil Pasta')
    }
  })

  it('should keep the published recipe when the excluded ingredient is only optional while hiding draft and soft-deleted in global scope', async () => {
    const basil = await seedIngredient('Basil')
    const lines = [{ ingredientId: basil.id, optional: true }]

    const { chef: author } = await seedPublishedRecipeWithIngredientLines(
      ctx,
      lines,
      { name: 'Published Basil Pasta' },
    )

    await seedPublishedRecipeWithIngredientLines(ctx, lines, {
      authorId: author.id,
      name: 'Draft Basil Pasta',
      status: RecipeStatus.DRAFT,
      publishedAt: null,
    })

    const { recipe: deleted } = await seedPublishedRecipeWithIngredientLines(
      ctx,
      lines,
      {
        authorId: author.id,
        name: 'Deleted Basil Pasta',
      },
    )

    deleted.softDelete()
    await inMemoryRecipesRepository.save(deleted)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      excludeIngredients: ['basil'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Published Basil Pasta')
    }
  })
})
