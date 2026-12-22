import { ChefPublicProfile } from '@/domain/enterprise/entities/value-objects/chef-public-profile'

export class ChefPublicProfilePresenter {
  static toHTTP(chef: ChefPublicProfile) {
    return {
      userName: chef.userName,
      firstName: chef.firstName,
      lastName: chef.lastName,
      bio: chef.bio,
      avatarId: chef.avatarId,
    }
  }
}
