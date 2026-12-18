import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import { InMemoryUtensilsRepository } from 'test/repositories/in-memory-utensils-repository'
import { makeUtensil } from 'test/factories/make-utensil'
import { SearchUtensilTermsResolver } from './search-utensil-terms-resolver'

let inMemoryUtensilsRepository: InMemoryUtensilsRepository
let sut: SearchUtensilTermsResolver

describe('SearchUtensilTermsResolver', () => {
  beforeEach(() => {
    inMemoryUtensilsRepository = new InMemoryUtensilsRepository()
    sut = new SearchUtensilTermsResolver(inMemoryUtensilsRepository)
  })

  it('should resolve a utensil by normalized name', async () => {
    const pressureCooker = makeUtensil(
      { name: 'Pressure cooker' },
      new UniqueEntityID(),
    )

    await inMemoryUtensilsRepository.create(pressureCooker)

    const result = await sut.resolve(['pressure cooker'])

    expect(result).toEqual({
      resolvedIds: [pressureCooker.id.toString()],
      hasUnresolved: false,
    })
  })

  it('should resolve a utensil by id', async () => {
    const skillet = makeUtensil({ name: 'Skillet' }, new UniqueEntityID())

    await inMemoryUtensilsRepository.create(skillet)

    const result = await sut.resolve([skillet.id.toString()])

    expect(result).toEqual({
      resolvedIds: [skillet.id.toString()],
      hasUnresolved: false,
    })
  })

  it('should deduplicate repeated terms by normalized name', async () => {
    const pressureCooker = makeUtensil(
      { name: 'Pressure cooker' },
      new UniqueEntityID(),
    )

    await inMemoryUtensilsRepository.create(pressureCooker)

    const result = await sut.resolve([
      'Pressure cooker',
      'pressure cooker',
      'PRESSURE COOKER',
    ])

    expect(result).toEqual({
      resolvedIds: [pressureCooker.id.toString()],
      hasUnresolved: false,
    })
  })

  it('should deduplicate repeated terms by id', async () => {
    const pressureCooker = makeUtensil(
      { name: 'Pressure cooker' },
      new UniqueEntityID(),
    )

    await inMemoryUtensilsRepository.create(pressureCooker)

    const result = await sut.resolve([
      pressureCooker.id.toString(),
      pressureCooker.id.toString(),
    ])

    expect(result).toEqual({
      resolvedIds: [pressureCooker.id.toString()],
      hasUnresolved: false,
    })
  })

  it('should deduplicate the same utensil informed by id and by name', async () => {
    const pressureCooker = makeUtensil(
      { name: 'Pressure cooker' },
      new UniqueEntityID(),
    )

    await inMemoryUtensilsRepository.create(pressureCooker)

    const result = await sut.resolve([
      pressureCooker.id.toString(),
      'pressure cooker',
    ])

    expect(result).toEqual({
      resolvedIds: [pressureCooker.id.toString()],
      hasUnresolved: false,
    })
  })

  it('should mark an unknown name as unresolved without creating a utensil', async () => {
    const createSpy = vi.spyOn(inMemoryUtensilsRepository, 'create')

    const result = await sut.resolve(['unknown-utensil'])

    expect(result).toEqual({
      resolvedIds: [],
      hasUnresolved: true,
    })
    expect(createSpy).not.toHaveBeenCalled()
    expect(inMemoryUtensilsRepository.items).toHaveLength(0)
  })

  it('should mark an unknown id as unresolved without creating a utensil', async () => {
    const createSpy = vi.spyOn(inMemoryUtensilsRepository, 'create')
    const unknownId = '00000000-0000-4000-8000-000000000001'

    const result = await sut.resolve([unknownId])

    expect(result).toEqual({
      resolvedIds: [],
      hasUnresolved: true,
    })
    expect(createSpy).not.toHaveBeenCalled()
  })

  it('should treat empty, blank, and overlong names as unresolved without creating a utensil', async () => {
    const createSpy = vi.spyOn(inMemoryUtensilsRepository, 'create')

    const result = await sut.resolve(['', '   ', 'a'.repeat(51)])

    expect(result).toEqual({
      resolvedIds: [],
      hasUnresolved: true,
    })
    expect(createSpy).not.toHaveBeenCalled()
  })

  it('should resolve mixed known and unknown terms', async () => {
    const pressureCooker = makeUtensil(
      { name: 'Pressure cooker' },
      new UniqueEntityID(),
    )

    await inMemoryUtensilsRepository.create(pressureCooker)

    const result = await sut.resolve(['pressure cooker', 'unknown'])

    expect(result).toEqual({
      resolvedIds: [pressureCooker.id.toString()],
      hasUnresolved: true,
    })
  })
})
