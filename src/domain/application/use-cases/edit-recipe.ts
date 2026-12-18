import { Injectable } from '@nestjs/common'
import { Either, left, right } from '@/core/either'
import { UniqueEntityID } from '@/core/entities/unique-entity-id'

import {
  DifficultyLevel,
  Recipe,
  RecipeStatus,
} from '../../enterprise/entities/recipe'
import { RecipeIngredientList } from '@/domain/enterprise/entities/recipe-ingredient-list'

import { RecipesRepository } from '../repositories/recipes-repository'
import { RecipeIngredientsRepository } from '../repositories/recipe-ingredients-repository'
import {
  RecipeCatalogResolver,
  RecipeIngredientInput,
} from '../services/recipe-catalog-resolver'
import { NotAllowedError } from '@/core/errors/errors/not-allowed-error'
import { ResourceNotFoundError } from '@/core/errors/errors/resource-not-found-error'
import { RecipeNotPublishableError } from '@/domain/enterprise/errors/recipe-not-publishable-error'
import { InvalidRecipeTimingOrServingsError } from '@/domain/enterprise/errors/invalid-recipe-timing-or-servings-error'
import { InvalidRecipeIngredientMeasurementError } from '@/domain/enterprise/errors/invalid-recipe-ingredient-measurement-error'
import { UnknownRecipeIngredientError } from '@/domain/enterprise/errors/unknown-recipe-ingredient-error'
import { validateRecipeContentForPersist } from '../services/validate-recipe-content-for-persist'
import { InvalidRecipeInstructionsError } from '@/domain/enterprise/errors/invalid-recipe-instructions-error'
import { InvalidCatalogDisplayNameError } from '@/domain/enterprise/errors/invalid-catalog-display-name-error'
import { InvalidRecipeTagsError } from '@/domain/enterprise/errors/invalid-recipe-tags-error'
import { InvalidRecipeUtensilsError } from '@/domain/enterprise/errors/invalid-recipe-utensils-error'
import { RecipeInstructions } from '@/domain/enterprise/entities/value-objects/recipe-instructions'
import { RecipeTagNames } from '@/domain/enterprise/entities/value-objects/recipe-tag-names'
import {
  RecipeUtensilNames,
  RecipeUtensilPayload,
  toRecipeUtensilNameInputs,
} from '@/domain/enterprise/entities/value-objects/recipe-utensil-names'

export interface EditRecipeUseCaseRequest {
  recipeId: string
  actorId: string
  name?: string
  description?: string | null
  instructions?: string
  prepTimeInMinutes?: number | null
  cookTimeInMinutes?: number | null
  servings?: number | null
  difficultyLevel?: DifficultyLevel | null
  tags?: string[]
  utensils?: RecipeUtensilPayload[]
  recipeIngredients: RecipeIngredientInput[]
}

type EditRecipeUseCaseResponse = Either<
  | ResourceNotFoundError
  | NotAllowedError
  | RecipeNotPublishableError
  | InvalidRecipeInstructionsError
  | InvalidRecipeTagsError
  | InvalidRecipeUtensilsError
  | InvalidCatalogDisplayNameError
  | InvalidRecipeTimingOrServingsError
  | InvalidRecipeIngredientMeasurementError
  | UnknownRecipeIngredientError,
  {
    recipe: Recipe
  }
>

@Injectable()
export class EditRecipeUseCase {
  constructor(
    private recipesRepository: RecipesRepository,
    private recipeIngredientsRepository: RecipeIngredientsRepository,
    private catalogResolver: RecipeCatalogResolver,
  ) {}

  async execute({
    recipeId,
    actorId,
    name,
    description,
    instructions,
    prepTimeInMinutes,
    cookTimeInMinutes,
    servings,
    difficultyLevel,
    tags,
    utensils,
    recipeIngredients,
  }: EditRecipeUseCaseRequest): Promise<EditRecipeUseCaseResponse> {
    const recipe = await this.recipesRepository.findById(recipeId)

    if (!recipe) {
      return left(new ResourceNotFoundError())
    }

    if (actorId !== recipe.authorId.toString()) {
      return left(new NotAllowedError())
    }

    const currentRecipeIngredients =
      await this.recipeIngredientsRepository.findManyByRecipeId(recipeId)

    const currentIngredientIds = new Set(
      currentRecipeIngredients.map((item) => item.id.toString()),
    )

    const unknownIngredientIssues = recipeIngredients.flatMap((input, index) =>
      input.id && !currentIngredientIds.has(input.id)
        ? [`recipeIngredients[${index}]`]
        : [],
    )

    if (unknownIngredientIssues.length > 0) {
      return left(new UnknownRecipeIngredientError(unknownIngredientIssues))
    }

    const recipeIngredientList = new RecipeIngredientList(
      currentRecipeIngredients,
    )

    const recipeIngredientEntitiesResult =
      await this.catalogResolver.resolveRecipeIngredients(
        recipe.id,
        recipeIngredients,
      )

    if (recipeIngredientEntitiesResult.isLeft()) {
      return left(recipeIngredientEntitiesResult.value)
    }

    recipeIngredientList.update(recipeIngredientEntitiesResult.value)

    let resolvedInstructions: string | undefined

    if (instructions !== undefined) {
      const instructionsResult = RecipeInstructions.create(instructions)

      if (instructionsResult.isLeft()) {
        return left(instructionsResult.value)
      }

      resolvedInstructions = instructionsResult.value.value
    }

    let resolvedTagsIds: UniqueEntityID[] | undefined

    if (tags !== undefined) {
      const tagNamesResult = RecipeTagNames.create(tags)

      if (tagNamesResult.isLeft()) {
        return left(tagNamesResult.value)
      }

      resolvedTagsIds = await this.catalogResolver.resolveTagsIds(
        tagNamesResult.value,
      )
    }

    let resolvedUtensilLinks: Recipe['utensilLinks'] | undefined

    if (utensils !== undefined) {
      const utensilNamesResult = RecipeUtensilNames.create(
        toRecipeUtensilNameInputs(utensils),
      )

      if (utensilNamesResult.isLeft()) {
        return left(utensilNamesResult.value)
      }

      resolvedUtensilLinks = await this.catalogResolver.resolveUtensilLinks(
        utensilNamesResult.value,
      )
    }

    recipe.updateContent({
      name,
      description,
      instructions: resolvedInstructions,
      prepTimeInMinutes,
      cookTimeInMinutes,
      servings,
      difficultyLevel,
      tagsIds: resolvedTagsIds,
      utensilLinks: resolvedUtensilLinks,
      ingredients: recipeIngredientList,
    })

    const contentValidation = validateRecipeContentForPersist(recipe, {
      checkPublishability: recipe.status === RecipeStatus.PUBLISHED,
    })

    if (contentValidation.isLeft()) {
      return left(contentValidation.value)
    }

    await this.recipesRepository.save(recipe)

    return right({ recipe })
  }
}
