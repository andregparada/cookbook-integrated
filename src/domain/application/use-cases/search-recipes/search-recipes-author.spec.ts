import { makeRecipe } from 'test/factories/make-recipe'
import { makeChef } from 'test/factories/make-chef'
import { SearchRecipesUseCase } from './search-recipes'
import { RecipeStatus } from '@/domain/enterprise/entities/recipe'
import { RecipeSearchScope } from '../../repositories/recipes-repository'
import { RecipeListReadModel } from './search-recipes-params'
import { RecipeSearchResultItem } from '@/domain/enterprise/entities/value-objects/recipe-search-result-item'
import { RecipeCatalogCard } from '@/domain/enterprise/entities/value-objects/recipe-catalog-card'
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

describe('Search Recipes — author', () => {
  it('should return only published recipes of the given author', async () => {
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

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      authorUserName: 'ana',
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(
        RecipeListReadModel.SEARCH_RESULT_ITEM,
      )
      expect(result.value.result.items).toHaveLength(1)

      const item = result.value.result.items[0]

      expect(item).toBeInstanceOf(RecipeSearchResultItem)

      if (item instanceof RecipeSearchResultItem) {
        expect(item.name).toBe('Ana Carrot Cake')
        expect(item.author).toBe('ana')
      }

      expect(result.value.result.meta.totalItems).toBe(1)
    }
  })

  it('should match author userName case-insensitively', async () => {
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

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      authorUserName: 'anachef',
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)

      const item = result.value.result.items[0]

      expect(item).toBeInstanceOf(RecipeSearchResultItem)

      if (item instanceof RecipeSearchResultItem) {
        expect(item.name).toBe('Ana Stew')
        expect(item.author).toBe('AnaChef')
      }
    }
  })

  it('should keep the author published recipe while hiding their draft and soft-deleted recipe', async () => {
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

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      authorUserName: 'ana',
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Ana Published')
    }
  })

  it('should return an empty page when no chef has that userName', async () => {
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

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      authorUserName: 'missing-chef',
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

  it('should not restrict when authorUserName is empty or only whitespace', async () => {
    const ana = makeChef({ userName: 'ana' })
    const bia = makeChef({ userName: 'bia' })

    inMemoryChefsRepository.items.push(ana, bia)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: ana.id,
        name: 'Ana Dish',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: bia.id,
        name: 'Bia Dish',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    for (const authorUserName of ['', '   ']) {
      const result = await sut.execute({
        scope: RecipeSearchScope.GLOBAL,
        authorUserName,
      })

      expect(result.isRight()).toBe(true)

      if (result.isRight()) {
        expect(result.value.listReadModel).toBe(
          RecipeListReadModel.CATALOG_CARD,
        )
        expect(result.value.result.items).toHaveLength(2)
        expect(result.value.result.items[0]).toBeInstanceOf(RecipeCatalogCard)
        expect(result.value.result.items.map((item) => item.name)).toEqual(
          expect.arrayContaining(['Ana Dish', 'Bia Dish']),
        )
      }
    }
  })

  it('should combine author filter with query by AND', async () => {
    const ana = makeChef({ userName: 'ana' })
    const bia = makeChef({ userName: 'bia' })

    inMemoryChefsRepository.items.push(ana, bia)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: ana.id,
        name: 'Ana Carrot Cake',
        description: 'cream cheese frosting',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: ana.id,
        name: 'Ana Chocolate Cake',
        description: 'chocolate glaze',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: bia.id,
        name: 'Bia Carrot Cake',
        description: 'cream cheese frosting',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      query: 'carrot',
      authorUserName: 'ana',
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Ana Carrot Cake')
    }
  })
})
