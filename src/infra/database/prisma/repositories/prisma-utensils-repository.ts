import { UtensilsRepository } from '@/domain/application/repositories/utensils-repository'
import { Injectable } from '@nestjs/common'
import { NormalizedName } from '@/domain/enterprise/entities/value-objects/normalized-name'
import { PrismaService } from '../prisma.service'
import { Utensil } from '@/domain/enterprise/entities/utensil'
import { PrismaUtensilMapper } from '../mappers/prisma-utensil-mapper'

@Injectable()
export class PrismaUtensilsRepository implements UtensilsRepository {
  constructor(private prisma: PrismaService) {}

  async findById(id: string) {
    const utensil = await this.prisma.utensil.findUnique({
      where: {
        id,
      },
    })

    if (!utensil) {
      return null
    }

    return PrismaUtensilMapper.toDomain(utensil)
  }

  async findByNormalizedName(normalizedName: NormalizedName) {
    const utensil = await this.prisma.utensil.findUnique({
      where: {
        normalizedName: normalizedName.value,
      },
    })

    if (!utensil) {
      return null
    }

    return PrismaUtensilMapper.toDomain(utensil)
  }

  async create(utensil: Utensil) {
    const data = PrismaUtensilMapper.toPrisma(utensil)

    await this.prisma.utensil.create({
      data,
    })
  }
}
