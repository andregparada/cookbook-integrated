import { AppModule } from '@/infra/app.module'
import { DatabaseModule } from '@/infra/database/database.module'
import { RecipeStatus } from '@/domain/enterprise/entities/recipe'
import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { ChefFactory } from 'test/factories/make-chef'
import { IngredientFactory } from 'test/factories/make-ingredient'
import { RecipeFactory } from 'test/factories/make-recipe'
import { TagFactory } from 'test/factories/make-tag'
import { MAX_PER_PAGE } from '@/core/repositories/pagination-params'

// Smoke HTTP only (items + meta, catalog card). Domain rules: get-chef-recipes.spec.ts.
describe('Get chef recipes (E2E)', () => {
  let app: INestApplication
  let chefFactory: ChefFactory
  let recipeFactory: RecipeFactory

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, DatabaseModule],
      providers: [ChefFactory, TagFactory, IngredientFactory, RecipeFactory],
    }).compile()

    app = moduleRef.createNestApplication()

    chefFactory = moduleRef.get(ChefFactory)
    recipeFactory = moduleRef.get(RecipeFactory)

    await app.init()
  })

  test('[GET] /chefs/:userName/recipes without JWT', async () => {
    const chef = await chefFactory.makePrismaChef({
      userName: 'public_recipes_chef',
    })

    const recipe = await recipeFactory.makePrismaRecipe({
      authorId: chef.id,
      name: 'Public Chef Recipe',
      description: 'A public carrot cake',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    const response = await request(app.getHttpServer()).get(
      `/chefs/${chef.userName}/recipes`,
    )

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      items: [
        {
          recipeId: recipe.id.toString(),
          name: 'Public Chef Recipe',
          slug: recipe.slug.value,
          descriptionExcerpt: 'A public carrot cake',
          tags: [],
        },
      ],
      meta: {
        page: 1,
        perPage: 20,
        totalItems: 1,
        totalPages: 1,
      },
    })
    expect(response.body.items[0]).not.toHaveProperty('status')
    expect(response.body.items[0]).not.toHaveProperty('prepTimeInMinutes')
    expect(response.body.items[0]).not.toHaveProperty('cookTimeInMinutes')
    expect(response.body.items[0]).not.toHaveProperty('difficultyLevel')
    expect(response.body.items[0]).not.toHaveProperty('author')
  })

  test('[GET] /chefs/:userName/recipes with perPage above the max returns 400', async () => {
    const chef = await chefFactory.makePrismaChef({
      userName: 'per_page_chef',
    })

    const response = await request(app.getHttpServer()).get(
      `/chefs/${chef.userName}/recipes?perPage=${MAX_PER_PAGE + 1}`,
    )

    expect(response.statusCode).toBe(400)
  })
})
