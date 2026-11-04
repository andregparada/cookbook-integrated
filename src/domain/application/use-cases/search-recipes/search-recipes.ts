import { Either, left, right } from '@/core/either'
import { UnauthenticatedError } from '@/core/errors/errors/unauthenticated-error'
import {
  DEFAULT_PAGE,
  DEFAULT_PER_PAGE,
} from '@/core/repositories/pagination-params'
import {
  buildPaginatedResult,
  PaginatedResult,
} from '@/core/repositories/paginated-result'
import { Injectable } from '@nestjs/common'
import { RecipeListItem } from '@/domain/enterprise/entities/value-objects/recipe-list-item'
import {
  IngredientMatchMode,
  normalizeCatalogFilters,
  RecipeListReadModel,
  RecipeSearchScope,
  resolveRecipeListReadModel,
  SearchRecipesCatalogFilters,
  SearchRecipesInput,
} from './search-recipes-params'
import { RecipesRepository } from '../../repositories/recipes-repository'
import { SearchIngredientTermsResolver } from '../../services/search-ingredient-terms-resolver'

type SearchRecipesUseCaseResponse = Either<
  UnauthenticatedError,
  {
    listReadModel: RecipeListReadModel
    result: PaginatedResult<RecipeListItem>
  }
>

@Injectable()
export class SearchRecipesUseCase {
  constructor(
    private recipesRepository: RecipesRepository,
    private searchIngredientTermsResolver: SearchIngredientTermsResolver,
  ) {}

  async execute(
    request: SearchRecipesInput,
  ): Promise<SearchRecipesUseCaseResponse> {
    const scope = request.scope ?? RecipeSearchScope.GLOBAL
    const page = request.page ?? DEFAULT_PAGE
    const perPage = request.perPage ?? DEFAULT_PER_PAGE
    const catalogFilters = normalizeCatalogFilters(request)
    const listReadModel = resolveRecipeListReadModel(scope, catalogFilters)
    const resolvedCatalogFilters =
      await this.resolveIngredientFilters(catalogFilters)

    if (resolvedCatalogFilters.shouldShortCircuit) {
      return right({
        listReadModel,
        result: buildPaginatedResult([], page, perPage, 0),
      })
    }

    if (scope === RecipeSearchScope.MINE) {
      if (!request.actorId) {
        return left(new UnauthenticatedError())
      }

      const result = await this.recipesRepository.findMany({
        scope: RecipeSearchScope.MINE,
        actorId: request.actorId,
        page,
        perPage,
        listReadModel,
        ...resolvedCatalogFilters.filters,
      })

      return right({ listReadModel, result })
    }

    const result = await this.recipesRepository.findMany({
      scope: RecipeSearchScope.GLOBAL,
      page,
      perPage,
      listReadModel,
      ...resolvedCatalogFilters.filters,
    })

    return right({ listReadModel, result })
  }

  private async resolveIngredientFilters(
    catalogFilters: SearchRecipesCatalogFilters,
  ): Promise<
    | { shouldShortCircuit: true }
    | { shouldShortCircuit: false; filters: SearchRecipesCatalogFilters }
  > {
    let filters: SearchRecipesCatalogFilters = { ...catalogFilters }
    let resolvedIncludeIds: string[] | undefined

    if (catalogFilters.ingredients) {
      const ingredientMatch =
        catalogFilters.ingredientMatch ?? IngredientMatchMode.ALL

      const { resolvedIds, hasUnresolved } =
        await this.searchIngredientTermsResolver.resolve(
          catalogFilters.ingredients,
        )

      if (hasUnresolved && ingredientMatch === IngredientMatchMode.ALL) {
        return { shouldShortCircuit: true }
      }

      if (resolvedIds.length === 0) {
        return { shouldShortCircuit: true }
      }

      resolvedIncludeIds = resolvedIds
      filters = {
        ...filters,
        ingredients: resolvedIds,
        ingredientMatch,
      }
    }

    let resolvedExcludeIds: string[] | undefined

    if (catalogFilters.excludeIngredients) {
      const { resolvedIds } = await this.searchIngredientTermsResolver.resolve(
        catalogFilters.excludeIngredients,
      )

      if (resolvedIds.length === 0) {
        filters = { ...filters }
        delete filters.excludeIngredients
      } else {
        resolvedExcludeIds = resolvedIds
        filters = {
          ...filters,
          excludeIngredients: resolvedIds,
        }
      }
    }

    if (resolvedIncludeIds && resolvedExcludeIds) {
      const excludeSet = new Set(resolvedExcludeIds)

      if (resolvedIncludeIds.some((id) => excludeSet.has(id))) {
        return { shouldShortCircuit: true }
      }
    }

    return {
      shouldShortCircuit: false,
      filters,
    }
  }
}
