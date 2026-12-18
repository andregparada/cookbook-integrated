import { AppModule } from '@/infra/app.module'
import { DatabaseModule } from '@/infra/database/database.module'
import { PrismaService } from '@/infra/database/prisma/prisma.service'
import { INestApplication } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { ChefFactory } from 'test/factories/make-chef'
import { IngredientFactory } from 'test/factories/make-ingredient'
import { TagFactory } from 'test/factories/make-tag'
import { UtensilFactory } from 'test/factories/make-utensil'
import { RecipeFactory } from 'test/factories/make-recipe'

describe('Delete recipe (E2E)', () => {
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

  test('[DELETE] /recipes/:id', async () => {
    const user = await chefFactory.makePrismaChef()
    const accessToken = jwt.sign({ sub: user.id.toString() })

    const recipe = await recipeFactory.makePrismaRecipe({
      authorId: user.id,
    })

    const recipeId = recipe.id.toString()

    const deleteResponse = await request(app.getHttpServer())
      .delete(`/recipes/${recipeId}`)
      .set('Authorization', `Bearer ${accessToken}`)

    expect(deleteResponse.statusCode).toBe(204)
  })

  test('[DELETE] /recipes/:id keeps the utensil in the catalog', async () => {
    const user = await chefFactory.makePrismaChef()
    const accessToken = jwt.sign({ sub: user.id.toString() })
    const utensil = await utensilFactory.makePrismaUtensil({
      name: 'Whisk',
    })

    const recipe = await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      utensilLinks: [{ utensilId: utensil.id, optional: false }],
    })

    const deleteResponse = await request(app.getHttpServer())
      .delete(`/recipes/${recipe.id.toString()}`)
      .set('Authorization', `Bearer ${accessToken}`)

    expect(deleteResponse.statusCode).toBe(204)

    const utensilOnDatabase = await prisma.utensil.findUnique({
      where: {
        id: utensil.id.toString(),
      },
    })

    expect(utensilOnDatabase).toBeTruthy()

    const recipeOnDatabase = await prisma.recipe.findUnique({
      where: {
        id: recipe.id.toString(),
      },
      include: {
        recipeUtensils: true,
      },
    })

    expect(recipeOnDatabase?.deletedAt).toBeTruthy()
    expect(recipeOnDatabase?.recipeUtensils).toHaveLength(1)
  })
})
