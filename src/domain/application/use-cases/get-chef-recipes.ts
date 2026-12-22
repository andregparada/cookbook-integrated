import { Either, left, right } from '@/core/either'
import { ResourceNotFoundError } from '@/core/errors/errors/resource-not-found-error'
import {
  DEFAULT_PAGE,
  DEFAULT_PER_PAGE,
} from '@/core/repositories/pagination-params'
import { PaginatedResult } from '@/core/repositories/paginated-result'
import { RecipeListItem } from '@/domain/enterprise/entities/value-objects/recipe-list-item'
import { Injectable } from '@nestjs/common'
import { ChefsRepository } from '../repositories/chefs-repository'
import { RecipesRepository } from '../repositories/recipes-repository'
import {
  RecipeListReadModel,
  RecipeSearchScope,
} from './search-recipes/search-recipes-params'

export interface GetChefRecipesUseCaseRequest {
  userName: string
  page?: number
  perPage?: number
}

type GetChefRecipesUseCaseResponse = Either<
  ResourceNotFoundError,
  {
    result: PaginatedResult<RecipeListItem>
  }
>

@Injectable()
export class GetChefRecipesUseCase {
  constructor(
    private chefsRepository: ChefsRepository,
    private recipesRepository: RecipesRepository,
  ) {}

  async execute({
    userName,
    page: requestedPage,
    perPage: requestedPerPage,
  }: GetChefRecipesUseCaseRequest): Promise<GetChefRecipesUseCaseResponse> {
    const chef = await this.chefsRepository.findByUserName(userName)

    if (!chef) {
      return left(new ResourceNotFoundError())
    }

    const page = requestedPage ?? DEFAULT_PAGE
    const perPage = requestedPerPage ?? DEFAULT_PER_PAGE

    const result = await this.recipesRepository.findMany({
      scope: RecipeSearchScope.GLOBAL,
      authorUserName: chef.userName,
      listReadModel: RecipeListReadModel.CATALOG_CARD,
      page,
      perPage,
    })

    return right({ result })
  }
}
