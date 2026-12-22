export type RecipePantryCoverageLine = {
  ingredientId: string
  optional: boolean
  position: number
  name: string
}

export type RecipePantryMissingIngredient = {
  id: string
  name: string
}

export type RecipePantryCoverage = {
  coveragePercent: number
  missingIngredients: RecipePantryMissingIngredient[]
}

type RequiredPantryIngredient = {
  ingredientId: string
  name: string
  position: number
}

export function resolveRecipePantryCoverage(
  lines: RecipePantryCoverageLine[],
  pantryIngredientIds: string[],
): RecipePantryCoverage {
  const requiredIngredients = collectRequiredIngredients(lines)
  const pantryIngredientIdSet = new Set(pantryIngredientIds)
  const missingIngredients = requiredIngredients
    .filter((ingredient) => !pantryIngredientIdSet.has(ingredient.ingredientId))
    .map((ingredient) => ({
      id: ingredient.ingredientId,
      name: ingredient.name,
    }))

  return {
    coveragePercent: resolveCoveragePercent(
      requiredIngredients.length - missingIngredients.length,
      requiredIngredients.length,
    ),
    missingIngredients,
  }
}

function collectRequiredIngredients(
  lines: RecipePantryCoverageLine[],
): RequiredPantryIngredient[] {
  const requiredByIngredientId = new Map<string, RequiredPantryIngredient>()

  for (const line of lines) {
    if (line.optional) {
      continue
    }

    const existing = requiredByIngredientId.get(line.ingredientId)

    if (!existing || line.position < existing.position) {
      requiredByIngredientId.set(line.ingredientId, {
        ingredientId: line.ingredientId,
        name: line.name,
        position: line.position,
      })
    }
  }

  return [...requiredByIngredientId.values()].sort(
    (left, right) => left.position - right.position,
  )
}

function resolveCoveragePercent(
  presentRequiredCount: number,
  requiredCount: number,
): number {
  if (requiredCount === 0 || presentRequiredCount === requiredCount) {
    return 100
  }

  if (presentRequiredCount === 0) {
    return 0
  }

  return Math.round((presentRequiredCount / requiredCount) * 100)
}
