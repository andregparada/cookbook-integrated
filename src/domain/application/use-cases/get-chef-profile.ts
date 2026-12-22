import { Either, left, right } from '@/core/either'
import { ResourceNotFoundError } from '@/core/errors/errors/resource-not-found-error'
import { Injectable } from '@nestjs/common'
import { ChefsRepository } from '../repositories/chefs-repository'

export interface GetChefProfileUseCaseRequest {
  userName: string
}

export interface ChefPublicProfile {
  userName: string
  firstName: string
  lastName: string
  bio: string | null
  avatarId: string | null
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
      chef: {
        userName: chef.userName,
        firstName: chef.firstName,
        lastName: chef.lastName,
        bio: chef.bio,
        avatarId: chef.avatarId,
      },
    })
  }
}
