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
  TagMatchMode,
  UtensilMatchMode,
  normalizeCatalogFilters,
  RecipeListReadModel,
  RecipeSearchScope,
  resolveRecipeListReadModel,
  SearchRecipesCatalogFilters,
  SearchRecipesInput,
} from './search-recipes-params'
import { RecipesRepository } from '../../repositories/recipes-repository'
import { SearchIngredientTermsResolver } from '../../services/search-ingredient-terms-resolver'
import { SearchTagTermsResolver } from '../../services/search-tag-terms-resolver'
import { SearchUtensilTermsResolver } from '../../services/search-utensil-terms-resolver'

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
    private searchTagTermsResolver: SearchTagTermsResolver,
    private searchUtensilTermsResolver: SearchUtensilTermsResolver,
  ) {}

  async execute(
    request: SearchRecipesInput,
  ): Promise<SearchRecipesUseCaseResponse> {
    const scope = request.scope ?? RecipeSearchScope.GLOBAL
    const page = request.page ?? DEFAULT_PAGE
    const perPage = request.perPage ?? DEFAULT_PER_PAGE
    const catalogFilters = omitMaxMissingIngredientsWithoutPantry(
      normalizeCatalogFilters(request),
    )
    const resolvedCatalogFilters =
      await this.resolveCatalogFilters(catalogFilters)

    if (resolvedCatalogFilters.shouldShortCircuit) {
      const filtersForSearch = omitAuthorUserNameInMineScope(
        scope,
        catalogFilters,
      )
      const listReadModel = resolveRecipeListReadModel(scope, filtersForSearch)

      return right({
        listReadModel,
        result: buildPaginatedResult([], page, perPage, 0),
      })
    }

    const filtersForSearch = omitAuthorUserNameInMineScope(
      scope,
      resolvedCatalogFilters.filters,
    )
    const listReadModel = resolveRecipeListReadModel(scope, filtersForSearch)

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
        ...filtersForSearch,
      })

      return right({ listReadModel, result })
    }

    const result = await this.recipesRepository.findMany({
      scope: RecipeSearchScope.GLOBAL,
      page,
      perPage,
      listReadModel,
      ...filtersForSearch,
    })

    return right({ listReadModel, result })
  }

  private async resolveCatalogFilters(
    catalogFilters: SearchRecipesCatalogFilters,
  ): Promise<
    | { shouldShortCircuit: true }
    | { shouldShortCircuit: false; filters: SearchRecipesCatalogFilters }
  > {
    const ingredientResolution =
      await this.resolveIngredientFilters(catalogFilters)

    if (ingredientResolution.shouldShortCircuit) {
      return { shouldShortCircuit: true }
    }

    const tagResolution = await this.resolveTagFilters(
      ingredientResolution.filters,
    )

    if (tagResolution.shouldShortCircuit) {
      return { shouldShortCircuit: true }
    }

    const utensilResolution = await this.resolveUtensilFilters(
      tagResolution.filters,
    )

    if (utensilResolution.shouldShortCircuit) {
      return { shouldShortCircuit: true }
    }

    return this.resolvePantryFilters(utensilResolution.filters)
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

  private async resolveTagFilters(
    catalogFilters: SearchRecipesCatalogFilters,
  ): Promise<
    | { shouldShortCircuit: true }
    | { shouldShortCircuit: false; filters: SearchRecipesCatalogFilters }
  > {
    if (!catalogFilters.tags) {
      return {
        shouldShortCircuit: false,
        filters: catalogFilters,
      }
    }

    const tagMatch = catalogFilters.tagMatch ?? TagMatchMode.ANY

    const { resolvedIds, hasUnresolved } =
      await this.searchTagTermsResolver.resolve(catalogFilters.tags)

    if (tagMatch === TagMatchMode.ALL) {
      if (hasUnresolved || resolvedIds.length === 0) {
        return { shouldShortCircuit: true }
      }
    } else if (resolvedIds.length === 0) {
      const filters = { ...catalogFilters }
      delete filters.tags
      delete filters.tagMatch

      return {
        shouldShortCircuit: false,
        filters,
      }
    }

    return {
      shouldShortCircuit: false,
      filters: {
        ...catalogFilters,
        tags: resolvedIds,
        tagMatch,
      },
    }
  }

  private async resolveUtensilFilters(
    catalogFilters: SearchRecipesCatalogFilters,
  ): Promise<
    | { shouldShortCircuit: true }
    | { shouldShortCircuit: false; filters: SearchRecipesCatalogFilters }
  > {
    if (!catalogFilters.utensils) {
      return {
        shouldShortCircuit: false,
        filters: catalogFilters,
      }
    }

    const utensilMatch = catalogFilters.utensilMatch ?? UtensilMatchMode.ANY

    const { resolvedIds, hasUnresolved } =
      await this.searchUtensilTermsResolver.resolve(catalogFilters.utensils)

    if (utensilMatch === UtensilMatchMode.ALL) {
      if (hasUnresolved || resolvedIds.length === 0) {
        return { shouldShortCircuit: true }
      }
    } else if (resolvedIds.length === 0) {
      const filters = { ...catalogFilters }
      delete filters.utensils
      delete filters.utensilMatch

      return {
        shouldShortCircuit: false,
        filters,
      }
    }

    return {
      shouldShortCircuit: false,
      filters: {
        ...catalogFilters,
        utensils: resolvedIds,
        utensilMatch,
      },
    }
  }

  private async resolvePantryFilters(
    catalogFilters: SearchRecipesCatalogFilters,
  ): Promise<{
    shouldShortCircuit: false
    filters: SearchRecipesCatalogFilters
  }> {
    if (catalogFilters.pantryIngredients === undefined) {
      return {
        shouldShortCircuit: false,
        filters: catalogFilters,
      }
    }

    const { resolvedIds } = await this.searchIngredientTermsResolver.resolve(
      catalogFilters.pantryIngredients,
    )

    return {
      shouldShortCircuit: false,
      filters: {
        ...catalogFilters,
        pantryIngredients: resolvedIds,
      },
    }
  }
}

function omitMaxMissingIngredientsWithoutPantry(
  filters: SearchRecipesCatalogFilters,
): SearchRecipesCatalogFilters {
  if (
    filters.pantryIngredients !== undefined ||
    filters.maxMissingIngredients === undefined
  ) {
    return filters
  }

  const withoutMaxMissingIngredients = { ...filters }
  delete withoutMaxMissingIngredients.maxMissingIngredients

  return withoutMaxMissingIngredients
}

function omitAuthorUserNameInMineScope(
  scope: RecipeSearchScope,
  filters: SearchRecipesCatalogFilters,
): SearchRecipesCatalogFilters {
  if (
    scope !== RecipeSearchScope.MINE ||
    filters.authorUserName === undefined
  ) {
    return filters
  }

  const withoutAuthorUserName = { ...filters }
  delete withoutAuthorUserName.authorUserName

  return withoutAuthorUserName
}
