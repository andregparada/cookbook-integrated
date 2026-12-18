import { makeRecipe } from 'test/factories/make-recipe'
import { SearchRecipesUseCase } from './search-recipes'
import { RecipeStatus } from '@/domain/enterprise/entities/recipe'
import { RecipeSearchScope } from '../../repositories/recipes-repository'
import { RecipeListReadModel, UtensilMatchMode } from './search-recipes-params'
import { RecipeSearchResultItem } from '@/domain/enterprise/entities/value-objects/recipe-search-result-item'
import {
  makeSearchRecipesSut,
  SearchRecipesSut,
  seedChef,
  seedPublishedRecipe,
  seedTag as seedTagFromSut,
  seedUtensil as seedUtensilFromSut,
} from './search-recipes-sut'

let ctx: SearchRecipesSut
let sut: SearchRecipesUseCase
let inMemoryRecipesRepository: SearchRecipesSut['inMemoryRecipesRepository']

beforeEach(() => {
  ctx = makeSearchRecipesSut()
  ;({ sut, inMemoryRecipesRepository } = ctx)
})

async function seedTag(name: string) {
  return seedTagFromSut(ctx, name)
}

async function seedUtensil(name: string) {
  return seedUtensilFromSut(ctx, name)
}

describe('Search Recipes — utensils', () => {
  it('should treat an empty utensils list as no catalog filter', async () => {
    await seedPublishedRecipe(ctx, { name: 'Simple Rice' })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: [],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(RecipeListReadModel.CATALOG_CARD)
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Simple Rice')
    }
  })

  it('should return recipes that have any required utensil by default', async () => {
    const pressureCooker = await seedUtensil('Panela de pressão')
    const skillet = await seedUtensil('Frigideira')

    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })
    await seedPublishedRecipe(ctx, {
      name: 'Skillet Steak',
      utensilLinks: [{ utensilId: skillet.id, optional: false }],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['panela-de-pressao', 'frigideira'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(
        RecipeListReadModel.SEARCH_RESULT_ITEM,
      )
      expect(result.value.result.items).toHaveLength(2)

      for (const item of result.value.result.items) {
        expect(item).toBeInstanceOf(RecipeSearchResultItem)
      }

      expect(result.value.result.items.map((item) => item.name)).toEqual(
        expect.arrayContaining(['Pressure Cooker Stew', 'Skillet Steak']),
      )
    }
  })

  it('should resolve a utensil name by normalizedName', async () => {
    const pressureCooker = await seedUtensil('Panela de pressão')

    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['panela de pressao'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Pressure Cooker Stew')
    }
  })

  it('should return recipes that have every required utensil when utensilMatch is ALL', async () => {
    const pressureCooker = await seedUtensil('Panela de pressão')
    const skillet = await seedUtensil('Frigideira')

    await seedPublishedRecipe(ctx, {
      name: 'Complete Feijoada',
      utensilLinks: [
        { utensilId: pressureCooker.id, optional: false },
        { utensilId: skillet.id, optional: false },
      ],
    })
    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['panela-de-pressao', 'frigideira'],
      utensilMatch: UtensilMatchMode.ALL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Complete Feijoada')
    }
  })

  it('should filter utensils by catalog id', async () => {
    const pressureCooker = await seedUtensil('Panela de pressão')

    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })
    await seedPublishedRecipe(ctx, {
      name: 'Simple Rice',
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: [pressureCooker.id.toString()],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Pressure Cooker Stew')
    }
  })

  it('should exclude recipes without utensils while the filter remains', async () => {
    const pressureCooker = await seedUtensil('Panela de pressão')

    await seedPublishedRecipe(ctx, { name: 'Simple Rice' })
    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['panela-de-pressao'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Pressure Cooker Stew')
    }
  })

  it('should ignore an unknown utensil name in ANY mode when another term resolves', async () => {
    const pressureCooker = await seedUtensil('Panela de pressão')

    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['panela-de-pressao', 'unknown-utensil'],
      utensilMatch: UtensilMatchMode.ANY,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Pressure Cooker Stew')
    }
  })

  it('should return an empty search result when an unknown utensil name is required in ALL mode', async () => {
    const pressureCooker = await seedUtensil('Panela de pressão')

    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['panela-de-pressao', 'unknown-utensil'],
      utensilMatch: UtensilMatchMode.ALL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(
        RecipeListReadModel.SEARCH_RESULT_ITEM,
      )
      expect(result.value.result.items).toHaveLength(0)
    }
  })

  it('should return an empty search result when an unknown utensil id is required in ALL mode', async () => {
    const pressureCooker = await seedUtensil('Panela de pressão')

    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: [
        pressureCooker.id.toString(),
        '00000000-0000-4000-8000-000000000001',
      ],
      utensilMatch: UtensilMatchMode.ALL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(
        RecipeListReadModel.SEARCH_RESULT_ITEM,
      )
      expect(result.value.result.items).toHaveLength(0)
    }
  })

  it('should omit the utensil filter when every term is unknown in ANY mode', async () => {
    await seedPublishedRecipe(ctx, { name: 'Simple Rice' })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['unknown-utensil'],
      utensilMatch: UtensilMatchMode.ANY,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.listReadModel).toBe(RecipeListReadModel.CATALOG_CARD)
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Simple Rice')
    }
  })

  it('should not require two associations when the same utensil is repeated by id and by name in ALL mode', async () => {
    const pressureCooker = await seedUtensil('Panela de pressão')

    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: [pressureCooker.id.toString(), 'Panela de pressão'],
      utensilMatch: UtensilMatchMode.ALL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Pressure Cooker Stew')
    }
  })

  it('should apply the utensil filter in mine scope, including the actor draft', async () => {
    const actor = seedChef(ctx, { userName: 'actor' })
    const otherChef = seedChef(ctx, { userName: 'other' })
    const pressureCooker = await seedUtensil('Panela de pressão')
    const skillet = await seedUtensil('Frigideira')

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: actor.id,
        name: 'Draft Feijoada',
        utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
      }),
    )
    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: actor.id,
        name: 'Draft Omelette',
        utensilLinks: [{ utensilId: skillet.id, optional: false }],
      }),
    )
    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: actor.id,
        name: 'Draft Without Utensil',
      }),
    )
    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: otherChef.id,
        name: 'Other Feijoada',
        utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.MINE,
      actorId: actor.id.toString(),
      utensils: ['panela-de-pressao'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Draft Feijoada')
    }
  })

  it('should combine the utensil filter with tags by AND', async () => {
    const pressureCooker = await seedUtensil('Panela de pressão')
    const lunch = await seedTag('Almoço')

    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Lunch',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
      tagsIds: [lunch.id],
    })
    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Dinner',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })
    await seedPublishedRecipe(ctx, {
      name: 'Lunch Without Utensil',
      tagsIds: [lunch.id],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['panela-de-pressao'],
      tags: ['almoco'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Pressure Cooker Lunch')
    }
  })

  it('should keep the published recipe that requires the utensil while hiding draft and soft-deleted in global scope', async () => {
    const author = seedChef(ctx, { userName: 'author' })
    const pressureCooker = await seedUtensil('Panela de pressão')

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Published Feijoada',
        utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )
    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Draft Feijoada',
        utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
      }),
    )

    const deleted = makeRecipe({
      authorId: author.id,
      name: 'Deleted Feijoada',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(deleted)

    deleted.softDelete()
    await inMemoryRecipesRepository.save(deleted)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['panela-de-pressao'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Published Feijoada')
    }
  })
})
