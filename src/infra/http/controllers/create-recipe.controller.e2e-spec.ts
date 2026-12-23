import { AppModule } from '@/infra/app.module'
import { DatabaseModule } from '@/infra/database/database.module'
import { PrismaService } from '@/infra/database/prisma/prisma.service'
import { INestApplication } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { MeasurementUnit } from '@/domain/enterprise/entities/recipe-ingredient'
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
    expect(response.body).toEqual({
      recipeId: recipeOnDatabase?.id,
    })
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
          utensils: ['Pressure cooker'],
        }),
      )

    expect(response.statusCode).toBe(201)

    const recipeOnDatabase = await prisma.recipe.findFirst({
      where: {
        authorId: user.id.toString(),
      },
      include: {
        recipeUtensils: {
          include: {
            utensil: true,
          },
        },
      },
    })

    expect(recipeOnDatabase?.recipeUtensils).toEqual([
      expect.objectContaining({
        optional: false,
        utensil: expect.objectContaining({
          name: 'Pressure Cooker',
        }),
      }),
    ])

    const detailsResponse = await request(app.getHttpServer())
      .get(`/recipes/${recipeOnDatabase?.id}`)
      .set('Authorization', `Bearer ${accessToken}`)

    expect(detailsResponse.statusCode).toBe(200)
    expect(detailsResponse.body.recipe.utensils).toEqual([
      {
        id: recipeOnDatabase?.recipeUtensils[0].utensil.id,
        name: 'Pressure Cooker',
        optional: false,
      },
    ])
  })

  test('[POST] /recipes and [GET] /recipes/:id return optional true', async () => {
    const user = await chefFactory.makePrismaChef()

    const accessToken = jwt.sign({ sub: user.id.toString() })

    const response = await request(app.getHttpServer())
      .post('/recipes')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(
        makeCreateRecipeHttpBody({
          utensils: [{ name: 'Pressure cooker', optional: true }],
          recipeIngredients: [
            {
              name: 'Jalapeño',
              amount: 1,
              unit: MeasurementUnit.SPRIG,
              optional: true,
            },
          ],
        }),
      )

    expect(response.statusCode).toBe(201)

    const recipeOnDatabase = await prisma.recipe.findFirst({
      where: {
        authorId: user.id.toString(),
      },
      include: {
        recipeUtensils: {
          include: {
            utensil: true,
          },
        },
        ingredients: true,
      },
    })

    expect(recipeOnDatabase?.recipeUtensils).toEqual([
      expect.objectContaining({
        optional: true,
        utensil: expect.objectContaining({
          name: 'Pressure Cooker',
        }),
      }),
    ])
    expect(recipeOnDatabase?.ingredients).toEqual([
      expect.objectContaining({
        optional: true,
      }),
    ])

    const detailsResponse = await request(app.getHttpServer())
      .get(`/recipes/${recipeOnDatabase?.id}`)
      .set('Authorization', `Bearer ${accessToken}`)

    expect(detailsResponse.statusCode).toBe(200)
    expect(detailsResponse.body.recipe.utensils).toEqual([
      {
        id: recipeOnDatabase?.recipeUtensils[0].utensil.id,
        name: 'Pressure Cooker',
        optional: true,
      },
    ])
    expect(detailsResponse.body.recipe.recipeIngredients).toEqual([
      expect.objectContaining({
        optional: true,
      }),
    ])
  })

  test('[POST] /recipes with a non-boolean optional returns 400', async () => {
    const user = await chefFactory.makePrismaChef()

    const accessToken = jwt.sign({ sub: user.id.toString() })

    const response = await request(app.getHttpServer())
      .post('/recipes')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        ...makeCreateRecipeHttpBody(),
        recipeIngredients: [
          {
            name: 'Jalapeño',
            amount: 1,
            unit: MeasurementUnit.SPRIG,
            optional: 'yes',
          },
        ],
      })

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

  test('[POST] /recipes/:id/publish keeps optional on the recipe detail', async () => {
    const user = await chefFactory.makePrismaChef()

    const accessToken = jwt.sign({ sub: user.id.toString() })

    const response = await request(app.getHttpServer())
      .post('/recipes')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(
        makeCreateRecipeHttpBody({
          utensils: [{ name: 'Pressure cooker', optional: true }],
          recipeIngredients: [
            {
              name: 'Tomato',
              amount: 2,
              unit: MeasurementUnit.UNIT,
              optional: true,
            },
            {
              name: 'Salt',
              amount: 1,
              unit: MeasurementUnit.TEASPOON,
            },
          ],
        }),
      )

    expect(response.statusCode).toBe(201)

    const recipeOnDatabase = await prisma.recipe.findFirst({
      where: {
        authorId: user.id.toString(),
      },
    })

    const publishResponse = await request(app.getHttpServer())
      .post(`/recipes/${recipeOnDatabase?.id}/publish`)
      .set('Authorization', `Bearer ${accessToken}`)

    expect(publishResponse.statusCode).toBe(204)

    const detailsResponse = await request(app.getHttpServer()).get(
      `/recipes/${recipeOnDatabase?.id}`,
    )

    expect(detailsResponse.statusCode).toBe(200)
    expect(detailsResponse.body.recipe.utensils).toEqual([
      expect.objectContaining({
        name: 'Pressure Cooker',
        optional: true,
      }),
    ])
    expect(detailsResponse.body.recipe.recipeIngredients).toEqual([
      expect.objectContaining({
        optional: true,
      }),
      expect.objectContaining({
        optional: false,
      }),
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
