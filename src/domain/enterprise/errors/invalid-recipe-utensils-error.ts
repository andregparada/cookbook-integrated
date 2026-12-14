import { UseCaseError } from '@/core/errors/use-case-error'

export class InvalidRecipeUtensilsError extends Error implements UseCaseError {
  constructor(issues: string[]) {
    super(`Invalid recipe utensils. Issues: ${issues.join(', ')}.`)
  }
}
