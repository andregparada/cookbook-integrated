import { InMemoryRecipeIngredientsRepository } from 'test/repositories/in-memory-recipe-ingredients-repository'
import { InMemoryTagsRepository } from 'test/repositories/in-memory-tags-repository'
import { InMemoryUtensilsRepository } from 'test/repositories/in-memory-utensils-repository'
import { InMemoryIngredientsRepository } from 'test/repositories/in-memory-ingredients-repository'
import { InMemoryRecipesRepository } from 'test/repositories/in-memory-recipes-repository'
import {
  makePublishRecipeUseCaseRequest,
  makePublishableRecipe,
  makeRecipe,
} from 'test/factories/make-recipe'
import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import { InMemoryChefsRepository } from 'test/repositories/in-memory-chefs-repository'
import { NotAllowedError } from '@/core/errors/errors/not-allowed-error'
import { ResourceNotFoundError } from '@/core/errors/errors/resource-not-found-error'
import { RecipeStatus } from '@/domain/enterprise/entities/recipe'
import { RecipeNotPublishableError } from '@/domain/enterprise/errors/recipe-not-publishable-error'
import { makeIngredient } from 'test/factories/make-ingredient'
import { makeRecipeIngredient } from 'test/factories/make-recipe-ingredient'
import { MeasurementUnit } from '@/domain/enterprise/entities/recipe-ingredient'
import { RecipeIngredientList } from '@/domain/enterprise/entities/recipe-ingredient-list'
import { PublishRecipeUseCase } from './publish-recipe'

let inMemoryChefsRepository: InMemoryChefsRepository
let inMemoryTagsRepository: InMemoryTagsRepository
let inMemoryRecipeIngredientsRepository: InMemoryRecipeIngredientsRepository
let inMemoryRecipesRepository: InMemoryRecipesRepository
let sut: PublishRecipeUseCase

describe('Publish Recipe', () => {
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
    sut = new PublishRecipeUseCase(
      inMemoryRecipesRepository,
      inMemoryRecipeIngredientsRepository,
    )
  })

  it('should be able to publish a recipe', async () => {
    const { recipe, recipeIngredient } = makePublishableRecipe(
      { authorId: new UniqueEntityID('author-1') },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(recipe)
    await inMemoryRecipeIngredientsRepository.createMany([recipeIngredient])

    const result = await sut.execute(
      makePublishRecipeUseCaseRequest({
        recipeId: 'recipe-1',
        actorId: 'author-1',
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryRecipesRepository.items[0].status).toBe(
      RecipeStatus.PUBLISHED,
    )
    expect(inMemoryRecipesRepository.items[0].publishedAt).toBeInstanceOf(Date)
  })

  it('should keep publishedAt when republishing after unpublish', async () => {
    const publishedAt = new Date('2024-01-01T00:00:00.000Z')
    const { recipe } = makePublishableRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        publishedAt,
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute(
      makePublishRecipeUseCaseRequest({
        recipeId: 'recipe-1',
        actorId: 'author-1',
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryRecipesRepository.items[0].publishedAt).toEqual(publishedAt)
  })

  it('should publish a recipe whose ingredients live only in the ingredients repository', async () => {
    const ingredient = makeIngredient({ name: 'Salt' })
    const recipeIngredient = makeRecipeIngredient({
      recipeId: new UniqueEntityID('recipe-1'),
      ingredientId: ingredient.id,
      unit: MeasurementUnit.TEASPOON,
    })

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        ingredients: new RecipeIngredientList(),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)
    await inMemoryRecipeIngredientsRepository.createMany([recipeIngredient])

    const result = await sut.execute(
      makePublishRecipeUseCaseRequest({
        recipeId: 'recipe-1',
        actorId: 'author-1',
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryRecipesRepository.items[0].status).toBe(
      RecipeStatus.PUBLISHED,
    )
  })

  it('should not be able to publish an incomplete recipe', async () => {
    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        name: '',
        ingredients: new RecipeIngredientList(),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makePublishRecipeUseCaseRequest({
        recipeId: 'recipe-1',
        actorId: 'author-1',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(RecipeNotPublishableError)
    expect((result.value as RecipeNotPublishableError).message).toContain(
      'name',
    )
    expect((result.value as RecipeNotPublishableError).message).toContain(
      'ingredients',
    )
    expect(inMemoryRecipesRepository.items[0].status).toBe(RecipeStatus.DRAFT)
  })

  it('should not be able to publish a recipe with empty instructions', async () => {
    const { recipe } = makePublishableRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        instructions: '',
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute(
      makePublishRecipeUseCaseRequest({
        recipeId: 'recipe-1',
        actorId: 'author-1',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(RecipeNotPublishableError)
    expect((result.value as RecipeNotPublishableError).message).toContain(
      'instructions',
    )
    expect(inMemoryRecipesRepository.items[0].status).toBe(RecipeStatus.DRAFT)
  })

  it('should not be able to publish a recipe whose ingredient lines are all optional', async () => {
    const recipeId = new UniqueEntityID('recipe-1')
    const parsley = makeIngredient({ name: 'Parsley' })
    const basil = makeIngredient({ name: 'Basil' })
    const parsleyLine = makeRecipeIngredient({
      recipeId,
      ingredientId: parsley.id,
      unit: MeasurementUnit.TEASPOON,
      position: 0,
      optional: true,
    })
    const basilLine = makeRecipeIngredient({
      recipeId,
      ingredientId: basil.id,
      unit: MeasurementUnit.SPRIG,
      position: 1,
      optional: true,
    })

    const recipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        ingredients: new RecipeIngredientList([parsleyLine, basilLine]),
      },
      recipeId,
    )

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute(
      makePublishRecipeUseCaseRequest({
        recipeId: 'recipe-1',
        actorId: 'author-1',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(RecipeNotPublishableError)
    expect((result.value as RecipeNotPublishableError).message).toContain(
      'ingredients',
    )
    expect(inMemoryRecipesRepository.items[0].status).toBe(RecipeStatus.DRAFT)
  })

  it('should publish a recipe with one required ingredient line and optional lines', async () => {
    const recipeId = new UniqueEntityID('recipe-1')
    const salt = makeIngredient({ name: 'Salt' })
    const parsley = makeIngredient({ name: 'Parsley' })
    const saltLine = makeRecipeIngredient({
      recipeId,
      ingredientId: salt.id,
      unit: MeasurementUnit.TEASPOON,
      position: 0,
      optional: false,
    })
    const parsleyLine = makeRecipeIngredient({
      recipeId,
      ingredientId: parsley.id,
      unit: MeasurementUnit.SPRIG,
      position: 1,
      optional: true,
    })

    const recipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        ingredients: new RecipeIngredientList([saltLine, parsleyLine]),
      },
      recipeId,
    )

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute(
      makePublishRecipeUseCaseRequest({
        recipeId: 'recipe-1',
        actorId: 'author-1',
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryRecipesRepository.items[0].status).toBe(
      RecipeStatus.PUBLISHED,
    )
  })

  it('should publish a recipe whose only utensils are optional', async () => {
    const { recipe } = makePublishableRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        utensilLinks: [
          { utensilId: new UniqueEntityID('knife-1'), optional: true },
        ],
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute(
      makePublishRecipeUseCaseRequest({
        recipeId: 'recipe-1',
        actorId: 'author-1',
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryRecipesRepository.items[0].status).toBe(
      RecipeStatus.PUBLISHED,
    )
  })

  it('should not be able to publish a recipe from another chef', async () => {
    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makePublishRecipeUseCaseRequest({
        recipeId: 'recipe-1',
        actorId: 'author-2',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(NotAllowedError)
  })

  it('should not be able to publish a non-existing recipe', async () => {
    const result = await sut.execute(
      makePublishRecipeUseCaseRequest({
        recipeId: 'non-existing-recipe-id',
        actorId: 'author-1',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
