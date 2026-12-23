import {
  Recipe as PrismaRecipe,
  User as PrismaUser,
  Tag as PrismaTag,
  Utensil as PrismaUtensil,
  RecipeUtensil as PrismaRecipeUtensil,
  RecipeIngredient as PrismaRecipeIngredients,
  Ingredient as PrismaIngredient,
} from '@prisma/client'
import {
  mapDifficultyLevelToDomain,
  mapMeasurementUnitToDomain,
  mapRecipeStatusToDomain,
} from './enum-mappers'
import { RecipeDetails } from '@/domain/enterprise/entities/value-objects/recipe-details'
import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import { Slug } from '@/domain/enterprise/entities/value-objects/slug'
import { PrismaTagMapper } from './prisma-tag-mapper'

type PrismaRecipeDetails = PrismaRecipe & {
  author: PrismaUser
  tags: PrismaTag[]
  recipeUtensils: (PrismaRecipeUtensil & { utensil: PrismaUtensil })[]
  ingredients: (PrismaRecipeIngredients & { ingredient: PrismaIngredient })[]
}

export class PrismaRecipeDetailsMapper {
  static toDomain(raw: PrismaRecipeDetails): RecipeDetails {
    return RecipeDetails.create({
      authorId: new UniqueEntityID(raw.authorId),
      author: raw.author.userName,
      recipeId: new UniqueEntityID(raw.id),
      name: raw.name,
      slug: Slug.create(raw.slug),
      description: raw.description,
      instructions: raw.instructions,
      prepTimeInMinutes: raw.prepTime,
      cookTimeInMinutes: raw.cookTime,
      servings: raw.servings,
      difficultyLevel: mapDifficultyLevelToDomain(raw.difficultyLevel),
      status: mapRecipeStatusToDomain(raw.status),
      publishedAt: raw.publishedAt,
      tags: raw.tags.map(PrismaTagMapper.toDomain),
      utensils: raw.recipeUtensils.map((link) => ({
        id: new UniqueEntityID(link.utensil.id),
        name: link.utensil.name,
        optional: link.optional,
      })),
      recipeIngredients: raw.ingredients.map((line) => ({
        id: new UniqueEntityID(line.id),
        ingredientId: new UniqueEntityID(line.ingredientId),
        name: line.ingredient.name,
        amount: line.amount,
        unit: mapMeasurementUnitToDomain(line.unit),
        position: line.position,
        note: line.note,
        optional: line.optional,
      })),
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    })
  }
}
