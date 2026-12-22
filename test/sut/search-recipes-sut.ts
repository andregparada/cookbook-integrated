import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import { Chef, ChefProps } from '@/domain/enterprise/entities/chef'
import {
  Recipe,
  RecipeProps,
  RecipeStatus,
} from '@/domain/enterprise/entities/recipe'
import { RecipeIngredientList } from '@/domain/enterprise/entities/recipe-ingredient-list'
import { InMemoryChefsRepository } from 'test/repositories/in-memory-chefs-repository'
import { InMemoryIngredientsRepository } from 'test/repositories/in-memory-ingredients-repository'
import { InMemoryRecipeIngredientsRepository } from 'test/repositories/in-memory-recipe-ingredients-repository'
import { InMemoryRecipesRepository } from 'test/repositories/in-memory-recipes-repository'
import { InMemoryTagsRepository } from 'test/repositories/in-memory-tags-repository'
import { InMemoryUtensilsRepository } from 'test/repositories/in-memory-utensils-repository'
import { makeChef } from 'test/factories/make-chef'
import { makeIngredient } from 'test/factories/make-ingredient'
import { makeRecipe } from 'test/factories/make-recipe'
import { makeRecipeIngredient } from 'test/factories/make-recipe-ingredient'
import { makeTag } from 'test/factories/make-tag'
import { makeUtensil } from 'test/factories/make-utensil'
import { SearchIngredientTermsResolver } from '@/domain/application/services/search-ingredient-terms-resolver'
import { SearchTagTermsResolver } from '@/domain/application/services/search-tag-terms-resolver'
import { SearchUtensilTermsResolver } from '@/domain/application/services/search-utensil-terms-resolver'
import { SearchRecipesUseCase } from '@/domain/application/use-cases/search-recipes/search-recipes'

export type SearchRecipesSut = {
  inMemoryChefsRepository: InMemoryChefsRepository
  inMemoryTagsRepository: InMemoryTagsRepository
  inMemoryRecipeIngredientsRepository: InMemoryRecipeIngredientsRepository
  inMemoryIngredientsRepository: InMemoryIngredientsRepository
  inMemoryUtensilsRepository: InMemoryUtensilsRepository
  inMemoryRecipesRepository: InMemoryRecipesRepository
  sut: SearchRecipesUseCase
}

export function makeSearchRecipesSut(): SearchRecipesSut {
  const inMemoryChefsRepository = new InMemoryChefsRepository()
  const inMemoryTagsRepository = new InMemoryTagsRepository()
  const inMemoryRecipeIngredientsRepository =
    new InMemoryRecipeIngredientsRepository()
  const inMemoryIngredientsRepository = new InMemoryIngredientsRepository()
  const inMemoryUtensilsRepository = new InMemoryUtensilsRepository()
  const inMemoryRecipesRepository = new InMemoryRecipesRepository(
    inMemoryChefsRepository,
    inMemoryTagsRepository,
    inMemoryRecipeIngredientsRepository,
    inMemoryUtensilsRepository,
    inMemoryIngredientsRepository,
  )
  const searchIngredientTermsResolver = new SearchIngredientTermsResolver(
    inMemoryIngredientsRepository,
  )
  const searchTagTermsResolver = new SearchTagTermsResolver(
    inMemoryTagsRepository,
  )
  const searchUtensilTermsResolver = new SearchUtensilTermsResolver(
    inMemoryUtensilsRepository,
  )
  const sut = new SearchRecipesUseCase(
    inMemoryRecipesRepository,
    searchIngredientTermsResolver,
    searchTagTermsResolver,
    searchUtensilTermsResolver,
  )

  return {
    inMemoryChefsRepository,
    inMemoryTagsRepository,
    inMemoryRecipeIngredientsRepository,
    inMemoryIngredientsRepository,
    inMemoryUtensilsRepository,
    inMemoryRecipesRepository,
    sut,
  }
}

export function seedChef(
  {
    inMemoryChefsRepository,
  }: Pick<SearchRecipesSut, 'inMemoryChefsRepository'>,
  override: Partial<ChefProps> = {},
  id?: UniqueEntityID,
): Chef {
  const chef = makeChef(override, id)

  inMemoryChefsRepository.items.push(chef)

  return chef
}

export async function seedPublishedRecipe(
  ctx: SearchRecipesSut,
  recipeOverride: Partial<RecipeProps> = {},
  recipeId?: UniqueEntityID,
  chefOverride: Partial<ChefProps> = {},
): Promise<{ chef: Chef; recipe: Recipe }> {
  const chef = seedChef(ctx, chefOverride)

  const recipe = makeRecipe(
    {
      authorId: chef.id,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
      ...recipeOverride,
    },
    recipeId,
  )

  await ctx.inMemoryRecipesRepository.create(recipe)

  return { chef, recipe }
}

export type SeededIngredientLine = {
  ingredientId: UniqueEntityID
  optional?: boolean
}

export async function seedPublishedRecipeWithIngredientLines(
  ctx: SearchRecipesSut,
  lines: SeededIngredientLine[],
  recipeOverride: Partial<Omit<RecipeProps, 'ingredients'>> = {},
  recipeId?: UniqueEntityID,
  chefOverride: Partial<ChefProps> = {},
): Promise<{ chef: Chef; recipe: Recipe }> {
  const id = recipeId ?? new UniqueEntityID()

  return seedPublishedRecipe(
    ctx,
    {
      ...recipeOverride,
      ingredients: ingredientLines(id, lines),
    },
    id,
    chefOverride,
  )
}

function ingredientLines(
  recipeId: UniqueEntityID,
  lines: SeededIngredientLine[],
): RecipeIngredientList {
  return new RecipeIngredientList(
    lines.map((line, position) =>
      makeRecipeIngredient({
        recipeId,
        ingredientId: line.ingredientId,
        position,
        optional: line.optional ?? false,
      }),
    ),
  )
}

export async function seedIngredient(
  {
    inMemoryIngredientsRepository,
  }: Pick<SearchRecipesSut, 'inMemoryIngredientsRepository'>,
  name: string,
  id?: UniqueEntityID,
) {
  const ingredient = makeIngredient({ name }, id)

  await inMemoryIngredientsRepository.create(ingredient)

  return ingredient
}

export async function seedTag(
  { inMemoryTagsRepository }: Pick<SearchRecipesSut, 'inMemoryTagsRepository'>,
  name: string,
  id?: UniqueEntityID,
) {
  const tag = makeTag({ name }, id)

  await inMemoryTagsRepository.create(tag)

  return tag
}

export async function seedUtensil(
  {
    inMemoryUtensilsRepository,
  }: Pick<SearchRecipesSut, 'inMemoryUtensilsRepository'>,
  name: string,
  id?: UniqueEntityID,
) {
  const utensil = makeUtensil({ name }, id)

  await inMemoryUtensilsRepository.create(utensil)

  return utensil
}
