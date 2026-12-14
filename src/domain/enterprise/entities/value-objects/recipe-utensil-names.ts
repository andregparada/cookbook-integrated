import { Either, left, right } from '@/core/either'
import { InvalidRecipeUtensilsError } from '@/domain/enterprise/errors/invalid-recipe-utensils-error'
import { CatalogDisplayName } from './catalog-display-name'
import { NormalizedName } from './normalized-name'

export type RecipeUtensilName = {
  name: CatalogDisplayName
  normalizedName: NormalizedName
}

export class RecipeUtensilNames {
  static readonly MAX_UTENSILS = 10
  static readonly MAX_NAME_LENGTH = CatalogDisplayName.MAX_LENGTH_UTENSIL

  public readonly items: RecipeUtensilName[]

  private constructor(items: RecipeUtensilName[]) {
    this.items = items
  }

  static create(
    values: string[],
  ): Either<InvalidRecipeUtensilsError, RecipeUtensilNames> {
    const issues: string[] = []
    const seenNormalizedNames = new Set<string>()
    const items: RecipeUtensilName[] = []

    for (const [index, rawValue] of values.entries()) {
      const nameResult = CatalogDisplayName.createFromText(rawValue, {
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

      if (seenNormalizedNames.has(normalizedName.value)) {
        continue
      }

      seenNormalizedNames.add(normalizedName.value)
      items.push({ name, normalizedName })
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
