import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import { Utensil } from '@/domain/enterprise/entities/utensil'
import { CatalogDisplayName } from '@/domain/enterprise/entities/value-objects/catalog-display-name'
import { NormalizedName } from '@/domain/enterprise/entities/value-objects/normalized-name'
import { Prisma, Utensil as PrismaUtensil } from '@prisma/client'

export class PrismaUtensilMapper {
  static toDomain(raw: PrismaUtensil): Utensil {
    return Utensil.create(
      {
        name: CatalogDisplayName.reconstitute(raw.name),
        normalizedName: NormalizedName.create(raw.normalizedName),
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      },
      new UniqueEntityID(raw.id),
    )
  }

  static toPrisma(utensil: Utensil): Prisma.UtensilUncheckedCreateInput {
    return {
      id: utensil.id.toString(),
      name: utensil.name,
      normalizedName: utensil.normalizedName.value,
      createdAt: utensil.createdAt,
      updatedAt: utensil.updatedAt,
    }
  }
}
