import { CreateRecipeUseCase } from './create-recipe'
import { InMemoryRecipeIngredientsRepository } from 'test/repositories/in-memory-recipe-ingredients-repository'
import { InMemoryIngredientsRepository } from 'test/repositories/in-memory-ingredients-repository'
import { InMemoryTagsRepository } from 'test/repositories/in-memory-tags-repository'
import { InMemoryUtensilsRepository } from 'test/repositories/in-memory-utensils-repository'
import { InMemoryRecipesRepository } from 'test/repositories/in-memory-recipes-repository'
import { InMemoryChefsRepository } from 'test/repositories/in-memory-chefs-repository'
import { makeCreateRecipeUseCaseRequest } from 'test/factories/make-recipe'
import { makeTag } from 'test/factories/make-tag'
import { makeUtensil } from 'test/factories/make-utensil'
import { makeIngredient } from 'test/factories/make-ingredient'
import { RecipeCatalogResolver } from '../services/recipe-catalog-resolver'
import { RecipeStatus } from '@/domain/enterprise/entities/recipe'
import { MeasurementUnit } from '@/domain/enterprise/entities/recipe-ingredient'
import { InvalidRecipeTimingOrServingsError } from '@/domain/enterprise/errors/invalid-recipe-timing-or-servings-error'
import { InvalidRecipeIngredientMeasurementError } from '@/domain/enterprise/errors/invalid-recipe-ingredient-measurement-error'
import { InvalidRecipeInstructionsError } from '@/domain/enterprise/errors/invalid-recipe-instructions-error'
import { InvalidRecipeTagsError } from '@/domain/enterprise/errors/invalid-recipe-tags-error'
import { InvalidRecipeUtensilsError } from '@/domain/enterprise/errors/invalid-recipe-utensils-error'
import { RecipeInstructions } from '@/domain/enterprise/entities/value-objects/recipe-instructions'

let inMemoryChefsRepository: InMemoryChefsRepository
let inMemoryRecipesRepository: InMemoryRecipesRepository
let inMemoryIngredientsRepository: InMemoryIngredientsRepository
let inMemoryTagsRepository: InMemoryTagsRepository
let inMemoryUtensilsRepository: InMemoryUtensilsRepository
let inMemoryRecipeIngredientsRepository: InMemoryRecipeIngredientsRepository
let catalogResolver: RecipeCatalogResolver
let sut: CreateRecipeUseCase

describe('Create Recipe', () => {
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
    sut = new CreateRecipeUseCase(inMemoryRecipesRepository, catalogResolver)
  })

  it('should be able to create a recipe', async () => {
    const result = await sut.execute(makeCreateRecipeUseCaseRequest())

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.recipe.ingredients.getItems()).toHaveLength(2)
      expect(result.value.recipe.status).toBe(RecipeStatus.DRAFT)
      expect(result.value.recipe.publishedAt).toBeNull()
    }

    expect(inMemoryRecipeIngredientsRepository.items).toHaveLength(2)
  })

  it('should reuse an existing tag when only casing differs', async () => {
    await inMemoryTagsRepository.create(makeTag({ name: 'Egg' }))

    await sut.execute(makeCreateRecipeUseCaseRequest({ tags: ['egg'] }))

    expect(inMemoryTagsRepository.items).toHaveLength(1)
    expect(inMemoryTagsRepository.items[0].name).toBe('Egg')
  })

  it('should persist one tag and link a single tags id when the request repeats a tag', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        tags: ['Crème de Menthe', 'creme de menthe'],
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.recipe.tagsIds).toHaveLength(1)
    }

    expect(inMemoryTagsRepository.items).toHaveLength(1)
  })

  it('should store zero utensil links when the list is omitted', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({ utensils: undefined }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.recipe.utensilLinks).toHaveLength(0)
    }

    expect(inMemoryUtensilsRepository.items).toHaveLength(0)
  })

  it('should reuse an existing utensil and keep the name from the first registration', async () => {
    await inMemoryUtensilsRepository.create(
      makeUtensil({ name: 'Pressure cooker' }),
    )

    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({ utensils: ['pressure cooker'] }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryUtensilsRepository.items).toHaveLength(1)
    expect(inMemoryUtensilsRepository.items[0].name).toBe('Pressure Cooker')

    if (result.isRight()) {
      expect(result.value.recipe.utensilLinks).toEqual([
        {
          utensilId: inMemoryUtensilsRepository.items[0].id,
          optional: false,
        },
      ])
    }
  })

  it('should persist one utensil and link a single utensil id when the request repeats a name', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        utensils: ['Pressure Cooker', 'pressure cooker'],
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.recipe.utensilLinks).toHaveLength(1)
      expect(result.value.recipe.utensilLinks[0].optional).toBe(false)
    }

    expect(inMemoryUtensilsRepository.items).toHaveLength(1)
    expect(inMemoryUtensilsRepository.items[0].name).toBe('Pressure Cooker')
  })

  it('should persist an optional utensil link', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        utensils: [{ name: 'Knife', optional: true }],
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.recipe.utensilLinks).toEqual([
        {
          utensilId: inMemoryUtensilsRepository.items[0].id,
          optional: true,
        },
      ])
    }
  })

  it('should not allow more than the maximum number of utensils', async () => {
    const utensils = Array.from(
      { length: 11 },
      (_, index) => `utensil-${index}`,
    )

    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({ utensils }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeUtensilsError)
    expect(inMemoryRecipesRepository.items).toHaveLength(0)
  })

  it('should not allow empty utensil names', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({ utensils: [''] }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeUtensilsError)
    expect(inMemoryRecipesRepository.items).toHaveLength(0)
  })

  it('should not allow empty tag names', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({ tags: [''] }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeTagsError)
    expect(inMemoryRecipesRepository.items).toHaveLength(0)
  })

  it('should format new ingredient catalog names on create', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        recipeIngredients: [
          {
            name: '  crème de menthe ',
            amount: 1,
            unit: MeasurementUnit.KILOGRAM,
          },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryIngredientsRepository.items).toHaveLength(1)
    expect(inMemoryIngredientsRepository.items[0].name).toBe('Crème de Menthe')
  })

  it('should reuse an existing ingredient when only casing differs', async () => {
    await inMemoryIngredientsRepository.create(
      makeIngredient({ name: 'Tomato' }),
    )

    await sut.execute(
      makeCreateRecipeUseCaseRequest({
        recipeIngredients: [
          { name: 'tomato', amount: 3, unit: MeasurementUnit.UNIT },
        ],
      }),
    )

    expect(inMemoryIngredientsRepository.items).toHaveLength(1)
    expect(inMemoryIngredientsRepository.items[0].name).toBe('Tomato')
  })

  it('should be able to create an incomplete draft recipe', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        name: '',
        description: null,
        instructions: '',
        recipeIngredients: [],
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.recipe.status).toBe(RecipeStatus.DRAFT)
      expect(result.value.recipe.name).toBe('')
      expect(result.value.recipe.instructions).toBe('')
      expect(result.value.recipe.description).toBeNull()
      expect(result.value.recipe.ingredients.getItems()).toHaveLength(0)
    }
  })

  it('should default omitted nullable scalars to null', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        description: undefined,
        prepTimeInMinutes: undefined,
        cookTimeInMinutes: undefined,
        servings: undefined,
        difficultyLevel: undefined,
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.recipe.description).toBeNull()
      expect(result.value.recipe.prepTimeInMinutes).toBeNull()
      expect(result.value.recipe.cookTimeInMinutes).toBeNull()
      expect(result.value.recipe.servings).toBeNull()
      expect(result.value.recipe.difficultyLevel).toBeNull()
    }
  })

  it('should preserve explicit zero cook time as a valid value', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        prepTimeInMinutes: undefined,
        cookTimeInMinutes: 0,
        servings: undefined,
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.recipe.cookTimeInMinutes).toBe(0)
      expect(result.value.recipe.prepTimeInMinutes).toBeNull()
    }
  })

  it('should not allow zero servings', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        servings: 0,
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeTimingOrServingsError)
  })

  it('should store optional as false when the ingredient line omits it', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        recipeIngredients: [
          { name: 'Tomato', amount: 2, unit: MeasurementUnit.UNIT },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.recipe.ingredients.getItems()[0].optional).toBe(false)
    }
  })

  it('should persist an optional ingredient line', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        recipeIngredients: [
          {
            name: 'Jalapeño',
            amount: 1,
            unit: MeasurementUnit.SPRIG,
            optional: true,
          },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.recipe.ingredients.getItems()[0].optional).toBe(true)
    }

    expect(inMemoryRecipeIngredientsRepository.items[0].optional).toBe(true)
  })

  it('should keep two lines of the same ingredient when their optional flags differ', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        recipeIngredients: [
          {
            name: 'Jalapeño',
            amount: 1,
            unit: MeasurementUnit.SPRIG,
            optional: false,
          },
          {
            name: 'jalapeno',
            amount: 2,
            unit: MeasurementUnit.SPRIG,
            optional: true,
          },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)
    expect(inMemoryIngredientsRepository.items).toHaveLength(1)

    if (result.isRight()) {
      const lines = result.value.recipe.ingredients.getItems()

      expect(lines).toHaveLength(2)
      expect(lines[0].ingredientId.equals(lines[1].ingredientId)).toBe(true)
      expect(lines[0].optional).toBe(false)
      expect(lines[1].optional).toBe(true)
    }
  })

  it('should allow ingredients with "to taste" measurement with null amount', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        recipeIngredients: [
          { name: 'Salt', amount: null, unit: MeasurementUnit.TO_TASTE },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.recipe.ingredients.getItems()[0]).toMatchObject({
        amount: null,
        unit: MeasurementUnit.TO_TASTE,
        optional: false,
      })
    }
  })

  it('should not allow ingredients with "to taste" measurement with amount', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        recipeIngredients: [
          { name: 'Salt', amount: 2, unit: MeasurementUnit.TO_TASTE },
        ],
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeIngredientMeasurementError)
  })

  it('should not allow null amount for non to_taste units', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        recipeIngredients: [
          { name: 'Salt', amount: null, unit: MeasurementUnit.TABLESPOON },
        ],
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeIngredientMeasurementError)
  })

  it('should assign position from payload order starting at zero', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        recipeIngredients: [
          { name: 'Salt', amount: 1, unit: MeasurementUnit.TEASPOON },
          { name: 'Pepper', amount: 2, unit: MeasurementUnit.PINCH },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(
        result.value.recipe.ingredients.getItems().map((item) => item.position),
      ).toEqual([0, 1])
    }
  })

  it('should persist instructions produced by the value object', async () => {
    const instructions = '  Beat the eggs.\r\nBake in the oven.  '
    const instructionsResult = RecipeInstructions.create(instructions)

    expect(instructionsResult.isRight()).toBe(true)

    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({ instructions }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight() && instructionsResult.isRight()) {
      expect(result.value.recipe.instructions).toBe(
        instructionsResult.value.value,
      )
      expect(result.value.recipe.instructions).not.toBe(instructions)
    }
  })

  it('should not persist a recipe when instructions are invalid', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        instructions: 'a'.repeat(RecipeInstructions.MAX_LENGTH + 1),
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidRecipeInstructionsError)
    expect(inMemoryRecipesRepository.items).toHaveLength(0)
  })

  it('should normalize ingredient note', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        recipeIngredients: [
          {
            name: 'Salt',
            amount: 1,
            unit: MeasurementUnit.TEASPOON,
            note: '  picado fino  ',
          },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.recipe.ingredients.getItems()[0].note).toBe(
        'picado fino',
      )
    }
  })

  it('should treat blank ingredient note as null', async () => {
    const result = await sut.execute(
      makeCreateRecipeUseCaseRequest({
        recipeIngredients: [
          {
            name: 'Salt',
            amount: 1,
            unit: MeasurementUnit.TEASPOON,
            note: '   ',
          },
        ],
      }),
    )

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.recipe.ingredients.getItems()[0].note).toBeNull()
    }
  })
})
