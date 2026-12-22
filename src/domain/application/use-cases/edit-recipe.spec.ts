import { InMemoryRecipeIngredientsRepository } from 'test/repositories/in-memory-recipe-ingredients-repository'
import { InMemoryIngredientsRepository } from 'test/repositories/in-memory-ingredients-repository'
import { InMemoryTagsRepository } from 'test/repositories/in-memory-tags-repository'
import { InMemoryUtensilsRepository } from 'test/repositories/in-memory-utensils-repository'
import { InMemoryRecipesRepository } from 'test/repositories/in-memory-recipes-repository'
import { EditRecipeUseCase } from './edit-recipe'
import {
  makeEditRecipeUseCaseRequest,
  makeRecipe,
} from 'test/factories/make-recipe'
import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import { InMemoryChefsRepository } from 'test/repositories/in-memory-chefs-repository'
import { NotAllowedError } from '@/core/errors/errors/not-allowed-error'
import { ResourceNotFoundError } from '@/core/errors/errors/resource-not-found-error'
import { makeTag } from 'test/factories/make-tag'
import { makeUtensil } from 'test/factories/make-utensil'
import { makeIngredient } from 'test/factories/make-ingredient'
import { makeRecipeIngredient } from 'test/factories/make-recipe-ingredient'
import { MeasurementUnit } from '@/domain/enterprise/entities/recipe-ingredient'
import { RecipeIngredientList } from '@/domain/enterprise/entities/recipe-ingredient-list'
import { RecipeCatalogResolver } from '../services/recipe-catalog-resolver'
import { RecipeNotPublishableError } from '@/domain/enterprise/errors/recipe-not-publishable-error'
import { InvalidRecipeTimingOrServingsError } from '@/domain/enterprise/errors/invalid-recipe-timing-or-servings-error'
import { InvalidRecipeIngredientMeasurementError } from '@/domain/enterprise/errors/invalid-recipe-ingredient-measurement-error'
import { UnknownRecipeIngredientError } from '@/domain/enterprise/errors/unknown-recipe-ingredient-error'
import { InvalidRecipeInstructionsError } from '@/domain/enterprise/errors/invalid-recipe-instructions-error'
import { InvalidRecipeTagsError } from '@/domain/enterprise/errors/invalid-recipe-tags-error'
import { InvalidRecipeUtensilsError } from '@/domain/enterprise/errors/invalid-recipe-utensils-error'
import { RecipeInstructions } from '@/domain/enterprise/entities/value-objects/recipe-instructions'
import {
  DifficultyLevel,
  RecipeStatus,
} from '@/domain/enterprise/entities/recipe'

let inMemoryChefsRepository: InMemoryChefsRepository
let inMemoryIngredientsRepository: InMemoryIngredientsRepository
let inMemoryTagsRepository: InMemoryTagsRepository
let inMemoryUtensilsRepository: InMemoryUtensilsRepository
let inMemoryRecipeIngredientsRepository: InMemoryRecipeIngredientsRepository
let inMemoryRecipesRepository: InMemoryRecipesRepository
let catalogResolver: RecipeCatalogResolver
let sut: EditRecipeUseCase

describe('Edit Recipe', () => {
  beforeEach(() => {
    inMemoryChefsRepository = new InMemoryChefsRepository()
    inMemoryIngredientsRepository = new InMemoryIngredientsRepository()
    inMemoryTagsRepository = new InMemoryTagsRepository()
    inMemoryUtensilsRepository = new InMemoryUtensilsRepository()
    inMemoryRecipeIngredientsRepository =
      new InMemoryRecipeIngredientsRepository()
    inMemoryRecipesRepository = new InMemoryRecipesRepository(
      inMemoryChefsRepository,
      inMemoryTagsRepository,
      inMemoryRecipeIngredientsRepository,
      inMemoryUtensilsRepository,
      inMemoryIngredientsRepository,
    )
    catalogResolver = new RecipeCatalogResolver(
      inMemoryTagsRepository,
      inMemoryIngredientsRepository,
      inMemoryUtensilsRepository,
    )
    sut = new EditRecipeUseCase(
      inMemoryRecipesRepository,
      inMemoryRecipeIngredientsRepository,
      catalogResolver,
    )
  })

  it('should be able to edit a recipe', async () => {
    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        name: 'New Name',
        description: 'New Description',
        instructions: 'New Instructions',
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryRecipesRepository.items[0]).toMatchObject({
      name: 'New Name',
      description: 'New Description',
      instructions: 'New Instructions',
    })
    expect(inMemoryRecipesRepository.items[0].tagsIds).toHaveLength(2)
    expect(inMemoryTagsRepository.items).toHaveLength(2)
    expect(inMemoryRecipeIngredientsRepository.items).toHaveLength(2)
  })

  it('should keep slug stable when recipe name is changed', async () => {
    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        name: 'Carrot Cake',
      },
      new UniqueEntityID('recipe-1'),
    )

    const originalSlug = newRecipe.slug.value

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        name: 'Chocolate Cake',
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryRecipesRepository.items[0].slug.value).toBe(originalSlug)
    expect(inMemoryRecipesRepository.items[0].name).toBe('Chocolate Cake')
  })

  it('should clear tags and recipe ingredients when empty arrays are sent', async () => {
    const tag1 = makeTag({ name: 'tag1' })
    const tag2 = makeTag({ name: 'tag2' })
    await inMemoryTagsRepository.create(tag1)
    await inMemoryTagsRepository.create(tag2)

    const ingredient = makeIngredient({ name: 'flour' })
    await inMemoryIngredientsRepository.create(ingredient)

    const recipeIngredient = makeRecipeIngredient({
      recipeId: new UniqueEntityID('recipe-1'),
      ingredientId: ingredient.id,
      amount: 2,
    })

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        tagsIds: [tag1.id, tag2.id],
        ingredients: new RecipeIngredientList([recipeIngredient]),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        tags: [],
        recipeIngredients: [],
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryRecipesRepository.items[0].tagsIds).toHaveLength(0)
    expect(
      inMemoryRecipesRepository.items[0].ingredients.getItems(),
    ).toHaveLength(0)
    expect(inMemoryRecipeIngredientsRepository.items).toHaveLength(0)
  })

  it('should preserve tags when they are omitted from the request', async () => {
    const tag1 = makeTag({ name: 'tag1' })
    const tag2 = makeTag({ name: 'tag2' })
    await inMemoryTagsRepository.create(tag1)
    await inMemoryTagsRepository.create(tag2)

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        tagsIds: [tag1.id, tag2.id],
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        name: 'Updated Name',
        tags: undefined,
        recipeIngredients: [
          { name: 'Salt', amount: 1, unit: MeasurementUnit.TEASPOON },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryRecipesRepository.items[0].tagsIds).toHaveLength(2)
    expect(inMemoryRecipesRepository.items[0].tagsIds).toEqual([
      tag1.id,
      tag2.id,
    ])
    expect(inMemoryRecipesRepository.items[0].name).toBe('Updated Name')
  })

  it('should not allow invalid tag names', async () => {
    const tag = makeTag({ name: 'dinner' })
    await inMemoryTagsRepository.create(tag)

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        tagsIds: [tag.id],
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        tags: [''],
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeTagsError)
    expect(inMemoryRecipesRepository.items[0].tagsIds).toEqual([tag.id])
  })

  it('should replace utensils when a list of names is sent', async () => {
    const pressureCooker = makeUtensil({ name: 'Pressure cooker' })
    await inMemoryUtensilsRepository.create(pressureCooker)

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        utensils: ['Knife'],
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryUtensilsRepository.items).toHaveLength(2)
    expect(inMemoryRecipesRepository.items[0].utensilLinks).toEqual([
      {
        utensilId: inMemoryUtensilsRepository.items[1].id,
        optional: false,
      },
    ])
    expect(inMemoryRecipesRepository.items[0].authorId.toString()).toBe(
      'author-1',
    )
  })

  it('should replace utensil links and their optional flags when a list is sent', async () => {
    const pressureCooker = makeUtensil({ name: 'Pressure cooker' })
    await inMemoryUtensilsRepository.create(pressureCooker)

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        utensils: [{ name: 'Knife', optional: true }],
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryUtensilsRepository.items).toHaveLength(2)
    expect(inMemoryRecipesRepository.items[0].utensilLinks).toEqual([
      {
        utensilId: inMemoryUtensilsRepository.items[1].id,
        optional: true,
      },
    ])
    expect(inMemoryRecipesRepository.items[0].authorId.toString()).toBe(
      'author-1',
    )
  })

  it('should clear utensils when an empty array is sent', async () => {
    const pressureCooker = makeUtensil({ name: 'Pressure cooker' })
    await inMemoryUtensilsRepository.create(pressureCooker)

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        utensils: [],
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryRecipesRepository.items[0].utensilLinks).toHaveLength(0)
    expect(inMemoryUtensilsRepository.items).toHaveLength(1)
  })

  it('should preserve utensil links and optional flags when utensils are omitted', async () => {
    const pressureCooker = makeUtensil({ name: 'Pressure cooker' })
    await inMemoryUtensilsRepository.create(pressureCooker)

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        utensilLinks: [{ utensilId: pressureCooker.id, optional: true }],
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        name: 'Updated Name',
        utensils: undefined,
        recipeIngredients: [
          { name: 'Salt', amount: 1, unit: MeasurementUnit.TEASPOON },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryRecipesRepository.items[0].utensilLinks).toEqual([
      { utensilId: pressureCooker.id, optional: true },
    ])
    expect(inMemoryRecipesRepository.items[0].name).toBe('Updated Name')
    expect(inMemoryUtensilsRepository.items).toHaveLength(1)
  })

  it('should not allow invalid utensil names', async () => {
    const pressureCooker = makeUtensil({ name: 'Pressure cooker' })
    await inMemoryUtensilsRepository.create(pressureCooker)

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        utensils: [''],
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeUtensilsError)
    expect(inMemoryRecipesRepository.items[0].utensilLinks).toEqual([
      { utensilId: pressureCooker.id, optional: false },
    ])
  })

  it('should update amount and unit for the same ingredient without duplicating rows', async () => {
    const ingredient = makeIngredient({ name: 'Salt' })
    await inMemoryIngredientsRepository.create(ingredient)

    const recipeIngredient = makeRecipeIngredient({
      recipeId: new UniqueEntityID('recipe-1'),
      ingredientId: ingredient.id,
      unit: MeasurementUnit.TEASPOON,
    })

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        ingredients: new RecipeIngredientList([recipeIngredient]),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        tags: [],
        recipeIngredients: [
          {
            id: recipeIngredient.id.toString(),
            name: 'Salt',
            amount: 2,
            unit: MeasurementUnit.TABLESPOON,
          },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(
      inMemoryRecipesRepository.items[0].ingredients.getItems(),
    ).toHaveLength(1)
    expect(
      inMemoryRecipesRepository.items[0].ingredients.getItems()[0],
    ).toMatchObject({
      amount: 2,
      unit: MeasurementUnit.TABLESPOON,
    })
    expect(inMemoryRecipeIngredientsRepository.items).toHaveLength(1)
    expect(inMemoryRecipeIngredientsRepository.items[0].id).toEqual(
      recipeIngredient.id,
    )
    expect(inMemoryRecipeIngredientsRepository.items[0]).toMatchObject({
      amount: 2,
      unit: MeasurementUnit.TABLESPOON,
    })
  })

  it('should change optional on the same ingredient line', async () => {
    const ingredient = makeIngredient({ name: 'Salt' })
    await inMemoryIngredientsRepository.create(ingredient)

    const recipeIngredient = makeRecipeIngredient({
      recipeId: new UniqueEntityID('recipe-1'),
      ingredientId: ingredient.id,
      unit: MeasurementUnit.TEASPOON,
      optional: false,
    })

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        ingredients: new RecipeIngredientList([recipeIngredient]),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        tags: [],
        recipeIngredients: [
          {
            id: recipeIngredient.id.toString(),
            name: 'Salt',
            amount: 1,
            unit: MeasurementUnit.TEASPOON,
            optional: true,
          },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(
      inMemoryRecipesRepository.items[0].ingredients.getItems(),
    ).toHaveLength(1)
    expect(
      inMemoryRecipesRepository.items[0].ingredients.getItems()[0].id,
    ).toEqual(recipeIngredient.id)
    expect(
      inMemoryRecipesRepository.items[0].ingredients.getItems()[0].optional,
    ).toBe(true)
    expect(inMemoryRecipeIngredientsRepository.items).toHaveLength(1)
    expect(inMemoryRecipeIngredientsRepository.items[0].id).toEqual(
      recipeIngredient.id,
    )
    expect(inMemoryRecipeIngredientsRepository.items[0].optional).toBe(true)
  })

  it('should store optional as false when the same ingredient line omits it', async () => {
    const ingredient = makeIngredient({ name: 'Basil' })
    await inMemoryIngredientsRepository.create(ingredient)

    const recipeIngredient = makeRecipeIngredient({
      recipeId: new UniqueEntityID('recipe-1'),
      ingredientId: ingredient.id,
      unit: MeasurementUnit.SPRIG,
      optional: true,
    })

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        ingredients: new RecipeIngredientList([recipeIngredient]),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        tags: [],
        recipeIngredients: [
          {
            id: recipeIngredient.id.toString(),
            name: 'Basil',
            amount: 1,
            unit: MeasurementUnit.SPRIG,
          },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(
      inMemoryRecipesRepository.items[0].ingredients.getItems()[0].id,
    ).toEqual(recipeIngredient.id)
    expect(
      inMemoryRecipesRepository.items[0].ingredients.getItems()[0].optional,
    ).toBe(false)
    expect(inMemoryRecipeIngredientsRepository.items[0].id).toEqual(
      recipeIngredient.id,
    )
    expect(inMemoryRecipeIngredientsRepository.items[0].optional).toBe(false)
  })

  it('should preserve scalar fields when they are omitted from the request', async () => {
    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        name: 'Original Name',
        description: 'Original Description',
        prepTimeInMinutes: 10,
        cookTimeInMinutes: 20,
        servings: 4,
        difficultyLevel: DifficultyLevel.HARD,
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        name: 'New Name',
        description: undefined,
        prepTimeInMinutes: undefined,
        cookTimeInMinutes: undefined,
        servings: undefined,
        difficultyLevel: undefined,
        tags: ['dinner'],
        recipeIngredients: [
          { name: 'Salt', amount: 1, unit: MeasurementUnit.TEASPOON },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryRecipesRepository.items[0]).toMatchObject({
      name: 'New Name',
      description: 'Original Description',
      prepTimeInMinutes: 10,
      cookTimeInMinutes: 20,
      servings: 4,
      difficultyLevel: DifficultyLevel.HARD,
    })
    expect(inMemoryRecipesRepository.items[0].tagsIds).toHaveLength(1)
    expect(inMemoryRecipeIngredientsRepository.items).toHaveLength(1)
  })

  it('should clear description when null is sent explicitly', async () => {
    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        description: 'Original Description',
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        description: null,
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryRecipesRepository.items[0].description).toBeNull()
  })

  it('should persist instructions produced by the value object', async () => {
    const instructions = '  Beat the eggs.\r\nBake in the oven.  '
    const instructionsResult = RecipeInstructions.create(instructions)

    expect(instructionsResult.isRight()).toBe(true)

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        instructions,
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight() && instructionsResult.isRight()) {
      expect(result.value.recipe.instructions).toBe(
        instructionsResult.value.value,
      )
      expect(result.value.recipe.instructions).not.toBe(instructions)
    }
  })

  it('should leave instructions unchanged when the new value is invalid', async () => {
    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        instructions: 'Original Instructions',
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        instructions: 'a'.repeat(RecipeInstructions.MAX_LENGTH + 1),
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeInstructionsError)
    expect(inMemoryRecipesRepository.items[0].instructions).toBe(
      'Original Instructions',
    )
  })

  it('should clear timing when null is sent explicitly', async () => {
    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        prepTimeInMinutes: 10,
        cookTimeInMinutes: 20,
        servings: 4,
        difficultyLevel: DifficultyLevel.MEDIUM,
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        prepTimeInMinutes: null,
        cookTimeInMinutes: undefined,
        servings: undefined,
        difficultyLevel: null,
        tags: ['dinner'],
        recipeIngredients: [
          { name: 'Salt', amount: 1, unit: MeasurementUnit.TEASPOON },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryRecipesRepository.items[0].prepTimeInMinutes).toBeNull()
    expect(inMemoryRecipesRepository.items[0].cookTimeInMinutes).toBe(20)
    expect(inMemoryRecipesRepository.items[0].servings).toBe(4)
    expect(inMemoryRecipesRepository.items[0].difficultyLevel).toBeNull()
  })

  it('should not allow negative prep time', async () => {
    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        prepTimeInMinutes: -1,
        tags: ['dinner'],
        recipeIngredients: [
          { name: 'Salt', amount: 1, unit: MeasurementUnit.TEASPOON },
        ],
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeTimingOrServingsError)
  })

  it('should preserve authorId after a successful edit', async () => {
    const authorId = new UniqueEntityID('author-1')
    const newRecipe = makeRecipe(
      {
        authorId,
        name: 'Original Name',
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        name: 'New Name',
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryRecipesRepository.items[0].authorId).toEqual(authorId)
    expect(inMemoryRecipesRepository.items[0].authorId.toString()).toBe(
      'author-1',
    )
  })

  it('should not be able to edit a recipe from another chef', async () => {
    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        name: 'Original Name',
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-2',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(NotAllowedError)
    expect(inMemoryRecipesRepository.items[0]).toMatchObject({
      name: 'Original Name',
    })
  })

  it('should not be able to edit a non-existing recipe', async () => {
    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: 'non-existing-recipe-id',
        actorId: 'author-1',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('should not be able to remove all ingredients from a published recipe', async () => {
    const ingredient = makeIngredient({ name: 'Salt' })
    await inMemoryIngredientsRepository.create(ingredient)

    const recipeIngredient = makeRecipeIngredient({
      recipeId: new UniqueEntityID('recipe-1'),
      ingredientId: ingredient.id,
      unit: MeasurementUnit.TEASPOON,
    })

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        ingredients: new RecipeIngredientList([recipeIngredient]),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        tags: [],
        recipeIngredients: [],
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(RecipeNotPublishableError)
  })

  it('should not be able to clear name from a published recipe', async () => {
    const ingredient = makeIngredient({ name: 'Salt' })
    await inMemoryIngredientsRepository.create(ingredient)

    const recipeIngredient = makeRecipeIngredient({
      recipeId: new UniqueEntityID('recipe-1'),
      ingredientId: ingredient.id,
      unit: MeasurementUnit.TEASPOON,
    })

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        ingredients: new RecipeIngredientList([recipeIngredient]),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        name: '',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(RecipeNotPublishableError)
    expect(inMemoryRecipesRepository.items[0].status).toBe(
      RecipeStatus.PUBLISHED,
    )
  })

  it('should not be able to clear instructions from a published recipe', async () => {
    const ingredient = makeIngredient({ name: 'Salt' })
    await inMemoryIngredientsRepository.create(ingredient)

    const recipeIngredient = makeRecipeIngredient({
      recipeId: new UniqueEntityID('recipe-1'),
      ingredientId: ingredient.id,
      unit: MeasurementUnit.TEASPOON,
    })

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        ingredients: new RecipeIngredientList([recipeIngredient]),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        instructions: '',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(RecipeNotPublishableError)
    expect(inMemoryRecipesRepository.items[0].status).toBe(
      RecipeStatus.PUBLISHED,
    )
  })

  it('should save a draft whose ingredient lines are all optional', async () => {
    const parsley = makeIngredient({ name: 'Parsley' })
    await inMemoryIngredientsRepository.create(parsley)

    const recipeIngredient = makeRecipeIngredient({
      recipeId: new UniqueEntityID('recipe-1'),
      ingredientId: parsley.id,
      unit: MeasurementUnit.SPRIG,
      optional: true,
    })

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        ingredients: new RecipeIngredientList([recipeIngredient]),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        tags: [],
        recipeIngredients: [
          {
            id: recipeIngredient.id.toString(),
            name: 'Parsley',
            amount: 1,
            unit: MeasurementUnit.SPRIG,
            optional: true,
          },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryRecipesRepository.items[0].status).toBe(RecipeStatus.DRAFT)
    expect(inMemoryRecipeIngredientsRepository.items[0].optional).toBe(true)
  })

  it('should not be able to save a published recipe whose ingredient lines are all optional', async () => {
    const salt = makeIngredient({ name: 'Salt' })
    await inMemoryIngredientsRepository.create(salt)

    const recipeIngredient = makeRecipeIngredient({
      recipeId: new UniqueEntityID('recipe-1'),
      ingredientId: salt.id,
      unit: MeasurementUnit.TEASPOON,
      optional: false,
    })

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        ingredients: new RecipeIngredientList([recipeIngredient]),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        tags: [],
        recipeIngredients: [
          {
            id: recipeIngredient.id.toString(),
            name: 'Salt',
            amount: 1,
            unit: MeasurementUnit.TEASPOON,
            optional: true,
          },
        ],
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(RecipeNotPublishableError)
    expect((result.value as RecipeNotPublishableError).message).toContain(
      'ingredients',
    )
    expect(inMemoryRecipesRepository.items[0].status).toBe(
      RecipeStatus.PUBLISHED,
    )
    expect(inMemoryRecipeIngredientsRepository.items[0].optional).toBe(false)
  })

  it('should not allow ingredients with "to taste" measurement with amount', async () => {
    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        recipeIngredients: [
          { name: 'Salt', amount: 2, unit: MeasurementUnit.TO_TASTE },
        ],
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeIngredientMeasurementError)
  })

  it('should reject unknown recipe ingredient ids', async () => {
    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        recipeIngredients: [
          {
            id: 'unknown-ingredient-id',
            name: 'Salt',
            amount: 1,
            unit: MeasurementUnit.TEASPOON,
          },
        ],
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(UnknownRecipeIngredientError)
  })

  it('should update position when recipe ingredients are reordered', async () => {
    const ingredientA = makeIngredient({ name: 'Salt' })
    const ingredientB = makeIngredient({ name: 'Pepper' })
    await inMemoryIngredientsRepository.create(ingredientA)
    await inMemoryIngredientsRepository.create(ingredientB)

    const recipeIngredientA = makeRecipeIngredient({
      recipeId: new UniqueEntityID('recipe-1'),
      ingredientId: ingredientA.id,
      unit: MeasurementUnit.TEASPOON,
    })

    const recipeIngredientB = makeRecipeIngredient({
      recipeId: new UniqueEntityID('recipe-1'),
      ingredientId: ingredientB.id,
      amount: 2,
      unit: MeasurementUnit.PINCH,
      position: 1,
    })

    const newRecipe = makeRecipe(
      {
        authorId: new UniqueEntityID('author-1'),
        ingredients: new RecipeIngredientList([
          recipeIngredientA,
          recipeIngredientB,
        ]),
      },
      new UniqueEntityID('recipe-1'),
    )

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute(
      makeEditRecipeUseCaseRequest({
        recipeId: newRecipe.id.toValue(),
        actorId: 'author-1',
        tags: [],
        recipeIngredients: [
          {
            id: recipeIngredientB.id.toString(),
            name: 'Pepper',
            amount: 2,
            unit: MeasurementUnit.PINCH,
          },
          {
            id: recipeIngredientA.id.toString(),
            name: 'Salt',
            amount: 1,
            unit: MeasurementUnit.TEASPOON,
          },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(
      inMemoryRecipesRepository.items[0].ingredients.getItems().map((item) => ({
        id: item.id.toString(),
        position: item.position,
      })),
    ).toEqual([
      { id: recipeIngredientB.id.toString(), position: 0 },
      { id: recipeIngredientA.id.toString(), position: 1 },
    ])
  })
})
