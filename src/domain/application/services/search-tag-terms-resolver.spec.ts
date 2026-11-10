import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import { InMemoryTagsRepository } from 'test/repositories/in-memory-tags-repository'
import { makeTag } from 'test/factories/make-tag'
import { SearchTagTermsResolver } from './search-tag-terms-resolver'

let inMemoryTagsRepository: InMemoryTagsRepository
let sut: SearchTagTermsResolver

describe('SearchTagTermsResolver', () => {
  beforeEach(() => {
    inMemoryTagsRepository = new InMemoryTagsRepository()
    sut = new SearchTagTermsResolver(inMemoryTagsRepository)
  })

  it('should resolve tag by normalized name', async () => {
    const breakfast = makeTag({ name: 'Café da Manhã' }, new UniqueEntityID())

    await inMemoryTagsRepository.create(breakfast)

    const result = await sut.resolve(['cafe da manha'])

    expect(result).toEqual({
      resolvedIds: [breakfast.id.toString()],
      hasUnresolved: false,
    })
  })

  it('should resolve tag by id', async () => {
    const dinner = makeTag({ name: 'Jantar' }, new UniqueEntityID())

    await inMemoryTagsRepository.create(dinner)

    const result = await sut.resolve([dinner.id.toString()])

    expect(result).toEqual({
      resolvedIds: [dinner.id.toString()],
      hasUnresolved: false,
    })
  })

  it('should deduplicate repeated terms by normalized name', async () => {
    const lunch = makeTag({ name: 'Almoço' }, new UniqueEntityID())

    await inMemoryTagsRepository.create(lunch)

    const result = await sut.resolve(['Almoço', 'almoco', 'ALMOCO'])

    expect(result).toEqual({
      resolvedIds: [lunch.id.toString()],
      hasUnresolved: false,
    })
  })

  it('should deduplicate repeated terms by id', async () => {
    const lunch = makeTag({ name: 'Almoço' }, new UniqueEntityID())

    await inMemoryTagsRepository.create(lunch)

    const result = await sut.resolve([lunch.id.toString(), lunch.id.toString()])

    expect(result).toEqual({
      resolvedIds: [lunch.id.toString()],
      hasUnresolved: false,
    })
  })

  it('should mark unknown names as unresolved', async () => {
    const result = await sut.resolve(['unknown-tag'])

    expect(result).toEqual({
      resolvedIds: [],
      hasUnresolved: true,
    })
  })

  it('should mark unknown ids as unresolved', async () => {
    const unknownId = '00000000-0000-4000-8000-000000000001'

    const result = await sut.resolve([unknownId])

    expect(result).toEqual({
      resolvedIds: [],
      hasUnresolved: true,
    })
  })

  it('should resolve mixed known and unknown terms', async () => {
    const lunch = makeTag({ name: 'Almoço' }, new UniqueEntityID())

    await inMemoryTagsRepository.create(lunch)

    const result = await sut.resolve(['almoco', 'unknown'])

    expect(result).toEqual({
      resolvedIds: [lunch.id.toString()],
      hasUnresolved: true,
    })
  })
})
