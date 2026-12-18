import { Injectable } from '@nestjs/common'
import { Either, left, right } from '@/core/either'
import { UniqueEntityID } from '@/core/entities/unique-entity-id'

import { DifficultyLevel, Recipe } from '../../enterprise/entities/recipe'
import { RecipeIngredientList } from '@/domain/enterprise/entities/recipe-ingredient-list'
import { InvalidRecipeTimingOrServingsError } from '@/domain/enterprise/errors/invalid-recipe-timing-or-servings-error'
import { InvalidRecipeIngredientMeasurementError } from '@/domain/enterprise/errors/invalid-recipe-ingredient-measurement-error'
import { InvalidRecipeInstructionsError } from '@/domain/enterprise/errors/invalid-recipe-instructions-error'
import { InvalidCatalogDisplayNameError } from '@/domain/enterprise/errors/invalid-catalog-display-name-error'
import { InvalidRecipeTagsError } from '@/domain/enterprise/errors/invalid-recipe-tags-error'
import { InvalidRecipeUtensilsError } from '@/domain/enterprise/errors/invalid-recipe-utensils-error'
import { validateRecipeContentForPersist } from '../services/validate-recipe-content-for-persist'
import { RecipeInstructions } from '@/domain/enterprise/entities/value-objects/recipe-instructions'
import { RecipeTagNames } from '@/domain/enterprise/entities/value-objects/recipe-tag-names'
import {
  RecipeUtensilNames,
  RecipeUtensilPayload,
  toRecipeUtensilNameInputs,
} from '@/domain/enterprise/entities/value-objects/recipe-utensil-names'

import { RecipesRepository } from '../repositories/recipes-repository'
import {
  RecipeCatalogResolver,
  RecipeIngredientInput,
} from '../services/recipe-catalog-resolver'

export interface CreateRecipeUseCaseRequest {
  authorId: string
  name: string
  description?: string | null
  instructions: string
  prepTimeInMinutes?: number | null
  cookTimeInMinutes?: number | null
  servings?: number | null
  difficultyLevel?: DifficultyLevel | null
  tags?: string[]
  utensils?: RecipeUtensilPayload[]
  recipeIngredients?: RecipeIngredientInput[]
}

type CreateRecipeUseCaseResponse = Either<
  | InvalidRecipeInstructionsError
  | InvalidRecipeTagsError
  | InvalidRecipeUtensilsError
  | InvalidCatalogDisplayNameError
  | InvalidRecipeTimingOrServingsError
  | InvalidRecipeIngredientMeasurementError,
  {
    recipe: Recipe
  }
>

@Injectable()
export class CreateRecipeUseCase {
  constructor(
    private recipesRepository: RecipesRepository,
    private catalogResolver: RecipeCatalogResolver,
  ) {}

  async execute({
    authorId,
    name,
    description,
    instructions,
    prepTimeInMinutes,
    cookTimeInMinutes,
    servings,
    difficultyLevel,
    tags = [],
    utensils = [],
    recipeIngredients = [],
  }: CreateRecipeUseCaseRequest): Promise<CreateRecipeUseCaseResponse> {
    const instructionsResult = RecipeInstructions.create(instructions)

    if (instructionsResult.isLeft()) {
      return left(instructionsResult.value)
    }

    const tagNamesResult = RecipeTagNames.create(tags)

    if (tagNamesResult.isLeft()) {
      return left(tagNamesResult.value)
    }

    const utensilNamesResult = RecipeUtensilNames.create(
      toRecipeUtensilNameInputs(utensils),
    )

    if (utensilNamesResult.isLeft()) {
      return left(utensilNamesResult.value)
    }

    const recipeId = new UniqueEntityID()

    const tagsIds = await this.catalogResolver.resolveTagsIds(
      tagNamesResult.value,
    )

    const utensilLinks = await this.catalogResolver.resolveUtensilLinks(
      utensilNamesResult.value,
    )

    const recipeIngredientEntitiesResult =
      await this.catalogResolver.resolveRecipeIngredients(
        recipeId,
        recipeIngredients,
      )

    if (recipeIngredientEntitiesResult.isLeft()) {
      return left(recipeIngredientEntitiesResult.value)
    }

    const recipeIngredientEntities = recipeIngredientEntitiesResult.value

    const recipe = Recipe.create(
      {
        authorId: new UniqueEntityID(authorId),
        name,
        description,
        instructions: instructionsResult.value.value,
        prepTimeInMinutes,
        cookTimeInMinutes,
        servings,
        difficultyLevel,
        tagsIds,
        utensilLinks,
        ingredients: new RecipeIngredientList(recipeIngredientEntities),
      },
      recipeId,
    )

    const contentValidation = validateRecipeContentForPersist(recipe)

    if (contentValidation.isLeft()) {
      return left(contentValidation.value)
    }

    await this.recipesRepository.create(recipe)

    return right({ recipe })
  }
}
