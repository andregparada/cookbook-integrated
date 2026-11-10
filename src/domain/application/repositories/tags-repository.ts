import { Tag } from '@/domain/enterprise/entities/tag'
import { NormalizedName } from '@/domain/enterprise/entities/value-objects/normalized-name'

export abstract class TagsRepository {
  abstract findById(id: string): Promise<Tag | null>

  abstract findByNormalizedName(
    normalizedName: NormalizedName,
  ): Promise<Tag | null>

  abstract create(tag: Tag): Promise<void>
}
