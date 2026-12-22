import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import { makeRecipe } from 'test/factories/make-recipe'
import { makeChef } from 'test/factories/make-chef'
import { SearchRecipesUseCase } from './search-recipes'
import { RecipeStatus } from '@/domain/enterprise/entities/recipe'
import { RecipeSearchScope } from '../../repositories/recipes-repository'
import { RecipeSearchSortBy } from './search-recipes-params'
import {
  makeSearchRecipesSut,
  SearchRecipesSut,
} from 'test/sut/search-recipes-sut'

let ctx: SearchRecipesSut
let sut: SearchRecipesUseCase
let inMemoryChefsRepository: SearchRecipesSut['inMemoryChefsRepository']
let inMemoryRecipesRepository: SearchRecipesSut['inMemoryRecipesRepository']

beforeEach(() => {
  ctx = makeSearchRecipesSut()
  ;({ sut, inMemoryChefsRepository, inMemoryRecipesRepository } = ctx)
})

describe('Search Recipes — sort', () => {
  it('should order by createdAt desc with id asc tie-break when sortBy is omitted', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const olderId = new UniqueEntityID('00000000-0000-0000-0000-000000000001')
    const newerId = new UniqueEntityID('00000000-0000-0000-0000-000000000002')

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'Older',
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
          createdAt: new Date('2020-01-01'),
        },
        olderId,
      ),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'Newer',
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
          createdAt: new Date('2021-01-01'),
        },
        newerId,
      ),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items.map((item) => item.name)).toEqual([
        'Newer',
        'Older',
      ])
    }
  })

  it('should match omitted sortBy when sortBy is createdAtDesc', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Older',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        createdAt: new Date('2020-01-01'),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Newer',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
        createdAt: new Date('2021-01-01'),
      }),
    )

    const withoutSort = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
    })

    const withCreatedAtDesc = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.CREATED_AT_DESC,
    })

    expect(withoutSort.isRight()).toBe(true)
    expect(withCreatedAtDesc.isRight()).toBe(true)

    if (withoutSort.isRight() && withCreatedAtDesc.isRight()) {
      const namesWithout = withoutSort.value.result.items.map(
        (item) => item.name,
      )
      const namesWith = withCreatedAtDesc.value.result.items.map(
        (item) => item.name,
      )

      expect(namesWith).toEqual(namesWithout)
    }
  })

  it('should order by name asc with id asc tie-break when sortBy is nameAsc', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const zebraId = new UniqueEntityID('00000000-0000-0000-0000-000000000002')
    const alphaId = new UniqueEntityID('00000000-0000-0000-0000-000000000001')

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'Zebra',
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
          createdAt: new Date('2021-01-01'),
        },
        zebraId,
      ),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'Alpha',
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
          createdAt: new Date('2020-01-01'),
        },
        alphaId,
      ),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.NAME_ASC,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items.map((item) => item.name)).toEqual([
        'Alpha',
        'Zebra',
      ])
    }
  })

  it('should break name ties by id asc when sortBy is nameAsc', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const firstId = new UniqueEntityID('00000000-0000-0000-0000-000000000001')
    const secondId = new UniqueEntityID('00000000-0000-0000-0000-000000000002')

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'Same Name',
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
        },
        secondId,
      ),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'Same Name',
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
        },
        firstId,
      ),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.NAME_ASC,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(
        result.value.result.items.map((item) => item.recipeId.toString()),
      ).toEqual([firstId.toString(), secondId.toString()])
    }
  })

  it('should order by total time asc with null totals last when sortBy is totalTimeAsc', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const nullTimesId = new UniqueEntityID(
      '00000000-0000-0000-0000-000000000003',
    )
    const longerId = new UniqueEntityID('00000000-0000-0000-0000-000000000002')
    const shorterId = new UniqueEntityID('00000000-0000-0000-0000-000000000001')

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'No Time',
          prepTimeInMinutes: null,
          cookTimeInMinutes: null,
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
        },
        nullTimesId,
      ),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'Long',
          prepTimeInMinutes: 20,
          cookTimeInMinutes: 20,
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
        },
        longerId,
      ),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'Short',
          prepTimeInMinutes: 5,
          cookTimeInMinutes: 5,
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
        },
        shorterId,
      ),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.TOTAL_TIME_ASC,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items.map((item) => item.name)).toEqual([
        'Short',
        'Long',
        'No Time',
      ])
    }
  })

  it('should use a single informed time in total time asc ordering', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Prep Only',
        prepTimeInMinutes: 15,
        cookTimeInMinutes: null,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Full',
        prepTimeInMinutes: 5,
        cookTimeInMinutes: 5,
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.TOTAL_TIME_ASC,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items.map((item) => item.name)).toEqual([
        'Full',
        'Prep Only',
      ])
    }
  })

  it('should break total time ties by id asc when sortBy is totalTimeAsc', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const firstId = new UniqueEntityID('00000000-0000-0000-0000-000000000001')
    const secondId = new UniqueEntityID('00000000-0000-0000-0000-000000000002')

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'B',
          prepTimeInMinutes: 10,
          cookTimeInMinutes: 0,
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
        },
        secondId,
      ),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe(
        {
          authorId: author.id,
          name: 'A',
          prepTimeInMinutes: 5,
          cookTimeInMinutes: 5,
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
        },
        firstId,
      ),
    )

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.TOTAL_TIME_ASC,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(
        result.value.result.items.map((item) => item.recipeId.toString()),
      ).toEqual([firstId.toString(), secondId.toString()])
    }
  })

  it('should paginate sorted results without repeating or omitting items on page two', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    const ids = [
      new UniqueEntityID('00000000-0000-0000-0000-000000000001'),
      new UniqueEntityID('00000000-0000-0000-0000-000000000002'),
      new UniqueEntityID('00000000-0000-0000-0000-000000000003'),
    ]

    const names = ['Alpha', 'Beta', 'Gamma']

    for (let index = 0; index < names.length; index++) {
      await inMemoryRecipesRepository.create(
        makeRecipe(
          {
            authorId: author.id,
            name: names[index],
            status: RecipeStatus.PUBLISHED,
            publishedAt: new Date(),
          },
          ids[index],
        ),
      )
    }

    const pageOne = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.NAME_ASC,
      page: 1,
      perPage: 2,
    })

    const pageTwo = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.NAME_ASC,
      page: 2,
      perPage: 2,
    })

    expect(pageOne.isRight()).toBe(true)
    expect(pageTwo.isRight()).toBe(true)

    if (pageOne.isRight() && pageTwo.isRight()) {
      const pageOneIds = pageOne.value.result.items.map((item) =>
        item.recipeId.toString(),
      )
      const pageTwoIds = pageTwo.value.result.items.map((item) =>
        item.recipeId.toString(),
      )

      expect(pageOne.value.result.meta.totalItems).toBe(3)
      expect(pageOneIds).toEqual([ids[0].toString(), ids[1].toString()])
      expect(pageTwoIds).toEqual([ids[2].toString()])
      expect(pageOneIds.some((id) => pageTwoIds.includes(id))).toBe(false)
    }
  })

  it('should not change totalItems when sortBy is informed alone', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    for (const name of ['One', 'Two']) {
      await inMemoryRecipesRepository.create(
        makeRecipe({
          authorId: author.id,
          name,
          status: RecipeStatus.PUBLISHED,
          publishedAt: new Date(),
        }),
      )
    }

    const withoutSort = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
    })

    const withSort = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.NAME_ASC,
    })

    expect(withoutSort.isRight()).toBe(true)
    expect(withSort.isRight()).toBe(true)

    if (withoutSort.isRight() && withSort.isRight()) {
      expect(withSort.value.result.meta.totalItems).toBe(
        withoutSort.value.result.meta.totalItems,
      )
    }
  })

  it('should not change totalItems when sortBy is combined with query filter', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Sort Query Match',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Other',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    const withoutSort = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      query: 'Sort Query',
    })

    const withSort = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      query: 'Sort Query',
      sortBy: RecipeSearchSortBy.NAME_ASC,
    })

    expect(withoutSort.isRight()).toBe(true)
    expect(withSort.isRight()).toBe(true)

    if (withoutSort.isRight() && withSort.isRight()) {
      expect(withSort.value.result.meta.totalItems).toBe(1)
      expect(withSort.value.result.meta.totalItems).toBe(
        withoutSort.value.result.meta.totalItems,
      )
    }
  })

  it('should keep published recipes when sortBy is informed while hiding draft and soft-deleted in global scope', async () => {
    const author = makeChef({ userName: 'author' })

    inMemoryChefsRepository.items.push(author)

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Published Sorted',
        status: RecipeStatus.PUBLISHED,
        publishedAt: new Date(),
      }),
    )

    await inMemoryRecipesRepository.create(
      makeRecipe({
        authorId: author.id,
        name: 'Draft Sorted',
      }),
    )

    const deleted = makeRecipe({
      authorId: author.id,
      name: 'Deleted Sorted',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(deleted)

    deleted.softDelete()
    await inMemoryRecipesRepository.save(deleted)

    const result = await sut.execute({
      scope: RecipeSearchScope.GLOBAL,
      sortBy: RecipeSearchSortBy.NAME_ASC,
    })

    expect(result.isRight()).toBe(true)

    if (result.isRight()) {
      expect(result.value.result.items).toHaveLength(1)
      expect(result.value.result.items[0].name).toBe('Published Sorted')
    }
  })
})
