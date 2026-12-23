import { InMemoryRecipeIngredientsRepository } from 'test/repositories/in-memory-recipe-ingredients-repository'
import { InMemoryTagsRepository } from 'test/repositories/in-memory-tags-repository'
import { InMemoryUtensilsRepository } from 'test/repositories/in-memory-utensils-repository'
import { InMemoryIngredientsRepository } from 'test/repositories/in-memory-ingredients-repository'
import { InMemoryRecipesRepository } from 'test/repositories/in-memory-recipes-repository'
import { makeRecipe } from 'test/factories/make-recipe'
import { makeIngredient } from 'test/factories/make-ingredient'
import { makeRecipeIngredient } from 'test/factories/make-recipe-ingredient'
import { RecipeIngredientList } from '@/domain/enterprise/entities/recipe-ingredient-list'
import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import { InMemoryChefsRepository } from 'test/repositories/in-memory-chefs-repository'
import { makeChef } from 'test/factories/make-chef'
import { GetRecipeByIdUseCase } from './get-recipe-by-id'
import { ResourceNotFoundError } from '@/core/errors/errors/resource-not-found-error'
import { RecipeStatus } from '@/domain/enterprise/entities/recipe'

let inMemoryChefsRepository: InMemoryChefsRepository
let inMemoryTagsRepository: InMemoryTagsRepository
let inMemoryIngredientsRepository: InMemoryIngredientsRepository
let inMemoryRecipeIngredientsRepository: InMemoryRecipeIngredientsRepository
let inMemoryRecipesRepository: InMemoryRecipesRepository
let sut: GetRecipeByIdUseCase

describe('Get Recipe By Id', () => {
  beforeEach(() => {
    inMemoryChefsRepository = new InMemoryChefsRepository()
    inMemoryTagsRepository = new InMemoryTagsRepository()
    inMemoryIngredientsRepository = new InMemoryIngredientsRepository()
    inMemoryRecipeIngredientsRepository =
      new InMemoryRecipeIngredientsRepository()
    inMemoryRecipesRepository = new InMemoryRecipesRepository(
      inMemoryChefsRepository,
      inMemoryTagsRepository,
      inMemoryRecipeIngredientsRepository,
      new InMemoryUtensilsRepository(),
      inMemoryIngredientsRepository,
    )
    sut = new GetRecipeByIdUseCase(inMemoryRecipesRepository)
  })

  it('should be able to get a published recipe by id without actorId', async () => {
    const chef = makeChef({ userName: 'John_Doe' })

    inMemoryChefsRepository.items.push(chef)

    const newRecipe = makeRecipe({
      authorId: chef.id,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute({
      id: newRecipe.id.toString(),
    })

    expect(result.isRight()).toBe(true)
    expect(result.value).toMatchObject({
      recipe: expect.objectContaining({
        name: newRecipe.name,
        author: 'John_Doe',
        slug: newRecipe.slug,
      }),
    })
  })

  it('should return ResourceNotFoundError when recipe does not exist', async () => {
    const result = await sut.execute({
      id: 'non-existent-recipe-id',
    })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('should return ResourceNotFoundError when draft is requested by non-author', async () => {
    const chef = makeChef({ userName: 'John_Doe' })

    inMemoryChefsRepository.items.push(chef)

    const newRecipe = makeRecipe({
      authorId: chef.id,
    })

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute({
      id: newRecipe.id.toString(),
      actorId: 'another-user-id',
    })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('should be able to get a draft recipe by its author', async () => {
    const chef = makeChef({ userName: 'John_Doe' })

    inMemoryChefsRepository.items.push(chef)

    const newRecipe = makeRecipe({
      authorId: chef.id,
    })

    await inMemoryRecipesRepository.create(newRecipe)

    const result = await sut.execute({
      id: newRecipe.id.toString(),
      actorId: chef.id.toString(),
    })

    expect(result.isRight()).toBe(true)
  })

  it('should return ResourceNotFoundError when soft-deleted recipe is requested by author', async () => {
    const chef = makeChef({ userName: 'John_Doe' })

    inMemoryChefsRepository.items.push(chef)

    const newRecipe = makeRecipe({
      authorId: chef.id,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(newRecipe)

    newRecipe.softDelete()
    await inMemoryRecipesRepository.save(newRecipe)

    const result = await sut.execute({
      id: newRecipe.id.toString(),
      actorId: chef.id.toString(),
    })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('should return ResourceNotFoundError when soft-deleted recipe is requested without actorId', async () => {
    const chef = makeChef({ userName: 'John_Doe' })

    inMemoryChefsRepository.items.push(chef)

    const newRecipe = makeRecipe({
      authorId: chef.id,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await inMemoryRecipesRepository.create(newRecipe)

    newRecipe.softDelete()
    await inMemoryRecipesRepository.save(newRecipe)

    const result = await sut.execute({
      id: newRecipe.id.toString(),
    })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('should include the catalog display name on each recipe ingredient line', async () => {
    const chef = makeChef({ userName: 'John_Doe' })

    inMemoryChefsRepository.items.push(chef)

    const tomato = makeIngredient({ name: 'Tomato' })
    const onion = makeIngredient({ name: 'Onion' })

    inMemoryIngredientsRepository.items.push(tomato, onion)

    const tomatoLine = makeRecipeIngredient({
      ingredientId: tomato.id,
      position: 0,
    })
    const onionLine = makeRecipeIngredient({
      ingredientId: onion.id,
      position: 1,
    })

    const recipe = makeRecipe({
      authorId: chef.id,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
      ingredients: new RecipeIngredientList([tomatoLine, onionLine]),
    })

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute({
      id: recipe.id.toString(),
    })

    expect(result.isRight()).toBe(true)
    expect(result.value).toMatchObject({
      recipe: expect.objectContaining({
        recipeIngredients: [
          expect.objectContaining({
            id: tomatoLine.id,
            ingredientId: tomato.id,
            name: tomato.name,
          }),
          expect.objectContaining({
            id: onionLine.id,
            ingredientId: onion.id,
            name: onion.name,
          }),
        ],
      }),
    })
  })

  it('should use the same catalog name on two lines of the same ingredient', async () => {
    const chef = makeChef({ userName: 'John_Doe' })

    inMemoryChefsRepository.items.push(chef)

    const tomato = makeIngredient({ name: 'Tomato' })

    inMemoryIngredientsRepository.items.push(tomato)

    const firstLine = makeRecipeIngredient(
      {
        ingredientId: tomato.id,
        position: 0,
      },
      new UniqueEntityID('line-1'),
    )
    const secondLine = makeRecipeIngredient(
      {
        ingredientId: tomato.id,
        position: 1,
      },
      new UniqueEntityID('line-2'),
    )

    const recipe = makeRecipe({
      authorId: chef.id,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
      ingredients: new RecipeIngredientList([firstLine, secondLine]),
    })

    await inMemoryRecipesRepository.create(recipe)

    const result = await sut.execute({
      id: recipe.id.toString(),
    })

    expect(result.isRight()).toBe(true)
    expect(result.value).toMatchObject({
      recipe: expect.objectContaining({
        recipeIngredients: [
          expect.objectContaining({
            id: firstLine.id,
            ingredientId: tomato.id,
            name: tomato.name,
            position: 0,
          }),
          expect.objectContaining({
            id: secondLine.id,
            ingredientId: tomato.id,
            name: tomato.name,
            position: 1,
          }),
        ],
      }),
    })
  })
})
