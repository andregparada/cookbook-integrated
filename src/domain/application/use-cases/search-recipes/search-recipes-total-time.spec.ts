import { makeRecipe } from 'test/factories/make-recipe'
import { makeChef } from 'test/factories/make-chef'
import { SearchRecipesUseCase } from './search-recipes'
import {
  DifficultyLevel,
  RecipeStatus,
} from '@/domain/enterprise/entities/recipe'
import { RecipeSearchScope } from '../../repositories/recipes-repository'
import { RecipeListReadModel } from './search-recipes-params'
import {
  makeSearchRecipesSut,
  SearchRecipesSut,
} from 'test/sut/search-recipes-sut'

let ctx: SearchRecipesSut
let sut: SearchRecipesUseCase
let inMemoryChefsRepository: SearchRecipesSut['inMemoryChefsRepository']
let inMemoryRecipesRepository: SearchRecipesSut['inMemoryRecipesRepository']

beforeEach(() => {
  ctx = makeSearchRecipesSut()
  ;({ sut, inMemoryChefsRepository, inMemoryRecipesRepository } = ctx)
})

describe('Search Recipes — total time', () => {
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
        description: 'chocolate glaze',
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

  it('should keep published recipes matching max total time while hiding draft and soft-deleted in global scope', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Quick Dish',
        prepTimeInMinutes: 5,
        cookTimeInMinutes: 5,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Draft Quick',
        prepTimeInMinutes: 5,
        cookTimeInMinutes: 5,
      }),
    )

    const deleted = makeRecipe({
      authorId: author.id,
      name: 'Deleted Quick',
      prepTimeInMinutes: 5,
      cookTimeInMinutes: 5,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(deleted)

    deleted.softDelete()
    await inMemoryRecipesRepository.save(deleted)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      maxTotalTimeInMinutes: 30,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Quick Dish')
    }
  })
})
