import { ResourceNotFoundError } from '@/core/errors/errors/resource-not-found-error'
import { DEFAULT_PER_PAGE } from '@/core/repositories/pagination-params'
import { RecipeStatus } from '@/domain/enterprise/entities/recipe'
import { RecipeCatalogCard } from '@/domain/enterprise/entities/value-objects/recipe-catalog-card'
import { RecipeSearchResultItem } from '@/domain/enterprise/entities/value-objects/recipe-search-result-item'
import {
  makeChef,
  makeGetChefRecipesUseCaseRequest,
} from 'test/factories/make-chef'
import { makeRecipe } from 'test/factories/make-recipe'
import { InMemoryChefsRepository } from 'test/repositories/in-memory-chefs-repository'
import { InMemoryRecipeIngredientsRepository } from 'test/repositories/in-memory-recipe-ingredients-repository'
import { InMemoryRecipesRepository } from 'test/repositories/in-memory-recipes-repository'
import { InMemoryTagsRepository } from 'test/repositories/in-memory-tags-repository'
import { InMemoryUtensilsRepository } from 'test/repositories/in-memory-utensils-repository'
import { InMemoryIngredientsRepository } from 'test/repositories/in-memory-ingredients-repository'
import { GetChefRecipesUseCase } from './get-chef-recipes'

let inMemoryChefsRepository: InMemoryChefsRepository
let inMemoryTagsRepository: InMemoryTagsRepository
let inMemoryRecipeIngredientsRepository: InMemoryRecipeIngredientsRepository
let inMemoryRecipesRepository: InMemoryRecipesRepository
let sut: GetChefRecipesUseCase

describe('Get Chef Recipes', () => {
  beforeEach(() => {
    inMemoryChefsRepository = new InMemoryChefsRepository()
    inMemoryTagsRepository = new InMemoryTagsRepository()
    inMemoryRecipeIngredientsRepository =
      new InMemoryRecipeIngredientsRepository()
    inMemoryRecipesRepository = new InMemoryRecipesRepository(
      inMemoryChefsRepository,
      inMemoryTagsRepository,
      inMemoryRecipeIngredientsRepository,
      new InMemoryUtensilsRepository(),
      new InMemoryIngredientsRepository(),
    )
    sut = new GetChefRecipesUseCase(
      inMemoryChefsRepository,
      inMemoryRecipesRepository,
    )
  })

  it('should return only published recipes of that chef as catalog cards', async () => {
    const ana = makeChef({ userName: 'ana' })
    const bia = makeChef({ userName: 'bia' })

    inMemoryChefsRepository.items.push(ana, bia)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: ana.id,
        name: 'Ana Carrot Cake',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: bia.id,
        name: 'Bia Carrot Cake',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute(
      makeGetChefRecipesUseCaseRequest({
        userName: 'ana',
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)

      const item = result.value.result.items[0]

      expect(item).toBeInstanceOf(RecipeCatalogCard)
      expect(item).not.toBeInstanceOf(RecipeSearchResultItem)
      expect(item.name).toBe('Ana Carrot Cake')
      expect(item).not.toHaveProperty('status')
      expect(item).not.toHaveProperty('prepTimeInMinutes')
      expect(item).not.toHaveProperty('cookTimeInMinutes')
      expect(item).not.toHaveProperty('difficultyLevel')
      expect(item).not.toHaveProperty('author')
      expect(result.value.result.meta.totalItems).toBe(1)
    }
  })

  it('should keep the chef published recipe while hiding their draft and soft-deleted recipe', async () => {
    const ana = makeChef({ userName: 'ana' })

    inMemoryChefsRepository.items.push(ana)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: ana.id,
        name: 'Ana Published',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: ana.id,
        name: 'Ana Draft',
      }),
    )

    const deleted = makeRecipe({
      authorId: ana.id,
      name: 'Ana Deleted',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(deleted)

    deleted.softDelete()
    await inMemoryRecipesRepository.save(deleted)

    const result = await sut.execute(
      makeGetChefRecipesUseCaseRequest({
        userName: 'ana',
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Ana Published')
    }
  })

  it('should find the chef recipes when the userName case differs', async () => {
    const ana = makeChef({ userName: 'AnaChef' })

    inMemoryChefsRepository.items.push(ana)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: ana.id,
        name: 'Ana Stew',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute(
      makeGetChefRecipesUseCaseRequest({
        userName: 'anachef',
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Ana Stew')
    }
  })

  it('should return an empty page when the chef has no published recipe', async () => {
    const ana = makeChef({ userName: 'ana' })

    inMemoryChefsRepository.items.push(ana)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: ana.id,
        name: 'Ana Draft',
      }),
    )

    const result = await sut.execute(
      makeGetChefRecipesUseCaseRequest({
        userName: 'ana',
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(0)
      expect(result.value.result.meta).toEqual({
        page: 1,
        perPage: DEFAULT_PER_PAGE,
        totalItems: 0,
        totalPages: 0,
      })
    }
  })

  it('should paginate the chef published recipes', async () => {
    const ana = makeChef({ userName: 'ana' })

    inMemoryChefsRepository.items.push(ana)

    for (let index = 1; index <= 3; index++) {
      await inMemoryRecipesRepository.create(
        makeRecipe({
          authorId: ana.id,
          name: `Recipe ${index}`,
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
          createdAt: new Date(Date.now() - index * 1000),
        }),
      )
    }

    const result = await sut.execute(
      makeGetChefRecipesUseCaseRequest({
        userName: 'ana',
        page: 1,
        perPage: 2,
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(2)
      expect(result.value.result.items.map((item) => item.name)).toEqual([
        'Recipe 1',
        'Recipe 2',
      ])
      expect(result.value.result.meta).toEqual({
        page: 1,
        perPage: 2,
        totalItems: 3,
        totalPages: 2,
      })
    }
  })

  it('should return ResourceNotFoundError when the chef does not exist', async () => {
    const result = await sut.execute(
      makeGetChefRecipesUseCaseRequest({
        userName: 'missing_chef',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('should return ResourceNotFoundError when the userName is too short', async () => {
    const result = await sut.execute(
      makeGetChefRecipesUseCaseRequest({
        userName: 'ab',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('should return ResourceNotFoundError when the userName has an invalid character', async () => {
    const result = await sut.execute(
      makeGetChefRecipesUseCaseRequest({
        userName: 'john doe',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('should return ResourceNotFoundError when the userName is reserved', async () => {
    const result = await sut.execute(
      makeGetChefRecipesUseCaseRequest({
        userName: 'admin',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
