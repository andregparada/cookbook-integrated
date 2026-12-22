import { ValueObject } from '@/core/entities/value-objects'

export interface ChefPublicProfileProps {
  userName: string
  firstName: string
  lastName: string
  bio: string | null
  avatarId: string | null
}

export class ChefPublicProfile extends ValueObject<ChefPublicProfileProps> {
  get userName() {
    return this.props.userName
  }

  get firstName() {
    return this.props.firstName
  }

  get lastName() {
    return this.props.lastName
  }

  get bio() {
    return this.props.bio
  }

  get avatarId() {
    return this.props.avatarId
  }

  static create(props: ChefPublicProfileProps) {
    return new ChefPublicProfile(props)
  }
}
