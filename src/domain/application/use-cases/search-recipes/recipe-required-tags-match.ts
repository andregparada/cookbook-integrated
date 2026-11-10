import { TagMatchMode } from './search-recipes-params'

export function recipeMatchesRequiredTags(
  recipeTagIds: string[],
  requiredIds: string[],
  mode: TagMatchMode,
): boolean {
  if (requiredIds.length === 0) {
    return true
  }

  const recipeTagIdSet = new Set(recipeTagIds)

  if (mode === TagMatchMode.ANY) {
    return requiredIds.some((id) => recipeTagIdSet.has(id))
  }

  return requiredIds.every((id) => recipeTagIdSet.has(id))
}
