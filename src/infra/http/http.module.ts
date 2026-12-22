import { Module } from '@nestjs/common'
import { CreateAccountController } from './controllers/create-account.controller'
import { DatabaseModule } from '../database/database.module'
import { RegisterChefUseCase } from '@/domain/application/use-cases/register-chef'
import { CryptographyModule } from '../cryptography/cryptography.module'
import { AuthenticateController } from './controllers/authenticate.controller'
import { AuthenticateChefUseCase } from '@/domain/application/use-cases/authenticate-chef'
import { EditChefController } from './controllers/edit-chef.controller'
import { EditChefUseCase } from '@/domain/application/use-cases/edit-chef'
import { CreateRecipeController } from './controllers/create-recipe.controller'
import { CreateRecipeUseCase } from '@/domain/application/use-cases/create-recipe'
import { EditRecipeController } from './controllers/edit-recipe.controller'
import { EditRecipeUseCase } from '@/domain/application/use-cases/edit-recipe'
import { GetRecipeByIdController } from './controllers/get-recipe-by-id.controller'
import { GetRecipeByIdUseCase } from '@/domain/application/use-cases/get-recipe-by-id'
import { GetChefProfileController } from './controllers/get-chef-profile.controller'
import { GetChefProfileUseCase } from '@/domain/application/use-cases/get-chef-profile'
import { GetChefRecipesController } from './controllers/get-chef-recipes.controller'
import { GetChefRecipesUseCase } from '@/domain/application/use-cases/get-chef-recipes'
import { PublishRecipeController } from './controllers/publish-recipe.controller'
import { UnpublishRecipeController } from './controllers/unpublish-recipe.controller'
import { DeleteRecipeController } from './controllers/delete-recipe.controller'
import { SearchRecipesController } from './controllers/search-recipes.controller'
import { PublishRecipeUseCase } from '@/domain/application/use-cases/publish-recipe'
import { UnpublishRecipeUseCase } from '@/domain/application/use-cases/unpublish-recipe'
import { DeleteRecipeUseCase } from '@/domain/application/use-cases/delete-recipe'
import { SearchRecipesUseCase } from '@/domain/application/use-cases/search-recipes/search-recipes'
import { RecipeCatalogResolver } from '@/domain/application/services/recipe-catalog-resolver'
import { SearchIngredientTermsResolver } from '@/domain/application/services/search-ingredient-terms-resolver'
import { SearchTagTermsResolver } from '@/domain/application/services/search-tag-terms-resolver'
import { SearchUtensilTermsResolver } from '@/domain/application/services/search-utensil-terms-resolver'

@Module({
  imports: [DatabaseModule, CryptographyModule],
  controllers: [
    CreateAccountController,
    AuthenticateController,
    EditChefController,
    CreateRecipeController,
    EditRecipeController,
    GetRecipeByIdController,
    GetChefRecipesController,
    GetChefProfileController,
    PublishRecipeController,
    UnpublishRecipeController,
    DeleteRecipeController,
    SearchRecipesController,
  ],
  providers: [
    RegisterChefUseCase,
    AuthenticateChefUseCase,
    EditChefUseCase,
    CreateRecipeUseCase,
    EditRecipeUseCase,
    GetRecipeByIdUseCase,
    GetChefProfileUseCase,
    GetChefRecipesUseCase,
    PublishRecipeUseCase,
    UnpublishRecipeUseCase,
    DeleteRecipeUseCase,
    SearchRecipesUseCase,
    RecipeCatalogResolver,
    SearchIngredientTermsResolver,
    SearchTagTermsResolver,
    SearchUtensilTermsResolver,
  ],
})
export class HttpModule {}
