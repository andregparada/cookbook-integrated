import { GetChefProfileUseCase } from '@/domain/application/use-cases/get-chef-profile'
import { Public } from '@/infra/auth/public'
import { mapDomainErrorToHttpException } from '@/infra/http/errors/map-domain-error-to-http-exception'
import { Controller, Get, Param } from '@nestjs/common'
import { ChefPublicProfilePresenter } from '../presenters/chef-public-profile-presenter'

@Controller('/chefs/:userName')
export class GetChefProfileController {
  constructor(private getChefProfile: GetChefProfileUseCase) {}

  @Public()
  @Get()
  async handle(@Param('userName') userName: string) {
    const result = await this.getChefProfile.execute({
      userName,
    })

    if (result.isLeft()) {
      throw mapDomainErrorToHttpException(result.value)
    }

    return { chef: ChefPublicProfilePresenter.toHTTP(result.value.chef) }
  }
}
