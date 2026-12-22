import { Either, left, right } from '@/core/either'
import { ResourceNotFoundError } from '@/core/errors/errors/resource-not-found-error'
import { ChefPublicProfile } from '@/domain/enterprise/entities/value-objects/chef-public-profile'
import { Injectable } from '@nestjs/common'
import { ChefsRepository } from '../repositories/chefs-repository'

export interface GetChefProfileUseCaseRequest {
  userName: string
}

type GetChefProfileUseCaseResponse = Either<
  ResourceNotFoundError,
  {
    chef: ChefPublicProfile
  }
>

@Injectable()
export class GetChefProfileUseCase {
  constructor(private chefsRepository: ChefsRepository) {}

  async execute({
    userName,
  }: GetChefProfileUseCaseRequest): Promise<GetChefProfileUseCaseResponse> {
    const chef = await this.chefsRepository.findByUserName(userName)

    if (!chef) {
      return left(new ResourceNotFoundError())
    }

    return right({
      chef: ChefPublicProfile.create({
        userName: chef.userName,
        firstName: chef.firstName,
        lastName: chef.lastName,
        bio: chef.bio,
        avatarId: chef.avatarId,
      }),
    })
  }
}
