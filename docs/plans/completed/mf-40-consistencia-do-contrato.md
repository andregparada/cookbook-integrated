# Plano: MF-40 — Consistência do contrato

## Contexto

- Item: `docs/regras-de-negocio.md` → Sugestão 20; roadmap §6 → MF-40
- Padrões: `.cursor/skills/create-use-case/SKILL.md`; HTTP: `.cursor/skills/create-controller-e2e/SKILL.md`
- Precedente: MF-12 (`UserName` como value object com `Either`, erro de domínio dedicado e mapeamento HTTP) e MF-17 (nome de catálogo do `Ingredient` no read model, em Prisma e in-memory)
- Decisão para os próximos MFs: a validação continua em Zod. O MF-41 gera o OpenAPI com `nestjs-zod` e `@nestjs/swagger` 11 (a versão 12 exige Nest 12). Por isso os schemas ficam como `z.object` simples, sem `z.preprocess` em volta

## Problema

- O parser de query do Nest 11 entrega `excludeIngredients[]=leite` com a chave literal `excludeIngredients[]`. O `z.object` descarta chave desconhecida, e a busca responde 200 sem aplicar o filtro
- `CreateRecipeController` não devolve corpo. O cliente não sabe o id da receita que criou
- `RecipeDetailsPresenter` expõe `ingredientId` sem nome. A tela de detalhe não consegue mostrar os ingredientes
- `password` é `z.string()` no cadastro e na edição. Texto vazio passa no cadastro; na edição, `if (password)` ignora o vazio em silêncio

## Escopo

**Inclui**

- `nome=` e `nome[]=` equivalentes nos filtros de lista de `GET /recipes`, com soma dos valores (regra 1)
- `recipeId` na resposta de `POST /recipes` (regra 2)
- `name` em cada linha de `recipeIngredients[]` no detalhe (regra 3)
- Regra de senha no cadastro e na edição de perfil (regras 4 e 5)

**Não inclui**

- OpenAPI, `nestjs-zod` ou `@nestjs/swagger` (MF-41 e MF-42)
- Rejeitar parâmetro de query desconhecido. Não há regra de produto para isso
- Mudar os valores de `difficultyLevel`. O código já usa minúsculas e o texto da 12.g foi corrigido
- Corpo de resposta em outras rotas que hoje não devolvem nada
- Tamanho máximo de senha, recuperação de senha ou troca forçada para contas existentes
- Label pt-BR de unidade na resposta

## Fatias

### Fatia 1 — Aplicar o filtro de lista nas duas grafias

- **Estado:** feita
- **Comportamento:** `GET /recipes?excludeIngredients[]=leite` filtra igual a `GET /recipes?excludeIngredients=leite`. Vale para `ingredients`, `excludeIngredients`, `pantryIngredients`, `tags`, `utensils` e `difficultyLevel`. As duas grafias na mesma consulta somam os valores. O máximo de 10 tags e de 10 utensílios vale para a soma
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 20, regra 1; Sugestão 12.b, regras 3 e 5
- **Dados:** sem mudança de schema
- **Prova:** unit do pipe (só com colchetes; só sem; as duas somadas; valor único e repetido; chave fora da lista intacta). E2e: `excludeIngredients[]=` remove a receita; `difficultyLevel[]=` com valor inválido → 400. Sem repetir os outros filtros no e2e
- **Receita:** `create-controller-e2e`
- **Passos:**
  1. Pipe novo em `src/infra/http/pipes/` que recebe os nomes dos parâmetros de lista e junta `nome[]` em `nome`. Só toca nos nomes recebidos.
  2. Em `search-recipes.controller.ts`, aplicar o pipe em `@Query` antes do `ZodValidationPipe`. O schema não muda.
  3. Specs da fatia. Gate completo, incluindo e2e.

### Fatia 2 — Devolver o id da receita criada

- **Estado:** feita
- **Comportamento:** `POST /recipes` responde 201 com `{ recipeId }`. Com esse id, o autor consegue ler, editar e publicar a receita
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 20, regra 2
- **Dados:** sem mudança de schema
- **Prova:** e2e de criação: 201 e `recipeId` igual ao id persistido. O use case já devolve `recipe`, então não há unit novo
- **Receita:** `create-controller-e2e`
- **Passos:**
  1. Em `create-recipe.controller.ts`, devolver `{ recipeId: result.value.recipe.id.toString() }`.
  2. Ajustar o e2e do happy path. Gate completo, incluindo e2e.

### Fatia 3 — Mostrar o nome do ingrediente no detalhe

- **Estado:** feita
- **Comportamento:** cada linha de `recipeIngredients[]` em `GET /recipes/:id` traz `name`, o nome de exibição do catálogo. Os campos atuais e a ordem por `position` não mudam
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 20, regra 3; Sugestão 12.b, regra 8; Sugestão 16, regra 2
- **Dados:** sem mudança de schema
- **Prova:** unit em `get-recipe-by-id.spec.ts` (nome do catálogo em cada linha; mesmo ingrediente em duas linhas). E2e: `GET /recipes/:id` 200 no happy path
- **Receita:** `create-use-case`
- **Passos:**
  1. Em `recipe-details.ts`, criar `RecipeDetailsIngredient` com `id`, `ingredientId`, `name`, `amount`, `unit`, `position`, `note` e `optional`, no molde de `RecipeDetailsUtensil`. `recipeIngredients` passa a usar esse tipo. A entidade `RecipeIngredient` não ganha `name`.
  2. Prisma: em `findDetailsById`, incluir `ingredient` nas linhas, mantendo `orderBy: position`. O mapper de detalhe monta a projeção.
  3. In-memory: `findDetailsById` monta a mesma projeção e lê o nome no `InMemoryIngredientsRepository`, como a despensa já faz.
  4. `RecipeDetailsPresenter` expõe `name`.
  5. Specs da fatia. Gate completo, incluindo e2e.

### Fatia 4 — Exigir senha forte ao definir a senha

- **Estado:** feita
- **Comportamento:** cadastro e edição de perfil rejeitam com 400 a senha que tem menos de 8 caracteres ou não tem letra, número ou caractere especial. Nada é salvo. Na edição, omitir `password` mantém a senha atual e enviar vazio é erro. Conta com senha antiga fora da regra continua autenticando
- **Regra:** `docs/regras-de-negocio.md` → Sugestão 20, regras 4 e 5
- **Dados:** sem mudança de schema
- **Prova:** unit do value object (7 e 8 caracteres; sem letra; sem número; sem especial; espaço não conta como especial; letra acentuada conta como letra). Unit de `RegisterChef` e `EditChef` (senha inválida → erro e nada salvo; no edit, omitida preserva e vazia falha). Unit do mapeamento de erro → 400. E2e: cadastro com senha fraca → 400. `authenticate-chef.spec.ts` continua com `'123456'`, o que prova que a autenticação não aplica a regra
- **Receita:** `create-use-case`
- **Passos:**
  1. Value object `Password` com `create` devolvendo `Either<InvalidPasswordError, Password>`, no molde de `UserName`. Letra e número por propriedade Unicode (`\p{L}`, `\p{N}`).
  2. `InvalidPasswordError` em `src/domain/enterprise/errors/`, com mensagem que diz o que falta, e mapeamento para `BadRequestException`.
  3. `RegisterChefUseCase`: validar antes de consultar o repositório e gerar o hash.
  4. `EditChefUseCase`: trocar `if (password)` por `password !== undefined` e validar antes de alterar o chef.
  5. Factory de request do chef: gerar senha válida sempre. Trocar a senha `'123456'` de `register-chef.spec.ts`.
  6. A regra fica no domínio. Os schemas de cadastro e edição mantêm `z.string()`; o de `POST /sessions` não muda.
  7. Specs da fatia. Gate completo, incluindo e2e.

## Arquivos principais

- `src/infra/http/pipes/` (pipe de lista novo + spec)
- `src/infra/http/controllers/search-recipes.controller.ts` (+ e2e)
- `src/infra/http/controllers/create-recipe.controller.ts` (+ e2e)
- `src/domain/enterprise/entities/value-objects/recipe-details.ts`
- `src/infra/database/prisma/repositories/prisma-recipes-repository.ts`
- `src/infra/database/prisma/mappers/prisma-recipe-details-mapper.ts`
- `test/repositories/in-memory-recipes-repository.ts`
- `src/infra/http/presenters/recipe-details-presenter.ts`
- `src/domain/application/use-cases/get-recipe-by-id.spec.ts`; `src/infra/http/controllers/get-recipe-by-id.controller.e2e-spec.ts`
- `src/domain/enterprise/entities/value-objects/password.ts` (novo + spec)
- `src/domain/enterprise/errors/invalid-password-error.ts` (novo)
- `src/domain/application/use-cases/register-chef.ts` e `edit-chef.ts` (+ specs)
- `src/infra/http/errors/map-domain-error-to-http-exception.ts` (+ spec)
- `src/infra/http/controllers/create-account.controller.e2e-spec.ts`
- `test/factories/make-chef.ts`

## Testes

- Unit: pipe de lista, value object de senha, cadastro, edição, detalhe com nome do ingrediente
- E2E: uma prova de wiring por fatia e os 400 citados. Sem duplicar branches de use case

## Verificação (obrigatória antes de concluir)

```bash
pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm check:docs && pnpm test:e2e
```

## Critério de pronto

- As duas grafias de lista filtram igual em `GET /recipes`
- `POST /recipes` devolve `recipeId`
- O detalhe traz o nome de cada ingrediente
- Senha fora da regra é rejeitada no cadastro e na edição; a autenticação não muda
- lint / typecheck / build / unit / e2e / check:docs verdes

## Ao concluir

1. Em `docs/regras-de-negocio.md`: marcar o título da Sugestão 20 com ✅. Na §5, atualizar o estado atual da linha "Consistência do contrato HTTP" e marcar **MF-40** ✅. Na §6, tirar o MF-40 da tabela "Ainda falta" e renumerar.
2. Em `docs/contexto-para-ias.md`: registrar as duas grafias de lista, o `recipeId` na criação, o `name` no detalhe e a regra de senha.
3. Mover este plano para `docs/plans/completed/` (`git mv`).
