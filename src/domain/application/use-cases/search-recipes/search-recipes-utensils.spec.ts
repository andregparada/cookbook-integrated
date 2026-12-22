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
} from 'test/sut/search-recipes-sut'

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
    const pressureCooker = await seedUtensil('Pressure cooker')
    const skillet = await seedUtensil('Skillet')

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
      utensils: ['pressure-cooker', 'skillet'],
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
    const pressureCooker = await seedUtensil('Pressure cooker')

    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['pressure cooker'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Pressure Cooker Stew')
    }
  })

  it('should return recipes that have every required utensil when utensilMatch is ALL', async () => {
    const pressureCooker = await seedUtensil('Pressure cooker')
    const skillet = await seedUtensil('Skillet')

    await seedPublishedRecipe(ctx, {
      name: 'Complete Bean Stew',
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
      utensils: ['pressure-cooker', 'skillet'],
      utensilMatch: UtensilMatchMode.ALL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Complete Bean Stew')
    }
  })

  it('should filter utensils by catalog id', async () => {
    const pressureCooker = await seedUtensil('Pressure cooker')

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
    const pressureCooker = await seedUtensil('Pressure cooker')

    await seedPublishedRecipe(ctx, { name: 'Simple Rice' })
    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['pressure-cooker'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Pressure Cooker Stew')
    }
  })

  it('should ignore an unknown utensil name in ANY mode when another term resolves', async () => {
    const pressureCooker = await seedUtensil('Pressure cooker')

    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['pressure-cooker', 'unknown-utensil'],
      utensilMatch: UtensilMatchMode.ANY,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Pressure Cooker Stew')
    }
  })

  it('should return an empty search result when an unknown utensil name is required in ALL mode', async () => {
    const pressureCooker = await seedUtensil('Pressure cooker')

    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['pressure-cooker', 'unknown-utensil'],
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
    const pressureCooker = await seedUtensil('Pressure cooker')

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
    const pressureCooker = await seedUtensil('Pressure cooker')

    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: [pressureCooker.id.toString(), 'Pressure cooker'],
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
    const pressureCooker = await seedUtensil('Pressure cooker')
    const skillet = await seedUtensil('Skillet')

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: actor.id,
        name: 'Draft Bean Stew',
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
        name: 'Other Bean Stew',
        utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.MINE,
      actorId: actor.id.toString(),
      utensils: ['pressure-cooker'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Draft Bean Stew')
    }
  })

  it('should combine the utensil filter with tags by AND', async () => {
    const pressureCooker = await seedUtensil('Pressure cooker')
    const lunch = await seedTag('Lunch')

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
      utensils: ['pressure-cooker'],
      tags: ['lunch'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Pressure Cooker Lunch')
    }
  })

  it('should keep the published recipe that requires the utensil while hiding draft and soft-deleted in global scope', async () => {
    const author = seedChef(ctx, { userName: 'author' })
    const pressureCooker = await seedUtensil('Pressure cooker')

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Published Bean Stew',
        utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )
    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Draft Bean Stew',
        utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
      }),
    )

    const deleted = makeRecipe({
      authorId: author.id,
      name: 'Deleted Bean Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(deleted)

    deleted.softDelete()
    await inMemoryRecipesRepository.save(deleted)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['pressure-cooker'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Published Bean Stew')
    }
  })

  it('should return a recipe whose utensil link is required in ANY mode and leave out an optional-only link', async () => {
    const pressureCooker = await seedUtensil('Pressure cooker')
    const skillet = await seedUtensil('Skillet')

    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })
    await seedPublishedRecipe(ctx, {
      name: 'Optional Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: true }],
    })
    await seedPublishedRecipe(ctx, {
      name: 'Skillet Steak',
      utensilLinks: [{ utensilId: skillet.id, optional: false }],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['pressure-cooker'],
      utensilMatch: UtensilMatchMode.ANY,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Pressure Cooker Stew')
    }
  })

  it('should return a recipe that requires every utensil in ALL mode and leave out a recipe whose link is only optional', async () => {
    const pressureCooker = await seedUtensil('Pressure cooker')
    const skillet = await seedUtensil('Skillet')

    await seedPublishedRecipe(ctx, {
      name: 'Complete Bean Stew',
      utensilLinks: [
        { utensilId: pressureCooker.id, optional: false },
        { utensilId: skillet.id, optional: false },
      ],
    })
    await seedPublishedRecipe(ctx, {
      name: 'Stew With Optional Skillet',
      utensilLinks: [
        { utensilId: pressureCooker.id, optional: false },
        { utensilId: skillet.id, optional: true },
      ],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['pressure-cooker', 'skillet'],
      utensilMatch: UtensilMatchMode.ALL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Complete Bean Stew')
    }
  })

  it('should leave out a recipe that has no required utensil when the filter is applied', async () => {
    const pressureCooker = await seedUtensil('Pressure cooker')

    await seedPublishedRecipe(ctx, {
      name: 'Optional Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: true }],
    })
    await seedPublishedRecipe(ctx, { name: 'Simple Rice' })
    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Stew',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['pressure-cooker'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Pressure Cooker Stew')
    }
  })

  it('should keep only the recipe whose utensil link is required when the utensil filter is combined with tags', async () => {
    const pressureCooker = await seedUtensil('Pressure cooker')
    const lunch = await seedTag('Lunch')

    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Lunch',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
      tagsIds: [lunch.id],
    })
    await seedPublishedRecipe(ctx, {
      name: 'Optional Pressure Cooker Lunch',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: true }],
      tagsIds: [lunch.id],
    })
    await seedPublishedRecipe(ctx, {
      name: 'Pressure Cooker Dinner',
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      utensils: ['pressure-cooker'],
      tags: ['lunch'],
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Pressure Cooker Lunch')
    }
  })
})
