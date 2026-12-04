import { InMemoryRecipeIngredientsRepository } from 'test/repositories/in-memory-recipe-ingredients-repository'
import { InMemoryTagsRepository } from 'test/repositories/in-memory-tags-repository'
import { InMemoryRecipesRepository } from 'test/repositories/in-memory-recipes-repository'
import { InMemoryIngredientsRepository } from 'test/repositories/in-memory-ingredients-repository'
import {
  makeRecipe,
  makeRecipeWithIngredients,
} from 'test/factories/make-recipe'
import { InMemoryChefsRepository } from 'test/repositories/in-memory-chefs-repository'
import { makeChef } from 'test/factories/make-chef'
import { SearchRecipesUseCase } from './search-recipes'
import {
  DifficultyLevel,
  RecipeStatus,
} from '@/domain/enterprise/entities/recipe'
import { RecipeSearchScope } from '../../repositories/recipes-repository'
import { UnauthenticatedError } from '@/core/errors/errors/unauthenticated-error'
import { DEFAULT_PER_PAGE } from '@/core/repositories/pagination-params'
import {
  IngredientMatchMode,
  RecipeListReadModel,
  RecipeSearchSortBy,
  TagMatchMode,
} from './search-recipes-params'
import { RecipeCatalogCard } from '@/domain/enterprise/entities/value-objects/recipe-catalog-card'
import { RecipeAuthorWorkspaceItem } from '@/domain/enterprise/entities/value-objects/recipe-author-workspace-item'
import { RecipeSearchResultItem } from '@/domain/enterprise/entities/value-objects/recipe-search-result-item'
import { SearchIngredientTermsResolver } from '../../services/search-ingredient-terms-resolver'
import { SearchTagTermsResolver } from '../../services/search-tag-terms-resolver'
import { makeIngredient } from 'test/factories/make-ingredient'
import { makeTag } from 'test/factories/make-tag'
import { UniqueEntityID } from '@/core/entities/unique-entity-id'

let inMemoryChefsRepository: InMemoryChefsRepository
let inMemoryTagsRepository: InMemoryTagsRepository
let inMemoryRecipeIngredientsRepository: InMemoryRecipeIngredientsRepository
let inMemoryIngredientsRepository: InMemoryIngredientsRepository
let inMemoryRecipesRepository: InMemoryRecipesRepository
let sut: SearchRecipesUseCase

async function seedIngredient(name: string, id?: UniqueEntityID) {
  const ingredient = makeIngredient({ name }, id)

  await inMemoryIngredientsRepository.create(ingredient)

  return ingredient
}

async function seedTag(name: string, id?: UniqueEntityID) {
  const tag = makeTag({ name }, id)

  await inMemoryTagsRepository.create(tag)

  return tag
}

describe('Search Recipes', () => {
  beforeEach(() => {
    inMemoryChefsRepository = new InMemoryChefsRepository()
    inMemoryTagsRepository = new InMemoryTagsRepository()
    inMemoryRecipeIngredientsRepository =
      new InMemoryRecipeIngredientsRepository()
    inMemoryIngredientsRepository = new InMemoryIngredientsRepository()
    inMemoryRecipesRepository = new InMemoryRecipesRepository(
      inMemoryChefsRepository,
      inMemoryTagsRepository,
      inMemoryRecipeIngredientsRepository,
    )
    const searchIngredientTermsResolver = new SearchIngredientTermsResolver(
      inMemoryIngredientsRepository,
    )
    const searchTagTermsResolver = new SearchTagTermsResolver(
      inMemoryTagsRepository,
    )
    sut = new SearchRecipesUseCase(
      inMemoryRecipesRepository,
      searchIngredientTermsResolver,
      searchTagTermsResolver,
    )
  })

  it('should return only published recipes from all chefs in global scope', async () => {
    const authorA = makeChef({ userName: 'author_a' })
    const authorB = makeChef({ userName: 'author_b' })

    inMemoryChefsRepository.items.push(authorA, authorB)

    const publishedRecipe = makeRecipe({
      authorId: authorA.id,
      name: 'Published Recipe',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    const draftRecipe = makeRecipe({
      authorId: authorB.id,
      name: 'Draft Recipe',
    })

    await inMemoryRecipesRepository.create(publishedRecipe)
    await inMemoryRecipesRepository.create(draftRecipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(RecipeListReadModel.CATALOG_CARD)
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0]).toBeInstanceOf(RecipeCatalogCard)
      expect(result.value.result.items[0].name).toBe('Published Recipe')
      expect(result.value.result.meta.totalItems).toBe(1)
    }
  })

  it('should hide draft recipes in global scope even when requester is the author', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const draftRecipe = makeRecipe({
      authorId: author.id,
      name: 'My Draft',
    })

    await inMemoryRecipesRepository.create(draftRecipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      actorId: author.id.toString(),
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
      expect(result.value.result.meta.totalItems).toBe(0)
    }
  })

  it('should hide soft-deleted recipes in global scope', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const recipe = makeRecipe({
      authorId: author.id,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(recipe)

    recipe.softDelete()
    await inMemoryRecipesRepository.save(recipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
    }
  })

  it('should hide soft-deleted recipes in mine scope', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const recipe = makeRecipe({
      authorId: author.id,
    })

    await inMemoryRecipesRepository.create(recipe)

    recipe.softDelete()
    await inMemoryRecipesRepository.save(recipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.MINE,
      actorId: author.id.toString(),
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
    }
  })

  it('should return own draft and published recipes in mine scope', async () => {
    const author = makeChef({ userName: 'author' })
    const otherChef = makeChef({ userName: 'other' })

    inMemoryChefsRepository.items.push(author, otherChef)

    const draftRecipe = makeRecipe({
      authorId: author.id,
      name: 'My Draft',
    })

    const publishedRecipe = makeRecipe({
      authorId: author.id,
      name: 'My Published',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    const otherRecipe = makeRecipe({
      authorId: otherChef.id,
      name: 'Other Published',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(draftRecipe)
    await inMemoryRecipesRepository.create(publishedRecipe)
    await inMemoryRecipesRepository.create(otherRecipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.MINE,
      actorId: author.id.toString(),
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(
        RecipeListReadModel.AUTHOR_WORKSPACE_ITEM,
      )
      expect(result.value.result.items).toHaveLength(2)
      expect(result.value.result.items[0]).toBeInstanceOf(
        RecipeAuthorWorkspaceItem,
      )
      expect(result.value.result.items.map((item) => item.name)).toEqual(
        expect.arrayContaining(['My Draft', 'My Published']),
      )
      expect(result.value.result.meta.totalItems).toBe(2)
    }
  })

  it('should return UnauthenticatedError when mine scope is requested without actorId', async () => {
    const result = await sut.execute({
      scope: RecipeSearchScope.MINE,
    })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(UnauthenticatedError)
  })

  it('should paginate results with correct meta defaults', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    for (let index = 0; index < 3; index++) {
      const recipe = makeRecipe({
        authorId: author.id,
        name: `Recipe ${index}`,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(Date.now() - index * 1000),
      })

      await inMemoryRecipesRepository.create(recipe)
    }

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      page: 1,
      perPage: 2,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(2)
      expect(result.value.result.meta).toEqual({
        page: 1,
        perPage: 2,
        totalItems: 3,
        totalPages: 2,
      })
    }
  })

  it('should use default page and perPage when omitted', async () => {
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
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.meta.page).toBe(1)
      expect(result.value.result.meta.perPage).toBe(DEFAULT_PER_PAGE)
    }
  })

  it('should filter recipes by query matching name case-insensitively', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const recipe = makeRecipe({
      authorId: author.id,
      name: 'Bolo de Cenoura',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      query: 'BOLO',
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(
        RecipeListReadModel.SEARCH_RESULT_ITEM,
      )
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0]).toBeInstanceOf(
        RecipeSearchResultItem,
      )
      expect(result.value.result.items[0].name).toBe('Bolo de Cenoura')
    }
  })

  it('should filter recipes by query matching description', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const recipe = makeRecipe({
      authorId: author.id,
      name: 'Receita Especial',
      description: 'Delicioso bolo de cenoura com cobertura',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      query: 'cenoura',
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Receita Especial')
    }
  })

  it('should not match query against instructions', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const recipe = makeRecipe({
      authorId: author.id,
      name: 'Receita Sem Match',
      description: 'Um prato simples',
      instructions: 'Adicione chocolate ao preparo',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      query: 'chocolate',
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
      expect(result.value.result.meta.totalItems).toBe(0)
    }
  })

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

    const chicken = await seedIngredient('Frango')
    const potato = await seedIngredient('Batata')
    const onion = await seedIngredient('Cebola')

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
      ingredients: ['frango', 'batata'],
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

    const chicken = await seedIngredient('Frango')
    const potato = await seedIngredient('Batata')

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
      ingredients: ['frango', 'batata'],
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

    const chicken = await seedIngredient('Frango')
    const recipe = makeRecipeWithIngredients(author.id, [chicken.id])

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      ingredients: ['frango', 'unknown-ingredient'],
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

    const chicken = await seedIngredient('Frango')
    const recipe = makeRecipeWithIngredients(author.id, [chicken.id], {
      name: 'Chicken Dish',
    })

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      ingredients: ['frango', 'unknown-ingredient'],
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

    const chicken = await seedIngredient('Frango')
    const recipe = makeRecipeWithIngredients(author.id, [chicken.id], {
      name: 'Chicken Dish',
    })

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      ingredients: ['Frango', 'frango', 'FRANGO'],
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

    const chicken = await seedIngredient('Frango')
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

    const chicken = await seedIngredient('Frango')
    const onion = await seedIngredient('Cebola')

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
      excludeIngredients: ['frango'],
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

    const chicken = await seedIngredient('Frango')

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

    const chicken = await seedIngredient('Frango')

    const chickenRecipe = makeRecipeWithIngredients(author.id, [chicken.id], {
      name: 'Chicken Dish',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(chickenRecipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      excludeIngredients: ['Frango', 'frango', 'FRANGO'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
    }
  })

  it('should filter excluded ingredients by catalog id', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const chicken = await seedIngredient('Frango')
    const onion = await seedIngredient('Cebola')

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

    const chicken = await seedIngredient('Frango')

    await inMemoryRecipesRepository.create(
      makeRecipeWithIngredients(author.id, [chicken.id], {
        name: 'Chicken Dish',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      ingredients: ['frango'],
      excludeIngredients: ['frango'],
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

    const chicken = await seedIngredient('Frango')
    const potato = await seedIngredient('Batata')
    const onion = await seedIngredient('Cebola')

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
      ingredients: ['frango'],
      excludeIngredients: ['cebola'],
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

  it('should treat empty tags list as no catalog filter', async () => {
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
      tags: [],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(RecipeListReadModel.CATALOG_CARD)
    }
  })

  it('should return recipes that contain any required tag by default', async () => {
    const author = makeChef({ userName: 'author' })
    const lunch = await seedTag('Almoço')
    const dinner = await seedTag('Jantar')

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Lunch Recipe',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        tagsIds: [lunch.id],
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Dinner Recipe',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        tagsIds: [dinner.id],
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      tags: ['almoco', 'unknown-tag'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(
        RecipeListReadModel.SEARCH_RESULT_ITEM,
      )
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Lunch Recipe')
    }
  })

  it('should return recipes that contain all required tags when tagMatch is ALL', async () => {
    const author = makeChef({ userName: 'author' })
    const lunch = await seedTag('Almoço')
    const quick = await seedTag('Rápido')

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Lunch Quick',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        tagsIds: [lunch.id, quick.id],
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Lunch Only',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        tagsIds: [lunch.id],
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      tags: ['almoco', 'rapido'],
      tagMatch: TagMatchMode.ALL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Lunch Quick')
    }
  })

  it('should return empty results when unknown tag is required in ALL mode', async () => {
    const author = makeChef({ userName: 'author' })
    const lunch = await seedTag('Almoço')

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Lunch Recipe',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        tagsIds: [lunch.id],
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      tags: ['almoco', 'unknown-tag'],
      tagMatch: TagMatchMode.ALL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
    }
  })

  it('should ignore unknown tags in ANY mode when at least one term resolves', async () => {
    const author = makeChef({ userName: 'author' })
    const lunch = await seedTag('Almoço')

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Lunch Recipe',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        tagsIds: [lunch.id],
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      tags: ['almoco', 'unknown-tag'],
      tagMatch: TagMatchMode.ANY,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
    }
  })

  it('should not apply tag filter when all tag terms are unknown in ANY mode', async () => {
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
      tags: ['unknown-tag'],
      tagMatch: TagMatchMode.ANY,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(RecipeListReadModel.CATALOG_CARD)
      expect(result.value.result.items).toHaveLength(1)
    }
  })

  it('should deduplicate repeated tag terms without affecting ALL mode', async () => {
    const author = makeChef({ userName: 'author' })
    const lunch = await seedTag('Almoço')
    const quick = await seedTag('Rápido')

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Lunch Quick',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        tagsIds: [lunch.id, quick.id],
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      tags: ['Almoço', 'almoco', 'ALMOCO', 'rapido'],
      tagMatch: TagMatchMode.ALL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
    }
  })

  it('should filter tags by catalog id', async () => {
    const author = makeChef({ userName: 'author' })
    const lunch = await seedTag('Almoço')

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Lunch Recipe',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        tagsIds: [lunch.id],
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Untagged Recipe',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      tags: [lunch.id.toString()],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Lunch Recipe')
    }
  })

  it('should exclude recipes without tags when tag filter is informed', async () => {
    const author = makeChef({ userName: 'author' })
    const lunch = await seedTag('Almoço')

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Untagged Recipe',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Lunch Recipe',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        tagsIds: [lunch.id],
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      tags: ['almoco'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Lunch Recipe')
    }
  })

  it('should combine tag filter with query and ingredients by AND', async () => {
    const author = makeChef({ userName: 'author' })
    const lunch = await seedTag('Almoço')
    const chicken = await seedIngredient('Frango')
    const potato = await seedIngredient('Batata')

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipeWithIngredients(author.id, [chicken.id], {
        name: 'Chicken Lunch',
        tagsIds: [lunch.id],
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipeWithIngredients(author.id, [chicken.id], {
        name: 'Chicken Dinner',
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipeWithIngredients(author.id, [chicken.id], {
        name: 'Beef Lunch',
        tagsIds: [lunch.id],
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipeWithIngredients(author.id, [potato.id], {
        name: 'Chicken Potato Lunch',
        tagsIds: [lunch.id],
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      query: 'chicken',
      ingredients: ['frango'],
      tags: ['almoco'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Chicken Lunch')
    }
  })

  it('should filter recipes by a single difficulty level', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Easy Dish',
        difficultyLevel: DifficultyLevel.EASY,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Hard Dish',
        difficultyLevel: DifficultyLevel.HARD,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      difficultyLevel: [DifficultyLevel.EASY],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(
        RecipeListReadModel.SEARCH_RESULT_ITEM,
      )
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Easy Dish')
    }
  })

  it('should filter recipes by multiple difficulty levels with OR semantics', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Easy Dish',
        difficultyLevel: DifficultyLevel.EASY,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Medium Dish',
        difficultyLevel: DifficultyLevel.MEDIUM,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Hard Dish',
        difficultyLevel: DifficultyLevel.HARD,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      difficultyLevel: [DifficultyLevel.EASY, DifficultyLevel.MEDIUM],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(2)
      expect(result.value.result.items.map((item) => item.name)).toEqual(
        expect.arrayContaining(['Easy Dish', 'Medium Dish']),
      )
    }
  })

  it('should exclude recipes with null difficulty when difficulty filter is informed', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Easy Dish',
        difficultyLevel: DifficultyLevel.EASY,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Unrated Dish',
        difficultyLevel: null,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      difficultyLevel: [DifficultyLevel.EASY],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Easy Dish')
    }
  })

  it('should not restrict by difficulty when filter is omitted', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Easy Dish',
        difficultyLevel: DifficultyLevel.EASY,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Hard Dish',
        difficultyLevel: DifficultyLevel.HARD,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(2)
    }
  })

  it('should combine difficulty filter with query by AND', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Easy Carrot Cake',
        difficultyLevel: DifficultyLevel.EASY,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Hard Carrot Cake',
        difficultyLevel: DifficultyLevel.HARD,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Easy Chocolate Cake',
        difficultyLevel: DifficultyLevel.EASY,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      query: 'carrot',
      difficultyLevel: [DifficultyLevel.EASY],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Easy Carrot Cake')
    }
  })

  it('should hide soft-deleted recipes when difficulty filter is informed', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const recipe = makeRecipe({
      authorId: author.id,
      name: 'Easy Dish',
      difficultyLevel: DifficultyLevel.EASY,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(recipe)

    recipe.softDelete()
    await inMemoryRecipesRepository.save(recipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      difficultyLevel: [DifficultyLevel.EASY],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
    }
  })

  it('should hide draft recipes when difficulty filter is informed in global scope', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Draft Easy',
        difficultyLevel: DifficultyLevel.EASY,
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      difficultyLevel: [DifficultyLevel.EASY],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
    }
  })

  it('should filter recipes whose total time is within maxTotalTimeInMinutes', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Quick Dish',
        prepTimeInMinutes: 10,
        cookTimeInMinutes: 15,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Slow Dish',
        prepTimeInMinutes: 20,
        cookTimeInMinutes: 20,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      maxTotalTimeInMinutes: 30,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(
        RecipeListReadModel.SEARCH_RESULT_ITEM,
      )
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Quick Dish')
    }
  })

  it('should use a single informed time as total when the other is null', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Prep Only',
        prepTimeInMinutes: 20,
        cookTimeInMinutes: null,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Cook Only',
        prepTimeInMinutes: null,
        cookTimeInMinutes: 20,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Too Long Prep Only',
        prepTimeInMinutes: 40,
        cookTimeInMinutes: null,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      maxTotalTimeInMinutes: 25,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(2)
      expect(result.value.result.items.map((item) => item.name)).toEqual(
        expect.arrayContaining(['Prep Only', 'Cook Only']),
      )
    }
  })

  it('should exclude recipes with both times null unless includeUnspecifiedTime is true', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Timed Dish',
        prepTimeInMinutes: 5,
        cookTimeInMinutes: 5,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Untimed Dish',
        prepTimeInMinutes: null,
        cookTimeInMinutes: null,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const withoutEscape = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      maxTotalTimeInMinutes: 60,
    })

    expect(withoutEscape.isRight()).toBe(true)

    if (withoutEscape.isRight()) {
      expect(withoutEscape.value.result.items).toHaveLength(1)
      expect(withoutEscape.value.result.items[0].name).toBe('Timed Dish')
    }

    const withEscape = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      maxTotalTimeInMinutes: 60,
      includeUnspecifiedTime: true,
    })

    expect(withEscape.isRight()).toBe(true)

    if (withEscape.isRight()) {
      expect(withEscape.value.result.items).toHaveLength(2)
      expect(withEscape.value.result.items.map((item) => item.name)).toEqual(
        expect.arrayContaining(['Timed Dish', 'Untimed Dish']),
      )
    }
  })

  it('should include recipes with zero prep and cook when max total time is zero', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'No Active Time',
        prepTimeInMinutes: 0,
        cookTimeInMinutes: 0,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Some Time',
        prepTimeInMinutes: 1,
        cookTimeInMinutes: 0,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      maxTotalTimeInMinutes: 0,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('No Active Time')
    }
  })

  it('should not restrict by total time when maxTotalTimeInMinutes is omitted', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Long Dish',
        prepTimeInMinutes: 60,
        cookTimeInMinutes: 60,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Untimed Dish',
        prepTimeInMinutes: null,
        cookTimeInMinutes: null,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(2)
    }
  })

  it('should not restrict by total time when only includeUnspecifiedTime is informed', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Long Dish',
        prepTimeInMinutes: 90,
        cookTimeInMinutes: 90,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      includeUnspecifiedTime: true,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(RecipeListReadModel.CATALOG_CARD)
      expect(result.value.result.items).toHaveLength(1)
    }
  })

  it('should combine max total time filter with query by AND', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Quick Carrot Soup',
        prepTimeInMinutes: 10,
        cookTimeInMinutes: 10,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Slow Carrot Stew',
        prepTimeInMinutes: 30,
        cookTimeInMinutes: 30,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Quick Chocolate Cake',
        prepTimeInMinutes: 10,
        cookTimeInMinutes: 10,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      query: 'carrot',
      maxTotalTimeInMinutes: 25,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Quick Carrot Soup')
    }
  })

  it('should combine max total time filter with difficulty by AND', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Easy Quick',
        prepTimeInMinutes: 10,
        cookTimeInMinutes: 5,
        difficultyLevel: DifficultyLevel.EASY,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Easy Slow',
        prepTimeInMinutes: 40,
        cookTimeInMinutes: 40,
        difficultyLevel: DifficultyLevel.EASY,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Hard Quick',
        prepTimeInMinutes: 10,
        cookTimeInMinutes: 5,
        difficultyLevel: DifficultyLevel.HARD,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      maxTotalTimeInMinutes: 20,
      difficultyLevel: [DifficultyLevel.EASY],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Easy Quick')
    }
  })

  it('should hide soft-deleted recipes when max total time filter is informed', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const recipe = makeRecipe({
      authorId: author.id,
      name: 'Quick Dish',
      prepTimeInMinutes: 5,
      cookTimeInMinutes: 5,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(recipe)

    recipe.softDelete()
    await inMemoryRecipesRepository.save(recipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      maxTotalTimeInMinutes: 30,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
    }
  })

  it('should hide draft recipes when max total time filter is informed in global scope', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Draft Quick',
        prepTimeInMinutes: 5,
        cookTimeInMinutes: 5,
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      maxTotalTimeInMinutes: 30,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
    }
  })

  it('should order by createdAt desc with id asc tie-break when sortBy is omitted', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const olderId = new UniqueEntityID('00000000-0000-0000-0000-000000000001')
    const newerId = new UniqueEntityID('00000000-0000-0000-0000-000000000002')

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'Older',
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
          createdAt: new Date('2020-01-01'),
        },
        olderId,
      ),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'Newer',
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
          createdAt: new Date('2021-01-01'),
        },
        newerId,
      ),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items.map((item) => item.name)).toEqual([
        'Newer',
        'Older',
      ])
    }
  })

  it('should match omitted sortBy when sortBy is createdAtDesc', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Older',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        createdAt: new Date('2020-01-01'),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Newer',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        createdAt: new Date('2021-01-01'),
      }),
    )

    const withoutSort = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
    })

    const withCreatedAtDesc = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.CREATED_AT_DESC,
    })

    expect(withoutSort.isRight()).toBe(true)
    expect(withCreatedAtDesc.isRight()).toBe(true)

    if (withoutSort.isRight() && withCreatedAtDesc.isRight()) {
      const namesWithout = withoutSort.value.result.items.map(
        (item) => item.name,
      )
      const namesWith = withCreatedAtDesc.value.result.items.map(
        (item) => item.name,
      )

      expect(namesWith).toEqual(namesWithout)
    }
  })

  it('should order by name asc with id asc tie-break when sortBy is nameAsc', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const zebraId = new UniqueEntityID('00000000-0000-0000-0000-000000000002')
    const alphaId = new UniqueEntityID('00000000-0000-0000-0000-000000000001')

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'Zebra',
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
          createdAt: new Date('2021-01-01'),
        },
        zebraId,
      ),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'Alpha',
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
          createdAt: new Date('2020-01-01'),
        },
        alphaId,
      ),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.NAME_ASC,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items.map((item) => item.name)).toEqual([
        'Alpha',
        'Zebra',
      ])
    }
  })

  it('should break name ties by id asc when sortBy is nameAsc', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const firstId = new UniqueEntityID('00000000-0000-0000-0000-000000000001')
    const secondId = new UniqueEntityID('00000000-0000-0000-0000-000000000002')

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'Same Name',
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
        },
        secondId,
      ),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'Same Name',
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
        },
        firstId,
      ),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.NAME_ASC,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(
        result.value.result.items.map((item) => item.recipeId.toString()),
      ).toEqual([firstId.toString(), secondId.toString()])
    }
  })

  it('should order by total time asc with null totals last when sortBy is totalTimeAsc', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const nullTimesId = new UniqueEntityID(
      '00000000-0000-0000-0000-000000000003',
    )
    const longerId = new UniqueEntityID('00000000-0000-0000-0000-000000000002')
    const shorterId = new UniqueEntityID('00000000-0000-0000-0000-000000000001')

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'No Time',
          prepTimeInMinutes: null,
          cookTimeInMinutes: null,
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
        },
        nullTimesId,
      ),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'Long',
          prepTimeInMinutes: 20,
          cookTimeInMinutes: 20,
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
        },
        longerId,
      ),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'Short',
          prepTimeInMinutes: 5,
          cookTimeInMinutes: 5,
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
        },
        shorterId,
      ),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.TOTAL_TIME_ASC,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items.map((item) => item.name)).toEqual([
        'Short',
        'Long',
        'No Time',
      ])
    }
  })

  it('should use a single informed time in total time asc ordering', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Prep Only',
        prepTimeInMinutes: 15,
        cookTimeInMinutes: null,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Full',
        prepTimeInMinutes: 5,
        cookTimeInMinutes: 5,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.TOTAL_TIME_ASC,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items.map((item) => item.name)).toEqual([
        'Full',
        'Prep Only',
      ])
    }
  })

  it('should break total time ties by id asc when sortBy is totalTimeAsc', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const firstId = new UniqueEntityID('00000000-0000-0000-0000-000000000001')
    const secondId = new UniqueEntityID('00000000-0000-0000-0000-000000000002')

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'B',
          prepTimeInMinutes: 10,
          cookTimeInMinutes: 0,
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
        },
        secondId,
      ),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'A',
          prepTimeInMinutes: 5,
          cookTimeInMinutes: 5,
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
        },
        firstId,
      ),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.TOTAL_TIME_ASC,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(
        result.value.result.items.map((item) => item.recipeId.toString()),
      ).toEqual([firstId.toString(), secondId.toString()])
    }
  })

  it('should paginate sorted results without repeating or omitting items on page two', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const ids = [
      new UniqueEntityID('00000000-0000-0000-0000-000000000001'),
      new UniqueEntityID('00000000-0000-0000-0000-000000000002'),
      new UniqueEntityID('00000000-0000-0000-0000-000000000003'),
    ]

    const names = ['Alpha', 'Beta', 'Gamma']

    for (let index = 0; index < names.length; index++) {
      await inMemoryRecipesRepository.create(
        makeRecipe(
          {
            authorId: author.id,
            name: names[index],
            status: RecipeStatus.PUBLISHED,
            publishedAt: new Date(),
          },
          ids[index],
        ),
      )
    }

    const pageOne = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.NAME_ASC,
      page: 1,
      perPage: 2,
    })

    const pageTwo = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.NAME_ASC,
      page: 2,
      perPage: 2,
    })

    expect(pageOne.isRight()).toBe(true)
    expect(pageTwo.isRight()).toBe(true)

    if (pageOne.isRight() && pageTwo.isRight()) {
      const pageOneIds = pageOne.value.result.items.map((item) =>
        item.recipeId.toString(),
      )
      const pageTwoIds = pageTwo.value.result.items.map((item) =>
        item.recipeId.toString(),
      )

      expect(pageOne.value.result.meta.totalItems).toBe(3)
      expect(pageOneIds).toEqual([
        ids[0].toString(),
        ids[1].toString(),
      ])
      expect(pageTwoIds).toEqual([ids[2].toString()])
      expect(pageOneIds.some((id) => pageTwoIds.includes(id))).toBe(false)
    }
  })

  it('should not change totalItems when sortBy is informed alone', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    for (const name of ['One', 'Two']) {
      await inMemoryRecipesRepository.create(
        makeRecipe({
          authorId: author.id,
          name,
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
        }),
      )
    }

    const withoutSort = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
    })

    const withSort = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.NAME_ASC,
    })

    expect(withoutSort.isRight()).toBe(true)
    expect(withSort.isRight()).toBe(true)

    if (withoutSort.isRight() && withSort.isRight()) {
      expect(withSort.value.result.meta.totalItems).toBe(
        withoutSort.value.result.meta.totalItems,
      )
    }
  })

  it('should not change totalItems when sortBy is combined with query filter', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Sort Query Match',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Other',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const withoutSort = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      query: 'Sort Query',
    })

    const withSort = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      query: 'Sort Query',
      sortBy: RecipeSearchSortBy.NAME_ASC,
    })

    expect(withoutSort.isRight()).toBe(true)
    expect(withSort.isRight()).toBe(true)

    if (withoutSort.isRight() && withSort.isRight()) {
      expect(withSort.value.result.meta.totalItems).toBe(1)
      expect(withSort.value.result.meta.totalItems).toBe(
        withoutSort.value.result.meta.totalItems,
      )
    }
  })

  it('should hide soft-deleted recipes when sortBy is informed', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const recipe = makeRecipe({
      authorId: author.id,
      name: 'Deleted Sorted',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(recipe)

    recipe.softDelete()
    await inMemoryRecipesRepository.save(recipe)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.NAME_ASC,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
    }
  })

  it('should hide draft recipes in global scope when sortBy is informed', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Draft Sorted',
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.NAME_ASC,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
    }
  })
})
