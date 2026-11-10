import { Injectable } from '@nestjs/common'
import { TagsRepository } from '../repositories/tags-repository'
import { NormalizedName } from '@/domain/enterprise/entities/value-objects/normalized-name'
import { isUuid } from '@/domain/utils/is-uuid'

export type SearchTagTermsResolution = {
  resolvedIds: string[]
  hasUnresolved: boolean
}

@Injectable()
export class SearchTagTermsResolver {
  constructor(private tagsRepository: TagsRepository) {}

  async resolve(terms: string[]): Promise<SearchTagTermsResolution> {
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
      const tag = isUuid(term)
        ? await this.tagsRepository.findById(term)
        : await this.tagsRepository.findByNormalizedName(
            NormalizedName.createFromText(term),
          )

      if (!tag) {
        hasUnresolved = true
        continue
      }

      const tagId = tag.id.toString()

      if (resolvedIdSet.has(tagId)) {
        continue
      }

      resolvedIdSet.add(tagId)
      resolvedIds.push(tagId)
    }

    return {
      resolvedIds,
      hasUnresolved,
    }
  }
}
