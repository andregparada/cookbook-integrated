import {
  RecipesRepository,
  RecipeSearchScope,
  SearchRecipesParams,
} from '@/domain/application/repositories/recipes-repository'
import { Recipe, RecipeStatus } from '@/domain/enterprise/entities/recipe'
import { InMemoryChefsRepository } from './in-memory-chefs-repository'
import { InMemoryTagsRepository } from './in-memory-tags-repository'
import { InMemoryUtensilsRepository } from './in-memory-utensils-repository'
import { InMemoryIngredientsRepository } from './in-memory-ingredients-repository'
import { InMemoryRecipeIngredientsRepository } from './in-memory-recipe-ingredients-repository'
import {
  RecipeDetails,
  RecipeDetailsIngredient,
  RecipeDetailsUtensil,
} from '@/domain/enterprise/entities/value-objects/recipe-details'
import { buildPaginatedResult } from '@/core/repositories/paginated-result'
import {
  RecipeListReadModel,
  IngredientMatchMode,
  RecipeSearchSortBy,
  TagMatchMode,
  UtensilMatchMode,
} from '@/domain/application/use-cases/search-recipes/search-recipes-params'
import { RecipeCatalogCard } from '@/domain/enterprise/entities/value-objects/recipe-catalog-card'
import { RecipeAuthorWorkspaceItem } from '@/domain/enterprise/entities/value-objects/recipe-author-workspace-item'
import { RecipeSearchResultItem } from '@/domain/enterprise/entities/value-objects/recipe-search-result-item'
import { RecipeListItem } from '@/domain/enterprise/entities/value-objects/recipe-list-item'
import { recipeMatchesTextQuery } from '@/domain/application/use-cases/search-recipes/recipe-text-query-match'
import { recipeMatchesRequiredIngredients } from '@/domain/application/use-cases/search-recipes/recipe-required-ingredients-match'
import { recipeMatchesExcludedIngredients } from '@/domain/application/use-cases/search-recipes/recipe-excluded-ingredients-match'
import { recipeMatchesRequiredTags } from '@/domain/application/use-cases/search-recipes/recipe-required-tags-match'
import { recipeMatchesRequiredUtensils } from '@/domain/application/use-cases/search-recipes/recipe-required-utensils-match'
import {
  comparePantryMissingRank,
  RecipePantryCoverage,
  recipeMatchesMaxMissingIngredients,
  resolveRecipePantryCoverage,
} from '@/domain/application/use-cases/search-recipes/recipe-pantry-coverage'
import { UniqueEntityID } from '@/core/entities/unique-entity-id'

export class InMemoryRecipesRepository implements RecipesRepository {
  public items: Recipe[] = []

  constructor(
    private chefsRepository: InMemoryChefsRepository,
    private tagsRepository: InMemoryTagsRepository,
    private recipeIngredientsRepository: InMemoryRecipeIngredientsRepository,
    private utensilsRepository: InMemoryUtensilsRepository,
    private ingredientsRepository: InMemoryIngredientsRepository,
  ) {}

  async findById(id: string) {
    const recipe = this.items.find(
      (item) => item.id.toString() === id && item.deletedAt === null,
    )

    if (!recipe) {
      return null
    }

    return recipe
  }

  async findDetailsById(id: string) {
    const recipe = this.items.find(
      (item) => item.id.toString() === id && item.deletedAt === null,
    )

    if (!recipe) {
      return null
    }

    const author = this.resolveAuthor(recipe)
    const tags = this.resolveTags(recipe)
    const utensils = this.resolveUtensils(recipe)
    const recipeIngredients: RecipeDetailsIngredient[] = recipe.ingredients
      .getItems()
      .map((line) => ({
        id: line.id,
        ingredientId: line.ingredientId,
        name: this.resolveIngredientName(line.ingredientId.toString()),
        amount: line.amount,
        unit: line.unit,
        position: line.position,
        note: line.note,
        optional: line.optional,
      }))

    return RecipeDetails.create({
      authorId: author.id,
      author: author.userName,
      name: recipe.name,
      slug: recipe.slug,
      description: recipe.description,
      instructions: recipe.instructions,
      prepTimeInMinutes: recipe.prepTimeInMinutes,
      cookTimeInMinutes: recipe.cookTimeInMinutes,
      servings: recipe.servings,
      difficultyLevel: recipe.difficultyLevel,
      status: recipe.status,
      publishedAt: recipe.publishedAt,
      tags,
      utensils,
      recipeIngredients,
      createdAt: recipe.createdAt,
      updatedAt: recipe.updatedAt,
      recipeId: recipe.id,
    })
  }

  async findMany(params: SearchRecipesParams) {
    const filtered = this.items.filter((recipe) => {
      if (recipe.deletedAt !== null) {
        return false
      }

      if (params.scope === RecipeSearchScope.GLOBAL) {
        if (recipe.status !== RecipeStatus.PUBLISHED) {
          return false
        }
      } else if (recipe.authorId.toString() !== params.actorId) {
        return false
      }

      if (
        params.query &&
        !recipeMatchesTextQuery(recipe.name, recipe.description, params.query)
      ) {
        return false
      }

      if (params.ingredients && params.ingredients.length > 0) {
        const recipeIngredientIds = recipe.ingredients
          .getItems()
          .map((item) => item.ingredientId.toString())

        const ingredientMatch =
          params.ingredientMatch ?? IngredientMatchMode.ALL

        if (
          !recipeMatchesRequiredIngredients(
            recipeIngredientIds,
            params.ingredients,
            ingredientMatch,
          )
        ) {
          return false
        }
      }

      if (params.excludeIngredients && params.excludeIngredients.length > 0) {
        const mandatoryIngredientIds = recipe.ingredients
          .getItems()
          .filter((line) => line.optional === false)
          .map((line) => line.ingredientId.toString())

        if (
          !recipeMatchesExcludedIngredients(
            mandatoryIngredientIds,
            params.excludeIngredients,
          )
        ) {
          return false
        }
      }

      if (params.tags && params.tags.length > 0) {
        const recipeTagIds = recipe.tagsIds.map((tagId) => tagId.toString())

        const tagMatch = params.tagMatch ?? TagMatchMode.ANY

        if (!recipeMatchesRequiredTags(recipeTagIds, params.tags, tagMatch)) {
          return false
        }
      }

      if (params.utensils && params.utensils.length > 0) {
        const requiredUtensilIds = recipe.utensilLinks
          .filter((link) => link.optional === false)
          .map((link) => link.utensilId.toString())

        const utensilMatch = params.utensilMatch ?? UtensilMatchMode.ANY

        if (
          !recipeMatchesRequiredUtensils(
            requiredUtensilIds,
            params.utensils,
            utensilMatch,
          )
        ) {
          return false
        }
      }

      if (params.difficultyLevel && params.difficultyLevel.length > 0) {
        if (
          recipe.difficultyLevel === null ||
          !params.difficultyLevel.includes(recipe.difficultyLevel)
        ) {
          return false
        }
      }

      if (params.maxTotalTimeInMinutes !== undefined) {
        const totalTimeInMinutes = recipe.totalTimeInMinutes

        if (totalTimeInMinutes === null) {
          if (!params.includeUnspecifiedTime) {
            return false
          }
        } else if (totalTimeInMinutes > params.maxTotalTimeInMinutes) {
          return false
        }
      }

      if (params.minServings !== undefined) {
        if (recipe.servings === null || recipe.servings < params.minServings) {
          return false
        }
      }

      if (
        params.scope === RecipeSearchScope.GLOBAL &&
        params.authorUserName !== undefined
      ) {
        const author = this.resolveAuthor(recipe)

        if (
          author.userName.toLowerCase() !== params.authorUserName.toLowerCase()
        ) {
          return false
        }
      }

      if (params.pantryIngredients !== undefined) {
        const pantryCoverage = this.resolvePantryCoverage(
          recipe,
          params.pantryIngredients,
        )

        if (params.maxMissingIngredients === undefined) {
          if (pantryCoverage.missingIngredients.length > 0) {
            return false
          }
        } else if (
          !recipeMatchesMaxMissingIngredients(
            pantryCoverage.missingIngredients.length,
            params.maxMissingIngredients,
          )
        ) {
          return false
        }
      }

      return true
    })

    const sorted = [...filtered].sort((a, b) =>
      this.compareRecipesForSearch(a, b, params),
    )

    const start = (params.page - 1) * params.perPage
    const pageItems = sorted.slice(start, start + params.perPage)

    const listItems = pageItems.map((recipe) =>
      this.toListItem(recipe, params.listReadModel, params.pantryIngredients),
    )

    return buildPaginatedResult(
      listItems,
      params.page,
      params.perPage,
      sorted.length,
    )
  }

  async create(recipe: Recipe) {
    this.items.push(recipe)

    await this.recipeIngredientsRepository.createMany(
      recipe.ingredients.getItems(),
    )
  }

  async save(recipe: Recipe) {
    const recipeIndex = this.items.findIndex((item) =>
      item.id.equals(recipe.id),
    )

    this.items[recipeIndex] = recipe

    await this.recipeIngredientsRepository.createMany(
      recipe.ingredients.getNewItems(),
    )

    await this.recipeIngredientsRepository.updateMany(
      recipe.ingredients.getUpdatedItems(),
    )

    await this.recipeIngredientsRepository.deleteMany(
      recipe.ingredients.getRemovedItems(),
    )
  }

  private toListItem(
    recipe: Recipe,
    listReadModel: RecipeListReadModel,
    pantryIngredientIds: string[] | undefined,
  ): RecipeListItem {
    const author = this.resolveAuthor(recipe)
    const tags = this.resolveTags(recipe)

    if (listReadModel === RecipeListReadModel.CATALOG_CARD) {
      return RecipeCatalogCard.create({
        recipeId: recipe.id,
        name: recipe.name,
        slug: recipe.slug,
        description: recipe.description,
        tags,
      })
    }

    if (listReadModel === RecipeListReadModel.AUTHOR_WORKSPACE_ITEM) {
      return RecipeAuthorWorkspaceItem.create({
        recipeId: recipe.id,
        name: recipe.name,
        slug: recipe.slug,
        status: recipe.status,
        description: recipe.description,
        tags,
      })
    }

    const pantryCoverage =
      pantryIngredientIds !== undefined
        ? this.resolvePantryCoverage(recipe, pantryIngredientIds)
        : undefined

    return RecipeSearchResultItem.create({
      recipeId: recipe.id,
      name: recipe.name,
      slug: recipe.slug,
      description: recipe.description,
      tags,
      prepTimeInMinutes: recipe.prepTimeInMinutes,
      cookTimeInMinutes: recipe.cookTimeInMinutes,
      difficultyLevel: recipe.difficultyLevel,
      author: author.userName,
      ...(pantryCoverage
        ? {
            coveragePercent: pantryCoverage.coveragePercent,
            missingIngredients: pantryCoverage.missingIngredients.map(
              (ingredient) => ({
                id: new UniqueEntityID(ingredient.id),
                name: ingredient.name,
              }),
            ),
          }
        : {}),
    })
  }

  private resolvePantryCoverage(
    recipe: Recipe,
    pantryIngredientIds: string[],
  ): RecipePantryCoverage {
    return resolveRecipePantryCoverage(
      recipe.ingredients.getItems().map((line) => ({
        ingredientId: line.ingredientId.toString(),
        optional: line.optional,
        position: line.position,
        name: this.resolveIngredientName(line.ingredientId.toString()),
      })),
      pantryIngredientIds,
    )
  }

  private resolveIngredientName(ingredientId: string): string {
    const ingredient = this.ingredientsRepository.items.find(
      (item) => item.id.toString() === ingredientId,
    )

    if (!ingredient) {
      throw new Error(`Ingredient with ${ingredientId} does not exist.`)
    }

    return ingredient.name
  }

  private resolveAuthor(recipe: Recipe) {
    const author = this.chefsRepository.items.find((chef) => {
      return chef.id.equals(recipe.authorId)
    })

    if (!author) {
      throw new Error(
        `Author with ${recipe.authorId.toString()} does not exist.`,
      )
    }

    return author
  }

  private resolveTags(recipe: Recipe) {
    return this.tagsRepository.items.filter((tag) => {
      return recipe.tagsIds.some((tagId) => tagId.equals(tag.id))
    })
  }

  private resolveUtensils(recipe: Recipe) {
    const utensils: RecipeDetailsUtensil[] = []

    for (const link of recipe.utensilLinks) {
      const utensil = this.utensilsRepository.items.find((item) =>
        item.id.equals(link.utensilId),
      )

      if (!utensil) {
        continue
      }

      utensils.push({
        id: utensil.id,
        name: utensil.name,
        optional: link.optional,
      })
    }

    return utensils
  }

  private compareRecipesForSearch(
    a: Recipe,
    b: Recipe,
    params: SearchRecipesParams,
  ): number {
    if (
      params.pantryIngredients !== undefined &&
      params.maxMissingIngredients !== undefined
    ) {
      const leftCoverage = this.resolvePantryCoverage(
        a,
        params.pantryIngredients,
      )
      const rightCoverage = this.resolvePantryCoverage(
        b,
        params.pantryIngredients,
      )

      return comparePantryMissingRank(
        {
          missingCount: leftCoverage.missingIngredients.length,
          coveragePercent: leftCoverage.coveragePercent,
          id: a.id.toString(),
        },
        {
          missingCount: rightCoverage.missingIngredients.length,
          coveragePercent: rightCoverage.coveragePercent,
          id: b.id.toString(),
        },
      )
    }

    switch (params.sortBy) {
      case RecipeSearchSortBy.NAME_ASC:
        return this.compareNameAsc(a, b)
      case RecipeSearchSortBy.TOTAL_TIME_ASC:
        return this.compareTotalTimeAsc(a, b)
      case RecipeSearchSortBy.CREATED_AT_DESC:
      default:
        return this.compareCreatedAtDesc(a, b)
    }
  }

  private compareCreatedAtDesc(a: Recipe, b: Recipe): number {
    const createdAtDiff = b.createdAt.getTime() - a.createdAt.getTime()

    if (createdAtDiff !== 0) {
      return createdAtDiff
    }

    return this.compareIdAsc(a, b)
  }

  private compareNameAsc(a: Recipe, b: Recipe): number {
    if (a.name < b.name) {
      return -1
    }

    if (a.name > b.name) {
      return 1
    }

    return this.compareIdAsc(a, b)
  }

  private compareTotalTimeAsc(a: Recipe, b: Recipe): number {
    const aTime = a.totalTimeInMinutes
    const bTime = b.totalTimeInMinutes

    if (aTime === null && bTime === null) {
      return this.compareIdAsc(a, b)
    }

    if (aTime === null) {
      return 1
    }

    if (bTime === null) {
      return -1
    }

    if (aTime !== bTime) {
      return aTime - bTime
    }

    return this.compareIdAsc(a, b)
  }

  private compareIdAsc(a: Recipe, b: Recipe): number {
    const aId = a.id.toString()
    const bId = b.id.toString()

    if (aId < bId) {
      return -1
    }

    if (aId > bId) {
      return 1
    }

    return 0
  }
}
