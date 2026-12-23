import { AppModule } from '@/infra/app.module'
import { INestApplication } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { Test } from '@nestjs/testing'
import { randomUUID } from 'node:crypto'
import { ChefFactory } from 'test/factories/make-chef'
import { IngredientFactory } from 'test/factories/make-ingredient'
import { TagFactory } from 'test/factories/make-tag'
import { RecipeFactory } from 'test/factories/make-recipe'
import request from 'supertest'
import { DatabaseModule } from '@/infra/database/database.module'
import { RecipeStatus } from '@/domain/enterprise/entities/recipe'

// Smoke HTTP only (`recipe` + name). Domain fields and rules: get-recipe-by-id.spec.ts.
describe('Get recipe by id (E2E)', () => {
  let app: INestApplication
  let chefFactory: ChefFactory
  let recipeFactory: RecipeFactory
  let jwt: JwtService

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, DatabaseModule],
      providers: [ChefFactory, TagFactory, IngredientFactory, RecipeFactory],
    }).compile()

    app = moduleRef.createNestApplication()

    chefFactory = moduleRef.get(ChefFactory)
    recipeFactory = moduleRef.get(RecipeFactory)
    jwt = moduleRef.get(JwtService)

    await app.init()
  })

  test('[GET] /recipes/:id for published recipe', async () => {
    const user = await chefFactory.makePrismaChef()

    const recipe = await recipeFactory.makePrismaPublishableRecipe({
      authorId: user.id,
      name: 'Recipe 01',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
      ingredientName: 'Tomato',
    })

    const response = await request(app.getHttpServer()).get(
      `/recipes/${recipe.id.toString()}`,
    )

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      recipe: expect.objectContaining({
        name: 'Recipe 01',
        recipeIngredients: [
          expect.objectContaining({
            name: 'Tomato',
          }),
        ],
      }),
    })
  })

  test('[GET] /recipes/:id-:slug for published recipe', async () => {
    const user = await chefFactory.makePrismaChef()

    const recipe = await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'Carrot Cake',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    const response = await request(app.getHttpServer()).get(
      `/recipes/${recipe.id.toString()}-${recipe.slug.value}`,
    )

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      recipe: expect.objectContaining({
        name: 'Carrot Cake',
      }),
    })
  })

  test('[GET] /recipes/:id for draft recipe by author', async () => {
    const user = await chefFactory.makePrismaChef()

    const accessToken = jwt.sign({ sub: user.id.toString() })

    const recipe = await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'Draft Recipe',
    })

    const response = await request(app.getHttpServer())
      .get(`/recipes/${recipe.id.toString()}`)
      .set('Authorization', `Bearer ${accessToken}`)

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      recipe: expect.objectContaining({
        name: 'Draft Recipe',
      }),
    })
  })

  test('[GET] /recipes/:id should return 404 when recipe does not exist', async () => {
    const response = await request(app.getHttpServer()).get(
      `/recipes/${randomUUID()}`,
    )

    expect(response.statusCode).toBe(404)
  })
})
