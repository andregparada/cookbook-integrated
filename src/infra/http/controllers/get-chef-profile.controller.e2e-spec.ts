import { AppModule } from '@/infra/app.module'
import { DatabaseModule } from '@/infra/database/database.module'
import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { ChefFactory } from 'test/factories/make-chef'

// Smoke HTTP only (public profile fields). Domain rules: get-chef-profile.spec.ts.
describe('Get chef profile (E2E)', () => {
  let app: INestApplication
  let chefFactory: ChefFactory

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, DatabaseModule],
      providers: [ChefFactory],
    }).compile()

    app = moduleRef.createNestApplication()

    chefFactory = moduleRef.get(ChefFactory)

    await app.init()
  })

  test('[GET] /chefs/:userName without JWT', async () => {
    const chef = await chefFactory.makePrismaChef({
      userName: 'public_chef',
      firstName: 'Ada',
      lastName: 'Lovelace',
      bio: 'Baker of analytical engines',
      avatarId: null,
    })

    const response = await request(app.getHttpServer()).get(
      `/chefs/${chef.userName}`,
    )

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      chef: {
        userName: 'public_chef',
        firstName: 'Ada',
        lastName: 'Lovelace',
        bio: 'Baker of analytical engines',
        avatarId: null,
      },
    })
  })
})
