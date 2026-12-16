import { Injectable } from '@nestjs/common'
import { UtensilsRepository } from '../repositories/utensils-repository'
import { NormalizedName } from '@/domain/enterprise/entities/value-objects/normalized-name'
import { isUuid } from '@/domain/utils/is-uuid'

export type SearchUtensilTermsResolution = {
  resolvedIds: string[]
  hasUnresolved: boolean
}

@Injectable()
export class SearchUtensilTermsResolver {
  constructor(private utensilsRepository: UtensilsRepository) {}

  async resolve(terms: string[]): Promise<SearchUtensilTermsResolution> {
    const seenKeys = new Set<string>()
    const uniqueTerms: string[] = []

    for (const term of terms) {
      const key = isUuid(term)
        ? term.toLowerCase()
        : NormalizedName.createFromText(term).value

      if (seenKeys.has(key)) {
        continue
      }

      seenKeys.add(key)
      uniqueTerms.push(term)
    }

    const resolvedIds: string[] = []
    const resolvedIdSet = new Set<string>()
    let hasUnresolved = false

    for (const term of uniqueTerms) {
      const utensil = isUuid(term)
        ? await this.utensilsRepository.findById(term)
        : await this.utensilsRepository.findByNormalizedName(
            NormalizedName.createFromText(term),
          )

      if (!utensil) {
        hasUnresolved = true
        continue
      }

      const utensilId = utensil.id.toString()

      if (resolvedIdSet.has(utensilId)) {
        continue
      }

      resolvedIdSet.add(utensilId)
      resolvedIds.push(utensilId)
    }

    return {
      resolvedIds,
      hasUnresolved,
    }
  }
}
