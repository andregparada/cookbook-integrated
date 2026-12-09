import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import {
  makeRecipe,
  makeRecipeWithIngredients,
} from 'test/factories/make-recipe'
import { makeChef } from 'test/factories/make-chef'
import { SearchRecipesUseCase } from './search-recipes'
import { RecipeStatus } from '@/domain/enterprise/entities/recipe'
import { RecipeSearchScope } from '../../repositories/recipes-repository'
import { RecipeListReadModel, TagMatchMode } from './search-recipes-params'
import {
  makeSearchRecipesSut,
  SearchRecipesSut,
  seedIngredient as seedIngredientFromSut,
  seedTag as seedTagFromSut,
} from './search-recipes-sut'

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

async function seedTag(name: string, id?: UniqueEntityID) {
  return seedTagFromSut(ctx, name, id)
}

describe('Search Recipes — tags', () => {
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
        description: 'beef and rice',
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
})
