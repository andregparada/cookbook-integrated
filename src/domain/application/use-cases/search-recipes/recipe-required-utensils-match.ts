import { UtensilMatchMode } from './search-recipes-params'

export function recipeMatchesRequiredUtensils(
  recipeUtensilIds: string[],
  requiredIds: string[],
  mode: UtensilMatchMode,
): boolean {
  if (requiredIds.length === 0) {
    return true
  }

  const recipeUtensilIdSet = new Set(recipeUtensilIds)

  if (mode === UtensilMatchMode.ANY) {
    return requiredIds.some((id) => recipeUtensilIdSet.has(id))
  }

  return requiredIds.every((id) => recipeUtensilIdSet.has(id))
}
