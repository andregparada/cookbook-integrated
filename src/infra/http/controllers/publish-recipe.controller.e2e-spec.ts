import { AppModule } from '@/infra/app.module'
import { DatabaseModule } from '@/infra/database/database.module'
import { PrismaService } from '@/infra/database/prisma/prisma.service'
import { MeasurementUnit } from '@/domain/enterprise/entities/recipe-ingredient'
import { RecipeIngredientList } from '@/domain/enterprise/entities/recipe-ingredient-list'
import { INestApplication } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { Test } from '@nestjs/testing'
import { RecipeStatus } from '@prisma/client'
import request from 'supertest'
import { ChefFactory } from 'test/factories/make-chef'
import { IngredientFactory } from 'test/factories/make-ingredient'
import { TagFactory } from 'test/factories/make-tag'
import { UtensilFactory } from 'test/factories/make-utensil'
import { RecipeFactory } from 'test/factories/make-recipe'
import { makeRecipeIngredient } from 'test/factories/make-recipe-ingredient'

describe('Publish recipe (E2E)', () => {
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

  test('[POST] /recipes/:id/publish', async () => {
    const user = await chefFactory.makePrismaChef()
    const accessToken = jwt.sign({ sub: user.id.toString() })

    const recipe = await recipeFactory.makePrismaPublishableRecipe({
      authorId: user.id,
    })

    const recipeId = recipe.id.toString()

    const publishResponse = await request(app.getHttpServer())
      .post(`/recipes/${recipeId}/publish`)
      .set('Authorization', `Bearer ${accessToken}`)

    expect(publishResponse.statusCode).toBe(204)
  })

  test('[POST] /recipes/:id/publish keeps the utensil on the recipe detail', async () => {
    const user = await chefFactory.makePrismaChef()
    const accessToken = jwt.sign({ sub: user.id.toString() })
    const utensil = await utensilFactory.makePrismaUtensil({
      name: 'Panela de pressão',
    })

    const recipe = await recipeFactory.makePrismaPublishableRecipe({
      authorId: user.id,
      utensilLinks: [{ utensilId: utensil.id, optional: false }],
    })

    const recipeId = recipe.id.toString()

    const publishResponse = await request(app.getHttpServer())
      .post(`/recipes/${recipeId}/publish`)
      .set('Authorization', `Bearer ${accessToken}`)

    expect(publishResponse.statusCode).toBe(204)

    const detailsResponse = await request(app.getHttpServer()).get(
      `/recipes/${recipeId}`,
    )

    expect(detailsResponse.statusCode).toBe(200)
    expect(detailsResponse.body.recipe.utensils).toEqual([
      {
        id: utensil.id.toString(),
        name: 'Panela de Pressão',
        optional: false,
      },
    ])
  })

  test('[POST] /recipes/:id/publish returns 400 when every ingredient line is optional', async () => {
    const user = await chefFactory.makePrismaChef()
    const accessToken = jwt.sign({ sub: user.id.toString() })

    const recipe = await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      ingredients: new RecipeIngredientList([
        makeRecipeIngredient({
          unit: MeasurementUnit.TEASPOON,
          optional: true,
        }),
      ]),
    })

    const response = await request(app.getHttpServer())
      .post(`/recipes/${recipe.id.toString()}/publish`)
      .set('Authorization', `Bearer ${accessToken}`)

    expect(response.statusCode).toBe(400)
    expect(response.body.message).toContain('ingredients')

    const recipeOnDatabase = await prisma.recipe.findUnique({
      where: {
        id: recipe.id.toString(),
      },
    })

    expect(recipeOnDatabase?.status).toBe(RecipeStatus.Draft)
  })
})
