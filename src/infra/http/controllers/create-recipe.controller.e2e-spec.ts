import { AppModule } from '@/infra/app.module'
import { DatabaseModule } from '@/infra/database/database.module'
import { PrismaService } from '@/infra/database/prisma/prisma.service'
import { INestApplication } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { CatalogDisplayName } from '@/domain/enterprise/entities/value-objects/catalog-display-name'
import { ChefFactory } from 'test/factories/make-chef'
import { makeCreateRecipeHttpBody } from 'test/factories/make-recipe'

describe('Create recipe (E2E)', () => {
  let app: INestApplication
  let chefFactory: ChefFactory
  let prisma: PrismaService
  let jwt: JwtService

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, DatabaseModule],
      providers: [ChefFactory],
    }).compile()

    app = moduleRef.createNestApplication()

    chefFactory = moduleRef.get(ChefFactory)
    prisma = moduleRef.get(PrismaService)
    jwt = moduleRef.get(JwtService)

    await app.init()
  })

  test('[POST] /recipes', async () => {
    const user = await chefFactory.makePrismaChef()

    const accessToken = jwt.sign({ sub: user.id.toString() })

    const response = await request(app.getHttpServer())
      .post('/recipes')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(makeCreateRecipeHttpBody())

    expect(response.statusCode).toBe(201)

    const recipeOnDatabase = await prisma.recipe.findFirst({
      where: {
        authorId: user.id.toString(),
      },
      include: {
        tags: true,
        ingredients: true,
      },
    })

    expect(recipeOnDatabase).toBeTruthy()
    expect(recipeOnDatabase?.tags).toHaveLength(2)
    expect(recipeOnDatabase?.ingredients).toHaveLength(2)
  })

  test('[POST] /recipes with a utensil and [GET] /recipes/:id', async () => {
    const user = await chefFactory.makePrismaChef()

    const accessToken = jwt.sign({ sub: user.id.toString() })

    const response = await request(app.getHttpServer())
      .post('/recipes')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(
        makeCreateRecipeHttpBody({
          utensils: ['Panela de pressão'],
        }),
      )

    expect(response.statusCode).toBe(201)

    const recipeOnDatabase = await prisma.recipe.findFirst({
      where: {
        authorId: user.id.toString(),
      },
      include: {
        utensils: true,
      },
    })

    expect(recipeOnDatabase?.utensils).toEqual([
      expect.objectContaining({
        name: 'Panela de Pressão',
      }),
    ])

    const detailsResponse = await request(app.getHttpServer())
      .get(`/recipes/${recipeOnDatabase?.id}`)
      .set('Authorization', `Bearer ${accessToken}`)

    expect(detailsResponse.statusCode).toBe(200)
    expect(detailsResponse.body.recipe.utensils).toEqual([
      {
        id: recipeOnDatabase?.utensils[0].id,
        name: 'Panela de Pressão',
      },
    ])
  })

  test('[POST] /recipes with an empty utensil name returns 400', async () => {
    const user = await chefFactory.makePrismaChef()

    const accessToken = jwt.sign({ sub: user.id.toString() })

    const response = await request(app.getHttpServer())
      .post('/recipes')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(makeCreateRecipeHttpBody({ utensils: [''] }))

    expect(response.statusCode).toBe(400)
    expect(response.body).toMatchObject({
      statusCode: 400,
      message: 'Validation Failed',
    })

    const recipesOnDatabase = await prisma.recipe.findMany({
      where: {
        authorId: user.id.toString(),
      },
    })

    expect(recipesOnDatabase).toHaveLength(0)
  })

  test('[POST] /recipes with a utensil name longer than 50 characters returns 400', async () => {
    const user = await chefFactory.makePrismaChef()

    const accessToken = jwt.sign({ sub: user.id.toString() })

    const response = await request(app.getHttpServer())
      .post('/recipes')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(
        makeCreateRecipeHttpBody({
          utensils: ['a'.repeat(CatalogDisplayName.MAX_LENGTH_UTENSIL + 1)],
        }),
      )

    expect(response.statusCode).toBe(400)
    expect(response.body).toMatchObject({
      statusCode: 400,
      message: 'Validation Failed',
    })

    const recipesOnDatabase = await prisma.recipe.findMany({
      where: {
        authorId: user.id.toString(),
      },
    })

    expect(recipesOnDatabase).toHaveLength(0)
  })
})
