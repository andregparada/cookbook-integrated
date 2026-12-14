import { Utensil } from '@/domain/enterprise/entities/utensil'
import { NormalizedName } from '@/domain/enterprise/entities/value-objects/normalized-name'

export abstract class UtensilsRepository {
  abstract findByNormalizedName(
    normalizedName: NormalizedName,
  ): Promise<Utensil | null>

  abstract create(utensil: Utensil): Promise<void>
}
