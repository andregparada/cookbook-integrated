import { Either, left, right } from '@/core/either'
import { InvalidRecipeUtensilsError } from '@/domain/enterprise/errors/invalid-recipe-utensils-error'
import { CatalogDisplayName } from './catalog-display-name'
import { NormalizedName } from './normalized-name'

export type RecipeUtensilPayload =
  | string
  | {
      name: string
      optional?: boolean
    }

export type RecipeUtensilNameInput = {
  name: string
  optional: boolean
}

export type RecipeUtensilName = {
  name: CatalogDisplayName
  normalizedName: NormalizedName
  optional: boolean
}

export function toRecipeUtensilNameInputs(
  payloads: RecipeUtensilPayload[],
): RecipeUtensilNameInput[] {
  return payloads.map((payload) => {
    if (typeof payload === 'string') {
      return { name: payload, optional: false }
    }

    return {
      name: payload.name,
      optional: payload.optional ?? false,
    }
  })
}

export class RecipeUtensilNames {
  static readonly MAX_UTENSILS = 10
  static readonly MAX_NAME_LENGTH = CatalogDisplayName.MAX_LENGTH_UTENSIL

  public readonly items: RecipeUtensilName[]

  private constructor(items: RecipeUtensilName[]) {
    this.items = items
  }

  static create(
    values: RecipeUtensilNameInput[],
  ): Either<InvalidRecipeUtensilsError, RecipeUtensilNames> {
    const issues: string[] = []
    const indexByNormalizedName = new Map<string, number>()
    const items: RecipeUtensilName[] = []

    for (const [index, rawValue] of values.entries()) {
      const nameResult = CatalogDisplayName.createFromText(rawValue.name, {
        maxLength: CatalogDisplayName.MAX_LENGTH_UTENSIL,
      })

      if (nameResult.isLeft()) {
        for (const issue of nameResult.value.issues) {
          issues.push(`utensils[${index}]: ${issue}`)
        }
        continue
      }

      const name = nameResult.value
      const normalizedName = NormalizedName.createFromText(
        name.normalizationSource,
      )
      const existingIndex = indexByNormalizedName.get(normalizedName.value)

      if (existingIndex !== undefined) {
        if (!rawValue.optional) {
          items[existingIndex] = {
            ...items[existingIndex],
            optional: false,
          }
        }
        continue
      }

      indexByNormalizedName.set(normalizedName.value, items.length)
      items.push({
        name,
        normalizedName,
        optional: rawValue.optional,
      })
    }

    if (items.length > RecipeUtensilNames.MAX_UTENSILS) {
      issues.push(
        `must contain at most ${RecipeUtensilNames.MAX_UTENSILS} utensils`,
      )
    }

    if (issues.length > 0) {
      return left(new InvalidRecipeUtensilsError(issues))
    }

    return right(new RecipeUtensilNames(items))
  }
}
