import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import { Utensil, UtensilProps } from '@/domain/enterprise/entities/utensil'
import { CatalogDisplayName } from '@/domain/enterprise/entities/value-objects/catalog-display-name'
import { PrismaUtensilMapper } from '@/infra/database/prisma/mappers/prisma-utensil-mapper'
import { PrismaService } from '@/infra/database/prisma/prisma.service'
import { faker } from '@faker-js/faker'
import { Injectable } from '@nestjs/common'
import { makeCatalogDisplayNameForUtensil } from './make-catalog-display-name'

type MakeUtensilOverride = Partial<Omit<UtensilProps, 'name'>> & {
  name?: string | CatalogDisplayName
}

export function makeUtensil(
  override: MakeUtensilOverride = {},
  id?: UniqueEntityID,
) {
  const { name: nameOverride, ...rest } = override

  const utensil = Utensil.create(
    {
      name: nameOverride
        ? makeCatalogDisplayNameForUtensil(nameOverride)
        : makeCatalogDisplayNameForUtensil(faker.lorem.word()),
      ...rest,
    },
    id,
  )

  return utensil
}

@Injectable()
export class UtensilFactory {
  constructor(private prisma: PrismaService) {}

  async makePrismaUtensil(data: MakeUtensilOverride = {}, id?: UniqueEntityID) {
    const utensil = makeUtensil(data, id)

    const existingUtensil = await this.prisma.utensil.findUnique({
      where: { normalizedName: utensil.normalizedName.value },
    })

    if (existingUtensil) {
      return PrismaUtensilMapper.toDomain(existingUtensil)
    }

    await this.prisma.utensil.create({
      data: PrismaUtensilMapper.toPrisma(utensil),
    })

    return utensil
  }
}
