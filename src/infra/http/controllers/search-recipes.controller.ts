import z from 'zod'
import { ZodValidationPipe } from '../pipes/zod-validation-pipe'
import { SumListQueryParamSpellingsPipe } from '../pipes/sum-list-query-param-spellings.pipe'
import { Controller, Get, Query, Req } from '@nestjs/common'
import { mapDomainErrorToHttpException } from '@/infra/http/errors/map-domain-error-to-http-exception'
import { SearchRecipesUseCase } from '@/domain/application/use-cases/search-recipes/search-recipes'
import { Public } from '@/infra/auth/public'
import { RecipeListItemPresenter } from '../presenters/recipe-list-item-presenter'
import type { Request } from 'express'
import type { UserPayload } from '@/infra/auth/jwt.strategy'
import { RecipeSearchScope } from '@/domain/application/repositories/recipes-repository'
import {
  DEFAULT_PAGE,
  DEFAULT_PER_PAGE,
  MAX_PER_PAGE,
} from '@/core/repositories/pagination-params'
import {
  IngredientMatchMode,
  RecipeSearchSortBy,
  TagMatchMode,
  UtensilMatchMode,
} from '@/domain/application/use-cases/search-recipes/search-recipes-params'
import { DifficultyLevel } from '@/domain/enterprise/entities/recipe'
import { RecipeTagNames } from '@/domain/enterprise/entities/value-objects/recipe-tag-names'
import { RecipeUtensilNames } from '@/domain/enterprise/entities/value-objects/recipe-utensil-names'

const stringOrStringArraySchema = z.union([z.string(), z.array(z.string())])

const searchRecipesQuerySchema = z.object({
  scope: z
    .enum([RecipeSearchScope.GLOBAL, RecipeSearchScope.MINE])
    .optional()
    .default(RecipeSearchScope.GLOBAL),
  query: z.string().max(100).optional(),
  ingredients: stringOrStringArraySchema.optional().transform((value) => {
    if (value === undefined) {
      return undefined
    }

    return Array.isArray(value) ? value : [value]
  }),
  pantryIngredients: stringOrStringArraySchema.optional().transform((value) => {
    if (value === undefined) {
      return undefined
    }

    return Array.isArray(value) ? value : [value]
  }),
  excludeIngredients: stringOrStringArraySchema
    .optional()
    .transform((value) => {
      if (value === undefined) {
        return undefined
      }

      return Array.isArray(value) ? value : [value]
    }),
  ingredientMatch: z
    .enum([IngredientMatchMode.ALL, IngredientMatchMode.ANY])
    .optional(),
  tags: stringOrStringArraySchema
    .transform((value) => {
      return Array.isArray(value) ? value : [value]
    })
    .pipe(z.array(z.string()).max(RecipeTagNames.MAX_TAGS))
    .optional(),
  tagMatch: z.enum([TagMatchMode.ALL, TagMatchMode.ANY]).optional(),
  utensils: stringOrStringArraySchema
    .transform((value) => {
      return Array.isArray(value) ? value : [value]
    })
    .pipe(z.array(z.string()).max(RecipeUtensilNames.MAX_UTENSILS))
    .optional(),
  utensilMatch: z.enum([UtensilMatchMode.ALL, UtensilMatchMode.ANY]).optional(),
  difficultyLevel: stringOrStringArraySchema
    .transform((value) => {
      return Array.isArray(value) ? value : [value]
    })
    .pipe(z.array(z.enum(DifficultyLevel)))
    .optional(),
  maxTotalTimeInMinutes: z.coerce.number().int().min(0).optional(),
  includeUnspecifiedTime: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => {
      if (value === undefined) {
        return undefined
      }

      return value === 'true'
    }),
  minServings: z.coerce.number().int().min(1).optional(),
  maxMissingIngredients: z.coerce.number().int().min(1).optional(),
  sortBy: z
    .enum([
      RecipeSearchSortBy.CREATED_AT_DESC,
      RecipeSearchSortBy.TOTAL_TIME_ASC,
      RecipeSearchSortBy.NAME_ASC,
    ])
    .optional(),
  authorUserName: z.string().optional(),
  page: z.coerce.number().int().min(1).optional().default(DEFAULT_PAGE),
  perPage: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_PER_PAGE)
    .optional()
    .default(DEFAULT_PER_PAGE),
})

const queryValidationPipe = new ZodValidationPipe(searchRecipesQuerySchema)

const listQueryParamSpellingsPipe = new SumListQueryParamSpellingsPipe([
  'ingredients',
  'excludeIngredients',
  'pantryIngredients',
  'tags',
  'utensils',
  'difficultyLevel',
])

type SearchRecipesQuerySchema = z.infer<typeof searchRecipesQuerySchema>

@Controller('/recipes')
export class SearchRecipesController {
  constructor(private searchRecipes: SearchRecipesUseCase) {}

  @Public()
  @Get()
  async handle(
    @Query(listQueryParamSpellingsPipe, queryValidationPipe)
    {
      scope,
      query: textQuery,
      ingredients,
      pantryIngredients,
      excludeIngredients,
      ingredientMatch,
      tags,
      tagMatch,
      utensils,
      utensilMatch,
      difficultyLevel,
      maxTotalTimeInMinutes,
      includeUnspecifiedTime,
      minServings,
      maxMissingIngredients,
      sortBy,
      authorUserName,
      page,
      perPage,
    }: SearchRecipesQuerySchema,
    @Req() request: Request,
  ) {
    const user = request.user as UserPayload | undefined

    const result = await this.searchRecipes.execute({
      scope,
      query: textQuery,
      ingredients,
      pantryIngredients,
      excludeIngredients,
      ingredientMatch,
      tags,
      tagMatch,
      utensils,
      utensilMatch,
      difficultyLevel,
      maxTotalTimeInMinutes,
      includeUnspecifiedTime,
      minServings,
      maxMissingIngredients,
      sortBy,
      authorUserName,
      page,
      perPage,
      actorId: user?.sub,
    })

    if (result.isLeft()) {
      throw mapDomainErrorToHttpException(result.value)
    }

    const { listReadModel, result: paginatedResult } = result.value

    return {
      items: paginatedResult.items.map((item) =>
        RecipeListItemPresenter.toHTTP(item, listReadModel),
      ),
      meta: paginatedResult.meta,
    }
  }
}
