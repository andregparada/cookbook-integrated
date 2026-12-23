import { AppModule } from '@/infra/app.module'
import { INestApplication } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { Test } from '@nestjs/testing'
import { ChefFactory } from 'test/factories/make-chef'
import { IngredientFactory } from 'test/factories/make-ingredient'
import { TagFactory } from 'test/factories/make-tag'
import { UtensilFactory } from 'test/factories/make-utensil'
import { RecipeFactory } from 'test/factories/make-recipe'
import { makeRecipeIngredient } from 'test/factories/make-recipe-ingredient'
import request from 'supertest'
import { DatabaseModule } from '@/infra/database/database.module'
import {
  DifficultyLevel,
  RecipeStatus,
} from '@/domain/enterprise/entities/recipe'
import { RecipeIngredientList } from '@/domain/enterprise/entities/recipe-ingredient-list'
import { MeasurementUnit } from '@/domain/enterprise/entities/recipe-ingredient'

describe('Search recipes (E2E)', () => {
  let app: INestApplication
  let chefFactory: ChefFactory
  let ingredientFactory: IngredientFactory
  let recipeFactory: RecipeFactory
  let jwt: JwtService

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, DatabaseModule],
      providers: [
        ChefFactory,
        TagFactory,
        IngredientFactory,
        RecipeFactory,
        UtensilFactory,
      ],
    }).compile()

    app = moduleRef.createNestApplication()

    chefFactory = moduleRef.get(ChefFactory)
    ingredientFactory = moduleRef.get(IngredientFactory)
    recipeFactory = moduleRef.get(RecipeFactory)
    jwt = moduleRef.get(JwtService)

    await app.init()
  })

  test('[GET] /recipes returns published recipes without authentication', async () => {
    const user = await chefFactory.makePrismaChef()

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'Public Recipe',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    const response = await request(app.getHttpServer()).get('/recipes')

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      items: expect.arrayContaining([
        expect.objectContaining({
          name: 'Public Recipe',
        }),
      ]),
      meta: expect.any(Object),
    })
  })

  test('[GET] /recipes?scope=mine returns own draft recipes with JWT', async () => {
    const user = await chefFactory.makePrismaChef()

    const accessToken = jwt.sign({ sub: user.id.toString() })

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'My Draft',
    })

    const response = await request(app.getHttpServer())
      .get('/recipes?scope=mine')
      .set('Authorization', `Bearer ${accessToken}`)

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      items: expect.arrayContaining([
        expect.objectContaining({
          name: 'My Draft',
        }),
      ]),
      meta: expect.any(Object),
    })
  })

  test('[GET] /recipes?scope=mine without token returns 401', async () => {
    const response = await request(app.getHttpServer()).get(
      '/recipes?scope=mine',
    )

    expect(response.statusCode).toBe(401)
  })

  test('[GET] /recipes?query= returns search result shape', async () => {
    const user = await chefFactory.makePrismaChef()

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'Carrot Cake',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    const response = await request(app.getHttpServer()).get(
      '/recipes?query=carrot',
    )

    expect(response.statusCode).toBe(200)
    expect(response.body.items[0]).toEqual(
      expect.objectContaining({
        name: 'Carrot Cake',
      }),
    )
  })

  test('[GET] /recipes?query= with more than 100 characters returns 400', async () => {
    const longQuery = 'a'.repeat(101)

    const response = await request(app.getHttpServer()).get(
      `/recipes?query=${longQuery}`,
    )

    expect(response.statusCode).toBe(400)
  })

  test('[GET] /recipes?ingredients= returns search result shape', async () => {
    const user = await chefFactory.makePrismaChef()

    const chicken = await ingredientFactory.makePrismaIngredient({
      name: 'Chicken',
    })
    const potato = await ingredientFactory.makePrismaIngredient({
      name: 'Potato',
    })

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'Chicken Potato Stew',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
      ingredients: new RecipeIngredientList([
        makeRecipeIngredient({
          ingredientId: chicken.id,
          unit: MeasurementUnit.GRAM,
        }),
        makeRecipeIngredient({
          ingredientId: potato.id,
          unit: MeasurementUnit.UNIT,
        }),
      ]),
    })

    const response = await request(app.getHttpServer()).get(
      '/recipes?ingredients=chicken&ingredients=potato',
    )

    expect(response.statusCode).toBe(200)
    expect(response.body.items[0]).toEqual(
      expect.objectContaining({
        name: 'Chicken Potato Stew',
      }),
    )
  })

  test('[GET] /recipes?pantryIngredients= wires query param through search', async () => {
    const user = await chefFactory.makePrismaChef()

    const tomato = await ingredientFactory.makePrismaIngredient({
      name: 'Tomato',
    })

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'Tomato Pasta',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
      ingredients: new RecipeIngredientList([
        makeRecipeIngredient({
          ingredientId: tomato.id,
          unit: MeasurementUnit.GRAM,
        }),
      ]),
    })

    const response = await request(app.getHttpServer()).get(
      '/recipes?pantryIngredients=tomato',
    )

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      items: expect.any(Array),
      meta: expect.any(Object),
    })
    expect(response.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'Tomato Pasta',
          coveragePercent: 100,
          missingIngredients: [],
        }),
      ]),
    )
  })

  test('[GET] /recipes?pantryIngredients=&maxMissingIngredients= wires both query params through search', async () => {
    const user = await chefFactory.makePrismaChef()

    const tomato = await ingredientFactory.makePrismaIngredient({
      name: 'Tomato',
    })
    const onion = await ingredientFactory.makePrismaIngredient({
      name: 'Onion',
    })

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'Tomato Onion Stew',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
      ingredients: new RecipeIngredientList([
        makeRecipeIngredient({
          ingredientId: tomato.id,
          unit: MeasurementUnit.GRAM,
        }),
        makeRecipeIngredient({
          ingredientId: onion.id,
          unit: MeasurementUnit.GRAM,
          position: 1,
        }),
      ]),
    })

    const response = await request(app.getHttpServer()).get(
      '/recipes?pantryIngredients=tomato&maxMissingIngredients=1',
    )

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      items: expect.any(Array),
      meta: expect.any(Object),
    })
    expect(response.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'Tomato Onion Stew',
          coveragePercent: expect.any(Number),
          missingIngredients: expect.any(Array),
        }),
      ]),
    )
  })

  test('[GET] /recipes?maxMissingIngredients=0 returns 400', async () => {
    const response = await request(app.getHttpServer()).get(
      '/recipes?maxMissingIngredients=0',
    )

    expect(response.statusCode).toBe(400)
  })

  test('[GET] /recipes?ingredientMatch= with invalid value returns 400', async () => {
    const response = await request(app.getHttpServer()).get(
      '/recipes?ingredients=chicken&ingredientMatch=PARTIAL',
    )

    expect(response.statusCode).toBe(400)
  })

  test('[GET] /recipes?excludeIngredients= wires query param through search', async () => {
    const user = await chefFactory.makePrismaChef()

    const chicken = await ingredientFactory.makePrismaIngredient({
      name: 'Chicken',
    })

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'Chicken Dish',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
      ingredients: new RecipeIngredientList([
        makeRecipeIngredient({
          ingredientId: chicken.id,
          unit: MeasurementUnit.GRAM,
        }),
      ]),
    })

    const response = await request(app.getHttpServer()).get(
      `/recipes?query=${encodeURIComponent('Chicken Dish')}&excludeIngredients=chicken`,
    )

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      items: [],
      meta: expect.any(Object),
    })
  })

  test('[GET] /recipes?excludeIngredients[]= wires bracket spelling through search', async () => {
    const user = await chefFactory.makePrismaChef()

    const milk = await ingredientFactory.makePrismaIngredient({
      name: 'Milk',
    })

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'Milk Rice Pudding',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
      ingredients: new RecipeIngredientList([
        makeRecipeIngredient({
          ingredientId: milk.id,
          unit: MeasurementUnit.GRAM,
        }),
      ]),
    })

    const response = await request(app.getHttpServer()).get(
      `/recipes?query=${encodeURIComponent('Milk Rice Pudding')}&excludeIngredients[]=milk`,
    )

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      items: [],
      meta: expect.any(Object),
    })
  })

  test('[GET] /recipes?tags= wires query param through search', async () => {
    const user = await chefFactory.makePrismaChef()
    const tagFactory = app.get(TagFactory)

    const lunchTag = await tagFactory.makePrismaTag({ name: 'Lunch' })

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'Lunch Recipe',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
      tagsIds: [lunchTag.id],
    })

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'Untagged Recipe',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    const response = await request(app.getHttpServer()).get(
      '/recipes?tags=lunch',
    )

    expect(response.statusCode).toBe(200)
    expect(response.body.items).toHaveLength(1)
    expect(response.body.items[0]).toEqual(
      expect.objectContaining({
        name: 'Lunch Recipe',
      }),
    )
    expect(response.body.meta).toEqual(expect.any(Object))
  })

  test('[GET] /recipes?tagMatch= with invalid value returns 400', async () => {
    const response = await request(app.getHttpServer()).get(
      '/recipes?tags=lunch&tagMatch=PARTIAL',
    )

    expect(response.statusCode).toBe(400)
  })

  test('[GET] /recipes?difficultyLevel= wires query param through search', async () => {
    const user = await chefFactory.makePrismaChef()

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'Hard Recipe',
      difficultyLevel: DifficultyLevel.HARD,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    const response = await request(app.getHttpServer()).get(
      `/recipes?query=${encodeURIComponent('Hard Recipe')}&difficultyLevel=easy`,
    )

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      items: [],
      meta: expect.any(Object),
    })
  })

  test('[GET] /recipes?difficultyLevel= with invalid value returns 400', async () => {
    const response = await request(app.getHttpServer()).get(
      '/recipes?difficultyLevel=expert',
    )

    expect(response.statusCode).toBe(400)
  })

  test('[GET] /recipes?difficultyLevel[]= with invalid value returns 400', async () => {
    const response = await request(app.getHttpServer()).get(
      '/recipes?difficultyLevel[]=expert',
    )

    expect(response.statusCode).toBe(400)
  })

  test('[GET] /recipes?maxTotalTimeInMinutes= wires query param through search', async () => {
    const user = await chefFactory.makePrismaChef()

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'Long Recipe',
      prepTimeInMinutes: 20,
      cookTimeInMinutes: 20,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    const response = await request(app.getHttpServer()).get(
      `/recipes?query=${encodeURIComponent('Long Recipe')}&maxTotalTimeInMinutes=30`,
    )

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      items: [],
      meta: expect.any(Object),
    })
  })

  test('[GET] /recipes?maxTotalTimeInMinutes= with negative value returns 400', async () => {
    const response = await request(app.getHttpServer()).get(
      '/recipes?maxTotalTimeInMinutes=-1',
    )

    expect(response.statusCode).toBe(400)
  })

  test('[GET] /recipes?maxTotalTimeInMinutes= with non-integer returns 400', async () => {
    const response = await request(app.getHttpServer()).get(
      '/recipes?maxTotalTimeInMinutes=30.5',
    )

    expect(response.statusCode).toBe(400)
  })

  test('[GET] /recipes?minServings= wires query param through search', async () => {
    const user = await chefFactory.makePrismaChef()

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'Dinner for Two',
      servings: 2,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    const response = await request(app.getHttpServer()).get(
      `/recipes?query=${encodeURIComponent('Dinner for Two')}&minServings=4`,
    )

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      items: [],
      meta: expect.any(Object),
    })
  })

  test('[GET] /recipes?minServings= with zero returns 400', async () => {
    const response = await request(app.getHttpServer()).get(
      '/recipes?minServings=0',
    )

    expect(response.statusCode).toBe(400)
  })

  test('[GET] /recipes?minServings= with non-integer returns 400', async () => {
    const response = await request(app.getHttpServer()).get(
      '/recipes?minServings=2.5',
    )

    expect(response.statusCode).toBe(400)
  })

  test('[GET] /recipes?sortBy= wires nameAsc through search', async () => {
    const user = await chefFactory.makePrismaChef()
    const catalogNameQuery = 'Recipe sorted by name'

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: `${catalogNameQuery} Zebra`,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: `${catalogNameQuery} Alpha`,
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    const response = await request(app.getHttpServer()).get(
      `/recipes?query=${encodeURIComponent(catalogNameQuery)}&sortBy=nameAsc`,
    )

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      items: [
        expect.objectContaining({
          name: `${catalogNameQuery} Alpha`,
        }),
        expect.objectContaining({
          name: `${catalogNameQuery} Zebra`,
        }),
      ],
      meta: expect.objectContaining({
        totalItems: 2,
      }),
    })
  })

  test('[GET] /recipes?sortBy= with invalid value returns 400', async () => {
    const response = await request(app.getHttpServer()).get(
      '/recipes?sortBy=recent',
    )

    expect(response.statusCode).toBe(400)
  })

  test('[GET] /recipes?authorUserName= wires query param through search', async () => {
    const author = await chefFactory.makePrismaChef({
      userName: 'jane-doe',
    })

    await recipeFactory.makePrismaRecipe({
      authorId: author.id,
      name: 'Ann Cake',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    const response = await request(app.getHttpServer()).get(
      '/recipes?authorUserName=john-smith',
    )

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      items: [],
      meta: expect.any(Object),
    })
  })

  test('[GET] /recipes?utensils= wires query param through search', async () => {
    const user = await chefFactory.makePrismaChef()
    const utensilFactory = app.get(UtensilFactory)

    const pressureCooker = await utensilFactory.makePrismaUtensil({
      name: 'Pressure cooker',
    })

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'Pressure Cooker Stew',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
      utensilLinks: [{ utensilId: pressureCooker.id, optional: false }],
    })

    await recipeFactory.makePrismaRecipe({
      authorId: user.id,
      name: 'Skillet Steak',
      status: RecipeStatus.PUBLISHED,
      publishedAt: new Date(),
    })

    const response = await request(app.getHttpServer()).get(
      '/recipes?utensils=pressure-cooker',
    )

    expect(response.statusCode).toBe(200)
    expect(response.body.items).toEqual([
      expect.objectContaining({
        name: 'Pressure Cooker Stew',
      }),
    ])
    expect(response.body.meta).toEqual(expect.any(Object))
  })

  test('[GET] /recipes?utensilMatch= with invalid value returns 400', async () => {
    const response = await request(app.getHttpServer()).get(
      '/recipes?utensils=pressure-cooker&utensilMatch=PARTIAL',
    )

    expect(response.statusCode).toBe(400)
  })

  test('[GET] /recipes?utensils= with more than 10 values returns 400', async () => {
    const query = Array.from(
      { length: 11 },
      (_, index) => `utensils=utensil-${index + 1}`,
    ).join('&')

    const response = await request(app.getHttpServer()).get(`/recipes?${query}`)

    expect(response.statusCode).toBe(400)
  })
})
