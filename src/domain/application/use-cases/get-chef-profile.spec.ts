import { ResourceNotFoundError } from '@/core/errors/errors/resource-not-found-error'
import { ChefPublicProfile } from '@/domain/enterprise/entities/value-objects/chef-public-profile'
import {
  makeChef,
  makeGetChefProfileUseCaseRequest,
} from 'test/factories/make-chef'
import { InMemoryChefsRepository } from 'test/repositories/in-memory-chefs-repository'
import { GetChefProfileUseCase } from './get-chef-profile'

let inMemoryChefsRepository: InMemoryChefsRepository
let sut: GetChefProfileUseCase

describe('Get Chef Profile', () => {
  beforeEach(() => {
    inMemoryChefsRepository = new InMemoryChefsRepository()
    sut = new GetChefProfileUseCase(inMemoryChefsRepository)
  })

  it('should return only public profile fields', async () => {
    const chef = makeChef({
      userName: 'Ada_Lovelace',
      firstName: 'Ada',
      lastName: 'Lovelace',
      bio: 'Baker of analytical engines',
      avatarId: 'avatar-1',
      email: 'ada@example.com',
      hashedPassword: 'secret-hash',
    })

    inMemoryChefsRepository.items.push(chef)

    const result = await sut.execute(
      makeGetChefProfileUseCaseRequest({
        userName: 'Ada_Lovelace',
      }),
    )

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.chef).toBeInstanceOf(ChefPublicProfile)
      expect(result.value.chef.userName).toBe('Ada_Lovelace')
      expect(result.value.chef.firstName).toBe('Ada')
      expect(result.value.chef.lastName).toBe('Lovelace')
      expect(result.value.chef.bio).toBe('Baker of analytical engines')
      expect(result.value.chef.avatarId).toBe('avatar-1')
    }
  })

  it('should return null bio and avatarId when they are absent', async () => {
    const chef = makeChef({
      userName: 'plain_chef',
      bio: null,
      avatarId: null,
    })

    inMemoryChefsRepository.items.push(chef)

    const result = await sut.execute(
      makeGetChefProfileUseCaseRequest({
        userName: 'plain_chef',
      }),
    )

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.chef.bio).toBeNull()
      expect(result.value.chef.avatarId).toBeNull()
    }
  })

  it('should find the same chef when the userName case differs', async () => {
    const chef = makeChef({
      userName: 'John_Doe',
      firstName: 'John',
      lastName: 'Doe',
    })

    inMemoryChefsRepository.items.push(chef)

    const result = await sut.execute(
      makeGetChefProfileUseCaseRequest({
        userName: 'john_doe',
      }),
    )

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.chef.userName).toBe('John_Doe')
      expect(result.value.chef.firstName).toBe('John')
    }
  })

  it('should return ResourceNotFoundError when the chef does not exist', async () => {
    const result = await sut.execute(
      makeGetChefProfileUseCaseRequest({
        userName: 'missing_chef',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('should return ResourceNotFoundError when the userName is too short', async () => {
    const result = await sut.execute(
      makeGetChefProfileUseCaseRequest({
        userName: 'ab',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('should return ResourceNotFoundError when the userName has an invalid character', async () => {
    const result = await sut.execute(
      makeGetChefProfileUseCaseRequest({
        userName: 'john doe',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('should return ResourceNotFoundError when the userName is reserved', async () => {
    const result = await sut.execute(
      makeGetChefProfileUseCaseRequest({
        userName: 'admin',
      }),
    )

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
