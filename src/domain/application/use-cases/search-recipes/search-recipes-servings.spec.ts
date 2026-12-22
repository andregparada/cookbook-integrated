import { makeRecipe } from 'test/factories/make-recipe'
import { SearchRecipesUseCase } from './search-recipes'
import {
  DifficultyLevel,
  RecipeStatus,
} from '@/domain/enterprise/entities/recipe'
import { RecipeSearchScope } from '../../repositories/recipes-repository'
import { RecipeListReadModel } from './search-recipes-params'
import { RecipeSearchResultItem } from '@/domain/enterprise/entities/value-objects/recipe-search-result-item'
import {
  makeSearchRecipesSut,
  SearchRecipesSut,
  seedChef,
  seedPublishedRecipe,
} from 'test/sut/search-recipes-sut'

let ctx: SearchRecipesSut
let sut: SearchRecipesUseCase
let inMemoryRecipesRepository: SearchRecipesSut['inMemoryRecipesRepository']

beforeEach(() => {
  ctx = makeSearchRecipesSut()
  ;({ sut, inMemoryRecipesRepository } = ctx)
})

describe('Search Recipes — servings', () => {
  it('should include recipes serving at least minServings and exclude smaller ones', async () => {
    await seedPublishedRecipe(ctx, { name: 'Family Lasagna', servings: 6 })
    await seedPublishedRecipe(ctx, { name: 'Four Person Stew', servings: 4 })
    await seedPublishedRecipe(ctx, { name: 'Dinner for Two', servings: 2 })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      minServings: 4,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(2)
      expect(result.value.result.items.map((item) => item.name)).toEqual(
        expect.arrayContaining(['Family Lasagna', 'Four Person Stew']),
      )
    }
  })

  it('should exclude recipes without declared servings when minServings is informed', async () => {
    await seedPublishedRecipe(ctx, { name: 'Party Cake', servings: 12 })
    await seedPublishedRecipe(ctx, { name: 'Undeclared Cake', servings: null })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      minServings: 1,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Party Cake')
    }
  })

  it('should not restrict by servings when minServings is omitted', async () => {
    await seedPublishedRecipe(ctx, { name: 'Dinner for Two', servings: 2 })
    await seedPublishedRecipe(ctx, { name: 'Undeclared Cake', servings: null })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(RecipeListReadModel.CATALOG_CARD)
      expect(result.value.result.items).toHaveLength(2)
      expect(result.value.result.items.map((item) => item.name)).toEqual(
        expect.arrayContaining(['Dinner for Two', 'Undeclared Cake']),
      )
    }
  })

  it('should return search result items when minServings is informed', async () => {
    await seedPublishedRecipe(ctx, { name: 'Family Lasagna', servings: 6 })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      minServings: 4,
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
    }
  })

  it('should apply minServings to the actor recipes in mine scope, including drafts', async () => {
    const actor = seedChef(ctx, { userName: 'actor' })
    const otherChef = seedChef(ctx, { userName: 'other' })

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: actor.id,
        name: 'Draft Feast',
        servings: 8,
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: actor.id,
        name: 'Draft Snack',
        servings: 1,
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: actor.id,
        name: 'Undeclared Draft',
        servings: null,
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: otherChef.id,
        name: 'Other Feast',
        servings: 8,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.MINE,
      actorId: actor.id.toString(),
      minServings: 4,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Draft Feast')
    }
  })

  it('should combine minServings with difficulty by AND', async () => {
    await seedPublishedRecipe(ctx, {
      name: 'Easy Feast',
      servings: 6,
      difficultyLevel: DifficultyLevel.EASY,
    })
    await seedPublishedRecipe(ctx, {
      name: 'Easy Snack',
      servings: 1,
      difficultyLevel: DifficultyLevel.EASY,
    })
    await seedPublishedRecipe(ctx, {
      name: 'Hard Feast',
      servings: 6,
      difficultyLevel: DifficultyLevel.HARD,
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      minServings: 4,
      difficultyLevel: [DifficultyLevel.EASY],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Easy Feast')
    }
  })

  it('should keep published recipes matching minServings while hiding draft and soft-deleted in global scope', async () => {
    const author = seedChef(ctx, { userName: 'author' })

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Family Lasagna',
        servings: 6,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Draft Lasagna',
        servings: 6,
      }),
    )

    const deleted = makeRecipe({
      authorId: author.id,
      name: 'Deleted Lasagna',
      servings: 6,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(deleted)

    deleted.softDelete()
    await inMemoryRecipesRepository.save(deleted)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      minServings: 4,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Family Lasagna')
    }
  })
})
