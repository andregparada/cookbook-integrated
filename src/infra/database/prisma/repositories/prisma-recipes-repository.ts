import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import {
  RecipesRepository,
  RecipeSearchScope,
  SearchRecipesParams,
} from '@/domain/application/repositories/recipes-repository'
import { Recipe } from '@/domain/enterprise/entities/recipe'
import { RecipeIngredient } from '@/domain/enterprise/entities/recipe-ingredient'
import { Injectable } from '@nestjs/common'
import { Prisma, RecipeStatus as PrismaRecipeStatus } from '@prisma/client'
import { PrismaRecipeDetailsMapper } from '../mappers/prisma-recipe-details-mapper'
import { PrismaRecipeIngredientMapper } from '../mappers/prisma-recipe-ingredient-mapper'
import {
  mapDifficultyLevelToPrisma,
  mapMeasurementUnitToPrisma,
} from '../mappers/enum-mappers'
import { PrismaRecipeMapper } from '../mappers/prisma-recipe-mapper'
import { PrismaService } from '../prisma.service'
import { buildPaginatedResult } from '@/core/repositories/paginated-result'
import { PrismaRecipeListMapper } from '../mappers/prisma-recipe-list-mapper'
import {
  IngredientMatchMode,
  RecipeSearchSortBy,
  TagMatchMode,
  UtensilMatchMode,
} from '@/domain/application/use-cases/search-recipes/search-recipes-params'
import {
  comparePantryMissingRank,
  recipeMatchesMaxMissingIngredients,
  resolveRecipePantryCoverage,
} from '@/domain/application/use-cases/search-recipes/recipe-pantry-coverage'

@Injectable()
export class PrismaRecipesRepository implements RecipesRepository {
  constructor(private prisma: PrismaService) {}

  async findById(id: string) {
    const recipe = await this.prisma.recipe.findFirst({
      where: {
        id,
        deletedAt: null,
      },
      include: {
        tags: {
          select: {
            id: true,
          },
        },
        recipeUtensils: {
          select: {
            utensilId: true,
            optional: true,
          },
        },
      },
    })

    if (!recipe) {
      return null
    }

    return PrismaRecipeMapper.toDomain(recipe)
  }

  async findDetailsById(id: string) {
    const recipe = await this.prisma.recipe.findFirst({
      where: {
        id,
        deletedAt: null,
      },
      include: {
        author: true,
        tags: true,
        recipeUtensils: {
          include: {
            utensil: true,
          },
        },
        ingredients: {
          include: {
            ingredient: true,
          },
          orderBy: {
            position: 'asc',
          },
        },
      },
    })

    if (!recipe) {
      return null
    }

    return PrismaRecipeDetailsMapper.toDomain(recipe)
  }

  async findMany(params: SearchRecipesParams) {
    const whereFragments: Prisma.RecipeWhereInput[] = [
      { deletedAt: null },
      params.scope === RecipeSearchScope.GLOBAL
        ? { status: PrismaRecipeStatus.Published }
        : { authorId: params.actorId },
    ]

    if (params.query) {
      whereFragments.push({
        OR: [
          { name: { contains: params.query, mode: 'insensitive' } },
          {
            description: { contains: params.query, mode: 'insensitive' },
          },
        ],
      })
    }

    this.appendWhereFragment(
      whereFragments,
      this.buildIngredientFiltersWhere(params),
    )
    this.appendWhereFragment(whereFragments, this.buildTagFiltersWhere(params))
    this.appendWhereFragment(
      whereFragments,
      this.buildUtensilFiltersWhere(params),
    )
    this.appendWhereFragment(
      whereFragments,
      this.buildDifficultyLevelFiltersWhere(params),
    )
    this.appendWhereFragment(
      whereFragments,
      this.buildMaxTotalTimeFiltersWhere(params),
    )
    this.appendWhereFragment(
      whereFragments,
      this.buildMinServingsFiltersWhere(params),
    )
    this.appendWhereFragment(
      whereFragments,
      this.buildAuthorUserNameFiltersWhere(params),
    )
    if (
      params.pantryIngredients === undefined ||
      params.maxMissingIngredients === undefined
    ) {
      this.appendWhereFragment(
        whereFragments,
        this.buildPantryFiltersWhere(params),
      )
    }

    const where: Prisma.RecipeWhereInput = { AND: whereFragments }

    const skip = (params.page - 1) * params.perPage
    const orderBy = this.buildOrderBy(params.sortBy)

    if (params.pantryIngredients !== undefined) {
      if (params.maxMissingIngredients !== undefined) {
        return this.findManyWithMaxMissingIngredients(
          params,
          where,
          params.maxMissingIngredients,
        )
      }

      const [recipes, totalItems] = await this.prisma.$transaction([
        this.prisma.recipe.findMany({
          where,
          include: {
            author: true,
            tags: true,
            ingredients: {
              orderBy: {
                position: 'asc',
              },
              include: {
                ingredient: true,
              },
            },
          },
          orderBy,
          skip,
          take: params.perPage,
        }),
        this.prisma.recipe.count({ where }),
      ])

      const items = recipes.map((recipe) =>
        PrismaRecipeListMapper.toDomain(
          recipe,
          params.listReadModel,
          this.resolvePantryCoverage(recipe, params.pantryIngredients ?? []),
        ),
      )

      return buildPaginatedResult(
        items,
        params.page,
        params.perPage,
        totalItems,
      )
    }

    const [recipes, totalItems] = await this.prisma.$transaction([
      this.prisma.recipe.findMany({
        where,
        include: {
          author: true,
          tags: true,
        },
        orderBy,
        skip,
        take: params.perPage,
      }),
      this.prisma.recipe.count({ where }),
    ])

    const items = recipes.map((recipe) =>
      PrismaRecipeListMapper.toDomain(recipe, params.listReadModel),
    )

    return buildPaginatedResult(items, params.page, params.perPage, totalItems)
  }

  async create(recipe: Recipe): Promise<void> {
    const data = PrismaRecipeMapper.toPrisma(recipe)
    const recipeId = recipe.id.toString()

    await this.prisma.$transaction(async (transaction) => {
      await transaction.recipe.create({
        data,
      })

      await this.createRecipeIngredients(
        transaction,
        recipe.ingredients.getItems(),
      )

      await this.syncRecipeTags(transaction, recipeId, recipe.tagsIds)
      await this.syncRecipeUtensilLinks(
        transaction,
        recipeId,
        recipe.utensilLinks,
      )
    })
  }

  async save(recipe: Recipe) {
    const {
      slug,
      name,
      description,
      instructions,
      prepTime,
      cookTime,
      servings,
      difficultyLevel,
      status,
      publishedAt,
      deletedAt,
      createdAt,
      updatedAt,
    } = PrismaRecipeMapper.toPrisma(recipe)
    const recipeId = recipe.id.toString()

    await this.prisma.$transaction(async (transaction) => {
      await transaction.recipe.update({
        where: {
          id: recipeId,
        },
        data: {
          slug,
          name,
          description,
          instructions,
          prepTime,
          cookTime,
          servings,
          difficultyLevel,
          status,
          publishedAt,
          deletedAt,
          createdAt,
          updatedAt,
          tags: this.tagsSetInput(recipe.tagsIds),
        },
      })

      await this.syncRecipeUtensilLinks(
        transaction,
        recipeId,
        recipe.utensilLinks,
      )

      await this.createRecipeIngredients(
        transaction,
        recipe.ingredients.getNewItems(),
      )

      await this.updateRecipeIngredients(
        transaction,
        recipe.ingredients.getUpdatedItems(),
      )

      await this.deleteRecipeIngredients(
        transaction,
        recipe.ingredients.getRemovedItems(),
      )
    })
  }

  private tagsSetInput(
    tagsIds: UniqueEntityID[],
  ): Prisma.TagUpdateManyWithoutRecipesNestedInput {
    return {
      set: tagsIds.map((tagId) => ({
        id: tagId.toString(),
      })),
    }
  }

  private async syncRecipeTags(
    transaction: Prisma.TransactionClient,
    recipeId: string,
    tagsIds: UniqueEntityID[],
  ) {
    await transaction.recipe.update({
      where: {
        id: recipeId,
      },
      data: {
        tags: this.tagsSetInput(tagsIds),
      },
    })
  }

  private async syncRecipeUtensilLinks(
    transaction: Prisma.TransactionClient,
    recipeId: string,
    utensilLinks: Recipe['utensilLinks'],
  ) {
    await transaction.recipeUtensil.deleteMany({
      where: {
        recipeId,
      },
    })

    if (utensilLinks.length === 0) {
      return
    }

    await transaction.recipeUtensil.createMany({
      data: utensilLinks.map((link) => ({
        id: new UniqueEntityID().toString(),
        recipeId,
        utensilId: link.utensilId.toString(),
        optional: link.optional,
      })),
    })
  }

  private async createRecipeIngredients(
    transaction: Prisma.TransactionClient,
    items: RecipeIngredient[],
  ) {
    if (items.length === 0) {
      return
    }

    await transaction.recipeIngredient.createMany({
      data: items.map(PrismaRecipeIngredientMapper.toPrisma),
    })
  }

  private async updateRecipeIngredients(
    transaction: Prisma.TransactionClient,
    items: RecipeIngredient[],
  ) {
    for (const item of items) {
      await transaction.recipeIngredient.update({
        where: {
          id: item.id.toString(),
        },
        data: {
          ingredientId: item.ingredientId.toString(),
          amount: item.amount,
          unit: mapMeasurementUnitToPrisma(item.unit),
          position: item.position,
          note: item.note,
          optional: item.optional,
        },
      })
    }
  }

  private async deleteRecipeIngredients(
    transaction: Prisma.TransactionClient,
    items: RecipeIngredient[],
  ) {
    if (items.length === 0) {
      return
    }

    await transaction.recipeIngredient.deleteMany({
      where: {
        id: {
          in: items.map((item) => item.id.toString()),
        },
      },
    })
  }

  private buildIngredientFiltersWhere(
    params: SearchRecipesParams,
  ): Prisma.RecipeWhereInput {
    const parts: Prisma.RecipeWhereInput[] = []

    if (params.ingredients && params.ingredients.length > 0) {
      if (params.ingredientMatch === IngredientMatchMode.ANY) {
        parts.push({
          ingredients: {
            some: {
              ingredientId: {
                in: params.ingredients,
              },
            },
          },
        })
      } else {
        parts.push(
          ...params.ingredients.map((ingredientId) => ({
            ingredients: {
              some: {
                ingredientId,
              },
            },
          })),
        )
      }
    }

    if (params.excludeIngredients && params.excludeIngredients.length > 0) {
      parts.push({
        ingredients: {
          none: {
            ingredientId: {
              in: params.excludeIngredients,
            },
            optional: false,
          },
        },
      })
    }

    if (parts.length === 0) {
      return {}
    }

    if (parts.length === 1) {
      return parts[0]
    }

    return { AND: parts }
  }

  private buildTagFiltersWhere(
    params: SearchRecipesParams,
  ): Prisma.RecipeWhereInput {
    if (!params.tags || params.tags.length === 0) {
      return {}
    }

    const tagMatch = params.tagMatch ?? TagMatchMode.ANY

    if (tagMatch === TagMatchMode.ANY) {
      return {
        tags: {
          some: {
            id: {
              in: params.tags,
            },
          },
        },
      }
    }

    return {
      AND: params.tags.map((tagId) => ({
        tags: {
          some: {
            id: tagId,
          },
        },
      })),
    }
  }

  private buildUtensilFiltersWhere(
    params: SearchRecipesParams,
  ): Prisma.RecipeWhereInput {
    if (!params.utensils || params.utensils.length === 0) {
      return {}
    }

    const utensilMatch = params.utensilMatch ?? UtensilMatchMode.ANY

    if (utensilMatch === UtensilMatchMode.ANY) {
      return {
        recipeUtensils: {
          some: {
            utensilId: {
              in: params.utensils,
            },
            optional: false,
          },
        },
      }
    }

    return {
      AND: params.utensils.map((utensilId) => ({
        recipeUtensils: {
          some: {
            utensilId,
            optional: false,
          },
        },
      })),
    }
  }

  private buildDifficultyLevelFiltersWhere(
    params: SearchRecipesParams,
  ): Prisma.RecipeWhereInput {
    if (!params.difficultyLevel || params.difficultyLevel.length === 0) {
      return {}
    }

    const levels = params.difficultyLevel
      .map((level) => mapDifficultyLevelToPrisma(level))
      .filter((level): level is NonNullable<typeof level> => level !== null)

    return {
      difficultyLevel: {
        in: levels,
      },
    }
  }

  private buildMaxTotalTimeFiltersWhere(
    params: SearchRecipesParams,
  ): Prisma.RecipeWhereInput {
    if (params.maxTotalTimeInMinutes === undefined) {
      return {}
    }

    const maxTotalTimeInMinutes = params.maxTotalTimeInMinutes

    if (params.includeUnspecifiedTime) {
      return {
        OR: [
          { totalTimeMinutes: { lte: maxTotalTimeInMinutes } },
          { totalTimeMinutes: null },
        ],
      }
    }

    return {
      totalTimeMinutes: { lte: maxTotalTimeInMinutes },
    }
  }

  private buildMinServingsFiltersWhere(
    params: SearchRecipesParams,
  ): Prisma.RecipeWhereInput {
    if (params.minServings === undefined) {
      return {}
    }

    return {
      servings: { gte: params.minServings },
    }
  }

  private async findManyWithMaxMissingIngredients(
    params: SearchRecipesParams,
    where: Prisma.RecipeWhereInput,
    maxMissingIngredients: number,
  ) {
    const recipes = await this.prisma.recipe.findMany({
      where,
      include: {
        author: true,
        tags: true,
        ingredients: {
          orderBy: {
            position: 'asc',
          },
          include: {
            ingredient: true,
          },
        },
      },
    })

    const ranked = recipes
      .map((recipe) => ({
        recipe,
        coverage: this.resolvePantryCoverage(
          recipe,
          params.pantryIngredients ?? [],
        ),
      }))
      .filter(({ coverage }) =>
        recipeMatchesMaxMissingIngredients(
          coverage.missingIngredients.length,
          maxMissingIngredients,
        ),
      )
      .sort((left, right) =>
        comparePantryMissingRank(
          {
            missingCount: left.coverage.missingIngredients.length,
            coveragePercent: left.coverage.coveragePercent,
            id: left.recipe.id,
          },
          {
            missingCount: right.coverage.missingIngredients.length,
            coveragePercent: right.coverage.coveragePercent,
            id: right.recipe.id,
          },
        ),
      )

    const skip = (params.page - 1) * params.perPage
    const pageItems = ranked.slice(skip, skip + params.perPage)

    const items = pageItems.map(({ recipe, coverage }) =>
      PrismaRecipeListMapper.toDomain(recipe, params.listReadModel, coverage),
    )

    return buildPaginatedResult(
      items,
      params.page,
      params.perPage,
      ranked.length,
    )
  }

  private resolvePantryCoverage(
    recipe: {
      ingredients: {
        ingredientId: string
        optional: boolean
        position: number
        ingredient: { name: string }
      }[]
    },
    pantryIngredientIds: string[],
  ) {
    return resolveRecipePantryCoverage(
      recipe.ingredients.map((line) => ({
        ingredientId: line.ingredientId,
        optional: line.optional,
        position: line.position,
        name: line.ingredient.name,
      })),
      pantryIngredientIds,
    )
  }

  private buildPantryFiltersWhere(
    params: SearchRecipesParams,
  ): Prisma.RecipeWhereInput {
    if (params.pantryIngredients === undefined) {
      return {}
    }

    if (params.pantryIngredients.length === 0) {
      return {
        ingredients: {
          none: {
            optional: false,
          },
        },
      }
    }

    return {
      ingredients: {
        none: {
          optional: false,
          ingredientId: {
            notIn: params.pantryIngredients,
          },
        },
      },
    }
  }

  private buildAuthorUserNameFiltersWhere(
    params: SearchRecipesParams,
  ): Prisma.RecipeWhereInput {
    if (
      params.scope !== RecipeSearchScope.GLOBAL ||
      params.authorUserName === undefined
    ) {
      return {}
    }

    return {
      author: {
        userName: {
          equals: params.authorUserName,
          mode: 'insensitive',
        },
      },
    }
  }

  private appendWhereFragment(
    fragments: Prisma.RecipeWhereInput[],
    fragment: Prisma.RecipeWhereInput,
  ) {
    if (Object.keys(fragment).length === 0) {
      return
    }

    fragments.push(fragment)
  }

  private buildOrderBy(
    sortBy: RecipeSearchSortBy | undefined,
  ): Prisma.RecipeOrderByWithRelationInput[] {
    const tieBreak: Prisma.RecipeOrderByWithRelationInput = { id: 'asc' }

    switch (sortBy) {
      case RecipeSearchSortBy.NAME_ASC:
        return [{ name: 'asc' }, tieBreak]
      case RecipeSearchSortBy.TOTAL_TIME_ASC:
        return [{ totalTimeMinutes: { sort: 'asc', nulls: 'last' } }, tieBreak]
      case RecipeSearchSortBy.CREATED_AT_DESC:
      default:
        return [{ createdAt: 'desc' }, tieBreak]
    }
  }
}
