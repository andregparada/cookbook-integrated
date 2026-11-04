export function recipeMatchesExcludedIngredients(
  recipeIngredientIds: string[],
  excludedIds: string[],
): boolean {
  if (excludedIds.length === 0) {
    return true
  }

  const recipeIngredientIdSet = new Set(recipeIngredientIds)

  return !excludedIds.some((id) => recipeIngredientIdSet.has(id))
}
