import { AppModule } from '@/infra/app.module'
import { DatabaseModule } from '@/infra/database/database.module'
import { PrismaService } from '@/infra/database/prisma/prisma.service'
import { INestApplication } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { Test } from '@nestjs/testing'
import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { ChefFactory } from 'test/factories/make-chef'
import { IngredientFactory } from 'test/factories/make-ingredient'
import { TagFactory } from 'test/factories/make-tag'
import { UtensilFactory } from 'test/factories/make-utensil'
import {
  makeEditRecipeHttpBody,
  RecipeFactory,
} from 'test/factories/make-recipe'

describe('Edit recipe (E2E)', () => {
  let app: INestApplication
  let chefFactory: ChefFactory
  let recipeFactory: RecipeFactory
  let utensilFactory: UtensilFactory
  let prisma: PrismaService
  let jwt: JwtService

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, DatabaseModule],
      providers: [
        ChefFactory,
        TagFactory,
        IngredientFactory,
        UtensilFactory,
        RecipeFactory,
      ],
    }).compile()

    app = moduleRef.createNestApplication()

    chefFactory = moduleRef.get(ChefFactory)
    recipeFactory = moduleRef.get(RecipeFactory)
    utensilFactory = moduleRef.get(UtensilFactory)
    prisma = moduleRef.get(PrismaService)
    jwt = moduleRef.get(JwtService)

    await app.init()
  })

  test('[PUT] /recipes/:id', async () => {
    const user = await chefFactory.makePrismaChef()

    const accessToken = jwt.sign({ sub: user.id.toString() })

    const utensil = await utensilFactory.makePrismaUtensil({
      name: 'Panela de pressão',
    })

    const recipe = await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      utensilLinks: [{ utensilId: utensil.id, optional: true }],
    })

    const recipeId = recipe.id.toString()
    const originalCreatedAt = recipe.createdAt

    const editRecipeBody = makeEditRecipeHttpBody()

    const response = await request(app.getHttpServer())
      .put(`/recipes/${recipeId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send(editRecipeBody)

    expect(response.statusCode).toBe(204)

    const recipeOnDatabase = await prisma.recipe.findFirst({
      where: {
        name: editRecipeBody.name,
        description: editRecipeBody.description,
      },
      include: {
        tags: true,
        ingredients: true,
        recipeUtensils: true,
      },
    })

    expect(recipeOnDatabase).toBeTruthy()
    expect(recipeOnDatabase?.createdAt).toEqual(originalCreatedAt)
    expect(recipeOnDatabase?.tags).toHaveLength(
      editRecipeBody.tags?.length ?? 0,
    )
    expect(recipeOnDatabase?.ingredients).toHaveLength(
      editRecipeBody.recipeIngredients.length,
    )
    expect(recipeOnDatabase?.recipeUtensils).toEqual([
      expect.objectContaining({
        utensilId: utensil.id.toString(),
        optional: true,
      }),
    ])

    const detailsResponse = await request(app.getHttpServer())
      .get(`/recipes/${recipeId}`)
      .set('Authorization', `Bearer ${accessToken}`)

    expect(detailsResponse.statusCode).toBe(200)
    expect(detailsResponse.body.recipe.utensils).toEqual([
      {
        id: utensil.id.toString(),
        name: utensil.name,
        optional: true,
      },
    ])
  })

  test('[PUT] /recipes/:id with body missing recipeIngredients returns 400', async () => {
    const user = await chefFactory.makePrismaChef()

    const accessToken = jwt.sign({ sub: user.id.toString() })

    const recipe = await recipeFactory.makePrismaRecipe({
      authorId: user.id,
    })

    const originalName = recipe.name

    const response = await request(app.getHttpServer())
      .put(`/recipes/${recipe.id.toString()}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: 'New Recipe',
      })

    expect(response.statusCode).toBe(400)
    expect(response.body).toMatchObject({
      statusCode: 400,
      message: 'Validation Failed',
    })

    const recipeOnDatabase = await prisma.recipe.findFirst({
      where: {
        id: recipe.id.toString(),
      },
    })

    expect(recipeOnDatabase?.name).toBe(originalName)
  })

  test('[PUT] /recipes/:id should return 404 when recipe does not exist', async () => {
    const user = await chefFactory.makePrismaChef()
    const accessToken = jwt.sign({ sub: user.id.toString() })

    const response = await request(app.getHttpServer())
      .put(`/recipes/${randomUUID()}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send(makeEditRecipeHttpBody())

    expect(response.statusCode).toBe(404)
  })
})
