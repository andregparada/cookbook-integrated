import { UtensilsRepository } from '@/domain/application/repositories/utensils-repository'
import { Utensil } from '@/domain/enterprise/entities/utensil'
import { NormalizedName } from '@/domain/enterprise/entities/value-objects/normalized-name'

export class InMemoryUtensilsRepository implements UtensilsRepository {
  public items: Utensil[] = []

  async findById(id: string) {
    const utensil = this.items.find((item) => item.id.toString() === id)

    if (!utensil) {
      return null
    }

    return utensil
  }

  async findByNormalizedName(normalizedName: NormalizedName) {
    const utensil = this.items.find(
      (item) => item.normalizedName.value === normalizedName.value,
    )

    if (!utensil) {
      return null
    }

    return utensil
  }

  async create(utensil: Utensil) {
    this.items.push(utensil)
  }
}
