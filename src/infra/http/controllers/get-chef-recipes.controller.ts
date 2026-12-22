import z from 'zod'
import { GetChefRecipesUseCase } from '@/domain/application/use-cases/get-chef-recipes'
import { Public } from '@/infra/auth/public'
import { mapDomainErrorToHttpException } from '@/infra/http/errors/map-domain-error-to-http-exception'
import {
  DEFAULT_PAGE,
  DEFAULT_PER_PAGE,
  MAX_PER_PAGE,
} from '@/core/repositories/pagination-params'
import { RecipeCatalogCard } from '@/domain/enterprise/entities/value-objects/recipe-catalog-card'
import { Controller, Get, Param, Query } from '@nestjs/common'
import { ZodValidationPipe } from '../pipes/zod-validation-pipe'
import { RecipeCatalogCardPresenter } from '../presenters/recipe-catalog-card-presenter'

const getChefRecipesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(DEFAULT_PAGE),
  perPage: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_PER_PAGE)
    .optional()
    .default(DEFAULT_PER_PAGE),
})

const queryValidationPipe = new ZodValidationPipe(getChefRecipesQuerySchema)

type GetChefRecipesQuerySchema = z.infer<typeof getChefRecipesQuerySchema>

@Controller('/chefs/:userName/recipes')
export class GetChefRecipesController {
  constructor(private getChefRecipes: GetChefRecipesUseCase) {}

  @Public()
  @Get()
  async handle(
    @Param('userName') userName: string,
    @Query(queryValidationPipe)
    { page, perPage }: GetChefRecipesQuerySchema,
  ) {
    const result = await this.getChefRecipes.execute({
      userName,
      page,
      perPage,
    })

    if (result.isLeft()) {
      throw mapDomainErrorToHttpException(result.value)
    }

    const { result: paginatedResult } = result.value

    return {
      items: paginatedResult.items.map((item) =>
        RecipeCatalogCardPresenter.toHTTP(item as RecipeCatalogCard),
      ),
      meta: paginatedResult.meta,
    }
  }
}
